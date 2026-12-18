// Diario giornaliero semplice: cacca, pipì e pasti regolari (sì / no)
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ ...devices['iPhone 13'], timezoneId: 'Europe/Rome' })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('http://localhost:8765/gioele/'); await p.waitForTimeout(400);
  await p.evaluate(async () => { ls.set('noBannerInstalla', true); ls.set('mioNome', 'Simone'); S.profilo.nascita = '2026-11-22'; await salva(false); vai('home'); });
  const vista = async () => (await p.textContent('#vista')).replace(/\s+/g, ' ');
  // Home: niente tasti Pasto/Pannolino/Notte, c'è il diario di oggi
  console.log('home: tasto Pasto', await p.locator('#vista [data-act=nuovo-pasto]').count(), '| Pannolino', await p.locator('#vista [data-act=nuovo-pannolino]').count(), '| Notte', await p.locator('#vista [data-act=notte-apri]').count(), '| luna in alto nascosta', await p.evaluate(() => document.querySelector('.notte-btn').classList.contains('hidden')));
  console.log('home diario:', (await vista()).includes('Cacca regolare') && (await vista()).includes('Pipì regolare') && (await vista()).includes('Pasti regolari'));
  const oggi = await p.evaluate(() => oggiISO());
  await p.click(`#vista [data-act=giorno-segna][data-k=cacca][data-v="1"]`); await p.waitForTimeout(100);
  await p.click(`#vista [data-act=giorno-segna][data-k=pipi][data-v="1"]`); await p.waitForTimeout(100);
  await p.click(`#vista [data-act=giorno-segna][data-k=pasti][data-v="0"]`); await p.waitForTimeout(100);
  const g = () => p.evaluate(o => { const x = giornataDi(o); return x && `cacca ${x.cacca} pipi ${x.pipi} pasti ${x.pasti} chi ${x.chi}${x.note ? ' nota ' + x.note : ''}`; }, oggi);
  console.log('oggi:', await g(), '| avviso pasti:', (await vista()).includes('Pasti non regolari'));
  // ritocco "No" sui pasti: la scelta si toglie
  await p.click(`#vista [data-act=giorno-segna][data-k=pasti][data-v="0"]`); await p.waitForTimeout(100);
  console.log('dopo ritocco:', await g());
  // Salute → Giornata
  await p.click('#vista a[data-act=vai-salute]'); await p.waitForTimeout(150);
  console.log('sezione:', await p.textContent('[data-act=sez-salute][aria-current]'), '| niente modulo pasti:', await p.locator('#vista [data-act=nuovo-pasto]').count() === 0);
  await p.fill('#giornoNote', 'Un po\' di rigurgito'); await p.dispatchEvent('#giornoNote', 'change'); await p.waitForTimeout(150);
  console.log('nota:', await g());
  // giorno prima: due giorni di fila senza cacca regolare → avviso
  await p.click('[data-act=giorno-vai][aria-label="Giorno prima"]'); await p.waitForTimeout(100);
  await p.click(`#vista [data-act=giorno-segna][data-k=cacca][data-v="0"]`); await p.waitForTimeout(100);
  await p.click('[data-act=giorno-vai][aria-label="Giorno prima"]'); await p.waitForTimeout(100);
  await p.click(`#vista [data-act=giorno-segna][data-k=cacca][data-v="0"]`); await p.waitForTimeout(100);
  await p.click('[data-act=giorno-vai][aria-label="Giorno dopo"]'); await p.waitForTimeout(100);
  console.log('due giorni senza cacca regolare → avviso:', (await vista()).includes('due giorni di fila'));
  console.log('elenco:', (await p.locator('#vista .slot[data-act=giorno-vai]').first().textContent()).replace(/\s+/g, ' ').trim());
  // PDF per l'ostetrica con il diario
  await p.click('#vista [data-act=resoconto-pasti]'); await p.waitForTimeout(150);
  await p.click('#btnCreaRes'); await p.waitForTimeout(2500);
  const t = await p.evaluate(async () => (await testoDaPdf(ultimoRiepilogo)).testo.replace(/\s+/g, ' '));
  console.log('PDF: diario', t.includes('Diario giornaliero'), '| nota', t.includes('rigurgito'), '| senza sezioni vuote', !t.includes('Riepilogo per tipo'));
  await p.click('#sheetFoot button[value=annulla]'); await p.waitForTimeout(100);
  // si può tornare alla registrazione dettagliata e viceversa
  await p.click('#vista [data-act=diario-dettagliato]'); await p.waitForTimeout(150);
  console.log('dettagliata: modulo pasti', await p.locator('#vista [data-act=nuovo-pasto]').count() > 0);
  await p.click('#vista [data-act=diario-semplice]'); await p.waitForTimeout(150);
  console.log('di nuovo semplice:', (await vista()).includes('Pipì regolare'));
  console.log('errori:', errs); await b.close();
})();
