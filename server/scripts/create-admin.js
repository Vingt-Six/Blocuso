// Crée (ou promeut) le compte administrateur : npm run create-admin
// fonctionne que le serveur soit allumé ou non.
// Le mot de passe n'est jamais écrit sur le disque : seul son hash scrypt est transmis.
import readline from 'node:readline'
import { applyAdminSetup } from '../admin-setup.js'
import { hashPassword, validatePassword } from '../auth/password.js'
import { normalizeEmail, validateEmail, cleanName, validateName, findUserByEmail } from '../users.js'

// Sans terminal (entrée redirigée, ex. tests automatisés) : on lit les lignes une par une
let pipedLines = null
async function nextPipedLine() {
    if (!pipedLines) {
        const rl = readline.createInterface({ input: process.stdin })
        pipedLines = rl[Symbol.asyncIterator]()
    }
    const { value, done } = await pipedLines.next()
    return done ? '' : value
}

function ask(question) {
    if (!process.stdin.isTTY) {
        process.stdout.write(question)
        return nextPipedLine().then((line) => {
            process.stdout.write('\n')
            return line
        })
    }
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
    return new Promise((resolve) => rl.question(question, (answer) => {
        rl.close()
        resolve(answer)
    }))
}

// Saisie masquée : les caractères tapés ne s'affichent pas
function askHidden(question) {
    const { stdin, stdout } = process
    if (!stdin.isTTY) return ask(question)
    return new Promise((resolve) => {
        stdout.write(question)
        let value = ''
        stdin.setRawMode(true)
        stdin.resume()
        stdin.setEncoding('utf8')
        const onData = (chunk) => {
            for (const char of chunk) {
                if (char === '\r' || char === '\n') {
                    stdin.setRawMode(false)
                    stdin.pause()
                    stdin.off('data', onData)
                    stdout.write('\n')
                    resolve(value)
                    return
                }
                if (char === '\u0003') {
                    stdout.write('\n')
                    process.exit(130)
                }
                if (char === '\u007f' || char === '\b') value = value.slice(0, -1)
                else value += char
            }
        }
        stdin.on('data', onData)
    })
}

async function main() {
    console.log('Création du compte administrateur Blocuso\n')

    const email = normalizeEmail(await ask('Email : '))
    const emailError = validateEmail(email)
    if (emailError) throw new Error(emailError)

    const existing = findUserByEmail(email)
    const request = { email }

    if (existing) {
        // Ce compte a pu être créé par quelqu'un d'autre : on montre ce qu'on sait avant de le reprendre
        console.log(`\nUn compte existe déjà avec cet email :`)
        console.log(`  - créé le ${new Date(existing.createdAt).toLocaleString('fr-FR')}`)
        console.log(`  - mot de passe : ${existing.passwordHash ? 'oui' : 'non'}`)
        console.log(`  - compte Google lié : ${existing.googleId ? 'oui' : 'non'}`)
        console.log('Il sera promu administrateur avec un NOUVEAU mot de passe ; Google sera délié et toutes ses sessions fermées.\n')
        const answer = await ask('Continuer ? (o/N) ')
        if (!/^o(ui)?$/i.test(answer.trim())) return console.log('Annulé.')
    } else {
        request.name = cleanName(await ask('Nom affiché : '))
        const nameError = validateName(request.name)
        if (nameError) throw new Error(nameError)
    }

    const password = await askHidden(`${existing ? 'Nouveau mot de passe' : 'Mot de passe'} (10 caractères minimum) : `)
    const passwordError = validatePassword(password)
    if (passwordError) throw new Error(passwordError)
    if (password !== await askHidden('Confirme le mot de passe : ')) {
        throw new Error('Les deux mots de passe ne correspondent pas.')
    }
    request.passwordHash = await hashPassword(password)

    const result = applyAdminSetup(request)

    console.log(`\n✅ ${result.created ? 'Compte administrateur créé' : 'Compte promu administrateur'} : ${email}`)
    if (result.orphans) console.log(`   ${result.orphans} élément(s) existant(s) rattaché(s) à ce compte.`)
}

main().then(() => process.exit(0), (err) => {
    console.error(`\n❌ ${err.message}`)
    process.exit(1)
})
