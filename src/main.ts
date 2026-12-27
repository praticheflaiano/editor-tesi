import "superdoc/style.css"
import "./style.css"
import { SuperDoc } from "superdoc"

import { guasta, segnaFormati, vaACapo, type Formati, type Modifica } from "./acapo.ts"
import { controllaBattitura, eBattitura, eCorrezionePersa } from "./battitura.ts"
import { fedele } from "./esporta.ts"
import { daIncollare, dallaTesi, type Nodo, type Riga } from "./incolla.ts"
import { ITALIANO } from "./italiano.ts"
import { mostratore, readShow, tornaInPagina, type Richiesta } from "./mostra.ts"
import { extraOrigins, isSaveRequest, originAllowed, readOpen, readSaved, type OpenMessage } from "./protocol.ts"
import { COMANDI_TOLTI, menuCorto, nonAperto, tagliato } from "./superdoc.ts"
import { noteText, openReview, touchedId, type ReviewOwner } from "./telefono.ts"

const status = document.getElementById("stato") as HTMLParagraphElement
const saveButton = document.getElementById("salva") as HTMLButtonElement
const closeButton = document.getElementById("chiudi") as HTMLButtonElement
const tracking = document.getElementById("revisioni") as HTMLInputElement
const smaller = document.getElementById("rimpicciolisci") as HTMLButtonElement
const larger = document.getElementById("ingrandisci") as HTMLButtonElement
const lost = document.getElementById("non-entrata") as HTMLElement
const noteBox = document.getElementById("nota") as HTMLElement
const noteBody = document.getElementById("testo-nota") as HTMLParagraphElement
const allowed = extraOrigins(import.meta.env.VITE_PORTAL_ORIGINS)

let editor: SuperDoc | null = null
let portal: string | null = null
/** Il portale chiede lui prima di chiudere; uno più vecchio chiude e basta, e allora chiede l’editor. */
let portalAsks = false
let fileName = "tesi.docx"
/** Il file come è arrivato: chi salva lo ritrova uguale dove non ha toccato nulla. */
let original = new Uint8Array()
let author = ""
let ready = false
/** Sola lettura (`modo: "lettura"`): la tesi si guarda soltanto. Barre, salvataggio e chiusura sono del portale (`style.css`). */
let reading = false
let dirty = false
let saving = false
/** Cambia a ogni modifica: dice se si è scritto ancora mentre il file partiva. */
let changes = 0
let exported = 0
/** Le parole a cui si è cambiato il carattere (`acapo.ts`), e fin dove si è letto il registro delle modifiche. */
let formati: Formati = new Map()
let read: string | null = null
/** Mentre il documento si riapre, o un testo di più capoversi si sta incollando, quello che si scrive non entra: lo si dice. */
let busy: Promise<void> | null = null
let writtenMeanwhile = false
/** Chi aspetta la prossima modifica del documento. */
let onNextChange: (() => void) | null = null

/** Il punto chiesto dalle Fonti (`mostra.ts`): vale solo per il documento aperto adesso. */
let pointer: ReturnType<typeof mostratore> | null = null
let asked = 0
/** L’ultimo punto trovato e ancora evidenziato: se la tesi si reimpagina lo si ritrova. */
let shown: Richiesta | null = null

function say(text: string) {
  status.textContent = text
}

/** Manda un messaggio solo al portale che ha aperto il documento. */
function tellPortal(message: Record<string, unknown>, transfer: Transferable[] = []) {
  if (portal) window.parent.postMessage(message, portal, transfer)
}

const typing = controllaBattitura((show) => (lost.hidden = !show))

/** Le parti di SuperDoc che servono per andare a capo senza guasti. */
type Doc = {
  changes: { list(input: { after?: string; limit: number }): Promise<{ items: Modifica[]; cursor: string | null }> }
  selection: { current(): Promise<{ empty: boolean; target: { story?: unknown; segments: Array<{ blockId: string; range: { start: number } }> } | null }> }
  blocks: {
    list(): Promise<{ blocks: Array<{ nodeId: string; nodeType: string }> }>
    split(input: { target: { kind: "block"; nodeType: string; nodeId: string }; offset: number }, options: { changeMode: "tracked" | "direct" }): Promise<{ success: boolean }>
  }
}
const doc = () => (editor?.activeEditor as unknown as { doc?: Doc } | null)?.doc

