import {
  archiveCard,
  archiveScope,
  createCard,
  createScope,
  splitCard,
  updateCard,
  updateScope,
  writeNote,
} from './store.js'

/** Apply one UI action against the configured root. */
export async function runAction(root, input) {
  const action = input?.action
  switch (action) {
    case 'scope_create':
      return { scope: await createScope(root, input) }
    case 'scope_update':
      return { scope: await updateScope(root, input.scope, input) }
    case 'scope_archive':
      return { scope: await archiveScope(root, input.scope) }
    case 'card_create':
      return { card: await createCard(root, input.scope, input) }
    case 'card_update':
      return { card: await updateCard(root, input.scope, input.card, input) }
    case 'card_split':
      return await splitCard(root, input.scope, input.card, input.parts)
    case 'card_archive':
      return { card: await archiveCard(root, input.scope, input.card) }
    case 'note_write':
      return { note: await writeNote(root, input.scope, input) }
    default:
      throw Object.assign(new Error(`未知 action：${String(action)}`), { code: 'unknown-action' })
  }
}
