/* =====================================================================
   Gioele – EXTRA
   modalità notte e azioni con un tocco, sonno, statistiche dei pasti,
   checklist dei primi giorni, blocco con Face ID, backup automatico.
   ===================================================================== */
"use strict";

/* =====================================================================
   SONNO
   ===================================================================== */
const sonniOrd = () => attivi("sonno").sort((a, b) => b.inizio.localeCompare(a.inizio));
const sonnoInCorso = () => sonniOrd().find(x => !x.fine);
const durataMin = x => Math.max(0, Math.round(((x.fine ? daOraLocale(x.fine) : new Date()) - daOraLocale(x.inizio)) / 60000));
const hhmmDurata = m => m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${pad(m % 60)}`;
/* minuti di sonno che cadono in un intervallo di tempo */
function sonnoTra(da, a) {
  return attivi("sonno").reduce((t, x) => {
    const i = Math.max(daOraLocale(x.inizio).getTime(), da), f = Math.min((x.fine ? daOraLocale(x.fine) : new Date()).getTime(), a);
    return t + Math.max(0, f - i) / 60000;
  }, 0);
}
async function addormentato(quando = oraLocale()) {
  if (sonnoInCorso()) return toast("Risulta già addormentato");
  S.sonno.push({ id: uid(), inizio: quando, fine: "", chi: mioNome(), creato: Date.now(), updatedAt: Date.now() });
  await salva(); toast("😴 Buon riposo! Si è addormentato alle " + quando.slice(11));
}
async function sveglio(quando = oraLocale()) {
  const x = sonnoInCorso(); if (!x) return toast("Non risulta addormentato");
  x.fine = quando < x.inizio ? oraLocale() : quando; x.updatedAt = Date.now();
  await salva(); toast(`☀️ Sveglio: ha dormito ${hhmmDurata(durataMin(x))}`);
}
function vSonno() {
  const ora = Date.now(), x = sonnoInCorso();
  const oggi0 = parseISO(oggiISO()).getTime();
  const giorni = []; for (let i = 0; i < 7; i++) { const d0 = oggi0 - i * 864e5; giorni.push({ iso: oggiISO(new Date(d0)), min: Math.round(sonnoTra(d0, d0 + 864e5)) }); }
  const lista = sonniOrd().slice(0, 40);
  return `<div class="card">
      ${x ? `<div style="font-size:22px;font-weight:800">😴 Dorme da ${hhmmDurata(durataMin(x))}</div><div class="small muted">Dalle ${x.inizio.slice(11)}${x.chi ? " · " + esc(x.chi) : ""}</div>
        <div class="btns"><button type="button" class="btn pri" data-act="sonno-sveglio">☀️ Si è svegliato</button></div>`
      : `<div style="font-size:20px;font-weight:800">☀️ Sveglio</div>${sonniOrd()[0] ? `<div class="small muted">Ultimo sonno: ${quandoBreve(sonniOrd()[0].inizio)}, ${hhmmDurata(durataMin(sonniOrd()[0]))}</div>` : ""}
        <div class="btns"><button type="button" class="btn pri" data-act="sonno-dorme">😴 Si è addormentato</button></div>`}
      <div class="slot"><span>Ultime 24 ore</span><b>${hhmmDurata(Math.round(sonnoTra(ora - 864e5, ora)))}</b></div>
      <div class="btns"><button type="button" class="btn sm" data-act="sonno-nuovo">✏️ Segna un sonno passato</button></div>
    </div>
    <div class="card"><b>Ultimi 7 giorni</b>${giorni.map(g => `<div class="slot"><span>${g.iso === oggiISO() ? "Oggi" : dataBreve(g.iso)}</span><span style="flex:1;margin:0 10px;align-self:center;height:8px;background:var(--line-2);border-radius:4px;overflow:hidden"><span style="display:block;height:100%;width:${Math.min(100, g.min / 1200 * 100)}%;background:var(--brand)"></span></span><b>${g.min ? hhmmDurata(g.min) : "–"}</b></div>`).join("")}</div>
    ${lista.length ? `<div class="card" style="padding:4px 12px">${lista.map(s => `<div class="slot" data-act="apri-sonno" data-id="${s.id}" style="cursor:pointer"><span><b>${quandoBreve(s.inizio)}</b> → ${s.fine ? s.fine.slice(11) : "<i>in corso</i>"}${s.chi ? `<br><span class="tiny">${esc(s.chi)}</span>` : ""}</span><b>${hhmmDurata(durataMin(s))}</b></div>`).join("")}</div>` : `<div class="empty">Nessun sonno segnato. Tocca “Si è addormentato” quando si addormenta e “Si è svegliato” al risveglio.</div>`}
    <div class="tiny">Un neonato dorme in media 14–17 ore al giorno, a pezzi di 2–4 ore. Dormire sempre a pancia in su.</div>`;
}
function formSonno(x = {}) {
  const nuovo = !x.id; x = { inizio: oraLocale(new Date(Date.now() - 3600000)), fine: oraLocale(), ...x };
  apriSheet("Sonno", `
    <label class="f">Si è addormentato<input type="datetime-local" name="inizio" value="${esc(x.inizio)}"></label>
    <label class="f">Si è svegliato (vuoto se dorme ancora)<input type="datetime-local" name="fine" value="${esc(x.fine || "")}"></label>
    <label class="f">Note<input type="text" name="note" value="${esc(x.note || "")}" placeholder="es. in carrozzina, dopo il bagnetto"></label>`,
  `${!nuovo ? `<button type="button" class="btn bad" data-act="elimina-voce" data-col="sonno" data-id="${x.id}">Elimina</button><span style="flex:1"></span>` : ""}<button class="btn" value="annulla" formnovalidate>Annulla</button><button class="btn pri" value="ok">Salva</button>`,
  async () => {
    const f = $("#sheetForm"), ini = f.elements.inizio.value, fin = f.elements.fine.value;
    if (!ini) throw errore("Inserisci quando si è addormentato", "inizio");
    if (fin && fin <= ini) throw errore("Il risveglio deve essere dopo l'addormentamento", "fine");
    salvaVoce("sonno", x, { inizio: ini, fine: fin, note: f.elements.note.value.trim(), chi: x.chi || mioNome(), updatedAt: Date.now() });
    await salva(); toast("Sonno salvato");
  });
}

/* =====================================================================
   STATISTICHE DEI PASTI
   ===================================================================== */
function statistichePasti() {
  const ora = Date.now(), l24 = pastiOrd().filter(p => ora - daOraLocale(p.quando) < 864e5).reverse();
  const inizi = l24.map(p => daOraLocale(p.quando).getTime());
  const intervalli = inizi.slice(1).map((t, i) => (t - inizi[i]) / 60000);
  const bib = l24.filter(p => p.ml);
  const g7 = []; for (let i = 1; i <= 7; i++) { const g = giornata(oggiISO(new Date(ora - i * 864e5))); if (g.n) g7.push(g); }
  return {
    n24: l24.length, ml24: bib.reduce((a, p) => a + p.ml, 0), minSeno24: l24.reduce((a, p) => a + (minutiPasto(p) || 0), 0),
    intMedio: intervalli.length ? Math.round(intervalli.reduce((a, b) => a + b, 0) / intervalli.length) : null,
    intMax: intervalli.length ? Math.round(Math.max(...intervalli)) : null,
    mlMedio: bib.length ? Math.round(bib.reduce((a, p) => a + p.ml, 0) / bib.length) : null,
    pastiGiorno7: g7.length ? (g7.reduce((a, g) => a + g.n, 0) / g7.length) : null,
    mlGiorno7: g7.length ? Math.round(g7.reduce((a, g) => a + g.ml, 0) / g7.length) : null, giorni7: g7.length
  };
}
function cardStatistichePasti() {
  const s = statistichePasti(); if (!s.n24 && !s.giorni7) return "";
  const r = regolaPasti(), ob = mlPerPasto();
  return `<div class="card"><b>📊 Statistiche</b>
    ${(u => `<div class="slot"><span>Ultime 24 ore</span><b>🤱 ${u.poppate} poppate${u.minuti ? ` (${u.minuti} min)` : ""} · 🍼 ${u.biberon} biberon${u.ml ? ` (${u.ml} ml)` : ""}</b></div>`)(ultime24())}
    ${s.intMedio ? `<div class="slot"><span>Tempo medio tra un pasto e l'altro</span><b>${hhmmDurata(s.intMedio)}</b></div><div class="slot"><span>Pausa più lunga</span><b>${hhmmDurata(s.intMax)}</b></div>` : ""}
    ${s.mlMedio ? `<div class="slot"><span>Rinforzo medio</span><b>${s.mlMedio} ml${ob ? ` <span class="chip ${s.mlMedio >= ob ? "ok" : ""}">indicati ${ob}</span>` : ""}</b></div>` : ""}
    ${s.giorni7 ? `<div class="slot"><span>Media dei giorni precedenti (${s.giorni7})</span><b>${fmt(s.pastiGiorno7, 1)} pasti · ${s.mlGiorno7} ml al giorno</b></div>` : ""}
    <div class="tiny" style="margin-top:6px">Riferimento della regola: almeno ${r.pastiMin} biberon di formula e ${r.senoMin}-${r.senoMax} poppate al seno al giorno, un pasto ogni ${hm(r.intervalloMin)} circa.</div></div>`;
}
/* ripete l'ultimo pasto all'ora attuale (stesso seno/ml/latte) */
async function ripetiUltimoPasto() {
  const u = pastiOrd()[0]; if (!u) return toast("Nessun pasto da ripetere");
  const ora = oraLocale(), min = minutiPasto(u);
  const nuovo = { quando: ora, fine: u.seno && min ? piuMinuti(ora, min) : "", seno: u.seno || "", minuti: u.seno ? min : null, minSx: u.minSx ?? null, minDx: u.minDx ?? null,
    primo: u.primo || "", finito: u.finito || "", ml: u.ml ? (mlPerPasto() > u.ml ? mlPerPasto() : u.ml) : null, latte: u.latte || "artificiale", chi: mioNome(), note: "", updatedAt: Date.now() };
  /* la poppata ripetuta inizia adesso: se finisce nel futuro, si parte da adesso meno la durata */
  if (nuovo.seno && min) { nuovo.quando = piuMinuti(ora, -min); nuovo.fine = ora; }
  salvaVoce("pasti", {}, nuovo); await salva(); ricordaAnnulla("pasti", S.pasti[S.pasti.length - 1].id);
  toast(`🔁 Pasto segnato: ${testoPastoCal(nuovo)}`, 4000);
}

/* =====================================================================
   CHECKLIST DEI PRIMI GIORNI (pratiche e cure)
   ===================================================================== */
const PRIMI_GIORNI = [
  { k: "pg_nascita", nome: "Dichiarazione di nascita", entro: 10, nota: "Entro 3 giorni in ospedale oppure entro 10 giorni in Comune." },
  { k: "pg_cf", nome: "Codice fiscale", nota: "Viene attribuito con la dichiarazione di nascita (Comune / Agenzia delle Entrate)." },
  { k: "pg_pediatra", nome: "Scelta del pediatra", nota: "Dr.ssa Lopez Rios: iscrizione all'ASST o online sul portale di Regione Lombardia." },
  { k: "pg_tessera", nome: "Tessera sanitaria", nota: "Arriva per posta a casa dopo l'iscrizione al Servizio Sanitario." },
  { k: "pg_assegno", nome: "Assegno unico (INPS)", entro: 120, nota: "Domanda entro 120 giorni dalla nascita per non perdere gli arretrati. Se ricevete già l'assegno per altri figli, va aggiornata la domanda." },
  { k: "pg_bonus", nome: "Bonus nuovi nati / altri bonus INPS", nota: "Verificare sul sito INPS i bonus previsti per l'anno di nascita e le scadenze (alcuni hanno termini brevi, es. 60 giorni)." },
  { k: "pg_congedo", nome: "Congedo di paternità (10 giorni lavorativi)", nota: "Da usare da 2 mesi prima a 5 mesi dopo la nascita: va comunicato al datore di lavoro." },
  { k: "pg_fse", nome: "Fascicolo Sanitario di Gioele", nota: "Con SPID/CIE di un genitore si vedono anche i documenti del figlio." },
  { k: "pg_cordone", nome: "Caduta del cordone ombelicale", nota: "Di solito tra 7 e 15 giorni; tenerlo pulito e asciutto." },
  { k: "pg_bagnetto", nome: "Primo bagnetto", nota: "Dopo la caduta del cordone." },
  { k: "pg_vitd", nome: "Inizio vitamina D", nota: "Dose e durata le indica la pediatra." },
  { k: "pg_nido", nome: "Iscrizione al nido", nota: "I bandi comunali di solito sono in primavera." }
];
function vPrimiGiorni() {
  const n = S.profilo.nascita;
  const fatti = PRIMI_GIORNI.filter(x => stato(x.k)?.fatto).length;
  return `<div class="notice info small">Pratiche e prime cure dopo la nascita: spunta quando sono fatte. Le scadenze sono indicative: verificate sempre sui siti ufficiali (Comune, INPS, ASST).</div>
    <div class="card"><b>${fatti} su ${PRIMI_GIORNI.length} fatte</b><div style="height:8px;background:var(--line-2);border-radius:4px;overflow:hidden;margin-top:6px"><div style="height:100%;width:${fatti / PRIMI_GIORNI.length * 100}%;background:var(--brand)"></div></div></div>
    ${PRIMI_GIORNI.map(x => {
      const c = stato(x.k), scad = n && x.entro ? dataDaGiorni(x.entro) : "";
      const chip = c?.fatto ? `<span class="chip ok">✓ ${dataBreve(c.fatto)}</span>` : scad ? `<span class="chip ${scad < oggiISO() ? "bad" : giorniA(scad) <= 15 ? "warn" : ""}">entro il ${dataBreve(scad)}</span>` : "";
      return `<div class="item" style="cursor:default"><label style="display:flex;gap:12px;align-items:flex-start;flex:1;cursor:pointer"><input type="checkbox" data-act="pg-spunta" data-k="${x.k}" ${c?.fatto ? "checked" : ""} style="width:22px;height:22px;margin-top:2px;flex:none">
        <span class="grow"><span class="t">${esc(x.nome)}</span><br><span class="m">${esc(x.nota)}</span>${chip ? `<br>${chip}` : ""}</span></label></div>`;
    }).join("")}`;
}
async function spuntaPrimiGiorni(k, si) {
  let c = S.check.find(x => x.id === k);
  if (!c) { c = { id: k, tipo: "pratica" }; S.check.push(c); }
  Object.assign(c, { fatto: si ? oggiISO() : "", updatedAt: Date.now(), deleted: false });
  await salva();
}

/* =====================================================================
   MODALITÀ NOTTE (schermo scuro, tasti grandi, un tocco = fatto)
   ===================================================================== */
let ultimaAzioneNotte = null;   // { col, id, testo } per "Annulla"
function ricordaAnnulla(col, id) { ultimaAzioneNotte = { col, id, quando: Date.now() }; }
async function annullaUltima() {
  const u = ultimaAzioneNotte; if (!u || Date.now() - u.quando > 5 * 60000) return toast("Niente da annullare");
  const x = S[u.col].find(y => y.id === u.id); if (x) { x.deleted = true; x.updatedAt = Date.now(); await salva(); }
  ultimaAzioneNotte = null; toast("Annullato"); disegnaNotte();
}
async function pannolinoSubito(tipo) {
  S.pannolini.push({ id: uid(), quando: oraLocale(), pipi: tipo !== "cacca", cacca: tipo !== "pipi", chi: mioNome(), creato: Date.now(), updatedAt: Date.now() });
  await salva(); ricordaAnnulla("pannolini", S.pannolini[S.pannolini.length - 1].id);
  toast(tipo === "pipi" ? "💧 Pipì segnata" : tipo === "cacca" ? "💩 Cacca segnata" : "💧💩 Segnato");
}
async function biberonSubito(ml) {
  ml = ml || mlPerPasto() || null;
  S.pasti.push({ id: uid(), quando: oraLocale(), fine: "", seno: "", minuti: null, minSx: null, minDx: null, ml, latte: ls.get("ultimoLatte", "artificiale"), chi: mioNome(), creato: Date.now(), updatedAt: Date.now() });
  await salva(); ricordaAnnulla("pasti", S.pasti[S.pasti.length - 1].id);
  toast(`🍼 Biberon ${ml || ""} ml segnato`);
}
/* fine poppata senza modulo (di notte): si salva subito */
async function finePoppataSubito() {
  const p = poppataInCorso(); if (!p) return;
  p[p.seno === "sx" ? "minSx" : "minDx"] += minutiSegmento(p);
  ls.del("poppataInCorso");
  const sx = Math.round(p.minSx), dx = Math.round(p.minDx), tot = Math.max(1, sx + dx);
  const seno = sx && dx ? "entrambi" : dx ? "dx" : "sx";
  const m1 = Math.ceil(tot / 2);
  S.pasti.push({ id: uid(), quando: p.inizio, fine: piuMinuti(p.inizio, tot), seno, minuti: tot,
    minSx: seno === "entrambi" ? ((p.primo || p.seno) === "sx" ? m1 : tot - m1) : seno === "sx" ? tot : null,
    minDx: seno === "entrambi" ? ((p.primo || p.seno) === "dx" ? m1 : tot - m1) : seno === "dx" ? tot : null,
    primo: seno === "entrambi" ? (p.primo || "sx") : "", finito: p.seno, ml: null, latte: ls.get("ultimoLatte", "artificiale"), chi: mioNome(), creato: Date.now(), updatedAt: Date.now() });
  await salva(); ricordaAnnulla("pasti", S.pasti[S.pasti.length - 1].id);
  toast(`🤱 Poppata salvata: ${tot} minuti`);
}
/* =====================================================================
   TEMA CHIARO / SCURO: automatico con alba e tramonto (Sondrio) o a scelta
   ===================================================================== */
const TEMI = { sole: "🌅 Automatico (alba e tramonto)", chiaro: "☀️ Sempre chiaro", scuro: "🌙 Sempre scuro", sistema: "📱 Come il telefono" };
/* alba e tramonto (formule NOAA, precisione di qualche minuto); Sondrio 46,17 N – 9,87 E */
function albaTramonto(d = new Date(), lat = 46.17, lon = 9.87) {
  const rad = Math.PI / 180, inizioAnno = Date.UTC(d.getFullYear(), 0, 1);
  const n = Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - inizioAnno) / 864e5) + 1;
  const g = 2 * Math.PI / 365 * (n - 1);
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const ha = Math.acos(Math.cos(90.833 * rad) / (Math.cos(lat * rad) * Math.cos(dec)) - Math.tan(lat * rad) * Math.tan(dec)) / rad;
  const aOra = m => new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0) + m * 60000);
  return { alba: aOra(720 - 4 * (lon + ha) - eq), tramonto: aOra(720 - 4 * (lon - ha) - eq) };
}
function temaScelto() { const t = ls.get("tema", "sole"); return TEMI[t] ? t : "sole"; }
function temaScuroAdesso(ora = new Date()) {
  const t = temaScelto();
  if (t === "chiaro") return false;
  if (t === "scuro") return true;
  if (t === "sistema") return matchMedia("(prefers-color-scheme: dark)").matches;
  const { alba, tramonto } = albaTramonto(ora);
  return ora < alba || ora >= tramonto;
}
function applicaTema() {
  const n = document.getElementById("notte"); if (n && !n.hidden) return;   // la modalità notte resta nera
  const t = temaScelto(), scuro = temaScuroAdesso();
  if (t === "sistema") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = scuro ? "dark" : "light";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", scuro ? "#0F3F3B" : "#0E746E");
}
const oraBreve = d => `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
function cardTema() {
  const t = temaScelto(), { alba, tramonto } = albaTramonto();
  return `<h2>Aspetto</h2><div class="card small">
    <div class="btns" style="flex-direction:column;align-items:stretch">${Object.entries(TEMI).map(([k, v]) => `<button type="button" class="btn ${t === k ? "pri" : ""}" data-act="tema" data-tema="${k}">${t === k ? "✓ " : ""}${v}</button>`).join("")}</div>
    <div class="tiny" style="margin-top:8px">Oggi a Sondrio: alba alle <b>${oraBreve(alba)}</b>, tramonto alle <b>${oraBreve(tramonto)}</b>. ${t === "sole" ? `In automatico l'app è chiara di giorno e scura dal tramonto all'alba (adesso: <b>${temaScuroAdesso() ? "scura" : "chiara"}</b>).` : ""}</div></div>`;
}
try { applicaTema(); } catch (e) { console.warn(e); }
setInterval(() => { try { applicaTema(); } catch {} }, 60000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) try { applicaTema(); } catch {} });

