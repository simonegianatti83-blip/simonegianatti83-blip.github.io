// Grafici cliccabili: legenda, valore al tocco, versione grande con spiegazione e tabella
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ ...devices['iPhone 13'], timezoneId: 'Europe/Rome' })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('http://localhost:8765/gioele/'); await p.waitForTimeout(400);
  await p.evaluate(async () => { ls.set('noBannerInstalla', true); S.config.diarioSemplice = false; S.profilo.nascita = '2026-11-22'; const o = oggiISO();
    S.pasti.push({ id: 'a', quando: o + 'T08:00', ml: 60, latte: 'artificiale', updatedAt: 1 }, { id: 'b', quando: o + 'T09:00', seno: 'sx', minSx: 15, minuti: 15, updatedAt: 1 });
    S.misure.push({ id: 'm1', data: '2026-11-22', peso: 3.45, updatedAt: 1 }, { id: 'm2', data: o, peso: 3.5, updatedAt: 1 });
    S.diario.push({ id: 'f1', quando: o + 'T07:00', temp: 38.3, sintomi: ['tosse'], updatedAt: 1 });
    await salva(false); sezSalute = 'pasti'; vai('salute'); });
  const g = p.locator('.grafico').first();
  console.log('pasti titolo:', (await g.locator('b').first().textContent()).trim(), '| legenda:', (await g.textContent()).includes('ml indicati dalla regola'));
  await g.locator('rect[data-tip]').last().click();
  console.log('tocco sulla barra di oggi:', (await g.locator('.tipG').textContent()).trim(), '| foglio aperto:', await p.evaluate(() => sheet.open));
  await g.locator('b').first().click(); await p.waitForTimeout(150);
  console.log('grande aperto:', await p.evaluate(() => sheet.open), '| titolo:', await p.textContent('#sheetTitolo'), '| spiegazione:', (await p.textContent('#sheetBody')).includes('Cosa rappresenta'), '| righe tabella:', await p.locator('#sheetBody table tbody tr').count());
  await p.locator('#sheetBody rect[data-tip]').last().click();
  console.log('tocco nel grande:', (await p.locator('#sheetBody .tipG').textContent()).includes('🍼 1 biberon = 60 ml'));
  await p.click('#sheetFoot button[value=annulla]'); await p.waitForTimeout(100);
  // crescita
  await p.evaluate(() => { sezSalute = 'crescita'; render(); });
  const c = p.locator('.grafico').first();
  await c.locator('circle[data-tip]').last().dispatchEvent('click');
  console.log('crescita punto:', (await c.locator('.tipG').textContent()).trim());
  // febbre
  await p.evaluate(() => { sezSalute = 'febbre'; render(); });
  const f = p.locator('.grafico').first();
  await f.locator('circle[data-tip]').first().click({ force: true });
  console.log('febbre punto:', (await f.locator('.tipG').textContent()).trim());
  await f.locator('b').first().click(); await p.waitForTimeout(150);
  console.log('febbre grande:', await p.textContent('#sheetTitolo'), '| riga:', (await p.textContent('#sheetBody table tbody')).replace(/\s+/g, ' ').trim());
  console.log('errori:', errs); await b.close();
})();
