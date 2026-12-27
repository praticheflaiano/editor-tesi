import assert from "node:assert/strict"
import test from "node:test"

import { strFromU8, strToU8, unzipSync, zipSync } from "fflate"

import { fedele } from "./esporta.ts"

const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:w14="http://schemas.microsoft.com/office/word/2010/wordml" xmlns:w15="http://schemas.microsoft.com/office/word/2012/wordml" xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006"'
const commento = (id: number, para: string, altro = "") => `<w:comment w:id="${id}" w:author="Prova"${altro}><w:p w14:paraId="${para}"><w:r><w:t>Nota ${id} &lt;sdcom:root&gt;</w:t></w:r></w:p></w:comment>`
const commenti = (corpo: string, altro = "") => `<w:comments ${W}${altro} mc:Ignorable="w14 w15">${corpo}</w:comments>`
const estesi = (...righe: Array<[string, string?]>) =>
  `<w15:commentsEx ${W}>${righe.map(([para, padre]) => `<w15:commentEx w15:paraId="${para}"${padre ? ` w15:paraIdParent="${padre}"` : ""} w15:done="0"/>`).join("")}</w15:commentsEx>`
const docx = (parti: Record<string, string>) => zipSync(Object.fromEntries(Object.entries(parti).map(([nome, testo]) => [nome, strToU8(testo)])))
const parte = (file: Uint8Array, nome: string) => strFromU8(unzipSync(file)[nome])

test("da comments.xml spariscono l’attributo e la dichiarazione di SuperDoc, e nient’altro", () => {
  const pulito = commenti(commento(1, "0A") + commento(2, "0B"))
  // Il prefisso può cambiare, e la dichiarazione può stare sulla radice o sul singolo commento.
  const sporchi = [
    commenti(commento(1, "0A") + commento(2, "0B", ' sdcom:root="1"'), ' xmlns:sdcom="http://superdoc.dev/2024/comments"'),
    commenti(commento(1, "0A") + commento(2, "0B", ' xmlns:ns3="http://superdoc.dev/2024/comments" ns3:root="1" ns3:altro="a&gt;b"')),
  ]
  for (const sporco of sporchi) assert.equal(parte(fedele(docx({ "word/comments.xml": sporco }), docx({})), "word/comments.xml"), pulito)
})

test("il prefisso di SuperDoc sparisce anche da mc:Ignorable", () => {
  const sporco = commenti(commento(1, "0A", ' sdcom:root="1"'), ' xmlns:sdcom="http://superdoc.dev/2024/comments"').replace('Ignorable="w14 w15"', 'Ignorable="w14 sdcom w15"')
  assert.equal(parte(fedele(docx({ "word/comments.xml": sporco }), docx({})), "word/comments.xml"), commenti(commento(1, "0A")))
})

test("dalle modifiche segnate sparisce quello che SuperDoc scrive per sé, compreso il suo Ignorable", () => {
  const segnata = (altro: string) => `<w:document ${W} mc:Ignorable="w14"><w:body><w:p><w:ins w:id="7"${altro} w:author="Prova"><w:r><w:t>sdtr:editId="1"</w:t></w:r></w:ins></w:p></w:body></w:document>`
  const sporco = segnata(' xmlns:sdtr="urn:superdoc:tracked-change:1" xmlns:sdmc="http://schemas.openxmlformats.org/markup-compatibility/2006" sdmc:Ignorable="sdtr" sdtr:rsidR="0BED0011" sdtr:editId="1jo-d"')
  assert.equal(parte(fedele(docx({ "word/document.xml": sporco }), docx({})), "word/document.xml"), segnata(""))
})

test("un commento che era indipendente resta indipendente; le risposte, vecchie e nuove, restano risposte", () => {
  const corpo = ["0A", "0B", "0C", "0D", "0E"].map((para, id) => commento(id, para)).join("")
  const aperto = docx({ "word/comments.xml": commenti(corpo.replace(commento(4, "0E"), "")), "word/commentsExtended.xml": estesi(["0A"], ["0B"], ["0C", "0A"], ["0D"]) })
  // 0B e 0D erano indipendenti, 0C era già una risposta, 0E è nuova.
  const salvato = docx({ "word/comments.xml": commenti(corpo), "word/commentsExtended.xml": estesi(["0A"], ["0B", "0A"], ["0C", "0A"], ["0D", "0A"], ["0E", "0A"]) })
  assert.equal(parte(fedele(salvato, aperto), "word/commentsExtended.xml"), estesi(["0A"], ["0B"], ["0C", "0A"], ["0D"], ["0E", "0A"]))
})

test("un commento del file aperto senza riga in commentsExtended era indipendente", () => {
  const aperto = docx({ "word/comments.xml": commenti(commento(0, "0A") + commento(1, "0B")) })
  const salvato = docx({ "word/comments.xml": commenti(commento(0, "0A") + commento(1, "0B")), "word/commentsExtended.xml": estesi(["0A"], ["0B", "0A"]) })
  assert.equal(parte(fedele(salvato, aperto), "word/commentsExtended.xml"), estesi(["0A"], ["0B"]))
})

