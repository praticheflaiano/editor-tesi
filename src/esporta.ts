/**
 * Il file che SuperDoc prepara, riportato a quello che c’era nel file aperto dove il docente non ha toccato nulla:
 * - SuperDoc aggiunge ai commenti e alle modifiche nuove attributi suoi, di spazi dei nomi che Word non conosce. Quello dei
 *   commenti non è nemmeno fra quelli da ignorare (`mc:Ignorable`): Word potrebbe rifiutare il file;
 * - un commento indipendente non diventa la risposta di un altro perché sta dentro le stesse parole;
 * - le due copie di un riquadro di testo (`mc:Choice` e `mc:Fallback`), anche nelle intestazioni, riprendono lo stesso identificativo e,
 *   se il docente ha corretto il riquadro, la stessa correzione: SuperDoc nella copia di riserva la scriveva senza segnarla.
 *
 * Si cambiano solo questi pezzi, nel testo dell’XML: rileggerlo e riscriverlo cambierebbe tutto il documento.
 */
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate"

const COMMENTS = "word/comments.xml"
const EXTENDED = "word/commentsExtended.xml"

type Parts = Record<string, string | undefined>

/** Un’etichetta di apertura; un valore fra virgolette può contenere «>». */
const TAG = /<[\w.-]+(?::[\w.-]+)?(?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*\s*\/?>/g

function attribute(tag: string, name: string) {
  return tag.match(new RegExp(`\\s${name}\\s*=\\s*["']([^"']*)["']`))?.[1]
}

const OWN_NAMESPACE = /\sxmlns:([\w.-]+)\s*=\s*["'](?:https?:\/\/(?:[\w-]+\.)?superdoc\.dev\/|urn:superdoc:)[^"']*["']/g

/** Toglie gli spazi dei nomi di SuperDoc: le dichiarazioni, gli attributi e i prefissi negli elenchi `Ignorable`. */
function withoutSuperDoc(xml: string) {
  const prefixes = new Set([...xml.matchAll(OWN_NAMESPACE)].map((match) => match[1]))
  // Un elemento con quel prefisso, senza la dichiarazione, renderebbe il file illeggibile: SuperDoc oggi non ne scrive.
  for (const prefix of prefixes) if (xml.includes(`<${prefix}:`)) prefixes.delete(prefix)
  if (prefixes.size === 0) return xml
  const names = [...prefixes].map((prefix) => prefix.replaceAll(".", "\\.")).join("|")
  const own = new RegExp(`\\s+(?:xmlns:(?:${names})|(?:${names}):[\\w.-]+)\\s*=\\s*(?:"[^"]*"|'[^']*')`, "g")
  return xml.replace(TAG, (tag) => {
    const list = tag.match(/\s([\w.-]+):Ignorable\s*=\s*["']([^"']*)["']/)
    const clean = tag.replace(own, "")
    if (!list) return clean
    const others = list[2].split(/\s+/).filter((prefix) => prefix && !prefixes.has(prefix))
    if (others.length > 0) return others.length === list[2].split(/\s+/).length ? clean : clean.replace(list[0], () => list[0].replace(list[2], others.join(" ")))
    if (!list[2].trim()) return clean
    // Sulle modifiche segnate SuperDoc dichiara di nuovo, con un nome suo, anche lo spazio dei nomi di `Ignorable`.
    return clean.replace(list[0], "").replace(new RegExp(`\\sxmlns:(?!mc=)${list[1]}\\s*=\\s*["'][^"']*["']`), "")
  })
}

/** Ogni commento: chi è (numero, autore e data) e l’identificativo del suo ultimo paragrafo, quello che usa `commentsExtended.xml`. */
function comments(xml = "") {
  return [...xml.matchAll(/(<w:comment\s[^>]*>)([\s\S]*?)<\/w:comment>/g)].map(([, tag, body]) => ({
    key: ["w:id", "w:author", "w:date"].map((name) => attribute(tag, name)).join("|"),
    para: [...body.matchAll(/<w:p\s[^>]*>/g)].map(([paragraph]) => attribute(paragraph, "w14:paraId")).filter(Boolean).at(-1),
  }))
}

const ROW = /<w15:commentEx\s[^>]*>/g

/** I commenti che nel file aperto non erano risposte non lo diventano. Quelli nuovi restano come li ha scritti il docente. */
function withoutNewParents(saved: Parts, opened: Parts) {
  const replies = new Set((opened[EXTENDED]?.match(ROW) ?? []).filter((row) => attribute(row, "w15:paraIdParent")).map((row) => attribute(row, "w15:paraId")))
  const alone = new Set(comments(opened[COMMENTS]).filter(({ para }) => !para || !replies.has(para)).map(({ key }) => key))
  const free = new Set(comments(saved[COMMENTS]).filter(({ key }) => alone.has(key)).map(({ para }) => para))
  return saved[EXTENDED]!.replace(ROW, (row) => (free.has(attribute(row, "w15:paraId")) ? row.replace(/\s+w15:paraIdParent\s*=\s*["'][^"']*["']/, "") : row))
}

type Paragraph = { id: string; at: number }

/** I riquadri di testo: per ognuno i paragrafi della copia di Word e di quella di riserva, in ordine. */
function textBoxes(xml: string) {
  const boxes: Array<{ choice: Paragraph[]; fallback: Paragraph[] }> = []
  const open: Array<{ choice: Paragraph[]; fallback: Paragraph[]; now: Paragraph[] | null }> = []
  for (const match of xml.matchAll(/<(\/?)(mc:AlternateContent|mc:Choice|mc:Fallback|w:p)(?=[\s>/])[^>]*>/g)) {
    const [tag, close, name] = match
    const box = open.at(-1)
    if (name === "mc:AlternateContent") {
      if (close) boxes.push(open.pop()!)
      else open.push({ choice: [], fallback: [], now: null })
    } else if (!box) continue
    else if (name !== "w:p") box.now = close ? null : name === "mc:Choice" ? box.choice : box.fallback
    else if (!close) {
      const id = tag.match(/\sw14:paraId="([^"]*)"/)
      box.now?.push({ id: id?.[1] ?? "", at: match.index + (id?.index ?? 0) + ' w14:paraId="'.length })
    }
  }
  return boxes
}

