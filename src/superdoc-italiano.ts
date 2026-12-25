/**
 * Correzioni al file di SuperDoc, applicate da `vite.config.ts`. SuperDoc 2.23.0 traduce solo la barra (`toolbarTexts`):
 * il resto è scritto in inglese nel codice. Ogni riga cerca un pezzo esatto; se un aggiornamento lo cambia la build si
 * ferma e dice quale, così l’inglese (o la perdita di un commento) non torna in silenzio.
 */
export const SUPERDOC_FILE = /[\\/]superdoc[\\/]dist[\\/]superdoc\.es\.js$/

/** Testo di un elemento: `}, "Cancel"` oppure `}, " Reply "`. */
const TESTI: Array<[string, string]> = [
  ['}, "Cancel"', '}, "Annulla"'],
  ['}, " Comment "', '}, "Aggiungi il commento"'],
  ['}, " Reply "', '}, "Aggiungi la risposta"'],
  ['}, " Update "', '}, "Salva il commento"'],
  ['}, " Reply or add others with @ "', '}, "Rispondi"'],
  ['placeholder: "Add a comment"', 'placeholder: "Scrivi il commento"'],
  ['}, " Show more "', '}, "Mostra tutto"'],
  ['}, " Show less "', '}, "Mostra meno"'],
  ['}, " Retry "', '}, "Riprova"'],
  ['label: "Edit",\n\t\t\t\tkey: "edit"', 'label: "Modifica",\n\t\t\t\tkey: "edit"'],
  ['label: "Delete",\n\t\t\t\tkey: "delete"', 'label: "Elimina",\n\t\t\t\tkey: "delete"'],
  ['title: "Reopen comment"', 'title: "Riapri il commento"'],
  ['return "Resolved";', 'return "Risolto";'],
  ['=== "reject" ? "Rejected" : "Accepted"', '=== "reject" ? "Rifiutata" : "Accettata"'],
  ['{ class: "comment-title" }, "Resolved"', '{ class: "comment-title" }, "Risolti"'],
  ['return "Tracked change discussion"', 'return "Modifica segnata"'],
  ['`Comment by ${props.comment.creatorName}` : "Comment thread"', '`Commento di ${props.comment.creatorName}` : "Commento"'],
  ['+ " more " + toDisplayString(collapsedReplyCount.value === 1 ? "reply" : "replies")', '+ toDisplayString(collapsedReplyCount.value === 1 ? " altra risposta" : " altre risposte")'],
  ['"Added hyperlink "', '"Aggiunto il link "'],
  ['"Changed hyperlink to "', '"Link cambiato in "'],
  ['{ class: "change-type" }, "Added new line"', '{ class: "change-type" }, "Aggiunta una riga"'],
  ['{ class: "change-type" }, "Added table"', '{ class: "change-type" }, "Aggiunta una tabella"'],
  ['{ class: "change-type" }, "Deleted table"', '{ class: "change-type" }, "Tolta una tabella"'],
  ['{ class: "change-type" }, "Format: "', '{ class: "change-type" }, "Formato: "'],
  ['{ class: "change-type" }, "Replaced "', '{ class: "change-type" }, "Sostituito "'],
  ['{ class: "change-type" }, " with "', '{ class: "change-type" }, " con "'],
  ['{ class: "change-type" }, "Deleted line break"', '{ class: "change-type" }, "Tolto un a capo"'],
  ['{ class: "change-type" }, "Added line break"', '{ class: "change-type" }, "Aggiunto un a capo"'],
  ['{ class: "change-type" }, "Deleted "', '{ class: "change-type" }, "Tolto "'],
  ['{ class: "change-type" }, "Added "', '{ class: "change-type" }, "Aggiunto "'],
  // Collegamenti
  ['_hoisted_1$20, "Page anchor"', '_hoisted_1$20, "Punto della pagina"'],
  ['_hoisted_2$16, "Link details"', '_hoisted_2$16, "Link"'],
  ['_hoisted_3$13, "Edit link"', '_hoisted_3$13, "Modifica il link"'],
  ['_hoisted_4$8, "Add link"', '_hoisted_4$8, "Aggiungi un link"'],
  ['placeholder: "Text"', 'placeholder: "Testo"'],
  ['placeholder: "Type or paste a link"', 'placeholder: "Scrivi o incolla il link"'],
  ['createTextVNode(" Remove "', 'createTextVNode("Togli"'],
  ['}, " Apply "', '}, "Applica"'],
  ['"Go to " + toDisplayString', '"Vai a " + toDisplayString'],
  ['createTextVNode(" None "', 'createTextVNode("Nessuno"'],
  ['"Custom colors"', '"Altri colori"'],
  ['"aria-label": "Clear color selection"', '"aria-label": "Nessun colore"'],
  // Barra: comandi spenti, frecce accanto ai comandi, scelte dei menu
  ['${unref(active) ? "selected" : "unset"}', '${unref(active) ? "attivo" : ""}'],
  ['"(disabled)"', '"(qui non si può usare)"'],
  ['`${unref(attributes).ariaLabel} options`', '`${unref(attributes).ariaLabel}: altre scelte`'],
  ['`${ariaLabel.value} options`', '`${ariaLabel.value}: altre scelte`'],
  ['`${item.attributes.value.ariaLabel} - ${option.label}`', '[item.attributes.value.ariaLabel, option.label].filter(Boolean).join(": ")'],
  ['`Linked style - ${style.id ?? styleLabel(style)}`', '`Stile: ${styleLabel(style)}`'],
  ['"aria-label": "Toolbar separator"', '"aria-label": "Separatore"'],
  ['"aria-label": "Toolbar"', '"aria-label": "Comandi del testo"'],
  // Ricerca: «3 di 12»
  ['`${activeMatchIndex.value + 1} of ${matchCount.value}`', '`${activeMatchIndex.value + 1} di ${matchCount.value}`'],
  // Commenti e modifiche accanto al testo
  ['?? "Review item"', '?? "Commento o modifica"'],
  ['|| "Review item"', '|| "Commento o modifica"'],
]

