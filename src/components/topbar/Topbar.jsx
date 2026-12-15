import './Topbar.css'
import { navigate } from '../../router'
import { useAuth } from '../../auth/context'

function Topbar({ title }) {
    const { user } = useAuth()
    const firstName = user.name.trim().split(/\s+/)[0]

    function handleSearch(e) {
        e.preventDefault()
        const q = new FormData(e.currentTarget).get('q').trim()
        navigate(q ? `/cours?q=${encodeURIComponent(q)}` : '/cours')
    }

    return (
        <header className='topbar'>
            <div>
                <p className='topbar-eyebrow'>Bon retour {firstName} 👋</p>
                <h2>{title ?? "Qu'est-ce qu'on révise aujourd'hui ?"}</h2>
            </div>

            <div className='topbar-actions'>
                <form className='topbar-search' onSubmit={handleSearch} role="search">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="11" cy="11" r="7" />
                        <path d="m21 21-4.3-4.3" />
                    </svg>
                    <input type="text" name="q" placeholder="Rechercher un cours..." />
                </form>
            </div>
        </header>
    )
}

export default Topbar;
