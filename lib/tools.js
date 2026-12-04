import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import {
  ScopeGraphError,
  assertRoot,
  createCard,
  listCards,
  listScopes,
  readCard,
  readNote,
  readScope,
  splitCard,
  updateCard,
  writeNote,
} from './store.js'

const GUIDE_PATH = fileURLToPath(new URL('../GUIDE.md', import.meta.url))

const STRING = value => ({ type: 'string', description: value })
const STRING_ARRAY = value => ({ type: 'array', items: { type: 'string' }, description: value })

const CARD_STATES = new Set(['todo', 'doing', 'review', 'done', 'dropped'])

// 默认返回上限：40 张卡的调度视图约 5.5k 字符，80 张约 11k。
const CARD_LIMIT_DEFAULT = 80

/**
 * 卡片列表的调度视图：只留推进流程需要的字段。
 * 正文与 notes 索引按需用 card_get 单卡取，避免整表进入上下文后每一步重复计费。
 */
function schedulingView(card) {
  return {
    id: card.id,
    title: card.title,
    state: card.state,
    ready: card.ready,
    blocked: card.blocked,
    'depends-on': card['depends-on'],
  }
}

const ERROR_HINTS = {
  'root-missing': '尚未配置 root：让用户在插件设置里选择目录。',
  'root-not-found': 'root 目录不存在：让用户在插件设置里重新选择。',
  'root-not-directory': 'root 不是目录：让用户在插件设置里重新选择。',
  'invalid-input': '参数不合法：按工具描述的取值与格式修正。',
  'invalid-field': 'YAML 字段不合法：修正后重试，或用 UI 的校验看完整报告。',
  'invalid-dependency': '依赖必须指向同一 scope 内存在的卡，且不能成环。',
  'not-found': '对象不存在：先重新读取列表或索引，不要猜 id。',
  'conflict': '文件在读取后被外部修改：重新读取后再写。',
  'internal': '内部错误：把消息报给用户，不要重复同样的调用。',
}

function withHint(result) {
  const hint = ERROR_HINTS[result.code]
  return hint === undefined ? result : { ...result, hint }
}

function tool(state, definition) {
  return {
    name: definition.name,
    description: definition.description,
    parameters: definition.parameters,
    output: {
      schema: { type: 'object', additionalProperties: true },
      render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }],
    },
    async execute(args) {
      const root = state.getRoot()
      if (root === undefined) {
        return withHint({ ok: false, code: 'root-missing', message: '尚未配置 root 目录，请在插件设置中配置后重试。' })
      }
      try {
        await assertRoot(root)
        const input = args === null || typeof args !== 'object' ? {} : args
        return { ok: true, ...(await definition.run(root, input)) }
      } catch (error) {
        if (error instanceof ScopeGraphError) {
          return withHint({ ok: false, code: error.code, message: error.message })
        }
        return withHint({ ok: false, code: 'internal', message: String(error?.message ?? error) })
      }
    },
  }
}

