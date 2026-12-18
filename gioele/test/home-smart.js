// Home "Da fare" e sezioni di Salute che si nascondono quando non servono
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ ...devices['iPhone 13'], timezoneId: 'Europe/Rome' })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('http://localhost:8765/gioele/'); await p.waitForTimeout(400);
  const testo = async () => (await p.textContent('#vista')).replace(/\s+/g, ' ');
  await p.evaluate(async () => { ls.set('noBannerInstalla', true); S.profilo.nascita = '2026-11-22'; await salva(false); vai('home'); });
  console.log('scheda Gioele:', (await testo()).includes('Scheda ›'));
  await p.evaluate(async () => { const d = n => oggiISO(new Date(Date.now() + n * 864e5));
    S.visite.push({ id: 'v1', tipo: 'pediatra', data: d(1), ora: '10:40', stato: 'programmata', luogo: 'Ambulatorio Sondrio – Via Parolo, 18 – Sondrio', updatedAt: 1 },
      { id: 'v2', tipo: 'consultorio', data: d(-2), ora: '14:45', stato: 'programmata', updatedAt: 1 });
    await salva(false); render(); });
  const t = await testo();
  console.log('da fare: domani', /📌 Da fare.*Domani alle 10:40/.test(t), '| visita passata', t.includes("Com'è andata la visita"), '| luogo', t.includes('Ambulatorio Sondrio'));
  console.log('home: tasto Dorme nascosto', await p.locator('#vista [data-act=sonno-dorme]').count() === 0);
  // Salute: a 26 giorni "Primi giorni" c'è, "Sonno" no (diario semplice, nessun sonno), screening da fare
  const chips = () => p.$$eval('.chips-sez [data-act=sez-salute]', l => l.map(x => x.dataset.sez).join(','));
  await p.evaluate(() => { sezSalute = 'pasti'; vai('salute'); });
  console.log('sezioni:', await chips());
  await p.evaluate(async () => { for (const x of SCREENING) S.check.push({ id: x.k, esito: 'normale', fatto: '2026-11-24', updatedAt: 1 }); S.profilo.nascita = '2026-07-01'; await salva(false); render(); });
  console.log('screening fatti e 5 mesi:', await chips());
  await p.click('[data-act=sez-tutte]'); await p.waitForTimeout(100);
  console.log('con Altre:', await chips());
  // la scheda di Gioele è anche in Altro
  await p.evaluate(() => vai('impostazioni')); console.log('Altro ha la scheda:', await p.locator('#vista [data-act=profilo]').count() > 0);
  console.log('errori:', errs); await b.close();
})();
