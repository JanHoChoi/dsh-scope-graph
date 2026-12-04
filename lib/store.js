import { readFile, writeFile, rename, mkdir, readdir, access, rm, stat } from 'node:fs/promises'
import { join, resolve, dirname, basename } from 'node:path'
import { createHash, randomBytes } from 'node:crypto'
import { parse, stringify } from 'yaml'

const ID_RE = /^[a-z0-9][a-z0-9-]*$/
const NOTE_FILE_RE = /^[a-z0-9][a-z0-9-]*\.md$/
const ID_BYTES = 3 // 3 字节即 6 位十六进制，在千卡规模内碰撞概率可以忽略
const ID_RETRIES = 8
const STAMPS = new WeakMap()
const SCOPE_STATES = new Set(['active', 'paused', 'done', 'abandoned'])
const CARD_STATES = new Set(['todo', 'doing', 'review', 'done', 'dropped'])
const SCOPE_FIELDS = new Set(['version', 'id', 'title', 'state', 'created', 'non-goals', 'notes'])
const CARD_FIELDS = new Set(['version', 'id', 'scope', 'title', 'state', 'created', 'description', 'depends-on', 'notes'])

export class ScopeGraphError extends Error {
  constructor(code, message) {
    super(message)
    this.name = 'ScopeGraphError'
    this.code = code
  }
}

function fail(code, message) {
  throw new ScopeGraphError(code, message)
}

/** Resolve the configured data root; an empty value means the plugin is not configured yet. */
export function rootOf(config) {
  const raw = typeof config?.root === 'string' ? config.root.trim() : ''
  return raw === '' ? undefined : resolve(raw)
}

/** Verify that a root path exists and is a directory. */
export async function assertRoot(root) {
  let info
  try {
    info = await stat(root)
  } catch (error) {
    if (error?.code === 'ENOENT') fail('root-not-found', `root 目录不存在：${root}`)
    if (error?.code === 'ENOTDIR') fail('root-not-directory', `root 必须是目录：${root}`)
    throw error
  }
  if (!info.isDirectory()) fail('root-not-directory', `root 必须是目录：${root}`)
}

export function assertId(id, label) {
  if (typeof id !== 'string' || !ID_RE.test(id)) {
    fail('invalid-id', `${label} 必须匹配 [a-z0-9][a-z0-9-]*，实际为 ${JSON.stringify(id)}`)
  }
}

/** 生成一个符合 id 规则的随机 id：前缀加固定长度的十六进制后缀。 */
function randomId(prefix) {
  return `${prefix}-${randomBytes(ID_BYTES).toString('hex')}`
}

/** 抽取一个未被占用的 id；连续冲突超过上限时报错，不复用已有身份。 */
async function allocateId(prefix, isTaken) {
  for (let attempt = 0; attempt < ID_RETRIES; attempt += 1) {
    const candidate = randomId(prefix)
    if (!(await isTaken(candidate))) return candidate
  }
  fail('conflict', `无法为 ${prefix} 生成唯一 id，请重试`)
}

/** 创建入口拒绝手填 id：身份只能由 allocateId 给出。 */
function rejectSuppliedId(input) {
  if (input?.id !== undefined) fail('invalid-input', 'id 由 Host 生成，不能指定')
}

async function exists(path) {
  try {
    await access(path)
    return true
  } catch {
    return false
  }
}

async function listDir(dir) {
  try {
    return await readdir(dir, { withFileTypes: true })
  } catch (error) {
    if (error?.code === 'ENOENT') return []
    throw error
  }
}

function hashText(text) {
  return createHash('sha256').update(text).digest('hex')
}

function withStamp(target, source) {
  const stamp = source !== null && typeof source === 'object' ? STAMPS.get(source) : undefined
  if (stamp !== undefined) STAMPS.set(target, stamp)
  return target
}

async function readYaml(file) {
  let text
  try {
    text = await readFile(file, 'utf8')
  } catch (error) {
    if (error?.code === 'ENOENT') fail('not-found', `文件不存在：${file}`)
    throw error
  }
  let value
  try {
    value = parse(text)
  } catch (error) {
    fail('invalid-yaml', `YAML 解析失败：${file}：${error.message}`)
  }
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    fail('invalid-yaml', `YAML 根节点必须是映射：${file}`)
  }
  STAMPS.set(value, hashText(text))
  return value
}

