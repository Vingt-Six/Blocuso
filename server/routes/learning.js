import fs from 'node:fs'
import path from 'node:path'
import { Router } from 'express'
import multer from 'multer'
import { db, newId, UPLOADS_DIR } from '../db.js'
import { HttpError, route } from '../http.js'
import { LIMITS } from '../config.js'
import { aiLimiter, uploadLimiter } from '../limits.js'
import { EXAM_TYPES, SUPPORTED_EXTENSIONS, generateExam, generateFlashcards, gradeOpenAnswers } from '../ai.js'
import { docxIsReasonable } from '../docx.js'
import { countPages } from '../pages.js'
import { limitsFor, usageFor, withDailyQuota } from '../quotas.js'

export const MAX_TOTAL_SIZE = 30 * 1024 * 1024 // limite de l'API Claude : 32 Mo par requête
const MAX_REQUEST_SIZE = 31 * 1024 * 1024 // fichiers + enveloppe multipart

const router = Router()

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_TOTAL_SIZE, files: 10, fields: 5, fieldSize: 1024 },
})

// Limites du compte connecté (null = sans limite)
router.get('/usage', (req, res) => {
    res.json(usageFor(req.user))
})

// Une ressource qui n'appartient pas à l'utilisateur répond « introuvable »,
// comme si elle n'existait pas.
function findOwned(req, table, id, label) {
    const item = db.get(`SELECT * FROM ${table} WHERE id = ? AND userId = ?`, id, req.user.id)
    if (!item) throw new HttpError(404, `${label} introuvable.`)
    return item
}

// ---------- Vérification du contenu des fichiers ----------

const startsWith = (buf, bytes) => bytes.every((b, i) => buf[i] === b)

