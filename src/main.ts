import "superdoc/style.css"
import "./style.css"
import { SuperDoc } from "superdoc"

import { controllaBattitura, eBattitura, eCorrezionePersa } from "./battitura.ts"
import { fedele } from "./esporta.ts"
import { ITALIANO } from "./italiano.ts"
import { extraOrigins, isSaveRequest, originAllowed, readOpen, readSaved, type OpenMessage } from "./protocol.ts"
import { COMANDI_TOLTI, menuCorto } from "./superdoc.ts"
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
let ready = false
let dirty = false
let saving = false
/** Cambia a ogni modifica: dice se si è scritto ancora mentre il file partiva. */
let changes = 0
let exported = 0

function say(text: string) {
  status.textContent = text
}

/** Manda un messaggio solo al portale che ha aperto il documento. */
function tellPortal(message: Record<string, unknown>, transfer: Transferable[] = []) {
  if (portal) window.parent.postMessage(message, portal, transfer)
}

const typing = controllaBattitura((show) => (lost.hidden = !show))

function changed() {
  if (!ready) return
  typing.entrato()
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
  editor?.destroy()
  noteBox.hidden = true
  typing.entrato()
  fileName = message.nome
  original = new Uint8Array(message.file)
  ready = false
  tracking.checked = message.modo === "revisioni"
  // Una pagina intera, su un telefono, verrebbe con le lettere alte 8 px: lì il testo va a capo sulla larghezza che c’è.
  const phone = window.matchMedia("(max-width: 640px)").matches
  editor = new SuperDoc({
    selector: "#editor",
    toolbar: "#toolbar",
    document: new File([message.file], message.nome, {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    }),
    documentMode: tracking.checked ? "suggesting" : "editing",
    user: { name: message.autore },
    locale: "it",
    translations: { it: ITALIANO },
    modules: {
      // Sul telefono la colonna dei commenti toglierebbe tutto lo spazio al testo: lì un commento si apre toccandolo.
      comments: { layout: "auto", responsive: { breakpoint: 900 } },
    },
    ui: {
      toolbar: { excludeItems: COMANDI_TOLTI },
      search: { replaceControls: false },
      contextMenu: { menuProvider: (_context, sections) => menuCorto(sections, (selector) => document.querySelector<HTMLElement>(selector)) },
    },
    viewOptions: { layout: phone ? "web" : "print" },
    // La pagina si stringe alla larghezza che c’è. Al 125% il testo si legge bene e i commenti ci stanno accanto.
    zoom: phone ? { mode: "manual", initial: 125 } : { mode: "fit-width", fitWidth: { min: 40, max: 125 } },
    // Nessun dato esce dal browser: SuperDoc di suo manda un evento a ogni apertura (ingest.superdoc.dev).
    telemetry: { enabled: false },
    onReady: () => {
      saveButton.disabled = false
      say(message.nome)
      tellPortal({ type: "aperto" })
      // SuperDoc può aggiornarsi da solo mentre finisce di aprire: non è una modifica del docente.
      setTimeout(() => (ready = true), 300)
    },
    onEditorUpdate: changed,
    onException: (exception) => {
      if (ready && eCorrezionePersa(exception)) typing.persa()
    },
    onZoomChange: reservePage,
    onViewportChange: reservePage,
    onCommentsUpdate: ({ type }: { type: string }) => {
      if (type === "pending") setTimeout(focusNewComment, 200)
      if (["add", "update", "deleted", "resolved"].includes(type)) changed()
    },
    onContentError: () => {
      say("Non riesco ad aprire questo file Word.")
      tellPortal({ type: "errore", messaggio: "L’editor non riesce ad aprire questo file Word." })
    },
  })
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
  if (!editor || saving) return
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
    const blob = await editor.export({ triggerDownload: false, commentsType: "external", isFinalDoc: false })
    const file = faithful(new Uint8Array(await blob.arrayBuffer()))
    say("Salvo la revisione nel portale…")
    tellPortal({ type: "salva", file, nome: fileName }, [file])
  } catch {
    failed("Non riesco a preparare il file Word. Riprova.")
  }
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
// Quello che si scrive sul testo, o a vuoto perché il cursore non c’è, deve cambiare il documento.
for (const type of ["keydown", "beforeinput", "paste"]) {
  document.addEventListener(
    type,
    (event) => {
      const { target } = event
      if (!(target instanceof Element)) return
      const onText = target === document.body || (target.closest("#editor") && !target.closest("input, button, select, a, [data-sd-comment-text], .comments-dialog, .link-input-ctn"))
      if (ready && onText && eBattitura(event as KeyboardEvent)) typing.scritto()
    },
    true,
  )
}
// Il tasto destro nel testo buttava il commento che si stava scrivendo: prima si conferma.
document.addEventListener("contextmenu", () => void confirmDrafts(), true)
// Nel testo che va a capo da sé (telefono) SuperDoc non apre una nota, un commento o una modifica quando li si tocca.
document.addEventListener("click", async ({ target }) => {
  const note = target instanceof Element ? target.closest<HTMLElement>(".superdoc--web-layout [data-v2-note-ref]")?.dataset.v2NoteRef : null
  if (editor && note) {
    noteBody.textContent = await noteText(editor as unknown as ReviewOwner, note)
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
  editor?.setZoom(Math.min(250, Math.max(75, editor.getZoom() + step)))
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
  window.parent.postMessage({ type: "pronto", versione: 2 }, "*")
}
