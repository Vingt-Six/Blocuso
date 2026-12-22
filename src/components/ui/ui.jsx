import { useEffect, useState } from 'react'
import './ui.css'
import { Icon } from './Icones'
import { Rond } from './Fournitures'

export { Icon }

// Photo de profil, ou première lettre du nom s'il n'y en a pas (ou si elle ne charge pas)
export function Avatar({ user, size = 36, className = '' }) {
    const [failedUrl, setFailedUrl] = useState(null)
    const initial = user.name.trim().charAt(0).toUpperCase() || '?'
    const showPhoto = user.avatarUrl && failedUrl !== user.avatarUrl
    return (
        <span className={`avatar ${className}`} style={{ width: size, height: size, fontSize: Math.round(size * 0.42) }} aria-hidden="true">
            {showPhoto
                ? <img src={user.avatarUrl} alt="" onError={() => setFailedUrl(user.avatarUrl)} />
                : initial}
        </span>
    )
}

export function ErrorBanner({ error }) {
    if (!error) return null
    return (
        <div className='error-banner' role="alert">
            <Icon name="alert" />
            <span>{error.message ?? String(error)}</span>
        </div>
    )
}

export function PageLoading() {
    return <div className='page-loading'><div className='spinner' /></div>
}

// Une note entourée au stylo : verte si c'est réussi, rouge sinon
export function NoteRonde({ percent, children }) {
    return (
        <span className={`note-ronde ${percent >= 50 ? 'is-good' : 'is-bad'}`}>
            <Rond />
            <span>{children ?? `${percent}%`}</span>
        </span>
    )
}

// Un crayon qui remplit une feuille, ligne après ligne
function PencilAtWork() {
    return (
        <svg className='ai-loader-pencil' viewBox="0 0 120 120" aria-hidden="true">
            <path d="M18 8h66l18 18v88H18Z" fill="#fff" stroke="#241F3D" strokeWidth="3" strokeLinejoin="round" />
            <path d="M84 8v18h18" fill="none" stroke="#241F3D" strokeWidth="3" strokeLinejoin="round" />
            {[44, 66, 88].map((y, i) => <path key={y} className={`ligne ligne-${i}`} pathLength="1" d={`M32 ${y}h54`} />)}
            <g className='mine'>
                <g transform="translate(18 -12) rotate(24 14 56)">
                    <rect x="8" y="14" width="12" height="7" rx="3" fill="#FF7A59" />
                    <rect x="8" y="20" width="12" height="24" fill="#665FAF" />
                    <path d="M8 44h12l-6 12Z" fill="#FFD9A8" />
                </g>
            </g>
        </svg>
    )
}

// Écran affiché pendant que l'IA lit le cours : les générations prennent souvent
// 30 s à 2 min, on fait défiler des étapes pour montrer que ça avance.
export function AiLoader({ title, steps }) {
    const [step, setStep] = useState(0)

    useEffect(() => {
        const timer = setInterval(() => setStep((s) => Math.min(s + 1, steps.length - 1)), 7000)
        return () => clearInterval(timer)
    }, [steps.length])

    return (
        <div className='ai-loader' role="status" aria-live="polite">
            <div className='ai-loader-card'>
                <PencilAtWork />
                <h3>{title}</h3>
                <p>{steps[step]}</p>
            </div>
        </div>
    )
}

export function ConfirmModal({ title, message, confirmLabel = 'Supprimer', onConfirm, onCancel }) {
    return (
        <div className='modal-backdrop' onClick={onCancel}>
            <div className='modal' role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
                <h3>{title}</h3>
                <p className='panel-sub'>{message}</p>
                <div className='modal-actions'>
                    <button className='btn btn-ghost' onClick={onCancel}>Annuler</button>
                    <button className='btn btn-primary' onClick={onConfirm} autoFocus>{confirmLabel}</button>
                </div>
            </div>
        </div>
    )
}
