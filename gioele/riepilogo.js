/* =====================================================================
   Gioele – RIEPILOGO SANITARIO IN PDF (per pediatra e medici)
   Anamnesi + cronologia dalla nascita: ricoveri, pronto soccorso,
   visite specialistiche, esami di laboratorio (con valori fuori norma
   e andamento), esami strumentali, vaccinazioni, visite dal pediatra.
   Facoltativo: copia dei documenti in fondo, come allegati numerati.
   ===================================================================== */
"use strict";

function caricaPdfLib() {
  if (window.PDFLib) return Promise.resolve(window.PDFLib);
  return caricaScript("../pdf-lib.min.js").then(() => window.PDFLib);
}

/* i caratteri standard del PDF non hanno emoji e alcuni simboli */
const EXTRA_WINANSI = "€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ";
function pdfTesto(s) {
  return String(s ?? "")
    .replace(/[−‐‑]/g, "-").replace(/[′]/g, "'").replace(/≥/g, ">=").replace(/≤/g, "<=").replace(/→/g, "->").replace(/↑/g, "(alto)").replace(/↓/g, "(basso)")
    .replace(/÷/g, "-").replace(/\t/g, " ").replace(/\r/g, "")
    .replace(/[^\n\x20-\x7E\xA0-\xFF€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]/g, "")
    .replace(/ {2,}/g, " ");
}
const dIt = iso => { if (!iso) return ""; const [a, m, g] = iso.split("-"); return `${g}/${m}/${a}`; };

class Scrittore {
  constructor(pdf, lib, font, fontB) {
    this.pdf = pdf; this.lib = lib; this.f = font; this.fb = fontB;
    this.W = 595.28; this.H = 841.89; this.M = 46;
    this.col = { brand: lib.rgb(0.055, 0.455, 0.43), ink: lib.rgb(0.1, 0.16, 0.15), muted: lib.rgb(0.38, 0.45, 0.44), bad: lib.rgb(0.7, 0.12, 0.1), line: lib.rgb(0.82, 0.87, 0.86), soft: lib.rgb(0.93, 0.96, 0.955) };
    this.pagine = []; this.nuovaPagina();
  }
  nuovaPagina() { this.p = this.pdf.addPage([this.W, this.H]); this.pagine.push(this.p); this.y = this.H - this.M; }
  spazio(h) { if (this.y - h < this.M + 18) { this.nuovaPagina(); return true; } return false; }
  larghezza(t, size, font) { return font.widthOfTextAtSize(t, size); }
  spezza(testo, size, font, L) {
    const out = [];
    for (const par of pdfTesto(testo).split("\n")) {
      let riga = "";
      for (let parola of par.split(" ")) {
        while (this.larghezza(parola, size, font) > L) {   // parole lunghissime
          let n = parola.length; while (n > 1 && this.larghezza(parola.slice(0, n), size, font) > L) n--;
          if (riga) { out.push(riga); riga = ""; }
          out.push(parola.slice(0, n)); parola = parola.slice(n);
        }
        const prova = riga ? riga + " " + parola : parola;
        if (this.larghezza(prova, size, font) > L && riga) { out.push(riga); riga = parola; } else riga = prova;
      }
      out.push(riga);
    }
    return out;
  }
  testo(t, { size = 9.5, bold = false, color, indent = 0, gap = 2.6, larg } = {}) {
    if (!t) return;
    const font = bold ? this.fb : this.f, L = larg || this.W - 2 * this.M - indent;
    for (const r of this.spezza(t, size, font, L)) {
      this.spazio(size + gap); this.y -= size;
      if (r) this.p.drawText(r, { x: this.M + indent, y: this.y, size, font, color: color || this.col.ink });
      this.y -= gap;
    }
  }
  campo(etichetta, valore) {
    if (!valore) return;
    const font = this.fb, size = 9.5, w = 118;
    const righe = this.spezza(valore, size, this.f, this.W - 2 * this.M - w);
    this.spazio(size + 3);
    this.p.drawText(pdfTesto(etichetta), { x: this.M, y: this.y - size, size: 8.5, font, color: this.col.muted });
    for (const r of righe) { this.spazio(size + 3); this.y -= size; this.p.drawText(r, { x: this.M + w, y: this.y, size, font: this.f, color: this.col.ink }); this.y -= 3; }
  }
  async immagine(png, larg) {
    const img = await this.pdf.embedPng(png), k = larg / img.width, h = img.height * k;
    this.spazio(h + 6); this.y -= h;
    this.p.drawImage(img, { x: this.M, y: this.y, width: larg, height: h }); this.y -= 6;
  }
  titolo(t, sotto) {
    this.spazio(60); this.y -= 14;
    this.p.drawText(pdfTesto(t), { x: this.M, y: this.y - 12, size: 12.5, font: this.fb, color: this.col.brand });
    this.y -= 17;
    this.p.drawLine({ start: { x: this.M, y: this.y }, end: { x: this.W - this.M, y: this.y }, thickness: 0.8, color: this.col.brand });
    this.y -= 7;
    if (sotto) this.testo(sotto, { size: 8.5, color: this.col.muted });
  }
  /* tabella: colonne [{t, w}] (w in frazioni), righe di celle (stringa o {t, bold, color}) */
  tabella(colonne, righe) {
    const L = this.W - 2 * this.M, size = 8.8, pad = 4;
    const xs = []; let x = this.M; for (const c of colonne) { xs.push(x); x += c.w * L; }
    const intest = () => {
      const h = size + pad * 2;
      this.spazio(h + 20);
      this.p.drawRectangle({ x: this.M, y: this.y - h, width: L, height: h, color: this.col.soft });
      colonne.forEach((c, i) => this.p.drawText(pdfTesto(c.t), { x: xs[i] + pad, y: this.y - h + pad + 1.5, size: 8, font: this.fb, color: this.col.muted }));
      this.y -= h;
    };
    intest();
    for (const r of righe) {
      const celle = r.map((c, i) => {
        const o = typeof c === "object" && c ? c : { t: c };
        return { ...o, righe: this.spezza(o.t || "", size, o.bold ? this.fb : this.f, colonne[i].w * L - pad * 2) };
      });
      const h = Math.max(...celle.map(c => c.righe.length)) * (size + 2.4) + pad * 2 - 2;
      if (this.spazio(h)) intest();
      celle.forEach((c, i) => c.righe.forEach((riga, k) => riga && this.p.drawText(riga, {
        x: xs[i] + pad, y: this.y - pad - size - k * (size + 2.4) + 1.5, size, font: c.bold ? this.fb : this.f, color: c.color || this.col.ink })));
      this.y -= h;
      this.p.drawLine({ start: { x: this.M, y: this.y }, end: { x: this.W - this.M, y: this.y }, thickness: 0.4, color: this.col.line });
    }
    this.y -= 4;
  }
}

