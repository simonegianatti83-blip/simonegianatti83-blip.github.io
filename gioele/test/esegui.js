/* =====================================================================
   Prove automatiche dell'app Gioele
   Avvia un piccolo server sulla cartella del sito, esegue ogni prova in un
   browser (Chromium, iPhone/iPad/computer simulati, Google simulato) e
   controlla che non ci siano errori e che i risultati attesi compaiano.

   Uso:   cd gioele/test && npm install && npx playwright install chromium && node esegui.js
          node esegui.js peso notte        (solo alcune prove)
   ===================================================================== */
"use strict";
const http = require("http"), fs = require("fs"), path = require("path"), os = require("os");
const { spawn } = require("child_process");

const RADICE = path.resolve(__dirname, "../..");   // cartella del sito (simonegianatti83-blip.github.io)
const PORTA = 8765;
const TIPI = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".webmanifest": "application/manifest+json",
  ".png": "image/png", ".jpg": "image/jpeg", ".pdf": "application/pdf", ".gz": "application/gzip", ".css": "text/css", ".txt": "text/plain" };

/* risultato atteso nell'uscita di ogni prova (oltre a "nessun errore") */
const PROVE = {
  "documenti-lettura": ['"cat":"esami"', '"cat":"dimissione"', '"cat":"ps"', "Immacolata Concezione", "Ferie natalizie", "PDF pronto"],
  "documenti-personali": ["categoria=tessera", "RSSGLE24C14I829W", "categoria=nascita", "data=2024-03-20"],
  "crescita": ["peso nascita 3,3464 kg: 50°", "peso 12 mesi 9,6479 (atteso 50°): 50°", "testa nascita 34,46 (50°): 50°"],
  "salute": ["esa1: ✓", "bil1: ✓", "dose precompilata: 2,5 ml", "avviso: ⚠️", "Importo letto: 11,40", "pdf emergenze nel visualizzatore: true", "PDF pronto"],
  "pannolini": ["avviso feci chiare: Feci molto chiare", "dettagli cacca nascosti con sola pipì: true", '"pipi":1,"cacca":1', "cacca 30 ore fa: ok48 | ok, entro le 48 ore", "cacca 50 ore fa: allarme | nessuna cacca da più di 48 ore"],
  "pasti-seni": ["campo ora di fine presente: 0", "seno entrambi sx 12 dx 15 primo dx fine 09:27", "seno sx sx 20 dx null primo - fine 13:30", "seno dx sx null dx 18 primo - fine 00:08", "Totale: 27 minuti (sinistro 12′ + destro 15′)", "riaperta: sx 12 dx 15", "cronometro: sx 8 dx 12 | primo dx"],
  "moduli-errori": ["campo evidenziato: minSx", "messaggio visibile: true", "scritto 55: 55", "3) dopo Invio foglio aperto: true", "4) dopo Salva foglio aperto: false", "campo: minSx"],
  "peso": ["+80 g", "rispetto al 24 nov 2026", "−4,6%", "calo oltre il 10%"],
  "notte-sonno-faceid": ["pipì con un tocco: 1", "dopo Annulla: 0", "sonno: true", "notte chiusa, tema ripristinato: true", "link #azione=cacca: true", "sbloccata con Face ID: true", "codice sbagliato: Codice sbagliato", "sbloccata con codice: true"],
  "backup": ["1) backup dopo il collegamento: [ 'gioele-backup-", "seconda sincronizzazione (nessun nuovo backup): 1", "token scaduto, stato: serve-accesso"],
  "allegati-rete": ["vecchio file convertito: FOTO-DI-PROVA", "1) rete caduta, stato: ok | avviso: 1 file non ancora caricati", "foto su Drive: false", "2) dopo il nuovo tentativo, stato: ok | foto su Drive: true", "contenuto su Drive: FOTO-DI-PROVA", "accesso ancora valido: true"],
  "sync-tre-persone": ['Silvia vede: {"misure":1', '"sola":true', "scritture della nonna: nessuna", "Simone vede la febbre di Silvia: 1"],
  "calendario-import": ["2a sinc. (niente doppioni): 2 visite", "titolo evento U1: Visita oculistica Gioele", "annullata", "López: pediatra | medico: Dr.ssa Lopez Rios Norma Beatriz", "senza accesso, consultorio importato? false", "dopo il primo tocco: accesso true | consultorio: ", "riga in Visite: true"],
  "calendario-pasti": ["1) pasto segnato:", "2) dopo la correzione: [ 'E", "10:30-10:55", "visite importate per errore dal calendario: 0"],
  "calendario-vitd": ["✅ Vitamina D a Gioele – assunta", "modifiche in più alla sinc. successiva: 0", "visite importate per errore: 0"],
  "tema-pasti": ["Sondrio 28 nov alba/tramonto: 7:38 16:39", "a mezzogiorno tema: light", "alle 21 tema: dark", "scelto sempre chiaro alle 21: light chiaro", "scelto sempre scuro: dark", "come il telefono: undefined", "notte chiusa alle 21: dark", "formula: true | seno: true", "numeri leggibili in scuro: true", "intervallo pasti: 240", "vecchio 3h30 salvato → ora: 240"],
  "grafici": ["legenda: true", "tocco sulla barra di oggi: 📍", "🍼 1 biberon = 60 ml", "foglio aperto: false", "grande aperto: true", "spiegazione: true", "tocco nel grande: true", "crescita punto: 📍", "kg ·", "febbre punto: 📍", "38,3° (febbre) · tosse", "febbre grande: Temperatura (ultimi 14 giorni)"],
  "misure": ["1) dopo stessa data (aggiorna): 2026-11-22 3.45 - | 2026-11-26 3.32 35", "2) doppione: 2026-11-22 3.45 - | 2026-11-26 3.32 35 | 2026-11-26 3.9 -", "avviso: true", "domanda: Eliminare la misura del", "3) dopo il cestino: 2026-11-22 3.45 - | 2026-11-26 3.32 35 | avviso sparito: true | foglio aperto: false"],
  "resoconto": ["periodo proposto: Dall'ultima visita", "box: ✅ PDF pronto", "nel PDF \"Resoconto pasti e pannolini\": true", "nel PDF \"Allattamento al seno\": true", "nel PDF \"sinistro 25 min, destro 12 min\": true", "nel PDF \"Latte artificiale (formula)\": true", "nel PDF \"100 ml in tutto\": true", "nel PDF \"Latte materno tirato\": true", "nel PDF \"Giallo senape: 1\": true", "nel PDF \"Morbida / grumosa: 1\": true", "nel PDF \"Rigurgita dopo la poppata serale\": true", "nel PDF \"Dettaglio in ordine di ora\": true", "nel PDF \"Seno + Formula\": true", "nel PDF \"iniziato dal destro\": true", "nel PDF \"Silvia\": true", "nome file: true", "pulsante nella visita: 1"],
  "blocco": ["foglio: Più voci insieme | righe iniziali: 1", "ora proposta per la nuova riga: 01:10", "Da salvare: 2 pasti e 2 pannolini", "errore: ⚠️ Riga 4: spunta pipì, cacca o entrambe | campo evidenziato: true", "bozza ripresa, righe: 4", "Salvati 2 pasti e 2 pannolini", "foglio aperto: false", "pasti: 01:10 entrambi sx12 dx8 fine01:30 ml30 artificiale Simone | 05:00 - sx0 dx0 fine- ml60 artificiale Simone", "pannolini: 01:30 pipi1 cacca1 senape | 05:20 pipi1 cacca0 -", "bozza cancellata: true", "doppione: ✅ Salvati 0 pasti e 0 pannolini · 1 già presenti, non ripetuti"],
  "calendario-voci": ["dal calendario pasti: 03:00 entrambi sx12 dx8 ml0 | 04:00 - sx0 dx0 ml60 | 10:00 dx sx0 dx20 ml0","dal calendario pann: 01:00 pipi1 cacca0 - | 02:00 pipi0 cacca1 verde","dal calendario dosi: 05:00 Vitamina D","dal calendario febbre: 06:00 38.2","dal calendario misure: oggi 3.52","dal calendario sonno: 07:00-09:30","dal calendario visite: pediatra","dal calendario","evento M3 riscritto: 🤱 Gioele","collegato: pasto","evento M1 riscritto: 💧 Gioele – pipì","2a sinc. uguale: true","pannolino dell'app nel calendario: 💩 Gioele – pipì e cacca giallo senape 12:00","spostato nel calendario → app: 12:40","dopo spostamento e cancellazione: 03:15 entrambi sx12 dx8 ml0 | 10:00 dx sx0 dx20 ml0"],
  "giornata": ["home: tasto Pasto 0 | Pannolino 0 | Notte 0 | luna in alto nascosta true","home diario: true","oggi: cacca true pipi true pasti false chi Simone | avviso pasti: true","dopo ritocco: cacca true pipi true pasti null chi Simone","sezione: ✅ Giornata | niente modulo pasti: true","nota: cacca true pipi true pasti null chi Simone nota Un po' di rigurgito","due giorni senza cacca regolare → avviso: true","PDF: diario true | nota true | senza sezioni vuote true","dettagliata: modulo pasti true","di nuovo semplice: true"],
  "home-smart": ["scheda Gioele: true","da fare: domani true | visita passata true | luogo true","home: tasto Dorme nascosto true","sezioni: pasti,crescita,farmaci,febbre,vaccini,bilanci,tappe,screening,pratiche","screening fatti e 5 mesi: pasti,crescita,farmaci,febbre,vaccini,bilanci,tappe","con Altre: pasti,crescita,farmaci,febbre,vaccini,bilanci,tappe,sonno,screening,pratiche","Altro ha la scheda: true"],
  "ostetrica": ["tipo: ostetrica | luogo: A domicilio | medico: Ostetrica", "elenco medici con ostetrica: true", "foglio chiuso: true", "consultorio luogo: Consultorio familiare", "elenco visite: true", "dal calendario: ostetrica,consultorio,pediatra", "voci ostetrica/consultorio 2, PDF pronto: true"],
  "esplora-tutto": ["ERRORI: nessuno"],
  "visualizzatore": ["foglio aperto: true", "pagine disegnate: 1", "immagine mostrata 1", "riepilogo nel visualizzatore: pagine 1"],
  "offline": ["offline, apro l'app → titolo: Gioele – Salute", "rete lentissima: app aperta in"],
  "desktop": ["telefono: barra in basso = true", "barra laterale = 236px", "larghezza 810: barra in basso", "larghezza 1080: barra laterale"]
};

