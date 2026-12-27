import assert from "node:assert/strict"
import test from "node:test"

import { perConfronto, pezzi, readShow, ritoccato, scegli, tornaInPagina, trova, type Documento, type Nota, type Punto, raggiungibile } from "./mostra.ts"

test("un messaggio «mostra» vale solo con un numero e una frase corta", () => {
  assert.deepEqual(readShow({ type: "mostra", id: 3, frase: "  una frase  " }), { id: 3, frase: "una frase", titolo: false })
  assert.equal(readShow({ type: "mostra", id: 3, frase: "Capitolo", titolo: true })?.titolo, true)
  assert.equal(readShow({ type: "mostra", id: 3, frase: "Capitolo", titolo: "sì" })?.titolo, false)
  assert.equal(readShow({ type: "mostra", id: 3, frase: "x".repeat(601) }), null)
  assert.equal(readShow({ type: "mostra", id: 3, frase: "   " }), null)
  assert.equal(readShow({ type: "mostra", id: "3", frase: "a" }), null)
  assert.equal(readShow({ type: "mostra", id: 3, frase: ["a"] }), null)
  assert.equal(readShow({ type: "apri" }), null)
  assert.equal(readShow(null), null)
})

test("il confronto non guarda spazi, virgolette, trattini e «&amp;»", () => {
  assert.equal(perConfronto("Rossi &amp; Bianchi, «L’atto» – 2001"), perConfronto("Rossi&Bianchi,  \"L'atto\" - 2001"))
  assert.equal(perConfronto("sil\u00adlaba"), "sillaba")
})

test("i pezzi sono di sei parole, a passi di tre", () => {
  assert.deepEqual(pezzi("a b c d e f g h i j"), ["a b c d e f", "d e f g h i"])
  assert.deepEqual(pezzi("a b c"), [])
})

/** Un documento finto: `corpo` è il testo, `note` le note a piè di pagina. Si cerca alla lettera. */
function finto(corpo: string, note: Array<[string, string]> = [], cercate: string[] = []): Documento {
  const punto = (blockId: string): Punto => ({ kind: "text", blockId, range: { start: 0, end: 1 } })
  return {
    note: async () =>
      note.map(([numero, testo], index): Nota => ({ numero, testo, id: `n${index}`, richiamo: punto(`richiamo${index}`) })),
    cerca: async (frase, nota) => {
      cercate.push(frase)
      if (nota) return nota.testo.includes(frase) ? [punto(nota.id)] : null
      return corpo.includes(frase) ? [punto("corpo")] : null
    },
    vicino: async (pezzo, frase) => (corpo.includes(pezzo) && ritoccato(corpo, frase) ? [punto("corpo")] : null),
  }
}

const id = (found: Awaited<ReturnType<typeof trova>>) => (found.esito === "assente" ? "" : found.punti[0].blockId)

test("una frase del corpo si trova intera, o con un pezzo di sei parole, o non si trova", async () => {
  const doc = finto("uno due tre quattro cinque sei sette otto nove")
  const whole = await trova(doc, "due tre quattro")
  assert.equal(whole.esito, "trovato")
  const piece = await trova(doc, "uno due tre quattro cinque sei sette cambiate otto")
  assert.equal(piece.esito, "pezzo")
  assert.equal(id(piece), "corpo")
  assert.equal((await trova(doc, "niente di tutto questo qui")).esito, "assente")
})

test("la frase si cerca alla lettera, con «&amp;» sciolto, mai come espressione regolare", async () => {
  const cercate: string[] = []
  await trova(finto("A & B (c)*", [], cercate), "A &amp; B (c)*")
  assert.deepEqual(cercate, ["A & B (c)*"])
})

test("una nota si cerca per numero e testo, anche se la stessa scritta c’è in più note", async () => {
  const doc = finto("il corpo", [["3", "Ivi, p. 45."], ["12", "Ivi, p. 45."]])
  const found = await trova(doc, "12 Ivi, p. 45.")
  assert.equal(found.esito, "trovato")
  assert.equal(id(found), "n1")
  assert.equal(found.ambito, "block")
})

test("una frase più avanti in una nota lunga, senza numero, si trova nella nota e non in un pezzo simile del corpo", async () => {
  const titolo = "Rossi, M. (2019). Il viaggio delle parole nel tempo. Editore"
  const cercate: string[] = []
  const doc = finto("Rossi, M. (2019). Il viaggio delle parole", [["1", "Altra nota"], ["51", `Immagini tratte da: ${titolo}. Caselle 3, 6, 24`]], cercate)
  const found = await trova(doc, titolo)
  assert.equal(found.esito, "trovato")
  assert.equal(id(found), "n1")
  assert.equal(cercate.at(-1), titolo)
  // Se la frase è nel corpo tutta intera, vale il corpo; un titolo di capitolo non si cerca nelle note.
  assert.equal(id(await trova(finto(titolo, [["51", titolo]]), titolo)), "corpo")
  assert.equal((await trova(finto("il corpo", [["51", "Il viaggio delle parole"]]), "Il viaggio delle parole", true)).esito, "assente")
})

