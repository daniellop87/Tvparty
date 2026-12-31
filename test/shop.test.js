// La tienda: qué se abre, qué se cobra y qué se devuelve. Stripe es de mentira y no sale nada a internet.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { createHmac } from 'node:crypto';
import { createServer } from '../server/index.js';
import { Settings } from '../server/settings.js';
import { CLIPS, FREE, PLANS, Shop } from '../server/shop.js';
import { Blog, mark } from '../server/site.js';
import { GAMES } from '../server/games/index.js';
import { open as inDate } from '../server/season.js';
import { Client } from './bot.js';

const key = (c) => c.repeat(32), OWNER = { name: 'Prueba S. L.', nif: 'B00000000', address: 'Calle Falsa 1', email: 'hola@ejemplo.es' };
function stripe() {
  const S = { sessions: {}, calls: [], fail: false };
  S.server = http.createServer((req, res) => {
    let b = ''; req.on('data', (d) => (b += d)).on('end', () => {
      const f = Object.fromEntries(new URLSearchParams(b)), u = req.url, out = (c, m) => res.writeHead(c, { 'content-type': 'application/json' }).end(JSON.stringify(m)); S.calls.push({ m: req.method, u, f, h: req.headers });
      if (req.headers.authorization !== 'Bearer sk_test_abcdefghijkl') return out(401, { error: { type: 'auth' } });
      if (u === '/v1/webhook_endpoints') return out(200, { id: 'we_1', secret: 'whsec_x' });
      if (/\/expire$/.test(u)) { const s = S.sessions[u.split('/').at(-2)]; if (s.payment_status === 'paid') return out(400, { error: { code: 'complete' } }); s.status = 'expired'; return out(200, s); }
      if (u === '/v1/refunds') return S.fail ? out(500, { error: { code: 'x' } }) : out(200, { id: 're_1' });
      if (req.method === 'POST') { const id = `cs_test_${Object.keys(S.sessions).length + 1}`; S.sessions[id] = { id, url: `https://pago.ejemplo/${id}`, payment_status: 'unpaid', status: 'open', currency: 'eur', amount_total: +f['line_items[0][price_data][unit_amount]'], metadata: { pase: f['metadata[pase]'] }, payment_intent: `pi_${id}`, customer_details: { email: 'Quien@Compra.es' } }; return out(200, S.sessions[id]); }
      const s = S.sessions[u.split('/').pop()]; return s ? out(200, s) : out(200, { data: [] });
    });
  });
  return S;
}
async function mount(x = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tienda-')), S = stripe(); await new Promise((r) => S.server.listen(0, '127.0.0.1', r));
  const settings = new Settings(path.join(dir, 'a.json')); settings.save({ url: 'https://juego.ejemplo', shop: { on: true, key: 'sk_test_abcdefghijkl', hook: 'whsec_x', owner: OWNER, ...x } });
  const clock = { t: Date.now() }, file = path.join(dir, '.tienda.json'), shop = new Shop(settings, { file, api: `http://127.0.0.1:${S.server.address().port}`, now: () => clock.t }), s = createServer({ speed: 5, settings, shop, blog: new Blog(path.join(dir, 'b.json')) }); await new Promise((r) => s.server.listen(0, r)); const port = s.server.address().port, url = `http://127.0.0.1:${port}`;
  return { ...s, S, dir, file, shop, settings, clock, port, url, post: async (w, m, h = { 'x-tvparty': '1' }) => { const r = await fetch(`${url}/api/tienda/${w}`, { method: 'POST', headers: h, body: typeof m === 'string' ? m : JSON.stringify(m) }); return { status: r.status, ...(await r.json()) }; }, get: async (p, ua = 'Mozilla/5.0 (X11; Linux)') => { const r = await fetch(url + p, { headers: { 'user-agent': ua } }); return { status: r.status, text: await r.text(), h: r.headers }; },
    close: async () => { for (const c of s.wss.clients) c.terminate(); for (const r of s.hub.rooms.values()) r.stage?.abort(); await new Promise((r) => s.server.close(r)); S.server.closeAllConnections(); S.server.close(); clearTimeout(shop.lazy); fs.rmSync(dir, { recursive: true, force: true }); } };
}
const sign = (raw, t, secret = 'whsec_x') => `t=${t},v1=${createHmac('sha256', secret).update(`${t}.${raw}`).digest('hex')}`;

