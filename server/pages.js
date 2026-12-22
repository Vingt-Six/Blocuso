import { Worker } from 'node:worker_threads'
import { extractDocxText } from './docx.js'

// Un texte n'a pas de vraies pages : on compte une page bien remplie
const CHARS_PER_PAGE = 3000

const PDF_TIMEOUT = 15_000

function countPdfPages(buffer) {
    return new Promise((resolve, reject) => {
        const worker = new Worker(new URL('./pages-worker.js', import.meta.url), {
            workerData: buffer,
            env: {}, // les clés secrètes ne sont pas transmises
            execArgv: [],
            resourceLimits: { maxOldGenerationSizeMb: 256 },
        })
        const timer = setTimeout(() => finish(reject, new Error('PDF trop long à lire')), PDF_TIMEOUT)
        function finish(settle, value) {
            clearTimeout(timer)
            settle(value)
            worker.terminate()
        }
        worker.once('message', (pages) => finish(resolve, pages))
        worker.once('error', (err) => finish(reject, err))
        worker.once('exit', () => finish(reject, new Error('PDF illisible')))
    })
}

// Nombre de pages d'un fichier de cours (une photo = une page).
// Échoue si le fichier est illisible ou protégé par un mot de passe.
export async function countPages(ext, buffer) {
    if (ext === '.pdf') return countPdfPages(buffer)
    if (['.docx', '.txt', '.md'].includes(ext)) {
        const text = ext === '.docx' ? await extractDocxText(buffer) : buffer.toString('utf8')
        return Math.max(1, Math.ceil(text.trim().length / CHARS_PER_PAGE))
    }
    return 1
}
