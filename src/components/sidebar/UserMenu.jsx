import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../../auth/context'
import { Avatar, Icon } from '../ui/ui'

function UserMenu({ collapsed }) {
    const { user, isAdmin, logout } = useAuth()
    const [open, setOpen] = useState(false)
    const ref = useRef(null)

    // Fermeture au clic extérieur ou avec Échap
    useEffect(() => {
        if (!open) return
        function onPointer(e) {
            if (!ref.current?.contains(e.target)) setOpen(false)
        }
        function onKey(e) {
            if (e.key === 'Escape') {
                setOpen(false)
                ref.current?.querySelector('.user-menu-trigger')?.focus()
            }
        }
        document.addEventListener('mousedown', onPointer)
        document.addEventListener('keydown', onKey)
        return () => {
            document.removeEventListener('mousedown', onPointer)
            document.removeEventListener('keydown', onKey)
        }
    }, [open])

    return (
        <div className='user-menu' ref={ref}>
            <button
                className='user-menu-trigger'
                onClick={() => setOpen(!open)}
                aria-haspopup="menu"
                aria-expanded={open}
                aria-label={`Menu de ${user.name}`}
                title={collapsed ? user.name : undefined}
            >
                <Avatar user={user} size={36} className='user-avatar' />
                <span className='user-menu-identity sidebar-label'>
                    <span className='user-menu-trigger-name'>{user.name}</span>
                </span>
            </button>
            {open && (
                <div className='user-menu-panel' role="menu">
                    <div className='user-menu-header'>
                        <span className='user-menu-name'>{user.name}</span>
                        <span className='user-menu-email'>{user.email}</span>
                    </div>
                    <a href="#/compte" role="menuitem" onClick={() => setOpen(false)}>
                        <Icon name="user" size={16} /> Mon compte
                    </a>
                    {isAdmin && (
                        <a href="#/admin" role="menuitem" onClick={() => setOpen(false)}>
                            <Icon name="shield" size={16} /> Administration
                        </a>
                    )}
                    <button role="menuitem" onClick={logout}>
                        <Icon name="logout" size={16} /> Se déconnecter
                    </button>
                </div>
            )}
        </div>
    )
}

export default UserMenu
