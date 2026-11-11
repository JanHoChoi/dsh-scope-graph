import { readFile, writeFile, rename, mkdir, readdir, rm, access } from 'node:fs/promises'
import { join, resolve, dirname, basename } from 'node:path'
import { createHash } from 'node:crypto'
import { parse, stringify } from 'yaml'

const ID_RE = /^[a-z0-9][a-z0-9-]*$/
const NOTE_FILE_RE = /^[a-z0-9][a-z0-9-]*\.md$/
const STAMP = Symbol('scope-graph:stamp')
const SCOPE_STATES = new Set(['active', 'paused', 'done', 'abandoned', 'archived'])
const CARD_STATES = new Set(['todo', 'doing', 'review', 'done', 'dropped', 'archived'])
const SCOPE_FIELDS = new Set(['version', 'id', 'title', 'goal', 'state', 'created', 'done-criteria', 'non-goals', 'notes'])
const CARD_FIELDS = new Set(['version', 'id', 'scope', 'title', 'state', 'created', 'goal', 'done-criteria', 'depends-on', 'notes'])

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

export function assertId(id, label) {
  if (typeof id !== 'string' || !ID_RE.test(id)) {
    fail('invalid-id', `${label} 必须匹配 [a-z0-9][a-z0-9-]*，实际为 ${JSON.stringify(id)}`)
  }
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
  const stamp = source?.[STAMP]
  Object.defineProperty(target, STAMP, { value: stamp, enumerable: false, writable: true, configurable: true })
  return target
}

function stripStamp(value) {
  return { ...value }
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
  Object.defineProperty(value, STAMP, { value: hashText(text), enumerable: false, writable: true, configurable: true })
  return value
}

async function writeYaml(file, value) {
  const expected = value?.[STAMP]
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
  Object.defineProperty(value, STAMP, { value: hashText(text), enumerable: false, writable: true, configurable: true })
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
  assertString(scope.goal, 'goal', file)
  if (!SCOPE_STATES.has(scope.state)) fail('invalid-field', `${file} 的 state 非法：${scope.state}`)
  assertCreated(scope.created, file)
  assertStringArray(scope['done-criteria'], 'done-criteria', file)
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
  assertString(card.goal, 'goal', file)
  assertStringArray(card['done-criteria'], 'done-criteria', file)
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
    if (scope.state === 'archived' && !archived) {
      fail('invalid-field', `${file} 的 state 为 archived，但目录不在 archived/ 下`)
    }
    return { scope, dir, file, archived }
  }
  fail('not-found', `scope 不存在：${id}`)
}