/** Etichette lette dai lettori di schermo: SuperDoc non le prende da `toolbarTexts`. */
const ETICHETTE: Record<string, string> = {
  "Align left": "Allinea a sinistra",
  "Align center": "Centra",
  "Align right": "Allinea a destra",
  Justify: "Giustifica",
  Bold: "Grassetto",
  "Font family": "Carattere",
  "Font size": "Dimensione",
  Italic: "Corsivo",
  Underline: "Sottolineato",
  Strikethrough: "Barrato",
  Highlight: "Evidenziatore",
  Color: "Colore del testo",
  Search: "Cerca nel testo",
  "Link dropdown": "Link",
  Table: "Inserisci una tabella",
  "Table actions": "Modifica la tabella",
  "Text align": "Allineamento",
  "Bullet list": "Elenco puntato",
  "Numbered list": "Elenco numerato",
  "Left indent": "Riduci il rientro",
  "Right indent": "Aumenta il rientro",
  "Overflow items": "Altri comandi",
  Zoom: "Ingrandimento",
  Undo: "Annulla",
  Redo: "Ripeti",
  "Accept tracked changes": "Accetta le modifiche selezionate",
  "Reject tracked changes": "Rifiuta le modifiche selezionate",
  "Clear formatting": "Togli la formattazione",
  "Copy formatting": "Copia il formato",
  "Linked styles": "Stile del paragrafo",
  "Line height": "Interlinea",
  "Opaque circle": "Cerchio pieno",
  "Outline circle": "Cerchio vuoto",
  "Opaque square": "Quadrato pieno",
  "Add row before": "Aggiungi una riga sopra",
  "Add row after": "Aggiungi una riga sotto",
  "Add column before": "Aggiungi una colonna a sinistra",
  "Add column after": "Aggiungi una colonna a destra",
  "Delete row": "Togli la riga",
  "Delete column": "Togli la colonna",
  "Delete table": "Togli la tabella",
  "Delete cell and table borders": "Togli i bordi",
  "Merge cells": "Unisci le celle",
  "Split cells": "Dividi la cella",
  "Fix tables": "Ripara le tabelle",
}

