import { Router } from 'express'
import { db } from '../db.js'
import { APP_URL, GOOGLE, ADMIN_EMAIL } from '../config.js'
import { HttpError, route } from '../http.js'
import { hashPassword, verifyPassword, verifyDummy, validatePassword, PASSWORD_HARD_MAX } from '../auth/password.js'
import { canSendEmails, sendVerificationCode } from '../emails.js'
import { requestPasswordReset, resetPassword } from '../password-reset.js'
import { isDisposable } from '../email-address.js'
import { startSession, destroySession, clearSessionCookie } from '../auth/sessions.js'
import { sendUnauthorized } from '../auth/middleware.js'
import { startGoogleFlow, takePendingFlow, finishGoogleFlow } from '../auth/google.js'
import { loginLimiter, loginIpLimiter, registerLimiter, passwordResetLimiter, googleStartLimiter, checkLimiter } from '../limits.js'
import {
    loginKey, throttleState, recordFailure, setTrustedDevice, trustedDeviceUserId, THROTTLE_MESSAGE,
} from '../auth/throttle.js'
import {
    publicUser, findUserByEmail, findUserById, findUserByMailbox, claimMailbox, updateUser, createUser, normalizeEmail, validateEmail, cleanName, validateName,
} from '../users.js'

const router = Router()

const REAUTH_MAX_AGE = 5 * 60 * 1000
const REAUTH_VALIDITY = 10 * 60 * 1000

// Rejette les champs démesurés avant les limiteurs et avant tout calcul de hash
function rejectOversized(req, res, next) {
    const { email, password } = req.body ?? {}
    if (typeof email === 'string' && email.length > 254) throw new HttpError(400, 'Adresse email invalide.')
    if (typeof password === 'string' && password.length > PASSWORD_HARD_MAX) throw new HttpError(400, 'Mot de passe invalide.')
    next()
}

router.get('/config', (req, res) => {
    res.json({ google: GOOGLE.enabled })
})

router.get('/me', (req, res) => {
    if (!req.user) return sendUnauthorized(req, res, 'Non connecté.')
    res.json({ user: publicUser(req.user) })
})

const EMAIL_TAKEN = 'Un compte existe déjà avec cet email.'

router.post('/register', rejectOversized, registerLimiter, route(async (req, res) => {
    const name = cleanName(req.body?.name)
    const email = normalizeEmail(req.body?.email)
    const password = req.body?.password

    const invalid = validateName(name) || validateEmail(email) || validatePassword(password)
    if (invalid) throw new HttpError(400, invalid)
    if (isDisposable(email)) throw new HttpError(400, 'Les adresses jetables ne sont pas acceptées. Utilise ton adresse habituelle.')
    if (!canSendEmails) throw new HttpError(503, "L'inscription par email est fermée pour le moment.")
    // L'email administrateur est réservé à la connexion Google (email vérifié) :
    // même réponse qu'un email déjà pris, pour ne rien révéler.
    if (findUserByMailbox(email)?.emailVerified || (ADMIN_EMAIL && email === ADMIN_EMAIL)) throw new HttpError(409, EMAIL_TAKEN)

    const passwordHash = await hashPassword(password)
    // Re-vérification après le calcul du hash (asynchrone) : deux inscriptions simultanées
    if (!claimMailbox(email)) throw new HttpError(409, EMAIL_TAKEN)

    const user = createUser({ name, email, passwordHash })
    setTrustedDevice(res, user)
    startSession(req, res, user)
    // Sans attendre l'envoi : en cas d'échec, la page suivante permet de redemander un code
    sendVerificationCode(user).catch(() => {})
    res.status(201).json({ user: publicUser(user) })
}))

