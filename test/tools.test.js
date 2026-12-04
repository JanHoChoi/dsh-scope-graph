import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createCard, createScope, writeNote } from '../lib/store.js'
import { createTools } from '../lib/tools.js'

async function withRoot(fn) {
  const root = await mkdtemp(join(tmpdir(), 'scope-graph-tools-'))
  try {
    await fn(root)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

const tools = createTools({ getRoot: () => undefined })
const scopeDoc = tools.find(tool => tool.name === 'scope_doc')

test('tool set stays small', () => {
  assert.deepEqual(tools.map(tool => tool.name).sort(), [
    'card_create',
    'card_get',
    'card_split',
    'card_update',
    'note_get',
    'note_write',
    'scope_doc',
    'scope_get',
  ])
})

test('scope_doc indexes format, notes and workflow', async () => {
  const result = await scopeDoc.execute({})
  assert.deepEqual(result.topics, ['format', 'notes', 'workflow'])
  assert.match(result.hint, /workflow/)
})

test('scope_doc returns the workflow rules', async () => {
  const result = await scopeDoc.execute({ topic: 'workflow' })
  assert.equal(result.topic, 'workflow')
  assert.match(result.content, /开工时把卡片从 `todo` 置为 `doing`/)
  assert.match(result.content, /完成后不置 `review` 或 `done`/)
  assert.match(result.content, /回报/)
  assert.match(result.content, /一张卡/)
  assert.match(result.content, /新建 scope/)
  assert.match(result.content, /先确认目标/)
})

test('static conventions mention direction confirmation', async () => {
  const line = '新建 scope 或开始优化前先确认目标与范围；含糊先问，不替人定方向，不先替人做审计与计划。'
  const indexSource = await readFile(new URL('../index.js', import.meta.url), 'utf8')
  const requirementsText = await readFile(new URL('../docs/requirements.md', import.meta.url), 'utf8')
  assert.ok(indexSource.includes(line))
  assert.ok(requirementsText.includes(line))
  assert.ok(indexSource.includes('读取 note 正文用 note_get'))
  assert.ok(requirementsText.includes('读取 note 正文用 note_get'))
})

test('static conventions give agents only the doing step', async () => {
  const line = 'state 只在开工时写：把卡片从 todo 置为 doing'
  const indexSource = await readFile(new URL('../index.js', import.meta.url), 'utf8')
  const requirementsText = await readFile(new URL('../docs/requirements.md', import.meta.url), 'utf8')
  assert.ok(indexSource.includes(line))
  assert.ok(requirementsText.includes(line))
})

test('scope_get without scope lists scopes', () => withRoot(async root => {
  const scope = await createScope(root, { title: 'Demo' })
  const get = createTools({ getRoot: () => root }).find(tool => tool.name === 'scope_get')

  const listed = await get.execute({})
  assert.equal(listed.ok, true)
  assert.equal(listed.scopes.length, 1)
  assert.equal(listed.scopes[0].id, scope.id)

  const one = await get.execute({ scope: scope.id })
  assert.equal(one.ok, true)
  assert.equal(one.scope.title, 'Demo')
}))

test('data tools reject a missing root instead of returning empty data', () => withRoot(async root => {
  const missing = join(root, 'missing')
  const get = createTools({ getRoot: () => missing }).find(tool => tool.name === 'scope_get')
  const result = await get.execute({})
  assert.equal(result.ok, false)
  assert.equal(result.code, 'root-not-found')
  assert.match(result.message, /missing/)
  assert.match(result.hint, /插件设置/)
}))

test('card_split 拆卡、重定向下游并把原卡置为 dropped', () => withRoot(async root => {
  const scope = await createScope(root, { title: 'Demo' })
  const a = await createCard(root, scope.id, { title: 'A' })
  const b = await createCard(root, scope.id, { title: 'B', 'depends-on': [a.id] })
  const get = name => createTools({ getRoot: () => root }).find(tool => tool.name === name)

  const result = await get('card_split').execute({
    scope: scope.id,
    card: a.id,
    parts: [{ title: 'A1' }, { title: 'A2' }],
  })
  assert.equal(result.ok, true)
  assert.equal(result.original.state, 'dropped')
  assert.equal(result.parts.length, 2)
  assert.deepEqual(result.redirects, [{ id: b.id, from: [a.id], to: result.parts.map(part => part.id) }])

  const downstream = await get('card_get').execute({ scope: scope.id, card: b.id })
  assert.deepEqual(downstream.card['depends-on'], result.parts.map(part => part.id))
}))

test('card_split 拒绝成环且不写文件', () => withRoot(async root => {
  const scope = await createScope(root, { title: 'Demo' })
  const a = await createCard(root, scope.id, { title: 'A' })
  const b = await createCard(root, scope.id, { title: 'B', 'depends-on': [a.id] })
  const get = name => createTools({ getRoot: () => root }).find(tool => tool.name === name)

  const result = await get('card_split').execute({
    scope: scope.id,
    card: a.id,
    parts: [{ title: 'A1', 'depends-on': [b.id] }],
  })
  assert.equal(result.ok, false)
  assert.equal(result.code, 'invalid-dependency')
  assert.match(result.hint, /成环/)

  const cards = await get('card_get').execute({ scope: scope.id, detail: true })
  assert.equal(cards.cards.length, 2)
  assert.equal(cards.cards.find(card => card.id === a.id).state, 'todo')
  assert.deepEqual(cards.cards.find(card => card.id === b.id)['depends-on'], [a.id])
}))

test('note_get returns a referenced note with its owner and path', () => withRoot(async root => {
  const scope = await createScope(root, { title: 'Demo' })
  const card = await createCard(root, scope.id, { title: 'A' })
  await writeNote(root, scope.id, { owner: 'card', card: card.id, file: 'decision.md', content: '# 决定\n' })

  const noteGet = createTools({ getRoot: () => root }).find(tool => tool.name === 'note_get')
  const result = await noteGet.execute({ scope: scope.id, file: 'decision.md' })
  assert.equal(result.ok, true)
  assert.equal(result.note.content, '# 决定\n')
  assert.deepEqual(result.note.owner, { kind: 'card', id: card.id })
  assert.equal(result.note.path, join(root, 'scopes', scope.id, 'notes', 'decision.md'))

  await rm(result.note.path)
  const missingFile = await noteGet.execute({ scope: scope.id, file: 'decision.md' })
  assert.equal(missingFile.ok, false)
  assert.equal(missingFile.code, 'not-found')

  const unsafe = await noteGet.execute({ scope: scope.id, file: '../escape.md' })
  assert.equal(unsafe.ok, false)
  assert.equal(unsafe.code, 'invalid-input')

  const unreferenced = join(root, 'scopes', scope.id, 'notes', 'orphan.md')
  await writeFile(unreferenced, 'orphan')
  const missingReference = await noteGet.execute({ scope: scope.id, file: 'orphan.md' })
  assert.equal(missingReference.ok, false)
  assert.equal(missingReference.code, 'not-found')
}))
