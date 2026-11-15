import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { build } from 'esbuild'
import { clientOptions } from '../scripts/build.mjs'

async function loadClientModule() {
  const directory = await mkdtemp(join(tmpdir(), 'scope-graph-client-'))
  try {
    const outfile = join(directory, 'client.js')
    await build(clientOptions({ outfile, minify: false }))
    const text = await readFile(outfile, 'utf8')
    let loaded
    const windowStub = { __ModuleLoader__: { load(module) { loaded = module } } }
    new Function('window', text)(windowStub)
    return loaded
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
}

async function applyPlugin() {
  const loaded = await loadClientModule()
  const reactStub = {
    createElement: () => ({}),
    createContext: () => ({ Provider: 'Provider', Consumer: 'Consumer' }),
    useContext: () => ({}),
    useEffect: () => {},
    useLayoutEffect: () => {},
    useImperativeHandle: () => {},
    useMemo: callback => callback(),
    useCallback: callback => callback,
    useReducer: reducer => [undefined, () => {}],
    useRef: () => ({ current: null }),
    useState: () => [null, () => {}],
    forwardRef: render => render,
    memo: component => component,
  }
  const jsxRuntimeStub = {
    Fragment: 'fragment',
    jsx: () => ({}),
    jsxs: () => ({}),
  }
  const reactDomStub = { createPortal: () => null, flushSync: callback => callback(), version: '18.0.0' }
  const reactDomClientStub = { createRoot: () => ({ render: () => {}, unmount: () => {} }) }
  const plugin = loaded.factory(name => {
    if (name === 'react') return reactStub
    if (name === 'react/jsx-runtime') return jsxRuntimeStub
    if (name === 'react-dom') return reactDomStub
    if (name === 'react-dom/client') return reactDomClientStub
    throw new Error(`unexpected module: ${name}`)
  })
  const registrations = []
  const ctx = {
    effect(run) {
      return run()
    },
    slots: {
      inject(name, register) {
        assert.ok(typeof name === 'string')
        return register()
      },
      register(options, component) {
        registrations.push({ options, component })
        return () => {}
      },
    },
    get() {
      return undefined
    },
  }
  plugin.apply(ctx)
  return { plugin, registrations }
}

test('注册原生侧栏条目与主区面板', async () => {
  const { plugin, registrations } = await applyPlugin()
  assert.equal(plugin.inject.length, 1)
  assert.equal(plugin.inject[0], 'slots')
  assert.equal(registrations.length, 2)

  const entry = registrations.find(item => item.options.name === 'sidebar.panellist')
  assert.ok(entry)
  assert.equal(entry.options.id, 'scope-graph')
  assert.equal(entry.options.order, 5)
  assert.equal(entry.options.label(), 'dsh-scope-graph')
  assert.equal(typeof entry.component, 'function')
  assert.deepEqual(entry.component({ size: 16 }), {})

  const panel = registrations.find(item => item.options.name === 'main')
  assert.ok(panel)
  assert.equal(panel.options.key, 'scope-graph')
  assert.equal(typeof panel.options.inject, 'function')
  assert.equal(typeof panel.component, 'function')
})

test('未安装 better-sidebar 时照常注册', async () => {
  const { registrations } = await applyPlugin()
  assert.deepEqual(registrations.map(item => item.options.name), ['sidebar.panellist', 'main'])
})

test('declares the web client manifest', async () => {
  const manifest = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))
  assert.equal(manifest.dsh.client.platform, 'web')
  assert.equal(manifest.exports['./client'], './dist/client.js')
})
