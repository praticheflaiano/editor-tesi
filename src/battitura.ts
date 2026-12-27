/**
 * Una correzione che non entra nel testo non deve sparire in silenzio. Con SuperDoc 2.23.0 succedeva accanto alle immagini
 * con il testo intorno; ora quelle entrano, ma un clic può sempre non essere accettato e allora si scrive a vuoto.
 */

/** Quanto si aspetta che il documento cambi. Di solito basta mezzo secondo: di più, per non dare falsi avvisi su un computer lento. */
export const ATTESA = 8000

type Evento = { type: string; key?: string; ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean; inputType?: string }

/** Se l’evento, fatto sul testo della tesi, vuole aggiungere qualcosa. */
export function eBattitura({ type, key = "", ctrlKey, metaKey, altKey, inputType = "" }: Evento) {
  if (type === "keydown") return [...key].length === 1 && !metaKey && Boolean(ctrlKey) === Boolean(altKey)
  return type === "paste" || (type === "beforeinput" && inputType.startsWith("insert"))
}

const COMANDI = ["insert-text", "replace-text", "plain-text-paste", "clipboard-paste"]

/** Se SuperDoc ha rifiutato proprio del testo scritto o incollato: lo dice con `onException`. */
export function eCorrezionePersa(exception: unknown) {
  const { code, error } = (exception ?? {}) as { code?: string; error?: { cause?: { inputKind?: string; editableCommandKind?: string } } }
  if (code !== "edit-rejected") return false
  const { inputKind = "", editableCommandKind } = error?.cause ?? {}
  return editableCommandKind ? COMANDI.includes(editableCommandKind) : ["beforeinput", "compositionend", "paste", "drop"].includes(inputKind)
}

/** Mostra l’avviso se dopo aver scritto il documento non cambia, e lo toglie appena cambia. */
export function controllaBattitura(mostra: (persa: boolean) => void) {
  let attesa: ReturnType<typeof setTimeout> | undefined
  let mostrato = false
  const persa = () => {
    clearTimeout(attesa)
    attesa = undefined
    if (!mostrato) mostra((mostrato = true))
  }
  return {
    scritto() {
      if (!mostrato) attesa ??= setTimeout(persa, ATTESA)
    },
    entrato() {
      clearTimeout(attesa)
      attesa = undefined
      if (mostrato) mostra((mostrato = false))
    },
    persa,
  }
}