const riquadro = (scelta: string, riserva: string) =>
  `<w:p w14:paraId="01"><w:r><mc:AlternateContent><mc:Choice Requires="wps"><w:txbxContent><w:p w14:paraId="${scelta}" w14:textId="7"/></w:txbxContent></mc:Choice>` +
  `<mc:Fallback><w:pict><w:txbxContent><w:p w14:paraId="${riserva}" w14:textId="7"/></w:txbxContent></w:pict></mc:Fallback></mc:AlternateContent></w:r></w:p>`
const documento = (...riquadri: string[]) => `<w:document ${W}><w:body>${riquadri.join("")}</w:body></w:document>`

test("i riquadri di testo tornano con gli identificativi del file aperto: Word usa lo stesso nelle due copie", () => {
  const aperto = docx({ "word/document.xml": documento(riquadro("AA", "AA"), riquadro("BB", "B2")) })
  const salvato = docx({ "word/document.xml": documento(riquadro("AA", "F1"), riquadro("BB", "B2"), riquadro("CC", "C2")) })
  assert.equal(parte(fedele(salvato, aperto), "word/document.xml"), documento(riquadro("AA", "AA"), riquadro("BB", "B2"), riquadro("CC", "C2")))
})

test("anche i riquadri nelle intestazioni", () => {
  const aperto = docx({ "word/header1.xml": documento(riquadro("AA", "AA")) })
  assert.equal(parte(fedele(docx({ "word/header1.xml": documento(riquadro("AA", "F1")) }), aperto), "word/header1.xml"), documento(riquadro("AA", "AA")))
})

test("nella parte nuova dei commenti gli attributi più recenti sono dichiarati ignorabili, come fa Word", () => {
  const senza = commenti(commento(1, "0A")).replace(/ mc:Ignorable="[^"]*"/, "")
  assert.match(senza, /xmlns:w14=/)
  assert.match(parte(fedele(docx({ "word/comments.xml": senza }), docx({})), "word/comments.xml"), /^[^>]*<w:comments [^>]*mc:Ignorable="w14( w15)?"/)
  // Un file che era già così resta com’è.
  const file = docx({ "word/comments.xml": senza })
  assert.equal(fedele(file, file), file)
})

test("se non c’è niente da correggere il file torna com’è, byte per byte", () => {
  const file = docx({ "word/document.xml": documento(riquadro("AA", "AA")), "word/comments.xml": commenti(commento(1, "0A")), "word/media/image1.png": "\u0089PNG" })
  assert.equal(fedele(file, file), file)
})

test("le altre parti del file restano identiche e nello stesso ordine", () => {
  const altre = { "[Content_Types].xml": "<Types/>", "word/document.xml": documento(), "word/media/image1.png": "immagine", "customXml/item1.xml": "<a xmlns='http://superdoc.dev/2024/comments'/>" }
  const salvato = docx({ ...altre, "word/comments.xml": commenti(commento(1, "0A", ' xmlns:s="http://superdoc.dev/2024/comments" s:root="1"')) })
  const file = unzipSync(fedele(salvato, docx({})))
  assert.deepEqual(Object.keys(file), [...Object.keys(altre), "word/comments.xml"])
  for (const [nome, testo] of Object.entries(altre)) assert.equal(strFromU8(file[nome]), testo)
})

test("in un riquadro corretto dal docente la copia di riserva porta la stessa correzione, segnata", () => {
  const box = (para: string, scelta: string, riserva: string) =>
    `<w:p><w:r><mc:AlternateContent><mc:Choice Requires="wps"><w:drawing/><w:txbxContent><w:p w14:paraId="${para}">${scelta}</w:p></w:txbxContent></mc:Choice>` +
    `<mc:Fallback xmlns:v="urn:schemas-microsoft-com:vml"><w:pict><w:txbxContent><w:p w14:paraId="${para}">${riserva}</w:p></w:txbxContent></w:pict></mc:Fallback></mc:AlternateContent></w:r></w:p>`
  const testo = (parola: string, altro = "") => `<w:r${altro}><w:t>${parola}</w:t></w:r>`
  const segnata = `${testo("Figura ")}<w:ins w:id="7" w:author="Prova">${testo("due")}</w:ins>`
  // AA non è toccato, BB è corretto, in CC le due copie dicevano già cose diverse.
  const file = (scelta: string, riserva: string) =>
    docx({ "word/document.xml": documento(box("AA", testo("uguale"), testo("uguale", ' w:rsidR="1"')), box("BB", scelta, riserva), box("CC", scelta, testo("Altro"))) })
  const salvato = fedele(file(segnata, testo("Figura due")), file(testo("Figura "), testo("Figura ")))
  assert.equal(parte(salvato, "word/document.xml"), parte(file(segnata, segnata), "word/document.xml"))
})
