import { stat } from 'node:fs/promises'
import { watch } from 'node:fs'
import { resolve } from 'node:path'
import { createTools } from './lib/tools.js'
import { runAction } from './lib/actions.js'
import { openWithDefaultApp } from './lib/open.js'
import { ScopeGraphError, doctor, readState, rootOf } from './lib/store.js'

export const inject = ['tools', 'systemPrompt']

const CONVENTIONS = `## Scope Graph

本机启用了 scope-graph。数据在插件设置的 root 目录（不是当前会话的 cwd）：scope 与卡片是 YAML，正文在同目录 notes/*.md。也可以直接编辑文件，改完用 scope_doctor 校验；格式细节见 scope_doc()。

工具：
- 读：scope_list、scope_get、card_list（调度视图：id／标题／状态／依赖）、card_get（单卡正文与 notes 索引）、scope_doc
- 写：scope_create、scope_update、scope_archive、scope_delete、card_create、card_update、card_split、note_write
- 校验：scope_doctor
- 配置：scope_config
依赖边用 card_update 的 depends-on 字段补。

规则：
- 开工前先读当前 scope 与 card；卡可跨会话，重入信息以 card 的 notes 为准。
- card_list 只给调度视图（id／标题／状态／ready／blocked／依赖），不含 description 与 notes 索引；要看正文用 card_get 单卡取，不要为了读正文拉整张表。
- 新建 scope 或开始优化前先确认目标与范围；含糊先问，不替人定方向，不先替人做审计与计划。
- state 只写真实状态；done 只在人确认后写，没有自动判据。
- 卡片完成先置 review 并停下，人确认后才可置 done；一次只推进一张卡，细节与例外见 scope_doc('workflow')。
- 新发现当场 card_create 或 card_split，并补依赖边：阻塞当前卡的放上游，后续工作放下游。
- 写 notes 前先读 scope_doc('notes')；概要：一条一个事实，同一事实不写两处，正文放 notes/ 文件，YAML 只留一行索引。
- scope id 与 card id 在创建时生成，不可改；改标题不动 id。`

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

  for (const definition of createTools(ctx, state)) {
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
            const info = await stat(resolved)
            if (!info.isDirectory()) {
              json(res, 400, { ok: false, code: 'invalid-input', message: 'root 必须是目录' })
              return
            }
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