test('apagada, o a medio configurar, no se cierra ningún juego ni se puede cobrar', async () => {
  const off = new Shop(null); assert.equal(off.on, false); assert.ok(GAMES.every((g) => off.gate(g.id) === '')); await assert.rejects(off.checkout({ plan: 'casa', agree: true }), /gratis/);
  const m = await mount({ owner: { ...OWNER, nif: '' } }); try { assert.equal(m.shop.on, false); assert.match(m.shop.missing.join(), /NIF/); assert.equal((await m.post('pagar', { plan: 'casa', agree: true })).status, 409); } finally { await m.close(); }
});

test('gratis: un buen puñado, siempre los de videoclips, y uno distinto cada día', () => {
  const clock = { t: Date.UTC(2027, 0, 1, 12) }, s = new Shop({ data: { shop: { on: true, key: 'sk_test_x', owner: OWNER } }, url: 'https://x.es' }, { now: () => clock.t }); assert.equal(s.on, true);
  for (const id of FREE) assert.ok(GAMES.some((g) => g.id === id), id); assert.ok(CLIPS.size >= 13 && [...CLIPS].every((id) => FREE.has(id) && s.gate(id) === '')); assert.ok(FREE.size >= 25 && FREE.size < 40);
  const paid = GAMES.filter((g) => !g.season).length - FREE.size, seen = new Set(); for (let i = 0; i < paid; i++) { seen.add(s.daily); assert.equal(s.gate(s.daily), ''); clock.t += 864e5; } assert.equal(seen.size, paid);
  const p = s.gift('casa'); assert.equal(s.gate('golf', p) || s.daily === 'golf', s.daily === 'golf' ? true : 'lock'); s.start(p); assert.ok(GAMES.every((g) => s.gate(g.id, p) === '')); clock.t += 366 * 864e5; assert.ok(GAMES.some((g) => s.gate(g.id, p) === 'lock'));
  const l = s.gift('local'); s.start(l); assert.equal(s.gate('bingo', l), 'clip'); assert.equal(s.gate('golf', l), '');
});

test('comprar: lo que se manda a Stripe, y solo vale si Stripe dice que está pagado', async () => {
  const m = await mount(); try {
    assert.match((await m.post('pagar', { plan: 'casa' })).error, /casilla/); assert.equal((await m.post('pagar', { plan: 'constructor', agree: true })).status, 400); assert.equal((await m.post('pagar', { plan: 'casa', agree: true }, {})).status, 403);
    const { url } = await m.post('pagar', { plan: 'casa', agree: true, cents: 1 }), id = url.split('/').pop(), f = m.S.calls.at(-1).f, code = f['metadata[pase]'];
    assert.equal(f.mode, 'payment'); assert.equal(f['line_items[0][price_data][unit_amount]'], '2999'); assert.equal(f['line_items[0][price_data][tax_behavior]'], 'inclusive'); assert.equal(f['payment_method_types[0]'], undefined); assert.match(f['payment_intent_data[description]'], /PASE-/); assert.match(f.success_url, /^https:\/\/juego\.ejemplo\/gracias\?s=\{CHECKOUT_SESSION_ID\}$/);
    const ask = async () => (await fetch(`${m.url}/api/tienda/pase?s=${id}`)).json(); assert.deepEqual(await ask(), { wait: true }); assert.equal(m.shop.find(code), null);
    // el aviso, falso y verdadero
    const raw = JSON.stringify({ type: 'checkout.session.completed', data: { object: { id, payment_status: 'paid' } } }), t = Math.floor(m.clock.t / 1000);
    assert.equal((await m.post('aviso', raw, { 'stripe-signature': sign(raw, t, 'otra') })).status, 400); assert.equal((await m.post('aviso', raw, { 'stripe-signature': sign(raw, t - 900) })).status, 400); assert.equal((await m.post('aviso', raw, {})).status, 400);
    await m.post('aviso', raw, { 'stripe-signature': sign(raw, t) }); assert.equal(m.shop.find(code), null, 'el aviso dice pagado, pero Stripe no');
    Object.assign(m.S.sessions[id], { payment_status: 'paid', status: 'complete', amount_total: 1 }); assert.deepEqual(await ask(), { wait: true }); m.S.sessions[id].amount_total = 2999;
    assert.equal((await m.post('aviso', raw, { 'stripe-signature': sign(raw, t) })).ok, true); assert.equal((await ask()).code, code); assert.equal(m.shop.report.month.n, 1); assert.equal(m.shop.report.month.cents, 2999); assert.doesNotMatch(JSON.stringify(m.shop.report), /sk_test/);
    const again = new Shop(m.settings, { file: m.file }); assert.equal(again.find(code.toLowerCase().replace(/-/g, ' ')).email, 'quien@compra.es'); assert.equal(fs.statSync(m.file).mode & 0o77, 0); assert.ok(fs.readdirSync(path.join(m.dir, '.copias')).length);
    // devuelto desde Stripe
    const back = JSON.stringify({ type: 'charge.refunded', data: { object: { refunded: true, payment_intent: `pi_${id}` } } }); await m.post('aviso', back, { 'stripe-signature': sign(back, t) }); assert.match(m.shop.trouble(m.shop.find(code)), /devolvió/);
    // sin aviso: se pregunta solo
    const two = await m.post('pagar', { plan: 'fiesta', agree: true }); Object.assign(m.S.sessions[two.url.split('/').pop()], { payment_status: 'paid' }); await m.shop.sweep(); assert.equal(m.shop.report.sales.filter((x) => x.state === 'Sin estrenar').length, 1);
  } finally { await m.close(); }
});

