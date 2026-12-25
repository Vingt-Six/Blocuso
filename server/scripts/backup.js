// Copie sûre de la base, même pendant que le site tourne : node backup.js <données> <sauvegardes>
import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'

const KEEP = 14
const [dataDir, backupDir] = process.argv.slice(2)
if (!dataDir || !backupDir) throw new Error('Usage : node backup.js <données> <sauvegardes>')

const target = path.join(backupDir, `blocuso-${new Date().toISOString().slice(0, 19).replaceAll(':', '')}.db`)
const partial = `${target}.partiel`
fs.rmSync(partial, { force: true })
const db = new DatabaseSync(path.join(dataDir, 'blocuso.db'), { readOnly: true, timeout: 10_000 })
db.prepare('VACUUM INTO ?').run(partial)
db.close()

// Une sauvegarde illisible ne doit pas remplacer une bonne
const copy = new DatabaseSync(partial, { readOnly: true })
const { integrity_check: state } = copy.prepare('PRAGMA integrity_check').get()
copy.close()
if (state !== 'ok') throw new Error(`Sauvegarde abîmée : ${state}`)
fs.renameSync(partial, target)

const old = fs.readdirSync(backupDir).filter((f) => /^blocuso-.*\.db$/.test(f)).sort().slice(0, -KEEP)
for (const file of old) fs.rmSync(path.join(backupDir, file))
console.log(`Base sauvegardée : ${target}`)
