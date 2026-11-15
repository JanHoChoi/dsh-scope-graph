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
