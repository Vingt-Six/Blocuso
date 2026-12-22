import crypto from 'node:crypto'
import { db, newId } from '../db.js'
import { IS_PROD, SESSION_COOKIE } from '../config.js'
import { parseCookies } from '../http.js'
import { findUserById } from '../users.js'

const HOUR = 60 * 60 * 1000
const IDLE_TIMEOUT = 7 * 24 * HOUR
const ABSOLUTE_TIMEOUT = 30 * 24 * HOUR

function hashToken(token) {
    return crypto.createHash('sha256').update(token).digest('hex')
}

export function cookieOptions(maxAgeMs) {
    return {
        httpOnly: true,
        secure: IS_PROD,
        sameSite: 'lax',
        path: '/',
        maxAge: maxAgeMs,
    }
}

function isExpired(session, now = Date.now()) {
    return Date.parse(session.expiresAt) <= now || Date.parse(session.lastSeenAt) + IDLE_TIMEOUT <= now
}

// Crée une session neuve (nouveau jeton à chaque connexion) et pose le cookie.
// L'éventuelle session précédente de ce navigateur est supprimée.
export function startSession(req, res, user) {
    const token = crypto.randomBytes(32).toString('base64url')
    const now = new Date()
    db.transaction(() => {
        if (req.session) destroySession(req.session.id)
        db.insert('sessions', {
            id: newId(),
            userId: user.id,
            tokenHash: hashToken(token),
            createdAt: now.toISOString(),
            lastSeenAt: now.toISOString(),
            expiresAt: new Date(now.getTime() + ABSOLUTE_TIMEOUT).toISOString(),
            userAgent: String(req.get('user-agent') || '').slice(0, 200),
        })
        db.update('users', user.id, { lastLoginAt: now.toISOString() })
    })
    res.cookie(SESSION_COOKIE, token, cookieOptions(ABSOLUTE_TIMEOUT))
}

export function destroySession(sessionId) {
    db.run('DELETE FROM sessions WHERE id = ?', sessionId)
}

export function clearSessionCookie(res) {
    const { maxAge, ...options } = cookieOptions(0) // eslint-disable-line no-unused-vars
    res.clearCookie(SESSION_COOKIE, options)
}

// Révoque toutes les sessions d'un utilisateur, sauf éventuellement la session courante
export function revokeUserSessions(userId, exceptSessionId = null) {
    db.run('DELETE FROM sessions WHERE userId = ? AND id IS NOT ?', userId, exceptSessionId)
}

export function purgeExpiredSessions() {
    const now = Date.now()
    // Les dates sont toutes au format ISO (UTC) : l'ordre alphabétique est l'ordre chronologique
    db.run(
        'DELETE FROM sessions WHERE expiresAt <= ? OR lastSeenAt <= ?',
        new Date(now).toISOString(),
        new Date(now - IDLE_TIMEOUT).toISOString(),
    )
}

// Middleware : retrouve la session à partir du cookie et attache req.user / req.session
export function loadSession(req, res, next) {
    const token = parseCookies(req.headers.cookie)[SESSION_COOKIE]
    if (!token) return next()

    const tokenHash = hashToken(token)
    const session = db.get('SELECT * FROM sessions WHERE tokenHash = ?', tokenHash)
    const user = session && findUserById(session.userId)

    if (!session || !user || user.disabled || isExpired(session)) {
        if (session) destroySession(session.id)
        clearSessionCookie(res)
        return next()
    }

    // Expiration glissante : on ne réécrit la base qu'au plus une fois par heure
    const now = Date.now()
    if (now - Date.parse(session.lastSeenAt) > HOUR) {
        session.lastSeenAt = new Date(now).toISOString()
        db.update('sessions', session.id, { lastSeenAt: session.lastSeenAt })
    }

    req.session = session
    req.user = user
    next()
}
