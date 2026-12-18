// PDF per l'ostetrica: pasti divisi per tipo e pannolini per tipo
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ ...devices['iPhone 13'], timezoneId: 'Europe/Rome' })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('http://localhost:8765/gioele/'); await p.waitForTimeout(400);
  await p.evaluate(async () => { ls.set('noBannerInstalla', true); S.config.diarioSemplice = false; S.profilo.nascita = '2026-11-22';
    const g = n => oggiISO(new Date(Date.now() - n * 864e5));
    S.pasti.push({ id: 'p1', quando: g(1) + 'T08:00', seno: 'entrambi', primo: 'dx', minSx: 10, minDx: 12, minuti: 22, ml: 40, latte: 'artificiale', chi: 'Silvia', updatedAt: 1 },
      { id: 'p2', quando: g(1) + 'T12:00', ml: 60, latte: 'artificiale', updatedAt: 1 }, { id: 'p3', quando: g(0) + 'T07:00', ml: 30, latte: 'materno', updatedAt: 1 },
      { id: 'p4', quando: g(0) + 'T09:30', seno: 'sx', minSx: 15, minuti: 15, updatedAt: 1 });
    S.pannolini.push({ id: 'n1', quando: g(1) + 'T09:00', pipi: true, cacca: true, colore: 'senape', consistenza: 'molle', updatedAt: 1 }, { id: 'n2', quando: g(0) + 'T10:00', pipi: true, updatedAt: 1 });
    S.misure.push({ id: 'm1', data: '2026-11-22', peso: 3.45, updatedAt: 1 }, { id: 'm2', data: g(1), peso: 3.38, updatedAt: 1 });
    S.visite.push({ id: 'v1', tipo: 'ostetrica', data: g(2), ora: '10:00', stato: 'fatta', luogo: 'A domicilio', updatedAt: 1 });
    await salva(false); sezSalute = 'pasti'; vai('salute'); });
  await p.click('[data-act=resoconto-pasti]'); await p.waitForTimeout(150);
  console.log('periodo proposto:', await p.$eval('select[name=periodo] option:checked', o => o.textContent));
  await p.selectOption('select[name=periodo]', { index: 1 });   // ultimi 3 giorni
  await p.fill('textarea[name=note]', 'Rigurgita dopo la poppata serale');
  await p.click('#btnCreaRes'); await p.waitForTimeout(2500);
  console.log('box:', (await p.textContent('#boxResoconto')).replace(/\s+/g, ' ').trim().slice(0, 80));
  const t = await p.evaluate(async () => (await testoDaPdf(ultimoRiepilogo)).testo.replace(/\s+/g, ' '));
  for (const s of ['Resoconto pasti e pannolini', 'Allattamento al seno', 'sinistro 25 min, destro 12 min', 'Latte artificiale (formula)', '100 ml in tutto', 'Latte materno tirato', 'Giallo senape: 1', 'Morbida / grumosa: 1', 'Rigurgita dopo la poppata serale', 'Dettaglio in ordine di ora', 'Seno + Formula', 'iniziato dal destro', 'Silvia'])
    console.log('nel PDF "' + s + '":', t.includes(s));
  console.log('nome file:', await p.evaluate(() => ultimoRiepilogo.name.startsWith('Resoconto pasti e pannolini Gioele')));
  // il pulsante c'è anche nella visita dell'ostetrica
  await p.evaluate(() => formVisita(S.visite.find(v => v.id === 'v1'))); console.log('pulsante nella visita:', await p.locator('#sheetBody [data-act=resoconto-pasti]').count());
  console.log('errori:', errs); await b.close();
})();