function scopeDoc(input) {
  const topic = typeof input?.topic === 'string' ? input.topic.trim() : ''
  return readFile(GUIDE_PATH, 'utf8').then(text => {
    if (topic === '') {
      const sections = [...text.matchAll(/^## (.+)$/gm)].map(match => match[1].trim())
      return { topics: sections, hint: "传入 topic 读取: 'format'、'notes' 或 'workflow'" }
    }
    const parts = text.split(/^## /m)
    const section = parts.find(part => part.split('\n')[0].trim() === topic)
    if (section === undefined) {
      return { error: `没有 topic ${topic}`, topics: [...text.matchAll(/^## (.+)$/gm)].map(match => match[1].trim()) }
    }
    return { topic, content: section.split('\n').slice(1).join('\n').trim() }
  })
}

export function createTools(state) {
  return [
    tool(state, {
      name: 'scope_get',
      description: 'Read one scope; without scope, lists all scopes.',
      parameters: {
        type: 'object',
        properties: {
          scope: STRING('Scope id; omit to list scopes'),
        },
        additionalProperties: false,
      },
      async run(root, input) {
        const id = typeof input.scope === 'string' ? input.scope.trim() : ''
        if (id === '') return { scopes: await listScopes(root) }
        const { scope, archived } = await readScope(root, id)
        return { scope, archived }
      },
    }),
    tool(state, {
      name: 'card_get',
      description: "Read one card; without card, lists the scope's cards in scheduling view.",
      parameters: {
        type: 'object',
        properties: {
          scope: STRING('Scope id'),
          card: STRING('Card id; omit to list cards'),
          state: STRING('Only cards in this state: todo | doing | review | done | dropped'),
          limit: { type: 'number', description: `Return at most this many cards (default ${CARD_LIMIT_DEFAULT})` },
          detail: { type: 'boolean', description: 'true returns full cards, including description and notes' },
        },
        required: ['scope'],
        additionalProperties: false,
      },
      async run(root, input) {
        const scopeId = typeof input.scope === 'string' ? input.scope.trim() : ''
        if (scopeId === '') throw new ScopeGraphError('invalid-input', '缺少 scope')
        const cardId = typeof input.card === 'string' ? input.card.trim() : ''
        if (cardId !== '') {
          const { card } = await readCard(root, scopeId, cardId)
          return { card }
        }
        const wanted = input.state === undefined ? '' : String(input.state).trim()
        if (wanted !== '' && !CARD_STATES.has(wanted)) {
          throw new ScopeGraphError('invalid-input', `state 只能是 ${[...CARD_STATES].join(' / ')}`)
        }
        const limit = input.limit === undefined ? CARD_LIMIT_DEFAULT : input.limit
        if (!Number.isInteger(limit) || limit < 1) {
          throw new ScopeGraphError('invalid-input', 'limit 必须是正整数')
        }
        const cards = (await listCards(root, scopeId))
          .filter(card => card.error !== undefined || wanted === '' || card.state === wanted)
        const page = cards.slice(0, limit)
        return {
          cards: input.detail === true ? page : page.map(card => (card.error === undefined ? schedulingView(card) : card)),
          total: cards.length,
          truncated: cards.length > page.length,
        }
      },
    }),
    tool(state, {
      name: 'card_create',
      description: 'Create a card inside a scope and validate its dependencies; the id is generated and returned.',
      parameters: {
        type: 'object',
        properties: {
          scope: STRING('Scope id'),
          title: STRING('Human-readable title'),
          description: STRING('What the card changes; defaults to title'),
          state: STRING('Initial state: todo | doing | review | done | dropped'),
          'depends-on': STRING_ARRAY('Card ids in the same scope that must finish first'),
          notes: { type: 'array', items: {}, description: 'Initial notes entries' },
        },
        required: ['scope', 'title'],
        additionalProperties: false,
      },
      async run(root, input) {
        const { scope, ...rest } = input
        return { card: await createCard(root, scope, rest) }
      },
    }),
    tool(state, {
      name: 'card_update',
      description: 'Update card fields, state, or depends-on.',
      parameters: {
        type: 'object',
        properties: {
          scope: STRING('Scope id'),
          card: STRING('Card id'),
          title: STRING('New title'),
          description: STRING('New description'),
          state: STRING('New state: todo | doing | review | done | dropped'),
          'depends-on': STRING_ARRAY('Replacement dependency list'),
          notes: { type: 'array', items: {}, description: 'Replacement notes index' },
        },
        required: ['scope', 'card'],
        additionalProperties: false,
      },
      async run(root, input) {
        const { scope, card, ...patch } = input
        return { card: await updateCard(root, scope, card, patch) }
      },
    }),
    tool(state, {
      name: 'card_split',
      description: 'Split a card into parts, redirect downstream dependencies, and drop the original.',
      parameters: {
        type: 'object',
        properties: {
          scope: STRING('Scope id'),
          card: STRING('Card id to split'),
          parts: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                title: STRING('New card title'),
                description: STRING('Defaults to the part title'),
                'depends-on': STRING_ARRAY('Defaults to the original dependencies'),
                notes: { type: 'array', items: {}, description: 'Initial notes entries' },
              },
              required: ['title'],
            },
            description: 'Cards that replace the original work',
          },
        },
        required: ['scope', 'card', 'parts'],
        additionalProperties: false,
      },
      async run(root, input) {
        return await splitCard(root, input.scope, input.card, input.parts)
      },
    }),
    tool(state, {
      name: 'note_get',
      description: 'Read a referenced note body; returns owner and absolute path.',
      parameters: {
        type: 'object',
        properties: {
          scope: STRING('Scope id'),
          file: STRING('Note file name from the notes index'),
        },
        required: ['scope', 'file'],
        additionalProperties: false,
      },
      async run(root, input) {
        return { note: await readNote(root, input.scope, input) }
      },
    }),
    tool(state, {
      name: 'note_write',
      description: 'Write a note file and attach it to a scope or card.',
      parameters: {
        type: 'object',
        properties: {
          scope: STRING('Scope id'),
          owner: STRING("'scope' or 'card'"),
          card: STRING('Card id; required when owner is card'),
          file: STRING('Flat note file name, matching [a-z0-9][a-z0-9-]*.md'),
          summary: STRING('Optional one-line index for the note entry'),
          content: STRING('Markdown body of the note'),
        },
        required: ['scope', 'owner', 'file', 'content'],
        additionalProperties: false,
      },
      async run(root, input) {
        const { scope, ...rest } = input
        return { note: await writeNote(root, scope, rest) }
      },
    }),
    {
      name: 'scope_doc',
      description: "Read the plugin guide; without topic lists 'format', 'notes' and 'workflow'.",
      parameters: {
        type: 'object',
        properties: { topic: STRING("Section name: 'format', 'notes' or 'workflow'") },
        additionalProperties: false,
      },
      output: {
        schema: { type: 'object', additionalProperties: true },
        render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }],
      },
      async execute(args) {
        const input = args === null || typeof args !== 'object' ? {} : args
        try {
          return await scopeDoc(input)
        } catch (error) {
          return { ok: false, code: 'internal', message: String(error?.message ?? error) }
        }
      },
    },
  ]
}