function server() {
  return http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (p.endsWith("/")) p += "index.html";
    const f = path.join(RADICE, p);
    if (!f.startsWith(RADICE)) { res.writeHead(403); return res.end(); }
    fs.readFile(f, (err, dati) => {
      if (err) { res.writeHead(404); return res.end("non trovato"); }
      res.writeHead(200, { "Content-Type": TIPI[path.extname(f)] || "application/octet-stream", "Cache-Control": "no-store" });
      res.end(dati);
    });
  }).listen(PORTA);
}

function esegui(nome, cartella) {
  return new Promise(ok => {
    const t0 = Date.now(); let uscita = "";
    const pr = spawn(process.execPath, [path.join(__dirname, nome + ".js")], { cwd: cartella, env: { ...process.env, NODE_PATH: [path.join(__dirname, "node_modules"), process.env.NODE_PATH].filter(Boolean).join(path.delimiter) } });
    const stop = setTimeout(() => { uscita += "\nTEMPO SCADUTO"; pr.kill("SIGKILL"); }, 300000);
    pr.stdout.on("data", d => uscita += d); pr.stderr.on("data", d => uscita += d);
    pr.on("close", codice => { clearTimeout(stop); ok({ codice, uscita, secondi: ((Date.now() - t0) / 1000).toFixed(0) }); });
  });
}

