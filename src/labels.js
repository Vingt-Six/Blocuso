export const QUESTION_LABELS = {
    qcm: 'QCM',
    vrai_faux: 'Vrai ou Faux',
    ouverte: 'Question ouverte',
    trou: 'Texte à trous',
}

export function formatPoints(points) {
    return points.toLocaleString('fr-FR', { maximumFractionDigits: 1 })
}

// Chaque cours garde toujours la même couleur de couverture (palettes de la charte)
const COVERS = ['#665FAF', '#1E6BFF', '#1F8A5B', '#D63B76', '#FF6B2C', '#0F7C8C']

export function courseColor(id) {
    let hash = 0
    for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
    return COVERS[hash % COVERS.length]
}
