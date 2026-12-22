import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { Router } from 'express'
import multer from 'multer'
import { db, AVATARS_DIR } from '../db.js'
import { GOOGLE } from '../config.js'
import { HttpError, route } from '../http.js'
import { hashPassword, verifyPassword, validatePassword } from '../auth/password.js'
import { revokeUserSessions, clearSessionCookie } from '../auth/sessions.js'
import { startGoogleFlow } from '../auth/google.js'
import { sendVerificationCode, verifyCode } from '../emails.js'
import { emailCodeLimiter, passwordCheckLimiter, googleStartLimiter, avatarLimiter } from '../limits.js'
import { publicUser, cleanName, validateName, purgeUser, adminCount, removeAvatarFile, updateUser, findUserById } from '../users.js'

const router = Router()

async function checkCurrentPassword(user, password, message = 'Mot de passe actuel incorrect.') {
    if (!user.passwordHash || typeof password !== 'string' || !(await verifyPassword(password, user.passwordHash))) {
        throw new HttpError(400, message)
    }
}

// Compte sans mot de passe (Google seul) : les opérations sensibles exigent
// une confirmation Google récente sur cette session.
function requireRecentReauth(req) {
    const until = Date.parse(req.session.reauthUntil ?? '')
    if (!(until > Date.now())) {
        throw new HttpError(403, 'Confirme ton identité avec Google pour continuer.', 'reauth_required')
    }
}

function requireGoogle() {
    if (!GOOGLE.enabled) throw new HttpError(404, 'Connexion Google non configurée.')
}

router.patch('/', (req, res) => {
    const name = cleanName(req.body?.name)
    const invalid = validateName(name)
    if (invalid) throw new HttpError(400, invalid)
    res.json({ user: publicUser(updateUser(req.user.id, { name })) })
})

// ---------- Adresse email ----------

function requireUnverified(req, res, next) {
    if (req.user.emailVerified) throw new HttpError(400, 'Ton adresse est déjà confirmée.')
    next()
}

router.post('/email/verify', requireUnverified, (req, res) => {
    verifyCode(req.user, req.body?.code)
    res.json({ user: publicUser(findUserById(req.user.id)) })
})

router.post('/email/send', requireUnverified, emailCodeLimiter, route(async (req, res) => {
    await sendVerificationCode(req.user)
    res.status(204).end()
}))

// ---------- Photo de profil ----------

const AVATAR_MAX_SIZE = 2 * 1024 * 1024
const avatarUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: AVATAR_MAX_SIZE, files: 1, fields: 0 },
})

