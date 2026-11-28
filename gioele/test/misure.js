// Misure: niente doppioni nello stesso giorno, eliminazione dalla tabella
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ ...devices['iPhone 13'], timezoneId: 'Europe/Rome' })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  let risposta = true; p.on('dialog', d => { console.log('domanda:', d.message().split('\n')[0]); risposta ? d.accept() : d.dismiss(); });
  await p.goto('http://localhost:8765/gioele/'); await p.waitForTimeout(400);
  await p.evaluate(async () => { ls.set('noBannerInstalla', true); S.profilo.nascita = '2026-11-22';
    S.misure.push({ id: 'n', data: '2026-11-22', peso: 3.45, lunghezza: 50, updatedAt: 1 }, { id: 'a', data: '2026-11-26', peso: 3.3, updatedAt: 1 }); await salva(false); sezSalute = 'crescita'; vai('salute'); });
  const attive = () => p.evaluate(() => misureOrd().map(m => `${m.data} ${m.peso || '-'} ${m.testa || '-'}`).join(' | '));
  // 1) nuova misura sullo stesso giorno → si aggiorna quella esistente
  await p.click('[data-act=nuova-misura] >> nth=0'); await p.fill('input[name=data]', '2026-11-26'); await p.fill('input[name=peso]', '3320'); await p.fill('input[name=testa]', '35');
  await p.click('button[value=ok]'); await p.waitForTimeout(300);
  console.log('1) dopo stessa data (aggiorna):', await attive());
  // 2) rispondendo "Annulla" si crea un doppione, segnalato
  risposta = false;
  await p.click('[data-act=nuova-misura] >> nth=0'); await p.fill('input[name=data]', '2026-11-26'); await p.fill('input[name=peso]', '3900'); await p.click('button[value=ok]'); await p.waitForTimeout(300);
  console.log('2) doppione:', await attive(), '| avviso:', (await p.textContent('#vista')).includes('Più misure nello stesso giorno'));
  // 3) cestino sulla riga del doppione sbagliato
  risposta = true;
  const id = await p.evaluate(() => misureOrd().find(m => m.peso === 3.9).id);
  await p.click(`[data-act=elimina-misura][data-id="${id}"]`); await p.waitForTimeout(300);
  console.log('3) dopo il cestino:', await attive(), '| avviso sparito:', !(await p.textContent('#vista')).includes('Più misure nello stesso giorno'), '| foglio aperto:', await p.evaluate(() => sheet.open));
  console.log('errori:', errs); await b.close();
})();
