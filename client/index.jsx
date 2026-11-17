import React from 'react'
import flowCss from '@xyflow/react/dist/style.css'
import { Handle, MiniMap, Position, ReactFlow } from '@xyflow/react'
import appCss from './app.css'
import { buildCardPrompt, cardNodeSignature, doneChain, groupCards, layoutCards, layoutStatus, NODE_SIZE, nodeSize, withDependency } from './graph.js'


const { useEffect, useRef, useState } = React

const CARD_LABELS = {
  todo: 'todo',
  doing: 'doing',
  review: 'review',
  done: 'done',
  dropped: 'dropped',
}
const SCOPE_LABELS = {
  active: 'active',
  paused: 'paused',
  done: 'done',
  abandoned: 'abandoned',
}
const CARD_COLORS = {
  todo: 'var(--dsw-alias-state-idle-primary)',
  doing: 'var(--dsw-alias-state-business-primary)',
  review: 'var(--dsw-alias-state-warn-primary)',
  done: 'var(--dsw-alias-state-success-primary)',
  dropped: 'var(--dsw-alias-state-error-primary)',
}
const SCOPE_COLORS = {
  active: 'var(--dsw-alias-state-business-primary)',
  paused: 'var(--dsw-alias-state-warn-primary)',
  done: 'var(--dsw-alias-state-success-primary)',
  abandoned: 'var(--dsw-alias-state-error-primary)',
}
const ACCENT = 'var(--dsw-alias-state-business-primary)'
const DUAL_PANE_MIN = 880
const DETAIL_SPLIT_MIN = 1040
const PANEL_ID = 'scope-graph'
const PANEL_TITLE = 'dsh-scope-graph'
const SIDEBAR_ORDER = 5
const STYLE_ID = 'scope-graph-styles'


function mix(token, percent, base) {
  return `color-mix(in srgb, ${token} ${percent}%, ${base})`
}

/** 拼接 className：忽略 false/undefined 分支。 */
function cx(...parts) {
  return parts.filter(Boolean).join(' ')
}


function muted(color, percent) {
  return mix(color, percent, 'transparent')
}

const ICON_PATHS = {
  archive: [
    { type: 'rect', attrs: { width: '20', height: '5', x: '2', y: '3', rx: '1' } },
    'M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8',
    'M10 12h4',
  ],
  check: ['M20 6 9 17l-5-5'],
  clipboard: [
    { type: 'rect', attrs: { width: '8', height: '4', x: '8', y: '2', rx: '1', ry: '1' } },
    'M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2',
  ],
  'chevron-down': ['m6 9 6 6 6-6'],
  'chevron-left': ['m15 18-6-6 6-6'],
  'chevron-right': ['m9 18 6-6-6-6'],
  'edit-2': ['M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z'],
  folder: ['M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z'],
  maximize: ['M8 3H5a2 2 0 0 0-2 2v3', 'M21 8V5a2 2 0 0 0-2-2h-3', 'M3 16v3a2 2 0 0 0 2 2h3', 'M16 21h3a2 2 0 0 0 2-2v-3'],
  minus: ['M5 12h14'],
  network: [
    { type: 'rect', attrs: { x: '16', y: '16', width: '6', height: '6', rx: '1' } },
    { type: 'rect', attrs: { x: '2', y: '16', width: '6', height: '6', rx: '1' } },
    { type: 'rect', attrs: { x: '9', y: '2', width: '6', height: '6', rx: '1' } },
    'M5 16v-3a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v3',
    'M12 12V8',
  ],
  pause: [
    { type: 'rect', attrs: { x: '14', y: '3', width: '5', height: '18', rx: '1' } },
    { type: 'rect', attrs: { x: '5', y: '3', width: '5', height: '18', rx: '1' } },
  ],
  play: ['M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z'],
  plus: ['M5 12h14', 'M12 5v14'],
  'refresh-cw': ['M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8', 'M21 3v5h-5', 'M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16', 'M8 16H3v5'],
  'shield-check': ['M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z', 'm9 12 2 2 4-4'],
  'text-align-start': ['M21 5H3', 'M15 12H3', 'M17 19H3'],
  trash: ['M10 11v6', 'M14 11v6', 'M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6', 'M3 6h18', 'M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2'],
  x: ['M18 6 6 18', 'm6 6 12 12'],
}

/** Render a vendored lucide icon: 24×24 grid with 2px currentColor stroke. */
function svgIcon(size, shapes) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {shapes.map((shape, index) => (typeof shape === 'string'
        ? <path key={index} d={shape} />
        : <shape.type key={index} {...shape.attrs} />))}
    </svg>
  )
}

const ICONS = {
  plus: size => svgIcon(size, ICON_PATHS.plus),
  refresh: size => svgIcon(size, ICON_PATHS['refresh-cw']),
  doctor: size => svgIcon(size, ICON_PATHS['shield-check']),
  folder: size => svgIcon(size, ICON_PATHS.folder),
  network: size => svgIcon(size, ICON_PATHS.network),
  close: size => svgIcon(size, ICON_PATHS.x),
  back: size => svgIcon(size, ICON_PATHS['chevron-left']),
  chevronRight: size => svgIcon(size, ICON_PATHS['chevron-right']),
  chevronDown: size => svgIcon(size, ICON_PATHS['chevron-down']),
  quote: size => svgIcon(size, ICON_PATHS['text-align-start']),
  check: size => svgIcon(size, ICON_PATHS.check),
  clipboard: size => svgIcon(size, ICON_PATHS.clipboard),
  edit: size => svgIcon(size, ICON_PATHS['edit-2']),
  trash: size => svgIcon(size, ICON_PATHS.trash),
  archive: size => svgIcon(size, ICON_PATHS.archive),
  pause: size => svgIcon(size, ICON_PATHS.pause),
  play: size => svgIcon(size, ICON_PATHS.play),
  fit: size => svgIcon(size, ICON_PATHS.maximize),
  minus: size => svgIcon(size, ICON_PATHS.minus),
}

function statusDot(color, size = 5) {
  return <span className="sg-tiny-dot" style={{ width: size, height: size, borderRadius: size, background: color }} />
}

function metaText(children) {
  return <span className="sg-meta">{children}</span>
}

function formatDate(value) {
  if (typeof value !== 'string' || value.length < 10) return ''
  return value.slice(0, 10)
}

function countCards(scope) {
  const cards = (scope?.cards ?? []).filter(card => card.error === undefined)
  return {
    cards: cards.length,
    done: cards.filter(card => card.state === 'done').length,
    todo: cards.filter(card => card.state === 'todo').length,
    review: cards.filter(card => card.state === 'review').length,
    notes: (scope?.notes ?? []).length,
  }
}

const STATUS_COLORS = {
  ready: 'var(--dsw-alias-state-success-primary)',
  doing: 'var(--dsw-alias-state-business-primary)',
  blocked: 'var(--dsw-alias-state-warn-primary)',
}

let rememberedGraphView = 'dag'

/** 写剪贴板：优先 clipboard API，失败退回 textarea + execCommand。 */
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {}
  try {
    const area = document.createElement('textarea')
    area.value = text
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.append(area)
    area.select()
    const copied = document.execCommand('copy')
    area.remove()
    return copied
  } catch {
    return false
  }
}

/** 复制反馈：返回当前状态与一个复制函数，超时后自动回到 idle。 */
function useCopyFeedback() {
  const [state, setState] = useState('idle')
  const timer = useRef(null)
  useEffect(() => () => {
    if (timer.current !== null) clearTimeout(timer.current)
  }, [])
  const copy = async text => {
    const copied = await copyText(text)
    setState(copied ? 'copied' : 'failed')
    if (timer.current !== null) clearTimeout(timer.current)
    timer.current = setTimeout(() => setState('idle'), 1600)
    return copied
  }
  return [state, copy]
}

/** 悬停快捷条：新建上游 / 下游，浮在卡片下方，不占节点高度。 */
function QuickActions({ cardId, onUpstream, onDownstream }) {
  const run = handler => event => {
    event.stopPropagation()
    handler(cardId)
  }
  return (
    <div className="sg-card-quick nodrag nopan">
      <div className="sg-card-quick-surface">
        <button type="button" className="sg-quick-action" title="新建上游卡片" onClick={run(onUpstream)}>
          {ICONS.plus(10)}
          上游
        </button>
        <button type="button" className="sg-quick-action" title="新建下游卡片" onClick={run(onDownstream)}>
          {ICONS.plus(10)}
          下游
        </button>
      </div>
    </div>
  )
}

