import { useState } from 'react'
import './AuthPage.css'
import { authErrorMessage, GOOGLE_LOGIN_URL } from '../../api'
import { useAuth } from '../../auth/context'
import { ErrorBanner } from '../../components/ui/ui'
import PasswordField from '../../components/ui/PasswordField'
import { Logo } from '../../components/ui/Logo'
import { Gomme, TailleCrayon, Tasse } from '../../components/ui/Fournitures'

// Le crayon du logo se pose au bout de ce qu'on écrit et suit le texte.
let ruler
function textWidth(input) {
    ruler ??= document.createElement('canvas').getContext('2d')
    ruler.font = getComputedStyle(input).font
    return ruler.measureText(input.type === 'password' ? '•'.repeat(input.value.length) : input.value).width
}

function usePencil() {
    const [pencil, setPencil] = useState({ x: 0, y: 0, visible: false, strokes: 0 })

    function follow(e) {
        const input = e.target
        if (input.tagName !== 'INPUT') return
        const box = input.getBoundingClientRect()
        const form = e.currentTarget.getBoundingClientRect()
        const room = input.clientWidth - parseFloat(getComputedStyle(input).paddingRight) - 6
        setPencil((p) => ({
            x: box.left - form.left + Math.min(textWidth(input), room) + 5,
            y: box.bottom - form.top - 7,
            visible: true,
            strokes: p.strokes + (e.type === 'input' ? 1 : 0),
        }))
    }

    return {
        pencil,
        handlers: { onFocus: follow, onInput: follow, onBlur: () => setPencil((p) => ({ ...p, visible: false })) },
    }
}

function Pencil({ x, y, visible, strokes }) {
    return (
        <span className={`auth-pencil ${visible ? 'is-visible' : ''}`} style={{ transform: `translate(${x}px, ${y}px)` }} aria-hidden="true">
            {/* La clé change à chaque lettre : le petit mouvement d'écriture repart */}
            <svg key={strokes} className={strokes ? 'is-writing' : ''} viewBox="0 0 34 34">
                <g transform="rotate(45 2 32)">
                    <rect x="-2.500" y="-9" width="9" height="6" rx="2" fill="#FF7A59" />
                    <rect x="-2.500" y="-4" width="9" height="26" fill="var(--color-primary)" />
                    <path d="M-2.500 22h9L2 32Z" fill="#FFD9A8" />
                    <path d="M.4 28.500h3.200L2 32Z" fill="var(--ink)" />
                </g>
            </svg>
        </span>
    )
}

function GoogleLogo() {
    return (
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
            <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5Z" />
            <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7Z" />
            <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2A11.9 11.9 0 0 1 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44Z" />
            <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3a12 12 0 0 1-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5Z" />
        </svg>
    )
}

function AuthPage({ mode, errorCode }) {
    const { login, register, googleEnabled, error: sessionError, retry } = useAuth()
    const isRegister = mode === 'register'

    const [name, setName] = useState('')
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [submitting, setSubmitting] = useState(false)
    const [error, setError] = useState(null)

    const { pencil, handlers } = usePencil()
    // L'étiquette du cahier se remplit pendant la saisie
    const owner = isRegister ? name.trim() : email.trim().split('@')[0]

    const urlError = errorCode ? authErrorMessage(errorCode) : null

    async function handleSubmit(e) {
        e.preventDefault()
        setSubmitting(true)
        setError(null)
        try {
            if (isRegister) await register(name.trim(), email.trim(), password)
            else await login(email.trim(), password)
            // La connexion réussie démonte cette page : pas de setState après coup
        } catch (err) {
            setError(err)
            setSubmitting(false)
        }
    }

    return (
        <div className={`auth-page ${isRegister ? 'is-new' : ''}`}>
            <div className='auth-book'>
                <aside className='auth-cover'>
                    <a href="#/" className='auth-logo' aria-label="Retour à l'accueil de Blocuso">
                        <Logo variant="negative" size={28} />
                    </a>
                    <div className='auth-label' aria-hidden="true">
                        <span>Ce cahier appartient à</span>
                        <strong>{owner}</strong>
                    </div>
                    <div className='auth-desk' aria-hidden="true">
                        <Tasse />
                        <TailleCrayon />
                        <Gomme />
                    </div>
                </aside>

                <main className='auth-sheet'>
                    <nav className='auth-tabs' aria-label="Connexion ou inscription">
                        <a href="#/connexion" aria-current={isRegister ? undefined : 'page'}>Se connecter</a>
                        <a href="#/inscription" aria-current={isRegister ? 'page' : undefined}>S'inscrire</a>
                    </nav>

                    <h1>{isRegister ? 'Ton nouveau cahier' : 'Content de te revoir'}</h1>
                    <p className='auth-intro'>
                        {isRegister
                            ? 'Crée ton compte, puis importe ton premier cours.'
                            : 'Tes cours et tes flashcards sont restés à la bonne page.'}
                    </p>

                    {sessionError && (
                        <div className='auth-alert'>
                            <ErrorBanner error={sessionError} />
                            <button className='btn btn-ghost btn-sm' onClick={retry}>Réessayer</button>
                        </div>
                    )}
                    {urlError && <ErrorBanner error={urlError} />}

                    {googleEnabled && (
                        <>
                            <a className='btn btn-ghost auth-google' href={GOOGLE_LOGIN_URL}>
                                <GoogleLogo />
                                Continuer avec Google
                            </a>
                            <div className='auth-divider'><span>ou avec ton email</span></div>
                        </>
                    )}

                    <form className='auth-form' onSubmit={handleSubmit} {...handlers}>
                        {isRegister && (
                            <div className='field'>
                                <label className='field-label' htmlFor="auth-name">Prénom ou pseudo</label>
                                <input
                                    id="auth-name"
                                    className='input'
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    autoComplete="name"
                                    maxLength={60}
                                    required
                                    autoFocus
                                />
                            </div>
                        )}
                        <div className='field'>
                            <label className='field-label' htmlFor="auth-email">Email</label>
                            <input
                                id="auth-email"
                                className='input'
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                autoComplete={isRegister ? 'email' : 'username'}
                                maxLength={254}
                                required
                                autoFocus={!isRegister}
                            />
                        </div>
                        <PasswordField
                            id="auth-password"
                            label="Mot de passe"
                            value={password}
                            onChange={setPassword}
                            autoComplete={isRegister ? 'new-password' : 'current-password'}
                            minLength={isRegister ? 10 : undefined}
                            hint={isRegister ? 'Au moins 10 caractères. Une phrase facile à retenir, c\'est parfait.' : undefined}
                        />

                        <div aria-live="polite">
                            <ErrorBanner error={error} />
                        </div>

                        <button className='btn auth-submit' disabled={submitting}>
                            {submitting
                                ? (isRegister ? 'Création du compte…' : 'Connexion…')
                                : (isRegister ? 'Créer mon compte' : 'Se connecter')}
                        </button>
                        <Pencil {...pencil} />
                    </form>
                </main>
            </div>
        </div>
    )
}

export default AuthPage