// Ce navigateur s'est-il déjà connecté avec succès à ce compte ? (cookie signé blocuso_device)
function detectTrustedDevice(req, res, next) {
    const email = normalizeEmail(req.body?.email)
    const user = email ? findUserByEmail(email) : null
    req.trustedDevice = Boolean(user && trustedDeviceUserId(req) === user.id)
    next()
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

router.post('/login', rejectOversized, detectTrustedDevice, loginIpLimiter, loginLimiter, route(async (req, res) => {
    const email = normalizeEmail(req.body?.email)
    const password = req.body?.password
    const user = email ? findUserByEmail(email) : null

    // Ralentissement par identifiant, identique que le compte existe ou non.
    // Il n'est jamais remis à zéro par un succès (sinon le titulaire « libérerait » l'attaquant) :
    // le titulaire en sort grâce au cookie d'appareil de confiance posé à la connexion.
    const key = loginKey(email)
    const { blocked, delayMs } = req.trustedDevice ? { blocked: false, delayMs: 0 } : throttleState(key)
    if (delayMs) await sleep(delayMs)

    // Le hash (vrai ou factice) est toujours calculé : même durée dans tous les cas
    const ok = user?.passwordHash
        ? await verifyPassword(password, user.passwordHash)
        : await verifyDummy(password)
    if (blocked) throw new HttpError(429, THROTTLE_MESSAGE)
    if (!ok) {
        recordFailure(key)
        throw new HttpError(401, 'Email ou mot de passe incorrect.')
    }
    // Relu après l'attente : le compte a pu être désactivé ou supprimé entre-temps
    const current = findUserById(user.id)
    if (!current) throw new HttpError(401, 'Email ou mot de passe incorrect.')
    if (current.disabled) throw new HttpError(403, 'Ce compte est désactivé.')

    setTrustedDevice(res, user)
    startSession(req, res, user)
    res.json({ user: publicUser(user) })
}))

router.post('/logout', (req, res) => {
    if (req.session) destroySession(req.session.id)
    clearSessionCookie(res)
    res.status(204).end()
})

// ---------- Mot de passe oublié ----------

router.post('/password/forgot', rejectOversized, passwordResetLimiter, (req, res) => {
    const email = normalizeEmail(req.body?.email)
    const invalid = validateEmail(email)
    if (invalid) throw new HttpError(400, invalid)
    if (!canSendEmails) throw new HttpError(503, "L'envoi d'emails est indisponible pour le moment.")
    // Réponse identique et immédiate, que le compte existe ou non
    res.status(204).end()
    requestPasswordReset(email).catch((err) => console.error('Mot de passe oublié :', err))
})

router.post('/password/reset', rejectOversized, route(async (req, res) => {
    const user = await resetPassword(req.body?.token, req.body?.password)
    if (req.session) destroySession(req.session.id)
    clearSessionCookie(res)
    // Ce navigateur a prouvé l'accès à la boîte mail : les essais ratés d'avant ne le freinent plus
    setTrustedDevice(res, user)
    res.status(204).end()
}))

// ---------- Google ----------

// Connexion / inscription uniquement. La liaison et la ré-authentification passent par
// POST /api/account/google/link et /reauth (mot de passe ou session requis).
router.get('/google', googleStartLimiter, route(async (req, res) => {
    if (!GOOGLE.enabled) throw new HttpError(404, 'Connexion Google non configurée.')
    if (req.query.mode !== undefined && req.query.mode !== 'login') {
        return res.redirect(`${APP_URL}/#/compte?erreur=invalide`)
    }
    res.redirect(await startGoogleFlow(res, { mode: 'login' }))
}))

function failRedirect(mode, code) {
    if (mode === 'reauth') return `${APP_URL}/#/compte?erreur=reauth`
    if (mode === 'link') return `${APP_URL}/#/compte?erreur=${code}`
    return `${APP_URL}/#/connexion?erreur=${code}`
}

router.get('/google/callback', route(async (req, res) => {
    const entry = takePendingFlow(req, res)
    const fail = (code) => res.redirect(failRedirect(entry?.mode, code))

    if (!GOOGLE.enabled || !entry) return fail('invalide')
    if (req.query.error) return fail('annule')

    let profile
    try {
        profile = await finishGoogleFlow(entry, { code: req.query.code, state: req.query.state })
    } catch (err) {
        console.warn('Connexion Google refusée :', err.message)
        return fail('invalide')
    }

    const linked = db.get('SELECT * FROM users WHERE googleId = ?', profile.sub)

    if (entry.mode === 'link' || entry.mode === 'reauth') {
        // Relu : l'échange avec Google a pris du temps, le compte a pu changer
        const user = req.user && findUserById(req.user.id)
        // Le compte et la session doivent être ceux qui ont démarré la demande
        if (!user || user.id !== entry.userId || req.session?.id !== entry.sessionId) return fail('invalide')

        if (entry.mode === 'reauth') {
            // Google ne renvoie pas toujours auth_time. S'il est présent, il doit être récent ;
            // s'il est absent, on accepte : ce flux vient d'être mené à bout avec un state et
            // un nonce neufs, liés à cette session et à ce navigateur (cookie blocuso_oauth).
            const recent = !profile.authTime || Date.now() - profile.authTime < REAUTH_MAX_AGE
            if (profile.sub !== user.googleId || !recent) return fail('reauth')
            db.update('sessions', req.session.id, { reauthUntil: new Date(Date.now() + REAUTH_VALIDITY).toISOString() })
            return res.redirect(`${APP_URL}/#/compte?reauth=ok`)
        }

        if (linked && linked.id !== user.id) return fail('deja_lie')
        updateUser(user.id, { googleId: profile.sub })
        return res.redirect(`${APP_URL}/#/compte?google=lie`)
    }

    let user = linked
    if (!user) {
        // Pas de liaison automatique avec un compte existant (protection contre le pré-détournement)
        if (findUserByMailbox(profile.email)?.emailVerified) return fail('compte_existant')
        if (!(await checkLimiter(registerLimiter, req, res))) return fail('limite')
        if (!claimMailbox(profile.email)) return fail('compte_existant')
        user = createUser({ name: profile.name || 'Utilisateur', email: profile.email, googleId: profile.sub, emailVerified: true })
    }
    if (user.disabled) return fail('desactive')

    // L'email est vérifié par Google : il peut servir à désigner l'administrateur
    if (ADMIN_EMAIL && profile.email === ADMIN_EMAIL && user.email === ADMIN_EMAIL && user.role !== 'admin') {
        user = updateUser(user.id, { role: 'admin' })
    }

    setTrustedDevice(res, user)
    startSession(req, res, user)
    res.redirect(`${APP_URL}/#/`)
}))

export default router