async function writeYaml(file, value) {
  const expected = value !== null && typeof value === 'object' ? STAMPS.get(value) : undefined
  if (typeof expected === 'string') {
    let current
    try {
      current = await readFile(file, 'utf8')
    } catch (error) {
      if (error?.code === 'ENOENT') fail('conflict', `文件已被删除，拒绝写入：${file}`)
      throw error
    }
    if (hashText(current) !== expected) fail('conflict', `文件已被外部修改，拒绝覆盖：${file}`)
  }
  await mkdir(dirname(file), { recursive: true })
  const text = stringify(value, { lineWidth: 0 })
  const tmp = join(dirname(file), `.${basename(file)}.${process.pid}.${Date.now()}.tmp`)
  await writeFile(tmp, text, 'utf8')
  await rename(tmp, file)
  STAMPS.set(value, hashText(text))
}

function assertString(value, field, file) {
  if (typeof value !== 'string' || value.trim() === '') {
    fail('invalid-field', `${file} 的 ${field} 必须是非空字符串`)
  }
}

function assertStringArray(value, field, file, required = true) {
  if (value === undefined) {
    if (required) fail('invalid-field', `${file} 缺少 ${field}`)
    return
  }
  if (!Array.isArray(value) || value.some(item => typeof item !== 'string')) {
    fail('invalid-field', `${file} 的 ${field} 必须是字符串数组`)
  }
}

function assertCreated(value, file) {
  if (typeof value !== 'string' || Number.isNaN(Date.parse(value))) {
    fail('invalid-field', `${file} 的 created 必须是 ISO 8601 字符串`)
  }
}

function validateNotes(notes, file) {
  if (notes === undefined) return
  if (!Array.isArray(notes)) fail('invalid-field', `${file} 的 notes 必须是数组`)
  for (const entry of notes) {
    if (typeof entry === 'string') {
      if (entry.trim() === '') fail('invalid-field', `${file} 的 notes 不能包含空字符串`)
      continue
    }
    if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) {
      fail('invalid-field', `${file} 的 notes 条目必须是字符串或映射`)
    }
    if (entry.file === undefined) {
      fail('invalid-field', `${file} 的 notes 映射条目必须包含 file`)
    }
    if (typeof entry.file !== 'string' || !NOTE_FILE_RE.test(entry.file)) {
      fail('invalid-field', `${file} 的 notes.file 必须匹配 [a-z0-9][a-z0-9-]*.md`)
    }
    if (entry.summary !== undefined && typeof entry.summary !== 'string') {
      fail('invalid-field', `${file} 的 notes.summary 必须是字符串`)
    }
  }
}

async function assertNoteFiles(notesDir, notes, file) {
  for (const entry of notes ?? []) {
    if (entry !== null && typeof entry === 'object' && typeof entry.file === 'string') {
      if (!(await exists(join(notesDir, entry.file)))) {
        fail('invalid-field', `${file} 引用的 note 文件不存在：${entry.file}`)
      }
    }
  }
}

export function validateScope(scope, file, options = {}) {
  if (scope.version !== 1) fail('invalid-field', `${file} 的 version 必须为 1`)
  assertString(scope.id, 'id', file)
  assertId(scope.id, 'scope id')
  assertString(scope.title, 'title', file)
  if (!SCOPE_STATES.has(scope.state)) fail('invalid-field', `${file} 的 state 非法：${scope.state}`)
  assertCreated(scope.created, file)
  assertStringArray(scope['non-goals'], 'non-goals', file)
  validateNotes(scope.notes, file)
  for (const key of Object.keys(scope)) {
    if (!SCOPE_FIELDS.has(key) && options.allowUnknown !== true) fail('invalid-field', `${file} 含未知字段 ${key}`)
  }
}

export function validateCard(card, file, options = {}) {
  if (card.version !== 1) fail('invalid-field', `${file} 的 version 必须为 1`)
  assertString(card.id, 'id', file)
  assertId(card.id, 'card id')
  assertString(card.scope, 'scope', file)
  assertId(card.scope, 'scope id')
  assertString(card.title, 'title', file)
  if (!CARD_STATES.has(card.state)) fail('invalid-field', `${file} 的 state 非法：${card.state}`)
  assertCreated(card.created, file)
  assertString(card.description, 'description', file)
  assertStringArray(card['depends-on'], 'depends-on', file)
  for (const dep of card['depends-on'] ?? []) assertId(dep, 'depends-on 条目')
  validateNotes(card.notes, file)
  for (const key of Object.keys(card)) {
    if (!CARD_FIELDS.has(key) && options.allowUnknown !== true) fail('invalid-field', `${file} 含未知字段 ${key}`)
  }
}