async function readChanges() {
  const now = doc()
  if (!now) return
  const { items, cursor } = await now.changes.list({ limit: 1000, ...(read ? { after: read } : {}) })
  if (now !== doc()) return
  read = cursor ?? read
  segnaFormati(formati, items)
}

function changed() {
  if (!ready || reading) return
  typing.entrato()
  onNextChange?.()
  void readChanges().catch(() => {})
  changes += 1
  if (dirty) return
  dirty = true
  say("Modifiche non salvate")
  tellPortal({ type: "modificato" })
}

/** I commenti, le risposte e le correzioni ai commenti scritti e non ancora confermati. */
function drafts() {
  return [...document.querySelectorAll<HTMLTextAreaElement>("textarea[data-sd-comment-text]")].filter((field) => field.value.trim())
}

/** Conferma i commenti lasciati a metà: chi li ha scritti li vuole nel file. `false` se uno resta aperto. */
async function confirmDrafts() {
  for (const field of drafts()) {
    field.closest(".comments-dialog")?.querySelector<HTMLButtonElement>(".reply-btn-primary:not([disabled])")?.click()
  }
  for (let wait = 0; wait < 50 && drafts().length > 0; wait += 1) await new Promise((resolve) => setTimeout(resolve, 100))
  return drafts().length === 0
}

/** Dal secondo commento in poi SuperDoc apre il riquadro senza metterci il cursore: si scriveva a vuoto. */
function focusNewComment() {
  if (document.activeElement?.matches("[data-sd-comment-text]")) return
  const fields = [...document.querySelectorAll<HTMLTextAreaElement>("textarea[data-sd-comment-text]")]
  fields.reverse().find((field) => field.offsetParent && !field.value)?.focus()
}

/**
 * SuperDoc ingrandisce la pagina ma non lo spazio che le riserva: oltre il 100% i commenti finiscono sopra il testo,
 * sotto si scorre nel vuoto. Lo spazio giusto si dice al foglio di stile.
 */
function reservePage() {
  const width = editor?.getViewportMetrics()?.documentWidth
  if (editor && width) document.documentElement.style.setProperty("--pagina", `${Math.ceil((width * editor.getZoom()) / 100)}px`)
}

function open(message: OpenMessage) {
  fileName = message.nome
  author = message.autore
  original = new Uint8Array(message.file)
  tracking.checked = message.modo === "revisioni"
  reading = message.modo === "lettura"
  document.body.classList.toggle("lettura", reading)
  document.body.classList.toggle("accanto", message.accanto)
  if (message.accanto) keepPlace()
  mount(
    message.file,
    () => {
      say(message.nome)
      tellPortal({ type: "aperto" })
    },
    () => {
      say("Non riesco ad aprire questo file Word.")
      tellPortal({ type: "errore", messaggio: "L’editor non riesce ad aprire questo file Word." })
    },
  )
}

