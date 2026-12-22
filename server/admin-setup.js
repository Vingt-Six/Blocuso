import { db } from './db.js'
import { createUser, findUserByEmail, updateUser } from './users.js'

// Crée ou promeut le compte administrateur, puis lui rattache les données
// créées avant l'arrivée des comptes (sans userId).
export function applyAdminSetup({ email, name, passwordHash }) {
    if (!passwordHash) throw new Error('Mot de passe requis.')
    return db.transaction(() => {
        const existing = findUserByEmail(email)
        let user = existing
        if (existing) {
            // Compte existant : il a pu être créé par quelqu'un d'autre avec cet email.
            // On reprend la main : nouveau mot de passe, Google délié, sessions révoquées.
            updateUser(existing.id, { role: 'admin', disabled: false, passwordHash, googleId: null, emailVerified: true })
            db.run('DELETE FROM sessions WHERE userId = ?', existing.id)
        } else {
            if (!name) throw new Error('Nom requis pour créer le compte.')
            user = createUser({ name, email, passwordHash, role: 'admin', emailVerified: true })
        }

        let orphans = 0
        for (const table of ['courses', 'exams', 'attempts', 'flashcards']) {
            orphans += db.run(`UPDATE ${table} SET userId = ? WHERE userId IS NULL`, user.id)
        }
        return { created: !existing, userId: user.id, orphans }
    })
}
