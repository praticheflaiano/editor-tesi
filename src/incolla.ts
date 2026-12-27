/**
 * Il testo copiato da un altro programma prende l’aspetto della tesi. Con SuperDoc 2.43.1 succedeva il contrario: il
 * capoverso dello studente in cui si incollava prendeva margini, interlinea e allineamento del testo incollato e, con più
 * capoversi, li perdeva tutti. Qui restano le parole, il corsivo, il grassetto e il sottolineato; ogni capoverso si
 * incolla da sé, con un Invio in mezzo, che conserva l’aspetto del capoverso.
 */

/** Quello che serve di un elemento della pagina: così si prova anche senza browser. */
export type Nodo = {
  nodeType: number
  nodeName: string
  textContent: string | null
  childNodes: ArrayLike<Nodo>
  style?: { fontWeight?: string; fontStyle?: string; textDecoration?: string; display?: string }
}
export type Riga = { html: string; testo: string }

const VIA = /^(HEAD|STYLE|SCRIPT|TITLE|META|LINK|TEMPLATE|O:P)$/
const BLOCCO = /^(P|DIV|H[1-6]|LI|UL|OL|DL|DT|DD|BLOCKQUOTE|PRE|TABLE|TR|SECTION|ARTICLE|HEADER|FOOTER|HR|BODY)$/

/** I capoversi del testo copiato, ognuno con il solo aspetto delle lettere. */
export function capoversi(root: Nodo): Riga[] {
  const lines: Riga[] = []
  let line: Riga = { html: "", testo: "" }
  const end = () => {
    if (line.testo.trim()) lines.push({ html: line.html.trim(), testo: line.testo.trim() })
    line = { html: "", testo: "" }
  }
  const visit = (node: Nodo, marks: string) => {
    if (node.nodeType === 3) {
      // Nell’HTML un a capo nel mezzo di una frase è uno spazio.
      let text = (node.textContent ?? "").replace(/[ \t\r\n]+/g, " ")
      if (!line.testo || line.testo.endsWith(" ")) text = text.replace(/^ /, "")
      if (!text) return
      line.testo += text
      const safe = text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
      line.html += [...marks].reduce((html, mark) => `<${mark}>${html}</${mark}>`, safe)
      return
    }
    if (node.nodeType !== 1 && node.nodeType !== 9 && node.nodeType !== 11) return
    const name = node.nodeName.toUpperCase()
    const style = node.style ?? {}
    if (VIA.test(name) || style.display === "none") return
    if (name === "BR") return end()
    const { fontWeight = "", fontStyle = "", textDecoration = "" } = style
    const bold = fontWeight ? /^(bold|bolder|[6-9]00)$/.test(fontWeight) : /^(B|STRONG)$/.test(name) || marks.includes("b")
    const italic = fontStyle ? /^(italic|oblique)/.test(fontStyle) : /^(I|EM|CITE)$/.test(name) || marks.includes("i")
    const under = textDecoration ? textDecoration.includes("underline") : name === "U" || marks.includes("u")
    const inner = `${bold ? "b" : ""}${italic ? "i" : ""}${under ? "u" : ""}`
    const block = BLOCCO.test(name)
    if (block) end()
    for (const child of Array.from(node.childNodes)) visit(child, inner)
    if (block) end()
    else if (/^T[DH]$/.test(name) && line.testo && !line.testo.endsWith(" ")) {
      line.testo += " "
      line.html += " "
    }
  }
  visit(root, "")
  end()
  return lines
}

/** Senza HTML ogni riga è un capoverso; le righe vuote in fondo non contano. */
export function righe(testo: string): Riga[] {
  return testo.replace(/[\r\n]\s*$/, "").split(/\r\n|\r|\n/).map((line) => ({ html: "", testo: line }))
}

/** Le righe da incollare. Una sola, senza corsivi, si incolla com’è: tiene anche gli spazi in testa e in coda. */
export function daIncollare(testo: string, pagina: Nodo | null) {
  const lines = pagina ? capoversi(pagina) : []
  return lines.length > 1 || lines[0]?.html.includes("</") ? lines : righe(lines.length > 0 ? testo.replace(/\s*[\r\n]+\s*/g, " ") || lines[0].testo : testo)
}

/** Un pezzo copiato dalla tesi stessa: SuperDoc lo rimette com’era. */
export function dallaTesi(types: readonly string[], html: string) {
  return types.some((type) => type.startsWith("application/x-superdoc")) || html.includes("data-superdoc")
}
