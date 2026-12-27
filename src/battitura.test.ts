import assert from "node:assert/strict"
import test from "node:test"

import { ATTESA, controllaBattitura, eBattitura, eCorrezionePersa } from "./battitura.ts"

const tasto = (key: string, altro = {}) => ({ type: "keydown", key, ctrlKey: false, metaKey: false, altKey: false, ...altro })

test("contano solo i tasti che scrivono", () => {
  for (const key of ["a", "È", " ", "."]) assert.ok(eBattitura(tasto(key)), key)
  assert.ok(eBattitura(tasto("@", { ctrlKey: true, altKey: true })), "AltGr scrive")
  for (const key of ["Shift", "ArrowLeft", "Escape", "Backspace", "F5"]) assert.ok(!eBattitura(tasto(key)), key)
  assert.ok(!eBattitura(tasto("c", { ctrlKey: true })) && !eBattitura(tasto("v", { metaKey: true })))
  assert.ok(eBattitura({ type: "beforeinput", inputType: "insertText" }) && !eBattitura({ type: "beforeinput", inputType: "deleteContentBackward" }))
  assert.ok(eBattitura({ type: "paste" }))
})

test("avvisa quando quello che si è scritto non cambia il documento, e una volta sola", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] })
  const visto: boolean[] = []
  const battitura = controllaBattitura((mostra) => visto.push(mostra))
  battitura.scritto()
  t.mock.timers.tick(ATTESA - 1)
  battitura.scritto()
  assert.deepEqual(visto, [])
  t.mock.timers.tick(1)
  assert.deepEqual(visto, [true])
  t.mock.timers.tick(ATTESA)
  battitura.entrato()
  assert.deepEqual(visto, [true, false], "se poi entra, l’avviso sparisce")
})

test("nessun avviso se il documento cambia, o se se ne apre un altro", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] })
  const visto: boolean[] = []
  const battitura = controllaBattitura((mostra) => visto.push(mostra))
  battitura.scritto()
  t.mock.timers.tick(ATTESA - 1)
  battitura.entrato()
  t.mock.timers.tick(ATTESA * 2)
  assert.deepEqual(visto, [])
})

test("un rifiuto di SuperDoc avvisa subito, ma solo se si stava scrivendo", () => {
  const rifiuto = (cause: object, code = "edit-rejected") => ({ code, error: new Error("no", { cause }) })
  assert.ok(eCorrezionePersa(rifiuto({ inputKind: "keydown", editableCommandKind: "insert-text" })))
  assert.ok(eCorrezionePersa(rifiuto({ inputKind: "paste" })))
  assert.ok(!eCorrezionePersa(rifiuto({ inputKind: "keydown", editableCommandKind: "delete-backward" })), "Cancella all’inizio del testo non perde niente")
  assert.ok(!eCorrezionePersa(rifiuto({ inputKind: "cut" })))
  assert.ok(!eCorrezionePersa(rifiuto({ editableCommandKind: "insert-text" }, "altro")))
  assert.ok(!eCorrezionePersa({}) && !eCorrezionePersa(null))
  const visto: boolean[] = []
  const battitura = controllaBattitura((mostra) => visto.push(mostra))
  battitura.persa()
  assert.deepEqual(visto, [true])
})
