/**
 * Sul telefono la tesi si apre come testo che va a capo da sé (`viewOptions.layout: "web"`). In quella vista SuperDoc
 * 2.23.0 non carica i riquadri dei commenti e delle modifiche, e toccandoli non succede niente: qui si caricano al
 * primo tocco e si apre quello giusto. Lo stesso per il testo delle note. `commentsStore` non è fra le parti pubbliche: se cambia, il tocco non apre
 * nulla ma il testo, i commenti nuovi e il salvataggio restano a posto.
 */
type Items = { items: unknown[] }
type Row = { commentId?: string; trackedChangeCanonicalId?: string }
type Load = (input: { superdoc: unknown; adapter: unknown; documentId: unknown; items: unknown[]; pruneStale: boolean }) => unknown

export type ReviewOwner = {
  activeEditor?: {
    doc: { comments: { list(): Promise<Items> }; trackChanges: { list(): Promise<Items> }; footnotes: { list(): Promise<Items> } }
    v2Comments: { documentId: unknown }
    v2TrackedChanges: unknown
  } | null
  commentsStore: {
    commentsList: Row[]
    reconcileCommentsFromV2: Load
    reconcileTrackedChangesFromV2: Load
    setActiveComment(owner: unknown, id: string): void
  }
}

/** Il commento o la modifica sotto il dito, se c’è. Il commento vince: la modifica si vede già dal colore. */
export function touchedId(dataset: { commentIds?: string; trackChangeId?: string } | undefined) {
  return dataset?.commentIds?.split(",")[0] || dataset?.trackChangeId || null
}

/** Il testo della nota toccata. In questa vista le note non stanno sotto la pagina: `ref` è «footnote:7» o «endnote:2». */
export async function noteText(owner: ReviewOwner, ref: string) {
  const notes = (await owner.activeEditor?.doc.footnotes.list())?.items as Array<{ type?: string; noteId?: string; content?: string }> | undefined
  return notes?.find((note) => `${note.type}:${note.noteId}` === ref)?.content?.trim() || "Questa nota è vuota."
}

export async function openReview(owner: ReviewOwner, id: string) {
  const { activeEditor: editor, commentsStore: store } = owner
  if (!editor) return
  if (!store.commentsList.some((row) => row.commentId === id || row.trackedChangeCanonicalId === id)) {
    const [comments, changes] = await Promise.all([editor.doc.comments.list(), editor.doc.trackChanges.list()])
    const common = { superdoc: owner, documentId: editor.v2Comments.documentId, pruneStale: false }
    store.reconcileCommentsFromV2({ ...common, adapter: editor.v2Comments, items: comments.items })
    store.reconcileTrackedChangesFromV2({ ...common, adapter: editor.v2TrackedChanges, items: changes.items })
  }
  store.setActiveComment(owner, id)
}
