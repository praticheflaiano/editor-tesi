import assert from "node:assert/strict"
import test from "node:test"

import { guasta, segnaFormati, vaACapo, type Formati, type Modifica } from "./acapo.ts"

const corpo = { kind: "story", storyType: "body" }
const formato = (blockId: string, start: number): Modifica => ({ changes: [{ kind: "format", story: corpo, blockId, range: { start, end: start + 5 } }] })
const dopo = (...modifiche: Modifica[]) => {
  const formati: Formati = new Map()
  segnaFormati(formati, modifiche)
  return (offset: number, blockId = "A") => guasta(formati, corpo, blockId, offset)
}

test("andare a capo guasta solo prima di una parola a cui si è appena cambiato il carattere, nello stesso capoverso", () => {
  const prova = dopo(formato("A", 40))
  assert.equal(prova(10), true)
  assert.equal(prova(40), false)
  assert.equal(prova(60), false)
  assert.equal(prova(10, "B"), false)
})

test("il punto segue il testo aggiunto e tolto prima della parola", () => {
  const testo = (start: number, inserted: string, deleted = ""): Modifica => ({ changes: [{ kind: "text", story: corpo, blockId: "A", range: { start, end: start + deleted.length }, inserted, deleted }] })
  assert.equal(dopo(formato("A", 40), testo(0, "dieci righe"))(45), true)
  assert.equal(dopo(formato("A", 40), testo(0, "", "dieci righe"))(35), false)
  assert.equal(dopo(formato("A", 40), testo(50, "dopo"))(41), false)
})

test("nel capoverso appena nato un carattere cambiato prima non conta più", () => {
  const capo: Modifica = { changes: [{ kind: "split", story: corpo, blockId: "A", tailBlockId: "B", offset: 30 }] }
  assert.equal(dopo(formato("A", 40), capo)(10), false)
  assert.equal(dopo(formato("A", 20), capo)(10), true)
})

test("si controllano Invio e il testo incollato su più righe, non «Maiusc + Invio» o una parola", () => {
  assert.equal(vaACapo({ type: "keydown", key: "Enter" }), true)
  assert.equal(vaACapo({ type: "beforeinput", inputType: "insertParagraph" }), true)
  assert.equal(vaACapo({ type: "paste" }, "una riga\ndue righe"), true)
  assert.equal(vaACapo({ type: "keydown", key: "Enter", shiftKey: true }), false)
  assert.equal(vaACapo({ type: "keydown", key: "a" }), false)
  assert.equal(vaACapo({ type: "paste" }, "una parola\n"), false)
})