const SIGNATURES = {
    '.pdf': (b) => b.subarray(0, 5).toString('latin1') === '%PDF-',
    '.docx': (b) => startsWith(b, [0x50, 0x4b, 0x03, 0x04]),
    '.png': (b) => startsWith(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    '.jpg': (b) => startsWith(b, [0xff, 0xd8, 0xff]),
    '.jpeg': (b) => startsWith(b, [0xff, 0xd8, 0xff]),
    '.gif': (b) => b.subarray(0, 4).toString('latin1') === 'GIF8',
    '.webp': (b) => b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP',
    '.txt': isUtf8Text,
    '.md': isUtf8Text,
}

function isUtf8Text(buf) {
    if (buf.includes(0)) return false
    try {
        new TextDecoder('utf-8', { fatal: true }).decode(buf)
        return true
    } catch {
        return false
    }
}

// ---------- Cours ----------

// À compléter par une condition sur c (cours)
const COURSE_SUMMARY = `
    SELECT c.id, c.title, c.files, c.createdAt,
           (SELECT count(*) FROM exams WHERE courseId = c.id) AS examCount,
           (SELECT count(*) FROM attempts WHERE courseId = c.id) AS attemptCount,
           (SELECT count(*) FROM flashcards WHERE courseId = c.id) AS flashcardCount,
           (SELECT max(percent) FROM attempts WHERE courseId = c.id) AS bestScore
    FROM courses c`

function courseSummary(id) {
    return db.get(`${COURSE_SUMMARY} WHERE c.id = ?`, id)
}

router.get('/courses', (req, res) => {
    res.json(db.all(`${COURSE_SUMMARY} WHERE c.userId = ? ORDER BY c.createdAt DESC, c.rowid`, req.user.id))
})

router.get('/courses/:id', (req, res) => {
    const course = findOwned(req, 'courses', req.params.id, 'Cours')
    const exams = db.all(`
        SELECT e.id, e.courseId, e.type, e.typeLabel, e.difficulty, e.durationMinutes, e.title, e.createdAt,
               json_array_length(e.questions) AS questionCount,
               (SELECT count(*) FROM attempts WHERE examId = e.id) AS attemptCount,
               (SELECT max(percent) FROM attempts WHERE examId = e.id) AS bestScore
        FROM exams e WHERE e.courseId = ? ORDER BY e.createdAt DESC, e.rowid`, course.id)
    res.json({ ...courseSummary(course.id), exams })
})

const MB = 1024 * 1024
const ENVELOPE = MAX_REQUEST_SIZE - MAX_TOTAL_SIZE

function maxUploadMb(user) {
    return Math.min(limitsFor(user).uploadMb ?? Infinity, MAX_TOTAL_SIZE / MB)
}

const tooHeavy = (maxMb) => `Les fichiers dépassent ${maxMb} Mo au total.`

async function checkPages(files, maxPages) {
    let total = 0
    for (const f of files) {
        try {
            total += await countPages(path.extname(f.originalname).toLowerCase(), f.buffer)
        } catch {
            throw new HttpError(400, `Impossible de lire « ${f.originalname} » : le fichier est abîmé ou protégé par un mot de passe.`)
        }
    }
    if (total > maxPages) {
        throw new HttpError(400, `Ce cours fait environ ${total} pages, la limite est de ${maxPages}. Importe-le chapitre par chapitre.`)
    }
}

// Refus avant que multer ne lise le corps : taille annoncée trop grande ou inconnue
function checkUploadSize(req, res, next) {
    const length = Number(req.get('content-length'))
    if (!Number.isFinite(length) || length <= 0) throw new HttpError(411, "Taille de l'envoi inconnue.")
    const maxMb = maxUploadMb(req.user)
    if (length > maxMb * MB + ENVELOPE) throw new HttpError(413, tooHeavy(maxMb))
    next()
}

// Envois simultanés : 2 par utilisateur au plus, et un plafond global d'octets en cours
// de réception (les fichiers sont gardés en mémoire jusqu'à la fin de l'envoi).
const MAX_UPLOADS_PER_USER = 2
const uploadsInProgress = new Map() // userId → nombre d'envois en cours
let inflightBytes = 0

function limitConcurrentUploads(req, res, next) {
    const userId = req.user.id
    const length = Number(req.get('content-length'))
    if ((uploadsInProgress.get(userId) ?? 0) >= MAX_UPLOADS_PER_USER) {
        throw new HttpError(429, 'Un import est déjà en cours, attends qu\'il se termine.')
    }
    if (inflightBytes + length > LIMITS.uploadMaxInflightBytes) {
        throw new HttpError(503, 'Serveur occupé, réessaie dans un instant.')
    }
    uploadsInProgress.set(userId, (uploadsInProgress.get(userId) ?? 0) + 1)
    inflightBytes += length

    let released = false
    res.on('close', () => {
        if (released) return
        released = true
        inflightBytes -= length
        const count = (uploadsInProgress.get(userId) ?? 1) - 1
        if (count > 0) uploadsInProgress.set(userId, count)
        else uploadsInProgress.delete(userId)
    })
    next()
}

router.post('/courses', checkUploadSize, uploadLimiter, limitConcurrentUploads, upload.array('files'), route(async (req, res) => {
    const files = req.files ?? []
    if (files.length === 0) throw new HttpError(400, 'Aucun fichier reçu.')

    const total = files.reduce((sum, f) => sum + f.size, 0)
    const maxMb = maxUploadMb(req.user)
    if (total > maxMb * MB) throw new HttpError(400, tooHeavy(maxMb))

    for (const f of files) {
        // multer décode les noms en latin1 : on les remet en UTF-8 pour les accents
        f.originalname = Buffer.from(f.originalname, 'latin1').toString('utf8').slice(0, 200)
        const ext = path.extname(f.originalname).toLowerCase()
        if (!SUPPORTED_EXTENSIONS.includes(ext)) {
            throw new HttpError(400, `Format non supporté : ${f.originalname}`)
        }
        if (!SIGNATURES[ext](f.buffer)) {
            throw new HttpError(400, `Le contenu de « ${f.originalname} » ne correspond pas à son format.`)
        }
        if (ext === '.docx' && !docxIsReasonable(f.buffer)) {
            throw new HttpError(400, `Le document « ${f.originalname} » est invalide ou trop volumineux une fois décompressé.`)
        }
    }

    const { pages: maxPages } = limitsFor(req.user)
    if (maxPages !== null) await checkPages(files, maxPages)

    // Plafond par compte : sans lui, quelques comptes suffiraient à remplir le disque du serveur
    const { storageMb } = limitsFor(req.user)
    if (storageMb !== null) {
        const { used } = db.get(`
            SELECT coalesce(sum(json_extract(f.value, '$.size')), 0) AS used
            FROM courses c, json_each(c.files) f WHERE c.userId = ?`, req.user.id)
        if (used + total > storageMb * MB) {
            throw new HttpError(400, `Ton espace est plein (${storageMb} Mo). Supprime un cours dont tu n'as plus besoin.`)
        }
    }

    const id = newId()
    const dir = path.join(UPLOADS_DIR, id)
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 })

    const storedFiles = files.map((f, i) => {
        const storedName = `${i}${path.extname(f.originalname).toLowerCase()}`
        fs.writeFileSync(path.join(dir, storedName), f.buffer, { mode: 0o600 })
        return { name: f.originalname, storedName, size: f.size }
    })

    const defaultTitle = files[0].originalname.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ')
    const title = typeof req.body.title === 'string' ? req.body.title.trim().slice(0, 120) : ''
    const course = {
        id,
        userId: req.user.id,
        title: title || defaultTitle,
        files: storedFiles,
        createdAt: new Date().toISOString(),
    }
    db.insert('courses', course)
    res.status(201).json(courseSummary(id))
}))

