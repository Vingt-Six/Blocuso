import { it, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

// ai.js ouvre la base : jamais celle de l'utilisateur
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'blocuso-test-'))
process.env.DATA_DIR = dataDir
process.env.ANTHROPIC_API_KEY = 'test'
after(() => fs.rmSync(dataDir, { recursive: true, force: true }))

const { keepCount } = await import('../ai.js')

it('trop de questions : exactement le nombre demandé, sans doublon, dans l\'ordre et réparties', () => {
    const items = Array.from({ length: 46 }, (_, i) => i)
    const kept = keepCount(items, 40)
    assert.equal(kept.length, 40)
    assert.equal(new Set(kept).size, 40)
    assert.deepEqual(kept, [...kept].sort((a, b) => a - b))
    assert.ok(kept.at(-1) >= 44)
})

it('pas assez ou juste assez : rien n\'est retiré', () => {
    assert.deepEqual(keepCount([1, 2, 3], 3), [1, 2, 3])
    assert.deepEqual(keepCount([1, 2], 3), [1, 2])
})
