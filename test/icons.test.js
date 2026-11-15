import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

async function readSource() {
  return readFile(new URL('../client/index.jsx', import.meta.url), 'utf8')
}

test('every ICONS.<name> usage has an icon definition', async () => {
  const source = await readSource()
  const used = new Set([...source.matchAll(/ICONS\.([A-Za-z]+)\s*\(/g)].map(match => match[1]))
  const defined = new Set([...source.matchAll(/^\s{2}([A-Za-z]+): size => svgIcon\(/gm)].map(match => match[1]))
  const missing = [...used].filter(name => !defined.has(name))
  assert.deepEqual(missing, [], `missing icon definitions: ${missing.join(', ')}`)
})

test('every ICON_PATHS.<name> reference has a path definition', async () => {
  const source = await readSource()
  const used = new Set([...source.matchAll(/ICON_PATHS\.([A-Za-z]+)/g)].map(match => match[1]))
  const pathBlock = source.slice(source.indexOf('const ICON_PATHS = {'), source.indexOf('\nfunction svgIcon'))
  const defined = new Set([...pathBlock.matchAll(/^\s{2}'?([A-Za-z-]+)'?:/gm)].map(match => match[1]))
  const missing = [...used].filter(name => !defined.has(name))
  assert.deepEqual(missing, [], `missing icon paths: ${missing.join(', ')}`)
})
