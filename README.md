# Editor tesi

Editor di file Word (.docx) usato dal **Portale Docenti** per correggere le tesi: le modifiche del relatore diventano revisioni tracciate, con i commenti, e il file salvato si riapre in Word con le revisioni visibili.

È costruito su [SuperDoc](https://github.com/superdoc-dev/superdoc) e distribuito sotto la licenza **GNU AGPL-3.0** (file `LICENSE`), come SuperDoc. Fa eccezione il motore `@superdoc/docx-engine`, da cui SuperDoc dipende: non è libero e ha una [licenza propria](https://docs.superdoc.dev/resources/docx-engine-license).

## Come funziona

L'editor è una pagina statica. Non ha un server, non salva dati e non contiene chiavi. Il portale lo apre in un iframe e i due si parlano solo con `postMessage`:

1. l'editor manda `{ type: "pronto", versione: 2, lettura: true, mostra: true }` alla finestra che lo contiene;
2. il portale risponde con `{ type: "apri", versione: 2, file: ArrayBuffer, nome, autore, modo: "revisioni" | "modifica" | "lettura" }`;
3. con «Salva revisione» l'editor esporta il .docx e manda `{ type: "salva", file, nome }` **solo** all'origine che ha aperto il documento;
4. il portale risponde `{ type: "salvato" }` oppure `{ type: "errore", messaggio }`;
5. l'editor manda anche `aperto`, `modificato` (alla prima modifica dopo l'apertura o dopo un salvataggio, compreso un commento appena scritto) e `chiudi`;
6. il portale può mandare `{ type: "salva-ora" }`: vale come «Salva revisione».

Le modifiche non salvate le conoscono tutti e due. Con `versione: 2` chiede conferma il portale prima di chiudere; con un portale più vecchio, che chiude e basta, chiede l'editor. Prima di preparare il file i commenti scritti e non confermati si confermano da soli.

Se il file non si apre l'editor manda `{ type: "errore", messaggio }` al posto di `aperto`. Vale anche per un .docx con il testo tagliato a metà, che SuperDoc aprirebbe mostrandone solo la prima parte (`tagliato` in `src/superdoc.ts`).

## Accanto alla tesi: mostrare un punto

Il portale tiene l'editor a fianco delle schede della tesi (`apri` con `accanto: true`: spariscono «Chiudi» e la frase in fondo, i comandi stanno su una riga, e stringendo o allargando il riquadro resta in vista il punto che si leggeva). Un clic su una fonte, una nota o un consiglio manda `{ type: "mostra", id, frase, titolo }`; l'editor porta lì la pagina, evidenzia il punto e risponde `{ type: "mostrato", id, esito: "trovato" | "pezzo" | "assente" }`, senza testo della tesi.

- Ordine di ricerca (`src/mostra.ts`): la nota con quel numero e quel testo («12 Ivi, p. 4»); la frase intera nel corpo; la nota che la contiene tutta; un suo pezzo di sei parole, o di tre se il capoverso è quello appena corretto (`ritoccato`: restano almeno tre parole su cinque); la nota con quel testo e il numero più vicino. Il testo di una casella (le didascalie accanto alle figure) il motore lo trova ma non lo mostra: si passa al punto successivo, e se non c'è altro la risposta è `assente`. Fra più punti uguali non si va mai all'indice; con `titolo: true` si va al titolo del capitolo.
- `frase`: al massimo 600 caratteri, cercata alla lettera, mai come espressione regolare. Vale solo dalla finestra e dall'origine che hanno aperto il file.
- L'evidenza è solo sullo schermo: non entra nel file, non fa partire `modificato`, se ne va al primo clic nel testo.
- Se il riquadro è stretto all'apertura (fino a 640 px) la tesi va a capo da sé e le note si leggono soltanto. Quando si allarga fino a 740 px l'editor la riapre in pagina, con le correzioni fatte e nello stesso punto (`toPage` in `src/main.ts`), e le note si correggono. Senza correzioni riparte dal file arrivato: salvato, resta identico.
- `mostra: true` nel messaggio «pronto» dice al portale che l'editor lo sa fare. Un portale che non lo conosce lo ignora; un portale nuovo con un editor vecchio resta al lettore di prima.

## Sola lettura

Con `modo: "lettura"` il portale mostra la tesi impaginata, con i commenti e le modifiche che ci sono già, senza poterla cambiare: restano la pagina intera (anche sul telefono), «A−», «A+» e il collegamento al codice, che la licenza richiede. Non si scrive, non si risponde ai commenti, non si accettano modifiche e non parte nessun `modificato` o `salva`. `lettura: true` nel messaggio «pronto» dice al portale che l'editor lo sa fare: uno più vecchio aprirebbe la tesi da correggere. Un portale che non conosce il campo lo ignora e continua a correggere come prima.

