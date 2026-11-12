import {
  archiveScope,
  createCard,
  createScope,
  deleteScope,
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
    case 'scope_delete':
      return { deleted: await deleteScope(root, input.scope) }
    case 'card_create':
      return { card: await createCard(root, input.scope, input) }
    case 'card_update':
      return { card: await updateCard(root, input.scope, input.card, input) }
    case 'card_split':
      return await splitCard(root, input.scope, input.card, input.parts)
    case 'note_write':
      return { note: await writeNote(root, input.scope, input) }
    default:
      throw Object.assign(new Error(`未知 action：${String(action)}`), { code: 'unknown-action' })
  }
}
