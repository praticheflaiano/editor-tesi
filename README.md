# Editor tesi

Editor di file Word (.docx) usato dal **Portale Docenti** per correggere le tesi: le modifiche del relatore diventano revisioni tracciate, con i commenti, e il file salvato si riapre in Word con le revisioni visibili.

È costruito su [SuperDoc](https://github.com/superdoc-dev/superdoc) e distribuito sotto la licenza **GNU AGPL-3.0** (file `LICENSE`), come SuperDoc. Fa eccezione il motore `@superdoc/docx-engine`, da cui SuperDoc dipende: non è libero e ha una [licenza propria](https://docs.superdoc.dev/resources/docx-engine-license).

## Come funziona

L'editor è una pagina statica. Non ha un server, non salva dati e non contiene chiavi. Il portale lo apre in un iframe e i due si parlano solo con `postMessage`:

1. l'editor manda `{ type: "pronto", versione: 2 }` alla finestra che lo contiene;
2. il portale risponde con `{ type: "apri", versione: 2, file: ArrayBuffer, nome, autore, modo: "revisioni" | "modifica" }`;
3. con «Salva revisione» l'editor esporta il .docx e manda `{ type: "salva", file, nome }` **solo** all'origine che ha aperto il documento;
4. il portale risponde `{ type: "salvato" }` oppure `{ type: "errore", messaggio }`;
5. l'editor manda anche `aperto`, `modificato` (alla prima modifica dopo l'apertura o dopo un salvataggio, compreso un commento appena scritto) e `chiudi`;
6. il portale può mandare `{ type: "salva-ora" }`: vale come «Salva revisione».

Le modifiche non salvate le conoscono tutti e due. Con `versione: 2` chiede conferma il portale prima di chiudere; con un portale più vecchio, che chiude e basta, chiede l'editor. Prima di preparare il file i commenti scritti e non confermati si confermano da soli.

## Testi in italiano

La barra, la ricerca e il menu del tasto destro si traducono con la configurazione di SuperDoc. Il resto è in inglese nel suo codice: `vite.config.ts` lo corregge durante la build con le tabelle di `src/superdoc-italiano.ts`, che contengono anche la correzione del commento perso con un clic fuori dal riquadro. Dopo un aggiornamento di SuperDoc la build si ferma se un testo non c'è più.

Dal menu del tasto destro mancano le voci sulle tabelle che aprono finestre solo in inglese: gli stessi comandi sono nella barra, in «Modifica la tabella». «Commenta» e «Inserisci un link» premono il fumetto a lato e il «Link» della barra, per lo stesso motivo.

SuperDoc non avvisa di alcune modifiche (elenchi, link, note, stili): la build aggiunge il segnale, altrimenti il portale lascerebbe uscire senza chiedere.

## Commenti e note

SuperDoc 2.23.0 aggancia un commento un carattere più avanti per ogni nota che lo precede nel paragrafo. `src/commenti.ts` corregge la posizione prima che il commento venga creato. Dopo un aggiornamento di SuperDoc un test chiede di ricontrollare: se il difetto è stato risolto, la correzione va tolta.

## Telefono

Sotto i 640 px il testo va a capo da sé (`layout: "web"`) ed è grande; «A−» e «A+» lo cambiano. In questa vista SuperDoc non colora revisioni e commenti, non apre quello che si tocca e non mostra le note: lo fanno `src/style.css` e `src/telefono.ts`. Il file salvato non cambia.

I messaggi accettati arrivano solo dalle origini del portale (`src/protocol.ts`), più quelle in `VITE_PORTAL_ORIGINS` al momento della build. `vercel.json` limita chi può incorniciare la pagina.

## Sviluppo

```bash
npm ci
npm test
npm run dev
npm run build
```
