import crypto from 'node:crypto'
import nodemailer from 'nodemailer'
import { MAIL, IS_PROD } from './config.js'
import { db } from './db.js'
import { HttpError } from './http.js'
import { sign } from './auth/throttle.js'

const CODE_TTL = 15 * 60 * 1000
const RESEND_DELAY = 60 * 1000
const MAX_ATTEMPTS = 5

// Sans serveur d'envoi, le code s'affiche dans le terminal : pratique en développement,
// interdit en production.
export const canSendEmails = MAIL.enabled || !IS_PROD

const transport = MAIL.enabled && nodemailer.createTransport({
    host: MAIL.host,
    port: MAIL.port,
    secure: MAIL.port === 465,
    // Jamais de mot de passe envoyé en clair sur internet
    requireTLS: MAIL.port !== 465 && !['localhost', '127.0.0.1'].includes(MAIL.host),
    auth: MAIL.user ? { user: MAIL.user, pass: MAIL.pass } : undefined,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
})

// `preview` : ce qui s'affiche dans le terminal en développement, à la place de l'email
export async function sendEmail(user, { subject, text, preview }) {
    if (!transport) {
        if (!IS_PROD) console.log(`✉️  Email pour ${user.email} : ${preview}`)
        return
    }
    try {
        // Le nom choisi à l'inscription n'est pas repris : il servirait à envoyer du spam en notre nom
        await transport.sendMail({ from: MAIL.from, to: { name: '', address: user.email }, subject, text })
    } catch (err) {
        console.error('Envoi de l\'email impossible :', err.message)
        throw new HttpError(502, 'L\'email n\'a pas pu être envoyé. Réessaie dans un instant.')
    }
}

// Le code n'est jamais enregistré en clair
const hashCode = (userId, code) => sign(`email:${userId}:${code}`)

export async function sendVerificationCode(user) {
    const previous = db.get('SELECT sentAt FROM email_codes WHERE userId = ?', user.id)
    if (previous && Date.now() - Date.parse(previous.sentAt) < RESEND_DELAY) {
        throw new HttpError(429, 'Un code vient d\'être envoyé. Attends une minute avant d\'en redemander un.')
    }
    const code = String(crypto.randomInt(1_000_000)).padStart(6, '0')
    const now = Date.now()
    db.transaction(() => {
        db.run('DELETE FROM email_codes WHERE userId = ?', user.id)
        db.insert('email_codes', {
            userId: user.id,
            codeHash: hashCode(user.id, code),
            attempts: 0,
            sentAt: new Date(now).toISOString(),
            expiresAt: new Date(now + CODE_TTL).toISOString(),
        })
    })
    try {
        await sendEmail(user, {
            subject: `${code} est ton code Blocuso`,
            text: `Ton code Blocuso : ${code}\n\nIl est valable 15 minutes. Ne le donne à personne.\nSi tu n'as pas créé de compte sur Blocuso, ignore cet email.`,
            preview: code,
        })
    } catch (err) {
        // Rien n'est parti : on peut réessayer tout de suite
        db.run('DELETE FROM email_codes WHERE userId = ?', user.id)
        throw err
    }
}

export function verifyCode(user, code) {
    const row = db.get('SELECT * FROM email_codes WHERE userId = ?', user.id)
    if (!row || Date.parse(row.expiresAt) <= Date.now() || row.attempts >= MAX_ATTEMPTS) {
        throw new HttpError(400, 'Ce code n\'est plus valable. Demande-en un nouveau.')
    }
    db.run('UPDATE email_codes SET attempts = attempts + 1 WHERE userId = ?', user.id)
    const given = Buffer.from(hashCode(user.id, typeof code === 'string' ? code.replace(/\s/g, '') : ''))
    if (!crypto.timingSafeEqual(given, Buffer.from(row.codeHash))) {
        throw new HttpError(400, 'Ce code n\'est pas le bon. Vérifie le dernier email reçu.')
    }
    db.transaction(() => {
        db.update('users', user.id, { emailVerified: true })
        db.run('DELETE FROM email_codes WHERE userId = ?', user.id)
    })
}