(async () => {
  const scelte = process.argv.slice(2);
  const nomi = Object.keys(PROVE).filter(n => !scelte.length || scelte.some(s => n.includes(s)));
  const srv = server();
  /* ogni prova lavora in una cartella temporanea con una copia dei documenti di prova */
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "gioele-prove-"));
  for (const f of fs.readdirSync(path.join(__dirname, "documenti"))) fs.copyFileSync(path.join(__dirname, "documenti", f), path.join(tmp, f));
  let falliti = 0;
  for (const n of nomi) {
    const r = await esegui(n, tmp);
    const problemi = [];
    if (r.codice !== 0) problemi.push("uscita con codice " + r.codice);
    if (/TimeoutError|TEMPO SCADUTO|ReferenceError|TypeError/.test(r.uscita)) problemi.push("errore o tempo scaduto");
    for (const m of r.uscita.matchAll(/errori: (\[[^\n]*)/g)) if (!/^\[\s*\](\s*\[\s*\])?\s*$/.test(m[1])) problemi.push("errori nella pagina: " + m[1].slice(0, 200));
    for (const atteso of PROVE[n]) if (!r.uscita.includes(atteso)) problemi.push("manca: " + atteso);
    if (problemi.length) { falliti++; console.log(`✗ ${n} (${r.secondi}s)\n   - ${problemi.join("\n   - ")}\n--- uscita ---\n${r.uscita.slice(-3000)}\n--------------`); }
    else console.log(`✓ ${n} (${r.secondi}s)`);
  }
  srv.close();
  console.log(`\n${nomi.length - falliti} prove superate su ${nomi.length}`);
  process.exit(falliti ? 1 : 0);
})();
