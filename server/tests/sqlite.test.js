import { describe, it, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { TestServer, makeUser, makeExam, makeAttempt, makeFlashcard, injectSession } from './helpers.js'

const backupFile = (server) => path.join(server.dataDir, 'db.avant-sqlite.json')

describe('Reprise de l\'ancien db.json', () => {
    const server = new TestServer()
    after(() => server.cleanup())

    it('tout est repris, la session reste ouverte et l\'ancien fichier est gardé', async () => {
        const user = { ...makeUser({ email: 'ancien@exemple.fr', name: 'Élodie' }), avatar: { file: 'photo.png', updatedAt: 'x' }, failedLogins: 3 }
        const course = { id: crypto.randomUUID(), userId: user.id, title: 'L\'été ; DROP TABLE', files: [{ name: 'é.pdf', storedName: '0.pdf', size: 3 }], createdAt: new Date().toISOString() }
        const exam = makeExam({ userId: user.id, courseId: course.id })
        const attempt = { ...makeAttempt({ userId: user.id, courseId: course.id, examId: exam.id }), points: 1.5 }
        const card = makeFlashcard({ userId: user.id, courseId: course.id })
        const lost = makeFlashcard({ userId: user.id, courseId: crypto.randomUUID() }) // cours inexistant
        const data = { users: [user], sessions: [], courses: [course], exams: [exam], attempts: [attempt], flashcards: [card, lost], aiUsage: { day: '2026-01-01', count: 7 } }
        const token = injectSession(data, user.id)
        const json = JSON.stringify(data)
        fs.writeFileSync(server.legacyDbFile, json)
        await server.start()

        const c = server.client()
        c.setCookie('blocuso_session', token)
        assert.equal((await c.get('/api/auth/me')).data.user.name, 'Élodie')
        const [summary] = (await c.get('/api/courses')).data
        assert.deepEqual(summary, { id: course.id, title: course.title, files: course.files, createdAt: course.createdAt, examCount: 1, attemptCount: 1, flashcardCount: 1, bestScore: 100 })
        const result = (await c.get(`/api/attempts/${attempt.id}`)).data
        assert.equal(result.points, 1.5)
        assert.deepEqual(result.exam.questions, exam.questions)
        assert.equal(server.readDb().users[0].avatarFile, 'photo.png')

        assert.ok(!fs.existsSync(server.legacyDbFile))
        assert.equal(fs.readFileSync(backupFile(server), 'utf8'), json)
        assert.match(server.output, /1 élément\(s\) sans propriétaire/)
        assert.equal(fs.statSync(server.dbFile).mode & 0o777, 0o600)
    })

    it('la reprise ne se fait qu\'une fois', async () => {
        await server.restart()
        assert.equal(server.readDb().courses.length, 1)
    })
})

it('un db.json illisible bloque le démarrage sans rien perdre ; une fois réparé, il est repris', async () => {
    const server = new TestServer()
    try {
        fs.writeFileSync(server.legacyDbFile, '{ "users": [')
        await assert.rejects(server.start())
        assert.equal(fs.readFileSync(server.legacyDbFile, 'utf8'), '{ "users": [')
        fs.writeFileSync(server.legacyDbFile, JSON.stringify({ users: [makeUser({ email: 'a@exemple.fr' })] }))
        await server.start()
        assert.equal(server.readDb().users.length, 1)
    } finally {
        await server.cleanup()
    }
})

it('create-admin fonctionne aussi serveur allumé, et les sessions du compte sont fermées', async () => {
    const server = new TestServer()
    try {
        await server.start()
        const c = server.client()
        await c.register({ email: 'moi@exemple.fr' })
        await server.createAdmin({ email: 'moi@exemple.fr', password: 'nouveau-motdepasse', existing: true })
        assert.equal((await c.get('/api/auth/me')).status, 401)
        const login = await c.login('moi@exemple.fr', 'nouveau-motdepasse')
        assert.equal(login.data.user.role, 'admin')
    } finally {
        await server.cleanup()
    }
})
