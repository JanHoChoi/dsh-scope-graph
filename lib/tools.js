import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import {
  ScopeGraphError,
  archiveScope,
  assertRoot,
  createCard,
  createScope,
  deleteScope,
  doctor,
  listCards,
  listScopes,
  readCard,
  readNote,
  readScope,
  rootOf,
  splitCard,
  updateCard,
  updateScope,
  writeNote,
} from './store.js'

const GUIDE_PATH = fileURLToPath(new URL('../GUIDE.md', import.meta.url))

const STRING = value => ({ type: 'string', description: value })
const STRING_ARRAY = value => ({ type: 'array', items: { type: 'string' }, description: value })

const CARD_STATES = new Set(['todo', 'doing', 'review', 'done', 'dropped'])

// 默认返回上限：40 张卡的调度视图约 5.5k 字符，80 张约 11k。
const CARD_LIST_DEFAULT_LIMIT = 80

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

function rootOfState(state) {
  return state.getRoot()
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
      const root = rootOfState(state)
      if (root === undefined) {
        return { ok: false, code: 'root-missing', message: '尚未配置 root 目录，请在插件设置中配置后重试。' }
      }
      try {
        await assertRoot(root)
        const input = args === null || typeof args !== 'object' ? {} : args
        return { ok: true, ...(await definition.run(root, input)) }
      } catch (error) {
        if (error instanceof ScopeGraphError) {
          return { ok: false, code: error.code, message: error.message }
        }
        return { ok: false, code: 'internal', message: String(error?.message ?? error) }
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

export function createTools(ctx, state) {
  return [
    tool(state, {
      name: 'scope_list',
      description: 'List scopes under the configured root, including archived ones.',
      parameters: { type: 'object', properties: {}, additionalProperties: false },
      async run(root) {
        return { scopes: await listScopes(root) }
      },
    }),
    tool(state, {
      name: 'scope_get',
      description: 'Read one scope: fields and its notes index.',
      parameters: {
        type: 'object',
        properties: { scope: STRING('Scope id') },
        required: ['scope'],
        additionalProperties: false,
      },
      async run(root, input) {
        const { scope, archived } = await readScope(root, input.scope)
        return { scope, archived }
      },
    }),
    tool(state, {
      name: 'scope_create',
      description: 'Create a scope directory and its scope.yaml; the id is generated and returned.',
      parameters: {
        type: 'object',
        properties: {
          title: STRING('Human-readable title'),
          'non-goals': STRING_ARRAY('Explicit non-goals'),
          notes: { type: 'array', items: {}, description: 'Initial notes entries' },
        },
        required: ['title'],
        additionalProperties: false,
      },
      async run(root, input) {
        return { scope: await createScope(root, input) }
      },
    }),
    tool(state, {
      name: 'scope_update',
      description: 'Update fields of a scope. Use scope_archive to archive it.',
      parameters: {
        type: 'object',
        properties: {
          scope: STRING('Scope id'),
          title: STRING('New title'),
          state: STRING('New state: active | paused | done | abandoned'),
          'non-goals': STRING_ARRAY('New non-goals'),
          notes: { type: 'array', items: {}, description: 'Replacement notes index' },
        },
        required: ['scope'],
        additionalProperties: false,
      },
      async run(root, input) {
        const { scope: id, ...patch } = input
        return { scope: await updateScope(root, id, patch) }
      },
    }),
    tool(state, {
      name: 'scope_archive',
      description: 'Archive a scope by moving its directory to archived/; requires scope state done or abandoned. Card states are ignored. The state is kept.',
      parameters: {
        type: 'object',
        properties: { scope: STRING('Scope id') },
        required: ['scope'],
        additionalProperties: false,
      },
      async run(root, input) {
        return { scope: await archiveScope(root, input.scope) }
      },
    }),
    tool(state, {
      name: 'scope_delete',
      description: 'Delete an archived scope directory with its cards and notes. Only archived scopes can be deleted.',
      parameters: {
        type: 'object',
        properties: { scope: STRING('Scope id') },
        required: ['scope'],
        additionalProperties: false,
      },
      async run(root, input) {
        return { deleted: await deleteScope(root, input.scope) }
      },
    }),
    tool(state, {
      name: 'card_list',
      description:
        'List cards of a scope in a scheduling view: id, title, state, ready, blocked, depends-on. '
        + 'Call card_get for one card\'s description or notes index.',
      parameters: {
        type: 'object',
        properties: {
          scope: STRING('Scope id'),
          state: STRING('Only cards in this state: todo | doing | review | done | dropped'),
          limit: { type: 'number', description: `Return at most this many cards (default ${CARD_LIST_DEFAULT_LIMIT})` },
          detail: { type: 'boolean', description: 'true returns full cards, including description and notes' },
        },
        required: ['scope'],
        additionalProperties: false,
      },
      async run(root, input) {
        const wanted = input.state === undefined ? '' : String(input.state).trim()
        if (wanted !== '' && !CARD_STATES.has(wanted)) {
          throw new ScopeGraphError('invalid-input', `state 只能是 ${[...CARD_STATES].join(' / ')}`)
        }
        const limit = input.limit === undefined ? CARD_LIST_DEFAULT_LIMIT : input.limit
        if (!Number.isInteger(limit) || limit < 1) {
          throw new ScopeGraphError('invalid-input', 'limit 必须是正整数')
        }
        const cards = (await listCards(root, input.scope))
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
      name: 'card_get',
      description: 'Read one card: fields and its notes index.',
      parameters: {
        type: 'object',
        properties: {
          scope: STRING('Scope id'),
          card: STRING('Card id'),
        },
        required: ['scope', 'card'],
        additionalProperties: false,
      },
      async run(root, input) {
        const { card } = await readCard(root, input.scope, input.card)
        return { card }
      },
    }),
    tool(state, {
      name: 'note_get',
      description: 'Read a referenced note body by scope and file name; returns its owner and absolute path.',
      parameters: {
        type: 'object',
        properties: {
          scope: STRING('Scope id'),
          file: STRING('Flat note file name, matching [a-z0-9][a-z0-9-]*.md'),
        },
        required: ['scope', 'file'],
        additionalProperties: false,
      },
      async run(root, input) {
        return { note: await readNote(root, input.scope, input) }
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
          description: STRING('What the card changes, can be multiple sentences; defaults to title'),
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
      description: 'Split one card into several cards, keep the graph acyclic, and redirect downstream dependencies; part ids are generated and returned.',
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
                description: STRING('New card description; defaults to title'),
                'depends-on': STRING_ARRAY('Explicit dependencies; defaults to the original card dependencies'),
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
      name: 'note_write',
      description: 'Write a note file under scope/notes and attach its reference to a scope or card.',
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
      name: 'scope_config',
      description:
        'Read the data root with no arguments. Passing root validates that it is an existing directory, '
        + 'persists it in the profile configuration, and returns the resolved path; invalid paths are rejected.',
      parameters: {
        type: 'object',
        properties: { root: STRING('Absolute existing directory; omit to read the current value') },
        additionalProperties: false,
      },
      output: {
        schema: { type: 'object', additionalProperties: true },
        render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }],
      },
      async execute(args) {
        const input = args === null || typeof args !== 'object' ? {} : args
        if (input.root === undefined) return { ok: true, root: state.getRoot() ?? '' }
        const root = String(input.root).trim()
        if (root === '') return { ok: false, code: 'invalid-input', message: 'root 不能为空' }
        const resolved = resolve(root)
        try {
          await assertRoot(resolved)
        } catch (error) {
          if (error instanceof ScopeGraphError) {
            return { ok: false, code: error.code, message: error.message }
          }
          return { ok: false, code: 'config-failed', message: String(error?.message ?? error) }
        }
        const editor = ctx.get('configEditor')
        const entry = ctx.fiber?.entry
        if (editor === undefined || entry === undefined) {
          return { ok: false, code: 'config-unavailable', message: '当前 profile 无法保存配置' }
        }
        try {
          await editor.edit(entry, current => ({ ...current, root: resolved }))
          state.setRoot(resolved)
          return { ok: true, root: resolved }
        } catch (error) {
          return { ok: false, code: 'config-failed', message: String(error?.message ?? error) }
        }
      },
    },
    {
      name: 'scope_doc',
      description: "Read the plugin guide. Without topic, returns the section index; topics: 'format', 'notes', 'workflow'.",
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
    tool(state, {
      name: 'scope_doctor',
      description: 'Validate the configured root: schema, ids, dependency graph, archive placement, and note references.',
      parameters: { type: 'object', properties: {}, additionalProperties: false },
      async run(root) {
        return await doctor(root)
      },
    }),
  ]
}

export { rootOf }