// Le type est déduit du contenu réel du fichier, pas de son nom ni de ce qu'annonce le navigateur.
// Pas de SVG ni de GIF : seulement des images « simples ».
const AVATAR_TYPES = [
    { ext: 'png', mime: 'image/png', test: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
    { ext: 'jpg', mime: 'image/jpeg', test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
    { ext: 'webp', mime: 'image/webp', test: (b) => b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP' },
]
const MIME_BY_EXT = Object.fromEntries(AVATAR_TYPES.map((t) => [t.ext, t.mime]))

function checkAvatarSize(req, res, next) {
    const length = Number(req.get('content-length'))
    if (!Number.isFinite(length) || length <= 0) throw new HttpError(411, "Taille de l'envoi inconnue.")
    if (length > AVATAR_MAX_SIZE + 64 * 1024) throw new HttpError(413, 'Photo trop lourde (2 Mo max).')
    next()
}

function receiveAvatar(req, res, next) {
    avatarUpload.single('avatar')(req, res, (err) => {
        if (err instanceof multer.MulterError) {
            return next(new HttpError(err.code === 'LIMIT_FILE_SIZE' ? 413 : 400, err.code === 'LIMIT_FILE_SIZE' ? 'Photo trop lourde (2 Mo max).' : 'Envoi de la photo invalide.'))
        }
        next(err)
    })
}

router.get('/avatar', (req, res) => {
    const file = req.user.avatarFile
    const filePath = file && path.join(AVATARS_DIR, path.basename(file))
    if (!filePath || !fs.existsSync(filePath)) throw new HttpError(404, 'Pas de photo de profil.')
    res.set({
        'Content-Type': MIME_BY_EXT[path.extname(file).slice(1)] ?? 'application/octet-stream',
        'Content-Disposition': 'inline; filename="avatar"',
        // L'URL change à chaque nouvelle photo : le navigateur peut la garder (en privé uniquement)
        'Cache-Control': 'private, max-age=31536000, immutable',
    })
    res.send(fs.readFileSync(filePath))
})

router.post('/avatar', checkAvatarSize, avatarLimiter, receiveAvatar, (req, res) => {
    const buffer = req.file?.buffer
    if (!buffer?.length) throw new HttpError(400, 'Aucune photo reçue.')
    const type = AVATAR_TYPES.find((t) => t.test(buffer))
    if (!type) throw new HttpError(400, 'Format non pris en charge : utilise une image PNG, JPG ou WebP.')

    const file = `${req.user.id}-${crypto.randomBytes(8).toString('hex')}.${type.ext}`
    fs.writeFileSync(path.join(AVATARS_DIR, file), buffer, { mode: 0o600 })
    const user = updateUser(req.user.id, { avatarFile: file })
    removeAvatarFile(req.user) // l'ancienne photo
    res.json({ user: publicUser(user) })
})

router.delete('/avatar', (req, res) => {
    const user = updateUser(req.user.id, { avatarFile: null })
    removeAvatarFile(req.user)
    res.json({ user: publicUser(user) })
})

router.post('/password', passwordCheckLimiter, route(async (req, res) => {
    const { currentPassword, newPassword } = req.body ?? {}
    if (req.user.passwordHash) await checkCurrentPassword(req.user, currentPassword)
    else requireRecentReauth(req)

    const invalid = validatePassword(newPassword)
    if (invalid) throw new HttpError(400, invalid)

    const passwordHash = await hashPassword(newPassword)
    db.transaction(() => {
        updateUser(req.user.id, { passwordHash })
        // Une confirmation Google ne sert qu'à une seule opération sensible
        db.update('sessions', req.session.id, { reauthUntil: null })
        revokeUserSessions(req.user.id, req.session.id)
    })
    res.status(204).end()
}))

router.post('/logout-all', (req, res) => {
    revokeUserSessions(req.user.id, req.session.id)
    res.status(204).end()
})

// ---------- Google ----------

router.post('/google/link', googleStartLimiter, passwordCheckLimiter, route(async (req, res) => {
    requireGoogle()
    if (req.user.googleId) throw new HttpError(400, 'Un compte Google est déjà associé.')
    await checkCurrentPassword(req.user, req.body?.password, 'Mot de passe incorrect.')
    const url = await startGoogleFlow(res, { mode: 'link', userId: req.user.id, sessionId: req.session.id })
    res.json({ url })
}))

router.post('/google/unlink', passwordCheckLimiter, route(async (req, res) => {
    if (!req.user.passwordHash) {
        throw new HttpError(400, "Définis d'abord un mot de passe, sinon tu ne pourrais plus te connecter.")
    }
    await checkCurrentPassword(req.user, req.body?.password, 'Mot de passe incorrect.')
    res.json({ user: publicUser(updateUser(req.user.id, { googleId: null })) })
}))

router.post('/google/reauth', googleStartLimiter, route(async (req, res) => {
    requireGoogle()
    if (!req.user.googleId) throw new HttpError(400, "Aucun compte Google n'est associé.")
    const url = await startGoogleFlow(res, { mode: 'reauth', userId: req.user.id, sessionId: req.session.id })
    res.json({ url })
}))

// ---------- Suppression ----------

router.delete('/', passwordCheckLimiter, route(async (req, res) => {
    const { password, confirm } = req.body ?? {}
    if (req.user.passwordHash) {
        await checkCurrentPassword(req.user, password)
    } else {
        requireRecentReauth(req)
        if (confirm !== 'SUPPRIMER') throw new HttpError(400, 'Écris SUPPRIMER pour confirmer.')
    }

    if (req.user.role === 'admin' && adminCount() <= 1) {
        throw new HttpError(400, 'Tu es le dernier administrateur : nomme un autre admin avant de supprimer ton compte.')
    }

    purgeUser(req.user.id)
    clearSessionCookie(res)
    res.status(204).end()
}))

export default router