function mount(file: ArrayBuffer, onReady: () => void, onFailure: () => void) {
  editor?.destroy()
  editor = null
  pointer = null
  const pane = document.getElementById("editor") as HTMLElement
  pane.style.visibility = ""
  noteBox.hidden = true
  typing.entrato()
  ready = false
  formati = new Map()
  read = null
  // Una pagina intera, su un telefono, verrebbe con le lettere alte 8 px: lì il testo va a capo sulla larghezza che c’è.
  // In sola lettura no: lì si guarda proprio la pagina, e A+ la ingrandisce.
  const reflow = !reading && window.matchMedia("(max-width: 640px)").matches
  // SuperDoc può dire due volte che il file non si apre: si risponde una volta sola, e mai dopo averlo aperto.
  let answered = false
  const failed = () => {
    if (answered) return
    answered = true
    // SuperDoc mette qui un riquadro schiacciato e poco leggibile: il motivo sta già nella riga in alto.
    pane.style.visibility = "hidden"
    onFailure()
  }
  if (tagliato(new Uint8Array(file))) return failed()
  editor = new SuperDoc({
    selector: "#editor",
    ...(reading ? {} : { toolbar: "#toolbar" }),
    document: new File([file], fileName, {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    }),
    documentMode: reading ? "viewing" : tracking.checked ? "suggesting" : "editing",
    // I commenti e le modifiche che lo studente ha lasciato nel file si vedono, come in Word.
    viewing: { comments: true, trackedChanges: "markup" },
    allowSelectionInViewMode: true,
    // In sola lettura nulla torna al portale: una risposta a un commento, o una modifica accettata, andrebbe persa.
    ...(reading ? { interaction: { comments: { level: "read" }, trackedChanges: { allowDecisions: false } } } : {}),
    user: { name: author },
    locale: "it",
    translations: { it: ITALIANO },
    modules: {
      // Sul telefono la colonna dei commenti toglierebbe tutto lo spazio al testo: lì un commento si apre toccandolo.
      comments: { layout: "auto", responsive: { breakpoint: 900 } },
    },
    ui: {
      toolbar: { excludeItems: COMANDI_TOLTI },
      search: { replaceControls: false },
      contextMenu: { menuProvider: (_context, sections) => menuCorto(sections, (selector) => document.querySelector<HTMLElement>(selector), () => void pasteFromMenu()) },
    },
    viewOptions: { layout: reflow ? "web" : "print" },
    // La pagina si stringe alla larghezza che c’è. Al 125% il testo si legge bene e i commenti ci stanno accanto.
    // SuperDoc arrotonda all’1% intero: senza qualche punto di margine la pagina sporge e nasce una barra per scorrere di lato.
    zoom: reflow ? { mode: "manual", initial: 125 } : { mode: "fit-width", fitWidth: { min: reading ? 20 : 40, max: 125, padding: 6 } },
    // Nessun dato esce dal browser: SuperDoc di suo manda un evento a ogni apertura (ingest.superdoc.dev).
    telemetry: { enabled: false },
    onReady: () => {
      answered = true
      saveButton.disabled = false
      onReady()
      // SuperDoc può aggiornarsi da solo mentre finisce di aprire: non è una modifica del docente.
      setTimeout(() => (ready = true), 300)
    },
    onEditorUpdate: changed,
    onException: (exception) => {
      if (ready && !reading && eCorrezionePersa(exception)) typing.persa()
      // Un file rovinato (zip spezzato, testo mancante) arriva qui, non in `onContentError`: il portale aspetterebbe a vuoto.
      if (nonAperto(exception)) failed()
    },
    onZoomChange: reservePage,
    onViewportChange: reservePage,
    onCommentsUpdate: ({ type }: { type: string }) => {
      if (type === "pending") setTimeout(focusNewComment, 200)
      if (["add", "update", "deleted", "resolved"].includes(type)) changed()
    },
    onContentError: failed,
  })
}

const exportFile = async () => {
  const blob = await editor!.export({ triggerDownload: false, commentsType: "external", isFinalDoc: false })
  return new Uint8Array(await blob.arrayBuffer())
}

