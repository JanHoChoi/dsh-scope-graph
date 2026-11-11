import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runAction } from '../lib/actions.js'
import {
  archiveCard,
  archiveScope,
  createCard,
  createScope,
  doctor,
  listCards,
  readScope,
  readYamlFile,
  splitCard,
  updateCard,
  writeNote,
  writeYamlFile,
} from '../lib/store.js'

async function withRoot(fn) {
  const root = await mkdtemp(join(tmpdir(), 'scope-graph-'))
  try {
    await fn(root)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

test('derives blocked and ready from dependencies', () => withRoot(async root => {
  await createScope(root, { id: 'demo', title: 'Demo' })
  await createCard(root, 'demo', { id: 'first', title: 'First' })
  await createCard(root, 'demo', { id: 'second', title: 'Second', 'depends-on': ['first'] })

  let cards = await listCards(root, 'demo')
  assert.equal(cards.find(card => card.id === 'first').ready, true)
  assert.equal(cards.find(card => card.id === 'second').blocked, true)
  assert.equal(cards.find(card => card.id === 'second').ready, false)

  await updateCard(root, 'demo', 'first', { state: 'done' })
  cards = await listCards(root, 'demo')
  assert.equal(cards.find(card => card.id === 'second').blocked, false)
  assert.equal(cards.find(card => card.id === 'second').ready, true)
}))

test('rejects dependency cycles', () => withRoot(async root => {
  await createScope(root, { id: 'demo', title: 'Demo' })
  await createCard(root, 'demo', { id: 'a', title: 'A' })
  await createCard(root, 'demo', { id: 'b', title: 'B', 'depends-on': ['a'] })
  await assert.rejects(
    () => updateCard(root, 'demo', 'a', { 'depends-on': ['b'] }),
    error => error.code === 'invalid-dependency',
  )
}))

test('archives cards and scopes only from terminal states', () => withRoot(async root => {
  await createScope(root, { id: 'demo', title: 'Demo' })
  await createCard(root, 'demo', { id: 'a', title: 'A' })
  await createCard(root, 'demo', { id: 'b', title: 'B', 'depends-on': ['a'] })

  await updateCard(root, 'demo', 'a', { state: 'done' })
  await archiveCard(root, 'demo', 'a')

  let cards = await listCards(root, 'demo')
  assert.equal(cards.find(card => card.id === 'a').state, 'archived')
  assert.equal(cards.find(card => card.id === 'b').ready, true)
  await assert.rejects(() => archiveScope(root, 'demo'), error => error.code === 'invalid-state')

  await updateCard(root, 'demo', 'b', { state: 'done' })
  await archiveCard(root, 'demo', 'b')
  await updateCard(root, 'demo', 'b', { state: 'done' }).catch(() => {})
  const scope = await readScope(root, 'demo')
  assert.equal(scope.scope.state, 'active')
}))

test('writes note files and rejects duplicate references', () => withRoot(async root => {
  await createScope(root, { id: 'demo', title: 'Demo' })
  await createCard(root, 'demo', { id: 'a', title: 'A' })
  await writeNote(root, 'demo', { owner: 'scope', file: 'decision.md', summary: '取舍', content: '# 决定\n' })

  const scope = await readScope(root, 'demo')
  assert.deepEqual(scope.scope.notes, [{ summary: '取舍', file: 'decision.md' }])
  assert.equal(await readFile(join(root, 'scopes/demo/notes/decision.md'), 'utf8'), '# 决定\n')

  await assert.rejects(
    () => writeNote(root, 'demo', { owner: 'card', card: 'a', file: 'decision.md', content: 'x' }),
    error => error.code === 'conflict',
  )
  const report = await doctor(root)
  assert.deepEqual(report.errors, [])
}))

test('splits a card and redirects downstream dependencies', () => withRoot(async root => {
  await createScope(root, { id: 'demo', title: 'Demo' })
  await createCard(root, 'demo', { id: 'a', title: 'A' })
  await createCard(root, 'demo', { id: 'c', title: 'C', 'depends-on': ['a'] })

  const result = await splitCard(root, 'demo', 'a', [
    { id: 'a1', title: 'A1' },
    { id: 'a2', title: 'A2' },
  ])
  assert.equal(result.original.state, 'dropped')
  assert.deepEqual(result.redirects, [{ id: 'c', from: ['a'], to: ['a1', 'a2'] }])

  const cards = await listCards(root, 'demo')
  assert.deepEqual(cards.find(card => card.id === 'c')['depends-on'], ['a1', 'a2'])
  assert.equal(cards.find(card => card.id === 'a').state, 'dropped')
  const report = await doctor(root)
  assert.deepEqual(report.errors, [])
}))

test('rejects a write after external modification', () => withRoot(async root => {
  const file = join(root, 'doc.yaml')
  await writeFile(file, 'version: 1\nid: first\n')
  const doc = await readYamlFile(file)
  await writeFile(file, 'version: 1\nid: changed\n')
  doc.id = 'mine'
  await assert.rejects(
    () => writeYamlFile(file, doc),
    error => error.code === 'conflict',
  )
  assert.equal(await readFile(file, 'utf8'), 'version: 1\nid: changed\n')
}))

test('dispatches UI actions through runAction', () => withRoot(async root => {
  await runAction(root, { action: 'scope_create', id: 'ui', title: 'UI' })
  await runAction(root, { action: 'card_create', scope: 'ui', id: 'a', title: 'A' })
  await runAction(root, { action: 'card_update', scope: 'ui', card: 'a', state: 'done' })
  await runAction(root, { action: 'card_archive', scope: 'ui', card: 'a' })
  const cards = await listCards(root, 'ui')
  assert.equal(cards[0].state, 'archived')
}))
