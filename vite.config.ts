import { defineConfig, type Plugin } from "vite"

import { confermaConUnClic, SUPERDOC_FILE } from "./src/superdoc.ts"

/** SuperDoc butta via un commento non confermato: si corregge il suo file mentre si costruisce. */
function superdocCommenti(): Plugin {
  let found = false
  return {
    name: "superdoc-commenti",
    transform(code, id) {
      if (!SUPERDOC_FILE.test(id.split("?")[0])) return null
      found = true
      return { code: confermaConUnClic(code), map: null }
    },
    buildEnd(error) {
      if (!error && !found) this.error("SuperDoc ha cambiato nome al suo file: aggiorna SUPERDOC_FILE in src/superdoc.ts.")
    },
  }
}

export default defineConfig({
  plugins: [superdocCommenti()],
  // In sviluppo SuperDoc deve passare dal plugin: Vite altrimenti lo prepara a parte, senza la correzione.
  optimizeDeps: { rolldownOptions: { plugins: [superdocCommenti()] } },
  build: { chunkSizeWarningLimit: 12_000 },
})