/** Dove nel file aperto le due copie avevano lo stesso identificativo, tornano ad averlo. */
function withSameIds(saved: string, opened: string) {
  const pairs = (xml: string) => textBoxes(xml).filter((box) => box.choice.length === box.fallback.length).flatMap((box) => box.choice.map((first, index) => [first, box.fallback[index]] as const))
  const same = new Set(pairs(opened).filter(([first, second]) => first.id && first.id === second.id).map(([first]) => first.id))
  const changes = pairs(saved).filter(([first, second]) => second.id && second.id !== first.id && same.has(first.id)).sort(([, a], [, b]) => a.at - b.at)
  let text = ""
  let from = 0
  for (const [first, second] of changes) {
    text += saved.slice(from, second.at) + first.id
    from = second.at + second.id.length
  }
  return text + saved.slice(from)
}

const FALLBACK = /(<mc:Choice\b(?:(?!<mc:|<w:txbxContent[\s>])[\s\S])*<w:txbxContent(?:\s[^>]*)?>)((?:(?!<mc:|<\/?w:txbxContent[\s>])[\s\S])*)(<\/w:txbxContent>(?:(?!<mc:Choice|<w:txbxContent[\s>])[\s\S])*<mc:Fallback(?:\s[^>]*)?>(?:(?!<mc:|<w:txbxContent[\s>])[\s\S])*<w:txbxContent(?:\s[^>]*)?>)((?:(?!<mc:|<\/?w:txbxContent[\s>])[\s\S])*)(?=<\/w:txbxContent>)/g

const paragraphs = (xml: string) => [...xml.matchAll(/<w:p(?=\s)[^>]*?\sw14:paraId="([^"]*)"/g)].map((match) => match[1]).join()

/** Un riquadro corretto dal docente: la copia di riserva, che nel file aperto diceva lo stesso, torna uguale all’altra. */
function withSameText(saved: string, opened: string) {
  const text = (xml: string) => xml.replace(/<[^>]*>/g, "")
  const boxes = new Map([...opened.matchAll(FALLBACK)].filter(([, , first, , second]) => paragraphs(first) && text(first) === text(second)).map(([, , first]) => [paragraphs(first), first]))
  return saved.replace(FALLBACK, (all, before: string, first: string, between: string) => {
    const same = boxes.get(paragraphs(first))
    return same === undefined || same === first ? all : before + first + between + first
  })
}

/** Se la parte dei commenti è nuova, gli attributi più recenti (`w14`, `w15`) si dichiarano ignorabili, come fa Word. */
function withIgnorable(xml: string) {
  return xml.replace(/<w:comments(?=\s)[^>]*?(?=\/?>)/, (root) => {
    const recent = ["w14", "w15"].filter((prefix) => root.includes(` xmlns:${prefix}=`))
    if (recent.length === 0 || root.includes(":Ignorable")) return root
    const mc = root.includes(" xmlns:mc=") ? "" : ' xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006"'
    return `${root}${mc} mc:Ignorable="${recent.join(" ")}"`
  })
}

/** Il .docx da mandare al portale. Se non c’è niente da correggere è proprio quello di SuperDoc. */
export function fedele(saved: Uint8Array, opened: Uint8Array): Uint8Array {
  const wanted = (name: string) => /^word\/.*\.xml$/.test(name)
  const read = (file: Uint8Array, filter: (name: string) => boolean): Parts =>
    Object.fromEntries(Object.entries(unzipSync(file, { filter: ({ name }) => filter(name) })).map(([name, bytes]) => [name, strFromU8(bytes)]))
  const parts = read(saved, wanted)
  const before = read(opened, wanted)
  const next: Parts = Object.fromEntries(Object.entries(parts).map(([name, xml]) => [name, withoutSuperDoc(xml!)]))
  if (next[EXTENDED]) next[EXTENDED] = withoutNewParents(next, before)
  if (next[COMMENTS] && !before[COMMENTS]) next[COMMENTS] = withIgnorable(next[COMMENTS])
  for (const [name, xml] of Object.entries(next)) if (before[name] && xml !== before[name]) next[name] = withSameText(withSameIds(xml!, before[name]), before[name])
  const changed = Object.keys(next).filter((name) => next[name] !== parts[name])
  if (changed.length === 0) return saved
  if (typeof DOMParser !== "undefined") {
    const broken = changed.find((name) => new DOMParser().parseFromString(next[name]!, "application/xml").querySelector("parsererror"))
    if (broken) throw new Error(`${broken} non è più XML valido`)
  }
  const all = unzipSync(saved)
  for (const name of changed) all[name] = strToU8(next[name]!)
  return zipSync(all)
}
