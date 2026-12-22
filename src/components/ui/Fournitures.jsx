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

// ---------- Objets du menu ----------
// --o1 change selon le fond (menu violet ou onglet actif), voir Sidebar.css.

function Onglet({ children }) {
    return <svg className="f-onglet" viewBox="0 0 32 32" aria-hidden="true">{children}</svg>
}

export function Lampe() {
    return (
        <Onglet>
            <path d="M13 27 8 16l8-8" fill="none" stroke="var(--o1)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M5 28h16" stroke="var(--o1)" strokeWidth="3.500" strokeLinecap="round" />
            <path d="m13 7 7-4 8 9-13 3Z" fill="var(--o1)" />
            <path d="m17 16 9-2.500 2 8.500" fill={LIME} />
        </Onglet>
    )
}

export function CahierOnglet() {
    return (
        <Onglet>
            <rect x="5" y="3" width="21" height="26" rx="3" fill="var(--o1)" />
            <path d="M10 3v26" stroke={INK} strokeOpacity="0.35" strokeWidth="2" />
            <rect x="13" y="8" width="10" height="7" rx="1" fill={LIME} />
        </Onglet>
    )
}

export function CartesOnglet() {
    return (
        <Onglet>
            <rect x="9" y="4" width="15" height="21" rx="2.500" fill={LIME} transform="rotate(14 16 26)" />
            <rect x="7" y="6" width="15" height="21" rx="2.500" fill="var(--o1)" transform="rotate(-9 14 28)" />
            <path d="M10.500 14.500 17 13.500M11.200 19l4-.6" stroke={INK} strokeOpacity="0.5" strokeWidth="2" strokeLinecap="round" />
        </Onglet>
    )
}

export function CopieOnglet() {
    return (
        <Onglet>
            <path d="M5 3h15l6 6v20H5Z" fill="var(--o1)" />
            <path d="M20 3v6h6" fill={INK} fillOpacity="0.3" />
            <path d="M9 19c2 1 3 2.500 4 4.500C14.500 18 18 14 23 12" fill="none" stroke={CORAL} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </Onglet>
    )
}

export function CleOnglet() {
    return (
        <Onglet>
            <circle cx="11" cy="11" r="6" fill="none" stroke="var(--o1)" strokeWidth="4" />
            <path d="m16 16 11 11M22 22l4-4" stroke={LIME} strokeWidth="4" strokeLinecap="round" />
        </Onglet>
    )
}

// ---------- Exemples de chaque type de test ----------

function Specimen({ children }) {
    return <svg className="f-specimen" viewBox="0 0 72 48" aria-hidden="true">{children}</svg>
}

const LINE = '#C3CAEA'

const SPECIMENS = {
    qcm: (
        <>
            {[9, 24, 39].map((y) => <path key={y} d={`M28 ${y}h${y === 24 ? 30 : 36}`} stroke={LINE} strokeWidth="5" strokeLinecap="round" />)}
            <rect x="8" y="4" width="10" height="10" fill="none" stroke={INK} strokeWidth="2.500" />
            <rect x="8" y="19" width="10" height="10" fill="none" stroke={INK} strokeWidth="2.500" />
            <rect x="8" y="34" width="10" height="10" fill="none" stroke={INK} strokeWidth="2.500" />
            <path d="M9 23c2 1 3 2 4 4 1-5 4-9 9-12" fill="none" stroke={VIOLET} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        </>
    ),
    vrai_faux: (
        <>
            <rect x="4" y="6" width="32" height="36" fill={VIOLET} />
            <rect x="36" y="6" width="32" height="36" fill={INK} />
            <path d="M13 25c2 1 4 3 5 6 1-6 5-11 10-14" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
            <path d="m46 17 12 14M58 17 46 31" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
        </>
    ),
    ouvertes: (
        <>
            <path d="M6 12h56M6 26h36M6 40h18" stroke={LINE} strokeWidth="5" strokeLinecap="round" />
            <g transform="rotate(38 32 40)">
                <rect x="28" y="4" width="9" height="6" rx="2" fill={CORAL} />
                <rect x="28" y="9" width="9" height="22" fill={VIOLET} />
                <path d="M28 31h9l-4.500 9Z" fill={WOOD} />
            </g>
        </>
    ),
    trous: (
        <>
            <path d="M6 12h18M54 12h10M6 38h52" stroke={LINE} strokeWidth="5" strokeLinecap="round" />
            <path d="M30 19h18" stroke={INK} strokeWidth="2.500" strokeLinecap="round" />
            <rect x="26" y="21" width="24" height="11" fill={LIME} transform="rotate(-7 38 27)" />
        </>
    ),
    examen_blanc: (
        <>
            <path d="M12 8h26l8 8v30H12Z" fill="#fff" stroke={INK} strokeWidth="2.500" strokeLinejoin="round" />
            <path d="M19 20h14M19 28h18M19 36h10" stroke={LINE} strokeWidth="4" strokeLinecap="round" />
            <circle cx="52" cy="30" r="13" fill={LIME} />
            <path d="M52 22v8l5 4M49 12h6" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </>
    ),
}

export function TestSpecimen({ type }) {
    return <Specimen>{SPECIMENS[type]}</Specimen>
}