test('desistir: plazos, parte proporcional, y si Stripe falla no se pierde', async () => {
  const m = await mount(); try {
    const buy = async (plan) => { const { url } = await m.post('pagar', { plan, agree: true }), id = url.split('/').pop(); m.S.sessions[id].payment_status = 'paid'; return m.shop.settle(id); }, ask = (p, x) => m.shop.withdraw({ code: p.code, email: ' QUIEN@compra.es', ...x });
    const casa = await buy('casa'); m.shop.start(casa); await assert.rejects(m.shop.withdraw({ code: casa.code, email: 'otro@x.es' }), /No encontramos/); assert.equal((await ask(casa)).cents, 2999); assert.equal(m.shop.live(casa), true); const d = await ask(casa, { go: true }); assert.equal(d.sent, true); assert.match(d.at, /\d{4}/); assert.equal(m.shop.live(casa), false); assert.equal(m.S.calls.at(-1).f.amount, '2999'); await assert.rejects(ask(casa, { go: true }), /ya se ha devuelto/);
    const f = await buy('fiesta'); assert.equal((await ask(f)).cents, 499); m.shop.start(f); m.clock.t += 24 * 36e5; assert.equal((await ask(f)).cents, 250); m.clock.t += 25 * 36e5; await assert.rejects(ask(f), /enteras/);
    const late = await buy('casa'); m.clock.t += 15 * 864e5; await assert.rejects(ask(late), /catorce/);
    const g = await buy('casa'); m.S.fail = true; assert.equal((await ask(g, { go: true })).sent, false); assert.equal(m.shop.report.sales.find((x) => x.code === g.code).owed, true); m.S.fail = false; await m.shop.refund(g); assert.equal(m.shop.report.sales.find((x) => x.code === g.code).owed, false);
    let last; for (let i = 0; i < 8; i++) last = await m.post('desistir', { code: 'PASE-0', email: 'a@b.es' }); assert.equal(last.status, 429);
  } finally { await m.close(); }
});