router.patch('/courses/:id', (req, res) => {
    const course = findOwned(req, 'courses', req.params.id, 'Cours')
    if (typeof req.body?.title === 'string' && req.body.title.trim()) {
        db.update('courses', course.id, { title: req.body.title.trim().slice(0, 120) })
    }
    res.json(courseSummary(course.id))
})

router.delete('/courses/:id', (req, res) => {
    const course = findOwned(req, 'courses', req.params.id, 'Cours')
    // Examens, résultats et flashcards partent avec (ON DELETE CASCADE)
    db.run('DELETE FROM courses WHERE id = ?', course.id)
    fs.rmSync(path.join(UPLOADS_DIR, course.id), { recursive: true, force: true })
    res.status(204).end()
})

// ---------- Examens ----------

function examView({ userId: _userId, ...exam }) { // eslint-disable-line no-unused-vars
    return exam
}

router.post('/courses/:id/exams', (req, res, next) => {
    findOwned(req, 'courses', req.params.id, 'Cours')
    next()
}, aiLimiter, route(async (req, res) => {
    const course = findOwned(req, 'courses', req.params.id, 'Cours')
    const { type, difficulty = 'moyen', timed = false } = req.body ?? {}
    const count = Math.max(3, Math.min(40, Number(req.body?.count) || 10))
    if (!Object.hasOwn(EXAM_TYPES, type)) throw new HttpError(400, 'Type de test inconnu.')
    if (!['facile', 'moyen', 'difficile'].includes(difficulty)) throw new HttpError(400, 'Difficulté inconnue.')

    const generated = await withDailyQuota(req.user, 'test', () => generateExam(course, { type, count, difficulty }))
    findOwned(req, 'courses', course.id, 'Cours') // supprimé pendant la génération ?
    const exam = {
        id: newId(),
        userId: req.user.id,
        courseId: course.id,
        type,
        typeLabel: EXAM_TYPES[type].label,
        difficulty,
        // Environ 1 min 30 par question, 3 min pour une question ouverte
        durationMinutes: timed === true
            ? Math.ceil(generated.questions.reduce((t, q) => t + (q.type === 'ouverte' ? 3 : 1.5), 0))
            : null,
        title: generated.title,
        questions: generated.questions,
        createdAt: new Date().toISOString(),
    }
    db.insert('exams', exam)
    res.status(201).json({ ...examView(exam), questions: exam.questions.map(questionWithoutAnswer) })
}))

// Pendant l'examen, les questions sont envoyées sans leurs réponses ni explications :
// elles ne sont visibles qu'après correction (GET /api/attempts/:id).
function questionWithoutAnswer({ type, question, options, topic }) {
    return { type, question, options, topic }
}

