import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"

import { anchorCommentsRight, blockText, type CommentEditor } from "./commenti.ts"

const N = "\uFFFC"
type Segment = { blockId: string; range: { start: number; end: number } }
type Point = { kind: string; blockId: string; offset: number }

/** Un editor finto che, come il motore vero, aggiunge un carattere per ogni nota che viene prima. */
function engine(texts: Record<string, string>) {
  const anchored: string[] = []
  const editor = {
    doc: { getNodeById: ({ nodeId }: { nodeId: string }) => ({ node: { kind: "paragraph", paragraph: { inlines: [{ kind: "run", run: { text: texts[nodeId] } }] } } }) },
    v2Comments: {
      commitPendingComment(input: { target?: unknown }) {
        const target = input.target as { segments?: Segment[]; start: Point; end: Point }
        const segments = target.segments ?? [{ blockId: target.start.blockId, range: { start: target.start.offset, end: target.end.offset } }]
        for (const { blockId, range } of segments) {
          const text = texts[blockId]
          const real = (offset: number) => {
            let plain = 0
            let index = 0
            while (plain < offset) if (text[index++] !== N) plain += 1
            return index
          }
          anchored.push(text.slice(real(range.start), real(range.end)))
        }
        return { ok: true }
      },
    },
  }
  const select = (word: string, block = "a") => ({ blockId: block, range: { start: texts[block].indexOf(word), end: texts[block].indexOf(word) + word.length } })
  const comment = (...segments: Segment[]) => editor.v2Comments.commitPendingComment({ target: { kind: "text", segments } })
  /** Lo stesso commento con l’altra forma: inizio e fine. */
  const range = ({ blockId, range: { start, end } }: Segment) =>
    editor.v2Comments.commitPendingComment({ target: { kind: "selection", start: { kind: "text", blockId, offset: start }, end: { kind: "text", blockId, offset: end } } })
  return { editor: editor as CommentEditor, anchored, select, comment, range }
}

test("il commento sta sulle parole scelte con una, due e tre note prima, a piè di pagina o di chiusura", async () => {
  const { editor, anchored, select, comment, range } = engine({ a: `Prima parola${N} seconda${N} terza${N} quarta parola.` })
  await comment(select("seconda"))
  assert.deepEqual(anchored.splice(0), [`econda${N} `], "senza correzione il difetto c’è")
  anchorCommentsRight(editor)
  const words = ["Prima", "parola", "seconda", "terza", "quarta"]
  for (const word of words) await comment(select(word))
  assert.deepEqual(anchored.splice(0), words)
  for (const word of words) await range(select(word))
  assert.deepEqual(anchored, words)
})

test("vale anche per due note attaccate e per una selezione su più paragrafi", async () => {
  const { editor, anchored, select, comment } = engine({ a: `Testo${N}${N} e fine.`, b: `Altro${N} testo ancora.` })
  anchorCommentsRight(editor)
  await comment(select("fine."), { blockId: "b", range: { start: 0, end: 12 } })
  assert.deepEqual(anchored, ["fine.", `Altro${N} testo`])
})

test("quello che non è testo passa com’è, e un paragrafo illeggibile non fa perdere il commento", async () => {
  const seen: unknown[] = []
  const editor: CommentEditor = {
    doc: { getNodeById: () => Promise.reject(new Error("no")) },
    v2Comments: { commitPendingComment: (input) => seen.push(input.target) },
  }
  anchorCommentsRight(editor)
  const tracked = { kind: "trackedChange", trackedChangeId: "1" }
  const text = { kind: "text", segments: [{ blockId: "a", range: { start: 5, end: 9 } }] }
  await editor.v2Comments!.commitPendingComment({ target: tracked })
  await editor.v2Comments!.commitPendingComment({ target: text })
  assert.deepEqual(seen, [tracked, text])
  assert.equal(blockText({}), "")
  anchorCommentsRight(null)
})

test("la correzione è provata con questa versione: se cambia, ricontrollare dal vivo se il difetto c’è ancora", () => {
  const read = (path: string) => readFileSync(new URL(`../node_modules/${path}`, import.meta.url), "utf8")
  assert.equal(JSON.parse(read("superdoc/package.json")).version, "2.23.0")
  assert.equal(JSON.parse(read("@superdoc/docx-engine/package.json")).version, "0.22.0")
  assert.match(read("superdoc/dist/superdoc.es.js"), /v2Adapter\.commitPendingComment\(\{\s+text,\s+target,/)
})