/** Riapre il documento com’è adesso, nello stesso punto, e va a capo lì: è il solo modo per non guastare il carattere (`acapo.ts`). */
async function reopen(at: { block: string; offset: number } | null, again: string) {
  const pane = document.getElementById("editor") as HTMLElement
  const { scrollTop } = pane
  const zoom = editor!.getZoom()
  say("Un momento, sistemo il documento (circa 10 secondi)…")
  saveButton.disabled = true
  await confirmDrafts()
  const file = faithful(await exportFile())
  // Da qui si riparte: anche i commenti scritti finora restano come sono.
  original = new Uint8Array(file.slice(0))
  await new Promise<void>((resolve, reject) =>
    mount(file, resolve, () => {
      // Non dovrebbe succedere; se succede le correzioni vanno al portale, non perse.
      saving = true
      tellPortal({ type: "salva", file, nome: fileName })
      reject(new Error("Il documento non si riapre"))
    }),
  )
  if (editor!.getZoom() !== zoom) editor!.setZoom(zoom)
  const nodeType = at && (await doc()!.blocks.list()).blocks.find(({ nodeId }) => nodeId === at.block)?.nodeType
  const done =
    at && nodeType
      ? await doc()!
          .blocks.split({ target: { kind: "block", nodeType, nodeId: at.block }, offset: at.offset }, { changeMode: tracking.checked ? "tracked" : "direct" })
          .then(({ success }) => success, () => false)
      : false
  for (let wait = 0; wait < 20 && Math.abs(pane.scrollTop - scrollTop) > 2; wait += 1) {
    pane.scrollTop = scrollTop
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  changes += 1
  say(done ? "Sei andato a capo: clicca dove vuoi continuare" : `Clicca nel testo e ${again}`)
}

/**
 * Aperta in un riquadro stretto la tesi va a capo da sé, senza pagine e senza note da correggere, e SuperDoc non sa cambiare
 * vista: quando il riquadro si allarga si riapre com’è adesso, in pagina e nello stesso punto.
 */
async function toPage() {
  const pane = document.getElementById("editor") as HTMLElement
  const point = shown
  const top = pane.getBoundingClientRect().top
  const first = [...pane.querySelectorAll<HTMLElement>("[data-block-id]")].find((block) => block.getBoundingClientRect().bottom > top)?.dataset.blockId
  const before = status.textContent ?? ""
  say("Un momento, preparo la pagina intera…")
  await confirmDrafts()
  // Senza correzioni si riapre il file arrivato: salvandolo resta identico.
  const file = dirty ? faithful(await exportFile()) : original.slice().buffer
  if (dirty) original = new Uint8Array(file.slice(0))
  await new Promise<void>((resolve, reject) =>
    mount(file, resolve, () => {
      if (dirty) {
        saving = true
        tellPortal({ type: "salva", file, nome: fileName })
      }
      reject(new Error("Il documento non si riapre"))
    }),
  )
  say(before)
  // Prima che il documento abbia le sue misure lo scorrimento non resta: si riprova un poco.
  for (let wait = 0; !point && first && pane.scrollTop < 2 && wait < 10; wait += 1) {
    await editor!.ui.viewport.scrollIntoView({ target: { kind: "text", blockId: first, range: { start: 0, end: 0 } }, block: "start", behavior: "instant" } as never).catch(() => {})
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  if (point) setTimeout(() => shown === point && showAgain(), 0)
}

/** Manda al motore un Invio o un pezzo da incollare e aspetta che entri. */
async function send(event: Event) {
  let late: ReturnType<typeof setTimeout> | undefined
  const entered = new Promise<void>((resolve) => {
    onNextChange = resolve
    late = setTimeout(resolve, 3000)
  })
  ;(document.activeElement ?? document.body).dispatchEvent(event)
  await entered
  clearTimeout(late)
}

const enter = () => send(new KeyboardEvent("keydown", { key: "Enter", code: "Enter", keyCode: 13, bubbles: true, cancelable: true }))
const paste = (clipboardData: DataTransfer) => send(new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true }))

/** Un capoverso alla volta, così la tesi tiene il suo aspetto (`incolla.ts`). */
async function pasteLines(lines: Riga[]) {
  for (const [index, { html, testo }] of lines.entries()) {
    if (index > 0) await enter()
    if (!testo) continue
    const data = new DataTransfer()
    if (html) data.setData("text/html", html)
    data.setData("text/plain", testo)
    await paste(data)
  }
}

function occupy(work: Promise<void>, failure: string) {
  writtenMeanwhile = false
  saveButton.disabled = true
  busy = work
    .catch(() => say(failure))
    .finally(() => {
      saveButton.disabled = false
      busy = null
      if (writtenMeanwhile) typing.persa()
    })
}

/** L’Invio, o il testo incollato, che si è fermato per controllare. */
async function checkNewParagraph(pasted: Riga[] | DataTransfer | null) {
  const newParagraph = !Array.isArray(pasted) || pasted.length > 1
  // Senza caratteri cambiati non si aspetta: quello che si scrive subito dopo deve arrivare dopo.
  const selection = newParagraph && formati.size > 0 ? await doc()?.selection.current() : null
  const target = selection?.target
  const start = target?.segments[0]
  if (start && guasta(formati, target?.story, start.blockId, start.range.start)) {
    const at = pasted || !selection?.empty ? null : { block: start.blockId, offset: start.range.start }
    return occupy(reopen(at, pasted ? "incolla di nuovo" : "premi di nuovo Invio"), "Non riesco ad andare a capo qui. Riprova.")
  }
  if (!pasted) void enter()
  else if (!Array.isArray(pasted)) void paste(pasted)
  else if (pasted.length === 1) void pasteLines(pasted)
  else occupy(pasteLines(pasted), "Non riesco a incollare tutto. Controlla il testo.")
}

