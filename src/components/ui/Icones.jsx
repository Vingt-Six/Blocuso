// Icônes de l'interface, dessinées pour Blocuso : tracé un peu irrégulier, comme au crayon,
// et une teinte légère à l'intérieur des formes fermées.
const T = { fill: 'currentColor', fillOpacity: 0.2 }

const paths = {
    back: <path d="M20 12.500c-5-.8-10-.6-15.500-.2M10.500 5.800c-1.500 2.700-3.500 4.800-6 6.500 2.500 1.500 4.700 3.500 6.500 6" />,
    arrowRight: <path d="M4 12.500c5-.8 10-.6 15.500-.2M13.500 5.800c1.500 2.700 3.500 4.800 6 6.500-2.500 1.500-4.700 3.500-6.500 6" />,
    plus: <path d="M12.200 4.500c-.4 5-.3 10-.1 15M4.500 12.200c5-.4 10-.5 15-.1" />,
    edit: <><path {...T} d="m15.500 3.500 5 5L9 20l-6 1.200L4 15Z" /><path d="m12.700 6.500 4.800 4.800" /></>,
    write: <><path {...T} d="m16 2.500 4.500 4.500-9 9L6 17l1-5.500Z" /><path d="M3 21.500c3-2 4.500 1 7 0s3.500-1.500 5-.5 3.500 1 6 0" /></>,
    trash: <><path {...T} d="M4.500 9.500h15L17.800 21H6.200Z" /><path d="M8 9.500C6.500 6 9 3.500 11.500 4.500c2.500-2 6.500.5 4.500 5M10 13l.5 4.500M14 13l-.5 4.500" /></>,
    check: <path d="M3.500 13c2.500 1 4 3.500 5 6.500C11 12.500 15 7.500 21 4.500" />,
    x: <path d="M5 5c5 4 10 8.500 14.500 14.500M19.500 4.500C13.500 8.500 9 13 5 19.500" />,
    clock: <><circle {...T} cx="12" cy="14" r="7.700" /><path d="M12 9.700V14l3 1.800M9.500 2.800h5M12 2.800v3.400M18.500 6.300l1.500 1.500" /></>,
    cards: <><rect {...T} x="4" y="7" width="11" height="14" rx="1.500" transform="rotate(-8 9 14)" /><path d="m12.500 4 6.800 1.700a1.500 1.500 0 0 1 1 1.800L17.500 19" /></>,
    file: <><path {...T} d="M5 2.500h9.500L19.500 8v13.500H5Z" /><path d="M14.500 2.500V8h5M8.500 13h7M8.500 17h4.500" /></>,
    shuffle: <path d="M3 7c7 0 7 10 14 10h3.500M3 17c2.300 0 3.900-1.100 5.200-2.600M12.500 9.600C13.700 8 15 7 17 7h3.500M18 4.200 21 7l-3 2.800M18 14.200l3 2.800-3 2.800" />,
    rotate: <path d="M4.500 4.500 5 10l5.500-.5M5.200 9.700C8 4.500 15 4 18.300 8.500c3 4.500.5 10.500-5 11.300-3.600.4-6.300-1.300-7.800-4.100" />,
    alert: <><path {...T} d="M12 3.500 21.500 20h-19Z" /><path d="M12 10v4M12 17v.1" /></>,
    eye: <><path {...T} d="M2.500 13C6 6.500 18 6.500 21.500 13 18 18.500 6 18.500 2.500 13Z" /><circle cx="12" cy="12.500" r="2.300" fill="currentColor" /></>,
    eyeOff: <path d="M2.500 10c4 6 15 6 19 0M6 13.500 4.500 16.500M12 14.800V18M18 13.500l1.500 3" />,
    user: <><circle {...T} cx="12" cy="7.500" r="4.300" /><path {...T} d="M3.500 21c.7-5 4-7 8.500-7s7.800 2 8.500 7Z" /></>,
    logout: <><path {...T} d="M4 3.500 12 2v20l-8-1.500Z" /><path d="M12 4.500h5v3M12 19.500h5v-3M15 12h6.500M19 9.300l2.700 2.700L19 14.700M8.500 12v.1" /></>,
    shield: <><circle {...T} cx="8" cy="8" r="4.500" /><path d="m11.500 11.500 9 9M16.500 16.500l3-3" /></>,
    camera: <><path {...T} d="M2.500 7.500H7L9 4.500h6l2 3h4.500v12.500h-19Z" /><circle cx="12" cy="13.300" r="3.500" /></>,
    lock: <><rect {...T} x="4" y="10.500" width="16" height="11" rx="2" /><path d="M7.500 10.500V8c0-6 9-6 9 0v2.500M12 15v2.500" /></>,
    search: <><circle {...T} cx="10" cy="10" r="6.500" /><path d="m15 15 6 6" strokeWidth="3.200" /></>,
    fold: <path d="M13.500 6C11 8 9.500 10 8 12c1.700 1.800 3.500 4 6 6" />,
    unfold: <path d="M10 6c2.500 2 4 4 5.500 6-1.700 1.800-3.500 4-6 6" />,
}

export function Icon({ name, size = 18 }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {paths[name]}
        </svg>
    )
}
