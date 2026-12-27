import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"

import { ITALIANO } from "./italiano.ts"

const inglese = Object.entries(JSON.parse(readFileSync(new URL("../node_modules/superdoc/dist/locales/en.json", import.meta.url), "utf8")) as Record<string, string>)

/** Finestre che qui non si aprono: comandi tolti dalla barra o dal menu, PDF, controllo ortografico, lavoro in più persone. */
const NON_SI_VEDONO = /^(watermark|pageNumber|bookmark|crossReference|cellBackground|tableProperties|proofing)\.|^toolbar\.ai|^common\.(pdf|recovery|downloadRecovery)|^loading\.failure(Collaboration|Writer|UnsupportedCdn)/

test("ogni testo di SuperDoc che si può vedere è in italiano", () => {
  assert.ok(inglese.length > 700)
  assert.deepEqual(inglese.map(([chiave]) => chiave).filter((chiave) => !NON_SI_VEDONO.test(chiave) && !ITALIANO[chiave]), [])
  const note = new Set(inglese.map(([chiave]) => chiave))
  assert.deepEqual(Object.keys(ITALIANO).filter((chiave) => !note.has(chiave)), [], "SuperDoc non usa più questi testi")
})

test("i segnaposto sono gli stessi del testo inglese", () => {
  const segnaposto = (testo: string) => [...new Set([...testo.matchAll(/\{(\w+)(?=[,}])/g)].map((match) => match[1]))].sort()
  for (const [chiave, testo] of inglese) if (ITALIANO[chiave]) assert.deepEqual(segnaposto(ITALIANO[chiave]), segnaposto(testo), chiave)
})