/** I colori del testo e dell’evidenziatore: i loro nomi li dicono solo i lettori di schermo. */
const COLORI: Record<string, string> = {
  black: "nero",
  "dark gray": "grigio scuro",
  "medium gray": "grigio medio",
  "light gray": "grigio chiaro",
  "very light gray": "grigio molto chiaro",
  "transparent gray": "grigio tenue",
  white: "bianco",
  "dark red": "rosso scuro",
  red: "rosso",
  "coral red": "rosso corallo",
  "light red": "rosso chiaro",
  "pale pink": "rosa pallido",
  "transparent pink": "rosa tenue",
  "bright pink": "rosa acceso",
  "dark purple": "viola scuro",
  purple: "viola",
  orchid: "orchidea",
  "light purple": "viola chiaro",
  lavender: "lavanda",
  "neon pink": "rosa fluorescente",
  maroon: "bordeaux",
  "red-orange": "rosso arancio",
  "burnt orange": "arancione bruciato",
  peach: "pesca",
  "pale peach": "pesca pallido",
  "transparent peach": "pesca tenue",
  orange: "arancione",
  olive: "oliva",
  "mustard yellow": "giallo senape",
  yellow: "giallo",
  "light yellow": "giallo chiaro",
  "very pale yellow": "giallo molto pallido",
  "transparent yellow": "giallo tenue",
  "neon yellow": "giallo fluorescente",
  "forest green": "verde bosco",
  green: "verde",
  "medium green": "verde medio",
  "light green": "verde chiaro",
  mint: "menta",
  "transparent mint": "menta tenue",
  "bright teal": "verde acqua acceso",
  "navy blue": "blu notte",
  blue: "blu",
  "sky blue": "celeste",
  "cornflower blue": "blu fiordaliso",
  "light blue": "azzurro",
  "very light blue": "azzurro molto chiaro",
  cyan: "ciano",
  "deep purple": "viola profondo",
  indigo: "indaco",
  violet: "violetto",
  "lavender pink": "rosa lavanda",
  "light lilac": "lilla chiaro",
  "transparent lilac": "lilla tenue",
  "neon purple": "viola fluorescente",
}

/** Gli stili di base di Word: nel file il nome è sempre in inglese, qui si mostra come lo mostra Word in italiano. */
const STILI: Record<string, string> = {
  normal: "Normale",
  title: "Titolo",
  subtitle: "Sottotitolo",
  "no spacing": "Nessuna spaziatura",
  "body text": "Corpo testo",
  "list paragraph": "Paragrafo elenco",
  quote: "Citazione",
  "intense quote": "Citazione intensa",
  strong: "Enfasi (grassetto)",
  emphasis: "Enfasi (corsivo)",
  "subtle emphasis": "Enfasi delicata",
  "intense emphasis": "Enfasi intensa",
  "subtle reference": "Riferimento delicato",
  "intense reference": "Riferimento intenso",
  "book title": "Titolo del libro",
  caption: "Didascalia",
  bibliography: "Bibliografia",
  header: "Intestazione",
  footer: "Piè di pagina",
  "footnote text": "Testo nota a piè di pagina",
  "endnote text": "Testo nota di chiusura",
  "toc heading": "Titolo sommario",
  "table of figures": "Indice delle figure",
  ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8, 9].flatMap((n) => [[`heading ${n}`, `Titolo ${n}`], [`toc ${n}`, `Sommario ${n}`]])),
}

/** Il nome di uno stile da mostrare. Va dentro il file di SuperDoc: `name` è il pezzo di codice che dà il nome originale. */
const stile = (name: string) => `((name) => (${JSON.stringify(STILI)})[String(name).toLowerCase()] ?? name)(${name})`

/** «Added footnote», «Deleted image»: li scrive il motore. Quello che non si conosce resta com’è. */
const REVISIONI: Record<string, string> = {
  footnote: "nota",
  endnote: "nota di chiusura",
  image: "immagine",
  table: "tabella",
}
const revisione = (label: string) =>
  `String(${label}).replace(/^(Added|Deleted) (\\w+)$/, (testo, verbo, cosa) => { const nome = (${JSON.stringify(REVISIONI)})[cosa]; return nome ? (verbo === "Added" ? "Aggiunta: " : "Tolta: ") + nome : testo; })`

