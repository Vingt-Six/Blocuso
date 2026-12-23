import { ALLOWED_ORIGINS } from '../config.js'

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

// Anti-CSRF : en plus du cookie SameSite=Lax, une requête qui modifie des données
// doit venir du site lui-même.
export function checkOrigin(req, res, next) {
    if (SAFE_METHODS.has(req.method)) return next()
    const origin = req.get('origin')
    if (origin ? !ALLOWED_ORIGINS.has(origin) : req.get('sec-fetch-site') === 'cross-site') {
        return res.status(403).json({ error: 'Requête refusée (origine non autorisée).' })
    }
    next()
}

export function sendUnauthorized(req, res, error = 'Tu dois être connecté.') {
    if (!req.sessionReplaced) return res.status(401).json({ error })
    res.status(401).json({ error: 'Ton compte a été ouvert sur un autre appareil.', code: 'autre_appareil' })
}

export function requireAuth(req, res, next) {
    if (!req.user) return sendUnauthorized(req, res)
    next()
}

// Rien d'utilisable (cours, IA) tant que l'adresse email n'est pas confirmée
export function requireVerifiedEmail(req, res, next) {
    if (!req.user.emailVerified) return res.status(403).json({ error: 'Confirme d\'abord ton adresse email.', code: 'email_unverified' })
    next()
}

export function requireAdmin(req, res, next) {
    if (!req.user) return sendUnauthorized(req, res)
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Accès réservé aux administrateurs.' })
    next()
}
