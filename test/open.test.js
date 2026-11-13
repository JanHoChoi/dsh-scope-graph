import test from 'node:test'
import assert from 'node:assert/strict'
import { basename } from 'node:path'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openWithDefaultApp } from '../lib/open.js'

async function withRoot(run) {
  const root = await mkdtemp(join(tmpdir(), 'scope-graph-open-'))
  try {
    await mkdir(join(root, 'scopes', 'demo', 'notes'), { recursive: true })
    await writeFile(join(root, 'scopes', 'demo', 'notes', 'decision.md'), '# 决策\n')
    await run(root)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

test('opens a file inside root with the injected launcher', async () => {
  await withRoot(async root => {
    const launched = []
    await openWithDefaultApp(root, join(root, 'scopes', 'demo', 'notes', 'decision.md'), async target => {
      launched.push(target)
    })
    assert.equal(launched.length, 1)
    assert.equal(basename(launched[0]), 'decision.md')
  })
})

test('rejects a file outside root without launching', async () => {
  const outside = await mkdtemp(join(tmpdir(), 'scope-graph-outside-'))
  const target = join(outside, 'notes.md')
  await writeFile(target, '# 外部\n')
  try {
    await withRoot(async root => {
      const launched = []
      await assert.rejects(
        openWithDefaultApp(root, target, async path => { launched.push(path) }),
        { code: 'invalid-input' },
      )
      assert.deepEqual(launched, [])
    })
  } finally {
    await rm(outside, { recursive: true, force: true })
  }
})

test('rejects a directory and a missing file', async () => {
  await withRoot(async root => {
    await assert.rejects(openWithDefaultApp(root, join(root, 'scopes'), async () => {}), { code: 'invalid-input' })
    await assert.rejects(openWithDefaultApp(root, join(root, 'scopes', 'demo', 'notes', 'gone.md'), async () => {}), { code: 'not-found' })
  })
})

test('reports an unavailable root', async () => {
  await assert.rejects(
    openWithDefaultApp(join(tmpdir(), 'scope-graph-missing-root'), join(tmpdir(), 'anything.md'), async () => {}),
    { code: 'root-missing' },
  )
})
