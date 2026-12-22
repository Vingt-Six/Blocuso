import { describe, it, before, after } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { TestServer, MINI_PDF } from './helpers.js'

// PDF valide de n pages
function pdfWithPages(n) {
    const kids = Array.from({ length: n }, (_, i) => `${i + 3} 0 R`).join(' ')
    const objects = ['<</Type/Catalog/Pages 2 0 R>>', `<</Type/Pages/Kids[${kids}]/Count ${n}>>`,
        ...Array.from({ length: n }, () => '<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>')]
    let out = '%PDF-1.4\n'
    const offsets = objects.map((body, i) => {
        const at = out.length
        out += `${i + 1} 0 obj${body}endobj\n`
        return at
    })
    const xref = out.length
    out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`
    return Buffer.from(`${out}trailer<</Size ${objects.length + 1}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF\n`, 'latin1')
}

// Fausse API Claude : répond après un court délai, ou échoue si `fail` est vrai
const fake = { fail: false, calls: 0 }
const question = { type: 'vrai_faux', question: 'Q', options: [], correct_index: -1, correct_bool: true, accepted_answers: [], expected_answer: '', explanation: '', topic: 'T' }
const fakeApi = http.createServer((req, res) => {
    fake.calls++
    let body = ''
    req.on('data', (d) => { body += d })
    req.on('end', () => setTimeout(() => {
        if (fake.fail) {
            res.writeHead(400, { 'content-type': 'application/json' })
            return res.end(JSON.stringify({ type: 'error', error: { type: 'invalid_request_error', message: 'non' } }))
        }
        const text = JSON.stringify(body.includes('flashcards') ? { cards: [{ front: 'R', back: 'V', topic: 'T' }] } : { title: 'Test', questions: [question] })
        res.writeHead(200, { 'content-type': 'text/event-stream' })
        const usage = { input_tokens: 1, output_tokens: 1 }
        for (const event of [
            { type: 'message_start', message: { id: 'm', type: 'message', role: 'assistant', model: 'x', content: [], stop_reason: null, stop_sequence: null, usage } },
            { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } },
            { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } },
            { type: 'content_block_stop', index: 0 },
            { type: 'message_delta', delta: { stop_reason: 'end_turn', stop_sequence: null }, usage },
            { type: 'message_stop' },
        ]) res.write(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`)
        res.end()
    }, 150))
})

