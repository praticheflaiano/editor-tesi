import { defineConfig, type Plugin } from "vite"

import { correggi, SUPERDOC_FILE } from "./src/superdoc-italiano.ts"

/** SuperDoc non ha i testi in italiano e butta via un commento non confermato: si corregge il suo file mentre si costruisce. */
function superdocItaliano(): Plugin {
  let found = false
  return {
    name: "superdoc-italiano",
    transform(code, id) {
      if (!SUPERDOC_FILE.test(id.split("?")[0])) return null
      found = true
      return { code: correggi(code), map: null }
    },
    buildEnd(error) {
      if (!error && !found) this.error("SuperDoc ha cambiato nome al suo file: aggiorna SUPERDOC_FILE in src/superdoc-italiano.ts.")
    },
  }
}

export default defineConfig({
  plugins: [superdocItaliano()],
  // In sviluppo SuperDoc deve passare dal plugin: Vite altrimenti lo prepara a parte e i testi restano in inglese.
  optimizeDeps: { rolldownOptions: { plugins: [superdocItaliano()] } },
  build: { chunkSizeWarningLimit: 12_000 },
})
