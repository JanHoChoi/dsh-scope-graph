import React from 'react'
import appCss from './app.css'
import { groupCards, withDependency } from './graph.js'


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
const CARD = { width: 170, height: 118, lane: 188, laneGap: 28, cardGap: 32, pad: 9, head: 22, tile: 88, minHeight: 200 }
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
  'chevron-down': ['m6 9 6 6 6-6'],
  'chevron-left': ['m15 18-6-6 6-6'],
  'chevron-right': ['m9 18 6-6-6-6'],
  folder: ['M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z'],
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
  trash: size => svgIcon(size, ICON_PATHS.trash),
  archive: size => svgIcon(size, ICON_PATHS.archive),
  pause: size => svgIcon(size, ICON_PATHS.pause),
  play: size => svgIcon(size, ICON_PATHS.play),
}

function pill(text, color, options = {}) {
  const solid = options.solid === true
  return (
    <span
      className="sg-pill"
      style={{
        color,
        border: `1px solid ${muted(color, solid ? 40 : 55)}`,
        background: solid ? muted(color, 14) : 'transparent',
      }}
      title={options.title}
    >
      {options.dot === true ? <span className="sg-pill-dot" style={{ background: color }} /> : null}
      {text}
    </span>
  )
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

function layoutGraph(cards) {
  const byId = new Map(cards.map(card => [card.id, card]))
  const memo = new Map()
  const levelOf = (id, seen) => {
    if (memo.has(id)) return memo.get(id)
    if (seen.has(id)) return 0
    seen.add(id)
    const card = byId.get(id)
    if (card === undefined) return 0
    const deps = (card['depends-on'] ?? []).filter(dep => byId.has(dep))
    const level = deps.length === 0 ? 0 : Math.max(...deps.map(dep => levelOf(dep, new Set(seen)))) + 1
    memo.set(id, level)
    return level
  }
  const groups = new Map()
  for (const card of cards) {
    const level = levelOf(card.id, new Set())
    if (!groups.has(level)) groups.set(level, [])
    groups.get(level).push(card)
  }
  const levels = [...groups.keys()].sort((left, right) => left - right)
  if (levels.length === 0) return { width: 0, height: 0, lanes: [], placements: [], edges: [] }
  const rows = Math.max(...levels.map(level => groups.get(level).length))
  const cardsHeight = rows * CARD.height + Math.max(0, rows - 1) * CARD.cardGap
  const lastLaneCards = groups.get(levels[levels.length - 1]).length
  const lastLaneHeight = CARD.pad + CARD.head + lastLaneCards * CARD.height
    + Math.max(0, lastLaneCards - 1) * CARD.cardGap + CARD.cardGap + CARD.tile + CARD.pad
  const height = Math.max(
    CARD.minHeight,
    CARD.pad + CARD.head + cardsHeight + CARD.pad,
    CARD.pad + CARD.head + cardsHeight + CARD.cardGap + CARD.tile + CARD.pad,
    lastLaneHeight,
  )
  const width = levels.length * CARD.lane + Math.max(0, levels.length - 1) * CARD.laneGap
  const placements = []
  const lanes = []
  for (const level of levels) {
    const items = groups.get(level)
    const laneX = level * (CARD.lane + CARD.laneGap)
    lanes.push({ level, x: laneX, count: items.length })
    items.forEach((card, index) => {
      placements.push({
        card,
        level,
        x: laneX + CARD.pad,
        y: CARD.pad + CARD.head + index * (CARD.height + CARD.cardGap),
      })
    })
  }
  const positionById = new Map(placements.map(placement => [placement.card.id, placement]))
  const edges = []
  for (const placement of placements) {
    for (const dep of placement.card['depends-on'] ?? []) {
      const source = positionById.get(dep)
      if (source === undefined) continue
      const x1 = source.x + CARD.width
      const y1 = source.y + CARD.height / 2
      const x2 = placement.x
      const y2 = placement.y + CARD.height / 2
      const bend = Math.max(23, (x2 - x1) / 2)
      edges.push({
        key: `${dep}->${placement.card.id}`,
        source: dep,
        target: placement.card.id,
        d: `M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}`,
      })
    }
  }
  return { width, height, lanes, placements, edges }
}

const STATUS_COLORS = {
  ready: 'var(--dsw-alias-state-success-primary)',
  doing: 'var(--dsw-alias-state-business-primary)',
  blocked: 'var(--dsw-alias-state-warn-primary)',
}

let rememberedGraphView = 'dag'

function CardActions({ cardId, onPredecessor, onSuccessor }) {
  const stop = handler => event => {
    event.stopPropagation()
    handler(cardId)
  }
  return (
    <div className="sg-card-actions">
      <button type="button" className="sg-card-action" title="新建前置卡片" onClick={stop(onPredecessor)}>
        {ICONS.plus(10)}
        <span>前置</span>
      </button>
      <button type="button" className="sg-card-action" title="新建后置卡片" onClick={stop(onSuccessor)}>
        {ICONS.plus(10)}
        <span>后置</span>
      </button>
    </div>
  )
}

function CardNode({ placement, selected, settled, onOpen, onHover, onFocusChange, onPredecessor, onSuccessor }) {
  const card = placement.card
  const color = CARD_COLORS[card.state] ?? 'var(--dsw-alias-label-tertiary)'
  const title = card.title || card.id
  const tooltip = typeof card.goal === 'string' && card.goal !== '' && card.goal !== card.title
    ? `${title}\n${card.goal}`
    : title
  return (
    <div
      className="sg-card-wrap"
      style={{ left: placement.x, top: placement.y }}
      onMouseEnter={() => onHover(card.id)}
      onMouseLeave={() => onHover('')}
    >
      <div
        className={cx('sg-card', selected && 'is-selected', settled && 'is-settled')}
        role="button"
        tabIndex={0}
        aria-label={`${card.id}，${CARD_LABELS[card.state] || card.state}`}
        title={tooltip}
        onClick={() => onOpen(card.id)}
        onFocus={() => onFocusChange(card.id)}
        onBlur={() => onFocusChange('')}
        onKeyDown={event => {
          if (event.key !== 'Enter' && event.key !== ' ') return
          event.preventDefault()
          onOpen(card.id)
        }}
      >
        <div className="sg-card-top">
          <span className="sg-card-id">{card.id}</span>
          {statusDot(color, 5)}
          <span className="sg-card-state" style={{ color }}>{CARD_LABELS[card.state] || card.state}</span>
        </div>
        <div className="sg-card-title">{title}</div>
        {card.goal ? <div className="sg-card-goal">{card.goal}</div> : null}
      </div>
      {settled ? null : <CardActions cardId={card.id} onPredecessor={onPredecessor} onSuccessor={onSuccessor} />}
    </div>
  )
}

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
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState('')
  const [doctorReports, setDoctorReports] = useState({})
  const [doctorView, setDoctorView] = useState('')
  const [dialog, setDialog] = useState(null)
  const [expandedDepId, setExpandedDepId] = useState('')
  const [draft, setDraft] = useState({})
  const [width, setWidth] = useState(0)
  const [settledOpen, setSettledOpen] = useState(false)
  const [rootDismissed, setRootDismissed] = useState(false)
  const rootRef = useRef(null)
  const boardBodyRef = useRef(null)
  const savedScrollTop = useRef(0)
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
    const created = await call('scope_create', { id, title: title, goal: (draft.scopeGoal ?? '').trim() || title })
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
      goal: (draft.cardGoal ?? '').trim() || title,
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

  function dagView() {
    const allCards = cards.filter(item => item.error === undefined)
    if (allCards.length === 0) {
      return (
        <div className="sg-empty-box">
          <span>这个 scope 还没有卡片。</span>
          <button type="button" className="sg-button sg-button-primary" onClick={() => openNewCard('root')}>新建卡片</button>
        </div>
      )
    }
    const layout = layoutGraph(allCards)
    const highlight = hoveredCardId || selectedCardId || focusedCardId
    return (
      <div className="sg-graph-scroll">
        <div className="sg-graph-canvas" style={{ width: layout.width, height: layout.height + 30 }}>
          <svg
            className="sg-edge-layer"
            width={layout.width}
            height={layout.height}
            viewBox={`0 0 ${layout.width} ${layout.height}`}
          >
            {layout.edges.map(edge => (
              <path
                key={edge.key}
                d={edge.d}
                fill="none"
                stroke={highlight !== '' && (edge.source === highlight || edge.target === highlight)
                  ? ACCENT
                  : mix('var(--dsw-alias-label-tertiary)', 55, 'transparent')}
                strokeWidth={highlight !== '' && (edge.source === highlight || edge.target === highlight) ? 1.5 : 1}
              />
            ))}
          </svg>
          {layout.placements.map(placement => (
            <CardNode
              key={placement.card.id}
              placement={placement}
              selected={placement.card.id === selectedCardId}
              settled={placement.card.state === 'done' || placement.card.state === 'dropped'}
              onOpen={openCard}
              onHover={setHoveredCardId}
              onFocusChange={setFocusedCardId}
              onPredecessor={cardId => openNewCard('predecessor', cardId)}
              onSuccessor={cardId => openNewCard('successor', cardId)}
            />
          ))}
        </div>
      </div>
    )
  }

  function statusView() {
    const activeCards = cards.filter(item => item.error === undefined && (item.state === 'todo' || item.state === 'doing' || item.state === 'review'))
    if (activeCards.length === 0) {
      return (
        <div className="sg-empty-box">
          <span>这个 scope 还没有活跃卡片。</span>
          <button type="button" className="sg-button sg-button-primary" onClick={() => openNewCard('root')}>新建卡片</button>
        </div>
      )
    }
    const groups = groupCards(activeCards)
    const columns = [
      { key: 'ready', title: '可开始', color: STATUS_COLORS.ready, items: groups.ready },
      { key: 'doing', title: '进行中', color: STATUS_COLORS.doing, items: groups.doing },
      { key: 'blocked', title: '等待前置', color: STATUS_COLORS.blocked, items: groups.blocked },
    ]
    const upstreamOf = card => (card['depends-on'] ?? []).find(dep => {
      const upstream = cards.find(item => item.id === dep)
      return upstream !== undefined && upstream.state !== 'done'
    })
    return (
      <div className="sg-status-groups">
        {columns.map(column => (
          <div key={column.key} className="sg-status-group">
            <div className="sg-status-head">
              {statusDot(column.color, 6)}
              <span className="sg-status-title">{column.title}</span>
              <span className="sg-status-count">{column.items.length}</span>
            </div>
            {column.items.length === 0
              ? <div className="sg-hint">没有卡片</div>
              : column.items.map(item => {
                const color = CARD_COLORS[item.state] ?? 'var(--dsw-alias-label-tertiary)'
                const waiting = upstreamOf(item)
                const meta = column.key === 'blocked'
                  ? `等待 ${waiting ?? '前置'} 完成`
                  : column.key === 'doing'
                    ? `${(item['depends-on'] ?? []).length} 个前置已完成，正在推进`
                    : '无未完成前置，可直接开始'
                return (
                  <div key={item.id} className="sg-card-wrap sg-card-wrap-static">
                    <div
                      className="sg-mini-card"
                      role="button"
                      tabIndex={0}
                      onClick={() => openCard(item.id)}
                      onKeyDown={event => {
                        if (event.key !== 'Enter' && event.key !== ' ') return
                        event.preventDefault()
                        openCard(item.id)
                      }}
                    >
                      <div className="sg-mini-top">
                        <span className="sg-mini-id">{item.id}</span>
                        <span className="sg-mini-state" style={{ color }}>{statusDot(color, 5)}{CARD_LABELS[item.state] || item.state}</span>
                      </div>
                      <div className="sg-mini-title">{item.title || item.id}</div>
                      <div className="sg-mini-meta">{meta}</div>
                    </div>
                    <CardActions
                      cardId={item.id}
                      onPredecessor={cardId => openNewCard('predecessor', cardId)}
                      onSuccessor={cardId => openNewCard('successor', cardId)}
                    />
                  </div>
                )
              })}
          </div>
        ))}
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
        <button type="button" className="sg-settled-row" onClick={() => setSettledOpen(value => !value)}>
          <span className="sg-muted-2">{ICONS.check(12)}</span>
          <span className="sg-grow sg-muted">{`已完结 · ${settledCards.length}`}</span>
          <span className="sg-hint">{settledOpen ? '收起' : '展开'}</span>
        </button>
        {settledOpen
          ? (
            <div className="sg-stack">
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
          <span className="sg-scope-title">{current.title || current.id}</span>
          {current.archived === true
            ? pill('archived', 'var(--dsw-alias-label-tertiary)', { solid: true, dot: true })
            : pill(SCOPE_LABELS[current.state] || current.state, SCOPE_COLORS[current.state] || 'var(--dsw-alias-label-tertiary)', { solid: true, dot: true })}
          <span className="sg-spacer" />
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
          {current.archived === true ? null : scopeActionButton({
            label: '归档 scope',
            title: busy === true ? '操作进行中' : (canArchive ? '把 scope 目录移到 archived/' : archiveReason),
            icon: ICONS.archive,
            disabled: busy || !canArchive,
            onClick: archiveScope,
          })}
          {current.archived === true ? scopeActionButton({
            label: '删除 scope',
            title: busy === true ? '操作进行中' : '永久删除该 scope 及其卡片与 notes',
            icon: ICONS.trash,
            danger: true,
            disabled: busy,
            onClick: removeScope,
          }) : null}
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
        {current.goal ? <div className="sg-goal">{current.goal}</div> : null}
        <div className="sg-meta-row">
          {current.created ? metaText(formatDate(current.created)) : null}
          {metaText(`${counts.cards} 张卡 · ${counts.done} 已完成`)}
          {counts.review > 0 ? metaText(`${counts.review} 待确认`) : null}
          {metaText(`${counts.notes} 条 note`)}
          <span className="sg-spacer" />
          <button type="button" className="sg-button" onClick={startNote}>写 note</button>
          <button type="button" className="sg-button sg-button-primary" onClick={() => openNewCard('root')}>+ 新建卡片</button>
        </div>
      </div>
    )
  }

  function detailView(cardItem) {
    const upstream = cards.filter(item => item.error === undefined && (cardItem['depends-on'] ?? []).includes(item.id))
    const downstream = cards.filter(item => item.error === undefined && (item['depends-on'] ?? []).includes(cardItem.id))
    const criteria = cardItem['done-criteria'] ?? []
    const blockedDownstream = downstream.filter(item => item.state !== 'done' && item.state !== 'dropped')
    const openUpstream = upstream.filter(item => item.state !== 'done').length
    const cardStateLabel = CARD_LABELS[cardItem.state] || cardItem.state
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
              <div className="sg-hint">目标</div>
              <div className="sg-dep-goal">{item.goal || '未填写'}</div>
              <div className="sg-row-tight">
                <span className="sg-hint">{`验收 ${(item['done-criteria'] ?? []).length} 条 · ${(item.notes ?? []).length} 条 note`}</span>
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
    return (
      <>
        <div className="sg-detail-top">
          <div className="sg-breadcrumb">
            <button type="button" className="sg-crumb-button sg-crumb-inline" onClick={backToBoard}>
              <span className="sg-inline">{ICONS.back(12)}</span>
              <span>{`${current.title || current.id} / 卡片图`}</span>
            </button>
            <span>/</span>
            <span>卡片详情</span>
          </div>
          <div className="sg-detail-title-row">
            <span className="sg-detail-title">{cardItem.title || cardItem.id}</span>
            <span className="sg-state-line" style={{ color: CARD_COLORS[cardItem.state] || 'var(--dsw-alias-label-tertiary)' }}>
              {statusDot(CARD_COLORS[cardItem.state] || 'var(--dsw-alias-label-tertiary)', 6)}
              {cardStateLabel}
            </span>
            <span className="sg-spacer" />
            {scopeActionButton({
              label: cardItem.state === 'dropped' ? '恢复' : '开始',
              title: busy === true ? '操作进行中' : (cardItem.state === 'dropped' ? '把卡片状态恢复为 todo' : (canStart ? '把卡片状态设为 doing' : startReason)),
              icon: ICONS.play,
              disabled: busy || (cardItem.state !== 'dropped' && !canStart),
              onClick: () => updateCardState(cardItem.state === 'dropped' ? 'todo' : 'doing'),
            })}
            {scopeActionButton({
              label: cardItem.state === 'review' ? '确认完成' : '标记完成',
              title: busy === true ? '操作进行中' : (canComplete ? (cardItem.state === 'review' ? '确认完成，把卡片状态设为 done' : '把卡片状态设为 done') : `当前状态为「${cardStateLabel}」，不能标记完成`),
              icon: ICONS.check,
              disabled: busy || !canComplete,
              onClick: () => updateCardState('done'),
            })}
            {scopeActionButton({
              label: '丢弃卡片',
              title: busy === true ? '操作进行中' : (canDrop ? '把卡片状态设为 dropped' : dropReason),
              icon: ICONS.trash,
              disabled: busy || !canDrop,
              onClick: () => updateCardState('dropped'),
            })}
          </div>
          <div className="sg-meta-row">
            <span className="sg-file-chip">{cardItem.id}</span>
            {metaText(`验收 ${criteria.length} 条`)}
            {metaText(`${(cardItem.notes ?? []).length} 条 note`)}
            {metaText(`上游 ${upstream.length} · 下游 ${downstream.length}`)}
          </div>
        </div>
        <div className="sg-detail-body">
          <div className="sg-detail-section">
            <div className="sg-detail-label">目标</div>
            <div className="sg-detail-text">{cardItem.goal || '未填写'}</div>
          </div>
          <div className="sg-detail-section">
            <div className="sg-detail-label">验收标准</div>
            {criteria.length === 0
              ? <div className="sg-hint">没有验收标准。</div>
              : criteria.map((criterion, index) => (
                <div key={index} className="sg-dep-row sg-dep-row-tight">
                  <span className="sg-tiny-dot" />
                  <span className="sg-detail-text">{criterion}</span>
                </div>
              ))}
          </div>
          <div className="sg-detail-section">
            <div className="sg-detail-label">依赖关系</div>
            <div className="sg-deps">
              <div className="sg-dep-col">
                <div className="sg-hint">{`上游 · ${upstream.length}`}</div>
                {upstream.length === 0 ? <div className="sg-hint">无上游</div> : upstream.map(depRow)}
              </div>
              <div className="sg-dep-col">
                <div className="sg-hint">{`下游 · ${downstream.length}`}</div>
                {downstream.length === 0 ? <div className="sg-hint">无下游</div> : downstream.map(depRow)}
              </div>
            </div>
          </div>
          <div className="sg-detail-section">
            <div className="sg-section-head">
              <span className="sg-detail-label">{`Notes · ${(cardItem.notes ?? []).length}`}</span>
              <button type="button" className="sg-crumb-button sg-ml-auto" onClick={startNote}>+ 写 note</button>
            </div>
            {noteRows(cardItem, current.notesDir) ?? <div className="sg-hint">还没有 note。</div>}
          </div>
        </div>
        <div className="sg-action-bar">
          {actionError ? <span className="sg-error-text">{actionError}</span> : null}
          <span className="sg-spacer" />
          <button type="button" className="sg-button" onClick={startNote}>写 note</button>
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
          <div className="sg-section">
            <div className="sg-section-head">
              <span className="sg-section-title">卡片图</span>
              <span className="sg-hint">{graphView === 'dag' ? '按依赖关系排列' : '按依赖派生状态分组'}</span>
              {count.review > 0 ? <span className="sg-hint">{`${count.review} 张待确认`}</span> : null}
              <span className="sg-spacer" />
              <div className="sg-view-switch">
                <button type="button" className={cx('sg-view-tab', graphView === 'dag' && 'is-active')} onClick={() => switchGraphView('dag')}>DAG</button>
                <button type="button" className={cx('sg-view-tab', graphView === 'status' && 'is-active')} onClick={() => switchGraphView('status')}>状态</button>
              </div>
            </div>
            {graphView === 'dag' ? dagView() : statusView()}
          </div>
          {graphView === 'status' ? settledSection() : null}
          {cards.some(item => item.error !== undefined)
            ? (
              <div className="sg-section">
                <div className="sg-section-head"><span className="sg-section-title">读取异常的卡片</span></div>
                {cards.filter(item => item.error !== undefined).map(item => (
                  <div key={item.id} className="sg-error-text sg-mono">{`${item.id}：${item.error}`}</div>
                ))}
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
          >
            {statusDot(SCOPE_COLORS[scope.state] || 'var(--dsw-alias-label-tertiary)', 6)}
            {scope.title || scope.id}
          </button>
        ))}
        {archivedScopes.length === 0 ? null : (
          <button
            type="button"
            className="sg-scope-chip"
            onClick={() => { if (archivedScopes[0] !== undefined) { setSelectedScopeId(archivedScopes[0].id); setSelectedCardId(''); setView('board') } }}
          >
            {`已归档 ${archivedScopes.length}`}
          </button>
        )}
        <button type="button" className="sg-scope-chip" onClick={startNewScope}>＋ 新建 scope</button>
        <span className="sg-spacer" />
        <button type="button" className="sg-icon-button" title="选择数据目录" onClick={chooseRoot}>{ICONS.folder(13)}</button>
        <button type="button" className="sg-icon-button" title="scope_doctor（全量）" onClick={() => runDoctor('all')}>{ICONS.doctor(13)}</button>
      </div>
    )
  }

  function railView() {
    const globalDoctor = doctorReports.all ?? null
    const doctorErrors = globalDoctor !== null && (globalDoctor.errors ?? []).length > 0
    return (
      <div className="sg-rail">
        <div className="sg-rail-header">
          <span className="sg-muted">{ICONS.folder(15)}</span>
          <span className="sg-rail-title">Scope Graph</span>
          <span className="sg-spacer" />
          <button type="button" className="sg-rail-icon-button" title="选择数据目录" aria-label="选择数据目录" onClick={chooseRoot}>
            {ICONS.folder(13)}
          </button>
        </div>
        <button type="button" className="sg-root-chip" onClick={chooseRoot} title={data.root ?? '选择数据目录'}>
          <span className="sg-muted-2">{ICONS.folder(12)}</span>
          <span className="sg-root-path">{data.root ?? '未配置'}</span>
          <span className="sg-tiny-dot sg-tiny-dot-success" />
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
                {`${SCOPE_LABELS[scope.state] || scope.state} · ${countCards(scope).cards} 卡 · ${countCards(scope).todo} 待办`}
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
        <button type="button" className={cx('sg-doctor-card', doctorErrors && 'has-errors')} onClick={() => runDoctor('all')}>
          <span
            className="sg-doctor-sub"
            style={{ color: doctorErrors ? 'var(--dsw-alias-state-error-primary)' : 'var(--dsw-alias-label-secondary)' }}
          >
            {ICONS.doctor(12)}
            {globalDoctor === null
              ? 'scope_doctor'
              : `${(globalDoctor.errors ?? []).length + (globalDoctor.warnings ?? []).length} 项问题`}
          </span>
          <span className="sg-hint">{globalDoctor === null ? '运行全量校验' : '查看文件路径'}</span>
        </button>
        <div className="sg-rail-footer">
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
      <div className="sg-dialog-title">
        <span className="sg-dialog-title-text">{text}</span>
        {caption ? <span className="sg-hint">{caption}</span> : null}
        <button type="button" className="sg-icon-button sg-icon-button-bare" aria-label="关闭" onClick={close}>
          {ICONS.close(12)}
        </button>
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
          <div className="sg-field">
            <span className="sg-field-label">目标（可选）</span>
            <input className="sg-input" value={draft.scopeGoal ?? ''} onChange={event => setDraft({ ...draft, scopeGoal: event.target.value })} />
          </div>
          {actionError ? <div className="sg-error-text">{actionError}</div> : null}
          <div className="sg-dialog-actions">
            <button type="button" className="sg-button" onClick={close}>取消</button>
            <button type="button" className="sg-button sg-button-primary" disabled={busy} onClick={submitNewScope}>创建</button>
          </div>
        </div>
      )
    } else if (dialog.kind === 'newCard') {
      const relation = dialog.relation ?? 'root'
      const anchor = cards.find(item => item.id === dialog.anchorId)
      const anchorLabel = anchor?.title || anchor?.id || '当前卡'
      const dialogTitle = relation === 'predecessor' ? '新建前置卡片' : relation === 'successor' ? '新建后置卡片' : '新建卡片'
      const dialogCaption = relation === 'predecessor'
        ? `建一张「${anchorLabel}」依赖的卡；它会排在这张卡之前`
        : relation === 'successor'
          ? `建一张依赖「${anchorLabel}」的卡；这张卡完成后才能开始`
          : '无依赖，直接放进卡片图'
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
            <span className="sg-field-label">目标（可选）</span>
            <input className="sg-input" value={draft.cardGoal ?? ''} onChange={event => setDraft({ ...draft, cardGoal: event.target.value })} />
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
  element.textContent = appCss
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
