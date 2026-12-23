import { describe, it, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { TestServer } from './helpers.js'

const PASSWORD = 'motdepasse-solide'

describe('2 appareils par compte', () => {
    const server = new TestServer({ MAX_DEVICES: '' }) // valeur par défaut
    before(() => server.start())
    after(() => server.cleanup())

    const login = async (email) => {
        const c = server.client()
        assert.equal((await c.login(email, PASSWORD)).status, 200)
        return c
    }
    const me = async (c) => (await c.get('/api/auth/me')).status

    it('le 3e appareil déconnecte le moins récemment utilisé, avec une explication', async () => {
        const email = 'partage@exemple.fr'
        const first = server.client()
        const { data } = await first.register({ email })
        const second = await login(email)
        assert.deepEqual([await me(first), await me(second)], [200, 200])

        // Le premier est utilisé maintenant, le second ne l'a pas été depuis une heure
        const ago = (minutes) => new Date(Date.now() - minutes * 60e3).toISOString()
        await server.editDb((db) => {
            const mine = db.sessions.filter((s) => s.userId === data.user.id).sort((a, b) => a.createdAt.localeCompare(b.createdAt))
            mine[0].lastSeenAt = ago(90)
            mine[1].lastSeenAt = ago(60)
        })
        assert.equal(await me(first), 200) // rafraîchit sa date d'utilisation
        const third = await login(email)
        assert.deepEqual([await me(first), await me(third)], [200, 200])

        const out = await second.get('/api/courses')
        assert.equal(out.status, 401)
        assert.equal(out.data.code, 'autre_appareil')
        // Cookie effacé : ensuite, visiteur ordinaire
        assert.equal((await second.get('/api/auth/me')).data.code, undefined)
    })

    it('se reconnecter dans le même navigateur, ou se déconnecter, n\'occupe pas de place en plus', async () => {
        const email = 'fidele@exemple.fr'
        const a = server.client()
        await a.register({ email })
        const b = await login(email)
        for (let i = 0; i < 3; i++) assert.equal((await a.login(email, PASSWORD)).status, 200)
        assert.equal(await me(b), 200)
        await a.post('/api/auth/logout', {})
        await login(email)
        assert.equal(await me(b), 200)
    })

    it('connexions simultanées : jamais plus de 2 ; les autres comptes ne bougent pas', async () => {
        const other = server.client()
        await other.register({ email: 'voisin@exemple.fr' })
        await server.client().register({ email: 'foule@exemple.fr' })
        const all = await Promise.all(Array.from({ length: 6 }, () => login('foule@exemple.fr')))
        const open = (await Promise.all(all.map(me))).filter((s) => s === 200)
        assert.equal(open.length, 2)
        assert.equal(await me(other), 200)
    })
})
