// Calendario ⇄ app per pasti, pannolini, farmaci, febbre, sonno e misure
const { chromium, devices } = require('playwright');
const drive = { files: {}, n: 0 }, cal = { events: {}, acl: [], n: 0 }; const log = [];
async function mock(ctx, email) {
  await ctx.route('https://accounts.google.com/gsi/client', r => r.fulfill({ contentType: 'text/javascript', body: `window.google={accounts:{oauth2:{hasGrantedAllScopes:()=>true,revoke(){},initTokenClient(o){return{requestAccessToken(){setTimeout(()=>o.callback({access_token:'tok',expires_in:3600}),10)}}}}}}` }));
  await ctx.route(/googleapis\.com/, async r => {
    const req = r.request(), u = new URL(req.url()), m = req.method(), path = u.pathname;
    log.push(email + ' ' + m + ' ' + path);
    const j = (o, s = 200) => r.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(o) });
    if (path === '/oauth2/v3/userinfo') return j({ email });
    if (path === '/drive/v3/files' && m === 'GET') { const q = u.searchParams.get('q'); return j({ files: Object.values(drive.files).filter(f => q.includes(f.name) && f.acc[email]).map(f => ({ id: f.id, name: f.name })) }); }
    if (path === '/drive/v3/files' && m === 'POST') { const b = JSON.parse(req.postData()); const id = 'F' + (++drive.n); const par = drive.files[b.parents?.[0]]; drive.files[id] = { id, ...b, acc: par ? par.acc : { [email]: 'owner' } }; return j({ id }); }
    if (path.startsWith('/upload/drive/v3/files')) {
      const body = req.postDataBuffer().toString('latin1'); const parts = body.split(/--[-\w]+/).filter(x => x.includes('Content-Disposition'));
      const meta = JSON.parse(parts[0].split('\r\n\r\n')[1].trim()); const content = parts[1].split('\r\n\r\n').slice(1).join('\r\n\r\n').replace(/\r\n$/, '');
      if (m === 'POST') { const id = 'F' + (++drive.n); const par = drive.files[meta.parents?.[0]]; drive.files[id] = { id, ...meta, content, acc: par ? par.acc : { [email]: 'owner' } }; return j({ id }); }
      const id = path.split('/').pop(); if (drive.files[id].acc[email] === 'reader') return j({ error: { message: 'forbidden' } }, 403); drive.files[id].content = content; return j({ id });
    }
    let mm;
    if ((mm = path.match(/^\/drive\/v3\/files\/(\w+)\/permissions$/))) {
      if (m === 'POST') { const b = JSON.parse(req.postData()); drive.files[mm[1]].acc[b.emailAddress] = b.role; return j({}); }
      return j({ permissions: Object.entries(drive.files[mm[1]].acc).map(([e, role]) => ({ emailAddress: e, role })) });
    }
    if ((mm = path.match(/^\/drive\/v3\/files\/(\w+)$/))) { const f = drive.files[mm[1]]; if (!f || !f.acc[email]) return j({ error: { message: 'not found' } }, 404);
      if (u.searchParams.get('alt') === 'media') return r.fulfill({ status: 200, contentType: f.mimeType || 'application/octet-stream', body: f.content });
      if ((u.searchParams.get('fields') || '').includes('capabilities')) return j({ capabilities: { canEdit: f.acc[email] !== 'reader' } });
      return j({ id: f.id, trashed: false }); }
    if (path === '/calendar/v3/calendars' && m === 'POST') return j({ id: 'cal1@group' });
    if (path.includes('/acl')) { cal.acl.push(JSON.parse(req.postData())); return j({}); }
    if (path.includes('/calendarList')) return j({});
    if (path.match(/\/events$/) && m === 'GET') { const f = u.searchParams.get('privateExtendedProperty'); const [k, v] = (f || '=').split('='); return j({ items: Object.entries(cal.events).filter(([, e]) => (!f || e.extendedProperties?.private?.[k] === v) && (u.searchParams.get('showDeleted') === 'true' || e.status !== 'cancelled')).map(([id, e]) => ({ id, ...e })) }); }
    if (path.match(/\/events$/) && m === 'POST') { const id = 'E' + (++cal.n); cal.events[id] = { ...JSON.parse(req.postData()), updated: new Date().toISOString(), status: 'confirmed' }; return j({ id, updated: cal.events[id].updated }); }
    if ((mm = path.match(/\/events\/(\w+)$/))) { if (m === 'DELETE') { cal.events[mm[1]].status = 'cancelled'; cal.events[mm[1]].updated = new Date().toISOString(); return r.fulfill({ status: 204 }); } cal.events[mm[1]] = { ...(m === 'PATCH' ? cal.events[mm[1]] : {}), ...JSON.parse(req.postData()), updated: new Date().toISOString(), status: 'confirmed' }; return j({ id: mm[1], updated: cal.events[mm[1]].updated }); }
    return j({ error: { message: 'unmocked ' + path } }, 500);
  });
}
(async () => {
  const b = await chromium.launch(); const errs = [];
  const c = await b.newContext({ ...devices['iPhone 13'], timezoneId: 'Europe/Rome' }); await mock(c, 'simone@x.it');
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('http://localhost:8765/gioele/#cid=123-abc.apps.googleusercontent.com'); await p.waitForTimeout(300);
  await p.evaluate(async () => { ls.set('noBannerInstalla', true); S.config.diarioSemplice = false; Object.assign(S.profilo, { nascita: '2026-11-22', updatedAt: Date.now() }); await salva(false); });
  await p.click('[data-act=collega]'); await p.waitForTimeout(1500);
  const o = await p.evaluate(() => oggiISO()), ev = (id, summary, ini, fine) => { cal.events[id] = { summary, start: ini.length === 10 ? { date: ini } : { dateTime: `${o}T${ini}:00+01:00` }, end: fine.length === 10 ? { date: fine } : { dateTime: `${o}T${fine}:00+01:00` }, updated: new Date().toISOString(), status: 'confirmed' }; };
  // eventi scritti a mano nel calendario Gioele
  ev('M1', 'Pipì', '01:00', '01:05'); ev('M2', 'Cacca verde', '02:00', '02:05'); ev('M3', 'Seno sx 12 dx 8', '03:00', '03:30');
  ev('M4', 'Biberon 60 ml', '04:00', '04:15'); ev('M5', 'Vitamina D', '05:00', '05:05'); ev('M6', 'Febbre 38,2', '06:00', '06:05');
  ev('M7', 'Peso 3,52 kg', o, o); ev('M8', 'Dorme', '07:00', '09:30'); ev('M9', 'Poppata destro', '10:00', '10:20'); ev('M10', 'Visita pediatra controllo', '11:00', '11:30');
  await p.evaluate(() => sincronizza(false)); await p.waitForTimeout(3000);
  const voci = () => p.evaluate(o => ({
    pasti: attivi('pasti').filter(x => x.quando.startsWith(o)).sort((a, b) => a.quando.localeCompare(b.quando)).map(x => `${x.quando.slice(11)} ${x.seno || '-'} sx${x.minSx || 0} dx${x.minDx || 0} ml${x.ml || 0}`).join(' | '),
    pann: attivi('pannolini').sort((a, b) => a.quando.localeCompare(b.quando)).map(x => `${x.quando.slice(11)} pipi${+x.pipi} cacca${+x.cacca} ${x.colore || '-'}`).join(' | '),
    dosi: attivi('dosi').map(x => `${x.quando.slice(11)} ${x.farmaco}`).join(' | '),
    febbre: attivi('diario').map(x => `${x.quando.slice(11)} ${x.temp}`).join(' | '),
    misure: attivi('misure').map(x => `${x.data === o ? 'oggi' : x.data} ${x.peso}`).join(' | '),
    sonno: attivi('sonno').map(x => `${x.inizio.slice(11)}-${x.fine.slice(11)}`).join(' | '),
    visite: visiteAttive().map(v => v.tipo + ' ' + v.motivo).join(' | ')
  }), o);
  const v1 = await voci();
  for (const [k, x] of Object.entries(v1)) console.log('dal calendario ' + k + ':', x);
  console.log('messaggio:', await p.evaluate(() => SY.daCalendario));
  console.log('evento M3 riscritto:', cal.events['M3'].summary, '| collegato:', cal.events['M3'].extendedProperties?.private?.gioele);
  console.log('evento M1 riscritto:', cal.events['M1'].summary);
  // seconda sincronizzazione: niente doppioni
  await p.evaluate(() => sincronizza(false)); await p.waitForTimeout(2500);
  console.log('2a sinc. uguale:', JSON.stringify(await voci()) === JSON.stringify(v1));
  // dall'app al calendario: un pannolino segnato nell'app
  await p.evaluate(async o => { S.pannolini.push({ id: 'pz', quando: o + 'T12:00', pipi: true, cacca: true, colore: 'senape', chi: 'Simone', updatedAt: Date.now() }); await salva(false); await sincronizza(false); }, o); await p.waitForTimeout(2500);
  const evPz = Object.entries(cal.events).find(([, e]) => e.extendedProperties?.private?.voceId === 'pz');
  console.log('pannolino dell\'app nel calendario:', evPz && evPz[1].summary, evPz && evPz[1].start.dateTime.slice(11, 16));
  // spostato nel calendario alle 12:40
  Object.assign(cal.events[evPz[0]], { start: { dateTime: `${o}T12:40:00+01:00` }, end: { dateTime: `${o}T12:45:00+01:00` }, updated: new Date(Date.now() + 5000).toISOString() });
  await p.evaluate(() => sincronizza(false)); await p.waitForTimeout(2500);
  console.log('spostato nel calendario → app:', await p.evaluate(() => S.pannolini.find(x => x.id === 'pz').quando.slice(11)));
  // pasto spostato e biberon cancellato nel calendario
  const idPasto = await p.evaluate(o => attivi('pasti').find(x => x.quando === o + 'T03:00').calEventId, o);
  Object.assign(cal.events[idPasto], { start: { dateTime: `${o}T03:15:00+01:00` }, end: { dateTime: `${o}T03:35:00+01:00` }, updated: new Date(Date.now() + 9000).toISOString() });
  const idBib = await p.evaluate(o => attivi('pasti').find(x => x.quando === o + 'T04:00').calEventId, o);
  Object.assign(cal.events[idBib], { status: 'cancelled', updated: new Date(Date.now() + 9000).toISOString() });
  await p.evaluate(() => sincronizza(false)); await p.waitForTimeout(2500);
  console.log('dopo spostamento e cancellazione:', (await voci()).pasti);
  console.log('errori:', errs, log.filter(l => l.includes('unmocked')));
  await b.close();
})();
