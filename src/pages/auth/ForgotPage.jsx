import { useState } from 'react'
import AuthBook from './AuthBook'
import { api } from '../../api'
import { ErrorBanner } from '../../components/ui/ui'

// Mot de passe oublié : demande du lien par email
function ForgotPage({ email, setEmail }) {
    const [sentTo, setSentTo] = useState(null)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState(null)

    async function handleSubmit(e) {
        e.preventDefault()
        setBusy(true)
        setError(null)
        try {
            await api.forgotPassword(email.trim())
            setSentTo(email.trim())
        } catch (err) {
            setError(err)
        }
        setBusy(false)
    }

    if (sentTo) {
        return (
            <AuthBook owner={sentTo.split('@')[0]}>
                <h1>Va voir tes emails</h1>
                <div role="status">
                    <p className='auth-intro'>
                        Si <strong>{sentTo}</strong> a un compte Blocuso, un lien vient de partir. Il est valable 30 minutes.
                    </p>
                    <p className='auth-intro'>Rien après deux minutes ? Regarde dans tes spams et vérifie l'adresse.</p>
                </div>
                <div className='auth-more'>
                    <button type="button" onClick={() => setSentTo(null)}>Corriger ou renvoyer</button>
                    <a href="#/connexion">Se connecter</a>
                </div>
            </AuthBook>
        )
    }

    return (
        <AuthBook owner={email.trim().split('@')[0]}>
            <h1>Mot de passe perdu</h1>
            <p className='auth-intro'>Donne ton email : on t'envoie un lien pour en choisir un nouveau.</p>
            <form className='auth-form' onSubmit={handleSubmit}>
                <div className='field'>
                    <label className='field-label' htmlFor="forgot-email">Email</label>
                    <input
                        id="forgot-email"
                        className='input'
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        autoComplete="username"
                        maxLength={254}
                        required
                        autoFocus
                    />
                </div>
                <div aria-live="polite">{error && <ErrorBanner error={error} />}</div>
                <button className='btn auth-submit' disabled={busy}>{busy ? 'Envoi…' : 'Recevoir le lien'}</button>
            </form>
            <div className='auth-more'><a href="#/connexion">Revenir à la connexion</a></div>
        </AuthBook>
    )
}

export default ForgotPage
