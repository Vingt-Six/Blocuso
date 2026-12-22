import { Router } from 'express'
import { db } from '../db.js'
import { HttpError } from '../http.js'
import { revokeUserSessions } from '../auth/sessions.js'
import { publicUser, purgeUser, userStats, adminCount, findUserById, updateUser } from '../users.js'

const router = Router()

function adminView(user) {
    return { ...publicUser(user), disabled: user.disabled, unlimited: user.unlimited, lastLoginAt: user.lastLoginAt ?? null, ...userStats(user.id) }
}

function findOtherUser(req) {
    const user = findUserById(req.params.id)
    if (!user) throw new HttpError(404, 'Utilisateur introuvable.')
    if (user.id === req.user.id) throw new HttpError(400, 'Tu ne peux pas faire ça sur ton propre compte.')
    return user
}

router.get('/stats', (req, res) => {
    const counts = db.get(`
        SELECT (SELECT count(*) FROM users) AS users,
               (SELECT count(*) FROM courses) AS courses,
               (SELECT count(*) FROM exams) AS exams,
               (SELECT count(*) FROM attempts) AS attempts,
               (SELECT count(*) FROM flashcards) AS flashcards`)
    res.json({ ...counts, admins: adminCount() })
})

router.get('/users', (req, res) => {
    const users = db.all('SELECT * FROM users ORDER BY createdAt DESC, rowid')
    res.json(users.map(adminView))
})

router.patch('/users/:id', (req, res) => {
    const target = findOtherUser(req)
    const { role, disabled, unlimited } = req.body ?? {}

    if (role !== undefined && !['user', 'admin'].includes(role)) throw new HttpError(400, 'Rôle inconnu.')
    for (const value of [disabled, unlimited]) {
        if (value !== undefined && typeof value !== 'boolean') throw new HttpError(400, 'Valeur invalide.')
    }

    const changes = {}
    if (role !== undefined) changes.role = role
    if (disabled !== undefined) changes.disabled = disabled
    if (unlimited !== undefined) changes.unlimited = unlimited
    const user = updateUser(target.id, changes)
    if (user.disabled) revokeUserSessions(user.id)
    res.json(adminView(user))
})

router.delete('/users/:id', (req, res) => {
    const user = findOtherUser(req)
    purgeUser(user.id)
    res.status(204).end()
})

export default router
