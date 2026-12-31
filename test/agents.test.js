import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createServer } from '../server/index.js';
import { Settings } from '../server/settings.js';
import { Shop } from '../server/shop.js';
import { Blog } from '../server/site.js';
import { metrics } from '../server/stats.js';

async function open(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agentes-')), settings = new Settings(path.join(dir, 'a.json')); await settings.setPass('secreto123'); settings.save({ url: 'https://tv.ejemplo', elevenKey: 'sk_muysecreta', cloud: { id: 'x', secret: 'nube_secreta' } });
  const shop = new Shop(settings, { file: path.join(dir, 'tienda.json') }), blog = new Blog(path.join(dir, 'blog.json')), s = createServer({ settings, shop, blog }); await new Promise((ok) => { s.server.listen(0, ok); }); const at = `http://127.0.0.1:${s.server.address().port}`; t.after(() => { s.wss.close(); s.server.close(); s.server.closeAllConnections(); fs.rmSync(dir, { recursive: true, force: true }); });
  const call = (key, p, body, head) => fetch(at + p, { method: body === undefined ? 'GET' : 'POST', headers: { ...(key && { authorization: `Bearer ${key}` }), ...head }, body: body === undefined ? undefined : JSON.stringify(body) });
  const enter = await call('', '/api/ajustes/entrar', { pass: 'secreto123' }, { 'x-tvparty': '1' }), cookie = enter.headers.get('set-cookie').split(';')[0], panel = async (p, m, method) => { const r = await fetch(`${at}/api/ajustes${p}`, { method: method || (m ? 'POST' : 'GET'), headers: { cookie, 'x-tvparty': '1' }, body: m && JSON.stringify(m) }); return { status: r.status, ...(await r.json()) }; };
  const key = async (scope, x) => (await panel('/agente', { name: 'Claude', scope, ...x })).fresh, tool = async (k, name, args = {}) => { const r = await call(k, '/mcp', { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }); return (await r.json()).result; };
  return { at, dir, settings, shop, blog, s, call, panel, key, tool };
}

test('sin clave no se entra, y cada clave hace solo lo suyo', async (t) => {
  const m = await open(t); for (const p of ['/mcp', '/api/v1', '/api/v1/resumen']) { const r = await m.call('', p); assert.equal(r.status, 401, p); assert.match(r.headers.get('www-authenticate'), /^Bearer/); } assert.equal((await m.call(`sofarra_${'a'.repeat(43)}`, '/mcp', {})).status, 401);
  const k = await m.key([]); assert.match(k, /^sofarra_[\w-]{43}$/); assert.ok(!fs.readFileSync(m.settings.file, 'utf8').includes(k), 'solo se guarda su huella'); const state = await m.panel(''); assert.ok(!JSON.stringify(state).includes(m.settings.data.agents[0].hash)); assert.deepEqual(state.agents[0].scope, ['leer']);
  assert.equal((await m.call(k, '/api/v1/resumen')).status, 200); assert.equal((await m.call(k, '/api/v1/ventas_listar')).status, 403); assert.equal((await m.call(k, '/api/v1/pase_regalar', { plan: 'casa' })).status, 403); assert.equal(m.shop.sold.length, 0);
  const no = await m.tool(k, 'web_cambiar', { textos: { h1: 'Hola' } }); assert.ok(no.isError); assert.equal(m.settings.data.site, undefined); assert.equal((await m.call('', '/api/ajustes/agente', { name: 'x' }, { authorization: `Bearer ${k}`, 'x-tvparty': '1' })).status, 401, 'una clave no abre el panel ni crea otras');
  assert.equal((await m.call(k, '/api/v1/noexiste', {})).status, 404); assert.equal((await m.call(k, '/api/v1/constructor', {})).status, 404); assert.equal((await m.call(k, '/mcp')).status, 405);
  await m.panel(`/agente?id=${state.agents[0].id}`, null, 'DELETE'); assert.equal((await m.call(k, '/api/v1/resumen')).status, 401);
  const old = await m.key([], { days: 1 }); m.settings.data.agents[0].until = Date.now() - 1; assert.equal((await m.call(old, '/api/v1')).status, 401);
});

