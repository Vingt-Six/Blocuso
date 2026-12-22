import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { DATA_DIR } from './config.js'
import { openDatabase, decodeRow, insertRow, updateRow, runTransaction } from './database.js'

export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads')
export const AVATARS_DIR = path.join(DATA_DIR, 'avatars')

fs.mkdirSync(UPLOADS_DIR, { recursive: true, mode: 0o700 })
fs.mkdirSync(AVATARS_DIR, { recursive: true, mode: 0o700 })
// Les droits sont aussi resserrés sur un dossier déjà existant (mkdir ne les change pas)
fs.chmodSync(DATA_DIR, 0o700)
fs.chmodSync(UPLOADS_DIR, 0o700)

const sqlite = openDatabase(DATA_DIR)
// Fermeture propre : SQLite range tout dans blocuso.db et supprime ses fichiers temporaires
process.on('exit', () => sqlite.close())

// Les valeurs passent toujours par des « ? », jamais collées dans la requête (injection SQL).
export const db = {
    all: (sql, ...params) => sqlite.prepare(sql).all(...params).map(decodeRow),
    get: (sql, ...params) => decodeRow(sqlite.prepare(sql).get(...params)),
    // Renvoie le nombre de lignes modifiées
    run: (sql, ...params) => Number(sqlite.prepare(sql).run(...params).changes),
    insert: (table, item) => insertRow(sqlite, table, item),
    update: (table, id, changes) => updateRow(sqlite, table, id, changes),
    transaction: (fn) => runTransaction(sqlite, fn),
}

export function newId() {
    return crypto.randomUUID()
}
