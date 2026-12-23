import fs from 'node:fs'
import path from 'node:path'
import { db, newId, UPLOADS_DIR, AVATARS_DIR } from './db.js'
import { normalizeEmail, validateEmail, emailKey } from './email-address.js'

export { normalizeEmail, validateEmail }

export function cleanName(name) {
    return typeof name === 'string' ? name.trim().replace(/\s+/g, ' ') : ''
}

export function validateName(name) {
    const length = [...name].length
    if (length < 1 || length > 60) return 'Le nom doit faire entre 1 et 60 caractères.'
    return null
}

// Ce que le client a le droit de voir d'un utilisateur (jamais le hash ni l'identifiant Google)
export function publicUser(user) {
    return {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        emailVerified: Boolean(user.emailVerified),
        hasPassword: Boolean(user.passwordHash),
        google: Boolean(user.googleId),
        // ?v= change à chaque nouvelle photo : le navigateur ne garde pas l'ancienne
        avatarUrl: user.avatarFile ? `/api/account/avatar?v=${encodeURIComponent(user.avatarFile)}` : null,
        createdAt: user.createdAt,
    }
}

// Supprime le fichier de la photo de profil (le nom vient du serveur, jamais du client)
export function removeAvatarFile(user) {
    if (!user.avatarFile) return
    fs.rmSync(path.join(AVATARS_DIR, path.basename(user.avatarFile)), { force: true })
}

export function findUserByEmail(email) {
    return db.get('SELECT * FROM users WHERE email = ?', email)
}

// Compte de la même boîte mail, quelle que soit son écriture (moi+1@…). Un compte vérifié passe en premier.
export function findUserByMailbox(email) {
    return db.get('SELECT * FROM users WHERE emailKey = ? ORDER BY emailVerified DESC, rowid', emailKey(email))
}

// Avant de créer un compte : renvoie false si cette boîte a déjà un compte vérifié.
// Un compte jamais vérifié ne contient rien et ne prouve rien : il laisse la place,
// sinon n'importe qui pourrait bloquer l'adresse de quelqu'un d'autre.
export function claimMailbox(email) {
    if (findUserByMailbox(email)?.emailVerified) return false
    for (const { id } of db.all('SELECT id FROM users WHERE emailKey = ?', emailKey(email))) purgeUser(id)
    return true
}

const UNVERIFIED_TTL = 48 * 60 * 60 * 1000

export function purgeUnverifiedUsers() {
    const limit = new Date(Date.now() - UNVERIFIED_TTL).toISOString()
    for (const { id } of db.all('SELECT id FROM users WHERE emailVerified = 0 AND createdAt < ?', limit)) purgeUser(id)
}

export function findUserById(id) {
    return db.get('SELECT * FROM users WHERE id = ?', id)
}

// Renvoie l'utilisateur à jour
export function updateUser(id, changes) {
    db.update('users', id, changes)
    // Un nouveau mot de passe annule les liens « mot de passe oublié » encore en attente
    if (changes.passwordHash) db.run('DELETE FROM password_resets WHERE userId = ?', id)
    return findUserById(id)
}

export function createUser({ name, email, passwordHash = null, googleId = null, role = 'user', emailVerified = false }) {
    const user = {
        id: newId(),
        name,
        email,
        emailKey: emailKey(email),
        emailVerified,
        role,
        passwordHash,
        googleId,
        disabled: false,
        createdAt: new Date().toISOString(),
        lastLoginAt: null,
    }
    db.insert('users', user)
    return user
}

export function adminCount() {
    return db.get("SELECT count(*) AS n FROM users WHERE role = 'admin' AND disabled = 0").n
}

// Supprime un utilisateur et tout ce qui lui appartient (données + fichiers importés)
export function purgeUser(userId) {
    const user = findUserById(userId)
    if (!user) return
    const courses = db.all('SELECT id FROM courses WHERE userId = ?', userId)
    // Sessions, cours, examens, résultats et flashcards partent avec (ON DELETE CASCADE)
    db.run('DELETE FROM users WHERE id = ?', userId)
    removeAvatarFile(user)
    for (const { id } of courses) {
        fs.rmSync(path.join(UPLOADS_DIR, id), { recursive: true, force: true })
    }
}

export function userStats(userId) {
    return db.get(`
        SELECT (SELECT count(*) FROM courses WHERE userId = u.id) AS courseCount,
               (SELECT count(*) FROM exams WHERE userId = u.id) AS examCount,
               (SELECT count(*) FROM attempts WHERE userId = u.id) AS attemptCount,
               (SELECT count(*) FROM flashcards WHERE userId = u.id) AS flashcardCount
        FROM users u WHERE u.id = ?`, userId)
}
