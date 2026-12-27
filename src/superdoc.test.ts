import assert from "node:assert/strict"
import { readdirSync, readFileSync } from "node:fs"
import test from "node:test"

import { strToU8, zipSync } from "fflate"

import { confermaConUnClic, menuCorto, nonAperto, SUPERDOC_FILE, tagliato } from "./superdoc.ts"

const chunks = new URL("../node_modules/superdoc/dist/chunks/", import.meta.url)
const file = readdirSync(chunks).find((name) => SUPERDOC_FILE.test(`/superdoc/dist/chunks/${name}`)) ?? ""

test("un clic fuori dal riquadro conferma il commento invece di cancellarlo", () => {
  const source = readFileSync(new URL(file, chunks), "utf8")
  assert.match(confermaConUnClic(source), /if \(hasTextContent\.value\) handleAddComment\(\);\n\s+else cancelComment/)
  assert.throws(() => confermaConUnClic(source.replace("cancelComment(proxy.$superdoc);", "altro();").replace("cancelComment(proxy.$superdoc);", "altro();")), /SuperDoc è cambiato/)
})

test("dal menu del tasto destro spariscono le voci che non servono; una voce nuova resta", () => {
  const voce = (id: string) => ({ id, label: id, disabled: true })
  const menu = menuCorto([{ id: "a", items: [voce("undo"), voce("novita"), voce("insert-bookmark")] }, { id: "b", items: [voce("insert-text-ai")] }], () => null, () => {})
  assert.deepEqual(menu, [{ id: "a", items: [voce("undo"), voce("novita")] }])
})

test("«Commenta» e «Inserisci un link» premono il comando in pagina, non aprono le finestre di SuperDoc", () => {
  const presses: string[] = []
  const find = (selector: string) => ({ dispatchEvent: (event: Event) => presses.push(`${selector} ${event.type}`) > 0 })
  globalThis.MouseEvent ??= Event as unknown as typeof MouseEvent
  const sections = [{ id: "a", items: ["comment", "insert-link"].map((id) => ({ id, label: id, disabled: false })) }]
  const items = menuCorto(sections, find, () => {})[0].items as Array<{ id: string; onSelect?: () => void }>
  assert.ok(items.every((item) => item.id.startsWith("portale-")))
  items[0].onSelect?.()
  assert.ok(presses.includes(".tools-item mousedown"))
  assert.deepEqual(menuCorto(sections, () => null, () => {}), [], "senza il comando in pagina la voce sparisce")
})

test("di «Incolla» ne resta una, e passa da noi", () => {
  let incollato = 0
  const items = menuCorto([{ id: "a", items: ["paste", "paste-match-destination", "paste-text-only"].map((id) => ({ id, label: id, disabled: false })) }], () => null, () => (incollato += 1))[0].items as Array<{ onSelect?: () => void }>
  assert.equal(items.length, 1)
  items[0].onSelect?.()
  assert.equal(incollato, 1)
})

test("un file che non si apre si dice al portale; un avviso, la barra o un link no", () => {
  const error = new Error("prova")
  // Come arrivano da SuperDoc 2.43.1 con uno zip spezzato: prima il guasto, poi la sua diagnosi.
  assert.ok(nonAperto({ error, code: "source-load-failed", documentId: "1", editor: undefined }))
  assert.ok(nonAperto({ error, stage: "document-init", document: null }))
  assert.ok(!nonAperto({ error, diagnosticCode: "PARSE_ERROR", diagnosticStage: "parse", severity: "error", internalCode: "x", message: "x" }))
  assert.ok(!nonAperto({ error, originalError: error, itemName: "zoom" }))
  assert.ok(!nonAperto({ error, source: "hyperlinks.onActivate" }))
})

test("un file con il testo tagliato a metà non si apre: se ne vedrebbe solo la prima parte", () => {
  const xml = '<?xml version="1.0"?><w:document xmlns:w="w"><w:body><w:p><w:r><w:t>Inizio e fine</w:t></w:r></w:p></w:body></w:document>\n'
  const file = (text: Uint8Array, name = "word/document.xml") => zipSync({ "[Content_Types].xml": strToU8("<Types/>"), [name]: text })
  assert.equal(tagliato(file(strToU8(xml))), false)
  assert.equal(tagliato(file(strToU8(xml.slice(0, 70)))), true)
  assert.equal(tagliato(file(strToU8(xml.slice(0, 70)), "word/document2.xml")), true)
  // Testo a due byte per lettera: Word lo accetta.
  assert.equal(tagliato(file(new Uint8Array(Buffer.from(`\ufeff${xml}`, "utf16le")))), false)
  // Non è uno zip, o il testo non c’è: lo dice SuperDoc.
  assert.equal(tagliato(new Uint8Array([1, 2, 3])), false)
  assert.equal(tagliato(zipSync({ "a.xml": strToU8("<a/>") })), false)
})
