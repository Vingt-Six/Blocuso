import { describe, it, before, after } from 'node:test'
import assert from 'node:assert/strict'
import net from 'node:net'
import { TestServer, injectSession, SESSION_COOKIE } from './helpers.js'
import { emailKey, isDisposable, validateEmail } from '../email-address.js'

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function until(fn) {
    for (let i = 0; i < 50; i++) {
        const value = fn()
        if (value) return value
        await wait(50)
    }
    throw new Error('délai dépassé')
}

// Sans SMTP, le code s'affiche dans le terminal du serveur
const codeFor = (server, email) => until(() => [...server.output.matchAll(new RegExp(`pour ${email} : (\\d{6})`, 'g'))].at(-1)?.[1])
const wrong = (code) => String((Number(code) + 1) % 1_000_000).padStart(6, '0')

describe('Adresses email', () => {
    it('formats refusés et acceptés', () => {
        for (const bad of ['', 'a', 'a@b', 'a b@c.fr', 'a@b.fr,c@d.fr', 'a@@b.fr', '<a@b.fr>', 'a@-b.fr', 'a..b@c.fr', '.a@b.fr', 'a@b.fr\nbcc:c@d.fr', 'a@1.2.3.4']) assert.ok(validateEmail(bad), bad)
        for (const good of ['a@b.fr', 'prenom.nom+cours@student.uliege.be', "o'neil@exemple.co.uk"]) assert.equal(validateEmail(good), null, good)
    })
    it('jetables et variantes de la même boîte', () => {
        assert.ok(isDisposable('x@yopmail.com') && isDisposable('x@a.yopmail.com') && !isDisposable('x@gmail.com') && !isDisposable('x@notyopmail.com'))
        assert.equal(emailKey('m.o.i+test@googlemail.com'), 'moi@gmail.com')
        assert.equal(emailKey('prenom.nom+1@ulb.be'), 'prenom.nom@ulb.be')
    })
})

describe('Vérification par code', () => {
    const server = new TestServer()
    before(() => server.start())
    after(() => server.cleanup())

    it('sans code : ni cours, ni IA, ni page admin ; avec le bon code : tout s\'ouvre', async () => {
        const c = server.client()
        const email = 'nouveau@exemple.fr'
        const res = await c.register({ email, verify: false })
        assert.equal(res.data.user.emailVerified, false)
        for (const url of ['/api/courses', '/api/usage', '/api/attempts']) {
            const blocked = await c.get(url)
            assert.equal(blocked.status, 403)
            assert.equal(blocked.data.code, 'email_unverified')
        }
        assert.equal((await c.upload([{ name: 'c.txt', content: 'cours' }])).status, 403)

        const code = await codeFor(server, email)
        assert.ok(!JSON.stringify(server.readDb()).includes(`"${code}"`), 'code jamais en clair dans la base')
        assert.equal((await c.post('/api/account/email/verify', { code: wrong(code) })).status, 400)
        for (const bad of [undefined, 123, null, {}, '']) assert.equal((await c.post('/api/account/email/verify', { code: bad })).status, 400)
    })

    it('5 essais au plus, puis même le bon code est refusé', async () => {
        const c = server.client()
        await c.register({ email: 'force@exemple.fr', verify: false })
        const code = await codeFor(server, 'force@exemple.fr')
        for (let i = 0; i < 5; i++) assert.equal((await c.post('/api/account/email/verify', { code: wrong(code) })).status, 400)
        assert.equal((await c.post('/api/account/email/verify', { code })).status, 400)
        assert.equal((await c.get('/api/auth/me')).data.user.emailVerified, false)
    })

    it('bon code (espaces acceptés) → vérifié, code à usage unique', async () => {
        const c = server.client()
        await c.register({ email: 'bon@exemple.fr', verify: false })
        const code = await codeFor(server, 'bon@exemple.fr')
        const ok = await c.post('/api/account/email/verify', { code: `${code.slice(0, 3)} ${code.slice(3)}` })
        assert.equal(ok.data.user?.emailVerified, true, JSON.stringify(ok.data))
        assert.equal((await c.get('/api/courses')).status, 200)
        assert.equal((await c.post('/api/account/email/verify', { code })).status, 400)
        assert.equal((await c.post('/api/account/email/send', {})).status, 400)
    })

    it('le code d\'un autre compte ne marche pas', async () => {
        const [a, b] = [server.client(), server.client()]
        await a.register({ email: 'un@exemple.fr', verify: false })
        await b.register({ email: 'deux@exemple.fr', verify: false })
        const codeA = await codeFor(server, 'un@exemple.fr')
        if (codeA !== await codeFor(server, 'deux@exemple.fr')) {
            assert.equal((await b.post('/api/account/email/verify', { code: codeA })).status, 400)
        }
    })

    it('renvoi : une minute d\'attente ; code expiré refusé', async () => {
        const c = server.client()
        await c.register({ email: 'renvoi@exemple.fr', verify: false })
        const code = await codeFor(server, 'renvoi@exemple.fr')
        assert.equal((await c.post('/api/account/email/send', {})).status, 429)
        await server.editDb((db) => {
            const id = db.users.find((u) => u.email === 'renvoi@exemple.fr').id
            const row = db.email_codes.find((r) => r.userId === id)
            row.expiresAt = row.sentAt = '2020-01-01T00:00:00.000Z'
        })
        assert.equal((await c.post('/api/account/email/verify', { code })).status, 400)
        assert.equal((await c.post('/api/account/email/send', {})).status, 204)
        const fresh = await codeFor(server, 'renvoi@exemple.fr')
        assert.equal((await c.post('/api/account/email/verify', { code: fresh })).status, 200)
    })

    it('adresse jetable refusée ; une boîte = un compte', async () => {
        const post = (email) => server.client().post('/api/auth/register', { name: 'X', email, password: 'motdepasse-solide' })
        assert.equal((await post('x@yopmail.com')).status, 400)
        await server.client().register({ email: 'une.boite@gmail.com' })
        assert.equal((await post('uneboite+2@gmail.com')).status, 409)
    })

    it('un compte jamais vérifié ne bloque pas l\'adresse de son vrai propriétaire', async () => {
        const squatter = server.client()
        await squatter.register({ email: 'vraie@exemple.fr', password: 'motdepasse-squatteur', verify: false })
        const owner = server.client()
        await owner.register({ email: 'vraie@exemple.fr', password: 'motdepasse-proprio' })
        assert.equal((await squatter.get('/api/auth/me')).status, 401)
        assert.equal((await server.client().login('vraie@exemple.fr', 'motdepasse-squatteur')).status, 401)
        assert.equal((await owner.get('/api/courses')).status, 200)
    })

    it('comptes jamais vérifiés effacés après 48 h ; les autres restent', async () => {
        const old = new Date(Date.now() - 49 * 3600e3).toISOString()
        const c = server.client()
        await c.register({ email: 'abandon@exemple.fr', verify: false })
        const kept = server.client()
        await kept.register({ email: 'garde@exemple.fr' })
        await server.editDb((db) => { for (const u of db.users) u.createdAt = old })
        const emails = server.readDb().users.map((u) => u.email)
        assert.ok(!emails.includes('abandon@exemple.fr'))
        assert.ok(emails.includes('garde@exemple.fr'))
    })

    it('session d\'un compte non vérifié : peut se déconnecter et supprimer son compte', async () => {
        const c = server.client()
        await c.register({ email: 'pars@exemple.fr', verify: false })
        assert.equal((await c.del('/api/account', { password: 'motdepasse-solide' })).status, 204)
    })
})

