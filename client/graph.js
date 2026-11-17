import dagre from '@dagrejs/dagre'

/** 按依赖派生状态把活跃卡片分成三组：可开始、进行中、等待前置。 */
export function groupCards(cards) {
  const active = cards.filter(card => card.state === 'todo' || card.state === 'doing' || card.state === 'review')
  const byId = new Map(active.map(card => [card.id, card]))
  const blocked = []
  const doing = []
  const ready = []
  for (const card of active) {
    const waiting = (card['depends-on'] ?? []).some(dep => {
      const upstream = byId.get(dep)
      return upstream !== undefined && upstream.state !== 'done'
    })
    if (waiting) blocked.push(card)
    else if (card.state === 'doing' || card.state === 'review') doing.push(card)
    else ready.push(card)
  }
  return { ready, doing, blocked }
}

/** 把一张卡加进依赖列表；已存在时原样返回。 */
export function withDependency(dependsOn, id) {
  const current = dependsOn ?? []
  return current.includes(id) ? current : [...current, id]
}

export const NODE_SIZE = { width: 170, height: 144 }
export const STUB_SIZE = { width: 170, height: 44 }

/** 卡片在依赖图里的外框尺寸：终态卡收成史行，活跃卡是完整卡。 */
export function nodeSize(card) {
  return card.state === 'done' || card.state === 'dropped' ? STUB_SIZE : NODE_SIZE
}

/**
 * 用 dagre 计算卡片坐标：rankdir LR，返回 id → 左上角坐标。
 * @param cards - 参与布局的卡片（含 done / dropped）。
 * @param options - sizeOf 按卡返回尺寸，nodesep / ranksep 覆盖默认间距。
 */
export function layoutCards(cards, options = {}) {
  const graph = new dagre.graphlib.Graph()
  graph.setDefaultEdgeLabel(() => ({}))
  graph.setGraph({
    rankdir: options.rankdir ?? 'LR',
    nodesep: options.nodesep ?? 40,
    ranksep: options.ranksep ?? 52,
    marginx: 9,
    marginy: 9,
  })
  const sizeOf = options.sizeOf ?? nodeSize
  const sizes = new Map(cards.map(card => [card.id, sizeOf(card)]))
  for (const card of cards) {
    const size = sizes.get(card.id)
    graph.setNode(card.id, { width: size.width, height: size.height })
  }
  for (const card of cards) {
    for (const dep of card['depends-on'] ?? []) {
      if (graph.hasNode(dep)) graph.setEdge(dep, card.id)
    }
  }
  dagre.layout(graph)
  const positions = new Map()
  for (const card of cards) {
    const node = graph.node(card.id)
    const size = sizes.get(card.id)
    positions.set(card.id, { x: node.x - size.width / 2, y: node.y - size.height / 2 })
  }
  return positions
}

/** 返回以 rootId 为起点、仍为 done 的下游卡 id 列表（含自身）；root 不是 done 时返回空。 */
export function doneChain(cards, rootId) {
  const byId = new Map(cards.map(card => [card.id, card]))
  if (byId.get(rootId)?.state !== 'done') return []
  const dependents = new Map()
  for (const card of cards) {
    for (const dep of card['depends-on'] ?? []) {
      if (!dependents.has(dep)) dependents.set(dep, [])
      dependents.get(dep).push(card.id)
    }
  }
  const seen = new Set([rootId])
  const queue = [rootId]
  const found = []
  while (queue.length > 0) {
    const id = queue.shift()
    const card = byId.get(id)
    if (card !== undefined && card.state === 'done') found.push(id)
    for (const next of dependents.get(id) ?? []) {
      if (seen.has(next)) continue
      seen.add(next)
      queue.push(next)
    }
  }
  return found
}

/** 状态视图的列布局：三组卡片按列排开，返回卡片坐标与列头坐标。 */
export function layoutStatus(groups, options = {}) {
  const columnGap = options.columnGap ?? 64
  const headerHeight = options.headerHeight ?? 40
  const rowGap = options.rowGap ?? 40
  const positions = new Map()
  const heads = []
  const keys = ['ready', 'doing', 'blocked']
  keys.forEach((key, index) => {
    const x = index * (NODE_SIZE.width + columnGap)
    heads.push({ key, x, y: 0 })
    ;(groups[key] ?? []).forEach((card, row) => {
      positions.set(card.id, { x, y: headerHeight + row * (NODE_SIZE.height + rowGap) })
    })
  })
  return { positions, heads }
}

/**
 * 卡片节点渲染字段的指纹：标题、描述、状态、上游数与 notes 数任一变化都会换出新值。
 * 绘制层按指纹缓存节点数组，漏掉字段会让画布停在旧内容。
 */
export function cardNodeSignature(cards, scopeTitle = '') {
  return JSON.stringify([
    scopeTitle,
    cards.map(card => [
      card.id,
      card.state,
      card.title,
      card.description,
      (card['depends-on'] ?? []).length,
      (card.notes ?? []).length,
    ]),
  ])
}

/** 组织一段可直接粘到新会话的开工 prompt；描述由 agent 用工具读取。 */
export function buildCardPrompt(scope, card) {
  return [
    `推进 scope「${scope.title || scope.id || '未命名 scope'}」（id: ${scope.id}）里的卡片「${card.title || card.id}」（id: ${card.id}）。`,
    '先用 scope_get / card_get 读取它的描述与 depends-on，再按描述实现；完成后把卡片置为 review 并停下，等我确认后再置 done。',
  ].join('\n')
}
