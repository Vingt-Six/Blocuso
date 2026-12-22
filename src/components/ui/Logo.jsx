// Logo Blocuso (cf. docs/charte-graphique.html) : un crayon pivoté de 12° trace la boucle d'un « b ».
const COLORS = {
    color: { loop: 'var(--color-primary)', body: 'var(--color-primary)', eraser: '#FF7A59', wood: '#FFD9A8', lead: '#241F3D' },
    negative: { loop: '#FFFFFF', body: '#FFFFFF', eraser: '#FF7A59', wood: '#FFD9A8', lead: '#241F3D' },
}

export function LogoMark({ size = 32, variant = 'color' }) {
    const c = COLORS[variant]
    return (
        <svg width={size} height={size * 66 / 57} viewBox="6 0 57 66" aria-hidden="true">
            <path d="M14 56 C30 60 54 56 54 40 C54 26 42 24 34 28" fill="none" stroke={c.loop} strokeWidth="9" strokeLinecap="round" />
            <g transform="rotate(12 14 56)">
                <rect x="8" y="4" width="12" height="8" rx="3" fill={c.eraser} />
                <rect x="8" y="11" width="12" height="33" fill={c.body} />
                <polygon points="8,44 20,44 14,56" fill={c.wood} />
                <polygon points="12.2,52 15.8,52 14,56" fill={c.lead} />
            </g>
        </svg>
    )
}

export function Logo({ variant = 'color', size = 30 }) {
    return (
        <span className={`logo logo-${variant}`}>
            <LogoMark size={size} variant={variant} />
            <span className='logo-word'>blocus<span className='logo-o'>o</span></span>
        </span>
    )
}
