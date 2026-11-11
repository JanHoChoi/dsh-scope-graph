window.__ModuleLoader__.load({
  id: 'dsh-scope-graph',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useEffect, useState } = React

    const STATE_COLORS = {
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

    const styles = {
      root: {
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        minHeight: 0,
        color: 'var(--dsw-alias-label-primary)',
        background: 'var(--dsw-specific-sidebar-fill, var(--dsw-alias-bg-base))',
        fontSize: 12,
      },
      header: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 8,
        padding: '8px 10px',
        borderBottom: '1px solid var(--dsw-alias-border-l1)',
        flex: '0 0 auto',
      },
      title: { fontWeight: 600, fontSize: 13 },
      refresh: {
        border: '1px solid var(--dsw-alias-border-l2)',
        background: 'transparent',
        color: 'var(--dsw-alias-label-secondary)',
        borderRadius: 6,
        padding: '2px 8px',
        cursor: 'pointer',
        fontSize: 11,
      },
      body: { overflow: 'auto', flex: '1 1 auto', padding: 8 },
      scope: {
        border: '1px solid var(--dsw-alias-border-l1)',
        borderRadius: 8,
        padding: 8,
        marginBottom: 8,
        background: 'var(--dsw-alias-bg-layer-1)',
      },
      scopeHead: { display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 },
      scopeTitle: { fontWeight: 600, fontSize: 12, flex: '1 1 auto', minWidth: 0, overflowWrap: 'anywhere' },
      goal: { color: 'var(--dsw-alias-label-secondary)', fontSize: 11, marginBottom: 6, overflowWrap: 'anywhere' },
      card: {
        display: 'flex',
        alignItems: 'flex-start',
        gap: 6,
        padding: '4px 0',
        borderTop: '1px solid var(--dsw-alias-border-l1)',
      },
      dot: { width: 7, height: 7, borderRadius: 4, marginTop: 4, flex: '0 0 auto' },
      cardBody: { minWidth: 0, flex: '1 1 auto' },
      cardTitle: { fontSize: 11, overflowWrap: 'anywhere' },
      cardMeta: { color: 'var(--dsw-alias-label-secondary)', fontSize: 10, marginTop: 2 },
      empty: { color: 'var(--dsw-alias-label-secondary)', padding: 12, lineHeight: 1.6 },
      error: { color: 'var(--dsw-alias-state-error-primary)', padding: 12, lineHeight: 1.6 },
    }

    function chip(text, color) {
      return h('span', {
        style: {
          color,
          border: `1px solid ${color}`,
          borderRadius: 999,
          padding: '0 6px',
          fontSize: 9,
          lineHeight: '16px',
          flex: '0 0 auto',
        },
      }, text)
    }

    function ScopeCard({ scope }) {
      const cards = scope.cards ?? []
      return h('div', { style: styles.scope },
        h('div', { style: styles.scopeHead },
          h('span', { style: styles.scopeTitle }, scope.title || scope.id),
          chip(scope.state || '?', STATE_COLORS[scope.state] || 'var(--dsw-alias-label-secondary)'),
          chip(`${cards.length} 卡`, 'var(--dsw-alias-label-secondary)'),
        ),
        scope.goal ? h('div', { style: styles.goal }, scope.goal) : null,
        cards.length === 0
          ? h('div', { style: styles.cardMeta }, '暂无卡片')
          : cards.map(card => {
            const deps = card['depends-on'] ?? []
            return h('div', { key: card.id, style: styles.card },
              h('span', { style: { ...styles.dot, background: STATE_COLORS[card.state] || 'var(--dsw-alias-label-secondary)' } }),
              h('div', { style: styles.cardBody },
                h('div', { style: styles.cardTitle }, card.title || card.id),
                h('div', { style: styles.cardMeta },
                  `${card.state}${card.blocked ? ' · blocked' : ''}${card.ready ? ' · ready' : ''}${deps.length > 0 ? ` · 依赖 ${deps.join(', ')}` : ''}`,
                ),
              ),
            )
          }),
      )
    }

    function ScopeBoard(props) {
      const [data, setData] = useState({ loading: true })
      const [nonce, setNonce] = useState(0)
      const visible = props?.visible !== false

      useEffect(() => {
        if (!visible) return undefined
        let disposed = false
        async function load() {
          try {
            const response = await fetch('/scope-graph/api/state', { cache: 'no-store' })
            const body = await response.json()
            if (!disposed) setData({ loading: false, ...body })
          } catch (error) {
            if (!disposed) setData({ loading: false, ok: false, code: 'network', message: String(error?.message ?? error) })
          }
        }
        load()
        const timer = setInterval(load, 3000)
        return () => {
          disposed = true
          clearInterval(timer)
        }
      }, [visible, nonce])

      let body
      if (data.loading) {
        body = h('div', { style: styles.empty }, '加载中…')
      } else if (data.ok === false && data.code === 'root-missing') {
        body = h('div', { style: styles.empty }, '尚未配置 root 目录。请先配置插件的数据目录。')
      } else if (data.ok === false) {
        body = h('div', { style: styles.error }, data.message || '读取失败')
      } else if ((data.scopes ?? []).length === 0) {
        body = h('div', { style: styles.empty }, 'root 目录里还没有 scope。')
      } else {
        body = data.scopes.map(scope => h(ScopeCard, { key: `${scope.id}:${scope.archived ? 'a' : 'l'}`, scope }))
      }

      return h('div', { style: styles.root },
        h('div', { style: styles.header },
          h('span', { style: styles.title }, 'Scope Graph'),
          h('button', {
            type: 'button',
            style: styles.refresh,
            onClick: () => setNonce(value => value + 1),
          }, '刷新'),
        ),
        h('div', { style: styles.body }, body),
      )
    }

    const icon = size => h('svg', {
      width: size,
      height: size,
      viewBox: '0 0 64 64',
      'aria-hidden': true,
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
      inject: ['betterSidebar'],
      apply(ctx) {
        ctx.effect(() => ctx.betterSidebar.registerTab({
          id: 'scope-graph:board',
          title: 'Scope',
          description: 'Scope 与卡片图',
          order: 60,
          single: true,
          icon,
          component: ScopeBoard,
        }))
      },
    }
  },
})