/* =====================================================================
   GRAFICI CLICCABILI: titolo, legenda, valori al tocco, versione grande
   ===================================================================== */
const ARANCIO = "#E8590C";
const sw = (col, tipo = "barra") => tipo === "linea" ? `<span style="display:inline-block;width:18px;height:0;border-top:3px solid ${col};vertical-align:middle;margin-right:5px"></span>`
  : tipo === "tratto" ? `<span style="display:inline-block;width:18px;height:0;border-top:2px dashed ${col};vertical-align:middle;margin-right:5px"></span>`
  : tipo === "punto" ? `<span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${col};vertical-align:middle;margin-right:5px"></span>`
  : tipo === "fascia" ? `<span style="display:inline-block;width:14px;height:12px;background:${col};opacity:.3;vertical-align:middle;margin-right:5px"></span>`
  : tipo === "emoji" ? `<span style="margin-right:4px">${col}</span>`
  : `<span style="display:inline-block;width:10px;height:14px;border-radius:2px;background:${col};vertical-align:middle;margin-right:5px"></span>`;
function infoGrafico(id, grande = false) {
  const dim = grande ? { larg: 380, alt: 300 } : {};
  if (id === "pasti") {
    const r = regolaPasti(), giorni = grande ? 14 : 7;
    const gg = []; for (let i = 0; i < giorni; i++) { const g = giornata(oggiISO(new Date(Date.now() - i * 864e5))); if (g.n || i === 0) gg.push(g); }
    return { titolo: `Latte di formula al giorno (ultimi ${giorni} giorni)`, svg: graficoPasti(giorni, dim),
      legenda: [[sw("var(--brand)"), "ml di formula (rinforzi) dati nel giorno"], [sw(ARANCIO, "fascia"), `ml indicati dalla regola: ${r.pastiMin}–${r.pastiMax} biberon × ml per biberon`]],
      spiega: `In orizzontale i giorni, con sotto il numero di pasti (poppate e biberon); in verticale i ml di latte di formula. Se la barra arriva dentro la fascia arancione, quel giorno Gioele ha preso la quantità indicata. Le poppate al seno non sono nelle barre (non si misurano in ml): le trovi nella tabella.`,
      tabella: [["Giorno", "🤱 Poppate", "🍼 Biberon", "Indicati"], ...gg.map(g => [`${dataBreve(g.iso)}<br><span class="tiny">${etGiorno(g.iso)}</span>`, `${g.poppate}${g.minuti ? ` (${g.minuti}′)` : ""}`, `${g.rinforzi}${g.ml ? ` (${g.ml} ml)` : ""}`, g.obiettivo ? `${g.obiettivo * r.pastiMin}–${g.obiettivo * r.pastiMax} ml` : "–"])] };
  }
  if (id.startsWith("crescita:")) {
    const k = id.split(":")[1], m = misureOrd().filter(x => x[k]);
    return { titolo: `${IND[k].nome} sulle curve di crescita OMS`, svg: graficoCrescita(k, dim),
      legenda: [[sw("var(--brand)", "linea"), "50° percentile (valore medio)"], [sw("var(--brand)", "tratto"), "3° e 97° percentile (limiti della norma)"], [sw(ARANCIO, "punto"), "Gioele: ogni punto è una misura"]],
      spiega: `In orizzontale l'età in mesi, in verticale ${IND[k].nome.toLowerCase()} in ${IND[k].unita}. Le curve verdi sono quelle dell'OMS per i maschi (3°, 15°, 50°, 85° e 97° percentile). Il percentile dice quanti bambini su 100 della stessa età hanno un valore più basso: al 50° percentile Gioele è nella media. Conta che il punto segua più o meno la stessa curva nel tempo.`,
      tabella: [["Data", "Età", IND[k].unita, "Percentile"], ...m.slice().reverse().map(x => { const g = giorniDiVita(x.data); return [dataBreve(x.data), etaAlGiorno(g), fmt(x[k], k === "peso" ? 3 : 1).replace(/0+$/, "").replace(/,$/, ""), percentile(k, g, x[k])?.testo || ""]; })] };
  }
  if (id === "febbre") {
    const giorni = grande ? 14 : 7, da = Date.now() - giorni * 864e5;
    const l = diarioOrd().filter(x => daOraLocale(x.quando) >= da);
    return { titolo: `Temperatura (ultimi ${giorni} giorni)`, svg: graficoFebbre(giorni, dim),
      legenda: [[sw(ARANCIO, "punto"), "temperatura misurata"], [sw("var(--bad)", "punto"), "38° o più: febbre"], [sw("var(--bad)", "tratto"), "soglia della febbre (38°)"], [sw("💊", "emoji"), "dose di farmaco"]],
      spiega: `In orizzontale i giorni, in verticale la temperatura in gradi. Ogni punto è una misurazione; la linea rossa tratteggiata indica 38°. Nel neonato sotto i 3 mesi una temperatura di 38° o più va segnalata subito alla pediatra o alla guardia medica.`,
      tabella: [["Quando", "Temp.", "Sintomi / note"], ...l.map(x => [quandoBreve(x.quando), x.temp ? `${fmt(x.temp, 1)}°` : "–", esc([(x.sintomi || []).join(", "), x.note].filter(Boolean).join(" · "))])] };
  }
  return null;
}
const TIP_G = {};   // ultimo valore toccato per ogni grafico (resta anche quando la pagina si ridisegna)
const tipTesto = id => TIP_G[id] ? "📍 " + esc(TIP_G[id]) : "👆 Tocca una barra o un punto per vedere il valore.";
const legendaHtml = i => `<div class="tiny" style="display:flex;flex-wrap:wrap;gap:4px 14px;margin:4px 0 6px">${i.legenda.map(([s, t]) => `<span>${s}${t}</span>`).join("")}</div>`;
function cardGrafico(id) {
  const i = infoGrafico(id); if (!i) return "";
  return `<div class="card grafico" data-act="grafico-apri" data-g="${esc(id)}" style="padding:10px 10px 8px;cursor:pointer">
    <div style="display:flex;gap:8px;align-items:baseline"><b style="flex:1">📊 ${esc(i.titolo)}</b><span class="tiny" style="color:var(--brand);white-space:nowrap">Ingrandisci ⤢</span></div>
    ${legendaHtml(i)}${i.svg}
    <div class="tipG small" style="min-height:1.4em;margin-top:4px;color:var(--ink-2)">${tipTesto(id)}</div></div>`;
}
function apriGrafico(id) {
  const i = infoGrafico(id, true); if (!i) return;
  const t = i.tabella;
  apriSheet(i.titolo, `<div class="grafico" data-g="${esc(id)}">${legendaHtml(i)}${i.svg}
    <div class="tipG small" style="min-height:1.4em;margin:4px 0 8px;color:var(--ink-2)">👆 Tocca una barra o un punto per vedere il valore.</div></div>
    <div class="notice info small"><b>Cosa rappresenta</b><br>${i.spiega}</div>
    ${t.length > 1 ? `<div style="overflow-x:auto;margin-top:10px"><table class="tab"><thead><tr>${t[0].map(h => `<th>${h}</th>`).join("")}</tr></thead><tbody>${t.slice(1).map(r => `<tr>${r.map(c => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>` : `<div class="tiny" style="margin-top:8px">Nessun dato ancora.</div>`}`,
    `<button class="btn" value="annulla" formnovalidate>Chiudi</button>`, null);
}
/* tocco su una barra o un punto: mostra il valore sotto il grafico (senza aprire la versione grande) */
document.addEventListener("click", e => {
  const el = e.target.closest && e.target.closest("[data-tip]"); if (!el) return;
  const gr = el.closest(".grafico"), box = gr?.querySelector(".tipG"); if (!box) return;
  e.stopPropagation(); e.preventDefault();
  if (gr.dataset.g && !gr.closest("dialog")) TIP_G[gr.dataset.g] = el.getAttribute("data-tip");
  box.innerHTML = "📍 " + esc(el.getAttribute("data-tip"));
  el.closest("svg").querySelectorAll("[data-tip]").forEach(x => x.setAttribute("fill", "transparent"));
  el.setAttribute("fill", "rgba(232,89,12,.14)");
}, true);

/* =====================================================================
   PIÙ VOCI INSIEME: pasti e pannolini in un blocco solo
   (es. la notte scritta su un foglio, o una giornata da recuperare)
   ===================================================================== */
let nRigaBlocco = 0;
const OPZ_COLORE = (sel = "") => Object.entries(COLORI_CACCA).map(([k, t]) => `<option value="${k}" ${k === sel ? "selected" : ""}>${k ? t : "colore…"}</option>`).join("");
function rigaBlocco(tipo, v = {}) {
  const n = ++nRigaBlocco, ora = v.ora || "";
  const testa = (titolo) => `<div style="display:flex;gap:8px;align-items:center"><b style="min-width:92px">${titolo}</b>
      <input type="time" name="b${n}_ora" value="${esc(ora)}" aria-label="Ora" style="flex:1;max-width:130px">
      <span style="flex:1"></span><button type="button" class="btn sm" data-act="blocco-togli" aria-label="Togli questa riga" style="padding:5px 10px">✕</button></div>`;
  const num = (nome, ph, val, et) => `<label class="f" style="margin:0;flex:1;min-width:70px;font-size:12px">${et}<input type="number" inputmode="numeric" min="0" name="b${n}_${nome}" value="${val ?? ""}" placeholder="${ph}" style="text-align:center"></label>`;
  if (tipo === "pasto") return `<div class="card rigaBlocco" data-tipo="pasto" data-n="${n}" style="padding:8px 10px;margin:8px 0">${testa("🍼 Pasto")}
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;align-items:flex-end">
        ${num("sx", "–", v.sx, "🤱 Sinistro min")}${num("dx", "–", v.dx, "🤱 Destro min")}${num("ml", "–", v.ml, "🍼 Biberon ml")}
        <label class="f" style="margin:0;flex:1;min-width:96px;font-size:12px">Latte<select name="b${n}_latte"><option value="artificiale" ${v.latte !== "materno" ? "selected" : ""}>formula</option><option value="materno" ${v.latte === "materno" ? "selected" : ""}>materno tirato</option></select></label>
      </div></div>`;
  return `<div class="card rigaBlocco" data-tipo="pann" data-n="${n}" style="padding:8px 10px;margin:8px 0">${testa("🧷 Pannolino")}
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;align-items:center">
        <label class="btn sm" style="flex:1"><input type="checkbox" name="b${n}_pipi" ${v.pipi !== false ? "checked" : ""}> 💧 Pipì</label>
        <label class="btn sm" style="flex:1"><input type="checkbox" name="b${n}_cacca" ${v.cacca ? "checked" : ""}> 💩 Cacca</label>
        <select name="b${n}_colore" style="flex:2;min-width:120px" aria-label="Colore della cacca">${OPZ_COLORE(v.colore || "")}</select>
      </div></div>`;
}
function leggiRigheBlocco() {
  const f = $("#sheetForm"), val = (n, k) => f.elements[`b${n}_${k}`];
  return [...document.querySelectorAll("#righeBlocco .rigaBlocco")].map((el, i) => {
    const n = el.dataset.n, tipo = el.dataset.tipo, ora = val(n, "ora").value;
    return tipo === "pasto"
      ? { i: i + 1, n, tipo, ora, sx: Math.round(num(val(n, "sx").value) || 0), dx: Math.round(num(val(n, "dx").value) || 0), ml: Math.round(num(val(n, "ml").value) || 0), latte: val(n, "latte").value }
      : { i: i + 1, n, tipo, ora, pipi: val(n, "pipi").checked, cacca: val(n, "cacca").checked, colore: val(n, "colore").value };
  });
}
function aggiornaBlocco() {
  const r = leggiRigheBlocco(), np = r.filter(x => x.tipo === "pasto").length, nn = r.length - np;
  const box = document.getElementById("riepBlocco");
  if (box) box.innerHTML = r.length ? `Da salvare: <b>${np} ${np === 1 ? "pasto" : "pasti"}</b> e <b>${nn} ${nn === 1 ? "pannolino" : "pannolini"}</b>.` : "Aggiungi le righe con i tasti qui sotto.";
  document.querySelectorAll("#righeBlocco .rigaBlocco").forEach(el => { const c = el.querySelector(`[name=b${el.dataset.n}_colore]`), k = el.querySelector(`[name=b${el.dataset.n}_cacca]`); if (c && k) c.classList.toggle("hidden", !k.checked); });
  try { ls.set("bozzaBlocco", { data: $("#sheetForm").elements.bloccoData.value, righe: r }); } catch {}
}
function aggiungiRigaBlocco(tipo) {
  const r = leggiRigheBlocco(), ultima = r[r.length - 1];
  const hh = new Date(), ora = ultima?.ora || `${String(hh.getHours()).padStart(2, "0")}:${String(hh.getMinutes()).padStart(2, "0")}`;
  const ultimoPasto = [...r].reverse().find(x => x.tipo === "pasto");
  const v = tipo === "pasto" ? { ora, latte: ultimoPasto?.latte } : { ora };
  $("#righeBlocco").insertAdjacentHTML("beforeend", rigaBlocco(tipo, v));
  const nuova = $("#righeBlocco").lastElementChild; nuova.scrollIntoView({ block: "nearest", behavior: "smooth" });
  aggiornaBlocco();
}
function formBlocco() {
  nRigaBlocco = 0;
  const bozza = ls.get("bozzaBlocco", null), righe = bozza?.righe?.length ? bozza.righe : null;
  apriSheet("Più voci insieme", `
    <p class="small muted" style="margin-top:4px">Scrivi qui tutti i pasti e i pannolini (per esempio quelli della notte) e salvali in una volta. Ogni riga ha la sua ora.${righe ? " <b>Ho ripreso le righe non salvate dell'ultima volta.</b>" : ""}</p>
    <div class="grid2"><label class="f">Giorno<input type="date" name="bloccoData" value="${esc(bozza?.data || oggiISO())}"></label>
    <label class="f">Chi<input type="text" name="bloccoChi" value="${esc(mioNome())}"></label></div>
    <div id="righeBlocco">${righe ? righe.map(x => rigaBlocco(x.tipo, x)).join("") : rigaBlocco("pasto", { ora: "" })}</div>
    <div class="btns"><button type="button" class="btn" data-act="blocco-pasto">＋ 🍼 Pasto</button><button type="button" class="btn" data-act="blocco-pann">＋ 🧷 Pannolino</button>${righe ? `<button type="button" class="btn sm bad" data-act="blocco-svuota">Svuota</button>` : ""}</div>
    <div id="riepBlocco" class="small" style="margin-top:8px"></div>
    <div class="tiny" style="margin-top:6px">Pasto: minuti al seno (sinistro e/o destro) e/o ml di biberon. Se un orario passa la mezzanotte, cambia il giorno e salva le righe in due volte.</div>`,
  `<button class="btn" value="annulla" formnovalidate>Chiudi</button><button class="btn pri" value="ok">Salva tutto</button>`,
  async () => {
    const f = $("#sheetForm"), data = f.elements.bloccoData.value || oggiISO(), chi = f.elements.bloccoChi.value.trim();
    const r = leggiRigheBlocco();
    if (!r.length) throw new Error("Aggiungi almeno una riga");
    for (const x of r) {
      if (!x.ora) throw errore(`Riga ${x.i}: inserisci l'ora`, `b${x.n}_ora`);
      if (x.tipo === "pasto" && !x.sx && !x.dx && !x.ml) throw errore(`Riga ${x.i}: inserisci i minuti al seno o i ml del biberon`, `b${x.n}_sx`);
      if (x.tipo === "pann" && !x.pipi && !x.cacca) throw errore(`Riga ${x.i}: spunta pipì, cacca o entrambe`, `b${x.n}_pipi`);
    }
    let pasti = 0, pann = 0, saltati = 0;
    for (const x of r) {
      const quando = `${data}T${x.ora}`;
      if (x.tipo === "pasto") {
        if (attivi("pasti").some(p => p.quando === quando)) { saltati++; continue; }
        const minuti = x.sx + x.dx || null, seno = x.sx && x.dx ? "entrambi" : x.sx ? "sx" : x.dx ? "dx" : "";
        salvaVoce("pasti", null, { quando, fine: minuti ? piuMinuti(quando, minuti) : "", seno, minuti, minSx: x.sx || null, minDx: x.dx || null, primo: "", cambio: "",
          finito: seno === "entrambi" ? "" : seno, ml: x.ml || null, latte: x.ml ? x.latte : "", chi, note: "", updatedAt: Date.now() });
        if (x.ml) ls.set("ultimoLatte", x.latte);
        pasti++;
      } else {
        if (attivi("pannolini").some(p => p.quando === quando && !!p.pipi === x.pipi && !!p.cacca === x.cacca)) { saltati++; continue; }
        salvaVoce("pannolini", null, { quando, pipi: x.pipi, cacca: x.cacca, colore: x.cacca ? x.colore : "", consistenza: "", chi, note: "", updatedAt: Date.now() });
        pann++;
      }
    }
    ls.del("bozzaBlocco");
    await salva();
    toast(`✅ Salvati ${pasti} ${pasti === 1 ? "pasto" : "pasti"} e ${pann} ${pann === 1 ? "pannolino" : "pannolini"}${saltati ? ` · ${saltati} già presenti, non ripetuti` : ""}`, 5000);
  });
  const f = $("#sheetForm");
  f.addEventListener("input", aggiornaBlocco); f.addEventListener("change", aggiornaBlocco);
  aggiornaBlocco();
}

