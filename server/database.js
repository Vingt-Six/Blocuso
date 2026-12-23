import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { emailKey } from './email-address.js'

// Ouverture de la base SQLite, schéma et reprise de l'ancien db.json.
// Ce module ne garde aucun état : la base du serveur est dans db.js.

// Supprimer un utilisateur ou un cours supprime aussi tout ce qui en dépend (ON DELETE CASCADE).
// userId est vide pour les données créées avant l'arrivée des comptes (voir admin-setup.js).
const SCHEMA_V1 = `
CREATE TABLE users (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
    passwordHash TEXT,
    googleId TEXT UNIQUE,
    disabled INTEGER NOT NULL DEFAULT 0 CHECK (disabled IN (0, 1)),
    avatarFile TEXT,
    createdAt TEXT NOT NULL,
    lastLoginAt TEXT
) STRICT;

CREATE TABLE sessions (
    id TEXT PRIMARY KEY NOT NULL,
    userId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    tokenHash TEXT NOT NULL UNIQUE,
    createdAt TEXT NOT NULL,
    lastSeenAt TEXT NOT NULL,
    expiresAt TEXT NOT NULL,
    reauthUntil TEXT,
    userAgent TEXT
) STRICT;
CREATE INDEX sessions_user ON sessions(userId);

CREATE TABLE courses (
    id TEXT PRIMARY KEY NOT NULL,
    userId TEXT REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    files TEXT NOT NULL CHECK (json_valid(files)),
    createdAt TEXT NOT NULL
) STRICT;
CREATE INDEX courses_user ON courses(userId);

CREATE TABLE exams (
    id TEXT PRIMARY KEY NOT NULL,
    userId TEXT REFERENCES users(id) ON DELETE CASCADE,
    courseId TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    type TEXT,
    typeLabel TEXT,
    difficulty TEXT,
    durationMinutes INTEGER,
    title TEXT,
    questions TEXT NOT NULL CHECK (json_valid(questions)),
    createdAt TEXT NOT NULL
) STRICT;
CREATE INDEX exams_user ON exams(userId);
CREATE INDEX exams_course ON exams(courseId);

CREATE TABLE attempts (
    id TEXT PRIMARY KEY NOT NULL,
    userId TEXT REFERENCES users(id) ON DELETE CASCADE,
    examId TEXT NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
    courseId TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    results TEXT NOT NULL CHECK (json_valid(results)),
    points REAL NOT NULL,
    total INTEGER NOT NULL,
    percent INTEGER NOT NULL,
    durationSeconds INTEGER,
    createdAt TEXT NOT NULL
) STRICT;
CREATE INDEX attempts_user ON attempts(userId);
CREATE INDEX attempts_exam ON attempts(examId);
CREATE INDEX attempts_course ON attempts(courseId);

CREATE TABLE flashcards (
    id TEXT PRIMARY KEY NOT NULL,
    userId TEXT REFERENCES users(id) ON DELETE CASCADE,
    courseId TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    front TEXT NOT NULL,
    back TEXT NOT NULL,
    topic TEXT,
    source TEXT,
    mastery INTEGER NOT NULL DEFAULT 0,
    createdAt TEXT NOT NULL,
    updatedAt TEXT
) STRICT;
CREATE INDEX flashcards_user ON flashcards(userId);
CREATE INDEX flashcards_course ON flashcards(courseId);

CREATE TABLE ai_usage (
    day TEXT PRIMARY KEY NOT NULL,
    count INTEGER NOT NULL DEFAULT 0
) STRICT;
`

// Générations par l'IA de chaque compte : sert aux limites par jour.
// Séparé des tests : supprimer un test ne rend pas la génération.
const SCHEMA_V2 = `
CREATE TABLE generations (
    id TEXT PRIMARY KEY NOT NULL,
    userId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK (kind IN ('test', 'flashcards')),
    day TEXT NOT NULL,
    createdAt TEXT NOT NULL
) STRICT;
CREATE INDEX generations_user_day ON generations(userId, day);
`

// Accès sans limite, accordé par un admin (sans donner les droits d'admin)
const SCHEMA_V3 = `
ALTER TABLE users ADD COLUMN unlimited INTEGER NOT NULL DEFAULT 0 CHECK (unlimited IN (0, 1));
`

// Vérification des emails. Les comptes créés avant sont considérés comme vérifiés.
const SCHEMA_V4 = `
ALTER TABLE users ADD COLUMN emailVerified INTEGER NOT NULL DEFAULT 0 CHECK (emailVerified IN (0, 1));
ALTER TABLE users ADD COLUMN emailKey TEXT;
UPDATE users SET emailVerified = 1, emailKey = email_key(email);
CREATE INDEX users_email_key ON users(emailKey);
CREATE TABLE email_codes (
    userId TEXT PRIMARY KEY NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    codeHash TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    sentAt TEXT NOT NULL,
    expiresAt TEXT NOT NULL
) STRICT;
`

// Liens « mot de passe oublié » en attente (empreintes seulement)
const SCHEMA_V5 = `
CREATE TABLE password_resets (
    tokenHash TEXT PRIMARY KEY NOT NULL,
    userId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    createdAt TEXT NOT NULL,
    expiresAt TEXT NOT NULL
) STRICT;
CREATE INDEX password_resets_user ON password_resets(userId);
`

// Session fermée parce que le compte s'est connecté sur trop d'appareils
const SCHEMA_V6 = `
ALTER TABLE sessions ADD COLUMN replacedAt TEXT;
`

// Une base existante reçoit seulement les étapes qui lui manquent.
// Ne jamais modifier une étape déjà en ligne : en ajouter une à la fin.
const MIGRATIONS = [SCHEMA_V1, SCHEMA_V2, SCHEMA_V3, SCHEMA_V4, SCHEMA_V5, SCHEMA_V6]