test("con il numero cambiato vale la nota più vicina con quel testo, ma dopo il corpo", async () => {
  const doc = finto("il corpo", [["1", "Bianchi, Il libro, p. 3"], ["9", "Bianchi, Il libro, p. 3"]])
  assert.equal(id(await trova(doc, "8 Bianchi, Il libro, p. 3")), "n1")
  const inBody = finto("2 Bianchi, Il libro, p. 3", [["9", "Bianchi, Il libro, p. 3"]])
  assert.equal(id(await trova(inBody, "2 Bianchi, Il libro, p. 3")), "corpo")
})

test("un punto appena corretto si ritrova, senza finire su uno che gli somiglia appena", async () => {
  // Una voce corta corretta in mezzo: sei parole di fila non restano.
  assert.equal((await trova(finto("Rossi, M. (2011). Il laZZvoro oggi. Editore"), "Rossi, M. (2011). Il lavoro oggi. Editore")).esito, "pezzo")
  assert.equal((await trova(finto("Verdi scrive che Il lavoro oggi. non basta"), "Rossi, M. (2011). Il lavoro oggi. Editore")).esito, "assente")
  // La nota corretta resta quella con il suo numero, non la voce di bibliografia che ripete le stesse parole.
  const voce = "Bianchi, Un libro molto lungo, Roma, Carocci, 2015"
  const found = await trova(finto(voce, [["7", "Bianchi, UnZZ libro molto lungo, Roma, Carocci, 2015, p. 3"]]), `7 ${voce}, p. 3`)
  assert.equal(id(found), "n0")
  assert.equal(ritoccato("tutt’altra nota", voce), false)
})

test("se dentro la nota non si riesce a evidenziare, si va al suo richiamo nel testo", async () => {
  const base = finto("il corpo", [["4", "Verdi &amp; Neri, Opera"]])
  const doc: Documento = { ...base, cerca: async () => null }
  const found = await trova(doc, "4 Verdi & Neri, Opera")
  assert.equal(found.esito, "pezzo")
  assert.equal(id(found), "richiamo0")
  assert.equal(found.ambito, "block")
})

test("un numero all’inizio di una frase del corpo non la fa prendere per una nota", async () => {
  const found = await trova(finto("1968 fu l’anno di tutto", [["1968", "Altro"]]), "1968 fu l’anno di tutto")
  assert.equal(id(found), "corpo")
})

const match = (nodeType: string, text: string, paragraphStyle = "") => ({ snippet: text, blocks: [{ nodeType, paragraphStyle: { styleId: paragraphStyle } }] })

test("fra più punti uguali non si va all’indice", () => {
  const items = [match("paragraph", "Il metodo 4", "Sommario1"), match("paragraph", "Si parla del metodo qui.")]
  assert.equal(scegli(items, "Il metodo", false), items[1])
  assert.equal(scegli([items[0]], "Il metodo", false), items[0])
})

test("il titolo di un capitolo va al titolo, non alla prima volta che è nominato", () => {
  const items = [match("paragraph", "Come si vedrà in Il metodo, più avanti."), match("paragraph", "Il metodo"), match("heading", "Il metodo")]
  assert.equal(scegli(items, "Il metodo", true), items[2])
  // Un titolo scritto a mano, senza lo stile: vale il capoverso fatto solo di quelle parole.
  assert.equal(scegli(items.slice(0, 2), "Il metodo", true), items[1])
  assert.equal(scegli(items, "Il metodo", false), items[0])
})

test("un titolo si cerca come titolo", async () => {
  const chiesti: boolean[] = []
  const base = finto("Il metodo")
  await trova({ ...base, cerca: async (frase, nota, titolo) => (chiesti.push(Boolean(titolo)), base.cerca(frase, nota)) }, "Il metodo", true)
  assert.deepEqual(chiesti, [true])
})

test("la tesi aperta stretta torna in pagina solo quando c’è lo spazio per leggerla", () => {
  assert.equal(tornaInPagina(587, true), false)
  assert.equal(tornaInPagina(641, true), false)
  assert.equal(tornaInPagina(900, true), true)
  // Già in pagina, o riquadro nascosto: niente da rifare.
  assert.equal(tornaInPagina(900, false), false)
  assert.equal(tornaInPagina(0, true), false)
})

test("un punto in una casella di testo, dove l’editor non arriva, lascia il posto al successivo", async () => {
  const riga = (blockId: string) => ({ blocks: [{ blockId, nodeType: "paragraph" }], snippet: "Rossi, M. (2001). Titolo" })
  const arriva = (chiuse: string[]) => async (item: { blocks: Array<{ blockId: string }> }) => !chiuse.includes(item.blocks[0].blockId)
  const righe = [riga("casella"), riga("bibliografia")]
  assert.equal(await raggiungibile(righe, "Rossi, M. (2001). Titolo", false, arriva(["casella"])), righe[1])
  assert.equal(await raggiungibile(righe, "Rossi, M. (2001). Titolo", false, arriva([])), righe[0])
  assert.equal(await raggiungibile(righe, "Rossi, M. (2001). Titolo", false, arriva(["casella", "bibliografia"])), null)
})