function scopeDir(root, id, archived) {
  return join(root, archived ? 'archived' : 'scopes', id)
}

export async function readScope(root, id) {
  assertId(id, 'scope id')
  for (const archived of [false, true]) {
    const dir = scopeDir(root, id, archived)
    const file = join(dir, 'scope.yaml')
    if (!(await exists(file))) continue
    const scope = await readYaml(file)
    validateScope(scope, file)
    if (scope.id !== id) fail('invalid-field', `${file} 的 id 与目录名不一致`)
    if (archived && scope.state !== 'done' && scope.state !== 'abandoned') {
      fail('invalid-field', `${file} 位于 archived/ 下，state 必须为 done 或 abandoned`)
    }
    return { scope, dir, file, archived }
  }
  fail('not-found', `scope 不存在：${id}`)
}

export async function readCard(root, scopeId, cardId) {
  assertId(cardId, 'card id')
  const { dir: scopeDirectory } = await readScope(root, scopeId)
  const file = join(scopeDirectory, 'cards', `${cardId}.yaml`)
  if (!(await exists(file))) fail('not-found', `card 不存在：${scopeId}/${cardId}`)
  const card = await readYaml(file)
  validateCard(card, file)
  if (card.id !== cardId) fail('invalid-field', `${file} 的 id 与文件名不一致`)
  if (card.scope !== scopeId) fail('invalid-field', `${file} 的 scope 与所在 scope 不一致`)
  return { card, file, scopeDir: scopeDirectory }
}

export async function listScopes(root) {
  const out = []
  for (const archived of [false, true]) {
    for (const entry of await listDir(join(root, archived ? 'archived' : 'scopes'))) {
      if (!entry.isDirectory()) continue
      try {
        const { scope } = await readScope(root, entry.name)
        out.push({
          id: scope.id,
          title: scope.title,
          state: scope.state,
          created: scope.created,
          archived,
        })
      } catch (error) {
        out.push({ id: entry.name, archived, error: error.message, code: error.code })
      }
    }
  }
  return out
}

function dependencySatisfied(card) {
  return card.state === 'done'
}

function plainCard(card) {
  const next = {}
  for (const key of CARD_FIELDS) {
    if (card[key] !== undefined) next[key] = card[key]
  }
  return next
}

function decorateCard(card, byId) {
  const deps = card['depends-on'] ?? []
  const blocked = deps.some(dep => {
    const upstream = byId.get(dep)
    return upstream === undefined || !dependencySatisfied(upstream)
  })
  return withStamp({
    ...card,
    blocked,
    ready: card.state === 'todo' && !blocked,
  }, card)
}

export async function listCards(root, scopeId) {
  const { dir: scopeDirectory } = await readScope(root, scopeId)
  const cards = []
  for (const entry of await listDir(join(scopeDirectory, 'cards'))) {
    if (!entry.isFile() || !entry.name.endsWith('.yaml')) continue
    const file = join(scopeDirectory, 'cards', entry.name)
    const id = entry.name.slice(0, -'.yaml'.length)
    try {
      const card = await readYaml(file)
      validateCard(card, file)
      if (card.id !== id) fail('invalid-field', `${file} 的 id 与文件名不一致`)
      if (card.scope !== scopeId) fail('invalid-field', `${file} 的 scope 与所在 scope 不一致`)
      cards.push(card)
    } catch (error) {
      cards.push({ id, error: error.message, code: error.code })
    }
  }
  const byId = new Map(cards.filter(card => card.error === undefined).map(card => [card.id, card]))
  return cards.map(card => (card.error === undefined ? decorateCard(card, byId) : card))
}

export async function readState(root) {
  const scopes = await listScopes(root)
  const out = []
  for (const scope of scopes) {
    if (scope.error !== undefined) {
      out.push(scope)
      continue
    }
    const { scope: full, dir, archived } = await readScope(root, scope.id)
    out.push({ ...full, archived, notesDir: join(dir, 'notes'), cards: await listCards(root, scope.id) })
  }
  return { root, scopes: out }
}

