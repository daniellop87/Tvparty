// Las cifras del negocio, calculadas de los contadores diarios de la tienda y de los pases. Sin cookies y sin saber de quién.
import { byId } from './games/index.js';
import { PLANS } from './shop.js';

const DAY = 864e5, local = (t) => new Date(t).toLocaleDateString('sv', { timeZone: 'Europe/Madrid' });
export const RANGES = [7, 30, 90, 365];
const take = (p) => (p.gift ? 0 : p.cents - (p.back || (p.state === 'back' && !p.void ? p.cents : 0)));
const NAMES = { d_tele: 'Teles', d_movil: 'Móviles', d_ordenador: 'Ordenadores' };

/** Lo que pasó en los `n` días que acaban en `end`. */
function span(shop, n, end) {
  const days = [], raw = {}, at = {}; for (let i = n - 1; i >= 0; i--) { const day = new Date(end - i * DAY).toISOString().slice(0, 10), d = shop.days[day] || {}; for (const [k, v] of Object.entries(d)) if (k !== 'peak') raw[k] = (raw[k] || 0) + v; else raw.peak = Math.max(raw.peak || 0, v); days.push(at[day] = { day, visit: d.visit || 0, room: d.room || 0, player: d.player || 0, game: d.game || 0, sale: 0, cents: 0 }); }
  const paid = shop.sold.filter((p) => !p.gift && at[local(p.paid)]), back = shop.sold.filter((p) => p.back && at[local(p.backAt)]), plans = {}; let cents = 0;
  for (const p of paid) { const d = at[local(p.paid)], c = take(p); d.sale++; d.cents += c; cents += c; const x = plans[p.kind] ||= { id: p.kind, name: PLANS[p.kind].name, n: 0, cents: 0 }; x.n++; x.cents += c; }
  const f = (k) => raw[k] || 0; return { days, raw, plans, sum: { visit: f('visit'), room: f('room'), player: f('player'), game: f('game'), done: Object.entries(raw).reduce((a, [k, v]) => a + (k.startsWith('f_') ? v : 0), 0), minutes: f('min'), peak: f('peak'), checkout: f('checkout'), sale: paid.length, cents, ticket: paid.length ? Math.round(paid.reduce((a, p) => a + p.cents, 0) / paid.length) : 0, refunds: back.length, refunded: back.reduce((a, p) => a + p.back, 0), upgrades: f('up'), pina: f('pina'), depina: f('depina') } };
}
/** `n` días, comparados con los `n` de antes si ya se contaba entonces. */
export function metrics(shop, n = 30) {
  n = Math.max(1, Math.min(400, Math.round(n) || 30)); const end = Date.parse(`${shop.today()}T12:00:00Z`), a = span(shop, n, end), old = end - n * DAY, first = Object.keys(shop.days).sort()[0], b = first && first <= new Date(old - (n - 1) * DAY).toISOString().slice(0, 10) ? span(shop, n, old) : null;
  const top = (pre) => Object.entries(a.raw).filter(([k]) => k.startsWith(pre)).map(([k, v]) => [k.slice(pre.length), v]).sort((x, y) => y[1] - x[1]);
  let series = a.days; if (n > 100) { const m = new Map(); for (const d of a.days) { const k = d.day.slice(0, 7), x = m.get(k); if (!x) m.set(k, { ...d, day: `${k}-01`, month: true }); else for (const q of ['visit', 'room', 'player', 'game', 'sale', 'cents']) x[q] += d[q]; } series = [...m.values()]; }
  const plays = top('g_'), done = Object.fromEntries(top('f_'));
  return { n, from: a.days[0].day, to: a.days.at(-1).day, since: first || shop.today(), series, sum: a.sum, before: b && b.sum, plans: Object.values(a.plans).sort((x, y) => y.cents - x.cents),
    pages: top('p_').slice(0, 25), sources: top('r_').slice(0, 20), devices: ['d_tele', 'd_movil', 'd_ordenador'].map((k) => [NAMES[k], a.raw[k] || 0]), hours: Array.from({ length: 24 }, (_, h) => a.raw[`h_${h}`] || 0),
    games: plays.filter(([id]) => Object.hasOwn(byId, id)).map(([id, x]) => ({ id, name: byId[id].name, tag: byId[id].tag, plays: x, done: Math.min(x, done[id] || 0) })) };
}
export const csv = (m) => '\ufeff' + [['Fecha', 'Páginas vistas', 'Teles abiertas', 'Personas que entran', 'Partidas', 'Ventas', 'Cobrado (€)'], ...m.series.map((d) => [d.day, d.visit, d.room, d.player, d.game, d.sale, (d.cents / 100).toFixed(2).replace('.', ',')])].map((l) => l.map((v) => `"${v}"`).join(';')).join('\r\n');

/** De dónde llega y con qué. Solo totales: no se guarda ni la dirección ni el navegador de nadie. */
export function arrival(shop, req, path, host) {
  const ua = req.headers['user-agent'] || '', q = new URL(req.url, 'http://x').searchParams, tag = q.get('utm_source') || (q.get('de') === 'hazpina' ? 'hazpina' : ''); let from = '';
  try { const h = new URL(req.headers.referer || '').hostname.replace(/^(www|m|l|lm|out)\./, ''); if (h !== host) from = h; } catch { /* no lo dice */ }
  shop.hit(`p_${path}`); shop.hit(/TV|Tizen|Web0S|webOS|BRAVIA|AFT/i.test(ua) ? 'd_tele' : /Mobi|Android|iPhone|iPad/i.test(ua) ? 'd_movil' : 'd_ordenador');
  const s = (tag || from).toLowerCase().replace(/[^a-z0-9.-]/g, '').slice(0, 40), day = shop.days[shop.today()] || {}; if (s) shop.hit(`r_${`r_${s}` in day || Object.keys(day).filter((k) => k.startsWith('r_')).length < 40 ? s : 'otros'}`); else if (!req.headers.referer) shop.hit('r_directo');
}