describe('Limites d\'un compte de base', () => {
    let server, user, admin, courseId
    const ADMIN = { email: 'admin@exemple.fr', name: 'Admin', password: 'motdepasse-admin' }

    before(async () => {
        await new Promise((resolve) => fakeApi.listen(0, '127.0.0.1', resolve))
        server = new TestServer({
            FREE_UPLOAD_MB: '', FREE_MAX_PAGES: '', FREE_TESTS_PER_DAY: '', FREE_FLASHCARDS_PER_DAY: '', FREE_STORAGE_MB: '', // valeurs par défaut
            ANTHROPIC_API_KEY: 'fausse-cle', ANTHROPIC_BASE_URL: `http://127.0.0.1:${fakeApi.address().port}`,
        })
        await server.createAdmin(ADMIN)
        await server.start()
        admin = server.client()
        await admin.login(ADMIN.email, ADMIN.password)
        user = server.client()
        await user.register({ email: 'base@exemple.fr' })
        courseId = (await user.upload([{ name: 'c.txt', content: 'cours' }])).data.id
    })
    after(async () => {
        await server.cleanup()
        fakeApi.close()
    })

    it('/usage : limites du compte de base, aucune pour l\'admin', async () => {
        assert.deepEqual((await user.get('/api/usage')).data, { uploadMb: 15, pages: 50, testsLeft: 1, flashcardsLeft: 1 })
        assert.deepEqual((await admin.get('/api/usage')).data, { uploadMb: null, pages: null, testsLeft: null, flashcardsLeft: null })
        assert.equal((await server.client().get('/api/usage')).status, 401)
    })

    it('15 Mo : refusé au-delà, accepté pour l\'admin', async () => {
        const photo = (mb) => ({ name: 'p.png', content: Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(mb * 1024 * 1024)]) })
        const slightly = await user.upload([photo(15)])
        assert.equal(slightly.status, 400)
        assert.match(slightly.data.error, /15 Mo/)
        assert.equal((await user.upload([photo(14)])).status, 201)
        assert.equal((await admin.upload([photo(20)])).status, 201)
    })

    it('50 pages : au total des fichiers, aussi pour le texte ; pas pour l\'admin', async () => {
        assert.equal((await user.upload([{ name: 'a.pdf', content: pdfWithPages(50) }])).status, 201)
        const over = await user.upload([{ name: 'a.pdf', content: pdfWithPages(51) }])
        assert.equal(over.status, 400)
        assert.match(over.data.error, /51 pages/)
        assert.equal((await user.upload([{ name: 'a.pdf', content: pdfWithPages(30) }, { name: 'b.pdf', content: pdfWithPages(21) }])).status, 400)
        assert.equal((await user.upload([{ name: 'long.txt', content: 'mot '.repeat(50_000) }])).status, 400)
        const liar = Buffer.from(pdfWithPages(60).toString('latin1').replace('/Count 60', '/Count 1 '), 'latin1')
        assert.equal((await user.upload([{ name: 'menteur.pdf', content: liar }])).status, 400)
        assert.equal((await user.upload([{ name: 'mini.pdf', content: MINI_PDF }])).status, 201)
        assert.equal((await admin.upload([{ name: 'a.pdf', content: pdfWithPages(200) }])).status, 201)
    })

    it('PDF illisible : refusé avec un message clair', async () => {
        const res = await user.upload([{ name: 'casse.pdf', content: '%PDF-1.4 abîmé' }])
        assert.equal(res.status, 400)
        assert.match(res.data.error, /casse\.pdf/)
    })

    it('une génération qui échoue ne compte pas', async () => {
        fake.fail = true
        assert.equal((await user.post(`/api/courses/${courseId}/exams`, { type: 'vrai_faux' })).status, 400)
        fake.fail = false
        assert.equal((await user.get('/api/usage')).data.testsLeft, 1)
    })

    it('1 test par jour : deux demandes simultanées, une seule passe ; supprimer le test ne le rend pas', async () => {
        const calls = fake.calls
        const both = await Promise.all([1, 2].map(() => user.post(`/api/courses/${courseId}/exams`, { type: 'vrai_faux' })))
        assert.deepEqual(both.map((r) => r.status).sort(), [201, 429])
        assert.equal(fake.calls, calls + 1, 'un seul appel payant')
        await user.del(`/api/exams/${both.find((r) => r.status === 201).data.id}`)
        assert.equal((await user.post(`/api/courses/${courseId}/exams`, { type: 'qcm' })).status, 429)
        assert.equal((await user.get('/api/usage')).data.testsLeft, 0)
    })

    it('flashcards : 1 génération par jour, comptée à part ; en ajouter à la main reste libre', async () => {
        assert.equal((await user.post(`/api/courses/${courseId}/flashcards/generate`, {})).status, 201)
        assert.equal((await user.post(`/api/courses/${courseId}/flashcards/generate`, {})).status, 429)
        assert.equal((await user.post(`/api/courses/${courseId}/flashcards`, { front: 'a', back: 'b' })).status, 201)
    })

    it('le lendemain, le compteur repart', async () => {
        await server.editDb((db) => { for (const g of db.generations) g.day = '2020-01-01' })
        assert.equal((await user.post(`/api/courses/${courseId}/exams`, { type: 'vrai_faux' })).status, 201)
    })

    it('accès illimité : seul un admin peut le donner, effet immédiat, sans droits d\'admin', async () => {
        const id = user.user.id
        const url = `/api/admin/users/${id}`
        const left = async () => (await user.get('/api/usage')).data.testsLeft
        // Le compte ne peut pas se le donner lui-même
        assert.equal((await user.patch(url, { unlimited: true })).status, 403)
        assert.equal((await user.patch('/api/account', { name: 'Base', unlimited: true })).status, 200)
        const cheat = server.client()
        assert.equal((await cheat.post('/api/auth/register', { name: 'X', email: 'triche@exemple.fr', password: 'motdepasse-solide', unlimited: true, role: 'admin' })).status, 201)
        server.markVerified((await cheat.get('/api/auth/me')).data.user.id)
        assert.equal((await cheat.get('/api/usage')).data.testsLeft, 1)
        assert.equal(await left(), 0)
        for (const bad of ['oui', 1, null]) assert.equal((await admin.patch(url, { unlimited: bad })).status, 400)

        const given = await admin.patch(url, { unlimited: true })
        assert.equal(given.status, 200)
        assert.equal(given.data.unlimited, true)
        assert.equal(await left(), null)
        assert.equal((await user.post(`/api/courses/${courseId}/exams`, { type: 'vrai_faux' })).status, 201)
        assert.equal((await user.upload([{ name: 'a.pdf', content: pdfWithPages(60) }])).status, 201)
        assert.equal((await user.get('/api/admin/users')).status, 403)

        await admin.patch(url, { unlimited: false })
        assert.equal(await left(), 0)
        assert.equal((await user.post(`/api/courses/${courseId}/exams`, { type: 'vrai_faux' })).status, 429)
    })

    it('stockage : 150 Mo au total par compte de base ; supprimer un cours libère la place', async () => {
        const c = server.client()
        const { data } = await c.register({ email: 'stock@exemple.fr' })
        const files = [{ name: 'gros.pdf', storedName: '0.pdf', size: 149.9 * 1024 * 1024 }]
        await server.editDb((db) => db.courses.push({ id: 'gros', userId: data.user.id, title: 'Gros', files, createdAt: new Date().toISOString() }))
        const small = [{ name: 'c.txt', content: 'x'.repeat(120 * 1024) }]
        const full = await c.upload(small)
        assert.equal(full.status, 400)
        assert.match(full.data.error, /150 Mo/)
        await c.del('/api/courses/gros')
        assert.equal((await c.upload(small)).status, 201)
    })

    it('admin : pas de limite par jour', async () => {
        const id = (await admin.upload([{ name: 'c.txt', content: 'cours' }])).data.id
        for (let i = 0; i < 3; i++) assert.equal((await admin.post(`/api/courses/${id}/exams`, { type: 'vrai_faux' })).status, 201)
    })
})
