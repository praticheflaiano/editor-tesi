import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"

import { correggi, menuItaliano } from "./superdoc-italiano.ts"

const source = readFileSync(new URL("../node_modules/superdoc/dist/superdoc.es.js", import.meta.url), "utf8")

test("le correzioni a SuperDoc si applicano tutte alla versione installata", () => {
  const text = correggi(source)
  for (const inglese of ['" Reply or add others with @ "', '"Add a comment"', '"Reopen comment"', "ariaLabel} options`", "Linked style - "]) assert.ok(!text.includes(inglese), inglese)
  assert.match(text, /if \(hasTextContent\.value\) handleAddComment\(\);\n\s+else cancelComment/)
  assert.match(text, /makeColorOption\("#FFFFFF", "bianco"\)/)
  assert.match(text, /setAttr\("strokeStyle", "red"\)/, "i colori fuori dal menu non si toccano")
})

test("gli stili di base si mostrano in italiano, quelli del documento col loro nome", () => {
  const code = correggi(source).match(/const styleLabel = (.+);\n/)?.[1]
  const label = new Function(`return ${code}`)() as (style: unknown) => string
  assert.equal(label({ id: "Heading1", name: "heading 1" }), "Titolo 1")
  assert.equal(label({ name: "Normal" }), "Normale")
  assert.equal(label({ id: "TestoTesi" }), "TestoTesi")
  assert.equal(label(null), "")
})

test("le revisioni di note e immagini si leggono in italiano", () => {
  const code = correggi(source).match(/if \(props\.comment\.trackedChangeLabel\) return (.+);\n/)?.[1]
  const label = new Function("props", `return ${code}`) as (props: unknown) => string
  assert.equal(label({ comment: { trackedChangeLabel: "Added footnote" } }), "Aggiunta: nota")
  assert.equal(label({ comment: { trackedChangeLabel: "Deleted table" } }), "Tolta: tabella")
  assert.equal(label({ comment: { trackedChangeLabel: "Added field" } }), "Aggiunta: link")
  assert.equal(label({ comment: { trackedChangeLabel: "Added to list" } }), "Messo in un elenco")
  assert.equal(label({ comment: { trackedChangeLabel: "Format: Font Bold" } }), "Formato: grassetto")
  assert.equal(label({ comment: { trackedChangeLabel: 'Formatted: Indent: Left: 0.5"' } }), "Formato: rientro")
  assert.equal(label({ comment: { trackedChangeLabel: "Formatted: qualcosa di nuovo" } }), "Formato: aspetto del testo")
  assert.equal(label({ comment: { trackedChangeLabel: "Altro" } }), "Altro")
})

test("se SuperDoc cambia un testo la build si ferma", () => {
  assert.throws(() => correggi(source.replace("Reopen comment", "Reopen")), /SuperDoc è cambiato/)
  assert.throws(() => correggi(source.replace('"coral red"', '"salmon"')), /SuperDoc è cambiato.*salmon/)
})

test("il menu del tasto destro è in italiano; una voce nuova resta com’è, quella che scrive da sola sparisce", () => {
  const voce = (id: string, label: string) => ({ id, label, disabled: true })
  const menu = menuItaliano([
    { id: "a", items: [voce("cut", "Cut"), voce("novita", "Something new")] },
    { id: "b", items: [voce("insert-text-ai", "Insert text")] },
  ], () => null)
  assert.deepEqual(menu, [{ id: "a", items: [voce("cut", "Taglia"), voce("novita", "Something new")] }])
})

test("«Commenta» e «Inserisci un link» premono il comando italiano, non aprono le finestre di SuperDoc", () => {
  const presses: string[] = []
  const find = (selector: string) => ({ dispatchEvent: (event: Event) => presses.push(`${selector} ${event.type}`) > 0 })
  globalThis.MouseEvent ??= Event as unknown as typeof MouseEvent
  const sections = [{ id: "a", items: ["comment", "insert-link"].map((id) => ({ id, label: id, disabled: false })) }]
  const items = menuItaliano(sections, find)[0].items as Array<{ id: string; label: string; onSelect?: () => void }>
  assert.deepEqual(items.map((item) => item.label), ["Commenta", "Inserisci un link"])
  // Con il nome originale partirebbe la finestra in inglese.
  assert.ok(items.every((item) => item.id.startsWith("portale-")))
  items[0].onSelect?.()
  assert.ok(presses.includes(".tools-item mousedown"))
  assert.deepEqual(menuItaliano(sections, () => null), [], "senza il comando in pagina la voce sparisce")
})

test("SuperDoc segnala ogni modifica e non toglie il cursore dopo un clic nel testo", () => {
  const text = correggi(source)
  assert.match(text, /event\.type === "document:mutated"\) emitV2EditorUpdate\(\)/)
  assert.match(text, /hadPending && !document\.querySelector\("\[data-clic-nel-testo\]"\)/)
})
