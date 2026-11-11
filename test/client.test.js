import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

function loadClientModule() {
  let loaded
  const windowStub = { __ModuleLoader__: { load(module) { loaded = module } } }
  const source = readFile(new URL('../client.js', import.meta.url), 'utf8')
  return source.then(text => {
    new Function('window', text)(windowStub)
    return loaded
  })
}

test('registers the Scope tab on the better-sidebar service', async () => {
  const loaded = await loadClientModule()
  assert.equal(loaded.id, 'dsh-scope-graph')

  const reactStub = {
    createElement: () => ({}),
    useEffect: () => {},
    useState: () => [null, () => {}],
  }
  const plugin = loaded.factory(name => {
    if (name === 'react') return reactStub
    throw new Error(`unexpected module: ${name}`)
  })
  assert.deepEqual(plugin.inject, [])

  const tabs = []
  const scoped = {
    effect(fn) {
      fn()
      return () => {}
    },
    betterSidebar: {
      registerTab(descriptor) {
        tabs.push(descriptor)
        return () => {}
      },
    },
  }
  const ctx = {
    inject(services, callback) {
      assert.deepEqual(services, ['betterSidebar'])
      callback(scoped)
    },
  }
  plugin.apply(ctx)

  assert.equal(tabs.length, 1)
  assert.equal(tabs[0].id, 'scope-graph:board')
  assert.equal(tabs[0].title, 'Scope')
  assert.equal(tabs[0].single, true)
  assert.equal(typeof tabs[0].component, 'function')
})

test('stays inactive when better-sidebar is unavailable', async () => {
  const loaded = await loadClientModule()
  const reactStub = { createElement: () => ({}), useEffect: () => {}, useState: () => [null, () => {}] }
  const plugin = loaded.factory(name => (name === 'react' ? reactStub : (() => { throw new Error(name) })()))
  plugin.apply({ inject(_services, callback) { callback({}) } })
})

test('declares the web client manifest', async () => {
  const manifest = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))
  assert.equal(manifest.dsh.client.platform, 'web')
  assert.ok(manifest.exports['./client'])
})