async function svgInPng(svg, w, h) {
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" })), img = new Image();
  await new Promise((ok, ko) => { img.onload = ok; img.onerror = () => ko(new Error("grafico")); img.src = url; });
  const c = document.createElement("canvas"); c.width = w * 2; c.height = h * 2;
  const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
  URL.revokeObjectURL(url);
  return new Uint8Array(await (await new Promise(r => c.toBlob(r, "image/png"))).arrayBuffer());
}
/* ---------- raccolta dei dati per sezione ---------- */
function datiRiepilogo(daISO) {
  const oggi = oggiISO();
  const nelPeriodo = x => (x.data || "") >= daISO && (x.data || "") <= oggi;
  const visite = visiteAttive().filter(v => v.stato !== "annullata" && nelPeriodo(v)).sort((a, b) => (a.data + (a.ora || "")).localeCompare(b.data + (b.ora || "")));
  const docs = docSanitari().filter(d => !d.data || nelPeriodo(d)).sort((a, b) => (a.data || "").localeCompare(b.data || ""));
  const docsDi = v => docs.filter(d => d.visitaId === v.id);
  const vis = t => visite.filter(v => t.includes(v.tipo));
  const sciolti = cats => docs.filter(d => cats.includes(d.categoria) && !visite.some(v => v.id === d.visitaId && ["ps", "ricovero", "ospedale", "specialista"].includes(v.tipo)));
  const prossime = visiteAttive().filter(v => v.stato !== "annullata" && v.data > oggi).sort((a, b) => a.data.localeCompare(b.data)).slice(0, 6);
  return {
    ricoveri: [...vis(["ps", "ricovero", "ospedale"]).map(v => ({ v })), ...sciolti(["ps", "dimissione"]).map(d => ({ d }))],
    specialisti: [...vis(["specialista"]).map(v => ({ v })), ...sciolti(["visita"]).map(d => ({ d }))],
    laboratorio: docs.filter(d => d.categoria === "esami"),
    labSenzaDoc: vis(["esami"]).filter(v => !docsDi(v).some(d => ["esami", "imaging"].includes(d.categoria))),
    imaging: docs.filter(d => d.categoria === "imaging"),
    vaccini: [...vis(["vaccino"]).map(v => ({ v })), ...docs.filter(d => d.categoria === "vaccini" && !visite.some(v => v.id === d.visitaId && v.tipo === "vaccino")).map(d => ({ d }))],
    pediatra: vis(["pediatra", "bilancio"]),
    nascita: vis(["ostetrica", "consultorio"]),
    altri: vis(["altro"]),
    docs, docsDi, prossime
  };
}
const ordina = l => l.sort((a, b) => ((a.v || a.d).data || "").localeCompare((b.v || b.d).data || ""));
function quando(x) { return x.dataFine ? `dal ${dIt(x.data)}\nal ${dIt(x.dataFine)}` : dIt(x.data); }