test('todas las herramientas que consultan contestan, y ninguna enseña una clave', async (t) => {
  const m = await open(t), k = await m.key(['contenido', 'negocio', 'sistema']); m.shop.gift('casa', 'Prensa'); const list = (await (await m.call(k, '/mcp', { jsonrpc: '2.0', id: 1, method: 'tools/list' })).json()).result.tools; assert.ok(list.length > 25);
  const need = { blog_leer: { slug: m.blog.every[0].slug }, contenido_leer: { lista: 'trivia' } }; for (const x of list.filter((y) => y.annotations.readOnlyHint)) { const r = await m.tool(k, x.name, need[x.name]); assert.ok(!r.isError, `${x.name}: ${r.content?.[0].text}`); assert.ok(!/muysecreta|nube_secreta|"hash"|"pass"/.test(r.content[0].text), x.name); }
  assert.ok(list.find((x) => x.name === 'pase_devolver').annotations.destructiveHint); const copy = await (await fetch(`${m.at}/api/v1/openapi.json`)).json(); assert.equal(Object.keys(copy.paths).length, list.length);
  const back = await fetch(`${m.at}/api/ajustes/copia`, { headers: { cookie: (await m.call('', '/api/ajustes/entrar', { pass: 'secreto123' }, { 'x-tvparty': '1' })).headers.get('set-cookie').split(';')[0] } }), text = await back.text(); assert.ok(!/muysecreta|nube_secreta|"hash"|"agents"|sessions/.test(text), 'la copia no lleva claves');
});

test('cambiar cosas: se apunta quién, y lo delicado pide confirmación', async (t) => {
  const m = await open(t), k = await m.key(['contenido', 'negocio', 'sistema']), ok = async (n, a) => { const r = await m.tool(k, n, a); assert.ok(!r.isError, `${n}: ${r.content[0].text}`); return r.structuredContent; }, bad = async (n, a, re) => { const r = await m.tool(k, n, a); assert.ok(r.isError, n); assert.match(r.content[0].text, re); };
  await ok('web_cambiar', { textos: { h1: 'Hoy se lía' } }); await ok('web_cambiar', { textos: { note: 'Viernes de juegos' } }); assert.deepEqual(m.settings.data.site, { h1: 'Hoy se lía', note: 'Viernes de juegos' }); assert.match(await (await fetch(`${m.at}/`, { headers: { 'user-agent': 'x' } })).text(), /Hoy se lía/); await bad('web_cambiar', { textos: { nada: 'x' } }, /No existe/);
  const p = await ok('precios_cambiar', { precios: { casa: 24.99 } }); assert.equal(p.hecho, false); assert.match(p.pasaria, /de 29,99 € a 24,99 €/); assert.equal(m.shop.plan('casa').cents, 2999); await ok('precios_cambiar', { precios: { casa: 24.99 }, confirmar: true }); assert.equal(m.shop.plan('casa').cents, 2499); assert.equal(m.shop.plan('fiesta').cents, 499); await bad('precios_cambiar', { precios: { casa: 0 }, confirmar: true }, /precios van/);
  const g = await ok('pase_regalar', { plan: 'fiesta', para: 'Radio' }); assert.equal((await ok('pase_anular', { pase: g.pase })).hecho, false); assert.ok(m.shop.find(g.pase).state === 'paid'); await ok('pase_anular', { pase: g.pase, confirmar: true }); assert.equal(m.shop.find(g.pase).void, true); await bad('pase_devolver', { pase: g.pase, confirmar: true }, /no se pagó/); await bad('pase_alargar', { pase: 'PASE-XXXX', dias: 3 }, /no existe/);
  assert.equal((await ok('juegos_de_pago_activar', { activos: true })).hecho, false); assert.equal(m.shop.locks, false); await ok('juegos_de_pago_activar', { activos: true, confirmar: true }); assert.equal(m.shop.locks, true); const c = await ok('cuenta_crear', { para: 'Radio', dias: 30 }); assert.match(c.enlace, /^https:\/\/tv\.ejemplo\/jugar#cuenta=PASE-/); assert.equal((await ok('cuentas_listar')).cuentas[0].para, 'Radio');
  const b = await ok('blog_guardar', { titulo: 'Cinco ideas', texto: 'Hola.\n\n## Una' }); assert.equal(b.publicado, false); assert.equal((await ok('blog_guardar', { slug: b.slug, publicar: true })).publicado, true); assert.equal(m.blog.all.find((x) => x.slug === b.slug).title, 'Cinco ideas'); await ok('blog_quitar', { slug: b.slug, confirmar: true }); assert.ok(!m.blog.every.some((x) => x.slug === b.slug));
  await ok('contenido_cambiar', { lista: 'draw', lineas: ['botijo'] }); assert.equal((await ok('contenido_cambiar', { lista: 'draw', lineas: ['porrón | peques'] })).total, 2); await ok('juegos_cambiar', { retirar: ['boggle'] }); assert.deepEqual(m.settings.data.games.off, ['boggle']); await ok('juegos_cambiar', { poner: ['boggle'] }); await ok('fondo_cambiar', { momento: 'lobby', silencio: true }); assert.deepEqual(m.settings.data.score.lobby, { off: true });
  await bad('contenido_cambiar', { lista: 'draw', lineas: 'botijo' }, /una lista/); await bad('web_cambiar', {}, /falta/); await bad('resumen', { raro: 1 }, /no existe/); await bad('metricas', { dias: 9999 }, /entre/); await bad('reiniciar', { confirmar: true }, /mano/);
  const acts = m.settings.data.acts; assert.ok(acts.some((a) => a.what.startsWith('Textos de la web') && a.by === 'Claude')); assert.equal(acts.find((a) => a.what.startsWith('Clave de agente creada')).by, undefined);
});

test('el idioma de MCP: saludo, avisos y errores', async (t) => {
  const m = await open(t), k = await m.key([]), ask = async (x) => { const r = await m.call(k, '/mcp', x); return [r.status, r.status === 202 ? null : await r.json()]; };
  const hi = (await ask({ jsonrpc: '2.0', id: 0, method: 'initialize', params: { protocolVersion: '2025-06-18' } }))[1].result; assert.equal(hi.protocolVersion, '2025-06-18'); assert.ok(hi.capabilities.tools); assert.equal((await ask({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '1999' } }))[1].result.protocolVersion, '2025-11-25');
  assert.equal((await ask({ jsonrpc: '2.0', method: 'notifications/initialized' }))[0], 202); assert.equal((await ask({ jsonrpc: '2.0', id: 2, method: 'raro' }))[1].error.code, -32601); assert.equal((await ask([1]))[1][0].error.code, -32600); const r = await fetch(`${m.at}/mcp`, { method: 'POST', headers: { authorization: `Bearer ${k}` }, body: '{' }); assert.equal(r.status, 400);
  let last; for (let i = 0; i < 125; i++) last = await ask({ jsonrpc: '2.0', id: i, method: 'ping' }); assert.equal(last[0], 429);
});