/** Il testo copiato da fuori, riga per riga; `null` se è un pezzo della tesi o non c’è testo. */
function outsideText(clipboard: DataTransfer) {
  const html = clipboard.getData("text/html")
  const text = clipboard.getData("text/plain")
  if (dallaTesi(clipboard.types, html) || (!text.trim() && !html)) return null
  const lines = daIncollare(text, html ? (new DOMParser().parseFromString(html, "text/html").body as unknown as Nodo) : null)
  return lines.some(({ testo }) => testo.trim()) ? lines : null
}

/** Dopo l’evento gli appunti non si leggono più: se ne tiene una copia. */
function copyOf(clipboard: DataTransfer) {
  const copy = new DataTransfer()
  for (const kind of clipboard.types) if (kind !== "Files") copy.setData(kind, clipboard.getData(kind))
  return copy
}

/** L’ultimo pezzo copiato dalla tesi, con le sue note: il browser, a chi incolla dal menu, ne dà solo le parole. */
let copied: DataTransfer | null = null
for (const type of ["copy", "cut"]) {
  window.addEventListener(type, (event) => {
    const { clipboardData } = event as ClipboardEvent
    copied = clipboardData && dallaTesi(clipboardData.types, "") ? copyOf(clipboardData) : null
  })
}

/** «Incolla» del tasto destro: gli stessi passi di Ctrl+V. */
async function pasteFromMenu() {
  const clipboard = new DataTransfer()
  try {
    for (const item of await navigator.clipboard.read())
      for (const type of ["text/html", "text/plain"]) if (item.types.includes(type)) clipboard.setData(type, await (await item.getType(type)).text())
  } catch {
    return say("Per incollare premi Ctrl+V.")
  }
  if (busy || !ready) return
  const words = (from: DataTransfer | null) => from?.getData("text/plain").replace(/\s+/g, " ").trim()
  void checkNewParagraph(copied && words(copied) === words(clipboard) ? copied : (outsideText(clipboard) ?? clipboard))
}

function saveEnded() {
  saving = false
  saveButton.disabled = false
}

/** Se il file ha qualcosa di inatteso parte com’è: una revisione salvata vale più di una ripulita. */
function faithful(saved: Uint8Array) {
  try {
    return fedele(saved, original).slice().buffer
  } catch {
    return saved.slice().buffer
  }
}

async function save() {
  await busy
  if (!editor || saving || reading) return
  saving = true
  saveButton.disabled = true
  say("Preparo il file Word…")
  const failed = (text: string) => {
    saveEnded()
    say(text)
    tellPortal({ type: "errore", messaggio: text })
  }
  try {
    if (!(await confirmDrafts())) return failed("C’è un commento ancora aperto: confermalo o annullalo, poi salva.")
    exported = changes
    const file = faithful(await exportFile())
    say("Salvo la revisione nel portale…")
    tellPortal({ type: "salva", file, nome: fileName }, [file])
  } catch {
    failed("Non riesco a preparare il file Word. Riprova.")
  }
}

const reflowed = () => Boolean(document.querySelector(".superdoc--web-layout"))
const besideSheet = () => document.body.classList.contains("accanto")
/** Nel testo che va a capo le note si leggono e basta; chiudendo la scheda del portale la tesi torna in pagina (`toPage`). */
const NOTE_HINT = " Per correggerla chiudi la scheda a sinistra."

/** Porta in vista il punto chiesto e risponde come è andata, senza rimandare testo della tesi. */
async function showPoint({ id, frase, titolo }: Richiesta) {
  asked = id
  await busy
  if (!editor || reading || asked !== id) return
  pointer ??= mostratore(editor as unknown as Parameters<typeof mostratore>[0], reflowed)
  const { esito, nota } = await pointer.mostra(frase, titolo, () => asked === id).catch(() => ({ esito: "assente" as const, nota: null }))
  if (asked !== id) return
  shown = esito === "assente" ? null : { id, frase, titolo }
  // Nella vista a capo le note non sono sulla pagina: accanto al numerino evidenziato se ne legge il testo.
  noteBox.hidden = !(nota && reflowed())
  if (!noteBox.hidden) noteBody.textContent = `Nota ${nota!.numero}: ${nota!.testo}${besideSheet() ? NOTE_HINT : ""}`
  tellPortal({ type: "mostrato", id, esito })
}

