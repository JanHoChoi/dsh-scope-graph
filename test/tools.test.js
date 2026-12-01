import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createTools } from '../lib/tools.js'

async function withRoot(fn) {
  const root = await mkdtemp(join(tmpdir(), 'scope-graph-tools-'))
  try {
    await fn(root)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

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

test('data tools reject a missing root instead of returning empty data', () => withRoot(async root => {
  const missing = join(root, 'missing')
  const list = createTools({}, { getRoot: () => missing }).find(tool => tool.name === 'scope_list')
  const result = await list.execute({})
  assert.equal(result.ok, false)
  assert.equal(result.code, 'root-not-found')
  assert.match(result.message, /missing/)
}))

test('scope_config rejects invalid paths without persisting them', () => withRoot(async root => {
  let edits = 0
  const state = {
    root: undefined,
    getRoot() {
      return this.root
    },
    setRoot(next) {
      this.root = next
    },
  }
  const ctx = {
    get: name => (name === 'configEditor' ? { edit: async () => { edits += 1 } } : undefined),
    fiber: { entry: {} },
  }
  const config = createTools(ctx, state).find(tool => tool.name === 'scope_config')

  const missing = await config.execute({ root: join(root, 'missing') })
  assert.equal(missing.ok, false)
  assert.equal(missing.code, 'root-not-found')

  const file = join(root, 'root.txt')
  await writeFile(file, 'not a directory')
  const notDirectory = await config.execute({ root: file })
  assert.equal(notDirectory.ok, false)
  assert.equal(notDirectory.code, 'root-not-directory')

  assert.equal(edits, 0)
  assert.equal(state.root, undefined)

  const accepted = await config.execute({ root })
  assert.equal(accepted.ok, true)
  assert.equal(accepted.root, root)
  assert.equal(edits, 1)
  assert.equal(state.root, root)
}))