/* ---------- creazione del PDF ---------- */
async function creaRiepilogoPdf({ da, allegati, note, avanzamento }) {
  const lib = await caricaPdfLib();
  const pdf = await lib.PDFDocument.create();
  pdf.setTitle("Riepilogo sanitario – Gioele"); pdf.setAuthor("Genitori di Gioele"); pdf.setCreator("App Gioele");
  const f = await pdf.embedFont(lib.StandardFonts.Helvetica), fb = await pdf.embedFont(lib.StandardFonts.HelveticaBold);
  const w = new Scrittore(pdf, lib, f, fb);
  const p = S.profilo, R = datiRiepilogo(da);
  const numAllegato = new Map();   // doc.id -> n
  if (allegati) R.docs.filter(d => (d.files || []).length).forEach((d, i) => numAllegato.set(d.id, i + 1));
  const rifDoc = d => numAllegato.has(d.id) ? ` [All. ${numAllegato.get(d.id)}]` : "";
  const elencoDoc = l => l.length ? "Documenti: " + l.map(d => d.titolo + rifDoc(d)).join("; ") : "";

  /* intestazione */
  w.p.drawRectangle({ x: 0, y: w.H - 92, width: w.W, height: 92, color: w.col.brand });
  w.p.drawText("Riepilogo sanitario", { x: w.M, y: w.H - 44, size: 21, font: fb, color: lib.rgb(1, 1, 1) });
  w.p.drawText(pdfTesto(`${p.cognome ? p.nome + " " + p.cognome : "Gioele"}${p.nascita ? " · nato il " + dIt(p.nascita) + " (" + eta(p.nascita) + ")" : ""}`), { x: w.M, y: w.H - 66, size: 11.5, font: f, color: lib.rgb(1, 1, 1) });
  w.p.drawText(pdfTesto(`Aggiornato al ${dIt(oggiISO())} · periodo ${da <= (p.nascita || da) ? "dalla nascita" : "dal " + dIt(da)} a oggi`), { x: w.M, y: w.H - 82, size: 8.5, font: f, color: lib.rgb(0.85, 0.95, 0.93) });
  w.y = w.H - 108;
  w.testo("Documento compilato dai genitori a partire dai referti in loro possesso. Non sostituisce la documentazione clinica originale" + (allegati ? ", riportata in copia negli allegati." : "."), { size: 8, color: w.col.muted });

  if (note) { w.titolo("Motivo del consulto / note dei genitori"); w.testo(note, { size: 10 }); }
  const domande = typeof domandeAperte === "function" ? domandeAperte() : [];
  if (domande.length) { w.titolo("Domande dei genitori"); for (const d of domande) w.testo("• " + d.testo, { size: 10 }); }

  w.titolo("Dati del bambino");
  w.campo("Nome", [p.nome || "Gioele", p.cognome].filter(Boolean).join(" "));
  w.campo("Data di nascita", p.nascita ? `${dIt(p.nascita)}${p.luogoNascita ? " – " + p.luogoNascita : ""} (età ${eta(p.nascita)})` : "");
  w.campo("Codice fiscale", p.cf);
  const ts = docPersonali().find(d => d.categoria === "tessera" && d.numero && d.numero !== p.cf);
  if (ts) w.campo("Tessera sanitaria", `n. ${ts.numero}${ts.scadenza ? " (scade il " + dIt(ts.scadenza) + ")" : ""}`);
  w.campo("Gruppo sanguigno", p.sangue);
  w.campo("Pediatra di famiglia", `${PEDIATRA.nome} – ${PEDIATRA.studi.map(s => s.indirizzo).join(" / ")}`);
  w.campo("Genitori", p.genitori);

  w.titolo("Anamnesi");
  w.campo("Allergie / intolleranze", p.allergie || "Nessuna nota");
  w.campo("Gravidanza e parto", p.perinatale);
  w.campo("Alla nascita", [p.pesoNascita && "peso " + p.pesoNascita, p.settimane && p.settimane + " settimane", p.apgar && "Apgar " + p.apgar].filter(Boolean).join(" · "));
  w.campo("Patologie / problemi noti", p.patologie);
  w.campo("Interventi chirurgici", p.interventi);
  w.campo("Terapie in corso", p.terapie);
  w.campo("Familiarità", p.familiarita);
  w.campo("Sviluppo / altre note", p.note);
  const ultimi = R.ricoveri.length + R.specialisti.length + R.laboratorio.length + R.imaging.length;
  w.campo("Sintesi", `${R.ricoveri.length} tra ricoveri e accessi in ospedale/PS, ${R.specialisti.length} visite specialistiche, ${R.laboratorio.length} esami di laboratorio, ${R.imaging.length} esami strumentali, ${R.pediatra.length} visite/consulti dal pediatra${ultimi ? "" : ""}.`);

  /* crescita */
  const mis = typeof misureOrd === "function" ? misureOrd().filter(m => m.data >= da) : [];
  if (mis.length && p.nascita) {
    w.titolo("Crescita", "Percentili secondo gli standard di crescita OMS 2006 (maschi).");
    const cel = (m, k) => { if (!m[k]) return "–"; const pc = percentile(k, giorniDiVita(m.data), m[k]); return `${fmt(m[k], k === "peso" ? 2 : 1)}${pc ? "  (" + pc.testo + " perc.)" : ""}`; };
    /* variazione del peso rispetto alla pesata precedente (g e g al giorno) */
    const varPeso = m => {
      if (!m.peso || typeof confrontoPeso !== "function") return "";
      const c = confrontoPeso(m.data, m.peso, m.id); if (!c?.prec) return { t: "–" };
      return { t: `${conSegno(c.diff)} g${c.giorni > 0 ? `\nin ${c.giorni} ${c.giorni === 1 ? "giorno" : "giorni"}\n(${conSegno(c.alGiorno)} g/giorno)` : ""}`, color: c.diff < 0 ? w.col.bad : undefined, bold: c.diff < 0 };
    };
    w.tabella([{ t: "Data", w: .13 }, { t: "Età", w: .14 }, { t: "Peso kg", w: .19 }, { t: "Variazione peso", w: .17 }, { t: "Lunghezza cm", w: .19 }, { t: "Testa cm", w: .18 }],
      mis.map(m => [dIt(m.data), etaAlGiorno(giorniDiVita(m.data)), cel(m, "peso"), varPeso(m) || "", cel(m, "lunghezza"), cel(m, "testa")]));
    /* sintesi: ultimo peso, andamento recente e confronto con la nascita */
    const pesi = mis.filter(m => m.peso);
    if (pesi.length && typeof confrontoPeso === "function") {
      const u = pesi[pesi.length - 1], c = confrontoPeso(u.data, u.peso, u.id), righe = [];
      const kg = v => fmt(v, 3).replace(/0+$/, "").replace(/,$/, "");
      if (c?.prec) righe.push(`Ultimo peso ${kg(u.peso)} kg il ${dIt(u.data)}: ${conSegno(c.diff)} g rispetto al ${dIt(c.prec.data)}${c.giorni > 0 ? ` (${conSegno(c.alGiorno)} g al giorno, circa ${conSegno(c.allaSettimana)} g alla settimana)` : ""}.`);
      const n = pesoNascita();
      if (n && n.id !== u.id) {
        const d = grammi(u.peso) - grammi(n.peso), perc = (u.peso - n.peso) / n.peso * 100, gg = Math.round((parseISO(u.data) - parseISO(n.data)) / 864e5);
        righe.push(`Rispetto al peso di nascita (${kg(n.peso)} kg): ${conSegno(d)} g (${perc >= 0 ? "+" : "-"}${fmt(Math.abs(perc), 1)}%) in ${gg} ${gg === 1 ? "giorno" : "giorni"}${perc < -10 ? " - calo superiore al 10%" : perc < 0 ? " - peso di nascita non ancora recuperato" : " - peso di nascita recuperato"}.`);
        /* minimo raggiunto dopo la nascita (calo fisiologico) */
        const minimo = pesi.filter(m => m.data > n.data).reduce((a, m) => (!a || m.peso < a.peso ? m : a), null);
        if (minimo && minimo.peso < n.peso && minimo.id !== u.id) righe.push(`Peso minimo dopo la nascita: ${kg(minimo.peso)} kg il ${dIt(minimo.data)} (${fmt((minimo.peso - n.peso) / n.peso * 100, 1)}%).`);
      }
      if (righe.length) { w.y -= 2; for (const r of righe) w.testo(r, { size: 9.5 }); w.y -= 4; }
    }
    for (const k of ["peso", "lunghezza", "testa"]) {
      if (!mis.some(m => m[k])) continue;
      try { w.spazio(250); w.testo(IND[k].nome + " sulle curve OMS (3°-97° percentile)", { size: 9, bold: true }); await w.immagine(await svgInPng(graficoCrescita(k, { larg: 640, alt: 260, perStampa: true }), 640, 260), w.W - 2 * w.M); }
      catch (e) { console.warn(e); }
    }
  }
  /* screening neonatali */
  const scr = typeof SCREENING === "undefined" ? [] : SCREENING.filter(x => stato(x.k)?.esito);
  if (scr.length) {
    w.titolo("Screening neonatali");
    w.tabella([{ t: "Screening", w: .4 }, { t: "Data", w: .14 }, { t: "Esito / note", w: .46 }], scr.map(x => { const c = stato(x.k); return [x.nome, dIt(c.fatto), { t: [ESITI[c.esito], c.note].filter(Boolean).join("\n"), color: c.esito === "ricontrollo" ? w.col.bad : undefined }]; }));
  }

  /* ricoveri e PS */
  if (R.ricoveri.length) {
    w.titolo("Ricoveri e accessi al Pronto Soccorso", "In ordine cronologico.");
    w.tabella([{ t: "Data", w: .14 }, { t: "Tipo / struttura", w: .3 }, { t: "Motivo, diagnosi ed esito", w: .56 }], ordina(R.ricoveri).map(({ v, d }) => {
      if (v) return [quando(v), { t: `${{ ps: "Pronto soccorso", ricovero: "Ricovero", ospedale: "Ospedale" }[v.tipo]}\n${v.luogo || ""}${v.medico ? "\n" + v.medico : ""}`, bold: false },
        [v.motivo && "Motivo: " + v.motivo, v.esito && "Esito: " + v.esito, v.note, elencoDoc(R.docsDi(v))].filter(Boolean).join("\n")];
      const a = d.analisi || {};
      return [quando({ data: d.data, dataFine: a.dataFine }), `${d.categoria === "ps" ? "Pronto soccorso" : "Ricovero"}\n${d.struttura || a.struttura || ""}${a.reparto ? "\n" + a.reparto : ""}`,
        [a.motivo && "Motivo: " + a.motivo, a.diagnosi && "Diagnosi: " + a.diagnosi, a.codicePS && "Codice triage: " + a.codicePS, d.note, "Documento: " + d.titolo + rifDoc(d)].filter(Boolean).join("\n")];
    }));
  }

  /* visite specialistiche */
  if (R.specialisti.length) {
    w.titolo("Visite specialistiche");
    w.tabella([{ t: "Data", w: .14 }, { t: "Specialista", w: .3 }, { t: "Motivo, conclusioni e indicazioni", w: .56 }], ordina(R.specialisti).map(({ v, d }) => {
      if (v) return [dIt(v.data), `${v.medico || "—"}${v.luogo ? "\n" + v.luogo : ""}`, [v.motivo && "Motivo: " + v.motivo, v.esito && "Esito: " + v.esito, v.note, elencoDoc(R.docsDi(v))].filter(Boolean).join("\n")];
      const a = d.analisi || {};
      return [dIt(d.data), `${a.specialita || d.titolo}${d.struttura ? "\n" + d.struttura : ""}`, [a.motivo && "Motivo: " + a.motivo, a.diagnosi && "Conclusioni: " + a.diagnosi, d.note, "Documento: " + d.titolo + rifDoc(d)].filter(Boolean).join("\n")];
    }));
  }

  /* laboratorio */
  if (R.laboratorio.length || R.labSenzaDoc.length) {
    w.titolo("Esami di laboratorio", "Valori letti automaticamente dai referti: in rosso quelli fuori dall'intervallo di riferimento del laboratorio. Fa fede il referto originale.");
    const righe = [
      ...R.laboratorio.map(d => {
        const e = d.analisi?.esami || [], fuori = e.filter(x => x.fuori);
        const txt = !e.length ? (d.note || "Valori non letti automaticamente: vedere il referto.")
          : fuori.length ? "Fuori norma: " + fuori.map(x => `${x.nome} ${x.cmp || ""}${x.valore}${x.unita ? " " + x.unita : ""} (rif. ${x.rif})`).join("; ")
          : `Tutti i ${e.length} valori letti sono nei limiti di riferimento.`;
        return { data: d.data, r: [dIt(d.data), `${d.titolo}${d.struttura ? "\n" + d.struttura : ""}${rifDoc(d)}`, { t: txt + (e.length && d.note ? "\n" + d.note : ""), color: fuori.length ? w.col.bad : undefined }] };
      }),
      ...R.labSenzaDoc.map(v => ({ data: v.data, r: [dIt(v.data), v.luogo || v.medico || "Esami", [v.motivo, v.esito].filter(Boolean).join("\n") || "Referto non caricato"] }))
    ].sort((a, b) => (a.data || "").localeCompare(b.data || ""));
    w.tabella([{ t: "Data", w: .14 }, { t: "Esame / laboratorio", w: .3 }, { t: "Risultati", w: .56 }], righe.map(x => x.r));

    /* andamento dei parametri ripetuti */
    const serie = new Map();
    for (const d of R.laboratorio) for (const x of d.analisi?.esami || []) {
      const k = x.nome.toLowerCase().replace(/\s+/g, " ").replace(/[^a-zà-ú0-9 %#]/g, "").trim();
      if (!serie.has(k)) serie.set(k, { nome: x.nome, unita: x.unita, rif: x.rif, v: [] });
      serie.get(k).v.push({ data: d.data, valore: (x.cmp || "") + x.valore, fuori: x.fuori });
    }
    const ripetuti = [...serie.values()].filter(s => s.v.length >= 2);
    if (ripetuti.length) {
      const date = [...new Set(ripetuti.flatMap(s => s.v.map(x => x.data)))].sort().slice(-5);
      w.y -= 6; w.testo("Andamento dei parametri ripetuti (ultimi " + date.length + " prelievi; * = fuori norma)", { size: 9.5, bold: true });
      const wd = .62 / date.length;
      w.tabella([{ t: "Parametro (unità, rif.)", w: .38 }, ...date.map(d => ({ t: dIt(d), w: wd }))],
        ripetuti.slice(0, 40).map(s => [`${s.nome}${s.unita ? " (" + s.unita + ")" : ""}${s.rif ? "\nrif. " + s.rif : ""}`,
          ...date.map(dt => { const x = s.v.find(y => y.data === dt); return x ? { t: x.valore + (x.fuori ? " *" : ""), bold: x.fuori, color: x.fuori ? w.col.bad : undefined } : "–"; })]));
    }
  }

  /* imaging */
  if (R.imaging.length) {
    w.titolo("Esami strumentali (ecografie, radiografie, ECG…)");
    w.tabella([{ t: "Data", w: .14 }, { t: "Esame / struttura", w: .3 }, { t: "Conclusioni", w: .56 }],
      R.imaging.map(d => [dIt(d.data), `${d.titolo}${d.struttura ? "\n" + d.struttura : ""}${rifDoc(d)}`, [d.analisi?.diagnosi, d.note].filter(Boolean).join("\n") || "Vedere il referto."]));
  }

  /* vaccini */
  const vacCal = typeof VACCINI === "undefined" ? [] : VACCINI.filter(x => stato(x.k)?.fatto).map(x => ({ data: stato(x.k).fatto, r: [dIt(stato(x.k).fatto), x.nome, [stato(x.k).prodotto, stato(x.k).note].filter(Boolean).join("\n")] }));
  if (R.vaccini.length || vacCal.length) {
    w.titolo("Vaccinazioni");
    const righeV = [...vacCal, ...R.vaccini.map(({ v, d }) => v
      ? { data: v.data, r: [dIt(v.data), v.motivo || "Vaccinazione", [v.luogo, v.esito, v.note, elencoDoc(R.docsDi(v))].filter(Boolean).join("\n")] }
      : { data: d.data, r: [dIt(d.data), (d.analisi?.vaccini || []).join(", ") || d.titolo, [d.note, "Documento: " + d.titolo + rifDoc(d)].filter(Boolean).join("\n")] })]
      .sort((a, b) => (a.data || "").localeCompare(b.data || ""));
    w.tabella([{ t: "Data", w: .14 }, { t: "Vaccinazione", w: .4 }, { t: "Note", w: .46 }], righeV.map(x => x.r));
  }

  /* pediatra */
  if (R.pediatra.length) {
    w.titolo("Visite, bilanci di salute e consulti dal pediatra");
    w.tabella([{ t: "Data", w: .14 }, { t: "Tipo", w: .22 }, { t: "Motivo ed esito", w: .64 }], R.pediatra.map(v => [dIt(v.data),
      v.tipo === "bilancio" ? "Bilancio di salute" : /telefon/i.test(v.luogo || "") ? "Consulto telefonico" : "Visita",
      [v.motivo && "Motivo: " + v.motivo, v.esito && "Esito: " + v.esito, v.note, elencoDoc(R.docsDi(v))].filter(Boolean).join("\n") || "—"]));
  }
  if (R.nascita.length) {
    w.titolo("Ostetrica a domicilio e consultorio");
    w.tabella([{ t: "Data", w: .14 }, { t: "Tipo / chi", w: .26 }, { t: "Motivo ed esito", w: .6 }], R.nascita.map(v => [dIt(v.data),
      [v.tipo === "ostetrica" ? "Ostetrica a domicilio" : "Consultorio", v.medico, v.tipo === "consultorio" ? v.luogo : ""].filter(Boolean).join("\n"),
      [v.motivo && "Motivo: " + v.motivo, v.esito && "Esito: " + v.esito, v.note, elencoDoc(R.docsDi(v))].filter(Boolean).join("\n") || "—"]));
  }
  if (R.altri.length) {
    w.titolo("Altre prestazioni");
    w.tabella([{ t: "Data", w: .14 }, { t: "Dove / chi", w: .3 }, { t: "Note", w: .56 }], R.altri.map(v => [dIt(v.data), [v.luogo, v.medico].filter(Boolean).join("\n"), [v.motivo, v.esito, v.note].filter(Boolean).join("\n")]));
  }
  /* alimentazione: ultimi 7 giorni */
  if (typeof giornata === "function" && (attivi("pasti").length || attivi("pannolini").length) && p.nascita) {
    const gg = []; for (let i = 6; i >= 0; i--) { const iso = oggiISO(new Date(Date.now() - i * 864e5)), g = giornata(iso); if (g.n || pannoliniGiorno(iso).lista.length) gg.push(g); }
    if (gg.length) {
      const r = regolaPasti(); w.spazio(280);
      w.titolo("Alimentazione e pannolini (ultimi 7 giorni)", `Indicazione seguita: ${r.incremento} ml in più per ogni giorno di vita${r.nascitaGiorno1 ? " (contando il giorno della nascita)" : " (senza contare il giorno della nascita)"}, almeno ${r.pastiMin} biberon di formula (fino a ${r.pastiMax}) e ${r.senoMin}-${r.senoMax} poppate al seno nelle 24 ore (meno poppate quando l'integrazione è piena).`);
      try { await w.immagine(await svgInPng(graficoPasti(7, { larg: 640, alt: 200, perStampa: true }), 640, 200), w.W - 2 * w.M); } catch (e) { console.warn(e); }
      w.tabella([{ t: "Giorno", w: .17 }, { t: "Pasti", w: .08 }, { t: "Poppate al seno (min)", w: .17 }, { t: "Biberon formula (ml)", w: .17 }, { t: "Indicati", w: .11 }, { t: "Pipì", w: .1 }, { t: "Cacche", w: .2 }],
        gg.map(g => { const pn = pannoliniGiorno(g.iso), col = [...new Set(pn.lista.filter(x => x.cacca && x.colore).map(x => COLORI_CACCA[x.colore].split(" (")[0].toLowerCase()))].join(", ");
          return [`${dIt(g.iso)}\n${etGiorno(g.iso)}`, String(g.n), `${g.poppate}${g.minuti ? " (" + g.minuti + ")" : ""}`, `${g.rinforzi}${g.ml ? " (" + g.ml + ")" : ""}`, g.obiettivo ? g.obiettivo + " ml" : "", String(pn.pipi), `${pn.cacca}${col ? "\n" + col : ""}`]; }));
    }
  }
  /* diario giornaliero semplice: ultimi 14 giorni */
  scriviDiarioGiornate(w, oggiISO(new Date(Date.now() - 13 * 864e5)), oggiISO(), "Diario giornaliero (ultimi 14 giorni)");
  /* ultimi 30 giorni: febbre, sintomi, farmaci */
  if (typeof diarioOrd === "function") {
    const da30 = Date.now() - 30 * 864e5;
    const dia = diarioOrd().filter(x => daOraLocale(x.quando) >= da30).reverse();
    const dos = dosiOrd().filter(x => daOraLocale(x.quando) >= da30).reverse();
    if (dia.length) {
      if (dia.some(x => x.temp)) w.spazio(300);
      w.titolo("Febbre e sintomi (ultimi 30 giorni)");
      if (dia.some(x => x.temp)) { try { await w.immagine(await svgInPng(graficoFebbre(Math.min(30, Math.max(7, Math.ceil((Date.now() - daOraLocale(dia[0].quando)) / 864e5) + 1)), { larg: 640, alt: 200, perStampa: true }), 640, 200), w.W - 2 * w.M); } catch (e) { console.warn(e); } }
      w.tabella([{ t: "Quando", w: .2 }, { t: "Temp.", w: .1 }, { t: "Sintomi e note", w: .7 }], dia.map(x => [x.quando.replace("T", " ").split(" ").map((v, i) => i ? v : dIt(v)).join(" "), x.temp ? { t: fmt(x.temp, 1) + "°", bold: x.temp >= 38, color: x.temp >= 38 ? w.col.bad : undefined } : "", [(x.sintomi || []).join(", "), x.note].filter(Boolean).join(" – ")]));
    }
    if (dos.length) {
      w.titolo("Farmaci somministrati (ultimi 30 giorni)");
      const per = new Map(); for (const d of dos) { const k = d.farmaco; if (!per.has(k)) per.set(k, []); per.get(k).push(d); }
      w.tabella([{ t: "Farmaco", w: .3 }, { t: "Dosi", w: .1 }, { t: "Dal / al", w: .3 }, { t: "Dose", w: .3 }], [...per.entries()].map(([k, l]) => [k, String(l.length), `${l[0].quando.replace("T", " ").replace(/^(\d+)-(\d+)-(\d+)/, "$3/$2/$1")}\n${l[l.length - 1].quando.replace("T", " ").replace(/^(\d+)-(\d+)-(\d+)/, "$3/$2/$1")}`, [...new Set(l.map(x => x.dose).filter(Boolean))].join(", ")]));
    }
  }
  if (R.prossime.length) {
    w.titolo("Prossimi appuntamenti");
    w.tabella([{ t: "Data", w: .2 }, { t: "Visita", w: .8 }], R.prossime.map(v => [`${dIt(v.data)}${v.ora ? " " + v.ora : ""}`, `${etichettaVisita(v)}${v.luogo ? " – " + v.luogo : ""}${v.motivo ? "\n" + v.motivo : ""}`]));
  }

  /* indice allegati */
  const lista = R.docs.filter(d => numAllegato.has(d.id));
  if (lista.length) {
    w.titolo("Allegati", "Copia dei documenti riportata nelle pagine seguenti.");
    w.tabella([{ t: "N.", w: .08 }, { t: "Data", w: .14 }, { t: "Documento", w: .78 }], lista.map(d => [String(numAllegato.get(d.id)), dIt(d.data), `${d.titolo}${d.struttura && !d.titolo.includes(d.struttura) ? " – " + d.struttura : ""}`]));
  }

  /* numeri di pagina del riepilogo */
  const tot = w.pagine.length;
  w.pagine.forEach((pg, i) => pg.drawText(pdfTesto(`Gioele – riepilogo sanitario del ${dIt(oggiISO())} · pagina ${i + 1} di ${tot}`), { x: w.M, y: 22, size: 7.5, font: f, color: w.col.muted }));

  /* allegati */
  const mancanti = [];
  for (const [i, d] of lista.entries()) {
    avanzamento && avanzamento(`Allego ${i + 1} di ${lista.length}: ${d.titolo}`, i / lista.length);
    const n = numAllegato.get(d.id), etichetta = pdfTesto(`Allegato ${n} – ${d.titolo}${d.data ? " – " + dIt(d.data) : ""}`);
    const timbro = pg => { const { width, height } = pg.getSize(); pg.drawRectangle({ x: 0, y: height - 16, width, height: 16, color: lib.rgb(1, 1, 1), opacity: .85 }); pg.drawText(etichetta.slice(0, 110), { x: 10, y: height - 11.5, size: 7.5, font: fb, color: w.col.brand }); };
    for (const fl of d.files) {
      let b; try { b = await blobAllegato(fl); } catch { b = null; }
      if (!b) { mancanti.push(d.titolo); continue; }
      try {
        if (fl.mime === "application/pdf") {
          let src;
          try { src = await lib.PDFDocument.load(await b.arrayBuffer(), { ignoreEncryption: true }); } catch { src = null; }
          if (src) { const pp = await pdf.copyPages(src, src.getPageIndices()); pp.forEach(pg => { pdf.addPage(pg); timbro(pg); }); }
          else { for (const jpg of await pdfInImmagini(b)) await paginaImmagine(pdf, lib, jpg, timbro); }
        } else await paginaImmagine(pdf, lib, b, timbro);
      } catch (e) { console.warn(e); mancanti.push(d.titolo); }
    }
  }
  const bytes = await pdf.save();
  return { bytes, mancanti, pagineRiepilogo: tot };
}
async function paginaImmagine(pdf, lib, blob, timbro) {
  let img;
  if (blob.type === "image/png") img = await pdf.embedPng(await blob.arrayBuffer());
  else if (blob.type === "image/jpeg") img = await pdf.embedJpg(await blob.arrayBuffer());
  else {   // altri formati: si converte in JPG
    const bm = await createImageBitmap(blob), c = document.createElement("canvas"); c.width = bm.width; c.height = bm.height;
    c.getContext("2d").drawImage(bm, 0, 0);
    img = await pdf.embedJpg(await (await new Promise(r => c.toBlob(r, "image/jpeg", .85))).arrayBuffer());
  }
  const W = 595.28, H = 841.89, m = 24, k = Math.min((W - 2 * m) / img.width, (H - 2 * m - 14) / img.height, 1.5);
  const pg = pdf.addPage([W, H]);
  pg.drawImage(img, { x: (W - img.width * k) / 2, y: (H - 14 - img.height * k) / 2, width: img.width * k, height: img.height * k });
  timbro(pg);
}
async function pdfInImmagini(blob) {   // PDF protetti: si allegano come immagini
  const lib = await libPdfjs(), doc = await lib.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }).promise, out = [];
  for (let i = 1; i <= Math.min(doc.numPages, 15); i++) {
    const pg = await doc.getPage(i), vp = pg.getViewport({ scale: 1.6 }), c = document.createElement("canvas");
    c.width = vp.width; c.height = vp.height; await pg.render({ canvasContext: c.getContext("2d"), viewport: vp }).promise;
    out.push(await new Promise(r => c.toBlob(r, "image/jpeg", .85)));
  }
  return out;
}

