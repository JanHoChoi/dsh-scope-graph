import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createCard, createScope } from '../lib/store.js'
import { createTools } from '../lib/tools.js'

/** 在临时 root 上装配一套工具，按名字取用；结束后清掉临时目录。 */
async function withTools(fn) {
  const root = await mkdtemp(join(tmpdir(), 'scope-graph-tools-'))
  try {
    const tools = createTools({ getRoot: () => root })
    await fn({ root, tool: name => tools.find(entry => entry.name === name) })
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

test('card_get 不传 card 时默认只返回调度视图，detail 才给正文', () => withTools(async ({ root, tool }) => {
  const scope = await createScope(root, { title: '演示 scope' })
  const card = await createCard(root, scope.id, {
    title: '卡一',
    description: '这是一段很长的需求描述，只应通过 card_get 读取。',
  })

  const brief = await tool('card_get').execute({ scope: scope.id })
  assert.equal(brief.ok, true)
  assert.equal(brief.total, 1)
  assert.equal(brief.truncated, false)
  const [first] = brief.cards
  assert.equal(first.id, card.id)
  assert.equal(first.title, '卡一')
  assert.equal(first.state, 'todo')
  for (const key of ['description', 'notes', 'scope', 'created', 'version']) {
    assert.equal(first[key], undefined, `${key} 不应出现在调度视图里`)
  }

  const full = await tool('card_get').execute({ scope: scope.id, detail: true })
  assert.equal(full.ok, true)
  assert.match(full.cards[0].description, /很长的需求描述/)
  assert.deepEqual(full.cards[0].notes, [])
}))

test('card_get 传 card 时读取单卡', () => withTools(async ({ root, tool }) => {
  const scope = await createScope(root, { title: '演示 scope' })
  const card = await createCard(root, scope.id, { title: '卡一', description: '单卡描述' })

  const result = await tool('card_get').execute({ scope: scope.id, card: card.id })
  assert.equal(result.ok, true)
  assert.equal(result.card.id, card.id)
  assert.equal(result.card.description, '单卡描述')
  assert.equal(result.cards, undefined)
}))

test('card_get 支持按状态过滤与限条数', () => withTools(async ({ root, tool }) => {
  const scope = await createScope(root, { title: '演示 scope' })
  await createCard(root, scope.id, { title: '待办一' })
  await createCard(root, scope.id, { title: '待办二' })
  const finished = await createCard(root, scope.id, { title: '已完成', state: 'done' })

  const onlyDone = await tool('card_get').execute({ scope: scope.id, state: 'done' })
  assert.equal(onlyDone.total, 1)
  assert.equal(onlyDone.cards[0].id, finished.id)

  const page = await tool('card_get').execute({ scope: scope.id, limit: 2 })
  assert.equal(page.cards.length, 2)
  assert.equal(page.total, 3)
  assert.equal(page.truncated, true)
  // 列表顺序沿用目录枚举顺序，不稳定，只断言分页正确、不丢 total。
  assert.ok(page.cards.every(entry => entry.state === 'todo' || entry.state === 'done'))
}))

test('card_get 拒绝非法 state 与 limit', () => withTools(async ({ root, tool }) => {
  const scope = await createScope(root, { title: '演示 scope' })
  const badState = await tool('card_get').execute({ scope: scope.id, state: 'archived' })
  assert.equal(badState.ok, false)
  assert.equal(badState.code, 'invalid-input')

  const badLimit = await tool('card_get').execute({ scope: scope.id, limit: 0 })
  assert.equal(badLimit.ok, false)
  assert.equal(badLimit.code, 'invalid-input')
}))
