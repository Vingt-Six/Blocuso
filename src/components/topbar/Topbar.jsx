import './Topbar.css'
import { navigate } from '../../router'
import { useAuth } from '../../auth/context'
import { Icon } from '../ui/Icones'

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
            <h1>{title ?? `Salut ${firstName}, on révise quoi ?`}</h1>
            <form className='topbar-search' onSubmit={handleSearch} role="search">
                <Icon name="search" />
                <input type="search" name="q" placeholder="Chercher un cours" aria-label="Chercher un cours" />
            </form>
        </header>
    )
}

export default Topbar