/* =====================================================================
   RESOCONTO PASTI E PANNOLINI per l'ostetrica / il consultorio
   Pasti divisi per tipo (seno, latte artificiale, latte materno tirato)
   e pannolini per tipo (pipì, cacca con colore e consistenza).
   ===================================================================== */
function datiResoconto(da, a) {
  const nascita = S.profilo.nascita;
  if (nascita && da < nascita) da = nascita;
  const nel = q => q.slice(0, 10) >= da && q.slice(0, 10) <= a;
  const pasti = attivi("pasti").filter(p => nel(p.quando)).sort((x, y) => x.quando.localeCompare(y.quando));
  const pann = attivi("pannolini").filter(p => nel(p.quando)).sort((x, y) => x.quando.localeCompare(y.quando));
  const giorni = []; for (let d = parseISO(da); oggiISO(d) <= a; d.setDate(d.getDate() + 1)) giorni.push(oggiISO(d));
  const latteDi = p => p.latte === "materno" ? "materno" : "artificiale";
  const seno = pasti.filter(p => p.seno), form = pasti.filter(p => p.ml && latteDi(p) === "artificiale"), mat = pasti.filter(p => p.ml && latteDi(p) === "materno");
  const somma = (l, f) => l.reduce((s, x) => s + (f(x) || 0), 0);
  const inizi = pasti.map(p => daOraLocale(p.quando).getTime()), interv = inizi.slice(1).map((t, i) => (t - inizi[i]) / 60000).filter(m => m > 0 && m < 720);
  const perGiorno = giorni.map(iso => {
    const ps = pasti.filter(p => p.quando.startsWith(iso)), pn = pann.filter(p => p.quando.startsWith(iso));
    const s = ps.filter(p => p.seno), f = ps.filter(p => p.ml && latteDi(p) === "artificiale"), m = ps.filter(p => p.ml && latteDi(p) === "materno");
    return { iso, seno: s.length, minSeno: somma(s, minutiPasto), form: f.length, mlForm: somma(f, p => p.ml), mat: m.length, mlMat: somma(m, p => p.ml),
      pipi: pn.filter(x => x.pipi).length, cacca: pn.filter(x => x.cacca).length, indicati: mlPerPasto(iso) };
  });
  const cacche = pann.filter(x => x.cacca);
  const conta = (l, k, nomi) => Object.entries(l.reduce((o, x) => { const v = x[k] || ""; o[v] = (o[v] || 0) + 1; return o; }, {})).map(([v, n]) => `${v ? nomi[v].split(" (")[0] : "non indicato"}: ${n}`).join(", ");
  return { da, a, giorni, pasti, pann, seno, form, mat, perGiorno, cacche, interv, somma, latteDi,
    coloriCacca: conta(cacche, "colore", COLORI_CACCA), consistenze: conta(cacche, "consistenza", CONSISTENZE) };
}
/* diario giornaliero semplice (cacca, pipì e pasti regolari) */
function scriviDiarioGiornate(w, da, a, titolo) {
  const l = (S.giornate || []).filter(g => !g.deleted && g.data >= da && g.data <= a).sort((x, y) => x.data.localeCompare(y.data));
  if (!l.length) return false;
  const sn = v => v === true ? "sì" : v === false ? { t: "no", bold: true, color: w.col.bad } : "–";
  const conta = k => `${l.filter(g => g[k] === true).length} sì, ${l.filter(g => g[k] === false).length} no`;
  w.titolo(titolo, `Segnato dai genitori giorno per giorno. Cacca regolare: ${conta("cacca")} · pipì regolare: ${conta("pipi")} · pasti regolari: ${conta("pasti")}.`);
  w.tabella([{ t: "Giorno", w: .2 }, { t: "Cacca regolare", w: .15 }, { t: "Pipì regolare", w: .15 }, { t: "Pasti regolari", w: .15 }, { t: "Note", w: .35 }],
    l.map(g => [`${dIt(g.data)}${S.profilo.nascita && typeof etGiorno === "function" ? "\n" + etGiorno(g.data) : ""}`, sn(g.cacca), sn(g.pipi), sn(g.pasti), g.note || ""]));
  return true;
}
async function creaResocontoPasti({ da, a, note }) {
  const lib = await caricaPdfLib();
  const pdf = await lib.PDFDocument.create();
  pdf.setTitle("Resoconto pasti e pannolini – Gioele"); pdf.setAuthor("Genitori di Gioele"); pdf.setCreator("App Gioele");
  const f = await pdf.embedFont(lib.StandardFonts.Helvetica), fb = await pdf.embedFont(lib.StandardFonts.HelveticaBold);
  const w = new Scrittore(pdf, lib, f, fb), p = S.profilo, D = datiResoconto(da, a), r = regolaPasti();
  const ng = Math.max(1, D.giorni.length), media = (n, dec = 1) => fmt(n / ng, dec);
  const mmm = n => n ? `${n} min` : "–";

  w.p.drawRectangle({ x: 0, y: w.H - 92, width: w.W, height: 92, color: w.col.brand });
  w.p.drawText("Resoconto pasti e pannolini", { x: w.M, y: w.H - 44, size: 21, font: fb, color: lib.rgb(1, 1, 1) });
  w.p.drawText(pdfTesto(`${p.cognome ? (p.nome || "Gioele") + " " + p.cognome : p.nome || "Gioele"}${p.nascita ? " · nato il " + dIt(p.nascita) + " (" + eta(p.nascita) + ")" : ""}`), { x: w.M, y: w.H - 66, size: 11.5, font: f, color: lib.rgb(1, 1, 1) });
  w.p.drawText(pdfTesto(`Periodo: dal ${dIt(D.da)} al ${dIt(D.a)} (${ng} ${ng === 1 ? "giorno" : "giorni"}) · per l'ostetrica / il consultorio`), { x: w.M, y: w.H - 82, size: 8.5, font: f, color: lib.rgb(0.85, 0.95, 0.93) });
  w.y = w.H - 108;
  w.testo("Dati registrati dai genitori con l'app. Orari e quantità sono quelli annotati a casa.", { size: 8, color: w.col.muted });
  if (note) { w.titolo("Note e domande dei genitori"); w.testo(note, { size: 10 }); }

  w.titolo("Dati di Gioele");
  if (p.nascita) w.campo("Oggi", `${etGiorno()}${mlPerPasto() != null ? ` · indicati ${mlPerPasto()} ml per biberon` : ""}`);
  w.campo("Regola seguita", `${r.incremento} ml in più per ogni giorno di vita${r.nascitaGiorno1 ? "" : " (il giorno della nascita non conta)"}; almeno ${r.pastiMin} biberon di formula e ${r.senoMin}-${r.senoMax} poppate al seno nelle 24 ore; un pasto ogni ${Math.floor(r.intervalloMin / 60)} h${r.intervalloMin % 60 ? " " + (r.intervalloMin % 60) : ""} circa.`);
  if (typeof misureOrd === "function") {
    const pesi = misureOrd().filter(m => m.peso), n = pesi[0], u = pesi[pesi.length - 1];
    if (u) {
      const pk = x => fmt(x.peso, 3).replace(/0+$/, "").replace(/,$/, "") + " kg";
      w.campo("Peso", `${pk(u)} il ${dIt(u.data)}${n && n !== u ? ` · alla nascita ${pk(n)} (${grammi(u.peso) - grammi(n.peso) >= 0 ? "+" : "-"}${Math.abs(grammi(u.peso) - grammi(n.peso))} g, ${fmt((u.peso - n.peso) / n.peso * 100, 1)}%)` : ""}`);
      const prec = pesi.filter(m => m.data >= D.da && m.id !== u.id);
      if (prec.length) w.campo("Pesate nel periodo", pesi.filter(m => m.data >= D.da).map(m => `${dIt(m.data)}: ${pk(m)}`).join(" · "));
    }
  }

  const conGiornate = scriviDiarioGiornate(w, D.da, D.a, "Diario giornaliero");
  if (!conGiornate && !D.pasti.length && !D.pann.length) w.testo("Nessun dato segnato nel periodo scelto.", { size: 10 });
  if (D.pasti.length || D.pann.length) {
  w.titolo("Riepilogo per tipo", `Totali del periodo e media al giorno (${ng} ${ng === 1 ? "giorno" : "giorni"}).`);
  const minSx = D.somma(D.seno, x => x.minSx), minDx = D.somma(D.seno, x => x.minDx), minTot = D.somma(D.seno, minutiPasto);
  const mlF = D.somma(D.form, x => x.ml), mlM = D.somma(D.mat, x => x.ml);
  w.tabella([{ t: "Tipo", w: .26 }, { t: "Quante volte", w: .17 }, { t: "Media al giorno", w: .17 }, { t: "Dettagli", w: .4 }], [
    [{ t: "Allattamento al seno", bold: true }, String(D.seno.length), media(D.seno.length), D.seno.length ? `${minTot} min in tutto (${fmt(minTot / D.seno.length, 0)} min a poppata) · sinistro ${minSx} min, destro ${minDx} min · solo sinistro ${D.seno.filter(x => x.seno === "sx").length}, solo destro ${D.seno.filter(x => x.seno === "dx").length}, entrambi ${D.seno.filter(x => x.seno === "entrambi").length}` : "–"],
    [{ t: "Latte artificiale (formula)", bold: true }, String(D.form.length), media(D.form.length), D.form.length ? `${mlF} ml in tutto · ${fmt(mlF / D.form.length, 0)} ml a biberon · ${fmt(mlF / ng, 0)} ml al giorno` : "–"],
    [{ t: "Latte materno tirato (biberon)", bold: true }, String(D.mat.length), media(D.mat.length), D.mat.length ? `${mlM} ml in tutto · ${fmt(mlM / D.mat.length, 0)} ml a biberon` : "–"],
    [{ t: "Pipì", bold: true }, String(D.pann.filter(x => x.pipi).length), media(D.pann.filter(x => x.pipi).length), "Indicazione: almeno 1 ogni 24 ore"],
    [{ t: "Cacca", bold: true }, String(D.cacche.length), media(D.cacche.length), D.cacche.length ? `Colore: ${D.coloriCacca}. Consistenza: ${D.consistenze}.` : "Nessuna nel periodo"],
  ]);
  if (D.interv.length) w.campo("Tra un pasto e l'altro", `in media ${Math.floor(D.interv.reduce((s, x) => s + x, 0) / D.interv.length / 60)} h ${String(Math.round(D.interv.reduce((s, x) => s + x, 0) / D.interv.length % 60)).padStart(2, "0")} min (pausa più lunga ${Math.floor(Math.max(...D.interv) / 60)} h ${String(Math.round(Math.max(...D.interv) % 60)).padStart(2, "0")} min)`);
  const allarmi = D.cacche.filter(x => COLORI_ALLARME.includes(x.colore));
  if (allarmi.length) w.testo(`Attenzione: feci ${[...new Set(allarmi.map(x => COLORI_CACCA[x.colore].toLowerCase()))].join(", ")} il ${[...new Set(allarmi.map(x => dIt(x.quando.slice(0, 10))))].join(", ")}.`, { bold: true, color: w.col.bad });

  w.titolo("Giorno per giorno");
  w.tabella([{ t: "Giorno", w: .17 }, { t: "Seno (min)", w: .14 }, { t: "Formula (ml)", w: .15 }, { t: "Materno (ml)", w: .14 }, { t: "Indicati/biberon", w: .14 }, { t: "Pipì", w: .1 }, { t: "Cacche", w: .16 }],
    D.perGiorno.map(g => [`${dIt(g.iso)}\n${etGiorno(g.iso)}`, `${g.seno}${g.minSeno ? " (" + g.minSeno + ")" : ""}`, `${g.form}${g.mlForm ? " (" + g.mlForm + ")" : ""}`, `${g.mat}${g.mlMat ? " (" + g.mlMat + ")" : ""}`, g.indicati != null ? g.indicati + " ml" : "", String(g.pipi), String(g.cacca)]));
  if (D.giorni.length > 1 && D.pasti.length) {
    try { w.spazio(230); await w.immagine(await svgInPng(graficoPasti(Math.min(D.giorni.length, 31), { larg: 640, alt: 200, perStampa: true }), 640, 200), w.W - 2 * w.M); w.testo("Barre: ml di formula al giorno; fascia: quantità indicata dalla regola (ultimi giorni fino a oggi).", { size: 8, color: w.col.muted }); } catch (e) { console.warn(e); }
  }

  w.titolo("Dettaglio in ordine di ora");
  for (const iso of D.giorni) {
    const voci = [
      ...D.pasti.filter(x => x.quando.startsWith(iso)).map(x => ({ q: x.quando, tipo: [x.seno && "Seno", x.ml && (D.latteDi(x) === "materno" ? "Latte materno" : "Formula")].filter(Boolean).join(" + "),
        det: [x.seno && `${x.minSx ? "sinistro " + x.minSx + " min" : ""}${x.minSx && x.minDx ? ", " : ""}${x.minDx ? "destro " + x.minDx + " min" : ""}${!x.minSx && !x.minDx && minutiPasto(x) ? minutiPasto(x) + " min" : ""}${x.seno === "entrambi" && x.primo ? ` (iniziato dal ${x.primo === "sx" ? "sinistro" : "destro"})` : ""}`, x.ml && `${x.ml} ml`, x.note].filter(Boolean).join(" · "), chi: x.chi })),
      ...D.pann.filter(x => x.quando.startsWith(iso)).map(x => ({ q: x.quando, tipo: [x.pipi && "Pipì", x.cacca && "Cacca"].filter(Boolean).join(" + "),
        det: [x.cacca && [x.colore && COLORI_CACCA[x.colore].toLowerCase(), x.consistenza && CONSISTENZE[x.consistenza].toLowerCase()].filter(Boolean).join(", "), x.note].filter(Boolean).join(" · "), chi: x.chi }))
    ].sort((a, b) => a.q.localeCompare(b.q));
    if (!voci.length) continue;
    w.spazio(50); w.testo(`${dIt(iso)} – ${etGiorno(iso)}`, { bold: true, size: 10, gap: 4 });
    w.tabella([{ t: "Ora", w: .1 }, { t: "Tipo", w: .22 }, { t: "Dettagli", w: .53 }, { t: "Chi", w: .15 }], voci.map(v => [v.q.slice(11, 16), v.tipo, v.det || "", v.chi || ""]));
  }
  }
  const tot = pdf.getPageCount();
  pdf.getPages().forEach((pg, i) => pg.drawText(pdfTesto(`Gioele – resoconto pasti e pannolini – pagina ${i + 1} di ${tot}`), { x: w.M, y: 22, size: 7.5, font: f, color: w.col.muted }));
  return { bytes: await pdf.save(), pagine: tot, dati: D };
}
function formResocontoPasti() {
  const ultimaOst = visiteAttive().filter(v => ["ostetrica", "consultorio"].includes(v.tipo) && v.stato !== "annullata" && v.data < oggiISO()).sort((x, y) => y.data.localeCompare(x.data))[0];
  const giorniFa = n => oggiISO(new Date(Date.now() - (n - 1) * 864e5));
  apriSheet("PDF per l'ostetrica", `
    <p class="small muted" style="margin-top:8px">Resoconto da dare all'ostetrica o al consultorio: pasti divisi per tipo (seno, latte artificiale, latte materno tirato) e pannolini (pipì, cacche con colore e consistenza), con riepilogo, giorno per giorno e dettaglio in ordine di ora.</p>
    <label class="f">Periodo<select name="periodo">
      ${ultimaOst ? `<option value="${ultimaOst.data}">Dall'ultima visita (${dataBreve(ultimaOst.data)})</option>` : ""}
      <option value="${giorniFa(3)}">Ultimi 3 giorni</option><option value="${giorniFa(7)}" ${ultimaOst ? "" : "selected"}>Ultimi 7 giorni</option><option value="${giorniFa(14)}">Ultimi 14 giorni</option>
      ${S.profilo.nascita ? `<option value="${S.profilo.nascita}">Dalla nascita</option>` : ""}<option value="scegli">Scegli le date…</option></select></label>
    <div class="grid2 hidden" id="rigaDate"><label class="f">Dal<input type="date" name="da" value="${giorniFa(7)}"></label><label class="f">Al<input type="date" name="a" value="${oggiISO()}"></label></div>
    <label class="f">Note e domande per l'ostetrica (facoltativo)<textarea name="note" placeholder="es. dopo la poppata serale è molto agitato; rigurgita spesso"></textarea></label>
    <div id="boxResoconto"></div>`,
  `<button class="btn" value="annulla" formnovalidate>Chiudi</button><button class="btn pri" value="ok" id="btnCreaRes">Crea PDF</button>`,
  async () => {
    const f = $("#sheetForm"), per = f.elements.periodo.value;
    const da = per === "scegli" ? f.elements.da.value : per, a = per === "scegli" ? (f.elements.a.value || oggiISO()) : oggiISO();
    if (!da) throw errore("Indica la data di inizio", "da");
    if (a < da) throw errore("La data finale è prima di quella iniziale", "a");
    const box = $("#boxResoconto"), btn = $("#btnCreaRes"); btn.disabled = true;
    box.innerHTML = `<div class="notice info">Preparo il PDF…</div>`;
    try {
      const r = await creaResocontoPasti({ da, a, note: f.elements.note.value.trim() });
      ultimoRiepilogo = new File([r.bytes], `Resoconto pasti e pannolini Gioele ${oggiISO()}.pdf`, { type: "application/pdf" });
      box.innerHTML = `<div class="notice info">✅ PDF pronto (${r.pagine} ${r.pagine === 1 ? "pagina" : "pagine"}: ${r.dati.pasti.length} pasti e ${r.dati.pann.length} pannolini).
        <div class="btns"><button type="button" class="btn pri" data-act="riepilogo-apri">👁️ Apri</button>
        <button type="button" class="btn" data-act="condividi-riepilogo">💬 Invia / stampa / salva</button>
        ${googleAttivo() ? `<button type="button" class="btn" data-act="riepilogo-drive">☁️ Salva su Drive</button>` : ""}</div></div>`;
    } catch (e) { box.innerHTML = `<div class="notice bad">Non sono riuscito a creare il PDF: ${esc(e.message)}</div>`; }
    finally { btn.disabled = false; }
    return false;
  });
  const f = $("#sheetForm");
  f.elements.periodo.addEventListener("change", () => $("#rigaDate").classList.toggle("hidden", f.elements.periodo.value !== "scegli"));
}
