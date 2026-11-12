window.__ModuleLoader__.load({
  id: 'dsh-scope-graph',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useEffect, useState } = React

    const COLORS = {
      active: 'var(--dsw-alias-brand-primary)',
      paused: 'var(--dsw-alias-state-warn-primary)',
      done: 'var(--dsw-alias-state-success-primary)',
      abandoned: 'var(--dsw-alias-state-idle-primary)',
      archived: 'var(--dsw-alias-label-secondary)',
      todo: 'var(--dsw-alias-state-idle-primary)',
      doing: 'var(--dsw-alias-brand-primary)',
      review: 'var(--dsw-alias-state-warn-primary)',
      dropped: 'var(--dsw-alias-state-error-primary)',
    }

    const STATE_LABELS = {
      todo: '待办',
      doing: '进行中',
      review: '待确认',
      done: '已完成',
      dropped: '已丢弃',
      archived: '已归档',
    }

    const NODE = { width: 204, height: 126, gapX: 32, gapY: 20, pad: 18 }

    const styles = {
      root: {
        display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0,
        color: 'var(--dsw-alias-label-primary)',
        background: 'var(--dsw-specific-sidebar-fill, var(--dsw-alias-bg-base))',
        fontSize: 12,
      },
      header: {
        display: 'flex', alignItems: 'center', gap: 6, padding: '8px 10px',
        borderBottom: '1px solid var(--dsw-alias-border-l1)', flex: '0 0 auto', flexWrap: 'wrap',
      },
      title: { fontWeight: 600, fontSize: 13, flex: '1 1 auto' },
      button: {
        border: '1px solid var(--dsw-alias-border-l2)', background: 'transparent',
        color: 'var(--dsw-alias-label-secondary)', borderRadius: 6,
        padding: '2px 8px', cursor: 'pointer', fontSize: 11,
      },
      primary: {
        border: '1px solid var(--dsw-alias-brand-primary)', background: 'transparent',
        color: 'var(--dsw-alias-brand-primary)', borderRadius: 6,
        padding: '2px 8px', cursor: 'pointer', fontSize: 11,
      },
      body: { overflow: 'auto', flex: '1 1 auto', padding: 8 },
      scopeBar: { display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 8 },
      scopeChip: {
        border: '1px solid var(--dsw-alias-border-l2)', borderRadius: 999,
        padding: '1px 8px', cursor: 'pointer', fontSize: 11, background: 'transparent',
        color: 'var(--dsw-alias-label-secondary)',
      },
      scopeChipActive: {
        border: '1px solid var(--dsw-alias-brand-primary)', borderRadius: 999,
        padding: '1px 8px', cursor: 'pointer', fontSize: 11, background: 'transparent',
        color: 'var(--dsw-alias-brand-primary)',
      },
      panel: {
        border: '1px solid var(--dsw-alias-border-l1)', borderRadius: 8,
        padding: 8, marginBottom: 8, background: 'var(--dsw-alias-bg-layer-1)',
      },
      panelHead: { display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4, flexWrap: 'wrap' },
      scopeTitle: { fontWeight: 600, fontSize: 12, flex: '1 1 auto', overflowWrap: 'anywhere' },
      goal: { color: 'var(--dsw-alias-label-secondary)', fontSize: 11, marginBottom: 6, overflowWrap: 'anywhere' },
      layer: { marginTop: 6 },
      layerTitle: { color: 'var(--dsw-alias-label-secondary)', fontSize: 10, marginBottom: 2 },
      card: {
        display: 'flex', alignItems: 'flex-start', gap: 6, padding: '4px 0',
        borderTop: '1px solid var(--dsw-alias-border-l1)', cursor: 'pointer',
      },
      cardActive: {
        display: 'flex', alignItems: 'flex-start', gap: 6, padding: '4px 0',
        borderTop: '1px solid var(--dsw-alias-border-l1)', cursor: 'pointer',
        background: 'var(--dsw-alias-bg-layer-2)',
      },
      dot: { width: 7, height: 7, borderRadius: 4, marginTop: 4, flex: '0 0 auto' },
      cardBody: { minWidth: 0, flex: '1 1 auto' },
      cardTitle: { fontSize: 11, overflowWrap: 'anywhere' },
      meta: { color: 'var(--dsw-alias-label-secondary)', fontSize: 10, marginTop: 2, overflowWrap: 'anywhere' },
      chip: {
        border: '1px solid var(--dsw-alias-border-l2)', borderRadius: 999,
        padding: '0 6px', fontSize: 9, lineHeight: '16px', flex: '0 0 auto',
        color: 'var(--dsw-alias-label-secondary)',
      },
      input: {
        width: '100%', boxSizing: 'border-box', background: 'var(--dsw-alias-bg-base)',
        border: '1px solid var(--dsw-alias-border-l2)', borderRadius: 6,
        color: 'var(--dsw-alias-label-primary)', padding: '3px 6px', fontSize: 11,
        marginBottom: 4,
      },
      textarea: {
        width: '100%', boxSizing: 'border-box', minHeight: 60,
        background: 'var(--dsw-alias-bg-base)', border: '1px solid var(--dsw-alias-border-l2)',
        borderRadius: 6, color: 'var(--dsw-alias-label-primary)', padding: '3px 6px',
        fontSize: 11, marginBottom: 4, resize: 'vertical',
      },
      actions: { display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 6 },
      empty: { color: 'var(--dsw-alias-label-secondary)', padding: 12, lineHeight: 1.6 },
      error: { color: 'var(--dsw-alias-state-error-primary)', padding: 8, lineHeight: 1.6, overflowWrap: 'anywhere' },
      noteLink: {
        border: 0, background: 'transparent', padding: 0, cursor: 'pointer',
        color: 'var(--dsw-alias-brand-primary)', fontSize: 11, textAlign: 'left',
      },
      list: { margin: '2px 0 6px', paddingLeft: 16 },
      graph: {
        position: 'relative',
        overflow: 'auto',
        margin: '6px 0 8px',
        border: '1px solid var(--dsw-alias-border-l1)',
        borderRadius: 8,
        background: 'var(--dsw-alias-bg-base)',
        backgroundImage: 'radial-gradient(circle, var(--dsw-alias-border-l1) 1px, transparent 1px)',
        backgroundSize: '16px 16px',
      },
      graphCanvas: { position: 'relative' },
      edgeLayer: { position: 'absolute', inset: 0, pointerEvents: 'none' },
      edge: {
        fill: 'none',
        stroke: 'var(--dsw-alias-border-l2)',
        strokeWidth: 1.5,
        strokeDasharray: '4 4',
      },
      node: {
        position: 'absolute',
        display: 'flex',
        flexDirection: 'column',
        boxSizing: 'border-box',
        overflow: 'hidden',
        borderStyle: 'solid',
        borderWidth: 1,
        borderColor: 'var(--dsw-alias-border-l2)',
        borderRadius: 8,
        background: 'var(--dsw-alias-bg-layer-1)',
        cursor: 'pointer',
      },
      nodeSelected: {
        borderWidth: 2,
        borderColor: 'var(--dsw-alias-brand-primary)',
      },
      nodeSettled: { opacity: 0.62 },
      nodeTop: {
        display: 'flex',
        flexDirection: 'column',
        gap: 2,
        flex: '1 1 auto',
        minHeight: 0,
        padding: '7px 9px 5px',
        background: 'var(--dsw-alias-bg-layer-1)',
      },
      nodeBadges: { display: 'flex', alignItems: 'center', gap: 4, minWidth: 0 },
      kindBadge: {
        flex: '0 0 auto',
        padding: '0 4px',
        border: '1px solid var(--dsw-alias-border-l2)',
        borderRadius: 2,
        fontSize: 9,
        lineHeight: '14px',
        color: 'var(--dsw-alias-label-secondary)',
      },
      kindChip: {
        flex: '0 1 auto',
        minWidth: 0,
        fontSize: 9,
        lineHeight: '14px',
        color: 'var(--dsw-alias-label-secondary)',
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
      },
      nodeName: {
        display: '-webkit-box',
        WebkitBoxOrient: 'vertical',
        WebkitLineClamp: 2,
        overflow: 'hidden',
        overflowWrap: 'anywhere',
        fontWeight: 600,
        fontSize: 12,
        lineHeight: 1.3,
        color: 'var(--dsw-alias-label-primary)',
      },
      nodeText: {
        display: '-webkit-box',
        WebkitBoxOrient: 'vertical',
        WebkitLineClamp: 2,
        overflow: 'hidden',
        overflowWrap: 'anywhere',
        marginTop: 1,
        fontSize: 10,
        lineHeight: 1.3,
        color: 'var(--dsw-alias-label-secondary)',
      },
      nodeBar: {
        display: 'flex',
        alignItems: 'center',
        gap: 5,
        flex: '0 0 auto',
        height: 22,
        padding: '0 8px',
        borderTop: '1px solid var(--dsw-alias-border-l2)',
        background: 'var(--dsw-alias-bg-base)',
        fontSize: 10,
        color: 'var(--dsw-alias-label-secondary)',
        overflow: 'hidden',
      },
      barDot: { width: 6, height: 6, borderRadius: 3, flex: '0 0 auto' },
      barState: { flex: '0 0 auto', whiteSpace: 'nowrap' },
      barHint: {
        marginLeft: 'auto',
        minWidth: 0,
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
      },
      archivedGrid: { display: 'flex', gap: 6, flexWrap: 'wrap' },
      archivedCard: {
        display: 'flex',
        flexDirection: 'column',
        gap: 2,
        minWidth: 160,
        maxWidth: 220,
        padding: '5px 7px',
        border: '1px solid var(--dsw-alias-border-l1)',
        borderRadius: 6,
        background: 'var(--dsw-alias-bg-base)',
        color: 'var(--dsw-alias-label-secondary)',
        cursor: 'pointer',
        textAlign: 'left',
      },
      archivedTitle: { fontSize: 10, color: 'var(--dsw-alias-label-primary)', overflowWrap: 'anywhere' },
      archivedMeta: { fontSize: 9, color: 'var(--dsw-alias-label-secondary)' },
    }

    function chip(text, color) {
      return h('span', { style: { ...styles.chip, color, borderColor: color } }, text)
    }

    function section(title, color, scope, children, actions) {
      return h('div', { style: styles.panel },
        h('div', { style: styles.panelHead },
          h('span', { style: styles.scopeTitle }, scope.title || scope.id),
          chip(scope.state || '?', color),
          actions,
        ),
        scope.goal ? h('div', { style: styles.goal }, scope.goal) : null,
        children,
      )
    }

    function noteEntries(owner) {
      const entries = owner.notes ?? []
      return entries.map((entry, index) => {
        if (typeof entry === 'string') {
          return h('div', { key: `s${index}`, style: styles.meta }, `· ${entry}`)
        }
        return h('div', { key: `f${index}`, style: styles.meta },
          '· ',
          h('button', {
            type: 'button',
            style: styles.noteLink,
            onClick: event => {
              event.stopPropagation()
              const open = owner.__openNote
              if (open) open(entry.file)
            },
          }, entry.summary || entry.file),
        )
      })
    }

    function withNoteOpener(owner, openNote) {
      if (owner === null || typeof owner !== 'object') return owner
      Object.defineProperty(owner, '__openNote', { value: openNote, enumerable: false, configurable: true })
      return owner
    }

    function tintFor(level) {
      const strength = [8, 6.5, 5, 3.5][Math.min(level, 3)]
      return `color-mix(in srgb, var(--dsw-alias-brand-primary) ${strength}%, var(--dsw-alias-bg-layer-1))`
    }

    function layoutGraph(cards) {
      const active = cards.filter(card => card.error === undefined)
      const byId = new Map(active.map(card => [card.id, card]))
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
      const levelById = new Map()
      for (const card of active) {
        const level = levelOf(card.id, new Set())
        levelById.set(card.id, level)
        if (!groups.has(level)) groups.set(level, [])
        groups.get(level).push(card)
      }
      const levels = [...groups.keys()].sort((left, right) => left - right)
      const rows = Math.max(0, ...levels.map(level => groups.get(level).length))
      const width = levels.length === 0 ? 0 : NODE.pad * 2 + levels.length * NODE.width + (levels.length - 1) * NODE.gapX
      const height = rows === 0 ? 0 : NODE.pad * 2 + rows * NODE.height + (rows - 1) * NODE.gapY
      const positions = new Map()
      for (const level of levels) {
        const items = groups.get(level)
        const total = items.length * NODE.height + (items.length - 1) * NODE.gapY
        const startY = NODE.pad + (height - NODE.pad * 2 - total) / 2
        const x = NODE.pad + level * (NODE.width + NODE.gapX)
        items.forEach((card, index) => positions.set(card.id, { x, y: startY + index * (NODE.height + NODE.gapY) }))
      }
      const edges = []
      for (const card of active) {
        const target = positions.get(card.id)
        if (target === undefined) continue
        for (const dep of card['depends-on'] ?? []) {
          const source = positions.get(dep)
          if (source === undefined) continue
          const x1 = source.x + NODE.width
          const y1 = source.y + NODE.height / 2
          const x2 = target.x
          const y2 = target.y + NODE.height / 2
          const bend = Math.max(24, (x2 - x1) / 2)
          edges.push({
            key: `${dep}->${card.id}`,
            d: `M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}`,
          })
        }
      }
      return { width, height, positions, edges, levelById }
    }

    function nodeHint(card) {
      const deps = card['depends-on'] ?? []
      if (card.blocked) return deps.length === 1 ? '等 1 张上游' : `等 ${deps.length} 张上游`
      if (card.ready) return '可开始'
      if (deps.length > 0) return `依赖 ${deps.length} 张`
      return ''
    }

    function ScopeNode({ card, position, level, selected, onSelect }) {
      const settled = card.state === 'done' || card.state === 'dropped'
      const hint = nodeHint(card)
      return h('div', {
        style: {
          ...styles.node,
          left: position.x,
          top: position.y,
          width: NODE.width,
          height: NODE.height,
          ...(selected ? styles.nodeSelected : null),
          ...(settled ? styles.nodeSettled : null),
        },
        role: 'button',
        tabIndex: 0,
        title: `${card.title || card.id} · ${STATE_LABELS[card.state] || card.state}`,
        onClick: () => onSelect(card.id),
        onKeyDown: event => {
          if (event.key !== 'Enter' && event.key !== ' ') return
          event.preventDefault()
          onSelect(card.id)
        },
      },
      h('div', { style: { ...styles.nodeTop, background: tintFor(level) } },
        h('div', { style: styles.nodeBadges },
          h('span', { style: styles.kindBadge }, '卡片'),
          h('span', { style: styles.kindChip }, card.id),
        ),
        h('div', { style: styles.nodeName }, card.title || card.id),
        card.goal ? h('div', { style: styles.nodeText }, card.goal) : null,
      ),
      h('div', { style: styles.nodeBar },
        h('span', { style: { ...styles.barDot, background: COLORS[card.state] || 'var(--dsw-alias-label-secondary)' } }),
        h('span', { style: styles.barState }, STATE_LABELS[card.state] || card.state),
        hint !== '' ? h('span', { style: styles.barHint, title: hint }, hint) : null,
      ),
      )
    }

    function CardGraph({ cards, selected, onSelect }) {
      const layout = layoutGraph(cards)
      if (layout.positions.size === 0) return h('div', { style: styles.empty }, '没有可显示的卡片。')
      return h('div', { style: styles.graph },
        h('div', { style: { ...styles.graphCanvas, width: Math.max(layout.width, 1), height: Math.max(layout.height, 1) } },
          h('svg', {
            style: styles.edgeLayer,
            width: layout.width,
            height: layout.height,
            viewBox: `0 0 ${layout.width} ${layout.height}`,
          }, layout.edges.map(edge => h('path', { key: edge.key, d: edge.d, style: styles.edge }))),
          cards.filter(card => layout.positions.has(card.id)).map(card => h(ScopeNode, {
            key: card.id,
            card,
            position: layout.positions.get(card.id),
            level: layout.levelById.get(card.id) ?? 0,
            selected: card.id === selected,
            onSelect,
          })),
        ),
      )
    }

    function ScopeBoard(props) {
      const [data, setData] = useState({ loading: true })
      const [reloadKey, setReloadKey] = useState(0)
      const [selectedScope, setSelectedScope] = useState('')
      const [selectedCard, setSelectedCard] = useState('')
      const [error, setError] = useState('')
      const [busy, setBusy] = useState(false)
      const [doctorReport, setDoctorReport] = useState(null)
      const [showNewScope, setShowNewScope] = useState(false)
      const [showNewCard, setShowNewCard] = useState(false)
      const [showNote, setShowNote] = useState(false)
      const [draft, setDraft] = useState({})
      const visible = props?.visible !== false
      const ctx = props?.ctx
      const sessionScope = props?.scope

      useEffect(() => {
        if (!visible) return undefined
        let disposed = false
        async function load() {
          try {
            const response = await fetch('/scope-graph/api/state', { cache: 'no-store' })
            const body = await response.json()
            if (!disposed) {
              setData({ loading: false, ...body })
              if (body.ok !== false) setError('')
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

      const scopes = data.scopes ?? []
      const current = scopes.find(scope => scope.id === selectedScope) ?? scopes[0]
      const cards = current?.cards ?? []
      const card = cards.find(item => item.id === selectedCard)

      async function call(action, payload) {
        setBusy(true)
        setError('')
        try {
          const response = await fetch('/scope-graph/api/action', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ action, ...payload }),
          })
          const body = await response.json()
          if (body.ok === false) setError(body.message || '操作失败')
        } catch (callError) {
          setError(String(callError?.message ?? callError))
        }
        setBusy(false)
        setReloadKey(value => value + 1)
      }

      async function chooseRoot() {
        const pick = ctx?.uiWorkspace?.pickDirectory
        if (typeof pick !== 'function') {
          setError('当前环境没有目录选择器')
          return
        }
        try {
          const path = await pick()
          if (path === null || path === undefined) return
          await fetch('/scope-graph/api/root', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ root: path }),
          })
          setTimeout(() => setReloadKey(value => value + 1), 1200)
        } catch (pickError) {
          setError(String(pickError?.message ?? pickError))
        }
      }

      async function runDoctor() {
        if (doctorReport !== null) {
          setDoctorReport(null)
          return
        }
        try {
          const response = await fetch('/scope-graph/api/doctor', { cache: 'no-store' })
          const body = await response.json()
          setDoctorReport(body)
        } catch (doctorError) {
          setDoctorReport({ ok: false, errors: [{ message: String(doctorError?.message ?? doctorError) }], warnings: [] })
        }
      }

      function openNote(file) {
        if (typeof ctx?.betterSidebar?.openFile !== 'function' || current?.notesDir === undefined) return
        ctx.betterSidebar.openFile(sessionScope, `${current.notesDir}/${file}`, file)
      }

      function createScope() {
        if (!draft.scopeId || !draft.scopeTitle) return
        call('scope_create', { id: draft.scopeId, title: draft.scopeTitle, goal: draft.scopeGoal || draft.scopeTitle })
        setShowNewScope(false)
        setDraft({})
      }

      function createCard() {
        if (!draft.cardId || !draft.cardTitle) return
        const deps = (draft.cardDeps ?? '').split(',').map(item => item.trim()).filter(Boolean)
        call('card_create', {
          scope: current.id, id: draft.cardId, title: draft.cardTitle,
          goal: draft.cardGoal || draft.cardTitle, 'depends-on': deps,
        })
        setShowNewCard(false)
        setDraft({})
      }

      function writeNote() {
        if (!draft.noteFile || draft.noteContent === undefined) return
        call('note_write', {
          scope: current.id,
          owner: selectedCard ? 'card' : 'scope',
          card: selectedCard || undefined,
          file: draft.noteFile,
          summary: draft.noteSummary || undefined,
          content: draft.noteContent,
        })
        setShowNote(false)
        setDraft({})
      }

      function bodyOf() {
        if (data.loading) return h('div', { style: styles.empty }, '加载中…')
        if (data.ok === false && data.code === 'root-missing') {
          return h('div', { style: styles.empty },
            h('div', { style: { marginBottom: 8 } }, '尚未配置 root 目录。'),
            h('button', { type: 'button', style: styles.primary, onClick: chooseRoot }, '选择数据目录'),
          )
        }
        if (data.ok === false) return h('div', { style: styles.error }, data.message || '读取失败')
        if (scopes.length === 0) {
          return h('div', { style: styles.empty },
            h('div', { style: { marginBottom: 8 } }, 'root 目录里还没有 scope。'),
            h('button', { type: 'button', style: styles.primary, onClick: () => setShowNewScope(true) }, '新建 scope'),
          )
        }
        const children = []
        children.push(h('div', { key: 'bar', style: styles.scopeBar },
          scopes.map(scope => h('button', {
            key: `${scope.id}:${scope.archived ? 'a' : 'l'}`,
            type: 'button',
            style: scope.id === current?.id ? styles.scopeChipActive : styles.scopeChip,
            onClick: () => { setSelectedScope(scope.id); setSelectedCard('') },
          }, `${scope.title || scope.id}${scope.archived ? ' · 归档' : ''}`)),
        ))

        if (current !== undefined) {
          const scopeActions = h('span', { style: styles.actions },
            current.state !== 'paused' && current.state !== 'archived'
              ? h('button', { type: 'button', style: styles.button, onClick: () => call('scope_update', { scope: current.id, state: 'paused' }) }, '暂停')
              : null,
            current.state === 'paused'
              ? h('button', { type: 'button', style: styles.button, onClick: () => call('scope_update', { scope: current.id, state: 'active' }) }, '恢复')
              : null,
            current.state === 'active' || current.state === 'paused'
              ? h('button', { type: 'button', style: styles.button, onClick: () => call('scope_update', { scope: current.id, state: 'done' }) }, '标记完成')
              : null,
            current.state === 'active' || current.state === 'paused'
              ? h('button', { type: 'button', style: styles.button, onClick: () => call('scope_update', { scope: current.id, state: 'abandoned' }) }, '放弃')
              : null,
            current.state === 'done' || current.state === 'abandoned'
              ? h('button', { type: 'button', style: styles.button, onClick: () => call('scope_archive', { scope: current.id }) }, '归档 scope')
              : null,
            h('button', { type: 'button', style: styles.primary, onClick: () => setShowNewCard(true) }, '新建卡片'),
            h('button', { type: 'button', style: styles.button, onClick: () => setShowNote(true) }, '写 note'),
          )

          const scopeNotes = noteEntries(withNoteOpener(current, openNote))
          const activeCards = cards.filter(item => item.error === undefined && item.state !== 'archived')
          const archivedCards = cards.filter(item => item.archived === true || item.state === 'archived')
          const errorCards = cards.filter(item => item.error !== undefined)

          const graphBlock = h(CardGraph, {
            cards: activeCards,
            selected: selectedCard,
            onSelect: id => setSelectedCard(currentId => (currentId === id ? '' : id)),
          })

          let detailBlock = null
          if (card !== undefined) {
            const cardNoteList = noteEntries(withNoteOpener(card, openNote))
            const actions = h('span', { style: styles.actions },
              card.state === 'todo' ? h('button', { type: 'button', style: styles.button, onClick: () => call('card_update', { scope: current.id, card: card.id, state: 'doing' }) }, '开始') : null,
              card.state === 'doing' ? h('button', { type: 'button', style: styles.button, onClick: () => call('card_update', { scope: current.id, card: card.id, state: 'review' }) }, '提交') : null,
              card.state === 'review' ? h('button', { type: 'button', style: styles.primary, onClick: () => call('card_update', { scope: current.id, card: card.id, state: 'done' }) }, '完成') : null,
              card.state === 'review' ? h('button', { type: 'button', style: styles.button, onClick: () => call('card_update', { scope: current.id, card: card.id, state: 'doing' }) }, '打回') : null,
              card.state !== 'archived' && card.state !== 'dropped' ? h('button', { type: 'button', style: styles.button, onClick: () => call('card_update', { scope: current.id, card: card.id, state: 'dropped' }) }, '丢弃') : null,
              (card.state === 'done' || card.state === 'dropped') ? h('button', { type: 'button', style: styles.button, onClick: () => call('card_archive', { scope: current.id, card: card.id }) }, '归档卡片') : null,
            )
            detailBlock = h('div', { key: 'detail', style: styles.panel },
              h('div', { style: styles.panelHead },
                h('span', { style: styles.scopeTitle }, card.title || card.id),
                chip(card.state, COLORS[card.state] || 'var(--dsw-alias-label-secondary)'),
              ),
              card.goal ? h('div', { style: styles.goal }, card.goal) : null,
              h('div', { style: styles.meta }, `id：${card.id}`),
              (card['done-criteria'] ?? []).length > 0
                ? h('div', { style: styles.meta }, `完成判据：${card['done-criteria'].join('；')}`)
                : null,
              (card['depends-on'] ?? []).length > 0
                ? h('div', { style: styles.meta }, `依赖：${card['depends-on'].join(', ')}`)
                : null,
              cardNoteList.length > 0 ? h('div', { style: styles.meta }, cardNoteList) : null,
              actions,
            )
          }

          const archivedBlock = archivedCards.length > 0
            ? h('div', { key: 'archived', style: styles.panel },
              h('div', { style: styles.panelHead }, h('span', { style: styles.scopeTitle }, '已归档卡片')),
              h('div', { style: styles.archivedGrid }, archivedCards.map(item => h('button', {
                key: item.id,
                type: 'button',
                style: styles.archivedCard,
                onClick: () => setSelectedCard(selectedCard === item.id ? '' : item.id),
              },
              h('span', { style: styles.kindBadge }, '已归档'),
              h('span', { style: styles.archivedTitle }, item.title || item.id),
              h('span', { style: styles.archivedMeta }, item.id),
              ))),
            )
            : null

          const errorBlock = errorCards.length > 0
            ? h('div', { key: 'errors', style: styles.panel },
              h('div', { style: styles.panelHead }, h('span', { style: styles.scopeTitle }, '读取异常的卡片')),
              errorCards.map(item => h('div', { key: item.id, style: styles.meta }, `${item.id}：${item.error}`)),
            )
            : null

          children.push(section('', COLORS[current.state] || 'var(--dsw-alias-label-secondary)', current,
            h('div', null,
              scopeNotes.length > 0 ? h('div', { style: styles.meta }, scopeNotes) : null,
              graphBlock,
              detailBlock,
              errorBlock,
              archivedBlock,
            ),
            scopeActions,
          ))
        }

        if (showNewScope) {
          children.push(h('div', { key: 'ns', style: styles.panel },
            h('div', { style: styles.panelHead }, h('span', { style: styles.scopeTitle }, '新建 scope')),
            h('input', { style: styles.input, placeholder: 'scope id，如 auth-refactor', value: draft.scopeId ?? '', onChange: event => setDraft({ ...draft, scopeId: event.target.value }) }),
            h('input', { style: styles.input, placeholder: '标题', value: draft.scopeTitle ?? '', onChange: event => setDraft({ ...draft, scopeTitle: event.target.value }) }),
            h('input', { style: styles.input, placeholder: '目标（可选）', value: draft.scopeGoal ?? '', onChange: event => setDraft({ ...draft, scopeGoal: event.target.value }) }),
            h('div', { style: styles.actions },
              h('button', { type: 'button', style: styles.primary, onClick: createScope }, '创建'),
              h('button', { type: 'button', style: styles.button, onClick: () => setShowNewScope(false) }, '取消'),
            ),
          ))
        }

        if (showNewCard && current !== undefined) {
          children.push(h('div', { key: 'nc', style: styles.panel },
            h('div', { style: styles.panelHead }, h('span', { style: styles.scopeTitle }, '新建卡片')),
            h('input', { style: styles.input, placeholder: 'card id，如 refresh-token-extract', value: draft.cardId ?? '', onChange: event => setDraft({ ...draft, cardId: event.target.value }) }),
            h('input', { style: styles.input, placeholder: '标题', value: draft.cardTitle ?? '', onChange: event => setDraft({ ...draft, cardTitle: event.target.value }) }),
            h('input', { style: styles.input, placeholder: '目标（可选）', value: draft.cardGoal ?? '', onChange: event => setDraft({ ...draft, cardGoal: event.target.value }) }),
            h('input', { style: styles.input, placeholder: '依赖卡 id，逗号分隔（可选）', value: draft.cardDeps ?? '', onChange: event => setDraft({ ...draft, cardDeps: event.target.value }) }),
            h('div', { style: styles.actions },
              h('button', { type: 'button', style: styles.primary, onClick: createCard }, '创建'),
              h('button', { type: 'button', style: styles.button, onClick: () => setShowNewCard(false) }, '取消'),
            ),
          ))
        }

        if (showNote && current !== undefined) {
          children.push(h('div', { key: 'nn', style: styles.panel },
            h('div', { style: styles.panelHead }, h('span', { style: styles.scopeTitle }, `写 note（${selectedCard ? `卡片 ${selectedCard}` : 'scope'}）`)),
            h('input', { style: styles.input, placeholder: '文件名，如 decision.md', value: draft.noteFile ?? '', onChange: event => setDraft({ ...draft, noteFile: event.target.value }) }),
            h('input', { style: styles.input, placeholder: '一句话索引（可选）', value: draft.noteSummary ?? '', onChange: event => setDraft({ ...draft, noteSummary: event.target.value }) }),
            h('textarea', { style: styles.textarea, placeholder: 'Markdown 正文', value: draft.noteContent ?? '', onChange: event => setDraft({ ...draft, noteContent: event.target.value }) }),
            h('div', { style: styles.actions },
              h('button', { type: 'button', style: styles.primary, onClick: writeNote }, '保存'),
              h('button', { type: 'button', style: styles.button, onClick: () => setShowNote(false) }, '取消'),
            ),
          ))
        }

        if (doctorReport !== null) {
          const items = [...(doctorReport.errors ?? []), ...(doctorReport.warnings ?? [])]
          children.push(h('div', { key: 'doctor', style: styles.panel },
            h('div', { style: styles.panelHead }, h('span', { style: styles.scopeTitle }, `doctor：${items.length} 项`)),
            items.length === 0
              ? h('div', { style: styles.meta }, '没有发现问题。')
              : items.map((item, index) => h('div', { key: index, style: styles.meta }, `${item.file ? `${item.file}：` : ''}${item.message}`)),
          ))
        }

        return h('div', null, children)
      }

      return h('div', { style: styles.root },
        h('div', { style: styles.header },
          h('span', { style: styles.title }, 'Scope Graph'),
          error ? h('span', { style: styles.error }, error) : null,
          h('button', { type: 'button', style: styles.button, onClick: () => setReloadKey(value => value + 1) }, busy ? '…' : '刷新'),
          h('button', { type: 'button', style: styles.button, onClick: runDoctor }, 'doctor'),
          h('button', { type: 'button', style: styles.button, onClick: chooseRoot }, '目录'),
          h('button', { type: 'button', style: styles.primary, onClick: () => setShowNewScope(true) }, '新建 scope'),
        ),
        h('div', { style: styles.body }, bodyOf()),
      )
    }

    const icon = size => h('svg', {
      width: size, height: size, viewBox: '0 0 64 64', 'aria-hidden': true,
    },
    h('g', { stroke: 'currentColor', strokeWidth: 3, fill: 'none' },
      h('path', { d: 'M18 20 L32 32 L18 44' }),
      h('path', { d: 'M32 32 L48 32' }),
    ),
    h('g', { fill: 'currentColor' },
      h('circle', { cx: 18, cy: 20, r: 5 }),
      h('circle', { cx: 18, cy: 44, r: 5 }),
      h('circle', { cx: 32, cy: 32, r: 5 }),
      h('circle', { cx: 48, cy: 32, r: 5 }),
    ))

    return {
      inject: [],
      apply(ctx) {
        ctx.inject(['betterSidebar'], scoped => {
          if (scoped.betterSidebar === undefined) return undefined
          return scoped.effect(() => scoped.betterSidebar.registerTab({
            id: 'scope-graph:board',
            title: 'Scope',
            description: 'Scope 与卡片图',
            order: 60,
            single: true,
            icon,
            component: ScopeBoard,
          }))
        })
      },
    }
  },
})
