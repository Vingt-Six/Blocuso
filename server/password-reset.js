import crypto from 'node:crypto'
import { APP_URL, GOOGLE } from './config.js'
import { db } from './db.js'
import { HttpError } from './http.js'
import { sendEmail } from './emails.js'
import { hashPassword, validatePassword } from './auth/password.js'
import { findUserByEmail, findUserById, findUserByMailbox, updateUser } from './users.js'

const LINK_TTL = 30 * 60 * 1000
const HOUR = 60 * 60 * 1000
const MAX_PER_HOUR = 3

const LINK_INVALID = 'Ce lien n\'est plus valable. Demande-en un nouveau.'
const IGNORE = 'Si tu n\'as rien demandé, ignore cet email : ton compte ne change pas.'

// Le lien contient 256 bits de hasard ; la base n'en garde que l'empreinte.
const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex')

// Ne dit jamais si le compte existe : l'appelant a déjà répondu au visiteur.
export async function requestPasswordReset(email) {
    const user = findUserByEmail(email) ?? findUserByMailbox(email)
    if (!user || user.disabled) return

    const now = Date.now()
    db.run('DELETE FROM password_resets WHERE createdAt < ?', new Date(now - HOUR).toISOString())
    // Au-delà, plus d'envoi : personne ne peut inonder la boîte de quelqu'un. Les liens déjà
    // reçus restent valables, donc personne ne peut non plus empêcher le titulaire de s'en servir.
    const { sent } = db.get('SELECT count(*) AS sent FROM password_resets WHERE userId = ?', user.id)
    if (sent >= MAX_PER_HOUR) return

    const token = crypto.randomBytes(32).toString('base64url')
    const tokenHash = hashToken(token)
    db.insert('password_resets', {
        tokenHash,
        userId: user.id,
        createdAt: new Date(now).toISOString(),
        expiresAt: new Date(now + LINK_TTL).toISOString(),
    })

    // Compte Google sans mot de passe : c'est Google qui protège l'accès, on n'ouvre pas une autre porte
    const googleOnly = GOOGLE.enabled && user.googleId && !user.passwordHash
    // APP_URL et jamais l'en-tête Host, qu'un visiteur peut falsifier.
    // Après le #, le jeton n'est transmis à aucun serveur et n'apparaît dans aucun journal.
    const link = `${APP_URL}/#/nouveau-mot-de-passe?jeton=${token}`
    try {
        await sendEmail(user, googleOnly
            ? {
                subject: 'Ta connexion à Blocuso',
                text: `Ton compte Blocuso n'a pas de mot de passe : il utilise Google.\n\nVa sur ${APP_URL}/#/connexion et clique sur « Continuer avec Google ».\n\n${IGNORE}`,
                preview: 'Compte Google, pas de mot de passe',
            }
            : {
                subject: 'Choisis un nouveau mot de passe Blocuso',
                text: `Pour choisir un nouveau mot de passe, ouvre ce lien :\n\n${link}\n\nIl est valable 30 minutes et ne sert qu'une fois. Ne le transmets à personne.\n\n${IGNORE}`,
                preview: `Nouveau mot de passe : ${link}`,
            })
    } catch {
        // Rien n'est parti : cet essai ne compte pas (l'erreur est déjà dans le journal)
        db.run('DELETE FROM password_resets WHERE tokenHash = ?', tokenHash)
    }
}

function userForToken(token) {
    const row = typeof token === 'string' && token.length < 100
        ? db.get('SELECT * FROM password_resets WHERE tokenHash = ?', hashToken(token))
        : null
    const user = row && Date.parse(row.expiresAt) > Date.now() ? findUserById(row.userId) : null
    if (!user || user.disabled || (GOOGLE.enabled && user.googleId && !user.passwordHash)) throw new HttpError(400, LINK_INVALID, 'lien_invalide')
    return user
}

export async function resetPassword(token, password) {
    // Le lien d'abord : sans lui, aucun calcul coûteux
    userForToken(token)
    const invalid = validatePassword(password)
    if (invalid) throw new HttpError(400, invalid)
    const passwordHash = await hashPassword(password)

    const user = db.transaction(() => {
        // Relu après l'attente : le même lien a pu servir entre-temps
        const current = userForToken(token)
        const changes = { passwordHash, emailVerified: true } // le lien reçu prouve l'adresse
        // Adresse jamais confirmée : le compte a pu être préparé par quelqu'un d'autre, avec son Google
        if (!current.emailVerified) changes.googleId = null
        db.run('DELETE FROM sessions WHERE userId = ?', current.id)
        db.run('DELETE FROM email_codes WHERE userId = ?', current.id)
        return updateUser(current.id, changes) // efface aussi les liens en attente
    })

    sendEmail(user, {
        subject: 'Ton mot de passe Blocuso a changé',
        text: `Le mot de passe de ton compte Blocuso vient d'être changé, et tous tes appareils ont été déconnectés.\n\nSi ce n'est pas toi, choisis tout de suite un nouveau mot de passe : ${APP_URL}/#/mot-de-passe-oublie`,
        preview: 'Mot de passe changé',
    }).catch(() => {})
    return user
}
