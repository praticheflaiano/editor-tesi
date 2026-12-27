/**
 * Un difetto di SuperDoc 2.43.1 (c’è dalla 2.33 in poi, forse da prima): dopo aver cambiato il carattere di una parola, se si va
 * a capo prima di quella parola nello stesso capoverso, il carattere si allarga a tutto il testo che sta in mezzo, sullo schermo
 * e nel file. Annullare non basta; riaprire il documento prima di andare a capo sì. Qui si riconosce quando sta per succedere,
 * dal registro delle modifiche di SuperDoc (`doc.changes`).
 */
type Change = {
  kind: string
  story?: unknown
  blockId?: string
  tailBlockId?: string
  mergedBlockId?: string
  offset?: number
  range?: { start: number; end: number }
  inserted?: string
  deleted?: string
}
export type Modifica = { changes: Change[] }

/** Per ogni capoverso, dove cominciano le parole a cui si è cambiato il carattere da quando il documento è aperto. */
export type Formati = Map<string, number[]>

const key = (story: unknown, blockId = "") => `${JSON.stringify(story ?? null)} ${blockId}`

/** Aggiorna l’elenco con le modifiche appena fatte: il testo aggiunto o tolto prima di una parola la sposta. */
export function segnaFormati(formati: Formati, records: readonly Modifica[]) {
  for (const { changes } of records) {
    for (const { kind, story, blockId, mergedBlockId, range, offset = 0, inserted = "", deleted = "" } of changes) {
      const block = key(story, blockId)
      const starts = formati.get(block) ?? []
      let next = starts
      if (kind === "format" && range) {
        // Anche annullando: SuperDoc allora riscrive il carattere pure delle parole vicine. Al più si riapre una volta di troppo.
        next = [...new Set([...starts, range.start])]
      } else if (kind === "text" && range) {
        next = starts.map((start) => (start < range.start ? start : Math.max(range.start, start - deleted.length) + inserted.length))
      } else if (kind === "split") {
        // Il capoverso nuovo SuperDoc lo riscrive da capo: lì il difetto non c’è più.
        next = starts.filter((start) => start < offset)
      } else if (kind === "merge") formati.delete(key(story, mergedBlockId))
      if (next.length > 0) formati.set(block, next)
      else formati.delete(block)
    }
  }
}

/** Se andare a capo in quel punto allargherebbe il carattere di una parola che viene dopo. */
export function guasta(formati: Formati, story: unknown, blockId: string | undefined, offset: number) {
  return (formati.get(key(story, blockId)) ?? []).some((start) => start > offset)
}

/** Se l’evento mette un capoverso nuovo: Invio (sul telefono arriva come `beforeinput`) o un testo incollato su più righe. */
export function vaACapo({ type, key: pressed, shiftKey, ctrlKey, metaKey, altKey, inputType }: { type: string; key?: string; shiftKey?: boolean; ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean; inputType?: string }, pasted = "") {
  if (type === "keydown") return pressed === "Enter" && !shiftKey && !ctrlKey && !metaKey && !altKey
  return type === "beforeinput" ? inputType === "insertParagraph" : type === "paste" && /\n/.test(pasted.trim())
}
