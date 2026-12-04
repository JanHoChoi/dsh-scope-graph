import test from 'node:test'
import assert from 'node:assert/strict'
import { groupCards, withDependency } from '../client/graph.js'

const card = (id, state, dependsOn = []) => ({ id, state, 'depends-on': dependsOn })

test('groups active cards by derived readiness', () => {
  const cards = [
    card('a', 'done'),
    card('b', 'todo'),
    card('c', 'todo', ['a']),
    card('d', 'todo', ['b']),
    card('e', 'doing', ['a']),
    card('f', 'review', ['d']),
  ]
  const groups = groupCards(cards)
  assert.deepEqual(groups.ready.map(item => item.id), ['b', 'c'])
  assert.deepEqual(groups.doing.map(item => item.id), ['e'])
  assert.deepEqual(groups.blocked.map(item => item.id), ['d', 'f'])
})

test('a predecessor dependency shifts the downstream cards by one level', () => {
  const base = [card('a', 'todo'), card('c', 'todo', ['a'])]
  const before = groupCards(base)
  assert.deepEqual(before.ready.map(item => item.id), ['a'])
  assert.deepEqual(before.blocked.map(item => item.id), ['c'])
  const inserted = [card('p', 'todo'), card('a', 'todo', ['p']), card('c', 'todo', ['a'])]
  const groups = groupCards(inserted)
  assert.deepEqual(groups.ready.map(item => item.id), ['p'])
  assert.deepEqual(groups.blocked.map(item => item.id), ['a', 'c'])
})

test('adding a dependency keeps order and does not duplicate', () => {
  assert.deepEqual(withDependency(['a'], 'b'), ['a', 'b'])
  assert.deepEqual(withDependency(['a', 'b'], 'a'), ['a', 'b'])
  assert.deepEqual(withDependency(undefined, 'x'), ['x'])
})

import { layoutCards } from '../client/graph.js'

test('dagre lays successors to the right of their predecessors', () => {
  const cards = [card('a', 'todo'), card('b', 'todo', ['a']), card('c', 'todo')]
  const positions = layoutCards(cards)
  assert.ok(positions.get('b').x > positions.get('a').x)
  assert.equal(positions.get('a').x, positions.get('c').x)
})


import { layoutStatus } from '../client/graph.js'

test('status layout puts groups in columns with headers', () => {
  const groups = {
    ready: [card('a', 'todo')],
    doing: [card('b', 'doing')],
    blocked: [card('c', 'todo', ['b']), card('d', 'todo', ['b'])],
  }
  const { positions, heads } = layoutStatus(groups)
  assert.equal(heads.length, 3)
  assert.ok(positions.get('b').x > positions.get('a').x)
  assert.ok(positions.get('d').y > positions.get('c').y)
})


import { buildCardPrompt, cardNodeSignature } from '../client/graph.js'

test('cardNodeSignature changes for every field the card node renders', () => {
  const base = [{ id: 'a', state: 'todo', title: '甲', description: '旧描述', 'depends-on': [], notes: [] }]
  const signature = cardNodeSignature(base, '演示 scope')
  assert.equal(cardNodeSignature(base, '演示 scope'), signature)
  assert.notEqual(cardNodeSignature([{ ...base[0], description: '新描述' }], '演示 scope'), signature)
  assert.notEqual(cardNodeSignature([{ ...base[0], title: '乙' }], '演示 scope'), signature)
  assert.notEqual(cardNodeSignature([{ ...base[0], state: 'doing' }], '演示 scope'), signature)
  assert.notEqual(cardNodeSignature([{ ...base[0], 'depends-on': ['b'] }], '演示 scope'), signature)
  assert.notEqual(cardNodeSignature([{ ...base[0], notes: [{ file: 'x.md' }] }], '演示 scope'), signature)
  assert.notEqual(cardNodeSignature(base, '另一个 scope'), signature)
})

test('cardNodeSignature ignores object identity so polling can reuse cached nodes', () => {
  const cards = [{ id: 'a', state: 'todo', title: '甲', description: '描述', 'depends-on': ['b'], notes: [] }]
  assert.equal(cardNodeSignature(cards.map(item => ({ ...item })), '演示 scope'), cardNodeSignature(cards, '演示 scope'))
})

test('buildCardPrompt carries ids, the doing step and the no-state-change rule', () => {
  const scope = { id: 's1', title: '登录重构' }
  const target = { id: 'c1', title: '迁移 refresh', description: '覆盖并发', state: 'todo', 'depends-on': ['a'] }
  const prompt = buildCardPrompt(scope, target)
  assert.match(prompt, /登录重构/)
  assert.match(prompt, /s1/)
  assert.match(prompt, /c1/)
  assert.match(prompt, /scope_get/)
  assert.match(prompt, /开工时把卡片从 todo 置为 doing/)
  assert.match(prompt, /不要改卡片状态/)
  assert.doesNotMatch(prompt, /review|done/)
  assert.equal(prompt.split('\n').length, 2)
})