test('en la partida: candado, pase para todo el salón, una tele por pase y compra desde el móvil', { timeout: 20000 }, async () => {
  const m = await mount(); try {
    const open = async () => { const tv = await new Client(m.port).open({ t: 'tv' }), { code } = await tv.until((x) => x.t === 'hello'); return { tv, code, R: m.hub.rooms.get(code) }; }, enter = async (code, name, x) => { const c = await new Client(m.port).open(); const j = c.until((y) => y.t === 'joined'); c.send({ t: 'join', code, name, avatar: 1, ...x }); await j; return c; }, ask = async (c, x, t = x.t) => { const w = c.until((y) => y.t === t); c.send(x); return w; };
    const a = await open(), eva = await enter(a.code, 'Eva', { key: key('a') }), shut = GAMES.find((g) => g.min === 1 && !FREE.has(g.id) && g.id !== m.shop.daily && !g.season && !g.duo).id;
    assert.equal((await ask(eva, { t: 'cmd', c: 'select', game: shut }, 'room')).shop.shut.length, GAMES.filter((g) => inDate(g)).length - FREE.size - 1); const w = eva.until((x) => x.t === 'lock'); eva.send({ t: 'cmd', c: 'start' }); assert.equal((await w).game, shut); assert.equal(a.R.phase, 'lobby');
    for (let i = 0; i < 30; i++) { a.R.marathon = { left: 5, total: 5, base: new Map() }; a.R.nextMarathon(eva); assert.equal(m.shop.gate(a.R.selected), ''); a.R.stage?.abort(); a.R.toLobby(); } a.R.marathon = null;
    // se compra desde el móvil y llega solo
    const { id } = await ask(eva, { t: 'ticket' }), { url } = await m.post('pagar', { plan: 'fiesta', agree: true, ticket: id }), got = eva.until((x) => x.t === 'pass' && x.fresh); m.S.sessions[url.split('/').pop()].payment_status = 'paid'; await m.shop.sweep(); const { mine } = await got; assert.equal(mine.until, 0, 'no empieza a contar solo');
    const r = eva.until((x) => x.t === 'room' && x.shop?.pass); eva.send({ t: 'pass', code: mine.code, go: true }); assert.equal((await r).shop.shut.length, 0); eva.send({ t: 'cmd', c: 'start' }); await eva.until((x) => x.t === 'view'); assert.equal(a.R.phase, 'game');
    assert.doesNotMatch(JSON.stringify(a.tv.msgs), new RegExp(mine.code));
    // el mismo pase en otra tele, no; al cerrar la primera, sí, y viaja con el perfil
    const b = await open(), leo = await enter(b.code, 'Leo'); assert.match((await ask(leo, { t: 'pass', code: mine.code, go: true })).error, /otra tele/); assert.match((await ask(leo, { t: 'pass', code: 'PASE-2222-2222-2222' })).error, /no existe/);
    for (const c of [a.tv, eva]) c.close(); await new Promise((q) => setTimeout(q, 150)); const c = await open(), eva2 = await enter(c.code, 'Eva', { key: key('a') }); assert.ok(c.R.pass); m.clock.t += 49 * 36e5; c.R.sync(); assert.equal(c.R.gate(shut), 'lock');
    for (const x of [b.tv, leo, c.tv, eva2]) x.close();
  } finally { await m.close(); }
});