const COMPORTAMENTO: Array<[string, string]> = [
  ["toDisplayString(comment.trackedChangeLabel)", `toDisplayString(${revisione("comment.trackedChangeLabel")})`],
  ["return props.comment.trackedChangeLabel;", `return ${revisione("props.comment.trackedChangeLabel")};`],
  ['(style) => style?.name ?? style?.id ?? "";', `(style) => ${stile('style?.name ?? style?.id ?? ""')};`],
  ["const label = styleName || styleId;", `const label = ${stile("styleName || styleId")};`],
  // Un clic fuori dal riquadro cancellava il commento, la risposta o la correzione che si stava scrivendo: ora li conferma.
  [
    "\t\t\tif (isPendingNewComment.value) {\n\t\t\t\tcancelComment(proxy.$superdoc);\n\t\t\t\treturn;\n\t\t\t}\n\t\t\tif (!isDialogActive.value) return;",
    "\t\t\tif (isPendingNewComment.value) {\n\t\t\t\tif (hasTextContent.value) handleAddComment();\n\t\t\t\telse cancelComment(proxy.$superdoc);\n\t\t\t\treturn;\n\t\t\t}\n\t\t\tif (!isDialogActive.value) return;\n" +
      "\t\t\tif (hasTextContent.value && isReplying.value) {\n\t\t\t\thandleAddComment();\n\t\t\t\treturn;\n\t\t\t}\n" +
      "\t\t\tif (hasTextContent.value && isEditingAnyComment.value) {\n\t\t\t\thandleCommentUpdate(comments.value.find((comment) => comment.commentId === editingCommentId.value));\n\t\t\t\treturn;\n\t\t\t}",
  ],
  // Le due icone accanto a una modifica o a un commento non dicevano cosa fanno.
  ['"data-comment-action": "resolve",', '"data-comment-action": "resolve",\n\t\t\t\t\ttitle: props.comment.trackedChange ? "Accetta la modifica" : "Segna come risolto",'],
  ['"data-comment-action": "reject",', '"data-comment-action": "reject",\n\t\t\t\t\ttitle: "Rifiuta la modifica",'],
  // «IMPORTED» accanto al nome compariva anche sulle modifiche appena scritte: non aiuta nessuno.
  ['isImported.value ? (openBlock(), createElementBlock("span", _hoisted_5$9', 'false ? (openBlock(), createElementBlock("span", _hoisted_5$9'],
  // Date dei commenti in italiano, ora di Roma come nel portale.
  [
    "function formatDate(timestamp) {\n",
    'function formatDate(timestamp) {\n\treturn new Date(timestamp).toLocaleString("it-IT", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Rome" });\n',
  ],
]

export function correggi(code: string) {
  const pezzi = [
    ...COMPORTAMENTO,
    ...TESTI,
    ...Object.entries(ETICHETTE).map(([da, a]): [string, string] => [`ariaLabel: ${JSON.stringify(da)}`, `ariaLabel: ${JSON.stringify(a)}`]),
  ]
  const cambiato = (pezzo: string) => new Error(`SuperDoc è cambiato: non trovo più ${JSON.stringify(pezzo)}. Controlla src/superdoc-italiano.ts.`)
  let text = code
  for (const [da, a] of pezzi) {
    if (!text.includes(da)) throw cambiato(da)
    text = text.replaceAll(da, () => a)
  }
  return text.replace(/(makeColorOption\("#\w+", )"([^"]+)"/g, (_, inizio: string, colore: string) => {
    if (!COLORI[colore]) throw cambiato(colore)
    return `${inizio}${JSON.stringify(COLORI[colore])}`
  })
}

