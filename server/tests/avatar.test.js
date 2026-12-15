import { describe, it, before, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { TestServer } from './helpers.js'

// PNG 1 × 1 valide
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')

function sendAvatar(client, content, { name = 'photo.png', type = 'image/png' } = {}) {
    const form = new FormData()
    form.append('avatar', new Blob([content], { type }), name)
    return client.request('POST', '/api/account/avatar', { body: form })
}

describe('Photo de profil', () => {
    const server = new TestServer()
    const avatarsDir = () => path.join(server.dataDir, 'avatars')
    before(() => server.start())
    after(() => server.cleanup())

    it('sans photo : avatarUrl null et GET → 404', async () => {
        const c = server.client()
        const { data } = await c.register()
        assert.equal(data.user.avatarUrl, null)
        assert.equal((await c.get('/api/account/avatar')).status, 404)
    })

    it('ajout, lecture, remplacement puis retrait (l’ancien fichier est supprimé)', async () => {
        const c = server.client()
        await c.register()
        const first = await sendAvatar(c, PNG)
        assert.equal(first.status, 200)
        assert.match(first.data.user.avatarUrl, /^\/api\/account\/avatar\?v=/)
        assert.equal((await c.get('/api/auth/me')).data.user.avatarUrl, first.data.user.avatarUrl)

        const res = await fetch(`${server.base}/api/account/avatar`, { headers: { cookie: c.cookieHeader } })
        assert.equal(res.status, 200)
        assert.equal(res.headers.get('content-type'), 'image/png')
        assert.equal(res.headers.get('x-content-type-options'), 'nosniff')
        assert.ok(Buffer.from(await res.arrayBuffer()).equals(PNG))

        const firstFile = server.readDb().users.find((u) => u.id === c.user.id).avatar.file
        const second = await sendAvatar(c, PNG)
        assert.notEqual(second.data.user.avatarUrl, first.data.user.avatarUrl)
        assert.ok(!fs.existsSync(path.join(avatarsDir(), firstFile)), 'ancienne photo supprimée')

        const removed = await c.del('/api/account/avatar')
        assert.equal(removed.status, 200)
        assert.equal(removed.data.user.avatarUrl, null)
        assert.equal(fs.readdirSync(avatarsDir()).filter((f) => f.startsWith(c.user.id)).length, 0)
    })

    it('refuse ce qui n’est pas une image PNG/JPG/WebP, même avec un nom trompeur', async () => {
        const c = server.client()
        await c.register()
        const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>')
        assert.equal((await sendAvatar(c, svg, { name: 'photo.png', type: 'image/png' })).status, 400)
        assert.equal((await sendAvatar(c, Buffer.from('GIF89a......'), { name: 'a.gif', type: 'image/gif' })).status, 400)
        assert.equal((await sendAvatar(c, Buffer.alloc(3 * 1024 * 1024, 0xff))).status, 413)
        assert.equal(server.readDb().users.find((u) => u.id === c.user.id).avatar, undefined)
    })

    it('non connecté → 401 ; sans Origin autorisée → refusé', async () => {
        const anon = server.client()
        assert.equal((await anon.get('/api/account/avatar')).status, 401)
        const c = server.client()
        await c.register()
        const form = new FormData()
        form.append('avatar', new Blob([PNG]), 'a.png')
        const res = await c.request('POST', '/api/account/avatar', { body: form, headers: { origin: 'https://pirate.exemple' } })
        assert.equal(res.status, 403)
    })

    it('supprimer son compte supprime aussi sa photo', async () => {
        const c = server.client()
        await c.register({ password: 'motdepasse-solide' })
        await sendAvatar(c, PNG)
        assert.equal((await c.del('/api/account', { password: 'motdepasse-solide' })).status, 204)
        assert.equal(fs.readdirSync(avatarsDir()).filter((f) => f.startsWith(c.user.id)).length, 0)
    })
})
