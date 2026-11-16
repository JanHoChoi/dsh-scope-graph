import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, rm, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runAction } from '../lib/actions.js'
import {
  archiveScope,
  createCard,
  createScope,
  deleteScope,
  doctor,
  listCards,
  listScopes,
  readCard,
  readScope,
  readState,
  readYamlFile,
  splitCard,
  updateCard,
  updateScope,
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

test('card description keeps multiple sentences and defaults to the title', () => withRoot(async root => {
  await createScope(root, { id: 'demo', title: 'Demo' })
  const created = await createCard(root, 'demo', { id: 'a', title: 'A' })
  assert.equal(created.description, 'A')

  const text = '第一句改动。\n第二句改动。'
  await updateCard(root, 'demo', 'a', { description: text })
  const { card } = await readCard(root, 'demo', 'a')
  assert.equal(card.description, text)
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

test('archives scopes only when every card is terminal', () => withRoot(async root => {
  await createScope(root, { id: 'demo', title: 'Demo' })
  await createCard(root, 'demo', { id: 'a', title: 'A' })
  await createCard(root, 'demo', { id: 'b', title: 'B', 'depends-on': ['a'] })

  await updateCard(root, 'demo', 'a', { state: 'done' })
  await updateScope(root, 'demo', { state: 'done' })
  await assert.rejects(() => archiveScope(root, 'demo'), error => error.code === 'invalid-state')

  await updateCard(root, 'demo', 'b', { state: 'dropped' })
  await archiveScope(root, 'demo')

  const [scope] = await listScopes(root)
  assert.equal(scope.archived, true)
  assert.equal(scope.state, 'done')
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
  const cards = await listCards(root, 'ui')
  assert.equal(cards[0].state, 'done')
  await assert.rejects(
    () => runAction(root, { action: 'card_archive', scope: 'ui', card: 'a' }),
    error => error.code === 'unknown-action',
  )
}))

test('rejects the removed archived card state', () => withRoot(async root => {
  await createScope(root, { id: 'demo', title: 'Demo' })
  await createCard(root, 'demo', { id: 'a', title: 'A' })
  await assert.rejects(
    () => updateCard(root, 'demo', 'a', { state: 'archived' }),
    error => error.code === 'invalid-field',
  )
}))

test('rejects dropping a card with unfinished downstream', () => withRoot(async root => {
  await createScope(root, { id: 'demo', title: 'Demo' })
  await createCard(root, 'demo', { id: 'a', title: 'A' })
  await createCard(root, 'demo', { id: 'b', title: 'B', 'depends-on': ['a'] })
  await assert.rejects(
    () => updateCard(root, 'demo', 'a', { state: 'dropped' }),
    error => error.code === 'invalid-state',
  )
}))

test('rejects note references to missing files', () => withRoot(async root => {
  await createScope(root, { id: 'demo', title: 'Demo' })
  await createCard(root, 'demo', { id: 'a', title: 'A' })
  await assert.rejects(
    () => updateCard(root, 'demo', 'a', { notes: [{ file: 'missing.md' }] }),
    error => error.code === 'invalid-field',
  )
}))

test('reports unknown fields as warnings', () => withRoot(async root => {
  await createScope(root, { id: 'demo', title: 'Demo' })
  const file = join(root, 'scopes/demo/scope.yaml')
  const text = await readFile(file, 'utf8')
  await writeFile(file, `${text}extra: 1\n`)
  const report = await doctor(root)
  assert.deepEqual(report.errors, [])
  assert.ok(report.warnings.some(item => item.message.includes('未知字段 extra')))
}))

test('reads and validates 1000 cards', () => withRoot(async root => {
  await createScope(root, { id: 'big', title: 'Big' })
  const cardsDir = join(root, 'scopes/big/cards')
  const writes = []
  for (let index = 0; index < 1000; index += 1) {
    const id = `card-${String(index).padStart(3, '0')}`
    writes.push(writeFile(join(cardsDir, `${id}.yaml`), [
      'version: 1',
      `id: ${id}`,
      'scope: big',
      `title: 卡片 ${index}`,
      'state: todo',
      'created: 2026-11-12T00:00:00.000Z',
      `description: 改动 ${index}`,
      'depends-on: []',
      'notes: []',
      '',
    ].join('\n')))
  }
  await Promise.all(writes)
  const state = await readState(root)
  assert.equal(state.scopes[0].cards.length, 1000)
  const report = await doctor(root)
  assert.deepEqual(report.errors, [])
}))

test('scopes and cards no longer write done-criteria', () => withRoot(async root => {
  const scope = await createScope(root, { id: 'demo', title: 'Demo', 'done-criteria': ['旧字段被丢弃'] })
  const card = await createCard(root, 'demo', { id: 'a', title: 'A', 'done-criteria': ['旧字段被丢弃'] })
  assert.equal('done-criteria' in scope, false)
  assert.equal('done-criteria' in card, false)
  const cardText = await readFile(join(root, 'scopes/demo/cards/a.yaml'), 'utf8')
  assert.equal(cardText.includes('done-criteria'), false)
}))

test('updates a note owned by the same target', () => withRoot(async root => {
  await createScope(root, { id: 'demo', title: 'Demo' })
  await writeNote(root, 'demo', { owner: 'scope', file: 'decision.md', content: 'v1' })
  await writeNote(root, 'demo', { owner: 'scope', file: 'decision.md', summary: '更新', content: 'v2' })
  const { scope } = await readScope(root, 'demo')
  assert.deepEqual(scope.notes, [{ summary: '更新', file: 'decision.md' }])
  assert.equal(await readFile(join(root, 'scopes/demo/notes/decision.md'), 'utf8'), 'v2')
}))

test('card reads stay plain JSON for tool output', () => withRoot(async root => {
  await createScope(root, { id: 'demo', title: 'Demo' })
  await createCard(root, 'demo', { id: 'a', title: 'A' })
  const { card } = await readCard(root, 'demo', 'a')
  assert.equal(Object.getOwnPropertySymbols(card).length, 0)
  assert.deepEqual(JSON.parse(JSON.stringify(card)), card)
}))

test('archives by moving the directory and keeps the scope state', () => withRoot(async root => {
  await createScope(root, { id: 'demo', title: 'Demo' })
  await createCard(root, 'demo', { id: 'a', title: 'A' })
  await updateCard(root, 'demo', 'a', { state: 'done' })
  await updateScope(root, 'demo', { state: 'done' })
  await archiveScope(root, 'demo')

  const { scope, archived, dir, file } = await readScope(root, 'demo')
  assert.equal(archived, true)
  assert.equal(scope.state, 'done')
  assert.match(dir, /[\\/]archived[\\/]demo$/)
  assert.match(file, /[\\/]archived[\\/]demo[\\/]scope\.yaml$/)
  assert.match(await readFile(file, 'utf8'), /state: done/)
}))

test('archive conflict leaves a readable scope behind', () => withRoot(async root => {
  await createScope(root, { id: 'demo', title: 'Demo' })
  await createCard(root, 'demo', { id: 'a', title: 'A' })
  await updateCard(root, 'demo', 'a', { state: 'done' })
  await updateScope(root, 'demo', { state: 'done' })
  await mkdir(join(root, 'archived/demo'), { recursive: true })

  await assert.rejects(() => archiveScope(root, 'demo'), error => error.code === 'conflict')
  const { scope, archived } = await readScope(root, 'demo')
  assert.equal(archived, false)
  assert.equal(scope.state, 'done')
  await assert.rejects(
    () => updateScope(root, 'demo', { state: 'archived' }),
    error => error.code === 'invalid-field',
  )
}))

test('archived scopes keep terminal states only', () => withRoot(async root => {
  await createScope(root, { id: 'demo', title: 'Demo' })
  await updateScope(root, 'demo', { state: 'done' })
  await archiveScope(root, 'demo')

  await assert.rejects(
    () => updateScope(root, 'demo', { state: 'active' }),
    error => error.code === 'invalid-state',
  )
  await assert.rejects(
    () => createScope(root, { id: 'other', title: 'Other', state: 'archived' }),
    error => error.code === 'invalid-field',
  )
}))

test('doctor rejects archived scopes with a lifecycle state that is not terminal', () => withRoot(async root => {
  await createScope(root, { id: 'demo', title: 'Demo' })
  await updateScope(root, 'demo', { state: 'done' })
  await archiveScope(root, 'demo')
  const file = join(root, 'archived/demo/scope.yaml')
  const text = await readFile(file, 'utf8')
  await writeFile(file, text.replace('state: done', 'state: active'))

  const report = await doctor(root)
  assert.ok(report.errors.some(item => item.message.includes('archived/')))
  await assert.rejects(() => readScope(root, 'demo'), error => error.code === 'invalid-field')
}))

test('deletes an archived scope with its cards and notes', () => withRoot(async root => {
  await createScope(root, { id: 'demo', title: 'Demo' })
  await createCard(root, 'demo', { id: 'a', title: 'A' })
  await updateCard(root, 'demo', 'a', { state: 'done' })
  await updateScope(root, 'demo', { state: 'done' })
  await writeNote(root, 'demo', { owner: 'scope', file: 'decision.md', content: '# 决定\n' })
  await archiveScope(root, 'demo')

  const deleted = await deleteScope(root, 'demo')
  assert.equal(deleted.id, 'demo')
  await assert.rejects(() => readScope(root, 'demo'), error => error.code === 'not-found')
  const report = await doctor(root)
  assert.deepEqual(report.errors, [])
}))

test('refuses to delete scopes that are not archived', () => withRoot(async root => {
  await createScope(root, { id: 'demo', title: 'Demo' })
  await assert.rejects(() => deleteScope(root, 'demo'), error => error.code === 'invalid-state')
  await updateScope(root, 'demo', { state: 'done' })
  await assert.rejects(() => deleteScope(root, 'demo'), error => error.code === 'invalid-state')
  await assert.rejects(() => deleteScope(root, 'missing'), error => error.code === 'not-found')
}))

test('dispatches scope_delete through runAction', () => withRoot(async root => {
  await runAction(root, { action: 'scope_create', id: 'ui', title: 'UI' })
  await runAction(root, { action: 'scope_update', scope: 'ui', state: 'done' })
  await runAction(root, { action: 'scope_archive', scope: 'ui' })
  await runAction(root, { action: 'scope_delete', scope: 'ui' })
  await assert.rejects(() => readScope(root, 'ui'), error => error.code === 'not-found')
}))

test('doctor filters results to one scope', () => withRoot(async root => {
  await createScope(root, { id: 'alpha', title: 'Alpha' })
  await createScope(root, { id: 'beta', title: 'Beta' })
  for (const id of ['alpha', 'beta']) {
    const file = join(root, 'scopes', id, 'scope.yaml')
    await writeFile(file, `${await readFile(file, 'utf8')}extra: 1\n`)
  }

  const all = await doctor(root)
  assert.equal(all.warnings.filter(item => item.message.includes('未知字段 extra')).length, 2)

  const only = await doctor(root, { scope: 'alpha' })
  assert.equal(only.scope, 'alpha')
  const scoped = only.warnings.filter(item => item.message.includes('未知字段 extra'))
  assert.equal(scoped.length, 1)
  assert.ok(scoped[0].file.replace(/\\/g, '/').includes('/scopes/alpha/'))
  assert.deepEqual(only.errors, [])
  await assert.rejects(() => doctor(root, { scope: 'Bad' }), error => error.code === 'invalid-id')
}))

test('scope state returns to active from done and abandoned', () => withRoot(async root => {
  await createScope(root, { id: 'demo', title: 'Demo' })
  await updateScope(root, 'demo', { state: 'done' })
  await updateScope(root, 'demo', { state: 'active' })
  assert.equal((await readScope(root, 'demo')).scope.state, 'active')

  await updateScope(root, 'demo', { state: 'abandoned' })
  await updateScope(root, 'demo', { state: 'active' })
  assert.equal((await readScope(root, 'demo')).scope.state, 'active')
}))