/** I testi della barra, che SuperDoc accetta come configurazione. */
export const TESTI_BARRA = {
  bold: "Grassetto",
  fontFamily: "Carattere",
  fontSize: "Dimensione",
  italic: "Corsivo",
  underline: "Sottolineato",
  highlight: "Evidenziatore",
  strikethrough: "Barrato",
  color: "Colore del testo",
  search: "Cerca nel testo",
  link: "Link",
  image: "Immagine",
  table: "Inserisci una tabella",
  tableActions: "Modifica la tabella",
  addRowBefore: "Aggiungi una riga sopra",
  addRowAfter: "Aggiungi una riga sotto",
  addColumnBefore: "Aggiungi una colonna a sinistra",
  addColumnAfter: "Aggiungi una colonna a destra",
  deleteRow: "Togli la riga",
  deleteColumn: "Togli la colonna",
  deleteTable: "Togli la tabella",
  removeBorders: "Togli i bordi",
  mergeCells: "Unisci le celle",
  splitCell: "Dividi la cella",
  fixTables: "Ripara le tabelle",
  textAlign: "Allineamento",
  bulletList: "Elenco puntato",
  numberedList: "Elenco numerato",
  indentLeft: "Riduci il rientro",
  indentRight: "Aumenta il rientro",
  zoom: "Ingrandimento",
  undo: "Annulla l’ultima modifica",
  redo: "Ripeti",
  trackChangesAccept: "Accetta le modifiche selezionate",
  trackChangesReject: "Rifiuta le modifiche selezionate",
  clearFormatting: "Togli la formattazione",
  copyFormat: "Copia il formato",
  lineHeight: "Interlinea",
  formatText: "Formato del testo",
  linkedStyles: "Stile del paragrafo",
}

/** I testi della ricerca, che SuperDoc accetta come configurazione. */
export const TESTI_RICERCA = {
  findPlaceholder: "Cerca nel testo",
  findAriaLabel: "Parole da cercare",
  noResults: "Non trovato",
  previousMatchTitle: "Precedente",
  previousMatchAriaLabel: "Vai al risultato precedente",
  nextMatchTitle: "Successivo",
  nextMatchAriaLabel: "Vai al risultato successivo",
  closeTitle: "Chiudi la ricerca",
  closeAriaLabel: "Chiudi la ricerca",
}

/** Le voci del menu del tasto destro. SuperDoc le passa a `menuProvider` prima di mostrarle. */
const VOCI: Record<string, string> = {
  comment: "Commenta",
  "accept-change": "Accetta la modifica",
  "reject-change": "Rifiuta la modifica",
  cut: "Taglia",
  copy: "Copia",
  paste: "Incolla",
  "paste-match-destination": "Incolla con il formato di qui",
  "paste-text-only": "Incolla solo il testo",
  undo: "Annulla",
  redo: "Ripeti",
  "insert-link": "Inserisci un link",
  "insert-table": "Inserisci una tabella",
  "insert-footnote": "Inserisci una nota",
}

/**
 * Le tabelle si aprono in finestre tutte in inglese, che il motore non lascia tradurre: gli stessi comandi, in italiano,
 * sono nella barra («Modifica la tabella»). «Insert text» scriverebbe con un servizio di SuperDoc.
 */
const VOCI_TOLTE = ["edit-table", "table-properties", "cell-background", "insert-text-ai"]

type Sezione = { readonly id: string; readonly items: readonly { readonly id: string; readonly label: string; readonly disabled: boolean }[] }

/** Traduce il menu e toglie le voci che non servono. Una voce nuova resta com’è. */
export function menuItaliano<S extends Sezione>(_context: unknown, sections: readonly S[]) {
  return sections
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => !VOCI_TOLTE.includes(item.id)).map((item) => ({ ...item, label: VOCI[item.id] ?? item.label })),
    }))
    .filter((section) => section.items.length > 0)
}

/** Comandi che a chi corregge una tesi non servono: tolti, la barra sta su una riga e il testo ha più spazio. */
export const COMANDI_TOLTI = [
  "ai",
  "image",
  "tableOfContents",
  "watermark",
  "pageNumber",
  "measurementUnit",
  "ruler",
  "formattingMarks",
  "directionLtr",
  "directionRtl",
  "pageBreak",
  // La scelta fra revisioni e modifica diretta sta nella barra dell’editor, con parole sue.
  "documentMode",
]
