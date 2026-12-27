import assert from "node:assert/strict"
import test from "node:test"

import { capoversi, daIncollare, dallaTesi, righe, type Nodo } from "./incolla.ts"

const t = (textContent: string): Nodo => ({ nodeType: 3, nodeName: "#text", textContent, childNodes: [] })
const e = (nodeName: string, childNodes: Nodo[], style: Nodo["style"] = {}): Nodo => ({ nodeType: 1, nodeName, textContent: null, childNodes, style })

test("di un testo copiato restano parole, corsivo e grassetto, un capoverso alla volta", () => {
  const pagina = e("BODY", [
    e("STYLE", [t("p { margin: 3cm }")]),
    t("\n"),
    e("P", [t("Prima\n  riga "), e("I", [t("in corsivo")]), e("O:P", [])]),
    e("DIV", [e("P", [e("SPAN", [t("A < B")], { fontWeight: "700" })]), e("P", [t(" ")])]),
  ])
  assert.deepEqual(capoversi(pagina), [
    { html: "Prima riga <i>in corsivo</i>", testo: "Prima riga in corsivo" },
    { html: "<b>A &lt; B</b>", testo: "A < B" },
  ])
})

test("un <b> che non è grassetto, come lo scrive Google Documenti, non mette il grassetto", () => {
  assert.equal(capoversi(e("B", [e("P", [t("normale")])], { fontWeight: "normal" }))[0].html, "normale")
})

test("un a capo e le celle di una tabella non attaccano le parole", () => {
  assert.deepEqual(capoversi(e("P", [t("uno"), e("BR", []), t("due")])).map(({ testo }) => testo), ["uno", "due"])
  assert.deepEqual(capoversi(e("TABLE", [e("TR", [e("TD", [t("a")]), e("TD", [t("b")])])])).map(({ testo }) => testo), ["a b"])
})

test("senza HTML ogni riga è un capoverso; quello che viene dalla tesi resta a SuperDoc", () => {
  assert.deepEqual(righe("uno\r\ndue\n").map(({ testo }) => testo), ["uno", "due"])
  assert.equal(dallaTesi(["text/plain", "application/x-superdoc-v2-fragment"], ""), true)
  assert.equal(dallaTesi(["text/plain", "text/html"], "<p>uno</p>"), false)
})

test("una frase senza corsivi si incolla com’è, con i suoi spazi", () => {
  assert.deepEqual(daIncollare("due parole ", e("SPAN", [t("due parole ")])), [{ html: "", testo: "due parole " }])
  assert.equal(daIncollare("due", e("I", [t("due")]))[0].html, "<i>due</i>")
  assert.equal(daIncollare("uno\ndue", null).length, 2)
})
