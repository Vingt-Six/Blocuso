import { useState } from 'react'
import AuthBook from './AuthBook'
import { api } from '../../api'
import { useAuth } from '../../auth/context'
import { navigate } from '../../router'
import { ErrorBanner } from '../../components/ui/ui'
import PasswordField from '../../components/ui/PasswordField'

// Page ouverte depuis le lien reçu par email
function ResetPage({ token }) {
    const { signedOut } = useAuth()
    const [password, setPassword] = useState('')
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState(null)
    const expired = !token || error?.code === 'lien_invalide'

    async function handleSubmit(e) {
        e.preventDefault()
        setBusy(true)
        setError(null)
        try {
            await api.resetPassword(token, password)
            // Tous les appareils sont déconnectés, celui-ci compris
            signedOut()
            navigate('/connexion?info=mot-de-passe')
        } catch (err) {
            setError(err)
            setBusy(false)
        }
    }

    if (expired) {
        return (
            <AuthBook owner="">
                <h1>Ce lien est mort</h1>
                <p className='auth-intro' role="status">
                    Ce lien n'est plus valable : il a plus de 30 minutes, ou il a déjà servi. Ton mot de passe n'a pas été modifié par cette page.
                </p>
                <a className='btn auth-submit' href="#/mot-de-passe-oublie">Demander un nouveau lien</a>
            </AuthBook>
        )
    }

    return (
        <AuthBook owner="">
            <h1>Nouveau mot de passe</h1>
            <p className='auth-intro'>Par sécurité, tous tes appareils seront déconnectés.</p>
            <form className='auth-form' onSubmit={handleSubmit}>
                <PasswordField
                    id="reset-password"
                    label="Nouveau mot de passe"
                    value={password}
                    onChange={setPassword}
                    autoComplete="new-password"
                    minLength={10}
                    hint="Au moins 10 caractères. Une phrase facile à retenir, c'est parfait."
                    autoFocus
                />
                <div aria-live="polite">{error && <ErrorBanner error={error} />}</div>
                <button className='btn auth-submit' disabled={busy}>{busy ? 'Enregistrement…' : 'Changer mon mot de passe'}</button>
            </form>
        </AuthBook>
    )
}

export default ResetPage