test('la web: páginas enteras, datos del titular, buscadores y blog', async () => {
  const m = await mount(); try {
    const map = (await m.get('/sitemap.xml')).text, urls = [...map.matchAll(/<loc>https:\/\/juego\.ejemplo([^<]*)<\/loc>/g)].map((x) => x[1]); assert.ok(urls.length > GAMES.length + 8);
    for (const u of [...urls, '/desistir', '/gracias', '/legal/aviso', '/legal/condiciones', '/legal/privacidad', '/legal/cookies']) { const r = await m.get(u); assert.equal(r.status, 200, u); assert.doesNotMatch(r.text, /undefined|NaN|\[object|null/, u); if (u !== '/descargar') { assert.equal((r.text.match(/<h1/g) || []).length, 1, u); assert.match(r.text, /Desistir del contrato aquí/, u); } for (const [, h] of r.text.matchAll(/href="(\/[^"#]*)/g)) if (!/^\/(css|js|fonts|api|app)\//.test(h)) assert.ok(urls.includes(h) || (await m.get(h)).status === 200, `${u} enlaza a ${h}`); }
    assert.match((await m.get('/legal/aviso')).text, /B00000000/); assert.match((await m.get('/planes')).text, /4,99 €[\s\S]*data-buy|data-buy/); assert.match((await m.get('/', 'Mozilla/5.0 (iPhone) Mobile Safari')).text, /Tu salón/); assert.match((await m.get('/juegos/constructor')).text, /No encontrado/);
    const b = new Blog(path.join(m.dir, 'c.json')), s = b.put({ title: '¿Qué tal, <b>Ñu</b>?', text: '## Hola\n\nTexto <script>x</script> [malo](javascript:alert(1)) y [bueno](/juegos)' }); assert.equal(s, 'que-tal-b-nu-b'); const h = mark(b.all[0].text); assert.doesNotMatch(h, /<script|href="java/); assert.match(h, /<a href="\/juegos">bueno/); const n = b.all.length; b.drop('bingo-musical-en-casa'); assert.equal(b.all.length, n - 1); assert.equal(new Blog(path.join(m.dir, 'c.json')).all.length, n - 1);
    m.settings.save({ shop: { ...m.settings.data.shop, on: false } }); assert.doesNotMatch((await m.get('/planes')).text, /data-buy/); assert.match((await m.get('/', 'Mozilla/5.0 (iPhone) Mobile Safari')).text, /Mando/);
  } finally { await m.close(); }
});

test('Haz Piña solo se anuncia con dirección, y los enlaces cuentan sin saber quién', async () => {
  const m = await mount(); const get = (u) => fetch(m.url + u, { redirect: 'manual', headers: { 'user-agent': 'x' } }), html = async (u) => (await get(u)).text(); try {
    for (const u of ['/', '/planes', '/locales', '/ayuda', '/grupos']) { const t = await html(u); assert.ok(t.includes('Haz Piña') && t.includes('href="/grupos"') && !t.includes('/ir/hazpina'), u); } assert.equal((await get('/ir/hazpina')).status, 404);
    m.settings.save({ shop: { ...m.settings.data.shop, pina: { url: 'https://pina.ejemplo', note: 'Un <b>10 %</b> menos' } } });
    for (const u of ['/', '/planes', '/locales', '/ayuda']) assert.ok((await html(u)).includes('Haz Piña'), u); assert.ok(!(await html('/locales')).includes('<b>10'));
    const r = await get('/ir/hazpina?de=locales'); assert.equal(r.status, 302); assert.equal(r.headers.get('location'), 'https://pina.ejemplo/?utm_source=sofarra&utm_medium=web&utm_campaign=locales'); assert.equal(r.headers.get('set-cookie'), null); assert.match((await get('/ir/hazpina?de=%0d%0aX')).headers.get('location'), /campaign=web$/);
    await html('/?de=hazpina'); assert.equal(m.shop.report.sum.pina, 2); assert.equal(m.shop.report.sum.depina, 1); assert.match(await html('/temporada'), /Ahora, hasta el/);
    const tv = await new Client(m.port).open({ t: 'tv' }), code = (await tv.until((x) => x.t === 'hello')).code; let last; for (let i = 0; i < 11; i++) { const c = await new Client(m.port).open(), w = c.until((x) => x.t === 'joined' || x.t === 'err'); c.send({ t: 'join', code, name: `J${i}`, avatar: 0 }); last = await w; } assert.equal(last.code, 'full'); assert.equal(last.big, '/ir/hazpina?de=sala');
  } finally { await m.close(); }
});

test('del Pase Fiesta al año: se descuenta una vez, a tiempo, y sin trampas con las devoluciones', async () => {
  const m = await mount(); try {
    const start = async (x) => { const { url } = await m.post('pagar', { agree: true, ...x }); return url?.split('/').pop(); }, pay = (id) => { m.S.sessions[id].payment_status = 'paid'; return m.shop.settle(id); };
    const f = await pay(await start({ plan: 'fiesta' })), up = () => m.post('mejora', { code: f.code });
    assert.match((await up()).error, /estrénalo/); m.shop.start(f); const q = await up(); assert.deepEqual([q.cents, q.price, q.off], [2500, '25 €', '4,99 €']); assert.equal(m.shop.brief(f).up.cents, 2500);
    assert.equal((await m.post('pagar', { plan: 'local', agree: true, from: f.code })).status, 400);
    // dos pagos a la vez: el primero se cierra
    const a = await start({ plan: 'casa', from: f.code }), b = await start({ plan: 'casa', from: f.code }); assert.equal(m.S.sessions[a].status, 'expired'); assert.equal(m.S.sessions[b].amount_total, 2500);
    const casa = await pay(b); assert.equal(casa.cents, 2500); assert.match((await up()).error, /ya se descontó/); assert.equal(m.shop.report.sum.up, 1);
    // con el año comprado, la fiesta no se devuelve por separado; al devolver el año, vuelve a contar
    await assert.rejects(m.shop.withdraw({ code: f.code, email: 'quien@compra.es', go: true }), /Desiste primero/); assert.equal((await m.shop.withdraw({ code: casa.code, email: 'quien@compra.es', go: true })).back, '25 €'); assert.equal((await up()).cents, 2500);
    // devolver la fiesta con un pago a medias lo cierra antes
    const c = await start({ plan: 'casa', from: f.code }); await m.shop.withdraw({ code: f.code, email: 'quien@compra.es', go: true }); assert.equal(m.S.sessions[c].status, 'expired'); assert.match((await up()).error, /devolvió/);
    const g = await pay(await start({ plan: 'fiesta' })); m.shop.start(g); m.clock.t += (2 + 13) * 864e5; assert.ok(m.shop.credit(g)); m.clock.t += 2 * 864e5; assert.equal(m.shop.credit(g), null);
    const free = m.shop.gift('fiesta'); m.shop.start(free); assert.equal(m.shop.credit(free), null);
  } finally { await m.close(); }
});

test('administración: pases, textos, juegos, contenido, salas y copia', async () => {
  const m = await mount(); try {
    await m.settings.setPass('secreto123'); let jar = '';
    const raw = (method, w, b, head = { 'x-tvparty': '1' }) => fetch(`${m.url}/api/ajustes/${w}`, { method, headers: { ...head, cookie: jar }, body: b && JSON.stringify(b) }), go = async (...a) => { const r = await raw(...a); return { ...(await r.json()), status: r.status }; };
    for (const w of ['ventas', 'copia', 'salas']) assert.equal((await raw('GET', w)).status, 401); assert.equal((await go('POST', 'forzar', {})).status, 401);
    const inn = await raw('POST', 'entrar', { pass: 'secreto123' }); jar = inn.headers.get('set-cookie').split(';')[0]; assert.equal((await go('POST', 'textos', { h1: 'x' }, {})).status, 403);
    // pases
    const { url } = await m.post('pagar', { plan: 'casa', agree: true }), id = url.split('/').pop(); m.S.sessions[id].payment_status = 'paid'; await m.shop.settle(id); const p = m.shop.sold[0], gift = m.shop.gift('fiesta', '=1+1');
    m.shop.start(p); const was = p.until; assert.equal((await go('POST', 'pase', { code: p.code, do: 'alargar', days: 7 })).status, 200); assert.equal(p.until - was, 7 * 864e5);
    await go('POST', 'pase', { code: gift.code, do: 'alargar', days: 1 }); m.shop.start(gift); assert.equal(gift.until - gift.from, 72 * 36e5); assert.equal((await go('POST', 'pase', { code: gift.code, do: 'devolver' })).status, 400);
    await go('POST', 'pase', { code: p.code, do: 'anular' }); assert.equal(m.shop.live(p), false); await go('POST', 'pase', { code: p.code, do: 'recuperar' }); assert.equal(m.shop.live(p), true);
    assert.equal((await go('POST', 'pase', { code: p.code, do: 'devolver', cents: 999999 })).status, 400); const out = await go('POST', 'pase', { code: p.code, do: 'devolver', cents: 1000 }); assert.equal(m.S.calls.at(-1).f.amount, '1000'); assert.equal(out.shop.month.cents, 1999); assert.equal((await go('POST', 'pase', { code: p.code, do: 'devolver' })).status, 400);
    const csv = await (await raw('GET', 'ventas')).text(); assert.match(csv, /quien@compra\.es/); assert.match(csv, /"'=1\+1"/);
    // la web
    assert.equal((await go('POST', 'textos', { insta: 'javascript:alert(1)' })).status, 400); await go('POST', 'textos', { h1: 'Hoy <b>se lía</b>', note: 'Oferta', noteUrl: '/planes', faq: [['¿Va?', 'Sí, **mucho**.']] });
    const home = (await m.get('/')).text; assert.ok(!home.includes('<b>se lía') && home.includes('se lía') && home.includes('<strong>mucho</strong>') && home.includes('class="noteb"'));
    // los juegos
    const a = await new Client(m.port).open({ t: 'tv' }); await a.until((x) => x.t === 'hello'); const news = a.until((x) => x.t === 'games'); assert.equal((await go('POST', 'juegos', { off: GAMES.map((g) => g.id), free: [] })).status, 400);
    await go('POST', 'juegos', { off: ['sumo'], free: ['golf', 'inventado'] }); assert.ok(!(await news).games.some((g) => g.id === 'sumo')); assert.equal(m.shop.gate('golf'), ''); assert.equal(m.shop.gate('bingo'), ''); assert.ok(m.shop.gate('boggle') === 'lock' || m.shop.daily === 'boggle'); assert.equal((await fetch(`${m.url}/juegos/sumo`)).status, 404);
    const seen = new Set(), n = m.shop.paid.length; for (let i = 0; i < n; i++) { seen.add(m.shop.daily); m.clock.t += 864e5; } assert.equal(seen.size, n);
    // contenido propio
    assert.match((await go('POST', 'cartas', { key: 'trivia', text: 'coja | a | b' })).error, /línea 1/); const text = Array.from({ length: 12 }, (_, i) => `Mía ${i} | a | b | c | d${i % 2 ? ' | peques' : ''}`).join('\n'); assert.equal((await go('POST', 'cartas', { key: 'trivia', text, only: true })).words.trivia.text, text);
    const R = m.hub.rooms.values().next().value, { Stage } = await import('../server/stage.js'), deal = (kids, k) => Stage.prototype.deal.call({ room: R, kids, deal: Stage.prototype.deal }, 'trivia', [['serie', 'a', 'b', 'c', 'd', 1]].concat(Array.from({ length: 30 }, (_, i) => [`s${i}`, 'a', 'b', 'c', 'd', 1])), k); assert.ok(deal(false, 8).every((x) => x[0].startsWith('Mía'))); assert.equal(new Set(deal(true, 8).map((x) => x[0])).size, 8); assert.ok(deal(true, 6).every((x) => x[5] === 1));
    // borradores, salas y copia
    await go('POST', 'articulo', { title: 'Secreto aún', text: 'x', draft: true }); assert.ok(!(await (await fetch(`${m.url}/blog`)).text()).includes('Secreto aún'));
    const say = a.until((x) => x.t === 'toast' && x.ms); await go('POST', 'sala', { do: 'aviso', text: 'Hola a todos' }); assert.equal((await say).m, 'Hola a todos'); await go('POST', 'sala', { do: 'cerrar', code: R.code }); assert.ok(!m.hub.rooms.has(R.code));
    const copy = await (await raw('GET', 'copia')).text(); assert.ok(!/sk_test|whsec|secreto123|sessions/.test(copy) && !copy.includes(m.settings.data.pass)); m.settings.save({ site: undefined, words: undefined, games: undefined }); m.shop.passes.delete(p.code.replace(/-/g, ''));
    assert.equal((await go('POST', 'restaurar', { x: 1 })).status, 400); const back = await go('POST', 'restaurar', JSON.parse(copy)); assert.equal(back.status, 200); assert.equal(back.site.note, 'Oferta'); assert.equal(back.words.trivia.n, 12); assert.ok(back.games.find((g) => g.id === 'sumo').off); assert.ok(m.shop.find(p.code)); assert.equal(m.shop.on, true); assert.ok(back.box.acts.length > 5);
    assert.equal((await go('POST', 'forzar', {})).status, 400);
  } finally { await m.close(); }
});

test('candado sin vender, y cuentas hechas a mano que abren todo de verdad', { timeout: 20000 }, async () => {
  const m = await mount({ on: false, key: undefined }); try {
    await m.settings.setPass('secreto123'); const cookie = (await fetch(`${m.url}/api/ajustes/entrar`, { method: 'POST', headers: { 'x-tvparty': '1' }, body: '{"pass":"secreto123"}' })).headers.get('set-cookie').split(';')[0], panel = async (p, b, method) => { const r = await fetch(`${m.url}/api/ajustes${p}`, { method: method || (b ? 'POST' : 'GET'), headers: { cookie, 'x-tvparty': '1' }, body: b && JSON.stringify(b) }); return { status: r.status, ...(await r.json()) }; };
    const open = async () => { const tv = await new Client(m.port).open({ t: 'tv' }), { code } = await tv.until((x) => x.t === 'hello'); return { tv, code, R: m.hub.rooms.get(code) }; }, enter = async (code, name, x) => { const c = await new Client(m.port).open(), j = c.until((y) => y.t === 'joined'); c.send({ t: 'join', code, name, avatar: 1, ...x }); await j; return c; };
    const a = await open(), eva = await enter(a.code, 'Eva', { key: key('b') }), game = GAMES.find((g) => g.min === 1 && !FREE.has(g.id) && !g.season && !g.duo && !g.max).id, tale = (c) => c.msgs.filter((x) => x.t === 'room').at(-1), tick = () => new Promise((r) => setTimeout(r, 80));
    assert.equal(m.shop.locks, false); assert.equal(a.R.gate(game), ''); assert.equal(tale(eva).shop, undefined);
    // se activa con la sala abierta: sale el candado, no se puede empezar y la tele lo dice
    let s = await panel('/tienda', { lock: true, everyday: false }); assert.equal(s.shop.on, false); assert.equal(s.shop.locks, true); await tick(); assert.ok(tale(eva).shop.shut.includes(game) && !tale(eva).shop.shut.includes('boggle')); assert.equal(tale(eva).shop.sell, undefined); assert.equal(m.shop.daily, '');
    const said = a.tv.until((x) => x.t === 'shut'); eva.send({ t: 'cmd', c: 'select', game }); eva.send({ t: 'cmd', c: 'start' }); assert.equal((await said).who, 'Eva'); assert.equal(a.R.phase, 'lobby'); await panel('/juegos', { off: [], free: [...FREE, game] }); await tick(); assert.ok(!tale(eva).shop.shut.includes(game)); await panel('/juegos', { off: [], free: [...FREE] });
    assert.equal((await m.post('pagar', { plan: 'casa', agree: true })).status, 409); const web = (await m.get('/juegos')).text; assert.match(web, /class="pase">Con pase/); assert.ok(!web.includes('Gratis hoy')); assert.match((await m.get('/planes')).text, /Ya puedes jugar a los/);
    // una cuenta para siempre, en una sola tele
    assert.equal((await panel('/cuenta', { who: ' ' })).status, 400); assert.equal((await panel('/cuenta', { who: 'x', rooms: 0 })).status, 400); s = await panel('/cuenta', { who: 'Dueño', rooms: 1 }); const code = s.made; assert.equal(s.shop.accounts[0].ever, true); assert.equal(s.shop.sales.length, 0); assert.equal((await panel(`/qr?code=${code}`)).qr.cells.length, (await panel(`/qr?code=${code}`)).qr.size ** 2);
    const w = eva.until((x) => x.t === 'room' && x.shop?.pass); eva.send({ t: 'pass', code: code.toLowerCase() }); const r = await w; assert.equal(r.shop.shut.length, 0); assert.equal(r.shop.who, 'Dueño'); assert.equal(r.shop.ever, true); eva.send({ t: 'cmd', c: 'select', game }); eva.send({ t: 'cmd', c: 'start' }); await eva.until((x) => x.t === 'view'); assert.equal(a.R.phase, 'game'); assert.ok(!JSON.stringify(a.tv.msgs).includes(code), 'la clave no sale en la tele');
    const b = await open(), leo = await enter(b.code, 'Leo', { key: key('c'), pass: code }); await tick(); assert.match(leo.msgs.find((x) => x.t === 'pass').error, /otra tele/); assert.equal(b.R.gate(game), 'lock'); await panel('/cuenta', { code, who: 'Dueño', rooms: 2 }); await tick(); assert.equal(b.R.gate(game), '', 'con más teles se abre sola');
    // pausar, recuperar, cambiar la clave, caducar y borrar
    await panel('/pase', { code, do: 'anular' }); assert.equal(b.R.gate(game), 'lock'); await panel('/pase', { code, do: 'recuperar' }); assert.equal(b.R.gate(game), ''); assert.equal((await panel('/pase', { code, do: 'alargar', days: 3 })).status, 400);
    s = await panel('/cuenta', { code, recode: true }); assert.notEqual(s.made, code); assert.equal(m.shop.find(code), null); assert.equal(b.R.gate(game), 'lock'); assert.equal(new Shop(m.settings, { file: m.file }).accounts.length, 1); const zoe = await enter(b.code, 'Zoe', { pass: code }); await tick(); assert.match(zoe.msgs.find((x) => x.t === 'pass').gone, /no existe/);
    leo.send({ t: 'pass', code: s.made }); await tick(); assert.equal(b.R.gate(game), ''); await panel('/cuenta', { code: s.made, who: 'Dueño', days: 7 }); m.clock.t += 8 * 864e5; assert.equal(b.R.gate(game), 'lock'); assert.equal(m.shop.accounts[0].state, 'Terminado'); await panel('/cuenta', { code: s.made, who: 'Dueño', days: 0 }); assert.equal(b.R.gate(game), '');
    s = await panel(`/cuenta?code=${s.made}`, null, 'DELETE'); assert.equal(s.shop.accounts.length, 0); assert.equal(b.R.gate(game), 'lock'); await panel('/tienda', { lock: false }); assert.equal(b.R.gate(game), '');
    for (const c of [a.tv, eva, b.tv, leo, zoe]) c.close();
  } finally { await m.close(); }
});