export async function createScope(root, input) {
  rejectSuppliedId(input)
  assertString(input.title, 'title', 'scope_create')
  const id = await allocateId('s', async candidate =>
    (await exists(scopeDir(root, candidate, false))) || (await exists(scopeDir(root, candidate, true))))
  const scope = {
    version: 1,
    id,
    title: input.title,
    state: input.state ?? 'active',
    created: new Date().toISOString(),
    'non-goals': input['non-goals'] ?? [],
    notes: input.notes ?? [],
  }
  const dir = scopeDir(root, id, false)
  const file = join(dir, 'scope.yaml')
  validateScope(scope, file)
  if ((scope.notes ?? []).some(entry => entry !== null && typeof entry === 'object' && typeof entry.file === 'string')) {
    fail('invalid-field', '新建 scope 不能引用尚不存在的 note 文件')
  }
  await writeYaml(file, scope)
  await mkdir(join(dir, 'cards'), { recursive: true })
  await mkdir(join(dir, 'notes'), { recursive: true })
  return scope
}

export async function updateScope(root, id, patch) {
  const { scope, file, dir, archived } = await readScope(root, id)
  const next = withStamp({ ...scope }, scope)
  for (const key of ['title', 'state', 'non-goals', 'notes']) {
    if (patch[key] !== undefined) next[key] = patch[key]
  }
  if (archived && next.state !== 'done' && next.state !== 'abandoned') {
    fail('invalid-state', '已归档 scope 的 state 必须保持 done 或 abandoned')
  }
  validateScope(next, file)
  await assertNoteFiles(join(dir, 'notes'), next.notes, file)
  await writeYaml(file, next)
  return next
}

function assertDependencies(cards, scopeId, file) {
  const ids = new Set(cards.filter(card => card.error === undefined).map(card => card.id))
  for (const card of cards) {
    if (card.error !== undefined) continue
    for (const dep of card['depends-on'] ?? []) {
      if (dep === card.id) fail('invalid-dependency', `${file} 的 ${card.id} 依赖自身`)
      if (!ids.has(dep)) fail('invalid-dependency', `${file} 的 ${card.id} 依赖不存在的卡片 ${dep}`)
    }
  }
}

function findCycle(cards) {
  const byId = new Map(cards.filter(card => card.error === undefined).map(card => [card.id, card]))
  const state = new Map()
  const stack = []
  const visit = (id) => {
    if (state.get(id) === 'done') return undefined
    if (state.get(id) === 'visiting') {
      return [...stack.slice(stack.indexOf(id)), id]
    }
    state.set(id, 'visiting')
    stack.push(id)
    for (const dep of byId.get(id)?.['depends-on'] ?? []) {
      const cycle = visit(dep)
      if (cycle !== undefined) return cycle
    }
    stack.pop()
    state.set(id, 'done')
    return undefined
  }
  for (const id of byId.keys()) {
    const cycle = visit(id)
    if (cycle !== undefined) return cycle
  }
  return undefined
}

export async function createCard(root, scopeId, input) {
  const { dir: scopeDirectory } = await readScope(root, scopeId)
  rejectSuppliedId(input)
  assertString(input.title, 'title', 'card_create')
  const fileOf = id => join(scopeDirectory, 'cards', `${id}.yaml`)
  const id = await allocateId('c', candidate => exists(fileOf(candidate)))
  const card = {
    version: 1,
    id,
    scope: scopeId,
    title: input.title,
    state: input.state ?? 'todo',
    created: new Date().toISOString(),
    description: typeof input.description === 'string' && input.description.trim() !== '' ? input.description : input.title,
    'depends-on': input['depends-on'] ?? [],
    notes: input.notes ?? [],
  }
  const file = fileOf(id)
  validateCard(card, file)
  const cards = await listCards(root, scopeId)
  cards.push(card)
  assertDependencies(cards, scopeId, file)
  const cycle = findCycle(cards)
  if (cycle !== undefined) fail('invalid-dependency', `依赖成环：${cycle.join(' → ')}`)
  await assertNoteFiles(join(scopeDirectory, 'notes'), card.notes, file)
  await writeYaml(file, card)
  return card
}

