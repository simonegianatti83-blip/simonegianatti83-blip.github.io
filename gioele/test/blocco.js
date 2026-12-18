// Più voci insieme: pasti e pannolini salvati in un blocco solo
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ ...devices['iPhone 13'], timezoneId: 'Europe/Rome' })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('http://localhost:8765/gioele/'); await p.waitForTimeout(400);
  await p.evaluate(async () => { ls.set('noBannerInstalla', true); S.config.diarioSemplice = false; ls.set('mioNome', 'Simone'); S.profilo.nascita = '2026-11-22'; await salva(false); sezSalute = 'pasti'; vai('salute'); });
  await p.click('[data-act=blocco-apri] >> nth=0'); await p.waitForTimeout(100);
  console.log('foglio:', await p.textContent('#sheetTitolo'), '| righe iniziali:', await p.locator('.rigaBlocco').count());
  const n = async i => p.locator('.rigaBlocco').nth(i).getAttribute('data-n');
  // riga 1: pasto 01:10 seno sx 12 + dx 8 + 30 ml
  let k = await n(0); await p.fill(`[name=b${k}_ora]`, '01:10'); await p.fill(`[name=b${k}_sx]`, '12'); await p.fill(`[name=b${k}_dx]`, '8'); await p.fill(`[name=b${k}_ml]`, '30');
  // riga 2: pannolino pipì + cacca senape
  await p.click('[data-act=blocco-pann]'); k = await n(1);
  console.log('ora proposta per la nuova riga:', await p.inputValue(`[name=b${k}_ora]`));
  await p.fill(`[name=b${k}_ora]`, '01:30'); await p.check(`[name=b${k}_cacca]`); await p.selectOption(`[name=b${k}_colore]`, 'senape');
  // riga 3: biberon 60 ml alle 05:00 (lascio vuoti i minuti)
  await p.click('[data-act=blocco-pasto]'); k = await n(2); await p.fill(`[name=b${k}_ora]`, '05:00'); await p.fill(`[name=b${k}_ml]`, '60');
  // riga 4: pannolino incompleto (né pipì né cacca) → errore
  await p.click('[data-act=blocco-pann]'); k = await n(3); await p.fill(`[name=b${k}_ora]`, '05:20'); await p.uncheck(`[name=b${k}_pipi]`);
  console.log('riepilogo:', await p.textContent('#riepBlocco'));
  await p.click('button[value=ok]'); await p.waitForTimeout(200);
  console.log('errore:', await p.textContent('#sheetErrore'), '| campo evidenziato:', await p.evaluate(() => document.querySelector('.campo-errore')?.name?.endsWith('_pipi')));
  // chiudo per errore e riapro: le righe sono ancora lì
  await p.click('#sheetFoot button[value=annulla]'); await p.waitForTimeout(100);
  await p.click('[data-act=blocco-apri] >> nth=0'); await p.waitForTimeout(100);
  console.log('bozza ripresa, righe:', await p.locator('.rigaBlocco').count());
  k = await n(3); await p.check(`[name=b${k}_pipi]`);
  await p.click('button[value=ok]'); await p.waitForTimeout(300);
  console.log('messaggio:', await p.locator('.toast').last().textContent(), '| foglio aperto:', await p.evaluate(() => sheet.open));
  const oggi = await p.evaluate(() => oggiISO());
  console.log('pasti:', await p.evaluate(o => attivi('pasti').filter(x => x.quando.startsWith(o)).sort((a, b) => a.quando.localeCompare(b.quando)).map(x => `${x.quando.slice(11)} ${x.seno || '-'} sx${x.minSx || 0} dx${x.minDx || 0} fine${x.fine.slice(11) || '-'} ml${x.ml || 0} ${x.latte || '-'} ${x.chi}`).join(' | '), oggi));
  console.log('pannolini:', await p.evaluate(o => attivi('pannolini').filter(x => x.quando.startsWith(o)).sort((a, b) => a.quando.localeCompare(b.quando)).map(x => `${x.quando.slice(11)} pipi${+x.pipi} cacca${+x.cacca} ${x.colore || '-'}`).join(' | '), oggi));
  console.log('bozza cancellata:', await p.evaluate(() => !ls.get('bozzaBlocco', null)));
  // stesse righe una seconda volta: non si ripetono
  await p.click('[data-act=blocco-apri] >> nth=0'); k = await n(0); await p.fill(`[name=b${k}_ora]`, '05:00'); await p.fill(`[name=b${k}_ml]`, '60');
  await p.click('button[value=ok]'); await p.waitForTimeout(300);
  console.log('doppione:', await p.locator('.toast').last().textContent());
  console.log('errori:', errs); await b.close();
})();
