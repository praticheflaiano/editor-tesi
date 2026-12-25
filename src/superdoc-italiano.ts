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
}

const COMPORTAMENTO: Array<[string, string]> = [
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
  let text = code
  for (const [da, a] of pezzi) {
    if (!text.includes(da)) throw new Error(`SuperDoc è cambiato: non trovo più ${JSON.stringify(da)}. Controlla src/superdoc-italiano.ts.`)
    text = text.replaceAll(da, () => a)
  }
  return text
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
