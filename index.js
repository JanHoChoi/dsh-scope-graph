import { watch } from 'node:fs'
import { resolve } from 'node:path'
import { createTools } from './lib/tools.js'
import { runAction } from './lib/actions.js'
import { openWithDefaultApp } from './lib/open.js'
import { ScopeGraphError, assertRoot, doctor, readState, rootOf } from './lib/store.js'

export const inject = ['tools', 'systemPrompt']

const CONVENTIONS = `## dsh-scope-graph

这是 DSH 插件，管理跨会话的工作：scope 是可独立收敛的工作单元，卡片是其中的最小可验收步骤，人和 agent 读写同一批 YAML 与 Markdown 文件。

这些文件位于插件设置的 root 目录。scope 的新建、归档、删除走 UI；卡片与笔记用 scope_get / card_get / card_create / card_update / note_write 等工具读写，不要用文件操作绕开它们。推进卡片或写 notes 前先读 scope_doc。`

function json(res, status, body) {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  })
  res.end(JSON.stringify(body))
}

function readBody(req) {
  return new Promise((resolvePromise, rejectPromise) => {
    let data = ''
    req.on('data', chunk => {
      data += chunk
      if (data.length > 1_000_000) {
        rejectPromise(Object.assign(new Error('请求体过大'), { code: 'body-too-large' }))
        req.destroy()
      }
    })
    req.on('end', () => {
      try {
        resolvePromise(data === '' ? {} : JSON.parse(data))
      } catch (error) {
        rejectPromise(Object.assign(new Error(`JSON 解析失败：${error.message}`), { code: 'invalid-json' }))
      }
    })
    req.on('error', rejectPromise)
  })
}

function failure(res, error) {
  if (error instanceof ScopeGraphError || typeof error?.code === 'string') {
    json(res, 400, { ok: false, code: error.code, message: String(error.message ?? error) })
    return
  }
  json(res, 500, { ok: false, code: 'internal', message: String(error?.message ?? error) })
}

export function apply(ctx, config = {}) {
  const state = {
    root: rootOf(config),
    getRoot() {
      return this.root
    },
    setRoot(next) {
      this.root = next
    },
  }

  for (const definition of createTools(state)) {
    ctx.effect(() => ctx.tools.register(definition))
  }

  ctx.effect(() => ctx.systemPrompt.section({
    name: 'tool:scope-graph',
    order: 3300,
    text: () => {
      if (config.conventions === false) return ''
      return state.getRoot() === undefined ? '' : CONVENTIONS
    },
  }))

  ctx.inject(['webServer'], webContext => {
    const routes = [
      {
        kind: 'exact',
        path: '/scope-graph/api/state',
        async handler(req, res) {
          if (req.method !== 'GET') {
            json(res, 405, { ok: false, code: 'method-not-allowed', message: '仅支持 GET' })
            return
          }
          const root = state.getRoot()
          if (root === undefined) {
            json(res, 200, { ok: false, code: 'root-missing', message: '尚未配置 root 目录' })
            return
          }
          try {
            json(res, 200, { ok: true, ...(await readState(root)) })
          } catch (error) {
            failure(res, error)
          }
        },
      },
      {
        kind: 'exact',
        path: '/scope-graph/api/doctor',
        async handler(req, res) {
          if (req.method !== 'GET') {
            json(res, 405, { ok: false, code: 'method-not-allowed', message: '仅支持 GET' })
            return
          }
          const root = state.getRoot()
          if (root === undefined) {
            json(res, 200, { ok: false, code: 'root-missing', message: '尚未配置 root 目录' })
            return
          }
          try {
            const scope = new URL(req.url ?? '/', 'http://localhost').searchParams.get('scope') ?? undefined
            json(res, 200, { ok: true, ...(await doctor(root, scope === undefined ? {} : { scope })) })
          } catch (error) {
            failure(res, error)
          }
        },
      },
      {
        kind: 'exact',
        path: '/scope-graph/api/action',
        async handler(req, res) {
          if (req.method !== 'POST') {
            json(res, 405, { ok: false, code: 'method-not-allowed', message: '仅支持 POST' })
            return
          }
          const root = state.getRoot()
          if (root === undefined) {
            json(res, 400, { ok: false, code: 'root-missing', message: '尚未配置 root 目录' })
            return
          }
          try {
            const body = await readBody(req)
            json(res, 200, { ok: true, ...(await runAction(root, body)) })
          } catch (error) {
            failure(res, error)
          }
        },
      },
      {
        kind: 'exact',
        path: '/scope-graph/api/open',
        async handler(req, res) {
          if (req.method !== 'POST') {
            json(res, 405, { ok: false, code: 'method-not-allowed', message: '仅支持 POST' })
            return
          }
          const root = state.getRoot()
          if (root === undefined) {
            json(res, 400, { ok: false, code: 'root-missing', message: '尚未配置 root 目录' })
            return
          }
          try {
            const body = await readBody(req)
            await openWithDefaultApp(root, typeof body.path === 'string' ? body.path : '')
            json(res, 200, { ok: true })
          } catch (error) {
            failure(res, error)
          }
        },
      },
      {
        kind: 'exact',
        path: '/scope-graph/api/events',
        async handler(req, res) {
          if (req.method !== 'GET') {
            json(res, 405, { ok: false, code: 'method-not-allowed', message: '仅支持 GET' })
            return
          }
          res.writeHead(200, {
            'content-type': 'text/event-stream; charset=utf-8',
            'cache-control': 'no-store',
            'connection': 'keep-alive',
          })
          res.write(': connected\n\n')
          const root = state.getRoot()
          let watcher
          let debounce
          const ping = setInterval(() => res.write(': ping\n\n'), 25_000)
          const close = () => {
            clearInterval(ping)
            clearTimeout(debounce)
            watcher?.close()
            res.end()
          }
          req.on('close', close)
          if (root !== undefined) {
            try {
              watcher = watch(root, { recursive: true }, () => {
                clearTimeout(debounce)
                debounce = setTimeout(() => res.write('data: changed\n\n'), 150)
              })
            } catch {
              // 文件监听不可用时，客户端仍保留轮询。
            }
          }
        },
      },
      {
        kind: 'exact',
        path: '/scope-graph/api/root',
        async handler(req, res) {
          if (req.method !== 'POST') {
            json(res, 405, { ok: false, code: 'method-not-allowed', message: '仅支持 POST' })
            return
          }
          const editor = ctx.get('configEditor')
          const entry = ctx.fiber?.entry
          if (editor === undefined || entry === undefined) {
            json(res, 500, { ok: false, code: 'config-unavailable', message: '当前 profile 无法保存配置' })
            return
          }
          try {
            const body = await readBody(req)
            const root = typeof body.root === 'string' ? body.root.trim() : ''
            if (root === '') {
              json(res, 400, { ok: false, code: 'invalid-input', message: 'root 不能为空' })
              return
            }
            const resolved = resolve(root)
            await assertRoot(resolved)
            await editor.edit(entry, current => ({ ...current, root: resolved }))
            state.setRoot(resolved)
            json(res, 200, { ok: true, root: resolved })
          } catch (error) {
            failure(res, error)
          }
        },
      },
    ]
    for (const route of routes) {
      ctx.effect(() => webContext.webServer.register(route))
    }
  })
}
