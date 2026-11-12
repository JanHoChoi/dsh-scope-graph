import test from 'node:test'
import assert from 'node:assert/strict'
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
})