test('las cifras: periodos, comparación, procedencia y dinero', async (t) => {
  const m = await open(t), day = (n) => new Date(Date.parse(`${m.shop.today()}T12:00:00Z`) - n * 864e5).toISOString().slice(0, 10);
  assert.equal(metrics(m.shop, 7).before, null); Object.assign(m.shop.days, { [day(0)]: { visit: 10, game: 4, g_sumo: 4, f_sumo: 3, h_22: 4, peak: 6 }, [day(6)]: { visit: 5, peak: 9 }, [day(7)]: { visit: 5 }, [day(13)]: { visit: 1 }, [day(200)]: { visit: 7 } });
  m.shop.mint('casa', { state: 'paid', paid: Date.now(), cents: 2999, email: 'a@b.es', intent: 'pi_1' }); m.shop.mint('fiesta', { state: 'back', paid: Date.now(), cents: 499, back: 499, backAt: Date.now(), intent: 'pi_2' }); m.shop.gift('casa');
  const x = metrics(m.shop, 7); assert.equal(x.sum.visit, 15); assert.equal(x.before.visit, 6); assert.equal(x.sum.peak, 9); assert.deepEqual([x.sum.sale, x.sum.cents, x.sum.refunded, x.sum.ticket], [2, 2999, 499, 1749]); assert.deepEqual(x.games[0], { id: 'sumo', name: x.games[0].name, tag: x.games[0].tag, plays: 4, done: 3 }); assert.equal(x.hours[22], 4);
  const y = metrics(m.shop, 365); assert.ok(y.series.length <= 13 && y.series[0].month); assert.equal(y.sum.visit, 28);
  const go = (p, h) => fetch(m.at + p, { headers: { 'user-agent': 'Mozilla/5.0 (iPhone) Mobile', ...h } }); await go('/planes', { referer: 'https://www.google.com/' }); await go('/planes?de=hazpina'); await go('/juegos', { referer: `${m.at}/planes` }); const z = metrics(m.shop, 7); assert.equal(z.pages.find((q) => q[0] === '/planes')[1], 2); assert.deepEqual(Object.fromEntries(z.sources), { 'google.com': 1, hazpina: 1 }); assert.equal(z.devices[1][1], 3);
  const csv = await m.panel('/metricas?dias=7'); assert.equal(csv.metrics.n, 7);
});
