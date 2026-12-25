import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"

import { correggi } from "./superdoc-italiano.ts"

const source = readFileSync(new URL("../node_modules/superdoc/dist/superdoc.es.js", import.meta.url), "utf8")

test("le correzioni a SuperDoc si applicano tutte alla versione installata", () => {
  const text = correggi(source)
  for (const inglese of ['" Reply or add others with @ "', '"Add a comment"', '"Reopen comment"']) assert.ok(!text.includes(inglese), inglese)
  assert.match(text, /if \(hasTextContent\.value\) handleAddComment\(\);\n\s+else cancelComment/)
})

test("se SuperDoc cambia un testo la build si ferma", () => {
  assert.throws(() => correggi(source.replace("Reopen comment", "Reopen")), /SuperDoc è cambiato/)
})