export async function readCard(root, scopeId, cardId) {
  assertId(cardId, 'card id')
  const { dir: scopeDirectory } = await readScope(root, scopeId)
  for (const archived of [false, true]) {
    const file = join(scopeDirectory, 'cards', archived ? 'archived' : '', `${cardId}.yaml`)
    if (!(await exists(file))) continue
    const card = await readYaml(file)
    validateCard(card, file)
    if (card.id !== cardId) fail('invalid-field', `${file} 的 id 与文件名不一致`)
    if (card.scope !== scopeId) fail('invalid-field', `${file} 的 scope 与所在 scope 不一致`)
    if (card.state === 'archived' && !archived) {
      fail('invalid-field', `${file} 的 state 为 archived，但文件不在 cards/archived/ 下`)
    }
    return { card, file, archived, scopeDir: scopeDirectory }
  }
  fail('not-found', `card 不存在：${scopeId}/${cardId}`)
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
          goal: scope.goal,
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
  return card.state === 'done' || card.state === 'archived'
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
  for (const archived of [false, true]) {
    for (const entry of await listDir(join(scopeDirectory, 'cards', archived ? 'archived' : ''))) {
      if (!entry.isFile() || !entry.name.endsWith('.yaml')) continue
      const file = join(scopeDirectory, 'cards', archived ? 'archived' : '', entry.name)
      const id = entry.name.slice(0, -'.yaml'.length)
      try {
        const card = await readYaml(file)
        validateCard(card, file)
        if (card.id !== id) fail('invalid-field', `${file} 的 id 与文件名不一致`)
        if (card.scope !== scopeId) fail('invalid-field', `${file} 的 scope 与所在 scope 不一致`)
        cards.push({ ...card, archived })
      } catch (error) {
        cards.push({ id, archived, error: error.message, code: error.code })
      }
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
  assertId(input.id, 'scope id')
  assertString(input.title, 'title', 'scope_create')
  if (await exists(scopeDir(root, input.id, false)) || await exists(scopeDir(root, input.id, true))) {
    fail('conflict', `scope 已存在：${input.id}`)
  }
  const scope = {
    version: 1,
    id: input.id,
    title: input.title,
    goal: typeof input.goal === 'string' && input.goal.trim() !== '' ? input.goal : input.title,
    state: input.state ?? 'active',
    created: new Date().toISOString(),
    'done-criteria': input['done-criteria'] ?? [],
    'non-goals': input['non-goals'] ?? [],
    notes: input.notes ?? [],
  }
  const dir = scopeDir(root, input.id, false)
  const file = join(dir, 'scope.yaml')
  validateScope(scope, file)
  if ((scope.notes ?? []).some(entry => entry !== null && typeof entry === 'object' && typeof entry.file === 'string')) {
    fail('invalid-field', '新建 scope 不能引用尚不存在的 note 文件')
  }
  await writeYaml(file, scope)
  await mkdir(join(dir, 'cards', 'archived'), { recursive: true })
  await mkdir(join(dir, 'notes'), { recursive: true })
  return scope
}

export async function updateScope(root, id, patch) {
  const { scope, file, dir } = await readScope(root, id)
  if (patch.state === 'archived') fail('invalid-state', '归档请使用 scope_archive')
  const next = withStamp({ ...scope }, scope)
  for (const key of ['title', 'goal', 'state', 'done-criteria', 'non-goals', 'notes']) {
    if (patch[key] !== undefined) next[key] = patch[key]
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
  assertId(input.id, 'card id')
  assertString(input.title, 'title', 'card_create')
  if (await exists(join(scopeDirectory, 'cards', `${input.id}.yaml`))
    || await exists(join(scopeDirectory, 'cards', 'archived', `${input.id}.yaml`))) {
    fail('conflict', `card 已存在：${scopeId}/${input.id}`)
  }
  const card = {
    version: 1,
    id: input.id,
    scope: scopeId,
    title: input.title,
    state: input.state ?? 'todo',
    created: new Date().toISOString(),
    goal: typeof input.goal === 'string' && input.goal.trim() !== '' ? input.goal : input.title,
    'done-criteria': input['done-criteria'] ?? [],
    'depends-on': input['depends-on'] ?? [],
    notes: input.notes ?? [],
  }
  const file = join(scopeDirectory, 'cards', `${input.id}.yaml`)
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
  if (patch.state === 'archived') fail('invalid-state', '归档请使用 card_archive')
  const next = withStamp({ ...card }, card)
  for (const key of ['title', 'goal', 'state', 'done-criteria', 'depends-on', 'notes']) {
    if (patch[key] !== undefined) next[key] = patch[key]
  }
  validateCard(next, file)
  const cards = (await listCards(root, scopeId)).map(item => (item.id === cardId ? next : item))
  assertDependencies(cards, scopeId, file)
  const cycle = findCycle(cards)
  if (cycle !== undefined) fail('invalid-dependency', `依赖成环：${cycle.join(' → ')}`)
  if (next.state === 'dropped') {
    const downstream = cards.filter(item => item.error === undefined
      && item.id !== cardId
      && item.state !== 'done'
      && item.state !== 'archived'
      && (item['depends-on'] ?? []).includes(cardId))
    if (downstream.length > 0) {
      fail('invalid-state', `卡片 ${cardId} 仍有未完成下游：${downstream.map(item => item.id).join(', ')}`)
    }
  }
  await assertNoteFiles(join(scopeDirectory, 'notes'), next.notes, file)
  await writeYaml(file, next)
  return next
}

export async function splitCard(root, scopeId, cardId, parts) {
  if (!Array.isArray(parts) || parts.length === 0) fail('invalid-input', 'card_split 需要至少一个 part')
  const { card: original, file: originalFile, scopeDir: scopeDirectory } = await readCard(root, scopeId, cardId)
  if (original.archived === true || original.state === 'archived') fail('invalid-state', '已归档的卡片不能拆分')
  const existing = await listCards(root, scopeId)
  const existingIds = new Set(existing.filter(item => item.error === undefined).map(item => item.id))
  const partIds = []
  const baseDeps = original['depends-on'] ?? []
  const created = []
  for (const part of parts) {
    assertId(part?.id, 'part id')
    if (existingIds.has(part.id)) fail('conflict', `card 已存在：${scopeId}/${part.id}`)
    assertString(part.title, 'part.title', 'card_split')
    const card = {
      version: 1,
      id: part.id,
      scope: scopeId,
      title: part.title,
      state: part.state ?? 'todo',
      created: new Date().toISOString(),
      goal: typeof part.goal === 'string' && part.goal.trim() !== '' ? part.goal : part.title,
      'done-criteria': part['done-criteria'] ?? [],
      'depends-on': part['depends-on'] ?? baseDeps,
      notes: part.notes ?? [],
    }
    validateCard(card, join(scopeDirectory, 'cards', `${part.id}.yaml`))
    await assertNoteFiles(join(scopeDirectory, 'notes'), card.notes, join(scopeDirectory, 'cards', `${part.id}.yaml`))
    partIds.push(part.id)
    created.push(card)
  }
  const redirects = []
  for (const item of existing) {
    if (item.error !== undefined || item.id === cardId) continue
    const deps = item['depends-on'] ?? []
    if (!deps.includes(cardId)) continue
    const nextDeps = [...deps.filter(dep => dep !== cardId), ...partIds]
    const next = withStamp({ ...plainCard(item), 'depends-on': [...new Set(nextDeps)] }, item)
    const file = join(scopeDirectory, 'cards', item.archived ? 'archived' : '', `${item.id}.yaml`)
    redirects.push({ id: item.id, from: deps, to: next['depends-on'] })
    await writeYaml(file, next)
  }
  for (const card of created) {
    await writeYaml(join(scopeDirectory, 'cards', `${card.id}.yaml`), card)
  }
  const dropped = withStamp({ ...original, state: 'dropped' }, original)
  await writeYaml(originalFile, dropped)
  return { original: dropped, parts: created, redirects }
}

export async function archiveCard(root, scopeId, cardId) {
  const { card, file, scopeDir: scopeDirectory } = await readCard(root, scopeId, cardId)
  if (card.state === 'archived') fail('invalid-state', '卡片已归档')
  if (card.state !== 'done' && card.state !== 'dropped') {
    fail('invalid-state', `卡片归档前状态必须为 done 或 dropped，当前为 ${card.state}`)
  }
  const archivedFile = join(scopeDirectory, 'cards', 'archived', `${cardId}.yaml`)
  const next = withStamp({ ...card, state: 'archived' }, card)
  await writeYaml(archivedFile, stripStamp(next))
  await rm(file)
  return next
}

export async function archiveScope(root, id) {
  const { scope, dir, archived } = await readScope(root, id)
  if (archived) fail('invalid-state', 'scope 已归档')
  if (scope.state !== 'done' && scope.state !== 'abandoned') {
    fail('invalid-state', `scope 归档前状态必须为 done 或 abandoned，当前为 ${scope.state}`)
  }
  const activeCards = (await listDir(join(dir, 'cards'))).filter(entry => entry.isFile() && entry.name.endsWith('.yaml'))
  if (activeCards.length > 0) {
    fail('invalid-state', `scope 仍有未归档卡片：${activeCards.map(entry => entry.name).join(', ')}`)
  }
  const next = withStamp({ ...scope, state: 'archived' }, scope)
  await writeYaml(join(dir, 'scope.yaml'), next)
  const target = join(root, 'archived', id)
  if (await exists(target)) fail('conflict', `归档目录已存在：${target}`)
  await mkdir(join(root, 'archived'), { recursive: true })
  await rename(dir, target)
  return next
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

export async function doctor(root) {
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
      if (archived && scope.state !== 'archived') report(errors, 'scope 位于 archived/ 但 state 不是 archived', file)
      if (!archived && scope.state === 'archived') report(errors, 'scope state 为 archived 但不在 archived/ 下', file)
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
      for (const cardArchived of [false, true]) {
        for (const cardEntry of await listDir(join(dir, 'cards', cardArchived ? 'archived' : ''))) {
          if (!cardEntry.isFile() || !cardEntry.name.endsWith('.yaml')) continue
          const cardFile = join(dir, 'cards', cardArchived ? 'archived' : '', cardEntry.name)
          const cardId = cardEntry.name.slice(0, -'.yaml'.length)
          try {
            const card = await readYaml(cardFile)
            for (const key of Object.keys(card)) {
              if (!CARD_FIELDS.has(key)) report(warnings, `未知字段 ${key}`, cardFile)
            }
            validateCard(card, cardFile, { allowUnknown: true })
            if (card.id !== cardId) report(errors, 'card id 与文件名不一致', cardFile)
            if (card.scope !== scope.id) report(errors, 'card.scope 与所在 scope 不一致', cardFile)
            if (cardArchived && card.state !== 'archived') report(errors, 'card 位于 archived/ 但 state 不是 archived', cardFile)
            if (!cardArchived && card.state === 'archived') report(errors, 'card state 为 archived 但不在 cards/archived/ 下', cardFile)
            cards.push({ card, file: cardFile, archived: cardArchived })
            addNoteRef(`card:${card.id}`, card.notes, cardFile)
          } catch (error) {
            report(errors, error.message, cardFile)
          }
        }
      }
      const byId = new Map(cards.filter(item => item.card.error === undefined).map(item => [item.card.id, item]))
      for (const item of cards) {
        for (const dep of item.card['depends-on'] ?? []) {
          if (dep === item.card.id) report(errors, `${item.card.id} 依赖自身`, item.file)
          else if (!byId.has(dep)) report(errors, `${item.card.id} 依赖不存在或不可见的卡片 ${dep}`, item.file)
        }
      }
      const cycle = findCycle(cards.map(item => item.card))
      if (cycle !== undefined) report(errors, `依赖成环：${cycle.join(' → ')}`, file)
      for (const item of cards) {
        if (item.card.state !== 'dropped' || item.archived) continue
        for (const other of cards) {
          if (other.archived || other.card.state === 'done' || other.card.state === 'archived') continue
          if ((other.card['depends-on'] ?? []).includes(item.card.id)) {
            report(errors, `已丢弃的 ${item.card.id} 仍有未完成下游 ${other.card.id}`, other.file)
          }
        }
      }
      if (!archived && scope.state === 'done') {
        if (cards.some(item => !item.archived)) report(warnings, 'scope 已 done 但仍有未归档卡片', file)
      }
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
  return { root, errors, warnings }
}

export { readYaml as readYamlFile, writeYaml as writeYamlFile }
