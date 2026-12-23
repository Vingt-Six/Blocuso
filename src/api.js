export const UNAUTHORIZED_EVENT = 'blocuso:unauthorized'

async function request(path, { method = 'GET', body } = {}) {
    const isForm = body instanceof FormData
    let res
    try {
        res = await fetch(`/api${path}`, {
            method,
            credentials: 'same-origin',
            headers: body && !isForm ? { 'Content-Type': 'application/json' } : undefined,
            body: body && !isForm ? JSON.stringify(body) : body,
        })
    } catch {
        throw new Error('Impossible de joindre le serveur. Vérifie ta connexion.')
    }
    if (res.status === 204) return null
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
        // Session expirée ou révoquée : on prévient l'application pour revenir à l'écran de connexion
        if (res.status === 401 && !path.startsWith('/auth/')) {
            window.dispatchEvent(new CustomEvent(UNAUTHORIZED_EVENT, { detail: data.code }))
        }
        const error = new Error(data.error || (res.status === 500 || res.status === 504
            ? 'Le serveur ne répond pas. Lance-le avec "npm run dev".'
            : `Erreur ${res.status}`))
        error.status = res.status
        error.code = data.code
        throw error
    }
    return data
}

export const api = {
    courses: () => request('/courses'),
    course: (id) => request(`/courses/${id}`),
    createCourse: (files, title) => {
        const form = new FormData()
        for (const f of files) form.append('files', f)
        if (title) form.append('title', title)
        return request('/courses', { method: 'POST', body: form })
    },
    renameCourse: (id, title) => request(`/courses/${id}`, { method: 'PATCH', body: { title } }),
    deleteCourse: (id) => request(`/courses/${id}`, { method: 'DELETE' }),

    usage: () => request('/usage'),
    generateExam: (courseId, options) => request(`/courses/${courseId}/exams`, { method: 'POST', body: options }),
    exam: (id) => request(`/exams/${id}`),
    deleteExam: (id) => request(`/exams/${id}`, { method: 'DELETE' }),

    submitAttempt: (examId, answers, durationSeconds) =>
        request(`/exams/${examId}/attempts`, { method: 'POST', body: { answers, durationSeconds } }),
    attempts: () => request('/attempts'),
    attempt: (id) => request(`/attempts/${id}`),

    flashcards: (courseId) => request(`/courses/${courseId}/flashcards`),
    generateFlashcards: (courseId, count) =>
        request(`/courses/${courseId}/flashcards/generate`, { method: 'POST', body: { count } }),
    addFlashcard: (courseId, card) => request(`/courses/${courseId}/flashcards`, { method: 'POST', body: card }),
    updateFlashcard: (id, changes) => request(`/flashcards/${id}`, { method: 'PATCH', body: changes }),
    deleteFlashcard: (id) => request(`/flashcards/${id}`, { method: 'DELETE' }),

    authConfig: () => request('/auth/config'),
    me: () => request('/auth/me'),
    register: (name, email, password) => request('/auth/register', { method: 'POST', body: { name, email, password } }),
    login: (email, password) => request('/auth/login', { method: 'POST', body: { email, password } }),
    forgotPassword: (email) => request('/auth/password/forgot', { method: 'POST', body: { email } }),
    resetPassword: (token, password) => request('/auth/password/reset', { method: 'POST', body: { token, password } }),
    logout: () => request('/auth/logout', { method: 'POST' }),

    verifyEmail: (code) => request('/account/email/verify', { method: 'POST', body: { code } }),
    sendEmailCode: () => request('/account/email/send', { method: 'POST' }),
    updateAccount: (changes) => request('/account', { method: 'PATCH', body: changes }),
    changePassword: (currentPassword, newPassword) =>
        request('/account/password', { method: 'POST', body: { currentPassword, newPassword } }),
    logoutOthers: () => request('/account/logout-all', { method: 'POST' }),
    linkGoogle: (password) => request('/account/google/link', { method: 'POST', body: { password } }),
    unlinkGoogle: (password) => request('/account/google/unlink', { method: 'POST', body: { password } }),
    googleReauth: () => request('/account/google/reauth', { method: 'POST' }),
    uploadAvatar: (blob) => {
        const form = new FormData()
        form.append('avatar', blob, 'avatar')
        return request('/account/avatar', { method: 'POST', body: form })
    },
    removeAvatar: () => request('/account/avatar', { method: 'DELETE' }),
    deleteAccount: (payload) => request('/account', { method: 'DELETE', body: payload }),

    adminStats: () => request('/admin/stats'),
    adminUsers: () => request('/admin/users'),
    adminUpdateUser: (id, changes) => request(`/admin/users/${id}`, { method: 'PATCH', body: changes }),
    adminDeleteUser: (id) => request(`/admin/users/${id}`, { method: 'DELETE' }),
}

export const GOOGLE_LOGIN_URL = '/api/auth/google?mode=login'

// Codes renvoyés par le serveur après la connexion Google (#/connexion?erreur=...)
export const AUTH_ERRORS = {
    annule: 'La connexion avec Google a été annulée.',
    invalide: 'La connexion avec Google a échoué. Réessaie.',
    compte_existant: 'Un compte existe déjà avec cet email. Connecte-toi avec ton mot de passe, puis associe Google depuis « Mon compte ».',
    deja_lie: 'Ce compte Google est déjà associé à un autre compte Blocuso.',
    autre_appareil: 'Ton compte a été ouvert sur un autre appareil : 2 maximum en même temps. Si ce n\'est pas toi, change ton mot de passe.',
    desactive: 'Ce compte est désactivé.',
    reauth: 'La confirmation avec Google a échoué, réessaie.',
    limite: 'Trop de comptes créés récemment depuis ta connexion. Réessaie plus tard.',
}

// Message pour un code ?erreur= : un code inconnu donne le message générique
export function authErrorMessage(code) {
    return Object.hasOwn(AUTH_ERRORS, code) ? AUTH_ERRORS[code] : AUTH_ERRORS.invalide
}

export const ACCEPTED_FILES = '.pdf,.docx,.txt,.md,.png,.jpg,.jpeg,.webp,.gif'

export function formatDate(iso) {
    return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
}

// Recadre la photo choisie en carré 256 × 256 (centré) avant l'envoi :
// fichier léger, et toutes les photos ont le même format.
export async function prepareAvatar(file, size = 256) {
    const url = URL.createObjectURL(file)
    try {
        const img = await new Promise((resolve, reject) => {
            const image = new Image()
            image.onload = () => resolve(image)
            image.onerror = () => reject(new Error("Impossible de lire cette image. Essaie une photo JPG ou PNG."))
            image.src = url
        })
        const side = Math.min(img.naturalWidth, img.naturalHeight)
        const canvas = document.createElement('canvas')
        canvas.width = size
        canvas.height = size
        const ctx = canvas.getContext('2d')
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, size, size)
        const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.88))
        if (!blob) throw new Error("Impossible de préparer cette image.")
        return blob
    } finally {
        URL.revokeObjectURL(url)
    }
}
