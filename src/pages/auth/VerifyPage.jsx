import { useState } from 'react'
import './AuthPage.css'
import { api } from '../../api'
import { useAuth } from '../../auth/context'
import { navigate } from '../../router'
import { ErrorBanner } from '../../components/ui/ui'
import { Logo } from '../../components/ui/Logo'
import { Gomme, TailleCrayon, Tasse } from '../../components/ui/Fournitures'

const LENGTH = 6

// Après l'inscription : le compte s'ouvre une fois l'adresse email confirmée par un code.
function VerifyPage() {
    const { user, setUser, logout } = useAuth()
    const [code, setCode] = useState('')
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState(null)
    const [sent, setSent] = useState(false)

    async function verify(value) {
        setBusy(true)
        setError(null)
        setSent(false)
        try {
            const updated = await api.verifyEmail(value)
            setUser(updated.user) // démonte cette page
            navigate('/')
        } catch (err) {
            setError(err)
            setCode('')
            setBusy(false)
        }
    }

    function handleChange(e) {
        const value = e.target.value.replace(/\D/g, '').slice(0, LENGTH)
        setCode(value)
        // Le dernier chiffre suffit : pas besoin de cliquer
        if (value.length === LENGTH && !busy) verify(value)
    }

    async function resend() {
        setError(null)
        setSent(false)
        try {
            await api.sendEmailCode()
            setSent(true)
        } catch (err) {
            setError(err)
        }
    }

    async function changeAddress() {
        await logout().catch(() => {})
        navigate('/inscription')
    }

    return (
        <div className='auth-page is-new'>
            <div className='auth-book'>
                <aside className='auth-cover'>
                    <span className='auth-logo'><Logo variant="negative" size={28} /></span>
                    <div className='auth-label' aria-hidden="true">
                        <span>Ce cahier appartient à</span>
                        <strong>{user.name}</strong>
                    </div>
                    <div className='auth-desk' aria-hidden="true">
                        <Tasse />
                        <TailleCrayon />
                        <Gomme />
                    </div>
                </aside>

                <main className='auth-sheet'>
                    <h1>Encore un code</h1>
                    <p className='auth-intro'>
                        On vient de l'envoyer à <strong>{user.email}</strong>. Il est valable 15 minutes. Regarde aussi dans tes spams.
                    </p>

                    <form className='auth-form' onSubmit={(e) => { e.preventDefault(); verify(code) }}>
                        <div className='field'>
                            <label className='field-label' htmlFor="verify-code">Code à 6 chiffres</label>
                            <input
                                id="verify-code"
                                className='input auth-code'
                                value={code}
                                onChange={handleChange}
                                inputMode="numeric"
                                autoComplete="one-time-code"
                                readOnly={busy}
                                required
                                autoFocus
                            />
                        </div>
                        <div aria-live="polite">
                            {error && <ErrorBanner error={error} />}
                            {sent && <p className='auth-sent'>C'est renvoyé. Utilise le dernier code reçu.</p>}
                        </div>
                        <button className='btn auth-submit' disabled={busy || code.length < LENGTH}>
                            {busy ? 'Vérification…' : 'Confirmer mon adresse'}
                        </button>
                    </form>

                    <div className='auth-more'>
                        <button type="button" onClick={resend}>Renvoyer le code</button>
                        <button type="button" onClick={changeAddress}>Changer d'adresse</button>
                    </div>
                </main>
            </div>
        </div>
    )
}

export default VerifyPage
