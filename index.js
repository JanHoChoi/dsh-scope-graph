import { createTools } from './lib/tools.js'
import { readState, rootOf } from './lib/store.js'

export const inject = ['tools', 'systemPrompt']

const CONVENTIONS = `## Scope Graph

本机启用了 scope-graph。数据在插件设置的 root 目录（不是当前会话的 cwd）：scope 与卡片是 YAML，正文在同目录 notes/*.md。也可以直接编辑文件，改完用 scope_doctor 校验；格式细节见 scope_doc()。

工具：
- 读：scope_list、scope_get、card_list、card_get、scope_doc
- 写：scope_create、scope_update、scope_archive、card_create、card_update、card_split、card_archive、note_write
- 校验：scope_doctor
- 配置：scope_config
依赖边用 card_update 的 depends-on 字段补。

规则：
- 开工前先读当前 scope 与 card；卡可跨会话，重入信息以 card 的 notes 为准。
- state 只写真实状态；done 仅当 done-criteria 全部满足。
- 新发现当场 card_create 或 card_split，并补依赖边：阻塞当前卡的放上游，后续工作放下游。
- 写 notes 前先读 scope_doc('notes')；概要：一条一个事实，同一事实不写两处，正文放 notes/ 文件，YAML 只留一行索引。
- scope id 与 card id 创建后不改，改标题不动 id。`

function json(res, status, body) {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  })
  res.end(JSON.stringify(body))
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
    const dispose = webContext.webServer.register({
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
          json(res, 500, { ok: false, code: 'internal', message: String(error?.message ?? error) })
        }
      },
    })
    ctx.effect(() => dispose)
  })
}
