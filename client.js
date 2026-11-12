window.__ModuleLoader__.load({
  id: 'dsh-scope-graph',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useEffect, useRef, useState } = React

    const CARD_LABELS = {
      todo: '待办',
      doing: '进行中',
      review: '待确认',
      done: '已完成',
      dropped: '已丢弃',
    }
    const SCOPE_LABELS = {
      active: '活跃',
      paused: '暂停',
      done: '完成',
      abandoned: '放弃',
    }
    const CARD_COLORS = {
      todo: 'var(--dsw-alias-state-idle-primary)',
      doing: 'var(--dsw-alias-state-business-primary)',
      review: 'var(--dsw-alias-state-warn-primary)',
      done: 'var(--dsw-alias-state-success-primary)',
      dropped: 'var(--dsw-alias-state-error-primary)',
    }
    const SCOPE_COLORS = {
      active: 'var(--dsw-alias-state-success-primary)',
      paused: 'var(--dsw-alias-state-warn-primary)',
      done: 'var(--dsw-alias-label-tertiary)',
      abandoned: 'var(--dsw-alias-label-tertiary)',
    }
    const READY_COLOR = 'var(--dsw-alias-state-success-primary)'
    const BLOCKED_COLOR = 'var(--dsw-alias-state-warn-primary)'
    const ACCENT = 'var(--dsw-alias-state-business-primary)'
    const MONO = 'var(--ds-font-family-code)'
    const RAIL_WIDTH = 216
    const DUAL_PANE_MIN = 880
    const CARD = { width: 170, height: 138, lane: 188, laneGap: 28, cardGap: 10, pad: 9, head: 22, tile: 88, minHeight: 200 }

    const styles = {
      root: {
        position: 'relative', display: 'flex', height: '100%', minHeight: 0, overflow: 'hidden',
        color: 'var(--dsw-alias-label-primary)', background: 'var(--dsw-alias-bg-base)',
        fontSize: 12, lineHeight: 1.5,
      },
      rail: {
        flex: `0 0 ${RAIL_WIDTH}px`, width: RAIL_WIDTH, display: 'flex', flexDirection: 'column',
        gap: 14, padding: '14px 12px', boxSizing: 'border-box', overflow: 'hidden',
        background: 'var(--dsw-specific-sidebar-fill)', borderRight: '1px solid var(--dsw-alias-border-l1)',
      },
      railHeader: { display: 'flex', alignItems: 'center', gap: 7 },
      railTitle: { fontSize: 13, fontWeight: 600, flex: '1 1 auto' },
      railIconButton: {
        display: 'grid', placeItems: 'center', width: 22, height: 22, padding: 0, cursor: 'pointer',
        border: '1px solid transparent', borderRadius: 6, background: 'transparent',
        color: 'var(--dsw-alias-label-secondary)',
      },
      rootChip: {
        display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, padding: '6px 8px', cursor: 'pointer',
        border: '1px solid var(--dsw-alias-border-l1)', borderRadius: 8, background: 'transparent',
        color: 'var(--dsw-alias-label-secondary)', fontSize: 11, textAlign: 'left',
      },
      rootPath: { flex: '1 1 auto', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
      groupLabel: {
        fontSize: 11, color: 'var(--dsw-alias-label-tertiary)', letterSpacing: 0.5,
        marginTop: 2,
      },
      railList: { display: 'flex', flexDirection: 'column', gap: 2, minHeight: 0, overflow: 'auto' },
      scopeItem: {
        display: 'flex', flexDirection: 'column', gap: 5, padding: '8px 10px', cursor: 'pointer',
        border: '1px solid transparent', borderRadius: 8, background: 'transparent',
        color: 'var(--dsw-alias-label-primary)', textAlign: 'left',
      },
      scopeItemActive: {
        background: 'color-mix(in srgb, var(--dsw-alias-label-primary) 7%, var(--dsw-specific-sidebar-fill))',
        border: '1px solid var(--dsw-alias-border-l2)',
      },
      scopeItemRow: { display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 },
      scopeItemName: { flex: '1 1 auto', minWidth: 0, fontSize: 13, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
      scopeItemNameIdle: { fontWeight: 500, color: 'var(--dsw-alias-label-secondary)' },
      scopeItemMeta: { fontSize: 11, color: 'var(--dsw-alias-label-tertiary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
      doctorCard: {
        display: 'flex', flexDirection: 'column', gap: 3, width: '100%', padding: '8px 10px', cursor: 'pointer',
        border: '1px solid var(--dsw-alias-border-l1)', borderRadius: 8, background: 'transparent', textAlign: 'left',
      },
      doctorCardError: {
        borderColor: 'color-mix(in srgb, var(--dsw-alias-state-error-primary) 40%, transparent)',
        background: 'color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, transparent)',
      },
      railFooter: { marginTop: 'auto' },
      newScopeButton: {
        display: 'flex', alignItems: 'center', gap: 6, width: '100%', padding: '7px 10px', cursor: 'pointer',
        border: '1px solid transparent', borderRadius: 8, background: 'transparent',
        color: 'var(--dsw-alias-label-secondary)', fontSize: 12, textAlign: 'left',
      },
      main: { flex: '1 1 auto', minWidth: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' },
      header: { display: 'flex', flexDirection: 'column', gap: 10, padding: '15px 18px', borderBottom: '1px solid var(--dsw-alias-border-l1)' },
      headerRow: { position: 'relative', display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 },
      scopeTitle: { fontSize: 20, fontWeight: 600, lineHeight: 1.3, minWidth: 0, overflowWrap: 'anywhere' },
      goal: { fontSize: 13, lineHeight: 1.6, color: 'var(--dsw-alias-label-secondary)', overflowWrap: 'anywhere' },
      metaRow: { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', minWidth: 0 },
      meta: { display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, color: 'var(--dsw-alias-label-tertiary)' },
      spacer: { flex: '1 1 auto' },
      body: { flex: '1 1 auto', minHeight: 0, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 12, padding: '14px 18px' },
      section: { display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 },
      sectionHead: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
      sectionTitle: { fontSize: 12, fontWeight: 600 },
      hint: { fontSize: 11, color: 'var(--dsw-alias-label-tertiary)' },
      legend: { display: 'flex', alignItems: 'center', gap: 10, marginLeft: 'auto' },
      legendItem: { display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, color: 'var(--dsw-alias-label-tertiary)' },
      dot: { width: 5, height: 5, borderRadius: 3, flex: '0 0 auto' },
      graphScroll: { overflowX: 'auto', overflowY: 'hidden', border: '1px solid var(--dsw-alias-border-l1)', borderRadius: 8 },
      graphCanvas: { position: 'relative' },
      lane: { position: 'absolute', top: 0, border: '1px solid var(--dsw-alias-border-l1)', borderRadius: 8 },
      laneHead: { position: 'absolute', display: 'flex', alignItems: 'center', gap: 6, height: 16, fontSize: 11, color: 'var(--dsw-alias-label-secondary)' },
      laneHeadCount: { color: 'var(--dsw-alias-label-tertiary)' },
      edgeLayer: { position: 'absolute', left: 0, top: 0, pointerEvents: 'none' },
      card: {
        position: 'absolute', display: 'flex', flexDirection: 'column', gap: 6, boxSizing: 'border-box',
        width: CARD.width, height: CARD.height, overflow: 'hidden', padding: '10px 12px',
        border: '1px solid var(--dsw-alias-border-l1)', borderRadius: 8, cursor: 'pointer',
        outline: 'none', textAlign: 'left',
      },
      cardTop: { display: 'flex', alignItems: 'center', gap: 5, minWidth: 0 },
      cardState: { fontSize: 11, color: 'var(--dsw-alias-label-secondary)', whiteSpace: 'nowrap' },
      cardTitle: {
        display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: 2, overflow: 'hidden',
        fontSize: 13, fontWeight: 600, lineHeight: 1.35, overflowWrap: 'anywhere', color: 'var(--dsw-alias-label-primary)',
      },
      cardGoal: {
        display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: 2, overflow: 'hidden',
        fontSize: 11, lineHeight: 1.5, overflowWrap: 'anywhere', color: 'var(--dsw-alias-label-tertiary)',
      },
      cardFooter: { marginTop: 'auto', display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, fontFamily: MONO, color: 'var(--dsw-alias-label-tertiary)', minWidth: 0 },
      cardFooterText: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
      addTile: {
        position: 'absolute', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        gap: 2, boxSizing: 'border-box', width: CARD.width, height: CARD.tile, padding: 8, cursor: 'pointer',
        border: '1px dashed var(--dsw-alias-border-l2)', borderRadius: 8, background: 'transparent',
        color: 'var(--dsw-alias-label-secondary)',
      },
      pill: { display: 'inline-flex', alignItems: 'center', gap: 4, padding: '2px 8px', borderRadius: 20, fontSize: 11, lineHeight: '16px', flex: '0 0 auto', whiteSpace: 'nowrap' },
      pillDot: { width: 5, height: 5, borderRadius: 3 },
      button: {
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5, height: 30,
        padding: '0 12px', cursor: 'pointer', border: '1px solid var(--dsw-alias-border-l1)',
        borderRadius: 8, background: 'transparent', color: 'var(--dsw-alias-label-secondary)',
        fontSize: 12, fontWeight: 500, whiteSpace: 'nowrap',
      },
      buttonPrimary: {
        border: '1px solid transparent', background: 'var(--dsw-alias-brand-primary)',
        color: 'var(--dsw-alias-bg-base)', fontWeight: 600,
      },
      buttonDanger: {
        border: '1px solid color-mix(in srgb, var(--dsw-alias-state-error-primary) 40%, transparent)',
        color: 'var(--dsw-alias-state-error-primary)',
      },
      buttonDisabled: { opacity: 0.45, cursor: 'not-allowed' },
      iconButton: {
        display: 'grid', placeItems: 'center', width: 26, height: 26, padding: 0, cursor: 'pointer',
        border: '1px solid var(--dsw-alias-border-l1)', borderRadius: 8, background: 'transparent',
        color: 'var(--dsw-alias-label-secondary)',
      },
      iconButtonDisabled: { opacity: 0.4, cursor: 'not-allowed' },
      iconButtonDanger: { color: 'var(--dsw-alias-state-error-primary)' },
      scopeBar: { display: 'flex', alignItems: 'center', gap: 6, padding: '8px 14px', overflowX: 'auto', borderBottom: '1px solid var(--dsw-alias-border-l1)' },
      scopeChip: {
        display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 10px', cursor: 'pointer',
        border: '1px solid var(--dsw-alias-border-l1)', borderRadius: 20, background: 'transparent',
        color: 'var(--dsw-alias-label-secondary)', fontSize: 12, whiteSpace: 'nowrap',
      },
      scopeChipActive: { border: `1px solid ${ACCENT}`, color: 'var(--dsw-alias-label-primary)' },
      noteList: { display: 'flex', flexDirection: 'column', border: '1px solid var(--dsw-alias-border-l1)', borderRadius: 8, overflow: 'hidden' },
      noteRow: {
        display: 'flex', alignItems: 'center', gap: 9, padding: '8px 12px', cursor: 'pointer',
        border: 0, borderTop: '1px solid var(--dsw-alias-border-l1)', background: 'transparent',
        color: 'var(--dsw-alias-label-primary)', textAlign: 'left', fontSize: 12, minWidth: 0,
      },
      noteRowFirst: { borderTop: 0 },
      noteSummary: { flex: '1 1 auto', minWidth: 0, fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
      notePlain: { padding: '8px 12px', borderTop: '1px solid var(--dsw-alias-border-l1)', fontSize: 12, color: 'var(--dsw-alias-label-secondary)', overflowWrap: 'anywhere' },
      fileChip: {
        display: 'inline-flex', alignItems: 'center', padding: '1px 6px', borderRadius: 4,
        border: '1px solid var(--dsw-alias-border-l1)', fontSize: 11, fontFamily: MONO,
        color: 'var(--dsw-alias-label-secondary)', maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
      },
      settledRow: {
        display: 'flex', alignItems: 'center', gap: 9, width: '100%', padding: '8px 12px', cursor: 'pointer',
        border: '1px solid var(--dsw-alias-border-l1)', borderRadius: 8, background: 'transparent',
        color: 'var(--dsw-alias-label-secondary)', textAlign: 'left', fontSize: 11,
      },
      detailTop: { display: 'flex', flexDirection: 'column', gap: 8, padding: '14px 18px', borderBottom: '1px solid var(--dsw-alias-border-l1)' },
      breadcrumb: { display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--dsw-alias-label-secondary)' },
      crumbButton: { border: 0, background: 'transparent', padding: 0, cursor: 'pointer', color: 'var(--dsw-alias-label-secondary)', fontSize: 12 },
      detailTitleRow: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
      detailTitle: { fontSize: 20, fontWeight: 600, lineHeight: 1.3, minWidth: 0, overflowWrap: 'anywhere' },
      detailBody: { flex: '1 1 auto', minHeight: 0, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 14, padding: '14px 18px' },
      detailSection: { display: 'flex', flexDirection: 'column', gap: 6 },
      detailLabel: { fontSize: 12, fontWeight: 600, color: 'var(--dsw-alias-label-tertiary)' },
      detailText: { fontSize: 13, lineHeight: 1.6, overflowWrap: 'anywhere' },
      depRow: { display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0', borderTop: '1px solid var(--dsw-alias-border-l1)', minWidth: 0 },
      depTitle: { flex: '1 1 auto', minWidth: 0, fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
      depId: { fontSize: 11, fontFamily: MONO, color: 'var(--dsw-alias-label-tertiary)' },
      actionBar: { position: 'relative', display: 'flex', alignItems: 'center', gap: 8, padding: '10px 18px', borderTop: '1px solid var(--dsw-alias-border-l1)' },
      menu: {
        position: 'absolute', zIndex: 21, minWidth: 168, padding: 4, background: 'var(--dsw-alias-bg-base)',
        border: '1px solid var(--dsw-alias-border-l2)', borderRadius: 8, display: 'flex', flexDirection: 'column',
        boxShadow: 'var(--dsw-elevation-panel)',
      },
      menuOverlay: { position: 'absolute', inset: 0, zIndex: 20, background: 'transparent' },
      menuItem: {
        display: 'flex', alignItems: 'center', gap: 6, padding: '6px 10px', cursor: 'pointer',
        border: 0, borderRadius: 6, background: 'transparent', color: 'var(--dsw-alias-label-primary)',
        fontSize: 12, textAlign: 'left', whiteSpace: 'nowrap',
      },
      menuItemDanger: { color: 'var(--dsw-alias-state-error-primary)' },
      menuItemDisabled: { opacity: 0.45, cursor: 'not-allowed' },
      overlay: {
        position: 'absolute', inset: 0, zIndex: 30, display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: 16, background: 'var(--dsw-alias-bg-mask-2)', boxSizing: 'border-box',
      },
      dialog: {
        width: 'min(440px, 100%)', maxHeight: '100%', overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 10,
        padding: '14px 18px', boxSizing: 'border-box', background: 'var(--dsw-alias-bg-base)',
        border: '1px solid var(--dsw-alias-border-l2)', borderRadius: 12, boxShadow: 'var(--dsw-elevation-panel)',
      },
      dialogTitle: { display: 'flex', alignItems: 'center', gap: 8 },
      dialogTitleText: { flex: '1 1 auto', fontSize: 13, fontWeight: 600 },
      dialogText: { fontSize: 12, lineHeight: 1.6, color: 'var(--dsw-alias-label-secondary)', overflowWrap: 'anywhere' },
      field: { display: 'flex', flexDirection: 'column', gap: 4 },
      fieldLabel: { fontSize: 11, color: 'var(--dsw-alias-label-tertiary)' },
      input: {
        width: '100%', boxSizing: 'border-box', background: 'var(--dsw-alias-bg-base)',
        border: '1px solid var(--dsw-alias-border-l2)', borderRadius: 8,
        color: 'var(--dsw-alias-label-primary)', padding: '6px 8px', fontSize: 12,
      },
      textarea: {
        width: '100%', boxSizing: 'border-box', minHeight: 120, resize: 'vertical',
        background: 'var(--dsw-alias-bg-base)', border: '1px solid var(--dsw-alias-border-l2)',
        borderRadius: 8, color: 'var(--dsw-alias-label-primary)', padding: '6px 8px', fontSize: 12,
      },
      dialogActions: { display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 2 },
      errorText: { fontSize: 11, color: 'var(--dsw-alias-state-error-primary)', overflowWrap: 'anywhere' },
      emptyBox: {
        display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 8, padding: '16px 18px',
        border: '1px dashed var(--dsw-alias-border-l2)', borderRadius: 8, color: 'var(--dsw-alias-label-secondary)',
      },
      skeleton: { height: 12, borderRadius: 4, background: 'var(--dsw-alias-bg-skeleton)' },
    }

    function mix(token, percent, base) {
      return `color-mix(in srgb, ${token} ${percent}%, ${base})`
    }

    function isDarkTheme() {
      const body = globalThis.document?.body
      return body !== undefined && body.hasAttribute('data-ds-dark-theme')
    }

    function surfaces(dark) {
      return {
        lane: mix('var(--dsw-alias-label-primary)', dark ? 4 : 5, 'var(--dsw-alias-bg-base)'),
        card: dark ? mix('var(--dsw-alias-label-primary)', 9, 'var(--dsw-alias-bg-base)') : 'var(--dsw-alias-bg-base)',
        hover: 'var(--dsw-alias-interactive-bg-hover)',
        railActive: mix('var(--dsw-alias-label-primary)', 7, 'var(--dsw-specific-sidebar-fill)'),
      }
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
      return h('svg', {
        width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
        strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true,
      }, shapes.map((shape, index) => (typeof shape === 'string'
        ? h('path', { key: index, d: shape })
        : h(shape.type, { key: index, ...shape.attrs }))))
    }

    const ICONS = {
      plus: size => svgIcon(size, ICON_PATHS.plus),
      refresh: size => svgIcon(size, ICON_PATHS['refresh-cw']),
      doctor: size => svgIcon(size, ICON_PATHS['shield-check']),
      folder: size => svgIcon(size, ICON_PATHS.folder),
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
      return h('span', {
        style: {
          ...styles.pill,
          color,
          border: `1px solid ${muted(color, solid ? 40 : 55)}`,
          background: solid ? muted(color, 14) : 'transparent',
        },
        title: options.title,
      },
        options.dot === true ? h('span', { style: { ...styles.pillDot, background: color } }) : null,
        text,
      )
    }

    function statusDot(color, size = 5) {
      return h('span', { style: { width: size, height: size, borderRadius: size, background: color, flex: '0 0 auto' } })
    }

    function derivedPill(card) {
      if (card === undefined || card.error !== undefined) return null
      if (card.state === 'done' || card.state === 'dropped') return null
      if (card.blocked === true) {
        const deps = card['depends-on'] ?? []
        return pill('阻塞', BLOCKED_COLOR, { title: deps.length > 0 ? `等待 ${deps.length} 张上游` : '上游未完成' })
      }
      if (card.ready === true) return pill('可开始', READY_COLOR)
      return null
    }

    function metaText(children) {
      return h('span', { style: styles.meta }, children)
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

    function CardNode({ placement, surface, selected, hovered, transition, onOpen, onHover, onFocusChange }) {
      const [focused, setFocused] = React.useState(false)
      const card = placement.card
      const color = CARD_COLORS[card.state] ?? 'var(--dsw-alias-label-tertiary)'
      const deps = card['depends-on'] ?? []
      const criteria = card['done-criteria'] ?? []
      return h('div', {
        style: {
          ...styles.card,
          left: placement.x,
          top: placement.y,
          background: surface.card,
          backgroundImage: hovered ? 'linear-gradient(var(--dsw-alias-interactive-bg-hover), var(--dsw-alias-interactive-bg-hover))' : 'none',
          borderColor: selected ? ACCENT : (hovered ? 'var(--dsw-alias-border-l2)' : 'var(--dsw-alias-border-l1)'),
          boxShadow: selected ? `0 0 0 1px ${ACCENT}` : (focused ? `0 0 0 2px ${ACCENT}` : 'none'),
          transition,
          zIndex: 2,
        },
        role: 'button',
        tabIndex: 0,
        'aria-label': `${card.title || card.id}，${CARD_LABELS[card.state] || card.state}`,
        title: `${card.title || card.id} · ${CARD_LABELS[card.state] || card.state}`,
        onClick: () => onOpen(card.id),
        onMouseEnter: () => onHover(card.id),
        onMouseLeave: () => onHover(''),
        onFocus: () => { setFocused(true); onFocusChange(card.id) },
        onBlur: () => { setFocused(false); onFocusChange('') },
        onKeyDown: event => {
          if (event.key !== 'Enter' && event.key !== ' ') return
          event.preventDefault()
          onOpen(card.id)
        },
      },
      h('div', { style: styles.cardTop },
        statusDot(color),
        h('span', { style: styles.cardState }, CARD_LABELS[card.state] || card.state),
        h('span', { style: styles.spacer }),
        derivedPill(card),
      ),
      h('div', { style: styles.cardTitle }, card.title || card.id),
      card.goal ? h('div', { style: styles.cardGoal }, card.goal) : null,
      h('div', { style: styles.cardFooter },
        h('span', { style: { ...styles.cardFooterText, flex: '1 1 auto', minWidth: 0 }, title: deps.join(', ') }, deps.length === 0 ? '无上游' : (deps.length === 1 ? deps[0] : `${deps[0]} +${deps.length - 1}`)),
        criteria.length > 0 ? h('span', { style: { ...styles.cardFooterText, flex: '0 0 auto' } }, `验收 ${criteria.length} 条`) : null,
      ),
      )
    }

    function ScopeBoard(props) {
      const [data, setData] = useState({ loading: true })
      const [reloadKey, setReloadKey] = useState(0)
      const [selectedScopeId, setSelectedScopeId] = useState('')
      const [view, setView] = useState('board')
      const [selectedCardId, setSelectedCardId] = useState('')
      const [hoveredCardId, setHoveredCardId] = useState('')
      const [focusedCardId, setFocusedCardId] = useState('')
      const [busy, setBusy] = useState(false)
      const [actionError, setActionError] = useState('')
      const [doctorReports, setDoctorReports] = useState({})
      const [doctorView, setDoctorView] = useState('')
      const [dialog, setDialog] = useState(null)
      const [draft, setDraft] = useState({})
      const [width, setWidth] = useState(0)
      const [dark, setDark] = useState(false)
      const [reduceMotion, setReduceMotion] = useState(false)
      const [menu, setMenu] = useState('')
      const [settledOpen, setSettledOpen] = useState(false)
      const [rootDismissed, setRootDismissed] = useState(false)
      const rootRef = useRef(null)
      const boardBodyRef = useRef(null)
      const savedScrollTop = useRef(0)
      const visible = props?.visible !== false
      const ctx = props?.ctx
      const sessionScope = props?.scope
      const surface = surfaces(dark)
      const transition = reduceMotion ? 'none' : 'background-color 120ms ease, border-color 120ms ease, box-shadow 120ms ease, opacity 120ms ease'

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
        const body = globalThis.document?.body
        if (body === undefined) return undefined
        const sync = () => setDark(body.hasAttribute('data-ds-dark-theme'))
        sync()
        const observer = new MutationObserver(sync)
        observer.observe(body, { attributes: true, attributeFilter: ['data-ds-dark-theme'] })
        return () => observer.disconnect()
      }, [])

      useEffect(() => {
        const media = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
        if (media === undefined) return undefined
        const sync = () => setReduceMotion(media.matches)
        sync()
        media.addEventListener?.('change', sync)
        return () => media.removeEventListener?.('change', sync)
      }, [])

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
        if (dialog === null && menu === '') return undefined
        const onKeyDown = event => {
          if (event.key !== 'Escape') return
          setDialog(null)
          setMenu('')
        }
        globalThis.addEventListener('keydown', onKeyDown)
        return () => globalThis.removeEventListener('keydown', onKeyDown)
      }, [dialog, menu])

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
        const pick = ctx?.uiWorkspace?.pickDirectory
        if (typeof pick !== 'function') {
          setActionError('当前环境没有目录选择器')
          return
        }
        try {
          const path = await pick()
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

      function openNote(notesDir, file) {
        if (typeof ctx?.betterSidebar?.openFile !== 'function' || typeof notesDir !== 'string') {
          setActionError('当前环境无法打开文件')
          return
        }
        ctx.betterSidebar.openFile(sessionScope, `${notesDir}/${file}`, file)
      }

      function openRawFile(file) {
        if (typeof ctx?.betterSidebar?.openFile !== 'function' || typeof file !== 'string') {
          setActionError('当前环境无法打开文件')
          return
        }
        const name = file.split(/[\\/]/).pop() || file
        ctx.betterSidebar.openFile(sessionScope, file, name)
      }

      function openCard(id) {
        savedScrollTop.current = boardBodyRef.current?.scrollTop ?? 0
        setSelectedCardId(id)
        setView('detail')
        setMenu('')
      }

      function backToBoard() {
        setView('board')
        setMenu('')
      }

      function requestConfirm(title, message, confirmLabel, danger, run) {
        setDialog({ kind: 'confirm', title, message, confirmLabel, danger, run })
      }

      function updateCardState(next) {
        if (next === 'dropped') {
          requestConfirm('丢弃卡片', `丢弃「${card.title || card.id}」后不可恢复，确定继续？`, '丢弃', true, () => call('card_update', { scope: current.id, card: card.id, state: 'dropped' }))
          return
        }
        call('card_update', { scope: current.id, card: card.id, state: next })
      }

      function archiveScope() {
        requestConfirm('归档 scope', `归档「${current.title || current.id}」后从活跃列表移出，确定继续？`, '归档', false, () => call('scope_archive', { scope: current.id }))
      }

      function removeScope() {
        requestConfirm('删除 scope', `删除「${current.title || current.id}」会永久移除它的卡片与 notes，不可恢复。`, '删除', true, () => call('scope_delete', { scope: current.id }))
      }

      function scopeActionButton({ label, title, icon, danger, disabled, onClick }) {
        return h('button', {
          type: 'button',
          style: {
            ...styles.iconButton,
            ...(danger === true ? styles.iconButtonDanger : null),
            ...(disabled === true ? styles.iconButtonDisabled : null),
          },
          title,
          'aria-label': label,
          'aria-disabled': disabled === true ? 'true' : undefined,
          onClick: disabled === true ? event => event.preventDefault() : onClick,
        }, icon(13))
      }

      function startNewCard(dependencies = []) {
        setDraft({ cardDeps: dependencies.join(', ') })
        setDialog({ kind: 'newCard' })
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
        const deps = (draft.cardDeps ?? '').split(',').map(item => item.trim()).filter(Boolean)
        const created = await call('card_create', {
          scope: current.id, id, title,
          goal: (draft.cardGoal ?? '').trim() || title,
          'depends-on': deps,
        })
        if (created) {
          setSelectedCardId(id)
          setView('board')
          setDialog(null)
          setDraft({})
        }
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
        return h('div', { style: styles.noteList },
          notes.map((note, index) => {
            if (typeof note === 'string') {
              return h('div', { key: `s${index}`, style: { ...styles.notePlain, borderTop: index === 0 ? 0 : styles.notePlain.borderTop } }, note)
            }
            const file = typeof note?.file === 'string' ? note.file : ''
            const label = typeof note?.summary === 'string' && note.summary !== '' ? note.summary : file
            if (file === '') {
              return h('div', { key: `f${index}`, style: { ...styles.notePlain, borderTop: index === 0 ? 0 : styles.notePlain.borderTop } }, label || '（空 note）')
            }
            return h('button', {
              key: `f${index}`,
              type: 'button',
              style: { ...styles.noteRow, borderTop: index === 0 ? 0 : styles.noteRow.borderTop },
              onClick: () => openNote(notesDir, file),
              title: `打开 ${file}`,
            },
            h('span', { style: { color: 'var(--dsw-alias-label-tertiary)', flex: '0 0 auto' } }, ICONS.quote(12)),
            h('span', { style: styles.noteSummary }, label || file),
            h('span', { style: styles.fileChip }, file),
            h('span', { style: { color: 'var(--dsw-alias-label-tertiary)', flex: '0 0 auto' } }, ICONS.chevronRight(12)),
            )
          }),
        )
      }

      function graphView() {
        const activeCards = cards.filter(item => item.error === undefined && (item.state === 'todo' || item.state === 'doing' || item.state === 'review'))
        if (activeCards.length === 0) {
          return h('div', { style: styles.emptyBox },
            h('span', null, '这个 scope 还没有活跃卡片。'),
            h('button', { type: 'button', style: { ...styles.button, ...styles.buttonPrimary }, onClick: () => startNewCard() }, '新建卡片'),
          )
        }
        const layout = layoutGraph(activeCards)
        const lastLane = layout.lanes[layout.lanes.length - 1]
        const lastLaneCards = layout.placements.filter(placement => placement.level === lastLane.level).map(placement => placement.card.id)
        const tileY = CARD.pad + CARD.head + lastLaneCards.length * CARD.height + lastLaneCards.length * CARD.cardGap
        const highlight = hoveredCardId || selectedCardId || focusedCardId
        return h('div', { style: styles.graphScroll },
          h('div', { style: { ...styles.graphCanvas, width: layout.width, height: layout.height } },
            layout.lanes.map(lane => h('div', {
              key: `lane-${lane.level}`,
              style: { ...styles.lane, left: lane.x, width: CARD.lane, height: layout.height, background: surface.lane },
            })),
            h('svg', {
              style: styles.edgeLayer,
              width: layout.width,
              height: layout.height,
              viewBox: `0 0 ${layout.width} ${layout.height}`,
            }, layout.edges.map(edge => h('path', {
              key: edge.key,
              d: edge.d,
              fill: 'none',
              stroke: highlight !== '' && (edge.source === highlight || edge.target === highlight)
                ? ACCENT
                : mix('var(--dsw-alias-label-tertiary)', 55, 'transparent'),
              strokeWidth: highlight !== '' && (edge.source === highlight || edge.target === highlight) ? 1.5 : 1,
            }))),
            layout.lanes.map(lane => h('div', {
              key: `head-${lane.level}`,
              style: { ...styles.laneHead, left: lane.x + CARD.pad, top: CARD.pad },
            },
            h('span', { style: { fontWeight: 600 } }, `第 ${lane.level + 1} 层`),
            h('span', { style: styles.laneHeadCount }, `${lane.count} 张`),
            )),
            layout.placements.map(placement => h(CardNode, {
              key: placement.card.id,
              placement,
              surface,
              transition,
              selected: placement.card.id === selectedCardId,
              hovered: placement.card.id === hoveredCardId,
              onOpen: openCard,
              onHover: setHoveredCardId,
              onFocusChange: setFocusedCardId,
            })),
            h('button', {
              type: 'button',
              style: { ...styles.addTile, left: lastLane.x + CARD.pad, top: tileY },
              onClick: () => startNewCard(lastLaneCards),
              title: '新建下游卡片，自动带上 depends-on',
            },
            h('span', { style: { color: 'var(--dsw-alias-label-tertiary)' } }, ICONS.plus(14)),
            h('span', { style: { fontSize: 11, color: 'var(--dsw-alias-label-secondary)' } }, '新建下游卡片'),
            h('span', { style: { fontSize: 11, color: 'var(--dsw-alias-label-tertiary)' } }, '自动补 depends-on'),
            ),
          ),
        )
      }

      function doctorBanner() {
        if (doctorView === '' || doctorReports[doctorView] === undefined) return null
        const report = doctorReports[doctorView]
        const errors = report.errors ?? []
        const warnings = report.warnings ?? []
        const items = [...errors.map(item => ({ ...item, level: 'error' })), ...warnings.map(item => ({ ...item, level: 'warn' }))]
        return h('div', {
          style: {
            display: 'flex', flexDirection: 'column', gap: 6, padding: '10px 12px', borderRadius: 8,
            border: '1px solid ' + muted(errors.length > 0 ? 'var(--dsw-alias-state-error-primary)' : 'var(--dsw-alias-state-warn-primary)', 40),
            background: muted(errors.length > 0 ? 'var(--dsw-alias-state-error-primary)' : 'var(--dsw-alias-state-warn-primary)', 8),
          },
        },
        h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, fontWeight: 600 } },
          h('span', { style: { color: errors.length > 0 ? 'var(--dsw-alias-state-error-primary)' : 'var(--dsw-alias-state-warn-primary)' } }, ICONS.doctor(14)),
          h('span', null, `${doctorView === 'scope' ? `doctor · 当前 scope${report.scopeId ? `（${report.scopeId}）` : ''}` : 'doctor · 全部'}：${errors.length} 个错误，${warnings.length} 个警告`),
          h('span', { style: styles.spacer }),
          h('button', { type: 'button', style: { ...styles.button, height: 24, padding: '0 8px' }, onClick: () => setDoctorView('') }, '收起'),
        ),
        items.length === 0
          ? h('div', { style: styles.hint }, doctorView === 'scope' ? '当前 scope 没有发现问题。' : '没有发现问题。')
          : items.map((item, index) => h('div', { key: index, style: { display: 'flex', alignItems: 'baseline', gap: 6, fontSize: 11, overflowWrap: 'anywhere' } },
            h('span', { style: { color: item.level === 'error' ? 'var(--dsw-alias-state-error-primary)' : 'var(--dsw-alias-state-warn-primary)', flex: '0 0 auto' } }, item.level === 'error' ? '错误' : '警告'),
            item.file ? h('button', { type: 'button', style: { ...styles.crumbButton, fontFamily: MONO, maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, onClick: () => openRawFile(item.file), title: item.file }, item.file) : null,
            h('span', { style: { color: 'var(--dsw-alias-label-secondary)' } }, item.message),
          )),
        )
      }

      function settledSection() {
        const settledCards = cards.filter(item => item.error === undefined && (item.state === 'done' || item.state === 'dropped'))
        if (settledCards.length === 0) return null
        return h('div', { style: styles.section },
          h('button', {
            type: 'button',
            style: { ...styles.settledRow },
            onClick: () => setSettledOpen(value => !value),
          },
          h('span', { style: { color: 'var(--dsw-alias-label-tertiary)' } }, ICONS.check(12)),
          h('span', { style: { flex: '1 1 auto', color: 'var(--dsw-alias-label-secondary)' } }, `已完结 · ${settledCards.length}`),
          h('span', { style: styles.hint }, settledOpen ? '收起' : '展开'),
          ),
          settledOpen
            ? h('div', { style: { display: 'flex', flexDirection: 'column', gap: 4 } },
              settledCards.map(item => h('button', {
                key: item.id,
                type: 'button',
                style: { ...styles.settledRow },
                onClick: () => openCard(item.id),
              },
              statusDot(CARD_COLORS[item.state] || 'var(--dsw-alias-label-tertiary)'),
              h('span', { style: { flex: '1 1 auto', fontSize: 12, color: 'var(--dsw-alias-label-primary)' } }, item.title || item.id),
              h('span', { style: { ...styles.depId } }, item.id),
              h('span', { style: styles.hint }, CARD_LABELS[item.state] || item.state),
              )),
            )
            : null,
        )
      }

      function scopeHeader() {
        const counts = countCards(current)
        const stateLabel = SCOPE_LABELS[current.state] || current.state
        const canMarkDone = current.state === 'active' || current.state === 'paused'
        const canAbandon = current.archived !== true && current.state !== 'abandoned'
        const canTogglePause = current.archived !== true && (current.state === 'active' || current.state === 'paused')
        const allSettled = cards.filter(item => item.error === undefined).every(item => item.state === 'done' || item.state === 'dropped')
        const canArchive = current.archived !== true && (current.state === 'done' || current.state === 'abandoned') && allSettled
        const openCards = cards.filter(item => item.error === undefined && item.state !== 'done' && item.state !== 'dropped').length
        const blockedReason = current.archived === true ? '已归档 scope 不可修改状态' : `当前状态为「${stateLabel}」`
        const archiveReason = current.state !== 'done' && current.state !== 'abandoned'
          ? `当前状态为「${stateLabel}」，不能归档`
          : `仍有 ${openCards} 张卡片未完结`
        return h('div', { style: styles.header },
          h('div', { style: styles.headerRow },
            h('span', { style: styles.scopeTitle }, current.title || current.id),
            pill(SCOPE_LABELS[current.state] || current.state, SCOPE_COLORS[current.state] || 'var(--dsw-alias-label-tertiary)', { solid: true, dot: true }),
            current.archived === true ? pill('已归档', 'var(--dsw-alias-label-tertiary)', { solid: true, dot: true }) : null,
            h('span', { style: styles.spacer }),
            scopeActionButton({
              label: current.state === 'paused' ? '恢复' : '暂停',
              title: busy === true ? '操作进行中' : (canTogglePause ? (current.state === 'paused' ? '把 scope 状态恢复为 active' : '把 scope 状态设为 paused') : `${blockedReason}，不能暂停或恢复`),
              icon: current.state === 'paused' ? ICONS.play : ICONS.pause,
              disabled: busy || !canTogglePause,
              onClick: () => call('scope_update', { scope: current.id, state: current.state === 'paused' ? 'active' : 'paused' }),
            }),
            scopeActionButton({
              label: '标记完成',
              title: busy === true ? '操作进行中' : (canMarkDone ? '把 scope 状态设为 done' : `${blockedReason}，不能标记完成`),
              icon: ICONS.check,
              disabled: busy || !canMarkDone,
              onClick: () => call('scope_update', { scope: current.id, state: 'done' }),
            }),
            scopeActionButton({
              label: '放弃 scope',
              title: busy === true ? '操作进行中' : (canAbandon ? '把 scope 状态设为 abandoned' : `${blockedReason}，不能放弃`),
              icon: ICONS.trash,
              disabled: busy || !canAbandon,
              onClick: () => call('scope_update', { scope: current.id, state: 'abandoned' }),
            }),
            current.archived === true ? null : scopeActionButton({
              label: '归档 scope',
              title: busy === true ? '操作进行中' : (canArchive ? '把 scope 目录移到 archived/' : archiveReason),
              icon: ICONS.archive,
              disabled: busy || !canArchive,
              onClick: archiveScope,
            }),
            current.archived === true ? scopeActionButton({
              label: '删除 scope',
              title: busy === true ? '操作进行中' : '永久删除该 scope 及其卡片与 notes',
              icon: ICONS.trash,
              danger: true,
              disabled: busy,
              onClick: removeScope,
            }) : null,
            h('button', {
              type: 'button', style: styles.iconButton, title: '刷新', 'aria-label': '刷新',
              onClick: () => setReloadKey(value => value + 1), disabled: busy,
            }, ICONS.refresh(13)),
            h('button', {
              type: 'button', style: styles.iconButton, title: 'scope_doctor（当前 scope）', 'aria-label': 'scope_doctor（当前 scope）',
              onClick: () => runDoctor('scope'),
            }, ICONS.doctor(13)),
          ),
          current.goal ? h('div', { style: styles.goal }, current.goal) : null,
          h('div', { style: styles.metaRow },
            current.created ? metaText(formatDate(current.created)) : null,
            metaText(`${counts.cards} 张卡 · ${counts.done} 已完成`),
            counts.review > 0 ? metaText(`${counts.review} 待确认`) : null,
            metaText(`${counts.notes} 条 note`),
            h('span', { style: styles.spacer }),
            h('button', { type: 'button', style: styles.button, onClick: startNote }, '写 note'),
            h('button', { type: 'button', style: { ...styles.button, ...styles.buttonPrimary }, onClick: () => startNewCard() }, '新建卡片'),
          ),
        )
      }

      function detailView(cardItem) {
        const upstream = cards.filter(item => item.error === undefined && (cardItem['depends-on'] ?? []).includes(item.id))
        const downstream = cards.filter(item => item.error === undefined && (item['depends-on'] ?? []).includes(cardItem.id))
        const others = cards.filter(item => item.error === undefined && item.id !== cardItem.id)
        const criteria = cardItem['done-criteria'] ?? []
        const blockedDownstream = downstream.filter(item => item.state !== 'done' && item.state !== 'dropped')
        const options = ['todo', 'doing', 'review', 'done', 'dropped']
        const depLine = (item, direction) => h('div', { key: `${direction}-${item.id}`, style: styles.depRow },
          statusDot(CARD_COLORS[item.state] || 'var(--dsw-alias-label-tertiary)'),
          h('button', { type: 'button', style: { ...styles.crumbButton, flex: '1 1 auto', minWidth: 0, textAlign: 'left', color: 'var(--dsw-alias-label-primary)' }, onClick: () => openCard(item.id) },
            h('span', { style: { fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block' } }, item.title || item.id)),
          h('span', { style: styles.depId }, item.id),
          h('span', { style: styles.hint }, CARD_LABELS[item.state] || item.state),
        )
        return [
          h('div', { key: 'top', style: styles.detailTop },
            h('div', { style: styles.breadcrumb },
              h('button', { type: 'button', style: { ...styles.crumbButton, display: 'inline-flex', alignItems: 'center', gap: 4 }, onClick: backToBoard },
                h('span', { style: { display: 'inline-flex' } }, ICONS.back(12)),
                h('span', null, `${current.title || current.id} / 卡片图`),
              ),
              h('span', null, '/'),
              h('span', null, '卡片详情'),
            ),
            h('div', { style: styles.detailTitleRow },
              h('span', { style: styles.detailTitle }, cardItem.title || cardItem.id),
              pill(CARD_LABELS[cardItem.state] || cardItem.state, CARD_COLORS[cardItem.state] || 'var(--dsw-alias-label-tertiary)', { solid: true, dot: true }),
              derivedPill(cardItem),
            ),
            h('div', { style: styles.metaRow },
              h('span', { style: styles.fileChip }, cardItem.id),
              metaText(`验收 ${criteria.length} 条`),
              metaText(`${(cardItem.notes ?? []).length} 条 note`),
              metaText(`上游 ${upstream.length} · 下游 ${downstream.length}`),
            ),
          ),
          h('div', { key: 'body', style: styles.detailBody },
            h('div', { style: styles.detailSection },
              h('div', { style: styles.detailLabel }, '目标'),
              h('div', { style: styles.detailText }, cardItem.goal || '未填写'),
            ),
            h('div', { style: styles.detailSection },
              h('div', { style: styles.detailLabel }, '验收标准'),
              criteria.length === 0
                ? h('div', { style: styles.hint }, '没有验收标准。')
                : criteria.map((criterion, index) => h('div', { key: index, style: { ...styles.depRow, gap: 6 } },
                  h('span', { style: { width: 5, height: 5, borderRadius: 3, background: 'var(--dsw-alias-label-tertiary)', flex: '0 0 auto' } }),
                  h('span', { style: styles.detailText }, criterion),
                )),
            ),
            h('div', { style: styles.detailSection },
              h('div', { style: styles.detailLabel }, '依赖关系'),
              h('div', { style: styles.hint }, '上游'),
              upstream.length === 0 ? h('div', { style: styles.hint }, '无上游') : upstream.map(item => depLine(item, 'up')),
              h('div', { style: { ...styles.hint, marginTop: 4 } }, '下游'),
              downstream.length === 0 ? h('div', { style: styles.hint }, '无下游') : downstream.map(item => depLine(item, 'down')),
            ),
            h('div', { style: styles.detailSection },
              h('div', { style: styles.sectionHead },
                h('span', { style: styles.detailLabel }, `Notes · ${(cardItem.notes ?? []).length}`),
                h('button', { type: 'button', style: { ...styles.crumbButton, marginLeft: 'auto' }, onClick: startNote }, '+ 写 note'),
              ),
              noteRows(cardItem, current.notesDir) ?? h('div', { style: styles.hint }, '还没有 note。'),
            ),
            others.length === 0 ? null : h('div', { style: styles.detailSection },
              h('div', { style: styles.detailLabel }, `同 scope 其他卡片 · ${others.length}`),
              others.map(item => h('div', { key: item.id, style: styles.depRow },
                statusDot(CARD_COLORS[item.state] || 'var(--dsw-alias-label-tertiary)'),
                h('button', { type: 'button', style: { ...styles.crumbButton, flex: '1 1 auto', minWidth: 0, textAlign: 'left', color: 'var(--dsw-alias-label-primary)' }, onClick: () => openCard(item.id) },
                  h('span', { style: { fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block' } }, item.title || item.id)),
                h('span', { style: styles.depId }, item.id),
                derivedPill(item),
              )),
            ),
          ),
          h('div', { key: 'action', style: styles.actionBar },
            actionError ? h('span', { style: styles.errorText }, actionError) : null,
            h('span', { style: styles.spacer }),
            h('span', { style: { position: 'relative', display: 'flex', alignItems: 'center', gap: 8 } },
                h('button', {
                  type: 'button', style: styles.button,
                  onClick: () => setMenu(menu === 'state' ? '' : 'state'),
                  'aria-haspopup': 'menu', 'aria-expanded': menu === 'state',
                },
                statusDot(CARD_COLORS[cardItem.state] || 'var(--dsw-alias-label-tertiary)', 6),
                h('span', null, CARD_LABELS[cardItem.state] || cardItem.state),
                h('span', { style: { color: 'var(--dsw-alias-label-tertiary)' } }, ICONS.chevronDown(10)),
                ),
            h('button', { type: 'button', style: styles.button, onClick: startNote }, '写 note'),
            cardItem.state === 'done' || cardItem.state === 'dropped'
              ? null
              : h('button', { type: 'button', style: { ...styles.button, ...styles.buttonPrimary }, onClick: () => updateCardState('done') }, cardItem.state === 'review' ? '确认完成' : '标记完成'),
            menu === 'state'
              ? h('div', { style: { ...styles.menu, bottom: '100%', left: 0, marginBottom: 4 } },
                options.map(value => {
                  const disabled = value === 'dropped' && blockedDownstream.length > 0
                  return h('button', {
                    key: value,
                    type: 'button',
                    style: { ...styles.menuItem, ...(disabled ? styles.menuItemDisabled : null) },
                    disabled,
                    title: disabled ? `仍有 ${blockedDownstream.length} 张下游未完成` : undefined,
                    onClick: () => { setMenu(''); updateCardState(value) },
                  },
                  statusDot(CARD_COLORS[value], 6),
                  h('span', null, CARD_LABELS[value]),
                  cardItem.state === value ? h('span', { style: { marginLeft: 'auto', color: 'var(--dsw-alias-label-tertiary)' } }, '当前') : null,
                  )
                }),
              )
              : null,
              ),
          ),
        ]
      }

      function boardView() {
        const count = countCards(current)
        const noteList = noteRows(current, current.notesDir)
        if (current.error !== undefined) {
          return [
            h('div', { key: 'header', style: styles.header },
              h('div', { style: styles.headerRow }, h('span', { style: styles.scopeTitle }, current.id)),
            ),
            h('div', { key: 'body', style: styles.body },
              h('div', { style: styles.emptyBox },
                h('div', { style: { fontSize: 13, fontWeight: 600, color: 'var(--dsw-alias-state-error-primary)' } }, '这个 scope 读取失败'),
                h('div', null, current.error),
              ),
            ),
          ]
        }
        return [
          h('div', { key: 'header' }, scopeHeader()),
          h('div', { key: 'body', ref: boardBodyRef, style: styles.body },
            actionError ? h('div', { style: styles.errorText }, actionError) : null,
            doctorBanner(),
            h('div', { style: styles.section },
              h('div', { style: styles.sectionHead },
                h('span', { style: styles.sectionTitle }, '卡片图'),
                h('span', { style: styles.hint }, '按依赖层级排列'),
                count.review > 0 ? h('span', { style: styles.hint }, `${count.review} 张待确认`) : null,
                h('span', { style: styles.legend },
                  h('span', { style: styles.legendItem }, statusDot(READY_COLOR), '可开始'),
                  h('span', { style: styles.legendItem }, statusDot(BLOCKED_COLOR), '阻塞'),
                  h('span', { style: styles.legendItem }, statusDot('var(--dsw-alias-label-tertiary)'), '已完结'),
                ),
              ),
              graphView(),
            ),
            settledSection(),
            cards.some(item => item.error !== undefined)
              ? h('div', { style: styles.section },
                h('div', { style: styles.sectionHead }, h('span', { style: styles.sectionTitle }, '读取异常的卡片')),
                cards.filter(item => item.error !== undefined).map(item => h('div', { key: item.id, style: { ...styles.errorText, fontFamily: MONO } }, `${item.id}：${item.error}`)),
              )
              : null,
            noteList === null ? null : h('div', { style: styles.section },
              h('div', { style: styles.sectionHead },
                h('span', { style: styles.sectionTitle }, `Notes · ${count.notes}`),
                h('span', { style: styles.hint }, '点击打开正文'),
              ),
              noteList,
            ),
          ),
        ]
      }
      function collapsedBar() {
        return h('div', { style: styles.scopeBar },
          liveScopes.map(scope => h('button', {
            key: scope.id,
            type: 'button',
            style: { ...styles.scopeChip, ...(scope.id === current?.id ? styles.scopeChipActive : null) },
            onClick: () => { setSelectedScopeId(scope.id); setSelectedCardId(''); setView('board') },
          },
          statusDot(SCOPE_COLORS[scope.state] || 'var(--dsw-alias-label-tertiary)', 6),
          scope.title || scope.id,
          )),
          archivedScopes.length === 0 ? null : h('button', {
            type: 'button',
            style: styles.scopeChip,
            onClick: () => { if (archivedScopes[0] !== undefined) { setSelectedScopeId(archivedScopes[0].id); setSelectedCardId(''); setView('board') } },
          }, `已归档 ${archivedScopes.length}`),
          h('button', { type: 'button', style: styles.scopeChip, onClick: startNewScope }, '＋ 新建 scope'),
          h('span', { style: styles.spacer }),
          h('button', { type: 'button', style: styles.iconButton, title: '选择数据目录', onClick: chooseRoot }, ICONS.folder(13)),
          h('button', { type: 'button', style: styles.iconButton, title: 'scope_doctor（全量）', onClick: () => runDoctor('all') }, ICONS.doctor(13)),
        )
      }

      function railView() {
        const globalDoctor = doctorReports.all ?? null
        return h('div', { style: styles.rail },
          h('div', { style: styles.railHeader },
            h('span', { style: { color: 'var(--dsw-alias-label-secondary)' } }, ICONS.folder(15)),
            h('span', { style: styles.railTitle }, 'Scope Graph'),
            h('span', { style: styles.spacer }),
            h('button', { type: 'button', style: styles.railIconButton, title: '选择数据目录', 'aria-label': '选择数据目录', onClick: chooseRoot }, ICONS.folder(13)),
          ),
          h('button', { type: 'button', style: styles.rootChip, onClick: chooseRoot, title: data.root ?? '选择数据目录' },
            h('span', { style: { color: 'var(--dsw-alias-label-tertiary)' } }, ICONS.folder(12)),
            h('span', { style: styles.rootPath }, data.root ?? '未配置'),
            h('span', { style: { width: 5, height: 5, borderRadius: 3, background: 'var(--dsw-alias-state-success-primary)' } }),
          ),
          data.root === undefined ? null : h('div', { style: styles.groupLabel }, '活跃'),
          h('div', { style: styles.railList },
            liveScopes.map(scope => h('button', {
              key: scope.id,
              type: 'button',
              style: { ...styles.scopeItem, ...(scope.id === current?.id ? styles.scopeItemActive : null) },
              onClick: () => { setSelectedScopeId(scope.id); setSelectedCardId(''); setView('board'); setMenu('') },
            },
            h('div', { style: styles.scopeItemRow },
              statusDot(SCOPE_COLORS[scope.state] || 'var(--dsw-alias-label-tertiary)', 6),
              h('span', { style: styles.scopeItemName }, scope.title || scope.id),
            ),
            h('span', { style: styles.scopeItemMeta },
              `${SCOPE_LABELS[scope.state] || scope.state} · ${countCards(scope).cards} 卡 · ${countCards(scope).todo} 待办`),
            )),
          ),
          archivedScopes.length === 0 ? null : h('div', { style: { display: 'flex', flexDirection: 'column', gap: 2 } },
            h('div', { style: styles.groupLabel }, '已归档'),
            archivedScopes.map(scope => h('button', {
              key: scope.id,
              type: 'button',
              style: { ...styles.scopeItem, ...(scope.id === current?.id ? styles.scopeItemActive : null) },
              onClick: () => { setSelectedScopeId(scope.id); setSelectedCardId(''); setView('board'); setMenu('') },
            },
            h('div', { style: styles.scopeItemRow },
              statusDot(SCOPE_COLORS[scope.state] || 'var(--dsw-alias-label-tertiary)', 6),
              h('span', { style: { ...styles.scopeItemName, ...styles.scopeItemNameIdle } }, scope.title || scope.id),
            ),
            h('span', { style: styles.scopeItemMeta }, scope.error !== undefined ? '读取异常' : `已归档 · ${countCards(scope).cards} 卡`),
            )),
          ),
          h('div', { style: styles.spacer }),
          h('button', {
            type: 'button',
            style: { ...styles.doctorCard, ...(globalDoctor !== null && (globalDoctor.errors ?? []).length > 0 ? styles.doctorCardError : null) },
            onClick: () => runDoctor('all'),
          },
          h('span', { style: { display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 500, color: globalDoctor !== null && (globalDoctor.errors ?? []).length > 0 ? 'var(--dsw-alias-state-error-primary)' : 'var(--dsw-alias-label-secondary)' } },
            ICONS.doctor(12),
            globalDoctor === null
              ? 'scope_doctor'
              : `${(globalDoctor.errors ?? []).length + (globalDoctor.warnings ?? []).length} 项问题`,
          ),
          h('span', { style: { fontSize: 11, color: 'var(--dsw-alias-label-tertiary)' } },
            globalDoctor === null ? '运行全量校验' : '查看文件路径'),
          ),
          h('div', { style: styles.railFooter },
            h('button', { type: 'button', style: styles.newScopeButton, onClick: startNewScope },
              ICONS.plus(12),
              h('span', null, '新建 scope'),
            ),
          ),
        )
      }

      function rootDialog() {
        return h('div', { style: styles.overlay },
          h('div', { style: styles.dialog },
            h('div', { style: styles.dialogTitle },
              h('span', { style: { color: 'var(--dsw-alias-label-secondary)' } }, ICONS.doctor(14)),
              h('span', { style: styles.dialogTitleText }, 'Scope Graph · 设置 root'),
              h('button', { type: 'button', style: { ...styles.iconButton, border: 0 }, 'aria-label': '关闭', onClick: () => setRootDismissed(true) }, ICONS.close(12)),
            ),
            h('div', { style: { fontSize: 15, fontWeight: 600 } }, '还没有选择数据目录'),
            h('div', { style: styles.dialogText }, 'scope、卡片与 notes 都以 YAML 与 Markdown 存在这个目录里。选好后随时可以在设置里改；不选则工具不可用，宿主照常启动。'),
            h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', border: '1px solid var(--dsw-alias-border-l1)', borderRadius: 8, minWidth: 0 } },
              h('span', { style: { color: 'var(--dsw-alias-label-tertiary)', flex: '0 0 auto' } }, ICONS.folder(12)),
              h('span', { style: { flex: '1 1 auto', fontSize: 11, color: 'var(--dsw-alias-label-tertiary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, '未选择目录'),
              h('button', { type: 'button', style: { ...styles.crumbButton, color: ACCENT, flex: '0 0 auto' }, onClick: chooseRoot }, '浏览…'),
            ),
            h('div', { style: { fontSize: 11, color: 'var(--dsw-alias-label-tertiary)' } }, '纯本地，不联网'),
            actionError ? h('div', { style: styles.errorText }, actionError) : null,
            h('div', { style: styles.dialogActions },
              h('button', { type: 'button', style: styles.button, onClick: () => setRootDismissed(true) }, '取消'),
              h('button', { type: 'button', style: { ...styles.button, ...styles.buttonPrimary }, onClick: chooseRoot }, '选择目录'),
            ),
          ),
        )
      }

      function rootState() {
        if (data.loading) {
          return h('div', { style: styles.body },
            h('div', { style: { ...styles.skeleton, width: '40%' } }),
            h('div', { style: { ...styles.skeleton, width: '70%' } }),
            h('div', { style: { ...styles.skeleton, width: '55%' } }),
          )
        }
        if (data.ok === false && data.code === 'root-missing') {
          return h('div', { style: styles.body },
            h('div', { style: styles.emptyBox },
              h('div', { style: { fontSize: 15, fontWeight: 600, color: 'var(--dsw-alias-label-primary)' } }, '还没有选择数据目录'),
              h('div', null, 'scope、卡片与 notes 都以 YAML 与 Markdown 存在这个目录里。选好后随时可以在设置里改；不选则工具不可用，宿主照常启动。'),
              h('button', { type: 'button', style: { ...styles.button, ...styles.buttonPrimary }, onClick: chooseRoot }, '选择数据目录'),
              actionError ? h('div', { style: styles.errorText }, actionError) : null,
            ),
          )
        }
        if (data.ok === false) {
          return h('div', { style: styles.body },
            h('div', { style: styles.emptyBox },
              h('div', { style: { fontSize: 13, fontWeight: 600, color: 'var(--dsw-alias-state-error-primary)' } }, '读取失败'),
              h('div', null, data.message || '未知错误'),
              h('button', { type: 'button', style: styles.button, onClick: () => setReloadKey(value => value + 1) }, '重试'),
            ),
          )
        }
        if (scopes.length === 0) {
          return h('div', { style: styles.body },
            h('div', { style: styles.emptyBox },
              h('div', { style: { fontSize: 15, fontWeight: 600, color: 'var(--dsw-alias-label-primary)' } }, 'root 目录里还没有 scope'),
              h('div', null, 'scope 是一组卡片与 notes 的集合，会跨会话保留。'),
              h('button', { type: 'button', style: { ...styles.button, ...styles.buttonPrimary }, onClick: startNewScope }, '新建 scope'),
            ),
          )
        }
        return null
      }

      function renderDialog() {
        if (dialog === null) return null
        const close = () => { if (dialog.kind !== 'confirm') setDraft({}); setDialog(null) }
        const titleRow = (text, caption) => h('div', { style: styles.dialogTitle },
          h('span', { style: styles.dialogTitleText }, text),
          caption ? h('span', { style: styles.hint }, caption) : null,
          h('button', { type: 'button', style: { ...styles.iconButton, border: 0 }, 'aria-label': '关闭', onClick: close }, ICONS.close(12)),
        )
        let content = null
        if (dialog.kind === 'confirm') {
          content = h('div', { style: styles.dialog },
            h('div', { style: styles.dialogTitle }, h('span', { style: styles.dialogTitleText }, dialog.title)),
            h('div', { style: styles.dialogText }, dialog.message),
            h('div', { style: styles.dialogActions },
              h('button', { type: 'button', style: styles.button, onClick: close }, '取消'),
              h('button', {
                type: 'button',
                style: { ...styles.button, ...(dialog.danger ? styles.buttonDanger : styles.buttonPrimary) },
                disabled: busy,
                onClick: async () => { const run = dialog.run; setDialog(null); await run() },
              }, dialog.confirmLabel),
            ),
          )
        } else if (dialog.kind === 'newScope') {
          content = h('div', { style: styles.dialog },
            titleRow('新建 scope'),
            h('div', { style: styles.field }, h('span', { style: styles.fieldLabel }, 'id'), h('input', { style: styles.input, placeholder: '如 auth-refactor', value: draft.scopeId ?? '', onChange: event => setDraft({ ...draft, scopeId: event.target.value }) })),
            h('div', { style: styles.field }, h('span', { style: styles.fieldLabel }, '标题'), h('input', { style: styles.input, placeholder: '如 登录模块重构', value: draft.scopeTitle ?? '', onChange: event => setDraft({ ...draft, scopeTitle: event.target.value }) })),
            h('div', { style: styles.field }, h('span', { style: styles.fieldLabel }, '目标（可选）'), h('input', { style: styles.input, value: draft.scopeGoal ?? '', onChange: event => setDraft({ ...draft, scopeGoal: event.target.value }) })),
            actionError ? h('div', { style: styles.errorText }, actionError) : null,
            h('div', { style: styles.dialogActions },
              h('button', { type: 'button', style: styles.button, onClick: close }, '取消'),
              h('button', { type: 'button', style: { ...styles.button, ...styles.buttonPrimary }, disabled: busy, onClick: submitNewScope }, '创建'),
            ),
          )
        } else if (dialog.kind === 'newCard') {
          content = h('div', { style: styles.dialog },
            titleRow('新建卡片', current.title || current.id),
            h('div', { style: styles.field }, h('span', { style: styles.fieldLabel }, 'id'), h('input', { style: styles.input, placeholder: '如 refresh-extract', value: draft.cardId ?? '', onChange: event => setDraft({ ...draft, cardId: event.target.value }) })),
            h('div', { style: styles.field }, h('span', { style: styles.fieldLabel }, '标题'), h('input', { style: styles.input, value: draft.cardTitle ?? '', onChange: event => setDraft({ ...draft, cardTitle: event.target.value }) })),
            h('div', { style: styles.field }, h('span', { style: styles.fieldLabel }, '目标（可选）'), h('input', { style: styles.input, value: draft.cardGoal ?? '', onChange: event => setDraft({ ...draft, cardGoal: event.target.value }) })),
            h('div', { style: styles.field }, h('span', { style: styles.fieldLabel }, '依赖卡 id（逗号分隔）'), h('input', { style: styles.input, value: draft.cardDeps ?? '', onChange: event => setDraft({ ...draft, cardDeps: event.target.value }) })),
            actionError ? h('div', { style: styles.errorText }, actionError) : null,
            h('div', { style: styles.dialogActions },
              h('button', { type: 'button', style: styles.button, onClick: close }, '取消'),
              h('button', { type: 'button', style: { ...styles.button, ...styles.buttonPrimary }, disabled: busy, onClick: submitNewCard }, '创建'),
            ),
          )
        } else if (dialog.kind === 'note') {
          const owner = view === 'detail' && card !== undefined ? `卡片 ${card.id}` : `scope ${current?.id ?? ''}`
          content = h('div', { style: styles.dialog },
            titleRow('写 note', owner),
            h('div', { style: styles.field }, h('span', { style: styles.fieldLabel }, '文件名（.md）'), h('input', { style: styles.input, placeholder: '如 decision.md', value: draft.noteFile ?? '', onChange: event => setDraft({ ...draft, noteFile: event.target.value }) })),
            h('div', { style: styles.field }, h('span', { style: styles.fieldLabel }, '一句话索引（可选）'), h('input', { style: styles.input, value: draft.noteSummary ?? '', onChange: event => setDraft({ ...draft, noteSummary: event.target.value }) })),
            h('div', { style: styles.field }, h('span', { style: styles.fieldLabel }, '正文（Markdown）'), h('textarea', { style: styles.textarea, value: draft.noteContent ?? '', onChange: event => setDraft({ ...draft, noteContent: event.target.value }) })),
            actionError ? h('div', { style: styles.errorText }, actionError) : null,
            h('div', { style: styles.dialogActions },
              h('button', { type: 'button', style: styles.button, onClick: close }, '取消'),
              h('button', { type: 'button', style: { ...styles.button, ...styles.buttonPrimary }, disabled: busy, onClick: submitNote }, '保存'),
            ),
          )
        }
        return h('div', {
          style: styles.overlay,
          onMouseDown: event => { if (event.target === event.currentTarget) close() },
        }, content)
      }

      const missing = rootState()
      if (missing !== null) {
        return h('div', { ref: rootRef, style: styles.root },
          h('div', { style: { ...styles.rail } },
            h('div', { style: styles.railHeader },
              h('span', { style: { color: 'var(--dsw-alias-label-secondary)' } }, ICONS.folder(15)),
              h('span', { style: styles.railTitle }, 'Scope Graph'),
              h('span', { style: styles.spacer }),
              h('button', { type: 'button', style: styles.railIconButton, 'aria-label': '选择数据目录', onClick: chooseRoot }, ICONS.folder(13)),
            ),
          ),
          h('div', { style: styles.main }, missing),
          dialog === null ? null : renderDialog(),
          data.ok === false && data.code === 'root-missing' && rootDismissed !== true ? rootDialog() : null,
        )
      }

      const body = view === 'detail' && card !== undefined ? detailView(card) : boardView()
      return h('div', { ref: rootRef, style: styles.root },
        collapsed || data.loading ? null : railView(),
        h('div', { style: styles.main },
          collapsed ? collapsedBar() : null,
          ...body,
        ),
        menu === 'state'
          ? h('div', { style: styles.menuOverlay, onClick: () => setMenu('') })
          : null,
        dialog !== null ? renderDialog() : null,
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
