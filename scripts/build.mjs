import { build, context } from 'esbuild'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))

/** esbuild 配置：客户端打成单个 CJS bundle，react 留给宿主，CSS 以字符串内联。 */
export function clientOptions(options = {}) {
  const { outfile = join(root, 'dist', 'client.js'), minify = true } = options
  return {
    entryPoints: [join(root, 'client', 'index.jsx')],
    outfile,
    bundle: true,
    format: 'cjs',
    platform: 'browser',
    target: 'chrome120',
    jsx: 'automatic',
    external: ['react', 'react/jsx-runtime', 'react-dom', 'react-dom/client'],
    loader: { '.css': 'text' },
    minify,
    legalComments: 'none',
    logLevel: 'warning',
    banner: {
      js: `window.__ModuleLoader__.load({id:${JSON.stringify(pkg.name)},factory:(require)=>{const module={exports:{}};const exports=module.exports;`,
    },
    footer: { js: 'return module.exports}})' },
  }
}

/** CLI：无参数构建一次，带 --watch 监听 client/ 重新打包。 */
async function main() {
  if (process.argv.includes('--watch')) {
    const watcher = await context(clientOptions({ minify: false }))
    await watcher.watch()
    console.log('watching client/')
    return
  }
  const result = await build({ ...clientOptions(), metafile: true })
  const bytes = Object.values(result.metafile.outputs)[0].bytes
  console.log(`dist/client.js ${(bytes / 1024).toFixed(1)} KB`)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main()