/** 完整卡节点：状态行、标题、描述与卡内操作。 */
function CardNode({ data }) {
  const { scope, card, selected, onOpen, onHover, onEdit, onUpstream, onDownstream } = data
  const color = CARD_COLORS[card.state] ?? 'var(--dsw-alias-label-tertiary)'
  const title = card.title || card.id
  const depCount = (card['depends-on'] ?? []).length
  const description = typeof card.description === 'string' && card.description !== title ? card.description : ''
  const tooltip = description === '' ? title : `${title}\n${description}`
  const [copyState, copy] = useCopyFeedback()
  const copyLabel = copyState === 'copied' ? '已复制 prompt' : copyState === 'failed' ? '复制失败' : '复制 prompt'
  return (
    <div className="sg-flow-card" onMouseEnter={() => onHover(card.id)} onMouseLeave={() => onHover('')}>
      <Handle type="target" position={Position.Left} className="sg-flow-handle" />
      <div
        className={cx('sg-card', (card.state === 'doing' || card.state === 'review') && 'is-current', selected && 'is-selected')}
        style={{ '--sg-tone': color }}
        role="button"
        tabIndex={0}
        aria-label={`${card.id}，${CARD_LABELS[card.state] || card.state}`}
        title={tooltip}
        onClick={() => onOpen(card.id)}
        onKeyDown={event => {
          if (event.key !== 'Enter' && event.key !== ' ') return
          event.preventDefault()
          onOpen(card.id)
        }}
      >
        <div className="sg-card-top">
          <span className="sg-card-state" style={{ color }}>
            {statusDot(color, 6)}
            {CARD_LABELS[card.state] || card.state}
          </span>
          <span className="sg-card-id">{card.id}</span>
        </div>
        <div className="sg-card-title">{title}</div>
        <div className="sg-card-desc">{description}</div>
        <div className="sg-card-footer">
          <span className="sg-card-dep">{depCount === 0 ? '无上游' : `上游 ${depCount}`}</span>
          <span className="sg-card-spacer" />
          <button
            type="button"
            className="sg-card-tool nodrag nopan"
            title="编辑标题与描述"
            aria-label="编辑标题与描述"
            onClick={event => {
              event.stopPropagation()
              onEdit(card.id)
            }}
          >
            {ICONS.edit(11)}
          </button>
          <button
            type="button"
            className={cx('sg-card-tool', 'nodrag', 'nopan', copyState === 'copied' && 'is-done', copyState === 'failed' && 'is-failed')}
            title={copyLabel}
            aria-label={copyLabel}
            onClick={async event => {
              event.stopPropagation()
              await copy(buildCardPrompt(scope ?? {}, card))
            }}
          >
            {copyState === 'copied' ? ICONS.check(11) : ICONS.clipboard(11)}
          </button>
        </div>
      </div>
      <QuickActions cardId={card.id} onUpstream={onUpstream} onDownstream={onDownstream} />
      <Handle type="source" position={Position.Right} className="sg-flow-handle" />
    </div>
  )
}

/** 终态卡的史行：只留状态图标与标题，点击进详情。 */
function StubNode({ data }) {
  const { card, selected, onOpen, onHover, onUpstream, onDownstream } = data
  const color = CARD_COLORS[card.state] ?? 'var(--dsw-alias-label-tertiary)'
  const label = CARD_LABELS[card.state] || card.state
  const title = card.title || card.id
  return (
    <div className="sg-flow-card" onMouseEnter={() => onHover(card.id)} onMouseLeave={() => onHover('')}>
      <Handle type="target" position={Position.Left} className="sg-flow-handle" />
      <button
        type="button"
        className={cx('sg-stub', selected && 'is-selected')}
        title={`${title}\n${card.id} · ${label}`}
        aria-label={`${card.id}，${label}`}
        onClick={() => onOpen(card.id)}
      >
        <span className="sg-stub-icon" style={{ color }}>{card.state === 'dropped' ? ICONS.close(11) : ICONS.check(11)}</span>
        <span className="sg-stub-title">{title}</span>
      </button>
      <QuickActions cardId={card.id} onUpstream={onUpstream} onDownstream={onDownstream} />
      <Handle type="source" position={Position.Right} className="sg-flow-handle" />
    </div>
  )
}

function GroupHead({ data }) {
  return (
    <div className="sg-group-head">
      <span className="sg-group-dot" style={{ background: data.color }} />
      <span className="sg-group-title">{data.title}</span>
      <span className="sg-group-count">{data.count}</span>
    </div>
  )
}

const NODE_TYPES = { sgCard: CardNode, sgStub: StubNode, sgGroupHead: GroupHead }
const FIT_VIEW_OPTIONS = { padding: 0.14 }
const PRO_OPTIONS = { hideAttribution: true }


/** 左侧栏条目图标：宿主按面板列表的尺寸渲染。 */
function PanelIcon(props) {
  return ICONS.network(props?.size ?? 18)
}