// Dans cet ordre, une ligne est toujours créée après celles dont elle dépend
export const TABLES = ['users', 'sessions', 'courses', 'exams', 'attempts', 'flashcards', 'generations', 'email_codes', 'password_resets']

// ---------- Conversion ligne SQL ↔ objet ----------

const JSON_COLUMNS = ['files', 'questions', 'results']
const BOOLEAN_COLUMNS = ['disabled', 'unlimited', 'emailVerified']

export function decodeRow(row) {
    if (!row) return undefined
    const item = { ...row }
    for (const column of JSON_COLUMNS) {
        if (typeof item[column] === 'string') item[column] = JSON.parse(item[column])
    }
    for (const column of BOOLEAN_COLUMNS) {
        if (column in item) item[column] = item[column] === 1
    }
    return item
}

function encodeValue(value) {
    if (value === undefined) return null
    if (typeof value === 'boolean') return value ? 1 : 0
    if (typeof value === 'object' && value !== null) return JSON.stringify(value)
    return value
}

// Les noms de table et de colonnes viennent toujours du code, jamais du client.
export function insertRow(sqlite, table, item) {
    const columns = Object.keys(item)
    sqlite
        .prepare(`INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`)
        .run(...columns.map((c) => encodeValue(item[c])))
}

export function updateRow(sqlite, table, id, changes) {
    const columns = Object.keys(changes)
    if (!columns.length) return
    sqlite
        .prepare(`UPDATE ${table} SET ${columns.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`)
        .run(...columns.map((c) => encodeValue(changes[c])), id)
}

// Tout ou rien : si fn échoue, aucune de ses écritures n'est gardée. fn doit être synchrone.
export function runTransaction(sqlite, fn) {
    if (sqlite.isTransaction) return fn()
    sqlite.exec('BEGIN IMMEDIATE')
    try {
        const result = fn()
        sqlite.exec('COMMIT')
        return result
    } catch (err) {
        if (sqlite.isTransaction) sqlite.exec('ROLLBACK')
        throw err
    }
}

// ---------- Reprise de l'ancien db.json ----------

function importLegacyJson(sqlite, file) {
    const data = JSON.parse(fs.readFileSync(file, 'utf8'))
    const ids = Object.fromEntries(TABLES.map((t) => [t, new Set()]))
    const counts = {}
    const skipped = []

    for (const table of TABLES) {
        const columns = sqlite.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name)
        counts[table] = 0
        for (const legacy of data[table] ?? []) {
            const item = Object.fromEntries(columns.filter((c) => legacy[c] !== undefined).map((c) => [c, legacy[c]]))
            if (table === 'users') {
                Object.assign(item, { emailVerified: true, emailKey: emailKey(item.email) })
                if (legacy.avatar?.file) item.avatarFile = legacy.avatar.file
            }
            // Élément rattaché à un compte, un cours ou un examen déjà supprimé : plus visible nulle part
            const dangling = (item.userId && !ids.users.has(item.userId))
                || (item.courseId && !ids.courses.has(item.courseId))
                || (item.examId && !ids.exams.has(item.examId))
            if (dangling) {
                skipped.push(`${table}/${item.id}`)
                continue
            }
            insertRow(sqlite, table, item)
            ids[table].add(item.id)
            counts[table]++
        }
    }
    if (data.aiUsage?.day) insertRow(sqlite, 'ai_usage', { day: data.aiUsage.day, count: data.aiUsage.count ?? 0 })
    return { counts, skipped }
}

// ---------- Ouverture ----------

export function openDatabase(dataDir) {
    const file = path.join(dataDir, 'blocuso.db')
    const legacyFile = path.join(dataDir, 'db.json')

    // La base contient des hash de mots de passe : lisible par le propriétaire seulement.
    // (SQLite donne les mêmes droits à ses fichiers -wal et -shm.)
    fs.closeSync(fs.openSync(file, 'a', 0o600))
    fs.chmodSync(file, 0o600)

    const sqlite = new DatabaseSync(file, { timeout: 5000, enableForeignKeyConstraints: true })
    try {
        // WAL : on peut consulter la base avec un autre logiciel sans bloquer le serveur
        sqlite.exec('PRAGMA journal_mode = WAL')
        sqlite.function('email_key', { deterministic: true }, emailKey)

        const imported = runTransaction(sqlite, () => {
            const { user_version: version } = sqlite.prepare('PRAGMA user_version').get()
            if (version > MIGRATIONS.length) throw new Error(`Base créée par une version plus récente de Blocuso (${version}).`)
            for (const migration of MIGRATIONS.slice(version)) sqlite.exec(migration)
            const result = version === 0 && fs.existsSync(legacyFile) ? importLegacyJson(sqlite, legacyFile) : null
            sqlite.exec(`PRAGMA user_version = ${MIGRATIONS.length}`)
            return result
        })

        if (imported) {
            // L'ancien fichier est gardé comme sauvegarde, sous un nom qui ne prête pas à confusion
            fs.renameSync(legacyFile, path.join(dataDir, 'db.avant-sqlite.json'))
            const summary = Object.entries(imported.counts).map(([t, n]) => `${t} ${n}`).join(', ')
            console.log(`Base passée à SQLite (${summary}). Ancien fichier gardé : db.avant-sqlite.json`)
            if (imported.skipped.length) {
                console.warn(`⚠️  ${imported.skipped.length} élément(s) sans propriétaire ni cours existant, non repris : ${imported.skipped.join(', ')}`)
            }
        }
    } catch (err) {
        sqlite.close()
        throw err
    }
    return sqlite
}
