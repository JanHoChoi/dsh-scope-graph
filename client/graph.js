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

export const NODE_SIZE = { width: 170, height: 140 }

/**
 * 用 dagre 计算卡片坐标：rankdir LR，返回 id → 左上角坐标。
 * @param cards - 参与布局的卡片（含 done / dropped）。
 * @param options - nodesep / ranksep 覆盖。
 */
export function layoutCards(cards, options = {}) {
  const graph = new dagre.graphlib.Graph()
  graph.setDefaultEdgeLabel(() => ({}))
  graph.setGraph({
    rankdir: options.rankdir ?? 'LR',
    nodesep: options.nodesep ?? 32,
    ranksep: options.ranksep ?? 46,
    marginx: 9,
    marginy: 9,
  })
  for (const card of cards) graph.setNode(card.id, { width: NODE_SIZE.width, height: NODE_SIZE.height })
  for (const card of cards) {
    for (const dep of card['depends-on'] ?? []) {
      if (graph.hasNode(dep)) graph.setEdge(dep, card.id)
    }
  }
  dagre.layout(graph)
  const positions = new Map()
  for (const card of cards) {
    const node = graph.node(card.id)
    positions.set(card.id, { x: node.x - NODE_SIZE.width / 2, y: node.y - NODE_SIZE.height / 2 })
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
  const columnGap = options.columnGap ?? 48
  const headerHeight = options.headerHeight ?? 40
  const rowGap = options.rowGap ?? 32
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

/** 组织一段可直接粘到新会话的开工 prompt。 */
export function buildCardPrompt(scope, card) {
  const deps = card['depends-on'] ?? []
  const criteria = card['done-criteria'] ?? []
  const lines = [
    `请开始推进 scope「${scope.title || scope.id || '未命名 scope'}」里的卡片「${card.title || card.id}」（id: ${card.id}）。`,
    '',
    `scope 目标：${scope.goal || '（未填写）'}`,
    `卡片目标：${card.goal || card.title || card.id}`,
    '验收标准：',
  ]
  if (criteria.length === 0) lines.push('- （没有验收标准）')
  else for (const criterion of criteria) lines.push(`- ${criterion}`)
  lines.push(
    '',
    `前置依赖：${deps.length === 0 ? '无' : deps.join('、')}`,
    `当前状态：${card.state}`,
    '',
    '推进约定：先读 scope_get / card_get 了解上下文；一次只推进这张卡，完成后置为 review 并停下，等我确认后再置 done；不要顺手改其他卡片。',
  )
  return lines.join('\n')
}
