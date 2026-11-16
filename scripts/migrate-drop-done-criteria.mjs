#!/usr/bin/env node
// 一次性迁移：删掉 scope.yaml 与 card.yaml 里的 done-criteria 字段。
// 字段已从数据模型移除，遗留文件在读取时会因未知字段报错；本脚本就地清除它。
// 默认只报告会改动哪些文件，加 --apply 才写盘；改写用临时文件加 rename，保留注释与字段顺序。
import { readdir, readFile, rename, writeFile } from 'node:fs/promises'
import { join, resolve, relative } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { parse, parseDocument } from 'yaml'
import { doctor } from '../lib/store.js'

const KEY = 'done-criteria'
const USAGE = `用法：node scripts/migrate-drop-done-criteria.mjs --root <数据目录> [--apply]

默认是 dry run，只列出会改动的文件；加 --apply 才真正写盘。`

/** 解析命令行参数，未知参数直接报错。 */
function parseArgs(argv) {
  const options = { root: '', apply: false }
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    if (arg === '--apply') options.apply = true
    else if (arg === '--root') {
      options.root = argv[index + 1] ?? ''
      index += 1
    } else if (arg.startsWith('--root=')) options.root = arg.slice('--root='.length)
    else if (arg === '--help' || arg === '-h') throw new Error(USAGE)
    else throw new Error(`未知参数：${arg}\n\n${USAGE}`)
  }
  return options
}

/** 列目录；目录不存在时返回空数组。 */
async function listDir(dir) {
  try {
    return await readdir(dir, { withFileTypes: true })
  } catch (error) {
    if (error?.code === 'ENOENT') return []
    throw error
  }
}

/** 收集 root 下所有 scope.yaml 与 cards/*.yaml。 */
async function listYamlFiles(root) {
  const files = []
  for (const base of ['scopes', 'archived']) {
    for (const entry of await listDir(join(root, base))) {
      if (!entry.isDirectory()) continue
      const dir = join(root, base, entry.name)
      files.push(join(dir, 'scope.yaml'))
      for (const card of await listDir(join(dir, 'cards'))) {
        if (card.isFile() && card.name.endsWith('.yaml')) files.push(join(dir, 'cards', card.name))
      }
    }
  }
  return files
}

/** 用 YAML Document 删键，保留注释与格式；缺键或内容对不上时返回 undefined。 */
function stripKey(text, file) {
  const doc = parseDocument(text)
  if (doc.errors.length > 0) throw new Error(`${file} 无法解析：${doc.errors[0].message}`)
  if (!doc.has(KEY)) return undefined
  const { [KEY]: removed, ...expected } = doc.toJSON()
  doc.delete(KEY)
  const nextText = doc.toString()
  if (!isDeepStrictEqual(parse(nextText), expected)) {
    throw new Error(`${file} 改写后与预期不一致，已跳过（请手动处理）`)
  }
  return nextText
}

async function main() {
  const { root, apply } = parseArgs(process.argv.slice(2))
  if (root === '') throw new Error(USAGE)
  const resolved = resolve(root)
  const files = await listYamlFiles(resolved)
  if (files.length === 0) throw new Error(`在 ${resolved} 下没有找到 scope.yaml 或 cards/*.yaml`)

  let changed = 0
  let untouched = 0
  const failures = []
  for (const file of files) {
    let text
    try {
      text = await readFile(file, 'utf8')
    } catch (error) {
      if (error?.code === 'ENOENT') {
        untouched += 1
        continue
      }
      throw error
    }
    let nextText
    try {
      nextText = stripKey(text, file)
    } catch (error) {
      failures.push(error.message)
      continue
    }
    if (nextText === undefined) {
      untouched += 1
      continue
    }
    changed += 1
    console.log(`${apply ? '改写' : '待改写'} ${relative(resolved, file)}`)
    if (!apply) continue
    const temp = `${file}.tmp-${process.pid}`
    await writeFile(temp, nextText, 'utf8')
    await rename(temp, file)
  }

  console.log(`\n共 ${files.length} 个文件：${apply ? '已清除' : '待清除'} ${changed} 个，无需改动 ${untouched} 个。`)
  if (!apply && changed > 0) console.log('这是 dry run，加上 --apply 才写盘。')
  for (const message of failures) console.error(`失败：${message}`)

  const report = await doctor(resolved)
  console.log(`scope_doctor：${report.errors.length} 个错误 / ${report.warnings.length} 个警告`)
  for (const item of report.errors) console.error(`  错误 ${relative(resolved, item.file)}：${item.message}`)
  if (failures.length > 0 || report.errors.length > 0) process.exitCode = 1
}

main().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
