// Règles sur les adresses email. Sans dépendance : utilisé aussi pour mettre à jour la base.

const EMAIL_RE = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/

// Boîtes jetables les plus connues : elles servent surtout à créer des comptes à la chaîne
const DISPOSABLE = new Set([
    'yopmail.com', 'yopmail.fr', 'yopmail.net', 'mailinator.com', 'guerrillamail.com', 'guerrillamail.net',
    'guerrillamail.org', 'sharklasers.com', 'grr.la', '10minutemail.com', '10minutemail.net', 'temp-mail.org',
    'temp-mail.io', 'tempmail.com', 'tempmail.net', 'tempail.com', 'tempr.email', 'throwawaymail.com',
    'trashmail.com', 'trashmail.de', 'getnada.com', 'maildrop.cc', 'mailnesia.com', 'mintemail.com',
    'mohmal.com', 'dispostable.com', 'fakeinbox.com', 'emailondeck.com', 'moakt.com', 'jetable.org', 'mail.tm',
    'spamgourmet.com', 'mytemp.email', 'burnermail.io', 'discard.email', 'fakemail.net', 'mailcatch.com',
])

export function normalizeEmail(email) {
    return typeof email === 'string' ? email.trim().toLowerCase() : ''
}

export function validateEmail(email) {
    if (!email || email.length > 254 || !EMAIL_RE.test(email) || /^\.|\.\.|\.@/.test(email)) return 'Adresse email invalide.'
    return null
}

export function isDisposable(email) {
    const parts = email.split('@')[1].split('.')
    // Les sous-domaines aussi (ex. boite.yopmail.com)
    return parts.some((_, i) => DISPOSABLE.has(parts.slice(i).join('.')))
}

// Une même boîte a plusieurs écritures : moi+1@…, m.o.i@gmail.com. Cette clé est la même
// pour toutes : une boîte = un compte.
export function emailKey(email) {
    const at = email.lastIndexOf('@')
    let local = email.slice(0, at).split('+')[0] || email.slice(0, at)
    let domain = email.slice(at + 1)
    if (domain === 'googlemail.com') domain = 'gmail.com'
    if (domain === 'gmail.com') local = local.replaceAll('.', '')
    return `${local}@${domain}`
}
