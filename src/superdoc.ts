import { strFromU8, unzipSync } from "fflate"

/**
 * Quello che l’editor cambia in SuperDoc oltre ai testi (`italiano.ts`): il menu del tasto destro, i comandi della barra
 * e un difetto del riquadro dei commenti, corretto da `vite.config.ts` mentre si costruisce.
 */
export const SUPERDOC_FILE = /[\\/]superdoc[\\/]dist[\\/]chunks[\\/]CommentDialog-[^\\/]+\.es\.js$/

const DA = "\t\t\tif (isPendingNewComment.value) {\n\t\t\t\tcancelComment(proxy.$superdoc);\n\t\t\t\treturn;\n\t\t\t}\n\t\t\tif (!isDialogActive.value) return;"
const A =
  "\t\t\tif (isPendingNewComment.value) {\n\t\t\t\tif (hasTextContent.value) handleAddComment();\n\t\t\t\telse cancelComment(proxy.$superdoc);\n\t\t\t\treturn;\n\t\t\t}\n\t\t\tif (!isDialogActive.value) return;\n" +
  "\t\t\tif (hasTextContent.value && isReplying.value) {\n\t\t\t\thandleAddComment();\n\t\t\t\treturn;\n\t\t\t}\n" +
  "\t\t\tif (hasTextContent.value && isEditingAnyComment.value) {\n\t\t\t\thandleCommentUpdate(comments.value.find((comment) => comment.commentId === editingCommentId.value));\n\t\t\t\treturn;\n\t\t\t}"

/** Un clic fuori dal riquadro cancellava il commento, la risposta o la correzione che si stava scrivendo: ora li conferma. */
export function confermaConUnClic(code: string) {
  if (code.split(DA).length !== 2 || !["handleAddComment", "handleCommentUpdate"].every((name) => code.includes(`const ${name} = async (`))) {
    throw new Error("SuperDoc è cambiato: un clic fuori dal riquadro può di nuovo cancellare un commento. Controlla src/superdoc.ts.")
  }
  return code.replace(DA, () => A)
}

/**
 * Le voci sulle tabelle aprono finestre del motore: gli stessi comandi sono nella barra («Modifica la tabella»).
 * Segnalibri e rimandi a chi corregge non servono. «Inserisci testo» scriverebbe con un servizio di SuperDoc.
 * «Segna le modifiche» sta già nella barra dell’editor. Di «Incolla» ne basta una: prende già l’aspetto della tesi (`incolla.ts`).
 */
const VOCI_TOLTE = ["paste-match-destination", "paste-text-only", "edit-table", "table-properties", "cell-background", "insert-bookmark", "insert-cross-reference", "insert-text-ai", "track-changes"]

/** Per queste voci SuperDoc apre finestre sue, piccole. La voce preme invece il comando già in pagina. */
const VOCI_NOSTRE: Record<string, string> = {
  comment: ".tools-item",
  "insert-link": '#toolbar [aria-label="Link"]',
}

type Sezione = { readonly id: string; readonly items: readonly { readonly id: string; readonly label: string; readonly disabled: boolean }[] }
type Pressable = Pick<HTMLElement, "dispatchEvent">

/** Toglie le voci che non servono, o il cui comando ora non è in pagina. */
export function menuCorto<S extends Sezione>(sections: readonly S[], find: (selector: string) => Pressable | null, paste: () => void) {
  return sections
    .map((section) => ({
      ...section,
      items: section.items
        .filter((item) => !VOCI_TOLTE.includes(item.id) && (!VOCI_NOSTRE[item.id] || find(VOCI_NOSTRE[item.id])))
        .map((item) => {
          const selector = VOCI_NOSTRE[item.id]
          // Come Ctrl+C e Ctrl+X: così negli appunti ci sono anche le note.
          if (item.id === "copy" || item.id === "cut") return { id: `portale-${item.id}`, label: item.label, disabled: item.disabled, onSelect: () => document.execCommand(item.id) }
          if (item.id === "paste") return { id: "portale-paste", label: item.label, disabled: item.disabled, onSelect: paste }
          // Una voce nuova, non una copia: in una copia SuperDoc riconosce la sua e apre la sua finestra.
          return selector ? { id: `portale-${item.id}`, label: item.label, disabled: item.disabled, onSelect: () => press(find(selector)) } : item
        }),
    }))
    .filter((section) => section.items.length > 0)
}

/** Il fumetto risponde alla pressione, i pulsanti della barra al clic. */
function press(target: Pressable | null) {
  for (const type of ["mousedown", "mouseup", "click"]) target?.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true }))
}

/**
 * Comandi che a chi corregge una tesi non servono: tolti, la barra sta su una riga e il testo ha più spazio.
 * `document-mode`: la scelta fra revisioni e modifica diretta sta nella barra dell’editor, con parole sue.
 */
export const COMANDI_TOLTI = ["ai", "image", "table-of-contents", "watermark", "page-number", "measurement-unit", "ruler", "formatting-marks", "comments-layout", "document-mode"] as const

/**
 * Se quello che arriva a `onException` prima dell’apertura dice che il file non si apre. I guai della barra e dei link non contano;
 * le diagnosi nemmeno: ripetono un guasto già detto, o parlano di un documento che si apre lo stesso.
 */
export function nonAperto(exception: object) {
  return !["diagnosticCode", "itemName", "source"].some((field) => field in exception)
}

/**
 * Se il testo della tesi, nel file, si ferma a metà: SuperDoc ne mostrerebbe la prima parte come se fosse tutta, e salvandola il resto
 * andrebbe perso. Word un file così lo rifiuta. Si guarda solo la fine: di un file che non si legge si occupa SuperDoc.
 */
export function tagliato(file: Uint8Array) {
  try {
    const texts = Object.values(unzipSync(file, { filter: ({ name }) => /^word\/document\d*\.xml$/.test(name) }))
    // Senza gli zeri si legge anche il testo scritto a due byte per lettera.
    return texts.some((bytes) => !/<\/(?:[\w.-]+:)?document\s*>/.test(strFromU8(bytes.slice(-4096).filter(Boolean), true)))
  } catch {
    return false
  }
}
