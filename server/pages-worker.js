// Ouvre un PDF importé dans un fil séparé : un fichier piégé ne peut pas bloquer le serveur.
import { parentPort, workerData } from 'node:worker_threads'
import { getDocumentProxy } from 'unpdf'

// Le nombre de pages est annoncé par le fichier, qui peut mentir. On compte aussi les pages
// visibles dans son contenu (par numéro d'objet : une page modifiée plusieurs fois compte une fois).
function visiblePages(bytes) {
    const text = Buffer.from(bytes).toString('latin1')
    const pages = new Set()
    for (const [, id] of text.matchAll(/(\d+)\s+\d+\s+obj\b(?:(?!endobj)[\s\S]){0,2000}?\/Type\s*\/Page\b/g)) pages.add(id)
    return pages.size
}

const visible = visiblePages(workerData)
const { numPages } = await getDocumentProxy(new Uint8Array(workerData))
// Un petit écart est normal (pages supprimées mais encore dans le fichier)
parentPort.postMessage(visible > numPages * 1.5 + 10 ? visible : numPages)