export async function updateCard(root, scopeId, cardId, patch) {
  const { card, file, scopeDir: scopeDirectory } = await readCard(root, scopeId, cardId)
  const next = withStamp({ ...card }, card)
  for (const key of ['title', 'description', 'state', 'depends-on', 'notes']) {
    if (patch[key] !== undefined) next[key] = patch[key]
  }
  validateCard(next, file)
  const cards = (await listCards(root, scopeId)).map(item => (item.id === cardId ? next : item))
  assertDependencies(cards, scopeId, file)
  const cycle = findCycle(cards)
  if (cycle !== undefined) fail('invalid-dependency', `依赖成环：${cycle.join(' → ')}`)
  await assertNoteFiles(join(scopeDirectory, 'notes'), next.notes, file)
  await writeYaml(file, next)
  return next
}

export async function splitCard(root, scopeId, cardId, parts) {
  if (!Array.isArray(parts) || parts.length === 0) fail('invalid-input', 'card_split 需要至少一个 part')
  const { card: original, file: originalFile, scopeDir: scopeDirectory } = await readCard(root, scopeId, cardId)
  const existing = await listCards(root, scopeId)
  const fileOf = id => join(scopeDirectory, 'cards', `${id}.yaml`)
  const claimed = new Set(existing.filter(item => item.error === undefined).map(item => item.id))
  const partIds = []
  const baseDeps = original['depends-on'] ?? []
  const created = []
  for (const part of parts) {
    rejectSuppliedId(part)
    assertString(part?.title, 'part.title', 'card_split')
    const id = await allocateId('c', async candidate => (claimed.has(candidate) ? true : await exists(fileOf(candidate))))
    claimed.add(id)
    const card = {
      version: 1,
      id,
      scope: scopeId,
      title: part.title,
      state: part.state ?? 'todo',
      created: new Date().toISOString(),
      description: typeof part.description === 'string' && part.description.trim() !== '' ? part.description : part.title,
      'depends-on': part['depends-on'] ?? baseDeps,
      notes: part.notes ?? [],
    }
    validateCard(card, fileOf(id))
    await assertNoteFiles(join(scopeDirectory, 'notes'), card.notes, fileOf(id))
    partIds.push(id)
    created.push(card)
  }
  const redirects = []
  const rewrites = []
  for (const item of existing) {
    if (item.error !== undefined || item.id === cardId) continue
    const deps = item['depends-on'] ?? []
    if (!deps.includes(cardId)) continue
    const next = withStamp({ ...plainCard(item), 'depends-on': [...new Set([...deps.filter(dep => dep !== cardId), ...partIds])] }, item)
    rewrites.push({ file: fileOf(item.id), card: next })
    redirects.push({ id: item.id, from: deps, to: next['depends-on'] })
  }
  const dropped = withStamp({ ...original, state: 'dropped' }, original)
  const nextGraph = new Map(existing.filter(item => item.error === undefined).map(item => [item.id, item]))
  for (const rewrite of rewrites) nextGraph.set(rewrite.card.id, rewrite.card)
  nextGraph.set(cardId, dropped)
  const graph = [...nextGraph.values(), ...created]
  assertDependencies(graph, scopeId, originalFile)
  const cycle = findCycle(graph)
  if (cycle !== undefined) fail('invalid-dependency', `拆卡会成环：${cycle.join(' → ')}`)

  for (const rewrite of rewrites) await writeYaml(rewrite.file, rewrite.card)
  for (const card of created) await writeYaml(fileOf(card.id), card)
  await writeYaml(originalFile, dropped)
  return { original: dropped, parts: created, redirects }
}

export async function archiveScope(root, id) {
  const { scope, dir, archived } = await readScope(root, id)
  if (archived) fail('invalid-state', 'scope 已归档')
  if (scope.state !== 'done' && scope.state !== 'abandoned') {
    fail('invalid-state', `scope 归档前状态必须为 done 或 abandoned，当前为 ${scope.state}`)
  }
  const cards = await listCards(root, id)
  const invalid = cards.filter(card => card.error !== undefined)
  if (invalid.length > 0) {
    fail('invalid-state', `scope 仍有无法解析的卡片：${invalid.map(card => card.id).join(', ')}`)
  }
  const target = join(root, 'archived', id)
  if (await exists(target)) fail('conflict', `归档目录已存在：${target}`)
  await mkdir(join(root, 'archived'), { recursive: true })
  await rename(dir, target)
  return { ...scope }
}