function ScopeBoard(props) {
  const [data, setData] = useState({ loading: true })
  const [reloadKey, setReloadKey] = useState(0)
  const [selectedScopeId, setSelectedScopeId] = useState('')
  const [view, setView] = useState('board')
  const [selectedCardId, setSelectedCardId] = useState('')
  const [hoveredCardId, setHoveredCardId] = useState('')
  const [focusedCardId, setFocusedCardId] = useState('')
  const [graphView, setGraphView] = useState(rememberedGraphView)
  const [nodePositions, setNodePositions] = useState({})
  const [statusNodePositions, setStatusNodePositions] = useState({})
  const [flow, setFlow] = useState(null)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState('')
  const [doctorReports, setDoctorReports] = useState({})
  const [doctorView, setDoctorView] = useState('')
  const [dialog, setDialog] = useState(null)
  const [expandedDepId, setExpandedDepId] = useState('')
  const [draft, setDraft] = useState({})
  const [width, setWidth] = useState(0)
  const [settledOpen, setSettledOpen] = useState(false)
  const [promptCopyState, setPromptCopyState] = useState('idle')
  const [rootDismissed, setRootDismissed] = useState(false)
  const rootRef = useRef(null)
  const boardBodyRef = useRef(null)
  const flowHostRef = useRef(null)
  const savedScrollTop = useRef(0)
  const promptCopyTimer = useRef(null)
  const visible = props?.visible !== false
  const ctx = props?.ctx

  useEffect(() => {
    if (!visible) return undefined
    let disposed = false
    async function load() {
      try {
        const response = await fetch('/scope-graph/api/state', { cache: 'no-store' })
        const body = await response.json()
        if (disposed) return
        if (body.ok === false) {
          setData({ loading: false, ok: false, code: body.code, message: body.message })
        } else {
          setData({ loading: false, ...body })
        }
      } catch (loadError) {
        if (!disposed) setData({ loading: false, ok: false, code: 'network', message: String(loadError?.message ?? loadError) })
      }
    }
    load()
    const timer = setInterval(load, 3000)
    return () => {
      disposed = true
      clearInterval(timer)
    }
  }, [visible, reloadKey])

  useEffect(() => {
    if (!visible || typeof EventSource !== 'function') return undefined
    const source = new EventSource('/scope-graph/api/events')
    const onChange = () => setReloadKey(value => value + 1)
    source.addEventListener('message', onChange)
    return () => {
      source.removeEventListener('message', onChange)
      source.close()
    }
  }, [visible])

  useEffect(() => {
    const element = rootRef.current
    if (element === null || typeof ResizeObserver !== 'function') return undefined
    const observer = new ResizeObserver(entries => {
      const entry = entries[0]
      if (entry !== undefined) setWidth(entry.contentRect.width)
    })
    observer.observe(element)
    setWidth(element.clientWidth)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (view !== 'board' || boardBodyRef.current === null) return
    boardBodyRef.current.scrollTop = savedScrollTop.current
  }, [view])

  useEffect(() => () => {
    if (promptCopyTimer.current !== null) clearTimeout(promptCopyTimer.current)
  }, [])

  useEffect(() => {
    if (dialog === null) return undefined
    const onKeyDown = event => {
      if (event.key !== 'Escape') return
      setDialog(null)
    }
    globalThis.addEventListener('keydown', onKeyDown)
    return () => globalThis.removeEventListener('keydown', onKeyDown)
  }, [dialog])

  const scopes = (data.scopes ?? []).filter(scope => typeof scope.id === 'string')
  const liveScopes = scopes.filter(scope => scope.archived !== true && scope.error === undefined)
  const archivedScopes = scopes.filter(scope => scope.archived === true || scope.error !== undefined)
  const current = scopes.find(scope => scope.id === selectedScopeId)
    ?? liveScopes[0]
    ?? scopes[0]
  const cards = current?.cards ?? []
  const card = cards.find(item => item.id === selectedCardId)
  const collapsed = width > 0 && width < DUAL_PANE_MIN
  const splitDetail = width >= DETAIL_SPLIT_MIN
  const flowSignature = (current?.cards ?? [])
    .map(card => `${card.id}:${card.state}:${(card['depends-on'] ?? []).join('|')}`)
    .join(',')

  useEffect(() => {
    setNodePositions({})
    setStatusNodePositions({})
  }, [current?.id, flowSignature])

  const dagCards = cards.filter(item => item.error === undefined)
  const nodeSignature = cardNodeSignature(dagCards, current?.title)
  const dagLayout = React.useMemo(() => layoutCards(dagCards, { sizeOf: nodeSize }), [flowSignature])
  const dagNodes = React.useMemo(() => dagCards.map(card => {
    const size = nodeSize(card)
    return {
      id: card.id,
      type: card.state === 'done' || card.state === 'dropped' ? 'sgStub' : 'sgCard',
      width: size.width,
      height: size.height,
      draggable: true,
      position: nodePositions[card.id] ?? dagLayout.get(card.id) ?? { x: 0, y: 0 },
      data: {
        card,
        scope: current,
        selected: card.id === selectedCardId,
        onOpen: openCard,
        onHover: setHoveredCardId,
        onEdit: openEditCard,
        onUpstream: cardId => openNewCard('predecessor', cardId),
        onDownstream: cardId => openNewCard('successor', cardId),
      },
    }
  }), [nodeSignature, flowSignature, current?.id, selectedCardId, nodePositions])
  const dagEdges = React.useMemo(() => {
    const highlight = hoveredCardId || selectedCardId || focusedCardId
    const edges = []
    for (const card of dagCards) {
      for (const dep of card['depends-on'] ?? []) {
        if (!dagCards.some(item => item.id === dep)) continue
        const active = highlight !== '' && (dep === highlight || card.id === highlight)
        edges.push({
          id: `${dep}->${card.id}`,
          source: dep,
          target: card.id,
          type: 'default',
          style: {
            stroke: active ? ACCENT : 'color-mix(in srgb, var(--sg-ink) 25%, transparent)',
            strokeWidth: active ? 1.5 : 1,
          },
        })
      }
    }
    return edges
  }, [flowSignature, hoveredCardId, selectedCardId, focusedCardId])

  const statusGroups = groupCards(dagCards)
  const statusLayout = React.useMemo(() => layoutStatus(statusGroups), [flowSignature])
  const STATUS_GROUP_META = {
    ready: { title: '可开始', color: STATUS_COLORS.ready },
    doing: { title: '进行中', color: STATUS_COLORS.doing },
    blocked: { title: '等待前置', color: STATUS_COLORS.blocked },
  }
  const statusNodes = React.useMemo(() => {
    const heads = statusLayout.heads.map(head => ({
      id: `head:${head.key}`,
      type: 'sgGroupHead',
      width: 170,
      height: 26,
      draggable: false,
      selectable: false,
      position: { x: head.x, y: head.y },
      data: { ...STATUS_GROUP_META[head.key], count: (statusGroups[head.key] ?? []).length },
    }))
    const nodes = []
    for (const key of ['ready', 'doing', 'blocked']) {
      for (const card of statusGroups[key] ?? []) {
        nodes.push({
          id: card.id,
          type: 'sgCard',
          width: nodeSize(card).width,
          height: nodeSize(card).height,
          draggable: true,
          position: statusNodePositions[card.id] ?? statusLayout.positions.get(card.id) ?? { x: 0, y: 0 },
          data: {
            card,
            scope: current,
            selected: card.id === selectedCardId,
            onOpen: openCard,
            onHover: setHoveredCardId,
            onEdit: openEditCard,
            onUpstream: cardId => openNewCard('predecessor', cardId),
            onDownstream: cardId => openNewCard('successor', cardId),
          },
        })
      }
    }
    return [...heads, ...nodes]
  }, [nodeSignature, flowSignature, selectedCardId, statusNodePositions, current?.id])

  // 打开图时保持 1.0 的阅读比例：整图放得下就居中，放不下就从左上开始，先读第一列。
  useEffect(() => {
    if (flow === null) return undefined
    const frame = requestAnimationFrame(() => {
      const host = flowHostRef.current
      if (host === null || host.clientWidth === 0 || host.clientHeight === 0) return
      const pad = 28
      let minX = Infinity
      let minY = Infinity
      let maxX = -Infinity
      let maxY = -Infinity
      const add = (x, y, width, height) => {
        minX = Math.min(minX, x)
        minY = Math.min(minY, y)
        maxX = Math.max(maxX, x + width)
        maxY = Math.max(maxY, y + height)
      }
      if (graphView === 'dag') {
        for (const item of dagCards) {
          const point = dagLayout.get(item.id)
          const size = nodeSize(item)
          if (point !== undefined) add(point.x, point.y, size.width, size.height)
        }
      } else {
        for (const head of statusLayout.heads) add(head.x, head.y, NODE_SIZE.width, 26)
        for (const key of ['ready', 'doing', 'blocked']) {
          for (const item of statusGroups[key] ?? []) {
            const point = statusLayout.positions.get(item.id)
            if (point !== undefined) add(point.x, point.y, NODE_SIZE.width, NODE_SIZE.height)
          }
        }
      }
      if (!Number.isFinite(minX)) return
      const spanX = maxX - minX
      const spanY = maxY - minY
      const fits = spanX + pad * 2 <= host.clientWidth && spanY + pad * 2 <= host.clientHeight
      flow.setViewport({
        x: (fits ? (host.clientWidth - spanX) / 2 : pad) - minX,
        y: (fits ? (host.clientHeight - spanY) / 2 : pad) - minY,
        zoom: 1,
      })
    })
    return () => cancelAnimationFrame(frame)
  }, [flow, graphView, flowSignature])


  async function call(action, payload) {
    setBusy(true)
    setActionError('')
    try {
      const response = await fetch('/scope-graph/api/action', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action, ...payload }),
      })
      const body = await response.json()
      if (body.ok === false) {
        setActionError(body.message || '操作失败')
        return false
      }
      return true
    } catch (callError) {
      setActionError(String(callError?.message ?? callError))
      return false
    } finally {
      setBusy(false)
      setReloadKey(value => value + 1)
    }
  }

  async function chooseRoot() {
    const workspace = typeof ctx?.get === 'function' ? ctx.get('uiWorkspace') : undefined
    if (typeof workspace?.pickDirectory !== 'function') {
      setActionError('当前环境没有目录选择器')
      return
    }
    try {
      const path = await workspace.pickDirectory()
      if (path === null || path === undefined) return
      const response = await fetch('/scope-graph/api/root', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ root: path }),
      })
      const body = await response.json()
      if (body.ok === false) {
        setActionError(body.message || '设置目录失败')
        return
      }
      setDialog(null)
      setRootDismissed(false)
      setReloadKey(value => value + 1)
    } catch (pickError) {
      setActionError(String(pickError?.message ?? pickError))
    }
  }

  async function runDoctor(mode = 'all') {
    if (doctorView === mode) {
      setDoctorView('')
      return
    }
    const scopeId = mode === 'scope' ? current?.id : undefined
    const query = scopeId === undefined ? '' : `?scope=${encodeURIComponent(scopeId)}`
    try {
      const response = await fetch(`/scope-graph/api/doctor${query}`, { cache: 'no-store' })
      const body = await response.json()
      setDoctorReports(previous => ({ ...previous, [mode]: { ...body, scopeId } }))
      setDoctorView(mode)
    } catch (doctorError) {
      setDoctorReports(previous => ({
        ...previous,
        [mode]: { ok: false, scopeId, errors: [{ message: String(doctorError?.message ?? doctorError) }], warnings: [] },
      }))
      setDoctorView(mode)
    }
  }

  async function openFile(path) {
    try {
      const response = await fetch('/scope-graph/api/open', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ path }),
      })
      const body = await response.json()
      if (body.ok === false) setActionError(body.message || '打开文件失败')
    } catch (openError) {
      setActionError(String(openError?.message ?? openError))
    }
  }

  function openNote(notesDir, file) {
    if (typeof notesDir !== 'string' || typeof file !== 'string') {
      setActionError('无法定位 note 文件')
      return
    }
    openFile(`${notesDir}/${file}`)
  }

  function openRawFile(file) {
    if (typeof file !== 'string') {
      setActionError('无法定位文件')
      return
    }
    openFile(file)
  }

  function openCard(id) {
    savedScrollTop.current = boardBodyRef.current?.scrollTop ?? 0
    setSelectedCardId(id)
    setExpandedDepId('')
    setPromptCopyState('idle')
    setView('detail')
  }

  function backToBoard() {
    setView('board')
  }

  function requestConfirm(title, message, confirmLabel, danger, run) {
    setDialog({ kind: 'confirm', title, message, confirmLabel, danger, run })
  }

  function updateCardState(next) {
    call('card_update', { scope: current.id, card: card.id, state: next })
  }

  function archiveScope() {
    requestConfirm('归档 scope', `归档「${current.title || current.id}」后从活跃列表移出，确定继续？`, '归档', false, () => call('scope_archive', { scope: current.id }))
  }

  function removeScope() {
    requestConfirm('删除 scope', `删除「${current.title || current.id}」会永久移除它的卡片与 notes，不可恢复。`, '删除', true, () => call('scope_delete', { scope: current.id }))
  }

  function scopeActionButton({ label, title, icon, danger, disabled, onClick }) {
    return (
      <button
        type="button"
        className={cx('sg-icon-button', danger === true && 'is-danger')}
        title={title}
        aria-label={label}
        aria-disabled={disabled === true ? 'true' : undefined}
        onClick={disabled === true ? event => event.preventDefault() : onClick}
      >
        {icon(13)}
      </button>
    )
  }

  function switchGraphView(next) {
    rememberedGraphView = next
    setGraphView(next)
  }

  function openNewCard(relation = 'root', anchorId = '') {
    const prefill = relation === 'successor' ? anchorId : ''
    setDraft({ cardDeps: prefill })
    setDialog({ kind: 'newCard', relation, anchorId })
  }

  function openEditCard(cardId) {
    const target = cards.find(item => item.id === cardId)
    if (target === undefined) return
    setDraft({
      editCardTitle: target.title ?? '',
      editCardDescription: target.description ?? '',
    })
    setDialog({ kind: 'editCard', anchorId: cardId })
  }

  async function copyCardPrompt(target) {
    const copied = await copyText(buildCardPrompt(current ?? {}, target))
    setPromptCopyState(copied ? 'copied' : 'failed')
    if (promptCopyTimer.current !== null) clearTimeout(promptCopyTimer.current)
    promptCopyTimer.current = setTimeout(() => setPromptCopyState('idle'), 1600)
  }

  async function submitEditCard() {
    const title = (draft.editCardTitle ?? '').trim()
    const description = (draft.editCardDescription ?? '').trim()
    if (title === '') {
      setActionError('标题不能为空')
      return
    }
    const updated = await call('card_update', {
      scope: current.id,
      card: dialog.anchorId,
      title,
      description: description === '' ? title : description,
    })
    if (updated) {
      setDialog(null)
      setDraft({})
    }
  }

  function startNewScope() {
    setDraft({})
    setDialog({ kind: 'newScope' })
  }

  function startNote() {
    setDraft({})
    setDialog({ kind: 'note' })
  }

  async function submitNewScope() {
    const id = (draft.scopeId ?? '').trim()
    const title = (draft.scopeTitle ?? '').trim()
    if (id === '' || title === '') {
      setActionError('scope 需要 id 与标题')
      return
    }
    const created = await call('scope_create', { id, title: title })
    if (created) {
      setSelectedScopeId(id)
      setView('board')
      setDialog(null)
      setDraft({})
    }
  }

  async function submitNewCard() {
    const id = (draft.cardId ?? '').trim()
    const title = (draft.cardTitle ?? '').trim()
    if (id === '' || title === '') {
      setActionError('卡片需要 id 与标题')
      return
    }
    const relation = dialog.relation ?? 'root'
    const anchorId = dialog.anchorId ?? ''
    const deps = (draft.cardDeps ?? '').split(',').map(item => item.trim()).filter(Boolean)
    const created = await call('card_create', {
      scope: current.id, id, title,
      description: (draft.cardDescription ?? '').trim() || title,
      'depends-on': deps,
    })
    if (!created) return
    if (relation === 'predecessor' && anchorId !== '') {
      const anchor = cards.find(item => item.id === anchorId)
      if (anchor !== undefined) {
        const linked = await call('card_update', {
          scope: current.id,
          card: anchor.id,
          'depends-on': withDependency(anchor['depends-on'], id),
        })
        if (!linked) {
          setActionError(`卡片 ${id} 已创建，但没能加入 ${anchor.id} 的依赖；请手动在 ${anchor.id} 上补 depends-on。`)
        }
        if (linked && anchor.state === 'done') {
          for (const reopenId of doneChain(cards, anchor.id)) {
            await call('card_update', { scope: current.id, card: reopenId, state: 'doing' })
          }
        }
      }
    }
    setSelectedCardId(id)
    setView('board')
    setDialog(null)
    setDraft({})
  }

  async function submitNote() {
    const file = (draft.noteFile ?? '').trim()
    if (file === '') {
      setActionError('note 需要文件名')
      return
    }
    const owner = view === 'detail' && card !== undefined ? 'card' : 'scope'
    const saved = await call('note_write', {
      scope: current.id,
      owner,
      card: owner === 'card' ? card.id : undefined,
      file,
      summary: (draft.noteSummary ?? '').trim() || undefined,
      content: draft.noteContent ?? '',
    })
    if (saved) {
      setDialog(null)
      setDraft({})
    }
  }

  function noteRows(owner, notesDir) {
    const notes = owner?.notes ?? []
    if (notes.length === 0) return null
    return (
      <div className="sg-note-list">
        {notes.map((note, index) => {
          if (typeof note === 'string') {
            return <div key={`s${index}`} className="sg-note-plain">{note}</div>
          }
          const file = typeof note?.file === 'string' ? note.file : ''
          const label = typeof note?.summary === 'string' && note.summary !== '' ? note.summary : file
          if (file === '') {
            return <div key={`f${index}`} className="sg-note-plain">{label || '（空 note）'}</div>
          }
          return (
            <button
              key={`f${index}`}
              type="button"
              className="sg-note-row"
              onClick={() => openNote(notesDir, file)}
              title={`打开 ${file}`}
            >
              <span className="sg-muted-2 sg-no-shrink">{ICONS.quote(12)}</span>
              <span className="sg-note-summary">{label || file}</span>
              <span className="sg-file-chip">{file}</span>
              <span className="sg-muted-2 sg-no-shrink">{ICONS.chevronRight(12)}</span>
            </button>
          )
        })}
      </div>
    )
  }

  function canvasTools() {
    const fit = () => flow?.fitView(FIT_VIEW_OPTIONS)
    return (
      <div className="sg-canvas-tools">
        <button type="button" className="sg-canvas-tool" title="适应画布" aria-label="适应画布" onClick={fit}>
          {ICONS.fit(13)}
        </button>
        <button type="button" className="sg-canvas-tool" title="缩小" aria-label="缩小" onClick={() => flow?.zoomOut()}>
          {ICONS.minus(13)}
        </button>
        <button type="button" className="sg-canvas-tool" title="放大" aria-label="放大" onClick={() => flow?.zoomIn()}>
          {ICONS.plus(13)}
        </button>
      </div>
    )
  }

  function miniMap(nodes) {
    const tone = node => {
      const state = nodes.find(item => item.id === node.id)?.data?.card?.state
      return state === 'done' || state === 'dropped'
        ? 'color-mix(in srgb, var(--sg-ink) 22%, transparent)'
        : 'color-mix(in srgb, var(--sg-accent) 70%, transparent)'
    }
    return (
      <MiniMap
        pannable
        zoomable
        nodeColor={tone}
        nodeStrokeWidth={0}
        bgColor="transparent"
        maskColor="color-mix(in srgb, var(--sg-ink) 7%, transparent)"
      />
    )
  }

  function dagView() {
    if (dagCards.length === 0) {
      return (
        <div className="sg-empty-box">
          <div className="sg-empty-title">这个 scope 还没有卡片</div>
          <div>一张卡是一步可验收的工作。先写第一张，再在详情里给它接上游与下游。</div>
          <button type="button" className="sg-button sg-button-primary" onClick={() => openNewCard('root')}>新建卡片</button>
        </div>
      )
    }
    return (
      <div className="sg-flow-host" ref={flowHostRef}>
        <ReactFlow
          key={`${current.id}:${flowSignature}`}
          nodes={dagNodes}
          edges={dagEdges}
          nodeTypes={NODE_TYPES}
          minZoom={0.4}
          maxZoom={1.6}
          nodesConnectable={false}
          onInit={setFlow}
          onNodeDragStop={(event, node) => setNodePositions(previous => ({ ...previous, [node.id]: node.position }))}
          proOptions={PRO_OPTIONS}
        >
          {dagCards.length >= 6 ? miniMap(dagNodes) : null}
        </ReactFlow>
        {canvasTools()}
      </div>
    )
  }

  function statusView() {
    const activeCards = cards.filter(item => item.error === undefined && (item.state === 'todo' || item.state === 'doing' || item.state === 'review'))
    if (activeCards.length === 0) {
      return (
        <div className="sg-empty-box">
          <div className="sg-empty-title">没有活跃卡片</div>
          <div>这个 scope 的卡片都已完结。新建一张卡继续推进。</div>
          <button type="button" className="sg-button sg-button-primary" onClick={() => openNewCard('root')}>新建卡片</button>
        </div>
      )
    }
    const spanY = activeCards.reduce((total, item) => {
      const point = statusLayout.positions.get(item.id)
      return point === undefined ? total : Math.max(total, point.y + NODE_SIZE.height)
    }, 0)
    const hostHeight = Math.min(560, Math.max(280, spanY + 72))
    return (
      <div className="sg-flow-host" style={{ height: hostHeight, flex: '0 0 auto' }} ref={flowHostRef}>
        <ReactFlow
          key={`status:${current.id}:${flowSignature}`}
          nodes={statusNodes}
          edges={[]}
          nodeTypes={NODE_TYPES}
          minZoom={0.4}
          maxZoom={1.6}
          nodesConnectable={false}
          onInit={setFlow}
          onNodeDragStop={(event, node) => setStatusNodePositions(previous => ({ ...previous, [node.id]: node.position }))}
          proOptions={PRO_OPTIONS}
        />
        {canvasTools()}
      </div>
    )
  }

  function doctorBanner() {
    if (doctorView === '' || doctorReports[doctorView] === undefined) return null
    const report = doctorReports[doctorView]
    const errors = report.errors ?? []
    const warnings = report.warnings ?? []
    const items = [...errors.map(item => ({ ...item, level: 'error' })), ...warnings.map(item => ({ ...item, level: 'warn' }))]
    const tone = errors.length > 0 ? 'var(--dsw-alias-state-error-primary)' : 'var(--dsw-alias-state-warn-primary)'
    return (
      <div
        className="sg-doctor-banner"
        style={{ border: `1px solid ${muted(tone, 40)}`, background: muted(tone, 8) }}
      >
        <div className="sg-doctor-title">
          <span style={{ color: tone }}>{ICONS.doctor(14)}</span>
          <span>{`${doctorView === 'scope' ? `doctor · 当前 scope${report.scopeId ? `（${report.scopeId}）` : ''}` : 'doctor · 全部'}：${errors.length} 个错误，${warnings.length} 个警告`}</span>
          <span className="sg-spacer" />
          <button type="button" className="sg-button sg-button-compact" onClick={() => setDoctorView('')}>收起</button>
        </div>
        {items.length === 0
          ? <div className="sg-hint">{doctorView === 'scope' ? '当前 scope 没有发现问题。' : '没有发现问题。'}</div>
          : items.map((item, index) => (
            <div key={index} className="sg-finding-row">
              <span
                className="sg-no-shrink"
                style={{ color: item.level === 'error' ? 'var(--dsw-alias-state-error-primary)' : 'var(--dsw-alias-state-warn-primary)' }}
              >
                {item.level === 'error' ? '错误' : '警告'}
              </span>
              {item.file
                ? <button type="button" className="sg-crumb-button sg-file-link" onClick={() => openRawFile(item.file)} title={item.file}>{item.file}</button>
                : null}
              <span className="sg-muted">{item.message}</span>
            </div>
          ))}
      </div>
    )
  }

  function settledSection() {
    const settledCards = cards.filter(item => item.error === undefined && (item.state === 'done' || item.state === 'dropped'))
    if (settledCards.length === 0) return null
    return (
      <div className="sg-section">
        <button type="button" className="sg-settled-row" onClick={() => setSettledOpen(value => !value)} aria-expanded={settledOpen}>
          <span className="sg-muted-2">{ICONS.check(12)}</span>
          <span className="sg-grow sg-muted">{`已完结 · ${settledCards.length}`}</span>
          <span className="sg-muted-2 sg-no-shrink">{settledOpen ? ICONS.chevronDown(12) : ICONS.chevronRight(12)}</span>
        </button>
        {settledOpen
          ? (
            <div className="sg-settled-list">
              {settledCards.map(item => (
                <button key={item.id} type="button" className="sg-settled-row" onClick={() => openCard(item.id)}>
                  {statusDot(CARD_COLORS[item.state] || 'var(--dsw-alias-label-tertiary)')}
                  <span className="sg-grow sg-small-text">{item.title || item.id}</span>
                  <span className="sg-dep-id">{item.id}</span>
                  <span className="sg-hint">{CARD_LABELS[item.state] || item.state}</span>
                </button>
              ))}
            </div>
          )
          : null}
      </div>
    )
  }

  function scopeStateLabel() {
    if (current.archived === true) {
      return <span className="sg-state sg-muted-2">{ICONS.archive(12)}archived</span>
    }
    const color = SCOPE_COLORS[current.state] || 'var(--dsw-alias-label-tertiary)'
    return (
      <span className="sg-state" style={{ color }}>
        {statusDot(color, 6)}
        {SCOPE_LABELS[current.state] || current.state}
      </span>
    )
  }

  function scopeHeader() {
    const counts = countCards(current)
    const stateLabel = SCOPE_LABELS[current.state] || current.state
    const canMarkDone = current.state === 'active' || current.state === 'paused'
    const canAbandon = current.archived !== true && current.state !== 'abandoned'
    const canChangeState = current.archived !== true
    const allSettled = cards.filter(item => item.error === undefined).every(item => item.state === 'done' || item.state === 'dropped')
    const canArchive = current.archived !== true && (current.state === 'done' || current.state === 'abandoned') && allSettled
    const openCards = cards.filter(item => item.error === undefined && item.state !== 'done' && item.state !== 'dropped').length
    const blockedReason = current.archived === true ? '已归档 scope 不可修改状态' : `当前状态为「${stateLabel}」`
    const archiveReason = current.state !== 'done' && current.state !== 'abandoned'
      ? `当前状态为「${stateLabel}」，不能归档`
      : `仍有 ${openCards} 张卡片未完结`
    return (
      <div className="sg-header">
        <div className="sg-header-row">
          <h2 className="sg-scope-title">{current.title || current.id}</h2>
          {scopeStateLabel()}
          <span className="sg-spacer" />
          <div className="sg-header-actions">
            {scopeActionButton({
              label: current.state === 'active' ? '暂停' : '恢复',
              title: busy === true ? '操作进行中' : (canChangeState ? (current.state === 'active' ? '把 scope 状态设为 paused' : '把 scope 状态恢复为 active') : `${blockedReason}，不能暂停或恢复`),
              icon: current.state === 'active' ? ICONS.pause : ICONS.play,
              disabled: busy || !canChangeState,
              onClick: () => call('scope_update', { scope: current.id, state: current.state === 'active' ? 'paused' : 'active' }),
            })}
            {scopeActionButton({
              label: '标记完成',
              title: busy === true ? '操作进行中' : (canMarkDone ? '把 scope 状态设为 done' : `${blockedReason}，不能标记完成`),
              icon: ICONS.check,
              disabled: busy || !canMarkDone,
              onClick: () => call('scope_update', { scope: current.id, state: 'done' }),
            })}
            {scopeActionButton({
              label: '放弃 scope',
              title: busy === true ? '操作进行中' : (canAbandon ? '把 scope 状态设为 abandoned' : `${blockedReason}，不能放弃`),
              icon: ICONS.trash,
              disabled: busy || !canAbandon,
              onClick: () => call('scope_update', { scope: current.id, state: 'abandoned' }),
            })}
            <span className="sg-divider" aria-hidden="true" />
            {current.archived === true ? scopeActionButton({
              label: '删除 scope',
              title: busy === true ? '操作进行中' : '永久删除该 scope 及其卡片与 notes',
              icon: ICONS.trash,
              danger: true,
              disabled: busy,
              onClick: removeScope,
            }) : scopeActionButton({
              label: '归档 scope',
              title: busy === true ? '操作进行中' : (canArchive ? '把 scope 目录移到 archived/' : archiveReason),
              icon: ICONS.archive,
              disabled: busy || !canArchive,
              onClick: archiveScope,
            })}
            <span className="sg-divider" aria-hidden="true" />
            <button
              type="button"
              className="sg-icon-button"
              title="刷新"
              aria-label="刷新"
              onClick={() => setReloadKey(value => value + 1)}
              disabled={busy}
            >
              {ICONS.refresh(13)}
            </button>
            <button
              type="button"
              className="sg-icon-button"
              title="scope_doctor（当前 scope）"
              aria-label="scope_doctor（当前 scope）"
              onClick={() => runDoctor('scope')}
            >
              {ICONS.doctor(13)}
            </button>
          </div>
        </div>
        <div className="sg-meta-row">
          {current.created ? metaText(formatDate(current.created)) : null}
          {metaText(`${counts.cards} 张卡 · ${counts.done} 已完成`)}
          {counts.review > 0 ? <span className="sg-meta is-attention">{`${counts.review} 待确认`}</span> : null}
          {metaText(`${counts.notes} 条 note`)}
          <span className="sg-spacer" />
          <button type="button" className="sg-button" onClick={startNote}>写 note</button>
          <button type="button" className="sg-button sg-button-primary" onClick={() => openNewCard('root')}>新建卡片</button>
        </div>
      </div>
    )
  }

  function detailView(cardItem) {
    const upstream = cards.filter(item => item.error === undefined && (cardItem['depends-on'] ?? []).includes(item.id))
    const downstream = cards.filter(item => item.error === undefined && (item['depends-on'] ?? []).includes(cardItem.id))
    const blockedDownstream = downstream.filter(item => item.state !== 'done' && item.state !== 'dropped')
    const openUpstream = upstream.filter(item => item.state !== 'done').length
    const cardStateLabel = CARD_LABELS[cardItem.state] || cardItem.state
    const promptCopyLabel = promptCopyState === 'copied' ? '已复制 prompt' : promptCopyState === 'failed' ? '复制失败' : '复制 prompt'
    const canStart = cardItem.state === 'todo' && openUpstream === 0
    const startReason = cardItem.state !== 'todo'
      ? `当前状态为「${cardStateLabel}」，不能开始`
      : `仍有 ${openUpstream} 张上游未完成，不能开始`
    const canComplete = cardItem.state === 'doing' || cardItem.state === 'review'
    const canDrop = cardItem.state !== 'dropped' && blockedDownstream.length === 0
    const dropReason = cardItem.state === 'dropped'
      ? '卡片已 dropped'
      : `仍有 ${blockedDownstream.length} 张下游未完成，不能丢弃`
    const depRow = (item) => {
      const expanded = expandedDepId === item.id
      return (
        <div key={item.id} className="sg-dep-section">
          <button
            type="button"
            className="sg-dep-toggle"
            onClick={() => setExpandedDepId(expanded ? '' : item.id)}
            aria-expanded={expanded}
          >
            {statusDot(CARD_COLORS[item.state] || 'var(--dsw-alias-label-tertiary)')}
            <span className="sg-grow">
              <span className="sg-dep-name">{item.title || item.id}</span>
            </span>
            <span className="sg-dep-id">{item.id}</span>
            <span className="sg-hint">{CARD_LABELS[item.state] || item.state}</span>
            <span className="sg-muted-2 sg-no-shrink">{expanded ? ICONS.chevronDown(10) : ICONS.chevronRight(10)}</span>
          </button>
          {expanded ? (
            <div className="sg-dep-body">
              <div className="sg-hint">描述</div>
              <div className="sg-dep-desc">{item.description || '未填写'}</div>
              <div className="sg-row-tight">
                <span className="sg-hint">{`${(item.notes ?? []).length} 条 note`}</span>
                <span className="sg-spacer" />
                <button type="button" className="sg-crumb-button sg-crumb-accent" onClick={() => openCard(item.id)}>
                  打开详情{ICONS.chevronRight(10)}
                </button>
              </div>
            </div>
          ) : null}
        </div>
      )
    }
    const nextAction = cardItem.state === 'dropped'
      ? 'restore'
      : cardItem.state === 'doing' || cardItem.state === 'review'
        ? 'complete'
        : canStart ? 'start' : ''
    const cardColor = CARD_COLORS[cardItem.state] || 'var(--dsw-alias-label-tertiary)'
    const startTone = cardItem.state === 'dropped' ? CARD_COLORS.todo : CARD_COLORS.doing
    return (
      <>
        <div className="sg-detail-top">
          <div className="sg-breadcrumb">
            <button type="button" className="sg-crumb-button sg-crumb-inline" onClick={backToBoard}>
              {ICONS.back(12)}
              <span>{`${current.title || current.id} / 卡片图`}</span>
            </button>
            <span>/</span>
            <span>卡片详情</span>
          </div>
          <div className="sg-detail-title-row">
            <h2 className="sg-detail-title">{cardItem.title || cardItem.id}</h2>
            <span className="sg-state" style={{ color: cardColor }}>{statusDot(cardColor, 6)}{cardStateLabel}</span>
            <span className="sg-spacer" />
            <div className="sg-detail-actions">
              <button
                type="button"
                className={cx('sg-action', nextAction === 'start' && 'is-next')}
                style={{ '--sg-tone': startTone }}
                aria-disabled={busy || (cardItem.state !== 'dropped' && !canStart) ? 'true' : undefined}
                title={busy === true ? '操作进行中' : (cardItem.state === 'dropped' ? '把卡片状态恢复为 todo' : (canStart ? '把卡片状态设为 doing' : startReason))}
                onClick={busy || (cardItem.state !== 'dropped' && !canStart) ? undefined : () => updateCardState(cardItem.state === 'dropped' ? 'todo' : 'doing')}
              >
                {ICONS.play(12)}
                {cardItem.state === 'dropped' ? '恢复' : '开始'}
              </button>
              <button
                type="button"
                className={cx('sg-action', nextAction === 'complete' && 'is-next')}
                style={{ '--sg-tone': CARD_COLORS.done }}
                aria-disabled={busy || !canComplete ? 'true' : undefined}
                title={busy === true ? '操作进行中' : (canComplete ? (cardItem.state === 'review' ? '确认完成，把卡片状态设为 done' : '把卡片状态设为 done') : `当前状态为「${cardStateLabel}」，不能标记完成`)}
                onClick={busy || !canComplete ? undefined : () => updateCardState('done')}
              >
                {ICONS.check(12)}
                {cardItem.state === 'review' ? '确认完成' : '标记完成'}
              </button>
              <button
                type="button"
                className="sg-action"
                aria-disabled={busy || !canDrop ? 'true' : undefined}
                title={busy === true ? '操作进行中' : (canDrop ? '把卡片状态设为 dropped' : dropReason)}
                onClick={busy || !canDrop ? undefined : () => updateCardState('dropped')}
              >
                {ICONS.trash(12)}
                丢弃
              </button>
              <span className="sg-divider" aria-hidden="true" />
              <button
                type="button"
                className="sg-icon-button"
                title="修改标题与描述"
                aria-label="修改标题与描述"
                onClick={() => openEditCard(cardItem.id)}
              >
                {ICONS.edit(13)}
              </button>
              <button
                type="button"
                className={cx('sg-icon-button', promptCopyState === 'failed' && 'is-danger')}
                title={promptCopyLabel}
                aria-label={promptCopyLabel}
                onClick={() => copyCardPrompt(cardItem)}
              >
                {promptCopyState === 'copied' ? ICONS.check(13) : ICONS.clipboard(13)}
              </button>
            </div>
          </div>
          <div className="sg-meta-row">
            <span className="sg-file-chip">{cardItem.id}</span>
            {metaText(`${(cardItem.notes ?? []).length} 条 note`)}
            {metaText(`上游 ${upstream.length} · 下游 ${downstream.length}`)}
          </div>
        </div>
        <div className="sg-detail-body">
          {actionError ? <div className="sg-error-text">{actionError}</div> : null}
          <div className={cx('sg-detail-columns', splitDetail && 'is-split')}>
            <section className="sg-detail-section sg-detail-desc">
              <h3 className="sg-detail-label">描述</h3>
              <div className="sg-detail-text">{cardItem.description || '未填写'}</div>
            </section>
            <section className="sg-detail-section sg-detail-deps">
              <h3 className="sg-detail-label">依赖关系</h3>
              <div className="sg-dep-group">
                <div className="sg-dep-col-head">
                  <span className="sg-dep-col-title">{`上游 · ${upstream.length}`}</span>
                  <button type="button" className="sg-crumb-button sg-crumb-accent sg-dep-load" onClick={() => openNewCard('predecessor', cardItem.id)}>新建上游</button>
                </div>
                {upstream.length === 0 ? <div className="sg-empty-note">无上游，可以直接开始</div> : upstream.map(depRow)}
              </div>
              <div className="sg-dep-group">
                <div className="sg-dep-col-head">
                  <span className="sg-dep-col-title">{`下游 · ${downstream.length}`}</span>
                  <button type="button" className="sg-crumb-button sg-crumb-accent sg-dep-load" onClick={() => openNewCard('successor', cardItem.id)}>新建下游</button>
                </div>
                {downstream.length === 0 ? <div className="sg-empty-note">无下游</div> : downstream.map(depRow)}
              </div>
            </section>
            <section className="sg-detail-section sg-detail-notes">
              <div className="sg-section-head">
                <h3 className="sg-detail-label">{`Notes · ${(cardItem.notes ?? []).length}`}</h3>
                <button type="button" className="sg-crumb-button sg-crumb-accent sg-ml-auto" onClick={startNote}>写 note</button>
              </div>
              {noteRows(cardItem, current.notesDir) ?? <div className="sg-empty-note">还没有 note。决策与下一步写在这里，下次回来先读它。</div>}
            </section>
          </div>
        </div>
      </>
    )
  }

  function boardView() {
    const count = countCards(current)
    const noteList = noteRows(current, current.notesDir)
    if (current.error !== undefined) {
      return (
        <>
          <div className="sg-header">
            <div className="sg-header-row"><span className="sg-scope-title">{current.id}</span></div>
          </div>
          <div className="sg-body">
            <div className="sg-empty-box">
              <div className="sg-error-title">这个 scope 读取失败</div>
              <div>{current.error}</div>
            </div>
          </div>
        </>
      )
    }
    return (
      <>
        <div>{scopeHeader()}</div>
        <div ref={boardBodyRef} className="sg-body">
          {actionError ? <div className="sg-error-text">{actionError}</div> : null}
          {doctorBanner()}
          <div className={cx('sg-graph', graphView === 'status' && 'is-status')}>
            <div className="sg-section-head">
              <h3 className="sg-section-title">卡片图</h3>
              {count.review > 0 ? <span className="sg-meta is-attention">{`${count.review} 待确认`}</span> : null}
              <span className="sg-spacer" />
              <div className="sg-view-switch">
                <button type="button" className={cx('sg-view-tab', graphView === 'dag' && 'is-active')} onClick={() => switchGraphView('dag')}>依赖</button>
                <button type="button" className={cx('sg-view-tab', graphView === 'status' && 'is-active')} onClick={() => switchGraphView('status')}>状态</button>
              </div>
            </div>
            {graphView === 'dag' ? dagView() : statusView()}
          </div>
          {graphView === 'status' ? settledSection() : null}
          {cards.some(item => item.error !== undefined)
            ? (
              <div className="sg-section">
                <div className="sg-section-head"><h3 className="sg-section-title">读取异常的卡片</h3></div>
                <div className="sg-error-list">
                  {cards.filter(item => item.error !== undefined).map(item => (
                    <div key={item.id} className="sg-error-row">
                      <span className="sg-dep-id sg-no-shrink">{item.id}</span>
                      <span className="sg-error-text">{item.error}</span>
                    </div>
                  ))}
                </div>
              </div>
            )
            : null}
          {noteList === null ? null : (
            <div className="sg-section">
              <div className="sg-section-head">
                <span className="sg-section-title">{`Notes · ${count.notes}`}</span>
                <span className="sg-hint">点击打开正文</span>
              </div>
              {noteList}
            </div>
          )}
        </div>
      </>
    )
  }
  function collapsedBar() {
    return (
      <div className="sg-scope-bar">
        {liveScopes.map(scope => (
          <button
            key={scope.id}
            type="button"
            className={cx('sg-scope-chip', scope.id === current?.id && 'is-active')}
            onClick={() => { setSelectedScopeId(scope.id); setSelectedCardId(''); setView('board') }}
            title={`${scope.title || scope.id} · ${scopeCounts(scope)}`}
          >
            {statusDot(SCOPE_COLORS[scope.state] || 'var(--dsw-alias-label-tertiary)', 6)}
            {scope.title || scope.id}
            {countCards(scope).todo > 0 ? <span className="sg-scope-chip-meta">{`${countCards(scope).todo} 待办`}</span> : null}
          </button>
        ))}
        {archivedScopes.length === 0 ? null : (
          <button
            type="button"
            className="sg-scope-chip"
            onClick={() => { if (archivedScopes[0] !== undefined) { setSelectedScopeId(archivedScopes[0].id); setSelectedCardId(''); setView('board') } }}
          >
            {ICONS.archive(12)}
            {`已归档 ${archivedScopes.length}`}
          </button>
        )}
        <span className="sg-scope-bar-tools">
          <button type="button" className="sg-icon-button" title="新建 scope" aria-label="新建 scope" onClick={startNewScope}>{ICONS.plus(13)}</button>
          <button type="button" className="sg-icon-button" title="选择数据目录" aria-label="选择数据目录" onClick={chooseRoot}>{ICONS.folder(13)}</button>
          <button type="button" className="sg-icon-button" title="scope_doctor（全量）" aria-label="scope_doctor（全量）" onClick={() => runDoctor('all')}>{ICONS.doctor(13)}</button>
        </span>
      </div>
    )
  }

  function scopeCounts(scope) {
    const counts = countCards(scope)
    return `${counts.cards} 卡${counts.todo > 0 ? ` · ${counts.todo} 待办` : ''}`
  }

  function railView() {
    const globalDoctor = doctorReports.all ?? null
    const doctorErrors = globalDoctor !== null && (globalDoctor.errors ?? []).length > 0
    const doctorCount = globalDoctor === null ? 0 : (globalDoctor.errors ?? []).length + (globalDoctor.warnings ?? []).length
    return (
      <div className="sg-rail">
        <div className="sg-rail-header">
          <span className="sg-muted-2">{ICONS.network(14)}</span>
          <span className="sg-rail-title">Scope Graph</span>
          <span className="sg-spacer" />
          <button type="button" className="sg-rail-icon-button" title="选择数据目录" aria-label="选择数据目录" onClick={chooseRoot}>
            {ICONS.folder(13)}
          </button>
        </div>
        <button type="button" className="sg-root-path-button" onClick={chooseRoot} title={data.root ?? '选择数据目录'}>
          {ICONS.folder(12)}
          <span className="sg-root-path">{data.root ?? '未配置数据目录'}</span>
        </button>
        {data.root === undefined ? null : <div className="sg-group-label">活跃</div>}
        <div className="sg-rail-list">
          {liveScopes.map(scope => (
            <button
              key={scope.id}
              type="button"
              className={cx('sg-scope-item', scope.id === current?.id && 'is-active')}
              onClick={() => { setSelectedScopeId(scope.id); setSelectedCardId(''); setView('board') }}
            >
              <div className="sg-scope-item-row">
                {statusDot(SCOPE_COLORS[scope.state] || 'var(--dsw-alias-label-tertiary)', 6)}
                <span className="sg-scope-item-name">{scope.title || scope.id}</span>
              </div>
              <span className="sg-scope-item-meta">
                {`${SCOPE_LABELS[scope.state] || scope.state} · ${scopeCounts(scope)}`}
              </span>
            </button>
          ))}
        </div>
        {archivedScopes.length === 0 ? null : (
          <div className="sg-stack-2">
            <div className="sg-group-label">已归档</div>
            {archivedScopes.map(scope => (
              <button
                key={scope.id}
                type="button"
                className={cx('sg-scope-item', scope.id === current?.id && 'is-active')}
                onClick={() => { setSelectedScopeId(scope.id); setSelectedCardId(''); setView('board') }}
                title={scope.error !== undefined ? scope.error : (scope.title || scope.id)}
              >
                <div className="sg-scope-item-row">
                  {statusDot(scope.error !== undefined ? 'var(--dsw-alias-state-error-primary)' : 'var(--dsw-alias-label-tertiary)', 6)}
                  <span className="sg-scope-item-name sg-scope-item-name-idle">{scope.title || scope.id}</span>
                </div>
              </button>
            ))}
          </div>
        )}
        <div className="sg-spacer" />
        <div className="sg-rail-footer">
          <button type="button" className="sg-doctor-line" onClick={() => runDoctor('all')}>
            <span style={{ color: doctorErrors ? 'var(--dsw-alias-state-error-primary)' : 'var(--dsw-alias-label-tertiary)', display: 'inline-flex' }}>
              {ICONS.doctor(12)}
            </span>
            <span className="sg-doctor-line-label sg-muted">
              {globalDoctor === null ? 'scope_doctor' : `${doctorCount} 项问题`}
            </span>
            <span className="sg-muted-2">{ICONS.chevronRight(11)}</span>
          </button>
          <button type="button" className="sg-new-scope-button" onClick={startNewScope}>
            {ICONS.plus(12)}
            <span>新建 scope</span>
          </button>
        </div>
      </div>
    )
  }

  function rootDialog() {
    return (
      <div className="sg-overlay">
        <div className="sg-dialog">
          <div className="sg-dialog-title">
            <span className="sg-muted">{ICONS.doctor(14)}</span>
            <span className="sg-dialog-title-text">Scope Graph · 设置 root</span>
            <button type="button" className="sg-icon-button sg-icon-button-bare" aria-label="关闭" onClick={() => setRootDismissed(true)}>
              {ICONS.close(12)}
            </button>
          </div>
          <div className="sg-dialog-big-title">还没有选择数据目录</div>
          <div className="sg-dialog-text">scope、卡片与 notes 都以 YAML 与 Markdown 存在这个目录里。选好后随时可以在设置里改；不选则工具不可用，宿主照常启动。</div>
          <div className="sg-root-path-box">
            <span className="sg-muted-2 sg-no-shrink">{ICONS.folder(12)}</span>
            <span className="sg-root-path-text">未选择目录</span>
            <button type="button" className="sg-crumb-button sg-crumb-accent sg-no-shrink" onClick={chooseRoot}>浏览…</button>
          </div>
          <div className="sg-hint">纯本地，不联网</div>
          {actionError ? <div className="sg-error-text">{actionError}</div> : null}
          <div className="sg-dialog-actions">
            <button type="button" className="sg-button" onClick={() => setRootDismissed(true)}>取消</button>
            <button type="button" className="sg-button sg-button-primary" onClick={chooseRoot}>选择目录</button>
          </div>
        </div>
      </div>
    )
  }

  function rootState() {
    if (data.loading) {
      return (
        <div className="sg-body">
          <div className="sg-skeleton" style={{ width: '40%' }} />
          <div className="sg-skeleton" style={{ width: '70%' }} />
          <div className="sg-skeleton" style={{ width: '55%' }} />
        </div>
      )
    }
    if (data.ok === false && data.code === 'root-missing') {
      return (
        <div className="sg-body">
          <div className="sg-empty-box">
            <div className="sg-empty-title">还没有选择数据目录</div>
            <div>scope、卡片与 notes 都以 YAML 与 Markdown 存在这个目录里。选好后随时可以在设置里改；不选则工具不可用，宿主照常启动。</div>
            <button type="button" className="sg-button sg-button-primary" onClick={chooseRoot}>选择数据目录</button>
            {actionError ? <div className="sg-error-text">{actionError}</div> : null}
          </div>
        </div>
      )
    }
    if (data.ok === false) {
      return (
        <div className="sg-body">
          <div className="sg-empty-box">
            <div className="sg-error-title">读取失败</div>
            <div>{data.message || '未知错误'}</div>
            <button type="button" className="sg-button" onClick={() => setReloadKey(value => value + 1)}>重试</button>
          </div>
        </div>
      )
    }
    if (scopes.length === 0) {
      return (
        <div className="sg-body">
          <div className="sg-empty-box">
            <div className="sg-empty-title">root 目录里还没有 scope</div>
            <div>scope 是一组卡片与 notes 的集合，会跨会话保留。</div>
            <button type="button" className="sg-button sg-button-primary" onClick={startNewScope}>新建 scope</button>
          </div>
        </div>
      )
    }
    return null
  }

  function renderDialog() {
    if (dialog === null) return null
    const close = () => { if (dialog.kind !== 'confirm') setDraft({}); setDialog(null) }
    const titleRow = (text, caption) => (
      <div className="sg-dialog-head">
        <div className="sg-dialog-title">
          <span className="sg-dialog-title-text">{text}</span>
          <button type="button" className="sg-icon-button sg-icon-button-bare" aria-label="关闭" onClick={close}>
            {ICONS.close(12)}
          </button>
        </div>
        {caption ? <p className="sg-dialog-caption">{caption}</p> : null}
      </div>
    )
    let content = null
    if (dialog.kind === 'confirm') {
      content = (
        <div className="sg-dialog">
          <div className="sg-dialog-title"><span className="sg-dialog-title-text">{dialog.title}</span></div>
          <div className="sg-dialog-text">{dialog.message}</div>
          <div className="sg-dialog-actions">
            <button type="button" className="sg-button" onClick={close}>取消</button>
            <button
              type="button"
              className={cx('sg-button', dialog.danger ? 'is-danger' : 'is-primary')}
              disabled={busy}
              onClick={async () => { const run = dialog.run; setDialog(null); await run() }}
            >
              {dialog.confirmLabel}
            </button>
          </div>
        </div>
      )
    } else if (dialog.kind === 'newScope') {
      content = (
        <div className="sg-dialog">
          {titleRow('新建 scope')}
          <div className="sg-field">
            <span className="sg-field-label">id</span>
            <input className="sg-input" placeholder="如 auth-refactor" value={draft.scopeId ?? ''} onChange={event => setDraft({ ...draft, scopeId: event.target.value })} />
          </div>
          <div className="sg-field">
            <span className="sg-field-label">标题</span>
            <input className="sg-input" placeholder="如 登录模块重构" value={draft.scopeTitle ?? ''} onChange={event => setDraft({ ...draft, scopeTitle: event.target.value })} />
          </div>
          {actionError ? <div className="sg-error-text">{actionError}</div> : null}
          <div className="sg-dialog-actions">
            <button type="button" className="sg-button" onClick={close}>取消</button>
            <button type="button" className="sg-button sg-button-primary" disabled={busy} onClick={submitNewScope}>创建</button>
          </div>
        </div>
      )
    } else if (dialog.kind === 'editCard') {
      content = (
        <div className="sg-dialog">
          {titleRow('编辑卡片', 'id 不可修改')}
          <div className="sg-field">
            <span className="sg-field-label">id</span>
            <div className="sg-static-field">{dialog.anchorId}</div>
          </div>
          <div className="sg-field">
            <span className="sg-field-label">标题</span>
            <input className="sg-input" value={draft.editCardTitle ?? ''} onChange={event => setDraft({ ...draft, editCardTitle: event.target.value })} />
          </div>
          <div className="sg-field">
            <span className="sg-field-label">描述</span>
            <textarea className="sg-textarea" value={draft.editCardDescription ?? ''} onChange={event => setDraft({ ...draft, editCardDescription: event.target.value })} />
          </div>
          {actionError ? <div className="sg-error-text">{actionError}</div> : null}
          <div className="sg-dialog-actions">
            <button type="button" className="sg-button" onClick={close}>取消</button>
            <button type="button" className="sg-button sg-button-primary" disabled={busy} onClick={submitEditCard}>保存</button>
          </div>
        </div>
      )
    } else if (dialog.kind === 'newCard') {
      const relation = dialog.relation ?? 'root'
      const anchor = cards.find(item => item.id === dialog.anchorId)
      const anchorLabel = anchor?.title || anchor?.id || '当前卡'
      const dialogTitle = relation === 'predecessor' ? '新建上游卡片' : relation === 'successor' ? '新建下游卡片' : '新建卡片'
      const dialogCaption = relation === 'predecessor'
        ? `新建一张排在「${anchorLabel}」之前的卡；「${anchorLabel}」会依赖它。`
        : relation === 'successor'
          ? `新建一张依赖「${anchorLabel}」的卡；「${anchorLabel}」完成后它才能开始。`
          : '新建一张没有依赖的卡，直接放进卡片图。'
      content = (
        <div className="sg-dialog">
          {titleRow(dialogTitle, dialogCaption)}
          <div className="sg-field">
            <span className="sg-field-label">id</span>
            <input className="sg-input" placeholder="如 refresh-extract" value={draft.cardId ?? ''} onChange={event => setDraft({ ...draft, cardId: event.target.value })} />
          </div>
          <div className="sg-field">
            <span className="sg-field-label">标题</span>
            <input className="sg-input" value={draft.cardTitle ?? ''} onChange={event => setDraft({ ...draft, cardTitle: event.target.value })} />
          </div>
          <div className="sg-field">
            <span className="sg-field-label">描述（可选）</span>
            <textarea className="sg-textarea" value={draft.cardDescription ?? ''} onChange={event => setDraft({ ...draft, cardDescription: event.target.value })} />
          </div>
          <div className="sg-field">
            <span className="sg-field-label">依赖卡 id（逗号分隔）</span>
            <input className="sg-input" value={draft.cardDeps ?? ''} onChange={event => setDraft({ ...draft, cardDeps: event.target.value })} />
          </div>
          {actionError ? <div className="sg-error-text">{actionError}</div> : null}
          <div className="sg-dialog-actions">
            <button type="button" className="sg-button" onClick={close}>取消</button>
            <button type="button" className="sg-button sg-button-primary" disabled={busy} onClick={submitNewCard}>创建</button>
          </div>
        </div>
      )
    } else if (dialog.kind === 'note') {
      const owner = view === 'detail' && card !== undefined ? `卡片 ${card.id}` : `scope ${current?.id ?? ''}`
      content = (
        <div className="sg-dialog">
          {titleRow('写 note', owner)}
          <div className="sg-field">
            <span className="sg-field-label">文件名（.md）</span>
            <input className="sg-input" placeholder="如 decision.md" value={draft.noteFile ?? ''} onChange={event => setDraft({ ...draft, noteFile: event.target.value })} />
          </div>
          <div className="sg-field">
            <span className="sg-field-label">一句话索引（可选）</span>
            <input className="sg-input" value={draft.noteSummary ?? ''} onChange={event => setDraft({ ...draft, noteSummary: event.target.value })} />
          </div>
          <div className="sg-field">
            <span className="sg-field-label">正文（Markdown）</span>
            <textarea className="sg-textarea" value={draft.noteContent ?? ''} onChange={event => setDraft({ ...draft, noteContent: event.target.value })} />
          </div>
          {actionError ? <div className="sg-error-text">{actionError}</div> : null}
          <div className="sg-dialog-actions">
            <button type="button" className="sg-button" onClick={close}>取消</button>
            <button type="button" className="sg-button sg-button-primary" disabled={busy} onClick={submitNote}>保存</button>
          </div>
        </div>
      )
    }
    return (
      <div className="sg-overlay" onMouseDown={event => { if (event.target === event.currentTarget) close() }}>
        {content}
      </div>
    )
  }

  const missing = rootState()
  if (missing !== null) {
    return (
      <div ref={rootRef} className="sg-root">
        <div className="sg-rail">
          <div className="sg-rail-header">
            <span className="sg-muted">{ICONS.folder(15)}</span>
            <span className="sg-rail-title">Scope Graph</span>
            <span className="sg-spacer" />
            <button type="button" className="sg-rail-icon-button" aria-label="选择数据目录" onClick={chooseRoot}>
              {ICONS.folder(13)}
            </button>
          </div>
        </div>
        <div className="sg-main">{missing}</div>
        {dialog === null ? null : renderDialog()}
        {data.ok === false && data.code === 'root-missing' && rootDismissed !== true ? rootDialog() : null}
      </div>
    )
  }

  const body = view === 'detail' && card !== undefined ? detailView(card) : boardView()
  return (
    <div ref={rootRef} className="sg-root">
      {collapsed || data.loading ? null : railView()}
      <div className="sg-main">
        {collapsed ? collapsedBar() : null}
        {body}
      </div>
      {dialog !== null ? renderDialog() : null}
    </div>
  )
}


/** 注入插件样式表；重复激活时复用同一个 <style>，卸载时移除。 */
function injectStyles() {
  if (typeof document === 'undefined') return () => {}
  if (document.getElementById(STYLE_ID) !== null) return () => {}
  const element = document.createElement('style')
  element.id = STYLE_ID
  element.dataset.scopeGraph = ''
  element.textContent = `${flowCss}\n${appCss}`
  document.head.append(element)
  return () => element.remove()
}

export const inject = ['slots']

export function apply(ctx) {
  ctx.effect(() => injectStyles(), 'dsh-scope-graph: styles')
  ctx.effect(() => ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
    name: 'sidebar.panellist',
    id: PANEL_ID,
    order: SIDEBAR_ORDER,
    label: () => PANEL_TITLE,
  }, PanelIcon)), 'dsh-scope-graph: 侧栏条目')
  ctx.effect(() => ctx.slots.inject('main', () => ctx.slots.register({
    name: 'main',
    key: PANEL_ID,
    inject: () => ({ ctx }),
  }, ScopeBoard)), 'dsh-scope-graph: 主面板')
}