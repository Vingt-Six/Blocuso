import { useEffect, useState } from 'react'
import './Sidebar.css'
import UserMenu from './UserMenu'
import { Icon } from '../ui/Icones'
import { Logo, LogoMark } from '../ui/Logo'
import { CahierOnglet, CartesOnglet, CleOnglet, CopieOnglet, Lampe } from '../ui/Fournitures'

const STORAGE_KEY = 'blocuso-sidebar-collapsed'

const links = [
    { label: 'Accueil', section: 'home', href: '#/', Objet: Lampe },
    { label: 'Mes cours', section: 'courses', href: '#/cours', Objet: CahierOnglet },
    { label: 'Flashcards', section: 'flashcards', href: '#/flashcards', Objet: CartesOnglet },
    { label: 'Mes résultats', section: 'results', href: '#/resultats', Objet: CopieOnglet },
]

const adminLink = { label: 'Admin', section: 'admin', href: '#/admin', Objet: CleOnglet }

function Sidebar({ active, isAdmin }) {
    // Sidebar repliée (icônes seules) ou dépliée ; le choix est mémorisé dans le navigateur
    const [collapsed, setCollapsed] = useState(() => localStorage.getItem(STORAGE_KEY) === '1')

    useEffect(() => {
        localStorage.setItem(STORAGE_KEY, collapsed ? '1' : '0')
    }, [collapsed])

    return (
        <aside className={`sidebar${collapsed ? ' is-collapsed' : ''}`}>
            <div className='sidebar-header'>
                <a href="#/" className='sidebar-logo' aria-label='Blocuso, accueil'>
                    {collapsed ? <LogoMark variant="negative" size={30} /> : <Logo variant="negative" size={26} />}
                </a>
                <button
                    className='sidebar-toggle'
                    onClick={() => setCollapsed(!collapsed)}
                    aria-label={collapsed ? 'Déplier le menu' : 'Replier le menu'}
                    aria-expanded={!collapsed}
                    title={collapsed ? 'Déplier le menu' : 'Replier le menu'}
                >
                    <Icon name={collapsed ? 'unfold' : 'fold'} size={18} />
                </button>
            </div>
            <nav className='sidebar-links'>
                {(isAdmin ? [...links, adminLink] : links).map((link) => (
                    <a
                        href={link.href}
                        key={link.label}
                        className={link.section === active ? 'active' : ''}
                        aria-current={link.section === active ? 'page' : undefined}
                        aria-label={collapsed ? link.label : undefined}
                        title={collapsed ? link.label : undefined}
                    >
                        <link.Objet />
                        <span className='sidebar-label'>{link.label}</span>
                    </a>
                ))}
            </nav>
            <div className='sidebar-footer'>
                <UserMenu collapsed={collapsed} />
            </div>
        </aside>
    )
}

export default Sidebar;