export async function deleteScope(root, id) {
  assertId(id, 'scope id')
  if (await exists(scopeDir(root, id, false))) fail('invalid-state', '只能删除已归档的 scope')
  const dir = scopeDir(root, id, true)
  if (!(await exists(dir))) fail('not-found', `归档 scope 不存在：${id}`)
  await rm(dir, { recursive: true, force: false })
  return { id }
}

export async function readNote(root, scopeId, input) {
  const file = input?.file
  if (typeof file !== 'string' || !NOTE_FILE_RE.test(file)) {
    fail('invalid-input', 'file 必须匹配 [a-z0-9][a-z0-9-]*.md')
  }
  const { dir, scope } = await readScope(root, scopeId)
  const owners = [
    { kind: 'scope', id: scopeId, notes: scope.notes ?? [] },
    ...(await listCards(root, scopeId))
      .filter(card => card.error === undefined)
      .map(card => ({ kind: 'card', id: card.id, notes: card.notes ?? [] })),
  ]
  const owner = owners.find(entry => entry.notes.some(note => typeof note === 'object' && note?.file === file))
  if (owner === undefined) fail('not-found', `note 未被引用：${scopeId}/${file}`)
  const path = join(dir, 'notes', file)
  let content
  try {
    content = await readFile(path, 'utf8')
  } catch (error) {
    if (error?.code === 'ENOENT') fail('not-found', `note 文件不存在：${scopeId}/${file}`)
    throw error
  }
  return { scope: scopeId, file, owner: { kind: owner.kind, id: owner.id }, path, content }
}

export async function writeNote(root, scopeId, input) {
  const { dir: scopeDirectory, scope } = await readScope(root, scopeId)
  const file = input?.file
  if (typeof file !== 'string' || !NOTE_FILE_RE.test(file)) {
    fail('invalid-input', 'file 必须匹配 [a-z0-9][a-z0-9-]*.md')
  }
  if (typeof input.content !== 'string') fail('invalid-input', 'content 必须是字符串')
  const ownerKind = input.owner === 'scope' ? 'scope' : input.owner === 'card' ? 'card' : undefined
  if (ownerKind === undefined) fail('invalid-input', 'owner 必须是 scope 或 card')
  let owner
  let ownerFile
  if (ownerKind === 'scope') {
    owner = scope
    ownerFile = join(scopeDirectory, 'scope.yaml')
  } else {
    assertId(input.card, 'card id')
    const loaded = await readCard(root, scopeId, input.card)
    owner = loaded.card
    ownerFile = loaded.file
  }
  const entries = owner.notes ?? []
  const otherOwners = [
    { kind: 'scope', id: scopeId, notes: scope.notes ?? [] },
    ...(await listCards(root, scopeId))
      .filter(card => card.error === undefined)
      .map(card => ({ kind: 'card', id: card.id, notes: card.notes ?? [] })),
  ]
  for (const other of otherOwners) {
    const isSelf = ownerKind === 'scope' ? other.kind === 'scope' : other.kind === 'card' && other.id === input.card
    if (isSelf) continue
    for (const entry of other.notes) {
      if (typeof entry === 'object' && entry?.file === file) {
        fail('conflict', `note 文件已被引用：${file}`)
      }
    }
  }
  const summary = typeof input.summary === 'string' && input.summary.trim() !== '' ? input.summary : undefined
  const index = entries.findIndex(entry => typeof entry === 'object' && entry?.file === file)
  if (index === -1) {
    entries.push(summary === undefined ? { file } : { summary, file })
  } else if (summary !== undefined) {
    entries[index] = { ...entries[index], summary }
  }
  const next = withStamp({ ...owner, notes: entries }, owner)
  if (ownerKind === 'scope') validateScope(next, ownerFile)
  else validateCard(next, ownerFile)
  await mkdir(join(scopeDirectory, 'notes'), { recursive: true })
  await writeFile(join(scopeDirectory, 'notes', file), input.content, 'utf8')
  await writeYaml(ownerFile, next)
  return { file, owner: ownerKind === 'scope' ? scopeId : input.card }
}

async function readScopeForDoctor(root, id, archived) {
  const dir = scopeDir(root, id, archived)
  const file = join(dir, 'scope.yaml')
  try {
    const scope = await readYaml(file)
    return { scope, file, dir }
  } catch (error) {
    return { error: error.message, file, dir }
  }
}

