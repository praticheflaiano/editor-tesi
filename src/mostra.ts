/**
 * «Mostra questo punto»: con la tesi aperta accanto alle Fonti, il portale manda la frase o la nota e l’editor la porta in
 * vista e la evidenzia. L’evidenza è solo sullo schermo: nel file non entra e non conta come modifica.
 */

/** `titolo`: è il titolo di un capitolo, e si va lì invece che alla prima volta che è nominato. */
export type Richiesta = { id: number; frase: string; titolo: boolean }

/** Un messaggio «mostra» valido, oppure null. La frase si cerca alla lettera: mai come espressione regolare. */
export function readShow(data: unknown): Richiesta | null {
  if (!data || typeof data !== "object") return null
  const { type, id, frase, titolo } = data as Record<string, unknown>
  if (type !== "mostra" || typeof id !== "number" || typeof frase !== "string" || frase.length > 600) return null
  const text = frase.trim()
  return text ? { id, frase: text, titolo: titolo === true } : null
}

/** La tesi aperta stretta va a capo da sé; da questa larghezza in su una pagina intera si legge (circa il 90%). */
export function tornaInPagina(larghezza: number, aCapo: boolean) {
  return aCapo && larghezza >= 740
}

const ENTITIES: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&apos;": "'" }

function sciolto(testo: string) {
  return testo.replace(/&(amp|lt|gt|quot|apos|#39);/g, (entity) => ENTITIES[entity])
}

/** Per dire se due testi sono lo stesso: senza spazi, con virgolette e trattini di un tipo solo. */
export function perConfronto(testo: string) {
  return sciolto(testo)
    .normalize("NFKC")
    .replace(/[\u00ad\u200b-\u200d\ufeff]/g, "")
    .replace(/[’‘`´]/g, "'")
    .replace(/[“”«»]/g, '"')
    .replace(/[‐‑–—]/g, "-")
    .replace(/\s+/g, "")
    .toLowerCase()
}

/** Pezzi di sei parole a passi di tre: se la frase intera è stata ritoccata, di solito uno resta. */
export function pezzi(frase: string) {
  const words = frase.split(/\s+/)
  const found: string[] = []
  for (let start = 0; start + 6 <= words.length; start += 3) found.push(words.slice(start, start + 6).join(" "))
  return found
}

const parole = (testo: string) => sciolto(testo).normalize("NFKC").toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []

/** Il docente ha appena corretto quel punto: il testo è ancora quello se tiene almeno tre parole su cinque. */
export function ritoccato(testo: string, frase: string) {
  const words = parole(frase)
  const there = new Set(parole(testo))
  return words.length > 0 && words.filter((word) => there.has(word)).length >= words.length * 0.6
}

export type Punto = {
  kind: "text"
  blockId: string
  range: { start: number; end: number }
  story?: { kind: "story"; storyType: string; noteId: string }
}

export type Nota = {
  numero: string
  testo: string
  id: string
  /** Il numerino nel testo che rimanda alla nota. */
  richiamo: Punto | null
  /** «footnote» o «endnote»: serve per cercare dentro. */
  tipo?: string
}

type Blocco = { nodeType?: string; paragraphStyle?: { styleId?: string } }
/** `snippet`: le parole trovate con quello che hanno attorno nel capoverso, fino a 100 caratteri per parte. */
type Riga = { blocks: Blocco[]; snippet?: string }

/** Le righe dell’indice ripetono i titoli: chi clicca vuole il punto nel testo. */
const INDICE = /^(sommario|toc|indice)/i

/** Quale dei punti trovati mostrare: mai l’indice, se c’è altro; per un titolo, il titolo. */
export function scegli<T extends Riga>(items: T[], frase: string, titolo: boolean): T {
  const testo = items.filter((item) => !INDICE.test(item.blocks[0]?.paragraphStyle?.styleId ?? ""))
  const candidati = testo.length ? testo : items
  if (!titolo) return candidati[0]
  const uguale = perConfronto(frase)
  return (
    candidati.find((item) => item.blocks[0]?.nodeType === "heading") ??
    candidati.find((item) => perConfronto(item.snippet ?? "") === uguale) ??
    candidati[0]
  )
}

/** Quante occorrenze si provano prima di rinunciare. */
const PROVE = 12

/**
 * La prima, nell’ordine di `scegli`, a cui l’editor arriva: il testo di una casella (le didascalie accanto alle figure) si
 * trova ma non si può né mostrare né evidenziare, e la stessa voce di solito è anche in bibliografia.
 */
export async function raggiungibile<T extends Riga>(items: T[], frase: string, titolo: boolean, arriva: (item: T) => Promise<boolean>): Promise<T | null> {
  let left = items
  for (let attempt = 0; left.length && attempt < PROVE; attempt++) {
    const best = scegli(left, frase, titolo)
    if (await arriva(best)) return best
    left = left.filter((item) => item !== best)
  }
  return null
}

export type Documento = {
  note(): Promise<Nota[]>
  /** La frase alla lettera, nel corpo o dentro una nota; `null` se non c’è. */
  cerca(frase: string, nota?: Nota, titolo?: boolean): Promise<Punto[] | null>
  /** Un pezzo di `frase` nel corpo, ma solo in un capoverso che la contiene quasi tutta (`ritoccato`). */
  vicino(pezzo: string, frase: string): Promise<Punto[] | null>
}

export type Trovato =
  | { esito: "trovato" | "pezzo"; punti: Punto[]; ambito: "text" | "block"; vai: Punto; nota: Nota | null }
  | { esito: "assente" }

/**
 * L’evidenza va sul capoverso intero: sul solo testo di una nota, o sul solo numerino, SuperDoc non la disegna. Se dentro la
 * nota non si arriva (nella vista a capo non è sulla pagina) si evidenzia il capoverso che la richiama.
 */
async function dentro(doc: Documento, nota: Nota, frase = ""): Promise<Trovato> {
  // In una nota lunga si va alle parole chieste, non al suo inizio.
  for (const piece of frase ? [frase, ...pezzi(frase)] : []) {
    const punti = await doc.cerca(piece, nota)
    if (punti) return { esito: "trovato", punti: punti.slice(0, 1), ambito: "block", vai: punti[0], nota }
  }
  const words = sciolto(nota.testo).trim().split(/\s+/)
  // Le prime tre parole; se il motore non le ritrova uguali, altre tre più avanti.
  for (let start = 0; start === 0 || start + 3 <= words.length; start += 3) {
    const punti = await doc.cerca(words.slice(start, start + 3).join(" "), nota)
    if (punti) return { esito: "trovato", punti: punti.slice(0, 1), ambito: "block", vai: punti[0], nota }
  }
  return nota.richiamo ? { esito: "pezzo", punti: [nota.richiamo], ambito: "block", vai: nota.richiamo, nota } : { esito: "assente" }
}

/**
 * Nell’ordine: la nota con quel numero e quel testo, anche ritoccato se nessun’altra ha il testo di prima; la frase intera
 * nel corpo; la nota che la contiene tutta (di una nota lunga il portale manda solo le parole attorno al punto, senza
 * numero); un suo pezzo, meglio se nel capoverso ritoccato; la nota con quel testo e il numero più vicino (i numeri
 * cambiano se se ne aggiunge una, o ricominciano a ogni capitolo).
 */
export async function trova(doc: Documento, frase: string, titolo = false): Promise<Trovato> {
  const text = sciolto(frase)
  const asNote = /^(\d+) (.+)$/s.exec(text)
  let candidates: Nota[] = []
  if (asNote) {
    const wanted = perConfronto(asNote[2]).slice(0, 60)
    const all = await doc.note()
    candidates = all.filter((nota) => perConfronto(nota.testo).includes(wanted))
    const same = (candidates.length ? candidates : all.filter((nota) => ritoccato(nota.testo, asNote[2]))).find((nota) => nota.numero === asNote[1])
    if (same) return dentro(doc, same)
  }
  const whole = await doc.cerca(text, undefined, titolo)
  if (whole) return { esito: "trovato", punti: whole, ambito: "text", vai: whole[0], nota: null }
  if (!titolo) {
    const wanted = perConfronto(text)
    const inside = (await doc.note()).find((nota) => perConfronto(nota.testo).includes(wanted))
    if (inside) return dentro(doc, inside, text)
  }
  // Prima il capoverso che la contiene quasi tutta: le stesse sei parole possono stare anche altrove. Una voce di
  // bibliografia è corta: corretta in mezzo, di sei parole di fila non ne restano e ne bastano tre.
  const words = text.split(/\s+/)
  const three = titolo ? [] : words.slice(0, 12).flatMap((_, start) => (start + 3 <= words.length ? [words.slice(start, start + 3).join(" ")] : []))
  for (const search of [...[...pezzi(text), ...three].map((piece) => () => doc.vicino(piece, text)), ...pezzi(text).map((piece) => () => doc.cerca(piece))]) {
    const punti = await search()
    if (punti) return { esito: "pezzo", punti, ambito: "text", vai: punti[0], nota: null }
  }
  if (!asNote) return { esito: "assente" }
  const distance = (nota: Nota) => Math.abs(Number(nota.numero) - Number(asNote[1]))
  const nearest = candidates.sort((a, b) => distance(a) - distance(b))[0]
  return nearest ? dentro(doc, nearest) : { esito: "assente" }
}

/** Le parti di SuperDoc che servono qui. */
type Superdoc = {
  activeEditor: unknown
  ui: {
    viewport: { scrollIntoView(input: { target: never; block: "center"; behavior: "instant" }): Promise<{ success?: boolean } | undefined> }
    decorations: {
      highlight(id: string, options: { className: string; scope: "text" | "block" }): { replace(targets: never): unknown; clear(): unknown; dispose(): unknown }
    }
  }
}

type NoteItem = {
  type: string
  noteId: string
  displayNumber?: string | number
  content?: string
  references?: Array<{ anchor?: { start: { blockId: string; offset: number }; end: { offset: number } } }>
}

type DocApi = {
  footnotes: { list(input: Record<string, never>): Promise<{ items: NoteItem[] }> }
  query: {
    match(input: { select: { type: "text"; pattern: string }; in?: Punto["story"] }): Promise<{
      total: number
      items: Array<{ snippet: string; blocks: Array<Blocco & { blockId: string; range: Punto["range"] }> }>
    }>
  }
}

/** Cerca nel documento aperto e mostra quello che trova. `senzaNote`: nella vista a capo le note non sono sulla pagina. */
export function mostratore(superdoc: Superdoc, senzaNote: () => boolean) {
  const punti = (blocks: Array<{ blockId: string; range: Punto["range"] }>, story?: Punto["story"]) =>
    blocks.map((block): Punto => ({ kind: "text", blockId: block.blockId, range: block.range, ...(story ? { story } : {}) }))
  let marker: ReturnType<Superdoc["ui"]["decorations"]["highlight"]> | null = null
  const doc = () => (superdoc.activeEditor as { doc: DocApi }).doc
  const vai = (punto: Punto) => superdoc.ui.viewport.scrollIntoView({ target: punto as never, block: "center", behavior: "instant" })
  /** Una richiesta superata non deve spostare la pagina. */
  let valida = () => true
  const arriva = async (item: { blocks: Array<{ blockId: string; range: Punto["range"] }> }) => !valida() || (await vai(punti(item.blocks)[0]))?.success !== false

  const documento: Documento = {
    // Si rileggono ogni volta: il docente intanto può aver corretto.
    note: async () =>
      (await doc().footnotes.list({})).items.map((item) => {
        const anchor = item.references?.[0]?.anchor
        return {
          numero: String(item.displayNumber ?? ""),
          testo: item.content ?? "",
          id: item.noteId,
          richiamo: anchor ? { kind: "text", blockId: anchor.start.blockId, range: { start: anchor.start.offset, end: anchor.end.offset } } : null,
          tipo: item.type,
        }
      }),
    cerca: async (frase, nota, titolo = false) => {
      if (nota && senzaNote()) return null
      const story = nota ? { kind: "story" as const, storyType: nota.tipo ?? "footnote", noteId: nota.id } : undefined
      const found = await doc()
        .query.match({ select: { type: "text", pattern: frase }, ...(story ? { in: story } : {}) })
        .catch(() => null)
      if (!found?.total) return null
      if (story) return punti(found.items[0].blocks, story)
      const best = await raggiungibile(found.items, frase, titolo, arriva)
      return best && punti(best.blocks)
    },
    vicino: async (pezzo, frase) => {
      const found = await doc()
        .query.match({ select: { type: "text", pattern: pezzo } })
        .catch(() => null)
      const near = found?.items.filter((item) => ritoccato(item.snippet ?? "", frase)) ?? []
      const best = await raggiungibile(near, frase, false, arriva)
      return best && punti(best.blocks)
    },
  }

  return {
    togli() {
      marker?.clear()
    },
    /** `ancora` dice se è sempre l’ultima richiesta: una superata non deve spostare la pagina. */
    async mostra(frase: string, titolo: boolean, ancora: () => boolean) {
      valida = ancora
      const found = await trova(documento, frase, titolo)
      if (!ancora()) return { esito: found.esito, nota: null }
      marker?.dispose()
      marker = null
      if (found.esito === "assente") return { esito: found.esito, nota: null }
      marker = superdoc.ui.decorations.highlight("punto", { className: "punto", scope: found.ambito })
      marker.replace(found.punti as never)
      await vai(found.vai)
      return { esito: found.esito, nota: found.nota }
    },
  }
}