router.get('/exams/:id', (req, res) => {
    const exam = findOwned(req, 'exams', req.params.id, 'Examen')
    const course = db.get('SELECT title FROM courses WHERE id = ?', exam.courseId)
    res.json({ ...examView(exam), questions: exam.questions.map(questionWithoutAnswer), courseTitle: course.title })
})

router.delete('/exams/:id', (req, res) => {
    const exam = findOwned(req, 'exams', req.params.id, 'Examen')
    db.run('DELETE FROM exams WHERE id = ?', exam.id) // et ses résultats (ON DELETE CASCADE)
    res.status(204).end()
})

// ---------- Tentatives / correction ----------

function normalize(s) {
    return String(s ?? '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/[^a-z0-9 ]+/g, ' ')
        .replace(/\b(le|la|les|l|un|une|des|du|de|d)\b/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
}

// Une réponse rédigée est limitée en taille (elle est envoyée à l'IA pour la correction)
function cleanAnswer(question, value) {
    if (value === null || value === undefined) return null
    if (question.type === 'qcm') return Number.isInteger(value) ? value : null
    if (question.type === 'vrai_faux') return typeof value === 'boolean' ? value : null
    return typeof value === 'string' ? value.slice(0, 5000) : null
}

// La correction n'appelle l'IA (et ne consomme le quota) que s'il y a des questions ouvertes
function aiLimiterIfOpenQuestions(req, res, next) {
    const exam = findOwned(req, 'exams', req.params.id, 'Examen')
    if (exam.questions.some((q) => q.type === 'ouverte')) return aiLimiter(req, res, next)
    next()
}

router.post('/exams/:id/attempts', aiLimiterIfOpenQuestions, route(async (req, res) => {
    const exam = findOwned(req, 'exams', req.params.id, 'Examen')
    const raw = Array.isArray(req.body?.answers) ? req.body.answers : []
    const answers = exam.questions.map((q, i) => cleanAnswer(q, raw[i]))

    const results = exam.questions.map((q, i) => {
        const answer = answers[i]
        if (q.type === 'qcm') return { answer, score: answer === q.correct_index ? 1 : 0 }
        if (q.type === 'vrai_faux') return { answer, score: answer === q.correct_bool ? 1 : 0 }
        if (q.type === 'trou') {
            const ok = answer != null && q.accepted_answers.some((a) => normalize(a) === normalize(answer))
            return { answer, score: ok ? 1 : 0 }
        }
        return { answer, score: 0 }
    })

    const open = exam.questions
        .map((q, i) => ({ ...q, index: i, answer: answers[i] }))
        .filter((q) => q.type === 'ouverte')
    if (open.length) {
        const answered = open.filter((q) => q.answer?.trim())
        const grades = answered.length ? await gradeOpenAnswers(answered) : new Map()
        for (const q of open) {
            const grade = grades.get(q.index)
            results[q.index].score = grade?.score ?? 0
            results[q.index].feedback = grade?.feedback ?? 'Pas de réponse.'
        }
        findOwned(req, 'exams', exam.id, 'Examen') // supprimé pendant la correction ?
    }

    const points = results.reduce((sum, r) => sum + r.score, 0)
    const duration = Number(req.body?.durationSeconds)
    const attempt = {
        id: newId(),
        userId: req.user.id,
        examId: exam.id,
        courseId: exam.courseId,
        results,
        points: Math.round(points * 10) / 10,
        total: exam.questions.length,
        percent: Math.round((points / exam.questions.length) * 100),
        durationSeconds: Number.isFinite(duration) && duration > 0 ? Math.round(duration) : null,
        createdAt: new Date().toISOString(),
    }
    db.insert('attempts', attempt)
    const { userId: _userId, ...view } = attempt // eslint-disable-line no-unused-vars
    res.status(201).json(view)
}))

router.get('/attempts', (req, res) => {
    res.json(db.all(`
        SELECT a.id, a.examId, a.courseId, a.points, a.total, a.percent, a.durationSeconds, a.createdAt,
               e.title AS examTitle, e.typeLabel, c.title AS courseTitle
        FROM attempts a JOIN exams e ON e.id = a.examId JOIN courses c ON c.id = a.courseId
        WHERE a.userId = ? ORDER BY a.createdAt DESC, a.rowid`, req.user.id))
})

router.get('/attempts/:id', (req, res) => {
    const { userId: _userId, ...attempt } = findOwned(req, 'attempts', req.params.id, 'Résultat') // eslint-disable-line no-unused-vars
    const exam = db.get('SELECT * FROM exams WHERE id = ?', attempt.examId)
    const course = db.get('SELECT title FROM courses WHERE id = ?', attempt.courseId)
    res.json({ ...attempt, exam: examView(exam), courseTitle: course.title })
})

// ---------- Flashcards ----------

function courseCards(courseId) {
    return db.all('SELECT * FROM flashcards WHERE courseId = ? ORDER BY rowid', courseId)
}

function cardView({ userId: _userId, ...card }) { // eslint-disable-line no-unused-vars
    return card
}

function cleanText(value, max) {
    return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

function makeCard(req, courseId, { front, back, topic }, source) {
    return {
        id: newId(),
        userId: req.user.id,
        courseId,
        front: cleanText(front, 1000),
        back: cleanText(back, 2000),
        topic: cleanText(topic, 120),
        source,
        mastery: 0, // 0 = nouvelle, augmente à chaque "je savais", retombe à 0 sinon
        createdAt: new Date().toISOString(),
    }
}

router.get('/courses/:id/flashcards', (req, res) => {
    const course = findOwned(req, 'courses', req.params.id, 'Cours')
    res.json(courseCards(course.id).map(cardView))
})

router.post('/courses/:id/flashcards/generate', (req, res, next) => {
    findOwned(req, 'courses', req.params.id, 'Cours')
    next()
}, aiLimiter, route(async (req, res) => {
    const course = findOwned(req, 'courses', req.params.id, 'Cours')
    const count = Math.max(5, Math.min(60, Number(req.body?.count) || 20))
    const existing = courseCards(course.id)
    const cards = (await withDailyQuota(req.user, 'flashcards', () => generateFlashcards(course, { count, existing })))
        .map((c) => makeCard(req, course.id, c, 'ai'))
    findOwned(req, 'courses', course.id, 'Cours') // supprimé pendant la génération ?
    db.transaction(() => cards.forEach((c) => db.insert('flashcards', c)))
    res.status(201).json(cards.map(cardView))
}))

router.post('/courses/:id/flashcards', (req, res) => {
    const course = findOwned(req, 'courses', req.params.id, 'Cours')
    const card = makeCard(req, course.id, req.body ?? {}, 'manual')
    if (!card.front || !card.back) throw new HttpError(400, 'Le recto et le verso sont obligatoires.')
    db.insert('flashcards', card)
    res.status(201).json(cardView(card))
})

router.patch('/flashcards/:id', (req, res) => {
    const card = findOwned(req, 'flashcards', req.params.id, 'Flashcard')
    const body = req.body ?? {}
    const changes = {}
    if (typeof body.front === 'string') changes.front = cleanText(body.front, 1000)
    if (typeof body.back === 'string') changes.back = cleanText(body.back, 2000)
    if (typeof body.topic === 'string') changes.topic = cleanText(body.topic, 120)
    if (changes.front === '' || changes.back === '') throw new HttpError(400, 'Le recto et le verso sont obligatoires.')
    if (Number.isInteger(body.mastery)) changes.mastery = Math.max(0, Math.min(5, body.mastery))
    changes.updatedAt = new Date().toISOString()
    db.update('flashcards', card.id, changes)
    res.json(cardView({ ...card, ...changes }))
})

router.delete('/flashcards/:id', (req, res) => {
    const card = findOwned(req, 'flashcards', req.params.id, 'Flashcard')
    db.run('DELETE FROM flashcards WHERE id = ?', card.id)
    res.status(204).end()
})

export default router
