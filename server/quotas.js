import { FREE_LIMITS } from './config.js'
import { db, newId } from './db.js'
import { HttpError } from './http.js'

// Ce que chaque compte a le droit de faire. null = sans limite.
const UNLIMITED = { uploadMb: null, pages: null, test: null, flashcards: null, storageMb: null }

export function limitsFor(user) {
    return user.role === 'admin' || user.unlimited ? UNLIMITED : FREE_LIMITS
}

const EXHAUSTED = {
    test: "Tu as déjà créé ton test du jour. Reviens demain, ou refais un de tes tests.",
    flashcards: "Tu as déjà généré tes flashcards du jour. Reviens demain, ou ajoute des cartes toi-même.",
}

// Le compteur repart à minuit, heure de Bruxelles (format AAAA-MM-JJ)
const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Brussels' }).format(new Date())

function usedToday(userId, kind) {
    return db.get('SELECT count(*) AS n FROM generations WHERE userId = ? AND kind = ? AND day = ?', userId, kind, today()).n
}

// Réserve une génération, puis la rend si elle échoue. La réservation se fait avant l'appel
// à l'IA : deux demandes simultanées ne peuvent pas passer toutes les deux.
export async function withDailyQuota(user, kind, generate) {
    const id = newId()
    db.transaction(() => {
        const limit = limitsFor(user)[kind]
        if (limit !== null && usedToday(user.id, kind) >= limit) throw new HttpError(429, EXHAUSTED[kind], 'quota')
        db.insert('generations', { id, userId: user.id, kind, day: today(), createdAt: new Date().toISOString() })
    })
    try {
        return await generate()
    } catch (err) {
        db.run('DELETE FROM generations WHERE id = ?', id)
        throw err
    }
}

// Pour l'affichage : limites du compte et ce qu'il reste aujourd'hui
export function usageFor(user) {
    const limits = limitsFor(user)
    const remaining = (kind) => (limits[kind] === null ? null : Math.max(0, limits[kind] - usedToday(user.id, kind)))
    return {
        uploadMb: limits.uploadMb,
        pages: limits.pages,
        testsLeft: remaining('test'),
        flashcardsLeft: remaining('flashcards'),
    }
}
