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

const ID_PATTERN = { scope: /^s-[0-9a-f]{6}$/, card: /^c-[0-9a-f]{6}$/ }

async function withRoot(fn) {
  const root = await mkdtemp(join(tmpdir(), 'scope-graph-'))
  try {
    await fn(root)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

test('generates scope and card ids that satisfy the id rule', () => withRoot(async root => {
  const first = await createScope(root, { title: '重复标题' })
  const second = await createScope(root, { title: '重复标题' })
  assert.match(first.id, ID_PATTERN.scope)
  assert.match(second.id, ID_PATTERN.scope)
  assert.notEqual(first.id, second.id)

  const card = await createCard(root, first.id, { title: '重复标题' })
  const sibling = await createCard(root, first.id, { title: '重复标题' })
  assert.match(card.id, ID_PATTERN.card)
  assert.match(sibling.id, ID_PATTERN.card)
  assert.notEqual(card.id, sibling.id)

  const report = await doctor(root)
  assert.deepEqual(report.errors, [])
}))

test('rejects a hand supplied id', () => withRoot(async root => {
  await assert.rejects(
    () => createScope(root, { id: 'manual', title: 'Demo' }),
    error => error.code === 'invalid-input',
  )
  const scope = await createScope(root, { title: 'Demo' })
  await assert.rejects(
    () => createCard(root, scope.id, { id: 'manual', title: 'A' }),
    error => error.code === 'invalid-input',
  )
  const card = await createCard(root, scope.id, { title: 'A' })
  await assert.rejects(
    () => splitCard(root, scope.id, card.id, [{ id: 'manual', title: 'P' }]),
    error => error.code === 'invalid-input',
  )
}))

test('derives blocked and ready from dependencies', () => withRoot(async root => {
  const scope = await createScope(root, { title: 'Demo' })
  const first = await createCard(root, scope.id, { title: 'First' })
  const second = await createCard(root, scope.id, { title: 'Second', 'depends-on': [first.id] })

  let cards = await listCards(root, scope.id)
  assert.equal(cards.find(card => card.id === first.id).ready, true)
  assert.equal(cards.find(card => card.id === second.id).blocked, true)
  assert.equal(cards.find(card => card.id === second.id).ready, false)

  await updateCard(root, scope.id, first.id, { state: 'done' })
  cards = await listCards(root, scope.id)
  assert.equal(cards.find(card => card.id === second.id).blocked, false)
  assert.equal(cards.find(card => card.id === second.id).ready, true)
}))

test('card description keeps multiple sentences and defaults to the title', () => withRoot(async root => {
  const scope = await createScope(root, { title: 'Demo' })
  const created = await createCard(root, scope.id, { title: 'A' })
  assert.equal(created.description, 'A')

  const text = '第一句改动。\n第二句改动。'
  await updateCard(root, scope.id, created.id, { description: text })
  const { card } = await readCard(root, scope.id, created.id)
  assert.equal(card.description, text)
}))

test('rejects dependency cycles', () => withRoot(async root => {
  const scope = await createScope(root, { title: 'Demo' })
  const a = await createCard(root, scope.id, { title: 'A' })
  const b = await createCard(root, scope.id, { title: 'B', 'depends-on': [a.id] })
  await assert.rejects(
    () => updateCard(root, scope.id, a.id, { 'depends-on': [b.id] }),
    error => error.code === 'invalid-dependency',
  )
}))

test('archives a scope without looking at card states', () => withRoot(async root => {
  const scope = await createScope(root, { title: 'Demo' })
  const a = await createCard(root, scope.id, { title: 'A' })
  const b = await createCard(root, scope.id, { title: 'B', 'depends-on': [a.id] })

  await assert.rejects(() => archiveScope(root, scope.id), error => error.code === 'invalid-state')

  await updateScope(root, scope.id, { state: 'done' })
  await archiveScope(root, scope.id)

  const [listed] = await listScopes(root)
  assert.equal(listed.archived, true)
  assert.equal(listed.state, 'done')
  const cards = await listCards(root, scope.id)
  assert.equal(cards.find(card => card.id === b.id).state, 'todo')
}))

test('archives an abandoned scope with unfinished cards', () => withRoot(async root => {
  const scope = await createScope(root, { title: 'Demo' })
  const card = await createCard(root, scope.id, { title: 'A' })
  await updateScope(root, scope.id, { state: 'abandoned' })
  await archiveScope(root, scope.id)

  const read = await readScope(root, scope.id)
  assert.equal(read.archived, true)
  assert.equal(read.scope.state, 'abandoned')
  const cards = await listCards(root, scope.id)
  assert.equal(cards.find(item => item.id === card.id).state, 'todo')
  const report = await doctor(root)
  assert.deepEqual(report.errors, [])
}))

test('writes note files and rejects duplicate references', () => withRoot(async root => {
  const scope = await createScope(root, { title: 'Demo' })
  const card = await createCard(root, scope.id, { title: 'A' })
  await writeNote(root, scope.id, { owner: 'scope', file: 'decision.md', summary: '取舍', content: '# 决定\n' })

  const read = await readScope(root, scope.id)
  assert.deepEqual(read.scope.notes, [{ summary: '取舍', file: 'decision.md' }])
  assert.equal(await readFile(join(root, 'scopes', scope.id, 'notes', 'decision.md'), 'utf8'), '# 决定\n')

  await assert.rejects(
    () => writeNote(root, scope.id, { owner: 'card', card: card.id, file: 'decision.md', content: 'x' }),
    error => error.code === 'conflict',
  )
  const report = await doctor(root)
  assert.deepEqual(report.errors, [])
}))

test('splits a card and redirects downstream dependencies', () => withRoot(async root => {
  const scope = await createScope(root, { title: 'Demo' })
  const a = await createCard(root, scope.id, { title: 'A' })
  const c = await createCard(root, scope.id, { title: 'C', 'depends-on': [a.id] })

  const result = await splitCard(root, scope.id, a.id, [
    { title: 'A1' },
    { title: 'A2' },
  ])
  assert.equal(result.original.state, 'dropped')
  const partIds = result.parts.map(part => part.id)
  assert.equal(partIds.length, 2)
  for (const id of partIds) assert.match(id, ID_PATTERN.card)
  assert.deepEqual(result.redirects, [{ id: c.id, from: [a.id], to: partIds }])

  const cards = await listCards(root, scope.id)
  assert.deepEqual(cards.find(card => card.id === c.id)['depends-on'], partIds)
  assert.equal(cards.find(card => card.id === a.id).state, 'dropped')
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
  const created = await runAction(root, { action: 'scope_create', title: 'UI' })
  const card = await runAction(root, { action: 'card_create', scope: created.scope.id, title: 'A' })
  await runAction(root, { action: 'card_update', scope: created.scope.id, card: card.card.id, state: 'done' })
  const cards = await listCards(root, created.scope.id)
  assert.equal(cards[0].state, 'done')
  await assert.rejects(
    () => runAction(root, { action: 'card_archive', scope: created.scope.id, card: card.card.id }),
    error => error.code === 'unknown-action',
  )
}))

test('rejects the removed archived card state', () => withRoot(async root => {
  const scope = await createScope(root, { title: 'Demo' })
  const card = await createCard(root, scope.id, { title: 'A' })
  await assert.rejects(
    () => updateCard(root, scope.id, card.id, { state: 'archived' }),
    error => error.code === 'invalid-field',
  )
}))

test('rejects dropping a card with unfinished downstream', () => withRoot(async root => {
  const scope = await createScope(root, { title: 'Demo' })
  const a = await createCard(root, scope.id, { title: 'A' })
  await createCard(root, scope.id, { title: 'B', 'depends-on': [a.id] })
  await assert.rejects(
    () => updateCard(root, scope.id, a.id, { state: 'dropped' }),
    error => error.code === 'invalid-state',
  )
}))

test('allows dropping a card whose downstream is already terminal', () => withRoot(async root => {
  const scope = await createScope(root, { title: 'Demo' })
  const upstream = await createCard(root, scope.id, { title: '上游' })
  const downstream = await createCard(root, scope.id, { title: '下游', 'depends-on': [upstream.id] })
  await updateCard(root, scope.id, downstream.id, { state: 'dropped' })

  await updateCard(root, scope.id, upstream.id, { state: 'dropped' })
  const cards = await listCards(root, scope.id)
  assert.equal(cards.find(card => card.id === upstream.id).state, 'dropped')

  const report = await doctor(root)
  assert.deepEqual(report.errors, [])
}))

test('rejects note references to missing files', () => withRoot(async root => {
  const scope = await createScope(root, { title: 'Demo' })
  const card = await createCard(root, scope.id, { title: 'A' })
  await assert.rejects(
    () => updateCard(root, scope.id, card.id, { notes: [{ file: 'missing.md' }] }),
    error => error.code === 'invalid-field',
  )
}))

test('reports unknown fields as warnings', () => withRoot(async root => {
  const scope = await createScope(root, { title: 'Demo' })
  const file = join(root, 'scopes', scope.id, 'scope.yaml')
  const text = await readFile(file, 'utf8')
  await writeFile(file, `${text}extra: 1\n`)
  const report = await doctor(root)
  assert.deepEqual(report.errors, [])
  assert.ok(report.warnings.some(item => item.message.includes('未知字段 extra')))
}))

test('reads and validates 1000 cards', () => withRoot(async root => {
  const scope = await createScope(root, { title: 'Big' })
  const cardsDir = join(root, 'scopes', scope.id, 'cards')
  const writes = []
  for (let index = 0; index < 1000; index += 1) {
    const id = `card-${String(index).padStart(3, '0')}`
    writes.push(writeFile(join(cardsDir, `${id}.yaml`), [
      'version: 1',
      `id: ${id}`,
      `scope: ${scope.id}`,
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
  const scope = await createScope(root, { title: 'Demo', 'done-criteria': ['旧字段被丢弃'] })
  const card = await createCard(root, scope.id, { title: 'A', 'done-criteria': ['旧字段被丢弃'] })
  assert.equal('done-criteria' in scope, false)
  assert.equal('done-criteria' in card, false)
  const cardText = await readFile(join(root, 'scopes', scope.id, 'cards', `${card.id}.yaml`), 'utf8')
  assert.equal(cardText.includes('done-criteria'), false)
}))

test('updates a note owned by the same target', () => withRoot(async root => {
  const scope = await createScope(root, { title: 'Demo' })
  await writeNote(root, scope.id, { owner: 'scope', file: 'decision.md', content: 'v1' })
  await writeNote(root, scope.id, { owner: 'scope', file: 'decision.md', summary: '更新', content: 'v2' })
  const read = await readScope(root, scope.id)
  assert.deepEqual(read.scope.notes, [{ summary: '更新', file: 'decision.md' }])
  assert.equal(await readFile(join(root, 'scopes', scope.id, 'notes', 'decision.md'), 'utf8'), 'v2')
}))

test('card reads stay plain JSON for tool output', () => withRoot(async root => {
  const scope = await createScope(root, { title: 'Demo' })
  const created = await createCard(root, scope.id, { title: 'A' })
  const { card } = await readCard(root, scope.id, created.id)
  assert.equal(Object.getOwnPropertySymbols(card).length, 0)
  assert.deepEqual(JSON.parse(JSON.stringify(card)), card)
}))

test('archives by moving the directory and keeps the scope state', () => withRoot(async root => {
  const scope = await createScope(root, { title: 'Demo' })
  const card = await createCard(root, scope.id, { title: 'A' })
  await updateCard(root, scope.id, card.id, { state: 'done' })
  await updateScope(root, scope.id, { state: 'done' })
  await archiveScope(root, scope.id)

  const read = await readScope(root, scope.id)
  assert.equal(read.archived, true)
  assert.equal(read.scope.state, 'done')
  assert.equal(read.dir, join(root, 'archived', scope.id))
  assert.equal(read.file, join(root, 'archived', scope.id, 'scope.yaml'))
  assert.match(await readFile(read.file, 'utf8'), /state: done/)
}))

test('archive conflict leaves a readable scope behind', () => withRoot(async root => {
  const scope = await createScope(root, { title: 'Demo' })
  const card = await createCard(root, scope.id, { title: 'A' })
  await updateCard(root, scope.id, card.id, { state: 'done' })
  await updateScope(root, scope.id, { state: 'done' })
  await mkdir(join(root, 'archived', scope.id), { recursive: true })

  await assert.rejects(() => archiveScope(root, scope.id), error => error.code === 'conflict')
  const read = await readScope(root, scope.id)
  assert.equal(read.archived, false)
  assert.equal(read.scope.state, 'done')
  await assert.rejects(
    () => updateScope(root, scope.id, { state: 'archived' }),
    error => error.code === 'invalid-field',
  )
}))

test('archived scopes keep terminal states only', () => withRoot(async root => {
  const scope = await createScope(root, { title: 'Demo' })
  await updateScope(root, scope.id, { state: 'done' })
  await archiveScope(root, scope.id)

  await assert.rejects(
    () => updateScope(root, scope.id, { state: 'active' }),
    error => error.code === 'invalid-state',
  )
  await assert.rejects(
    () => createScope(root, { title: 'Other', state: 'archived' }),
    error => error.code === 'invalid-field',
  )
}))

test('doctor rejects archived scopes with a lifecycle state that is not terminal', () => withRoot(async root => {
  const scope = await createScope(root, { title: 'Demo' })
  await updateScope(root, scope.id, { state: 'done' })
  await archiveScope(root, scope.id)
  const file = join(root, 'archived', scope.id, 'scope.yaml')
  const text = await readFile(file, 'utf8')
  await writeFile(file, text.replace('state: done', 'state: active'))

  const report = await doctor(root)
  assert.ok(report.errors.some(item => item.message.includes('archived/')))
  await assert.rejects(() => readScope(root, scope.id), error => error.code === 'invalid-field')
}))

test('deletes an archived scope with its cards and notes', () => withRoot(async root => {
  const scope = await createScope(root, { title: 'Demo' })
  const card = await createCard(root, scope.id, { title: 'A' })
  await updateCard(root, scope.id, card.id, { state: 'done' })
  await updateScope(root, scope.id, { state: 'done' })
  await writeNote(root, scope.id, { owner: 'scope', file: 'decision.md', content: '# 决定\n' })
  await archiveScope(root, scope.id)

  const deleted = await deleteScope(root, scope.id)
  assert.equal(deleted.id, scope.id)
  await assert.rejects(() => readScope(root, scope.id), error => error.code === 'not-found')
  const report = await doctor(root)
  assert.deepEqual(report.errors, [])
}))

test('refuses to delete scopes that are not archived', () => withRoot(async root => {
  const scope = await createScope(root, { title: 'Demo' })
  await assert.rejects(() => deleteScope(root, scope.id), error => error.code === 'invalid-state')
  await updateScope(root, scope.id, { state: 'done' })
  await assert.rejects(() => deleteScope(root, scope.id), error => error.code === 'invalid-state')
  await assert.rejects(() => deleteScope(root, 'missing'), error => error.code === 'not-found')
}))

test('dispatches scope_delete through runAction', () => withRoot(async root => {
  const created = await runAction(root, { action: 'scope_create', title: 'UI' })
  await runAction(root, { action: 'scope_update', scope: created.scope.id, state: 'done' })
  await runAction(root, { action: 'scope_archive', scope: created.scope.id })
  await runAction(root, { action: 'scope_delete', scope: created.scope.id })
  await assert.rejects(() => readScope(root, created.scope.id), error => error.code === 'not-found')
}))

test('doctor filters results to one scope', () => withRoot(async root => {
  const alpha = await createScope(root, { title: 'Alpha' })
  const beta = await createScope(root, { title: 'Beta' })
  for (const scope of [alpha, beta]) {
    const file = join(root, 'scopes', scope.id, 'scope.yaml')
    await writeFile(file, `${await readFile(file, 'utf8')}extra: 1\n`)
  }

  const all = await doctor(root)
  assert.equal(all.warnings.filter(item => item.message.includes('未知字段 extra')).length, 2)

  const only = await doctor(root, { scope: alpha.id })
  assert.equal(only.scope, alpha.id)
  const scoped = only.warnings.filter(item => item.message.includes('未知字段 extra'))
  assert.equal(scoped.length, 1)
  assert.ok(scoped[0].file.replace(/\\/g, '/').includes(`/scopes/${alpha.id}/`))
  assert.deepEqual(only.errors, [])
  await assert.rejects(() => doctor(root, { scope: 'Bad' }), error => error.code === 'invalid-id')
}))

test('scope state returns to active from done and abandoned', () => withRoot(async root => {
  const scope = await createScope(root, { title: 'Demo' })
  await updateScope(root, scope.id, { state: 'done' })
  await updateScope(root, scope.id, { state: 'active' })
  assert.equal((await readScope(root, scope.id)).scope.state, 'active')

  await updateScope(root, scope.id, { state: 'abandoned' })
  await updateScope(root, scope.id, { state: 'active' })
  assert.equal((await readScope(root, scope.id)).scope.state, 'active')
}))