/* =====================================================================
   CALENDARIO ⇄ APP per pasti, pannolini, farmaci, febbre, sonno e misure
   - ogni voce dell'app diventa un evento (senza notifiche) nel calendario Gioele;
   - se l'evento viene spostato o cancellato nel calendario, cambia anche nell'app;
   - un evento scritto a mano (es. "Pipì", "Biberon 60 ml", "Seno sx 10 dx 12",
     "Vitamina D", "Febbre 38,2", "Peso 3,6 kg", "Dorme") diventa la voce giusta.
   ===================================================================== */
const VOCI_CAL = ["pannolini", "dosi", "diario", "sonno", "misure", "giornate"];
const campoTempo = col => col === "sonno" ? "inizio" : col === "misure" || col === "giornate" ? "data" : "quando";
const DESCR_VOCE = "Dall'app Gioele: se sposti o cancelli questo evento, cambia anche nell'app.";
const giornoDopo = d => { const x = parseISO(d); x.setDate(x.getDate() + 1); return oggiISO(x); };
const kgTesto = v => fmt(v, 3).replace(/0+$/, "").replace(/,$/, "") + " kg";
function eventoVoce(col, x) {
  const ev = (summary, ini, fine, colorId) => ({
    summary, description: [x.chi && `Segnato da ${x.chi}`, x.note, DESCR_VOCE].filter(Boolean).join("\n"),
    start: ini.length === 10 ? { date: ini } : { dateTime: ini + ":00", timeZone: "Europe/Rome" },
    end: fine.length === 10 ? { date: fine } : { dateTime: fine + ":00", timeZone: "Europe/Rome" },
    transparency: "transparent", colorId, reminders: { useDefault: false, overrides: [] },
    extendedProperties: { private: { gioele: "voce", col, voceId: x.id } }
  });
  if (col === "pannolini") return ev(`${x.cacca ? "💩" : "💧"} Gioele – ${[x.pipi && "pipì", x.cacca && "cacca" + (x.colore ? " " + COLORI_CACCA[x.colore].split(" (")[0].toLowerCase() : "")].filter(Boolean).join(" e ")}`, x.quando, piuMinuti(x.quando, 5), "5");
  if (col === "dosi") return /vitamina\s*d/i.test(x.farmaco || "") ? null : ev(`💊 Gioele – ${x.farmaco || "farmaco"}${x.dose ? " " + x.dose : ""}`, x.quando, piuMinuti(x.quando, 5), "3");
  if (col === "diario") return ev(`🌡️ Gioele – ${[x.temp && fmt(x.temp, 1) + "°", (x.sintomi || []).join(", "), !x.temp && !(x.sintomi || []).length && x.note].filter(Boolean).join(" · ") || "annotazione"}`, x.quando, piuMinuti(x.quando, 5), "11");
  if (col === "sonno") return x.fine && x.fine > x.inizio ? ev(`😴 Gioele – dorme ${hhmmDurata(durataMin(x))}`, x.inizio, x.fine, "9") : null;
  if (col === "giornate") { const t = VOCI_GIORNO.filter(([k]) => x[k] === true || x[k] === false).map(([k, , et]) => `${et.split(" ")[0].toLowerCase()} ${x[k] ? "✓" : "✗"}`).join(" · "); return (t || x.note) && x.data ? ev(`✅ Gioele – ${t || "nota del giorno"}`, x.data, giornoDopo(x.data), "10") : null; }
  if (col === "misure") { const t = [x.peso && "peso " + kgTesto(x.peso), x.lunghezza && fmt(x.lunghezza, 1) + " cm", x.testa && "testa " + fmt(x.testa, 1) + " cm"].filter(Boolean).join(" · "); return t && x.data ? ev(`📏 Gioele – ${t}`, x.data, giornoDopo(x.data), "2") : null; }
  return null;
}
async function allineaVociCalendario(cal) {
  const attivo = regolaPasti().pastiCalendario !== false;
  const limite = oraLocale(new Date(Date.now() - 60 * 864e5));   // si registrano le voci degli ultimi 60 giorni
  for (const col of VOCI_CAL) for (const x of S[col] || []) {
    const t = x[campoTempo(col)] || "";
    const ev = !x.deleted && attivo && t >= limite.slice(0, t.length) ? eventoVoce(col, x) : null;
    if (!ev) {
      const vitD = col === "dosi" && /vitamina\s*d/i.test(x.farmaco || "");
      if (x.calEventId && (x.deleted || !attivo) && !vitD) {
        try { await gapi(`${CAL}/calendars/${cal}/events/${x.calEventId}`, { method: "DELETE" }); } catch (e) { if (!/not found|deleted|410|404/i.test(e.message)) throw e; }
        x.calEventId = ""; x.calSig = ""; x.updatedAt = Date.now();
      }
      continue;
    }
    const sig = JSON.stringify(ev);
    if (x.calEventId && x.calSig === sig) continue;
    let r;
    if (!x.calEventId) {   // l'altro telefono potrebbe averlo già creato
      const j = await gapi(`${CAL}/calendars/${cal}/events?${qs({ privateExtendedProperty: "voceId=" + x.id, maxResults: 5 })}`);
      const gia = (j.items || []).filter(e => e.status !== "cancelled");
      if (gia.length) { x.calEventId = gia[0].id; for (const e of gia.slice(1)) { try { await gapi(`${CAL}/calendars/${cal}/events/${e.id}`, { method: "DELETE" }); } catch {} } }
    }
    if (x.calEventId) {
      try { r = await gapi(`${CAL}/calendars/${cal}/events/${x.calEventId}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(ev) }); }
      catch (e) { if (!/not found|404|410/i.test(e.message)) throw e; }
    }
    if (!r) r = await gapi(`${CAL}/calendars/${cal}/events`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(ev) });
    x.calEventId = r.id; x.calSig = sig; x.calUpdated = r.updated || ""; x.updatedAt = Date.now();
  }
}
/* eventi collegati a una voce dell'app (pasti compresi): id evento → voce */
function mappaVociCalendario() {
  const m = new Map();
  for (const col of ["pasti", ...VOCI_CAL]) for (const x of S[col] || []) if (x.calEventId) m.set(x.calEventId, { col, x });
  return m;
}
const tempoDaEvento = (e, col) => col === "misure" || col === "giornate" ? (e.start?.date || (e.start?.dateTime ? oggiISO(new Date(e.start.dateTime)) : null)) : (e.start?.dateTime ? oraLocale(new Date(e.start.dateTime)) : null);
/* evento collegato: spostato o cancellato nel calendario → si aggiorna la voce. Restituisce true se cambiata. */
function aggiornaVoceDaEvento(e, { col, x }) {
  if (x.deleted) return false;
  if (e.status === "cancelled") { Object.assign(x, { deleted: true, calEventId: "", calSig: "", updatedAt: Date.now() }); return true; }
  if (!x.calUpdated) { x.calUpdated = e.updated || ""; return false; }   // prima volta: si prende nota e basta
  if (!e.updated || e.updated <= x.calUpdated) return false;
  const t = tempoDaEvento(e, col), k = campoTempo(col);
  let cambiata = false;
  if (t && t !== x[k]) {
    if (col === "pasti") { const dur = x.fine ? Math.round((daOraLocale(x.fine) - daOraLocale(x.quando)) / 60000) : null; x.quando = t; if (dur != null && dur > 0) x.fine = piuMinuti(t, dur); }
    else if (col === "sonno") { x.inizio = t; if (e.end?.dateTime) x.fine = oraLocale(new Date(e.end.dateTime)); }
    else x[k] = t;
    cambiata = true;
  } else if (col === "sonno" && e.end?.dateTime && oraLocale(new Date(e.end.dateTime)) !== x.fine) { x.fine = oraLocale(new Date(e.end.dateTime)); cambiata = true; }
  x.calUpdated = e.updated; x.calSig = "";   // l'app riscrive l'evento nel suo formato
  if (cambiata) x.updatedAt = Date.now();
  return cambiata;
}
/* evento scritto a mano: che voci contiene? (vuoto = non è un pasto/pannolino/…: può essere una visita) */
const RE_VISITA = /visita|pediatr|lopez|dott|dr\.?ssa|medic|controllo|vaccin|bilancio|ostetric|consultori|ecograf|esam|prelievo|analisi|ospedal|pronto soccorso|specialist|appuntament|screening|otorino|oculist|ortoped|cardiolog|neurolog|dermatolog|chirurg|ambulatori/;
function vociDaEvento(e) {
  const t = senzaAccenti(e.summary || ""), tutto = senzaAccenti(`${e.summary || ""} ${e.description || ""}`);
  if (!t.trim() || RE_VISITA.test(t)) return [];
  const ini = e.start?.dateTime ? new Date(e.start.dateTime) : null, fin = e.end?.dateTime ? new Date(e.end.dateTime) : null;
  const quando = ini ? oraLocale(ini) : null, data = ini ? oggiISO(ini) : e.start?.date || null;
  const durata = ini && fin ? Math.round((fin - ini) / 60000) : null;
  const n = re => { const m = t.match(re); return m ? num(m[1]) : null; };
  const out = [];
  /* pasto */
  const sembraPasto = /poppat|seno|allatt|tetta|\bsx\b|\bdx\b|sinistr|destr|biberon|latte|formula|aggiunta|rinforzo|\d\s*ml\b|\bml\b|pasto|mangiat|ciucciat/.test(t) && !/vitamina/.test(t);
  if (quando && sembraPasto) {
    let minSx = n(/(?:\bsx|sinistr\w*)\s*:?\s*(\d+)/) ?? n(/(\d+)\s*(?:min\w*|'|′)?\s*(?:a\s*)?(?:\bsx\b|sinistr)/) ?? 0;
    let minDx = n(/(?:\bdx|destr\w*)\s*:?\s*(\d+)/) ?? n(/(\d+)\s*(?:min\w*|'|′)?\s*(?:a\s*)?(?:\bdx\b|destr)/) ?? 0;
    const ml = n(/(\d+)\s*ml\b/) ?? n(/(?:biberon|formula|aggiunta|rinforzo|latte)\D{0,14}?(\d{2,3})\b/);
    if (!minSx && !minDx && /poppat|seno|allatt|tetta|ciucciat|\bsx\b|\bdx\b|sinistr|destr/.test(t)) {
      const m = n(/(\d+)\s*(?:min|'|′)/) ?? (durata && durata <= 120 ? durata : null);
      if (m) { if (/\bdx\b|destr/.test(t) && !/\bsx\b|sinistr/.test(t)) minDx = m; else if (/\bsx\b|sinistr/.test(t) && !/\bdx\b|destr/.test(t)) minSx = m; else { minSx = Math.ceil(m / 2); minDx = m - minSx; } }
    }
    const minuti = minSx + minDx || null, seno = minSx && minDx ? "entrambi" : minSx ? "sx" : minDx ? "dx" : "";
    out.push({ col: "pasti", dati: { quando, fine: minuti ? piuMinuti(quando, minuti) : "", seno, minuti, minSx: minSx || null, minDx: minDx || null, primo: "", cambio: "", finito: seno === "entrambi" ? "" : seno,
      ml: ml || null, latte: ml ? (/materno|tirato/.test(t) ? "materno" : "artificiale") : "", note: !minuti && !ml ? "Dal calendario: " + (e.summary || "") : "" } });
  }
  /* pannolino */
  const cacca = /cacc|feci|scaric|popo|evacu/.test(t), pipi = /\bpip|bagnat/.test(t) || (/pannolin/.test(t) && !cacca);
  if (quando && (pipi || cacca)) {
    const colore = /mecon|\bner/.test(t) ? "meconio" : /senape/.test(t) ? "senape" : /verd/.test(t) ? "verde" : /giall/.test(t) ? "giallo" : /marron/.test(t) ? "marrone" : /bianc|grig|chiar|stucco/.test(t) ? "chiaro" : /sangu|ross/.test(t) ? "sangue" : "";
    out.push({ col: "pannolini", dati: { quando, pipi, cacca, colore: cacca ? colore : "", consistenza: cacca ? (/liquid/.test(t) ? "liquida" : /morbid|molle|grumos/.test(t) ? "molle" : /formata/.test(t) ? "formata" : /\bdur/.test(t) ? "dura" : "") : "", note: "" } });
  }
  /* farmaci */
  if (quando && /vitamina\s*d\b|\bvit\.?\s*d\b/.test(t)) out.push({ col: "dosi", dati: { farmaco: VIT_D, dose: "", quando } });
  else if (quando && /tachipirina|paracetamolo|ibuprofene|nurofen|farmaco|medicin|sciroppo|gocce|supposta|antibiotic|simeticone|probiotic/.test(t))
    out.push({ col: "dosi", dati: { farmaco: (e.summary || "").replace(/^[^\p{L}\d]+/u, "").trim(), dose: "", quando } });
  /* febbre */
  const tm = t.match(/\b(3[4-9]|4[0-2])[.,](\d)\b/);
  if (quando && ((tm && /febbre|temp|°|grad/.test(tutto)) || /febbre/.test(t))) out.push({ col: "diario", dati: { quando, temp: tm ? num(tm[1] + "." + tm[2]) : null, sintomi: [], note: tm ? "" : (e.summary || "") } });
  /* peso */
  const pm = t.match(/peso\D{0,6}(\d+(?:[.,]\d+)?)\s*(kg|gr?\b)?/);
  if (data && pm) { let v = num(pm[1]); if ((pm[2] && pm[2] !== "kg") || v > 100) v = v / 1000; if (v > 1 && v < 30) out.push({ col: "misure", dati: { data, peso: Math.round(v * 1000) / 1000, note: "" } }); }
  /* sonno */
  if (quando && fin && durata > 10 && /dorm|nanna|sonno|addorment|pisolin/.test(t)) out.push({ col: "sonno", dati: { inizio: quando, fine: oraLocale(fin), note: "" } });
  return out;
}
/* crea le voci di un evento scritto a mano; la prima resta collegata all'evento (che l'app riscrive nel suo formato) */
function creaVociDaEvento(e, voci) {
  let nuove = 0, collegata = false;
  voci.forEach(v => {
    if (diarioSemplice() && ["pasti", "pannolini"].includes(v.col)) return;   // con il diario semplice non si registrano singoli pasti e pannolini
    const k = campoTempo(v.col);
    let x = attivi(v.col).find(y => y[k] === v.dati[k] && (v.col !== "pannolini" || (!!y.pipi === v.dati.pipi && !!y.cacca === v.dati.cacca)) && (v.col !== "dosi" || y.farmaco === v.dati.farmaco));
    if (!x) { x = { id: uid(), creato: Date.now(), creatoDa: G.email || "", chi: "dal calendario", ...v.dati, dalCalendario: true, updatedAt: Date.now() }; S[v.col].push(x); nuove++; }
    if (!collegata && !x.calEventId) { Object.assign(x, { calEventId: e.id, calSig: "", calUpdated: "", updatedAt: Date.now() }); collegata = true; }
  });
  return nuove;
}

function apriNotte() {
  if (soloLettura()) return toast("Sei in sola lettura");
  let el = document.getElementById("notte");
  if (!el) { el = document.createElement("div"); el.id = "notte"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Modalità notte"); document.body.appendChild(el); }
  el.dataset.temaPrima = document.documentElement.dataset.theme || "";
  document.documentElement.dataset.theme = "dark";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", "#000000");
  el.hidden = false; disegnaNotte(); ls.set("notteAperta", true);
}
function chiudiNotte() {
  const el = document.getElementById("notte"); if (!el) return;
  el.hidden = true;
  applicaTema();
  ls.set("notteAperta", false); render();
}
function disegnaNotte() {
  const el = document.getElementById("notte"); if (!el || el.hidden) return;
  const ora = new Date(), u = pastiOrd()[0], pp = poppataInCorso(), sn = sonnoInCorso(), ml = mlPerPasto(), vit = typeof vitDOggi === "function" ? vitDOggi() : null;
  const prox = prossimoPasto();
  const s = prossimoSeno();
  el.innerHTML = `<div class="notte-in">
    <div class="notte-testa"><div><div class="notte-ora">${pad(ora.getHours())}:${pad(ora.getMinutes())}</div>
      <div class="notte-sub">${prox ? (prox > ora ? `Prossimo pasto alle ${pad(prox.getHours())}:${pad(prox.getMinutes())} (tra ${traQuanto(prox - ora)})` : `<b style="color:#F0A24B">Ora del pasto</b> (previsto alle ${pad(prox.getHours())}:${pad(prox.getMinutes())})`) : ""}${u ? `<br>Ultimo: ${u.quando.slice(11)} · ${esc(testoPastoCal(u))}` : ""}</div></div>
      <button type="button" class="notte-esci" data-act="notte-chiudi" aria-label="Esci dalla modalità notte">✕</button></div>
    ${pp ? `<div class="notte-blocco"><div class="notte-grande">⏱️ ${Math.floor(pp.minSx + pp.minDx + minutiSegmento(pp))} min · seno ${pp.seno === "sx" ? "sinistro" : "destro"}</div>
        <div class="notte-griglia"><button type="button" class="nb" data-act="poppata-cambia">🔄 Cambia seno</button><button type="button" class="nb nb-pri" data-act="notte-fine-poppata">⏹️ Fine poppata</button></div></div>`
      : `<div class="notte-griglia">
        <button type="button" class="nb ${s === "sx" ? "nb-pri" : ""}" data-act="notte-poppata" data-seno="sx">🤱 Seno sinistro</button>
        <button type="button" class="nb ${s === "dx" ? "nb-pri" : ""}" data-act="notte-poppata" data-seno="dx">🤱 Seno destro</button>
        <button type="button" class="nb" data-act="notte-biberon">🍼 Biberon ${ml || ""}${ml ? " ml" : ""}</button>
        <button type="button" class="nb" data-act="notte-ripeti" ${u ? "" : "disabled"}>🔁 Ripeti ultimo</button></div>`}
    <div class="notte-griglia">
      <button type="button" class="nb" data-act="notte-pann" data-tipo="pipi">💧 Pipì</button>
      <button type="button" class="nb" data-act="notte-pann" data-tipo="cacca">💩 Cacca</button>
      <button type="button" class="nb" data-act="notte-pann" data-tipo="entrambi">💧💩 Entrambe</button>
      ${sn ? `<button type="button" class="nb" data-act="sonno-sveglio">☀️ Sveglio (dorme da ${hhmmDurata(durataMin(sn))})</button>` : `<button type="button" class="nb" data-act="sonno-dorme">😴 Si è addormentato</button>`}
      ${vit ? "" : `<button type="button" class="nb" data-act="vitd-data">💊 Vitamina D data</button>`}
      <button type="button" class="nb" data-act="notte-annulla" ${ultimaAzioneNotte && Date.now() - ultimaAzioneNotte.quando < 5 * 60000 ? "" : "disabled"}>↩️ Annulla l'ultimo</button>
    </div>
    <div class="notte-nota">Un tocco = segnato adesso. Per correggere l'ora, esci e apri la voce dall'elenco.</div></div>`;
}
setInterval(() => { const el = document.getElementById("notte"); if (el && !el.hidden) disegnaNotte(); }, 20000);

/* azioni da link (Comandi rapidi dell'iPhone, scorciatoie Android): …/gioele/#azione=pipi */
async function eseguiAzioneDaLink(az, par) {
  const azioni = {
    notte: () => apriNotte(), pipi: () => pannolinoSubito("pipi"), cacca: () => pannolinoSubito("cacca"), entrambi: () => pannolinoSubito("entrambi"),
    biberon: () => biberonSubito(num(par.get("ml"))), ripeti: () => ripetiUltimoPasto(), vitd: () => segnaVitaminaD(),
    dorme: () => addormentato(), sveglio: () => sveglio(), "seno-sx": () => avviaPoppata("sx"), "seno-dx": () => avviaPoppata("dx"), fine: () => finePoppataSubito()
  };
  if (!azioni[az]) return;
  if (soloLettura() && az !== "notte") return toast("Sei in sola lettura");
  await azioni[az]();
}

/* =====================================================================
   BLOCCO CON FACE ID / TOUCH ID (WebAuthn) + codice di riserva
   Resta tutto sul telefono: serve a non far vedere i dati a chi prende il telefono.
   ===================================================================== */
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const daB64u = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
async function hashCodice(c) { const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("gioele:" + c)); return b64u(h); }
const bloccoAttivo = () => !!ls.get("bloccoCred", null) || !!ls.get("bloccoPin", null);
async function attivaBlocco() {
  const pin = prompt("Scegli un codice di riserva (4-8 cifre), da usare se Face ID non funziona:");
  if (pin == null) return;
  if (!/^\d{4,8}$/.test(pin)) return toast("Il codice deve avere da 4 a 8 cifre", 4000);
  ls.set("bloccoPin", await hashCodice(pin));
  if (window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable?.()) {
    try {
      const cred = await navigator.credentials.create({ publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)), rp: { name: "Gioele" },
        user: { id: crypto.getRandomValues(new Uint8Array(16)), name: "gioele", displayName: "App Gioele" },
        pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
        authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "discouraged" }, timeout: 60000 } });
      ls.set("bloccoCred", b64u(cred.rawId));
      toast("🔒 Blocco attivo con Face ID e codice di riserva", 4000);
    } catch (e) { toast("Face ID non attivato (" + e.name + "): resta il blocco con il codice", 5000); }
  } else toast("🔒 Blocco attivo con il codice (Face ID non disponibile su questo dispositivo)", 5000);
  render();
}
function disattivaBlocco() { if (!confirm("Togliere il blocco dell'app su questo telefono?")) return; ls.del("bloccoCred"); ls.del("bloccoPin"); toast("Blocco tolto"); render(); }
function mostraBlocco() {
  if (!bloccoAttivo() || document.getElementById("blocco")) return;
  const el = document.createElement("div"); el.id = "blocco";
  el.innerHTML = `<div class="blocco-in"><img src="icona-192.png" alt="" width="72" height="72" style="border-radius:18px">
    <h2 style="margin:14px 0 4px">Gioele</h2><div class="small" style="opacity:.8;margin-bottom:18px">App bloccata</div>
    ${ls.get("bloccoCred", null) ? `<button type="button" class="btn pri" id="sbloccaFace" style="font-size:18px;padding:14px 22px">🔓 Sblocca con Face ID</button>` : ""}
    <form id="sbloccaPin" style="margin-top:16px;display:flex;gap:8px;justify-content:center"><input type="password" inputmode="numeric" autocomplete="off" placeholder="Codice" aria-label="Codice di sblocco" style="width:140px;text-align:center;font-size:20px"><button class="btn">OK</button></form>
    <div id="bloccoErr" class="small" style="color:#F2776C;margin-top:8px"></div></div>`;
  document.body.appendChild(el);
  const ok = () => { el.remove(); ls.set("ultimoSblocco", Date.now()); };
  el.querySelector("#sbloccaFace")?.addEventListener("click", async () => {
    try {
      await navigator.credentials.get({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), allowCredentials: [{ type: "public-key", id: daB64u(ls.get("bloccoCred")) }], userVerification: "required", timeout: 60000 } });
      ok();
    } catch (e) { el.querySelector("#bloccoErr").textContent = "Face ID non riuscito: usa il codice."; }
  });
  el.querySelector("#sbloccaPin").addEventListener("submit", async ev => {
    ev.preventDefault(); const v = ev.target.querySelector("input").value;
    if (await hashCodice(v) === ls.get("bloccoPin")) ok(); else { el.querySelector("#bloccoErr").textContent = "Codice sbagliato"; ev.target.querySelector("input").value = ""; }
  });
}
/* si richiede lo sblocco all'apertura e dopo 5 minuti in sottofondo */
let nascostaDa = 0;
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") nascostaDa = Date.now();
  else if (bloccoAttivo() && nascostaDa && Date.now() - nascostaDa > 5 * 60000) mostraBlocco();
});

/* =====================================================================
   BACKUP AUTOMATICO SETTIMANALE NELLA CARTELLA DRIVE
   ===================================================================== */
async function backupSettimanale() {
  if (!S.config.folderId || soloLettura()) return;
  if (S.config.ultimoBackup && Date.now() - S.config.ultimoBackup < 7 * 864e5) return;
  if (!S.config.backupFolderId) {
    const tr = await driveCerca(`name='Copie di sicurezza' and '${S.config.folderId}' in parents and trashed=false`, "files(id)");
    if (tr.length) S.config.backupFolderId = tr[0].id;
    else S.config.backupFolderId = (await gapi(`${DRIVE}/files?fields=id&supportsAllDrives=true`, { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Copie di sicurezza", mimeType: "application/vnd.google-apps.folder", parents: [S.config.folderId] }) })).id;
  }
  await driveCarica({ nome: `gioele-backup-${oggiISO()}.json`, mime: "application/json", parents: [S.config.backupFolderId], blob: new Blob([JSON.stringify(S)], { type: "application/json" }) });
  S.config.ultimoBackup = Date.now();
  /* si tengono le ultime 8 copie */
  const vecchie = (await driveCerca(`'${S.config.backupFolderId}' in parents and trashed=false and name contains 'gioele-backup-'`, "files(id,name)")).sort((a, b) => b.name.localeCompare(a.name)).slice(8);
  for (const f of vecchie) { try { await gapi(`${DRIVE}/files/${f.id}?supportsAllDrives=true`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ trashed: true }) }); } catch {} }
}

/* =====================================================================
   SCHEDE IN "ALTRO": blocco e scorciatoie
   ===================================================================== */
function cardsAltroExtra() {
  const base = `${location.origin}${location.pathname}`;
  const scorc = [["notte", "🌙 Modalità notte"], ["biberon", "🍼 Biberon (ml del giorno)"], ["ripeti", "🔁 Ripeti l'ultimo pasto"], ["pipi", "💧 Pipì"], ["cacca", "💩 Cacca"], ["dorme", "😴 Si è addormentato"], ["sveglio", "☀️ Si è svegliato"], ["vitd", "💊 Vitamina D data"]];
  return `${cardTema()}
  <h2>Blocco dell'app</h2>
  <div class="card small">${bloccoAttivo() ? `🔒 <b>Attivo</b>: all'apertura (e dopo 5 minuti in sottofondo) l'app chiede Face ID o il codice.<div class="btns"><button type="button" class="btn bad" data-act="blocco-togli">Togli il blocco</button></div>`
    : `Protegge i dati sanitari e i documenti di Gioele con <b>Face ID</b> (o il codice) quando apri l'app su questo telefono.<div class="btns"><button type="button" class="btn" data-act="blocco-attiva">🔒 Attiva il blocco</button></div>`}</div>
  <h2>Azioni con un tocco</h2>
  <div class="card small">Ogni link segna subito l'azione aprendo l'app. Su Android tieni premuta l'icona di Gioele per le scorciatoie principali. Su iPhone, nell'app <b>Comandi</b>, crea un comando “Apri URL” con uno di questi indirizzi e mettilo sulla schermata Home o su “Tocca il retro” (Impostazioni → Accessibilità → Tocco). <i>Nota: su iPhone i Comandi aprono il link in Safari, che ha una memoria separata dall'app installata: su iPhone conviene usare la modalità notte.</i>
    ${scorc.map(([a, t]) => `<div class="slot"><span>${t}</span><button type="button" class="btn sm" data-act="copia-link" data-link="${esc(base + "#azione=" + a)}">📋 Copia link</button></div>`).join("")}</div>`;
}

/* =====================================================================
   AZIONI (dal gestore principale)
   ===================================================================== */
async function azioneExtra(act, b, e) {
  switch (act) {
    case "notte-apri": apriNotte(); return true;
    case "grafico-apri": apriGrafico(b.dataset.g); return true;
    case "resoconto-pasti": formResocontoPasti(); return true;
    case "blocco-apri": formBlocco(); return true;
    case "blocco-pasto": aggiungiRigaBlocco("pasto"); return true;
    case "blocco-pann": aggiungiRigaBlocco("pann"); return true;
    case "blocco-togli": b.closest(".rigaBlocco")?.remove(); aggiornaBlocco(); return true;
    case "blocco-svuota": ls.del("bozzaBlocco"); formBlocco(); return true;
    case "tema": ls.set("tema", b.dataset.tema); applicaTema(); render(); toast(TEMI[b.dataset.tema]); return true;
    case "notte-chiudi": chiudiNotte(); return true;
    case "notte-poppata": avviaPoppata(b.dataset.seno); disegnaNotte(); return true;
    case "notte-fine-poppata": await finePoppataSubito(); disegnaNotte(); return true;
    case "notte-biberon": await biberonSubito(); disegnaNotte(); return true;
    case "notte-ripeti": await ripetiUltimoPasto(); disegnaNotte(); return true;
    case "notte-pann": await pannolinoSubito(b.dataset.tipo); disegnaNotte(); return true;
    case "notte-annulla": await annullaUltima(); return true;
    case "ripeti-pasto": await ripetiUltimoPasto(); return true;
    case "sonno-dorme": await addormentato(); disegnaNotte(); return true;
    case "sonno-sveglio": await sveglio(); disegnaNotte(); return true;
    case "sonno-nuovo": formSonno(); return true;
    case "apri-sonno": formSonno(S.sonno.find(x => x.id === b.dataset.id)); return true;
    case "pg-spunta": await spuntaPrimiGiorni(b.dataset.k, b.checked); return true;
    case "blocco-attiva": await attivaBlocco(); return true;
    case "blocco-togli": disattivaBlocco(); return true;
    case "copia-link": try { await navigator.clipboard.writeText(b.dataset.link); toast("Link copiato"); } catch { prompt("Copia il link:", b.dataset.link); } return true;
  }
  return false;
}

/* avvio: link con azioni, blocco */
async function avvioExtra() {
  const h = new URLSearchParams(location.hash.slice(1));
  ls.del("ponte"); ls.del("ponteChiave");   // impostazioni di una versione precedente, non più usate
  mostraBlocco();
  const az = h.get("azione");
  if (az) { history.replaceState(null, "", location.pathname); await eseguiAzioneDaLink(az, h); render(); }
  else if (ls.get("notteAperta", false)) { if (diarioSemplice()) ls.set("notteAperta", false); else apriNotte(); }
}
window.addEventListener("hashchange", async () => {
  const h = new URLSearchParams(location.hash.slice(1)), az = h.get("azione");
  if (az) { history.replaceState(null, "", location.pathname); await eseguiAzioneDaLink(az, h); render(); }
});
