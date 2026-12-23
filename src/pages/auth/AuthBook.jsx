import './AuthPage.css'
import { Logo } from '../../components/ui/Logo'
import { Gomme, TailleCrayon, Tasse } from '../../components/ui/Fournitures'

// Le cahier ouvert, commun à toutes les pages de connexion : la couverture et sa feuille.
function AuthBook({ owner, isNew = false, homeLink = true, children }) {
    const logo = <Logo variant="negative" size={28} />
    return (
        <div className={`auth-page ${isNew ? 'is-new' : ''}`}>
            <div className='auth-book'>
                <aside className='auth-cover'>
                    {homeLink
                        ? <a href="#/" className='auth-logo' aria-label="Retour à l'accueil de Blocuso">{logo}</a>
                        : <span className='auth-logo'>{logo}</span>}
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
                <main className='auth-sheet'>{children}</main>
            </div>
        </div>
    )
}

export default AuthBook