export async function doctor(root, options = {}) {
  const errors = []
  const warnings = []
  const report = (list, message, file) => list.push({ file, message })
  for (const archived of [false, true]) {
    for (const entry of await listDir(join(root, archived ? 'archived' : 'scopes'))) {
      if (!entry.isDirectory()) continue
      const loaded = await readScopeForDoctor(root, entry.name, archived)
      if (loaded.error !== undefined) {
        report(errors, loaded.error, loaded.file)
        continue
      }
      const { scope, file, dir } = loaded
      for (const key of Object.keys(scope)) {
        if (!SCOPE_FIELDS.has(key)) report(warnings, `未知字段 ${key}`, file)
      }
      try {
        validateScope(scope, file, { allowUnknown: true })
      } catch (error) {
        report(errors, error.message, file)
        continue
      }
      if (scope.id !== entry.name) report(errors, 'scope id 与目录名不一致', file)
      if (archived && scope.state !== 'done' && scope.state !== 'abandoned') {
        report(errors, `archived/ 下的 scope 状态必须为 done 或 abandoned，当前为 ${scope.state}`, file)
      }
      const noteRefs = new Map()
      const addNoteRef = (owner, notes, ownerFile) => {
        for (const item of notes ?? []) {
          if (typeof item !== 'object' || item?.file === undefined) continue
          if (noteRefs.has(item.file)) report(errors, `note 文件被多处引用：${item.file}`, ownerFile)
          else noteRefs.set(item.file, { owner, ownerFile })
        }
      }
      addNoteRef(`scope:${scope.id}`, scope.notes, file)
      const cards = []
      for (const cardEntry of await listDir(join(dir, 'cards'))) {
        if (!cardEntry.isFile() || !cardEntry.name.endsWith('.yaml')) continue
        const cardFile = join(dir, 'cards', cardEntry.name)
        const cardId = cardEntry.name.slice(0, -'.yaml'.length)
        try {
          const card = await readYaml(cardFile)
          for (const key of Object.keys(card)) {
            if (!CARD_FIELDS.has(key)) report(warnings, `未知字段 ${key}`, cardFile)
          }
          validateCard(card, cardFile, { allowUnknown: true })
          if (card.id !== cardId) report(errors, 'card id 与文件名不一致', cardFile)
          if (card.scope !== scope.id) report(errors, 'card.scope 与所在 scope 不一致', cardFile)
          cards.push({ card, file: cardFile })
          addNoteRef(`card:${card.id}`, card.notes, cardFile)
        } catch (error) {
          report(errors, error.message, cardFile)
        }
      }
      const byId = new Map(cards.map(item => [item.card.id, item]))
      for (const item of cards) {
        for (const dep of item.card['depends-on'] ?? []) {
          if (dep === item.card.id) report(errors, `${item.card.id} 依赖自身`, item.file)
          else if (!byId.has(dep)) report(errors, `${item.card.id} 依赖不存在的卡片 ${dep}`, item.file)
        }
      }
      const cycle = findCycle(cards.map(item => item.card))
      if (cycle !== undefined) report(errors, `依赖成环：${cycle.join(' → ')}`, file)
      const notesDir = join(dir, 'notes')
      for (const noteEntry of await listDir(notesDir)) {
        if (!noteEntry.isFile() || !noteEntry.name.endsWith('.md')) continue
        if (!noteRefs.has(noteEntry.name)) report(warnings, `notes/ 中存在未被引用的文件：${noteEntry.name}`, join(notesDir, noteEntry.name))
      }
      for (const [ref, owner] of noteRefs) {
        if (!(await exists(join(notesDir, ref)))) report(errors, `note 文件不存在：${ref}`, owner.ownerFile)
      }
    }
  }
  const scope = typeof options.scope === 'string' && options.scope !== '' ? options.scope : undefined
  if (scope === undefined) return { root, errors, warnings }
  assertId(scope, 'scope id')
  const normalize = file => file.replace(/\\/g, '/')
  const dirs = [scopeDir(root, scope, false), scopeDir(root, scope, true)].map(normalize)
  const inScope = item => typeof item.file === 'string' && dirs.some(dir => normalize(item.file).startsWith(`${dir}/`))
  return { root, scope, errors: errors.filter(inScope), warnings: warnings.filter(inScope) }
}

export { readYaml as readYamlFile, writeYaml as writeYamlFile }