/** Rimette in vista l’ultimo punto, se il docente non si è mosso da lì. Uno chiesto intanto viene dopo, e vale lui. */
function showAgain() {
  if (shown && asked === shown.id) void showPoint(shown)
}

/** Stringendo o allargando il riquadro la pagina cambia zoom e il punto che si leggeva se ne andava: lo si rimette. */
let placeKept = false
function keepPlace() {
  if (placeKept) return
  placeKept = true
  const pane = document.getElementById("editor") as HTMLElement
  let width = pane.clientWidth
  let ratio = 0
  let hidden = false
  let restoring: ReturnType<typeof setInterval> | undefined
  const stop = () => {
    clearInterval(restoring)
    restoring = undefined
  }
  pane.addEventListener("scroll", () => {
    if (!restoring && pane.clientWidth === width) ratio = pane.scrollTop / pane.scrollHeight
  })
  let widening: ReturnType<typeof setTimeout> | undefined
  /** Si aspetta che il docente lasci la maniglia, e che non ci sia altro in corso. */
  const widen = () => {
    clearTimeout(widening)
    if (!tornaInPagina(pane.clientWidth, reflowed())) return
    widening = setTimeout(() => {
      if (busy || saving || !ready) return widen()
      stop()
      if (tornaInPagina(pane.clientWidth, reflowed())) occupy(toPage(), "Non riesco a mostrare la pagina intera. Salva la revisione, poi ricarica la pagina.")
    }, 500)
  }
  new ResizeObserver(() => {
    widen()
    // Nascosto misura zero: quando torna alla stessa larghezza è rimasto dov’era, ma l’evidenza può essersene andata.
    const back = hidden && pane.clientWidth === width
    hidden = !pane.clientWidth
    if (back) setTimeout(showAgain, 300)
    if (hidden || pane.clientWidth === width) return
    width = pane.clientWidth
    stop()
    let left = 15
    restoring = setInterval(() => {
      pane.scrollTop = ratio * pane.scrollHeight
      if ((left -= 1) > 0) return
      stop()
      // Il rapporto è una stima: con molte figure, stringendo tanto, il punto resterebbe fuori di poco.
      showAgain()
    }, 100)
  }).observe(pane)
  // Appena il docente si muove da sé, si smette di rimetterlo.
  for (const type of ["wheel", "pointerdown", "touchstart"])
    pane.addEventListener(
      type,
      () => {
        stop()
        shown = null
      },
      { passive: true },
    )
}

window.addEventListener("message", (event) => {
  if (event.source !== window.parent || !originAllowed(event.origin, allowed)) return
  const opened = readOpen(event.data)
  if (opened) {
    portal = event.origin
    portalAsks = opened.versione >= 2
    dirty = false
    open(opened)
    return
  }
  if (event.origin !== portal) return
  if (isSaveRequest(event.data)) return void save()
  const show = readShow(event.data)
  if (show) return void showPoint(show)
  const saved = readSaved(event.data)
  if (!saved) return
  saveEnded()
  if (saved.type === "errore") return say(saved.messaggio)
  dirty = false
  say("Revisione salvata")
  // Quello che si è scritto mentre il file partiva non è nella revisione.
  if (changes !== exported || drafts().length > 0) changed()
})

