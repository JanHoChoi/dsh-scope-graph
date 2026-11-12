import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createTools } from '../lib/tools.js'

const tools = createTools({}, { getRoot: () => undefined })
const scopeDoc = tools.find(tool => tool.name === 'scope_doc')

test('scope_doc indexes format, notes and workflow', async () => {
  const result = await scopeDoc.execute({})
  assert.deepEqual(result.topics, ['format', 'notes', 'workflow'])
  assert.match(result.hint, /workflow/)
})

test('scope_doc returns the workflow rules', async () => {
  const result = await scopeDoc.execute({ topic: 'workflow' })
  assert.equal(result.topic, 'workflow')
  assert.match(result.content, /review/)
  assert.match(result.content, /done/)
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
})
