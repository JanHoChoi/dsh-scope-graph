import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import {
  ScopeGraphError,
  archiveCard,
  archiveScope,
  createCard,
  createScope,
  doctor,
  listCards,
  listScopes,
  readCard,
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
      description: 'Create a scope directory and its scope.yaml.',
      parameters: {
        type: 'object',
        properties: {
          id: STRING('Semantic scope id, matching [a-z0-9][a-z0-9-]*'),
          title: STRING('Human-readable title'),
          goal: STRING('One-sentence goal; defaults to title'),
          'done-criteria': STRING_ARRAY('Conditions that mean the scope is done'),
          'non-goals': STRING_ARRAY('Explicit non-goals'),
          notes: { type: 'array', items: {}, description: 'Initial notes entries' },
        },
        required: ['id', 'title'],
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
          goal: STRING('New goal'),
          state: STRING('New state: active | paused | done | abandoned'),
          'done-criteria': STRING_ARRAY('New done criteria'),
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
      description: 'Archive a scope: requires every card archived and state done or abandoned.',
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
      name: 'card_list',
      description: 'List cards of a scope with state, blocked, and ready flags.',
      parameters: {
        type: 'object',
        properties: { scope: STRING('Scope id') },
        required: ['scope'],
        additionalProperties: false,
      },
      async run(root, input) {
        return { cards: await listCards(root, input.scope) }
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
        const { card, archived } = await readCard(root, input.scope, input.card)
        return { card, archived }
      },
    }),
    tool(state, {
      name: 'card_create',
      description: 'Create a card inside a scope and validate its dependencies.',
      parameters: {
        type: 'object',
        properties: {
          scope: STRING('Scope id'),
          id: STRING('Semantic card id, matching [a-z0-9][a-z0-9-]*'),
          title: STRING('Human-readable title'),
          goal: STRING('One-sentence goal; defaults to title'),
          state: STRING('Initial state: todo | doing | review | done | dropped'),
          'done-criteria': STRING_ARRAY('Conditions that mean the card is done'),
          'depends-on': STRING_ARRAY('Card ids in the same scope that must finish first'),
          notes: { type: 'array', items: {}, description: 'Initial notes entries' },
        },
        required: ['scope', 'id', 'title'],
        additionalProperties: false,
      },
      async run(root, input) {
        const { scope, ...rest } = input
        return { card: await createCard(root, scope, rest) }
      },
    }),
    tool(state, {
      name: 'card_update',
      description: 'Update card fields, state, or depends-on. Use card_archive to archive it.',
      parameters: {
        type: 'object',
        properties: {
          scope: STRING('Scope id'),
          card: STRING('Card id'),
          title: STRING('New title'),
          goal: STRING('New goal'),
          state: STRING('New state: todo | doing | review | done | dropped'),
          'done-criteria': STRING_ARRAY('New done criteria'),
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
      description: 'Split one card into several cards, keep the graph acyclic, and redirect downstream dependencies.',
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
                id: STRING('New card id'),
                title: STRING('New card title'),
                goal: STRING('New card goal; defaults to title'),
                'done-criteria': STRING_ARRAY('New card done criteria'),
                'depends-on': STRING_ARRAY('Explicit dependencies; defaults to the original card dependencies'),
                notes: { type: 'array', items: {}, description: 'Initial notes entries' },
              },
              required: ['id', 'title'],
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
      name: 'card_archive',
      description: 'Archive a card: move it to cards/archived and set state archived. Requires done or dropped.',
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
        return { card: await archiveCard(root, input.scope, input.card) }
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
      description: 'Read or set the data root directory. Omit root to read the current value; setting it persists in the profile configuration.',
      parameters: {
        type: 'object',
        properties: { root: STRING('Absolute data directory; omit to read the current value') },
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
        const editor = ctx.get('configEditor')
        const entry = ctx.fiber?.entry
        if (editor === undefined || entry === undefined) {
          return { ok: false, code: 'config-unavailable', message: '当前 profile 无法保存配置' }
        }
        try {
          await editor.edit(entry, current => ({ ...current, root }))
          state.setRoot(resolve(root))
          return { ok: true, root: state.getRoot() }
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