tracking.addEventListener("change", () => {
  editor?.setDocumentMode(tracking.checked ? "suggesting" : "editing")
  say(tracking.checked ? "Le modifiche sono segnate, come in Word" : "Attento: le modifiche non sono segnate")
})
// Un commento conta appena si scrive, prima di confermarlo.
document.addEventListener("input", (event) => {
  if (event.target instanceof Element && event.target.closest("[data-sd-comment-text]")) changed()
})
/** Il testo della tesi, non i commenti o i riquadri; `body` quando il cursore non c’è. In sola lettura non si scrive. */
function onText(target: EventTarget | null) {
  if (reading || !(target instanceof Element)) return false
  return target === document.body || Boolean(target.closest("#editor") && !target.closest("input, button, select, a, [data-sd-comment-text], .comments-dialog, .link-input-ctn"))
}
// Quello che si scrive sul testo, o a vuoto perché il cursore non c’è, deve cambiare il documento.
for (const type of ["keydown", "beforeinput", "paste"]) {
  document.addEventListener(
    type,
    (event) => {
      if (!onText(event.target) || !eBattitura(event as KeyboardEvent)) return
      if (busy) writtenMeanwhile ||= event.isTrusted
      else if (ready) typing.scritto()
    },
    true,
  )
}
// Andare a capo prima di una parola a cui si è cambiato il carattere, o incollare: prima si controlla (`acapo.ts`, `incolla.ts`).
for (const type of ["keydown", "beforeinput", "paste"]) {
  document.addEventListener(
    type,
    (event) => {
      if (!event.isTrusted || !onText(event.target)) return
      const stop = () => {
        event.preventDefault()
        event.stopImmediatePropagation()
      }
      const clipboard = event instanceof ClipboardEvent ? event.clipboardData : null
      const newParagraph = vaACapo(event as KeyboardEvent, clipboard?.getData("text/plain"))
      if (busy) {
        if (newParagraph || eBattitura(event as KeyboardEvent) || /^(Backspace|Delete)$/.test((event as KeyboardEvent).key ?? "")) stop()
        return
      }
      if (!ready) return
      const lines = clipboard && outsideText(clipboard)
      if (!lines && (!newParagraph || formati.size === 0)) return
      stop()
      if (!clipboard || lines) return void checkNewParagraph(lines)
      void checkNewParagraph(copyOf(clipboard))
    },
    true,
  )
}
// L’evidenza di un punto se ne va al primo clic nel testo: lì il docente sta già correggendo.
document.getElementById("editor")?.addEventListener("pointerdown", () => {
  shown = null
  pointer?.togli()
})
// Il tasto destro nel testo buttava il commento che si stava scrivendo: prima si conferma.
document.addEventListener("contextmenu", () => void confirmDrafts(), true)
// Nel testo che va a capo da sé (telefono) SuperDoc non apre una nota, un commento o una modifica quando li si tocca.
document.addEventListener("click", async ({ target }) => {
  const note = target instanceof Element ? target.closest<HTMLElement>(".superdoc--web-layout [data-v2-note-ref]")?.dataset.v2NoteRef : null
  if (editor && note) {
    noteBody.textContent = (await noteText(editor as unknown as ReviewOwner, note)) + (besideSheet() ? NOTE_HINT : "")
    noteBox.hidden = false
    return
  }
  const mark = target instanceof Element ? target.closest<HTMLElement>(".superdoc--web-layout :is([data-comment-ids], [data-track-change-id])") : null
  const id = touchedId(mark?.dataset)
  if (!editor || !id) return
  await openReview(editor as unknown as ReviewOwner, id)
  setTimeout(() => document.querySelector(".comments-dialog")?.scrollIntoView({ block: "nearest" }), 200)
})
document.getElementById("chiudi-nota")?.addEventListener("click", () => (noteBox.hidden = true))
/** Un passo alla volta, senza uscire dalle misure in cui il testo si legge. */
function resize(step: number) {
  if (!editor) return
  // In sola lettura una pagina intera su un telefono sta sotto il 50%: lì A− deve poterci tornare.
  editor.setZoom(Math.min(250, Math.max(reading ? 25 : 75, editor.getZoom() + step)))
  // Il centro della pagina resta al centro del riquadro.
  const pane = document.getElementById("editor") as HTMLElement
  if (reading) setTimeout(() => (pane.scrollLeft = (pane.scrollWidth - pane.clientWidth) / 2), 100)
}
smaller.addEventListener("click", () => resize(-25))
larger.addEventListener("click", () => resize(25))
saveButton.addEventListener("click", () => void save())
closeButton.addEventListener("click", () => {
  if (dirty && !portalAsks && !window.confirm("Ci sono modifiche non salvate. Chiudere lo stesso?")) return
  tellPortal({ type: "chiudi" })
})

if (window.parent === window) {
  document.body.innerHTML =
    '<div class="avviso"><h1>Editor tesi</h1><p>Questo editor si apre dal Portale Docenti, con il pulsante «Correggi in Word». ' +
    'Da solo non apre file.</p><p>Il codice è libero (AGPL-3.0): <a href="https://github.com/praticheflaiano/editor-tesi">github.com/praticheflaiano/editor-tesi</a>.</p></div>'
} else {
  // Il messaggio non contiene dati: qualsiasi finestra può sapere che l'editor è pronto.
  window.parent.postMessage({ type: "pronto", versione: 2, lettura: true, mostra: true }, "*")
}
