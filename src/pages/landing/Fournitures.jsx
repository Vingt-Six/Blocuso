// Pictogrammes maison : des fournitures de bureau dessinées dans le langage du logo
// (formes plates, extrémités arrondies, gomme corail, bois clair, citron).
// Les groupes .f-move bougent au survol, voir LandingPage.css.
const INK = '#241F3D'
const VIOLET = '#665FAF'
const LIME = '#C6F432'
const CORAL = '#FF7A59'
const WOOD = '#FFD9A8'

function Objet({ name, children }) {
    return <svg className={`f-objet f-${name}`} viewBox="0 0 64 64" aria-hidden="true">{children}</svg>
}

export function Trombone() {
    return (
        <Objet name="trombone">
            <path d="M12 10h30l12 12v34H12Z" fill="#fff" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
            <path d="M42 10v12h12" fill="none" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
            <path className="f-move" d="M19 26V11a6.500 6.500 0 0 1 13 0v21a4 4 0 0 1-8 0V14" fill="none" stroke={VIOLET} strokeWidth="4" strokeLinecap="round" />
            <path d="M22 46h22" stroke={LIME} strokeWidth="6" strokeLinecap="round" />
        </Objet>
    )
}

export function TailleCrayon() {
    return (
        <Objet name="taille">
            <g className="f-move">
                <rect x="36" y="25" width="17" height="12" fill={LIME} />
                <rect x="53" y="25" width="7" height="12" rx="2.500" fill={CORAL} />
            </g>
            <path d="M8 14h30v34H8l5-17Z" fill={VIOLET} />
            <path d="M15 40 33 22" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
            <circle cx="24" cy="31" r="2.500" fill={INK} />
            <path d="M10 56c4-6 9-6 11-1s7 4 10-2" fill="none" stroke={WOOD} strokeWidth="5" strokeLinecap="round" />
        </Objet>
    )
}

export function Tasse() {
    return (
        <Objet name="tasse">
            <g className="f-move" fill="none" stroke={VIOLET} strokeWidth="4" strokeLinecap="round">
                <path d="M20 17c-4-4 4-7 0-12" />
                <path d="M32 17c-4-4 4-7 0-12" />
            </g>
            <path d="M43 31h5a7 7 0 0 1 0 14h-6" fill="none" stroke={INK} strokeWidth="5" />
            <path d="M8 24h36v20a13 13 0 0 1-13 13H21A13 13 0 0 1 8 44Z" fill={INK} />
            <path d="M13 24h26v5a3 3 0 0 1-6 0v0a3 3 0 0 0-6 0v7a3 3 0 0 1-6 0v-6a4 4 0 0 0-8 0Z" fill={LIME} />
        </Objet>
    )
}

export function Gomme() {
    return (
        <Objet name="gomme">
            <path d="M6 55h34" stroke={INK} strokeWidth="3" strokeLinecap="round" strokeDasharray="13 7 2 7" />
            <g className="f-move">
                <g transform="rotate(-38 32 32)">
                    <rect x="7" y="21" width="24" height="22" rx="5" fill={CORAL} />
                    <path d="M23 21h30a5 5 0 0 1 5 5v12a5 5 0 0 1-5 5H23Z" fill={VIOLET} />
                    <path d="M31 21v22" stroke="#fff" strokeWidth="4" />
                </g>
            </g>
        </Objet>
    )
}

export function Carnet() {
    return (
        <Objet name="carnet">
            <rect x="9" y="7" width="42" height="50" rx="5" fill={VIOLET} />
            <path d="M18 7v50" stroke={INK} strokeWidth="4" />
            <path className="f-move" d="M37 31v-5a6.500 6.500 0 0 1 13 0v5" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />
            <rect x="32" y="30" width="23" height="18" rx="4" fill={LIME} />
            <path d="M43.500 37v4" stroke={INK} strokeWidth="4" strokeLinecap="round" />
        </Objet>
    )
}

// Marques de correcteur, tracées au stylo
export function Coche() {
    return <svg className="f-marque" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 13c2 1 4 4 5 7C10 13 15 6 22 3" /></svg>
}

export function Croix() {
    return <svg className="f-marque" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5c5 4 11 9 16 15M20 4C14 8 8 14 5 20" /></svg>
}

export function Rond() {
    return (
        <svg className="f-rond" viewBox="0 0 300 160" preserveAspectRatio="none" aria-hidden="true">
            <path pathLength="1" d="M215 16C130-4 14 22 10 84c-4 60 118 74 194 60 70-13 100-58 78-92C262 20 170 6 92 24" />
        </svg>
    )
}
