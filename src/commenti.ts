/**
 * Con SuperDoc 2.23.0 un commento si aggancia un carattere più avanti per ogni nota, a piè di pagina o di chiusura, che
 * viene prima nel paragrafo: «impostazione» diventa «mpostazione ». La selezione conta la nota come un carattere, chi
 * crea il commento no. Succede nel motore (`@superdoc/docx-engine`), che per licenza non si può modificare: gli si
 * passano le posizioni che si aspetta. Se cambia versione, `commenti.test.ts` chiede di ricontrollare dal vivo.
 *
 * Restano spostati di un carattere i commenti che nel paragrafo vengono dopo un’immagine, un trattino unificatore o una
 * nota appena tolta: il testo del paragrafo non dice dove sono.
 */
type Segment = { blockId: string; range: { start: number; end: number } }
type Point = { kind: string; blockId?: string; offset?: number }
/** SuperDoc indica la selezione in due modi: con l’inizio e la fine, oppure un pezzo per paragrafo se ci sono revisioni. */
type Target = { kind: "selection"; start: Point; end: Point } | { kind: "text"; segments: Segment[] }
type Block = { node?: { [kind: string]: unknown } }

/** Le parti dell’editor aperto che servono qui: la Document API e il passaggio che crea un commento dalla selezione. */
export type CommentEditor = {
  doc?: { getNodeById(input: { nodeId: string }): Block | Promise<Block> } | null
  v2Comments?: { commitPendingComment(input: { target?: unknown }): unknown } | null
}

/** Il segno che la Document API mette nel testo al posto di una nota. */
const NOTE = "\uFFFC"

function isTarget(value: unknown): value is Target {
  const target = value as Partial<{ kind: string; segments: unknown; start: unknown; end: unknown }> | null | undefined
  return (target?.kind === "text" && Array.isArray(target.segments)) || (target?.kind === "selection" && Boolean(target.start && target.end))
}

function blocksOf(target: Target) {
  const ids = target.kind === "text" ? target.segments.map((segment) => segment.blockId) : [target.start.blockId, target.end.blockId]
  return new Set(ids.filter((id) => id !== undefined))
}

/** Il testo di un paragrafo o di un titolo, con i segni delle note. */
export function blockText(block: Block) {
  const content = block.node?.[String(block.node?.kind)] as { inlines?: Array<{ run?: { text?: string } }> } | undefined
  return (content?.inlines ?? []).map((inline) => inline.run?.text ?? "").join("")
}

/** La posizione senza contare le note che la precedono. */
function withoutNotes(text: string, offset: number) {
  return offset - (text.slice(0, offset).split(NOTE).length - 1)
}

function fixTarget(target: Target, texts: Map<string, string>): Target {
  const fix = (blockId: string | undefined, offset: number) => withoutNotes(texts.get(blockId ?? "") ?? "", offset)
  if (target.kind === "text") {
    const segments = target.segments.map(({ range, ...segment }) => ({
      ...segment,
      range: { start: fix(segment.blockId, range.start), end: fix(segment.blockId, range.end) },
    }))
    return { ...target, segments }
  }
  const point = (value: Point) => (value.offset === undefined ? value : { ...value, offset: fix(value.blockId, value.offset) })
  return { ...target, start: point(target.start), end: point(target.end) }
}

/** Fa passare ogni commento nuovo dalla correzione. Se un paragrafo non si legge, il commento parte com’è. */
export function anchorCommentsRight(editor: CommentEditor | null | undefined) {
  const comments = editor?.v2Comments
  if (!editor?.doc || !comments) return
  const { doc } = editor
  const commit = comments.commitPendingComment
  comments.commitPendingComment = async (input) => {
    if (!isTarget(input.target)) return commit.call(comments, input)
    let target = input.target
    try {
      const texts = new Map<string, string>()
      for (const blockId of blocksOf(target)) texts.set(blockId, blockText(await doc.getNodeById({ nodeId: blockId })))
      target = fixTarget(target, texts)
    } catch {
      // Meglio un commento spostato di un carattere che un commento perso.
    }
    return commit.call(comments, { ...input, target })
  }
}