## Testi in italiano

SuperDoc accetta una lingua nuova con `locale` e `translations`: i testi sono in `src/italiano.ts`. Dopo un aggiornamento un test elenca quelli che mancano o che non servono più.

`src/superdoc.ts` toglie dal menu del tasto destro e dalla barra i comandi che a chi corregge non servono. «Commenta» e «Inserisci un link» del menu premono il fumetto a lato e il «Link» della barra. Una sola correzione al codice di SuperDoc, applicata da `vite.config.ts` durante la build: un clic fuori dal riquadro conferma il commento che si sta scrivendo, invece di cancellarlo. Se un aggiornamento cambia quel punto la build si ferma.

## Il file salvato

Chi apre e salva senza toccare nulla deve ritrovare lo stesso documento. `src/esporta.ts` confronta il file preparato da SuperDoc con quello aperto e, nel solo testo dell'XML:

- toglie gli attributi e gli spazi dei nomi di SuperDoc, che Word non conosce;
- lascia indipendenti i commenti che lo erano: le risposte vere, vecchie e nuove, restano risposte;
- ridà alle due copie di un riquadro di testo lo stesso identificativo e la stessa correzione, segnata in tutte e due;
- se la parte dei commenti è nuova, dichiara `mc:Ignorable`.

Se qualcosa va storto parte il file di SuperDoc com'è: una revisione salvata vale più di una ripulita.

## Quello che si scrive e non entra

Con SuperDoc 2.23.0 una correzione accanto a un'immagine con il testo intorno poteva sparire: dopo ogni lettera il motore ricalcolava l'impaginazione per decine di secondi e intanto rifiutava i clic. Dalla 2.33.0 entra subito. Resta un avviso (`src/battitura.ts`): compare se si scrive e dopo 8 secondi il documento non è cambiato, e sparisce alla prima modifica che entra.

Le pagine sullo schermo le compone SuperDoc e possono andare a capo in modo diverso da Word; il file salvato non ne risente. Lo dice una riga in fondo.

## Andare a capo dopo aver cambiato il carattere

In SuperDoc 2.43.1, se si mette in grassetto una parola e poi si va a capo più indietro nello stesso capoverso, il grassetto si allarga a tutto il testo in mezzo, anche nel file. Succede solo finché il documento resta aperto. `src/acapo.ts` riconosce il caso dal registro delle modifiche (`doc.changes`); allora `src/main.ts` esporta il documento, lo riapre nello stesso punto e va a capo lì. Con una tesi vera dura una decina di secondi, poi il docente clicca dove vuole continuare; «Annulla» non torna a prima della riapertura. Se intanto si è scritto qualcosa compare l'avviso.

## Incollare

Con SuperDoc 2.43.1 il capoverso dello studente in cui si incollava prendeva margini, interlinea e allineamento del testo incollato. `src/incolla.ts` tiene solo le parole, il corsivo, il grassetto e il sottolineato e incolla un capoverso alla volta, con un Invio in mezzo: il testo nuovo prende l'aspetto della tesi. Vale per Ctrl+V e per «Incolla» del tasto destro. Un pezzo copiato dalla tesi stessa resta a SuperDoc, che conserva anche le note.

## Aggiornare SuperDoc

La versione è fissata in `package.json`. Prima di cambiarla vanno provati con file veri: aprire e salvare senza modifiche (le parti del .docx devono restare identiche), una correzione accanto a un'immagine, un commento dopo una nota, una risposta, una parola in grassetto con un Invio prima, due capoversi incollati a metà di un altro, la vista del telefono. Fra la 2.30 e la 2.37 quella vista non manda a capo il testo.

## Telefono

Sotto i 640 px il testo va a capo da sé (`layout: "web"`) ed è grande; «A−» e «A+» lo cambiano. In questa vista SuperDoc non apre quello che si tocca e non mostra le note: lo fa `src/telefono.ts`; i colori di revisioni e commenti sono in `src/style.css`. Il file salvato non cambia.

I messaggi accettati arrivano solo dalle origini del portale (`src/protocol.ts`), più quelle in `VITE_PORTAL_ORIGINS` al momento della build. `vercel.json` limita chi può incorniciare la pagina.

## Sviluppo

```bash
npm ci
npm test
npm run dev
npm run build
```
