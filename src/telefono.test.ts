import assert from "node:assert/strict"
import { readdirSync, readFileSync } from "node:fs"
import test from "node:test"

import { SUPERDOC_FILE } from "./superdoc.ts"
import { noteText, openReview, touchedId, type ReviewOwner } from "./telefono.ts"

test("sotto il dito: prima il commento, poi la modifica", () => {
  assert.equal(touchedId({ commentIds: "3,4", trackChangeId: "tc" }), "3")
  assert.equal(touchedId({ trackChangeId: "tc" }), "tc")
  assert.equal(touchedId({}), null)
  assert.equal(touchedId(undefined), null)
})

const footnotes = { list: async () => ({ items: [{ type: "footnote", noteId: "2", content: " Ivi, p. 35." }, { type: "endnote", noteId: "2", content: "Fine" }] }) }

test("il testo di una nota, a piè di pagina o di chiusura", async () => {
  const owner = { activeEditor: { doc: { footnotes } } } as unknown as ReviewOwner
  assert.equal(await noteText(owner, "footnote:2"), "Ivi, p. 35.")
  assert.equal(await noteText(owner, "endnote:2"), "Fine")
  assert.equal(await noteText(owner, "footnote:9"), "Questa nota è vuota.")
})

test("i riquadri si caricano al primo tocco, poi si apre quello toccato", async () => {
  const seen: string[] = []
  const store: ReviewOwner["commentsStore"] = {
    commentsList: [],
    reconcileCommentsFromV2: ({ items }) => store.commentsList.push(...(items as Array<{ commentId: string }>)),
    reconcileTrackedChangesFromV2: ({ items }) => seen.push(`modifiche ${items.length}`),
    setActiveComment: (_owner, id) => seen.push(id),
  }
  const owner: ReviewOwner = {
    activeEditor: {
      doc: { comments: { list: async () => ({ items: [{ commentId: "1" }, { commentId: "2" }] }) }, trackChanges: { list: async () => ({ items: [{}] }) }, footnotes },
      v2Comments: { documentId: "d" },
      v2TrackedChanges: {},
    },
    commentsStore: store,
  }
  await openReview(owner, "2")
  await openReview(owner, "1")
  assert.deepEqual(seen, ["modifiche 1", "2", "1"])
})

test("SuperDoc ha ancora le parti interne che servono al tocco", () => {
  const chunks = new URL("../node_modules/superdoc/dist/chunks/", import.meta.url)
  const file = readdirSync(chunks).find((name) => SUPERDOC_FILE.test(`/superdoc/dist/chunks/${name}`)) ?? ""
  const source = readFileSync(new URL(file, chunks), "utf8")
  for (const part of ["reconcileCommentsFromV2 = (", "reconcileTrackedChangesFromV2 = (", "setActiveComment = (superdoc, id)"]) assert.ok(source.includes(part), part)
})
