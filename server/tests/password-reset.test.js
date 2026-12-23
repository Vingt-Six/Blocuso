import { describe, it, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { TestServer } from './helpers.js'

const OLD = 'motdepasse-solide'
const NEW = 'nouveau-motdepasse'
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const links = (server, email) => [...server.output.matchAll(new RegExp(`pour ${email} : Nouveau mot de passe : (\\S+)`, 'g'))].map((m) => m[1])
const tokenOf = (link) => new URLSearchParams(link.split('?')[1]).get('jeton')
const forgot = (server, email, options) => server.client().post('/api/auth/password/forgot', { email }, options)
const reset = (server, token, password = NEW) => server.client().post('/api/auth/password/reset', { token, password })

async function newToken(server, email) {
    const count = links(server, email).length
    assert.equal((await forgot(server, email)).status, 204)
    for (let i = 0; i < 50 && links(server, email).length === count; i++) await wait(50)
    assert.equal(links(server, email).length, count + 1, 'lien envoyé')
    return tokenOf(links(server, email).at(-1))
}

describe('Mot de passe oublié', () => {
    const server = new TestServer({ PASSWORD_RESET_RATE_LIMIT: '1000' })
    before(() => server.start())
    after(() => server.cleanup())

    it('lien reçu → nouveau mot de passe, appareils déconnectés, lien à usage unique', async () => {
        const c = server.client()
        await c.register({ email: 'perdu@exemple.fr' })
        const token = await newToken(server, 'perdu@exemple.fr')
        const other = await newToken(server, 'perdu@exemple.fr')
        assert.ok(links(server, 'perdu@exemple.fr')[0].startsWith(`${server.appUrl}/#/`))
        assert.ok(!JSON.stringify(server.readDb()).includes(token), 'jamais en clair dans la base')

        // Un mot de passe refusé ne grille pas le lien
        assert.equal((await reset(server, token, 'court')).status, 400)
        const ok = await reset(server, token)
        assert.equal(ok.status, 204)
        assert.equal((await c.get('/api/auth/me')).status, 401)
        assert.equal((await server.client().login('perdu@exemple.fr', OLD)).status, 401)
        assert.equal((await server.client().login('perdu@exemple.fr', NEW)).status, 200)
        for (const used of [token, other]) {
            const again = await reset(server, used, 'encore-un-autre-mdp')
            assert.equal(again.status, 400)
            assert.equal(again.data.code, 'lien_invalide')
        }
    })

    it('même réponse pour un email inconnu ; jetons inventés refusés', async () => {
        await server.client().register({ email: 'connu@exemple.fr' })
        const [known, unknown] = [await forgot(server, 'connu@exemple.fr'), await forgot(server, 'inconnu@exemple.fr')]
        assert.deepEqual([known.status, known.data], [unknown.status, unknown.data])
        assert.equal((await forgot(server, 'pas-un-email')).status, 400)
        for (const bad of [undefined, null, 12, {}, [], '', 'a', 'a'.repeat(5000)]) assert.equal((await reset(server, bad)).status, 400)
    })

    it('le même lien utilisé deux fois en même temps ne marche qu\'une fois', async () => {
        await server.client().register({ email: 'double@exemple.fr' })
        const token = await newToken(server, 'double@exemple.fr')
        const all = await Promise.all([reset(server, token, 'premier-motdepasse'), reset(server, token, 'second-motdepasse')])
        assert.deepEqual(all.map((r) => r.status).sort(), [204, 400])
    })

    it('3 emails par heure au plus, les liens reçus restent valables', async () => {
        await server.client().register({ email: 'inonde@exemple.fr' })
        const token = await newToken(server, 'inonde@exemple.fr')
        for (let i = 0; i < 5; i++) assert.equal((await forgot(server, 'inonde@exemple.fr')).status, 204)
        await wait(200)
        assert.equal(links(server, 'inonde@exemple.fr').length, 3)
        assert.equal((await reset(server, token)).status, 204)
    })

    it('changer son mot de passe annule les liens en attente', async () => {
        const c = server.client()
        await c.register({ email: 'change@exemple.fr' })
        const token = await newToken(server, 'change@exemple.fr')
        assert.ok((await c.post('/api/account/password', { currentPassword: OLD, newPassword: NEW })).status < 300)
        assert.equal((await reset(server, token)).status, 400)
    })

    it('compte jamais confirmé : le lien confirme l\'adresse et délie le Google d\'un éventuel squatteur', async () => {
        await server.client().register({ email: 'squat@exemple.fr', verify: false })
        await server.editDb((db) => { db.users.find((u) => u.email === 'squat@exemple.fr').googleId = 'google-squatteur' })
        assert.equal((await reset(server, await newToken(server, 'squat@exemple.fr'))).status, 204)
        const user = server.readDb().users.find((u) => u.email === 'squat@exemple.fr')
        assert.equal(Boolean(user.emailVerified), true)
        assert.equal(user.googleId ?? null, null)
    })

    it('lien expiré ou compte désactivé → refusé, aucun envoi à un compte désactivé', async () => {
        await server.client().register({ email: 'vieux@exemple.fr' })
        await server.client().register({ email: 'bloque@exemple.fr' })
        const old = await newToken(server, 'vieux@exemple.fr')
        const blocked = await newToken(server, 'bloque@exemple.fr')
        await server.editDb((db) => {
            const id = (email) => db.users.find((u) => u.email === email).id
            db.password_resets.find((r) => r.userId === id('vieux@exemple.fr')).expiresAt = '2020-01-01T00:00:00.000Z'
            db.users.find((u) => u.email === 'bloque@exemple.fr').disabled = true
        })
        assert.equal((await reset(server, old)).status, 400)
        assert.equal((await reset(server, blocked)).status, 400)
        await forgot(server, 'bloque@exemple.fr')
        await wait(150)
        assert.equal(links(server, 'bloque@exemple.fr').length, 0)
    })

    it('site étranger → 403 ; en-tête Host falsifié sans effet sur le lien', async () => {
        assert.equal((await forgot(server, 'vieux@exemple.fr', { headers: { origin: 'https://evil.example' } })).status, 403)
        await server.client().register({ email: 'hote@exemple.fr' })
        await forgot(server, 'hote@exemple.fr', { headers: { 'x-forwarded-host': 'evil.example' } })
        await wait(150)
        assert.ok(links(server, 'hote@exemple.fr')[0].startsWith(server.appUrl))
    })
})

describe('Mot de passe oublié : Google et limites', () => {
    const server = new TestServer({ PASSWORD_RESET_RATE_LIMIT: '3', GOOGLE_CLIENT_ID: 'x', GOOGLE_CLIENT_SECRET: 'x' })
    before(() => server.start())
    after(() => server.cleanup())

    it('compte Google seul : un rappel, pas de lien ; puis 429 au-delà de la limite par connexion', async () => {
        await server.client().register({ email: 'goo@exemple.fr' })
        await server.editDb((db) => { Object.assign(db.users[0], { googleId: 'g1', passwordHash: null }) })
        assert.equal((await forgot(server, 'goo@exemple.fr')).status, 204)
        await wait(150)
        assert.match(server.output, /pour goo@exemple\.fr : Compte Google/)
        assert.equal(links(server, 'goo@exemple.fr').length, 0)
        await forgot(server, 'a@exemple.fr')
        await forgot(server, 'b@exemple.fr')
        assert.equal((await forgot(server, 'c@exemple.fr')).status, 429)
    })
})

describe('Mot de passe oublié en ligne sans SMTP', () => {
    const server = new TestServer({ APP_URL: 'https://blocuso.exemple' })
    before(() => server.start())
    after(() => server.cleanup())

    it('503, et aucun lien dans les journaux', async () => {
        assert.equal((await forgot(server, 'x@exemple.fr', { headers: { origin: 'https://blocuso.exemple' } })).status, 503)
        assert.ok(!server.output.includes('jeton='))
    })
})