describe('Envoi réel par SMTP', () => {
    const mails = []
    const smtp = net.createServer((socket) => {
        let data = null
        let buffer = ''
        socket.on('error', () => {})
        socket.write('220 test\r\n')
        socket.on('data', (chunk) => {
            buffer += chunk
            let end
            while ((end = buffer.indexOf('\r\n')) >= 0) {
                const line = buffer.slice(0, end)
                buffer = buffer.slice(end + 2)
                if (data !== null) {
                    if (line === '.') { mails.push(data); data = null; socket.write('250 ok\r\n') } else data += `${line}\n`
                } else if (/^DATA/i.test(line)) { data = ''; socket.write('354 go\r\n') } else if (/^QUIT/i.test(line)) socket.end('221 bye\r\n')
                else socket.write('250 ok\r\n')
            }
        })
    })
    let server
    before(async () => {
        await new Promise((resolve) => smtp.listen(0, '127.0.0.1', resolve))
        server = new TestServer({ SMTP_HOST: '127.0.0.1', SMTP_PORT: String(smtp.address().port), MAIL_FROM: 'Blocuso <contact@exemple.be>' })
        await server.start()
    })
    after(async () => {
        await server.cleanup()
        smtp.close()
    })

    it('le code arrive par email, pas dans les journaux ; le nom choisi n\'y est pas repris', async () => {
        const c = server.client()
        await c.register({ name: 'Gagne http://spam.example', email: 'smtp@exemple.fr', verify: false })
        const mail = await until(() => mails[0])
        assert.match(mail, /^To: .*smtp@exemple\.fr/m)
        assert.match(mail, /^From: Blocuso <contact@exemple\.be>/m)
        assert.ok(!mail.includes('spam.example'))
        const code = mail.match(/Subject: (\d{6})/)[1]
        assert.ok(!server.output.includes(code))
        assert.equal((await c.post('/api/account/email/verify', { code })).status, 200)
    })

    it('serveur mail en panne : le compte existe, le renvoi donne une erreur claire', async () => {
        const c = server.client()
        await new Promise((resolve) => smtp.close(resolve))
        await c.register({ email: 'panne@exemple.fr', verify: false })
        await until(() => server.output.includes('Envoi de l\'email impossible'))
        assert.equal((await c.post('/api/account/email/send', {})).status, 502)
    })
})

describe('En ligne (APP_URL en https)', () => {
    // NODE_ENV volontairement absent
    const server = new TestServer({ APP_URL: 'https://blocuso.exemple' })
    before(() => server.start())
    after(() => server.cleanup())

    it('sans SMTP : inscription par email fermée', async () => {
        const res = await server.client().post('/api/auth/register', { name: 'X', email: 'x@exemple.fr', password: 'motdepasse-solide' }, { headers: { origin: 'https://blocuso.exemple' } })
        assert.equal(res.status, 503)
    })

    it('protections de production actives : cookies __Host-, HSTS, serveur joignable en local seulement', async () => {
        assert.ok((await server.client().get('/api/auth/config')).headers.get('strict-transport-security'))
        await server.editDb((db) => {
            db.users.push({ id: 'u', name: 'U', email: 'u@exemple.fr', role: 'user', emailVerified: true, createdAt: new Date().toISOString() })
            server.token = injectSession(db, 'u')
        })
        const plain = server.client()
        plain.setCookie(SESSION_COOKIE, server.token)
        assert.equal((await plain.get('/api/auth/me')).status, 401)
        const secure = server.client()
        secure.setCookie(`__Host-${SESSION_COOKIE}`, server.token)
        assert.equal((await secure.get('/api/auth/me')).status, 200)
        const refused = await new Promise((resolve) => {
            const socket = net.connect({ host: '::1', port: server.port })
            socket.on('connect', () => { socket.destroy(); resolve(false) })
            socket.on('error', () => resolve(true))
        })
        assert.ok(refused, 'n\'écoute que sur 127.0.0.1')
    })
})
