// La caja: planes, pases y cobro con Stripe. Paga quien pone la tele; el resto juega gratis.
// Todo son pagos únicos: nada se renueva solo, y así también vale Bizum, que no admite suscripciones.
// Los juegos de pago se cierran al abrir la venta, o antes si se activa el candado en Administración → Juegos. Lo vendido se guarda en `.tienda.json`, en AUDIO_DIR.
import fs from 'node:fs';
import path from 'node:path';
import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { GAMES, byId } from './games/index.js';

const HOUR = 36e5, DAY = 24 * HOUR, API = '2026-12-16.endive', SIGNS = '2346789BCDFGHJKMNPQRTVWXZ', KEEP = 30, UP = 14 * DAY;
export const PLANS = {
  fiesta: { name: 'Pase Fiesta', cents: 499, hours: 48, rooms: 1, time: '48 horas' },
  casa: { name: 'Sofarra Casa', cents: 2999, hours: 365 * 24, rooms: 2, time: 'un año' },
  local: { name: 'Sofarra Local, 30 días', cents: 3900, hours: 30 * 24, rooms: 3, time: '30 días', business: true },
  local12: { name: 'Sofarra Local, un año', cents: 29000, hours: 365 * 24, rooms: 3, time: 'un año', business: true },
};
/** Las cuentas no se venden: las hace quien lleva el negocio, para sí o para regalar. Abren todo, y cada una dice cuánto dura y en cuántas teles vale. */
export const KINDS = { ...PLANS, cuenta: { name: 'Cuenta Sofarra', rooms: 2, time: 'siempre' } };
export const EVER = Date.UTC(2100, 0, 1);
/** Los que ponen videoclips: gratis para todo el mundo, porque por los vídeos no se puede cobrar, y fuera de los locales. */
export const CLIPS = new Set(GAMES.filter((g) => g.tag === 'Música' && g.id !== 'pulse').map((g) => g.id));
export const FREE = new Set([...CLIPS, 'boggle', 'trivia', 'quip', 'draw', 'reflex', 'sumo', 'balloon', 'ducks', 'seven', 'halves', 'bottle', 'slice', 'mirror', 'stars', 'likely', 'moles', 'zoom']);
export const OWNER = ['name', 'nif', 'address', 'email'];
export const euros = (c) => (c % 100 ? (c / 100).toFixed(2).replace('.', ',') : String(c / 100)) + ' €';
const plain = (c) => String(c ?? '').slice(0, 40).replace(/[^a-z0-9]/gi, '').toUpperCase();
export class Oops extends Error { constructor(m, status = 400) { super(m); this.status = status; } }

export class Shop {
  constructor(settings, { file = null, api = 'https://api.stripe.com', now = Date.now } = {}) {
    this.settings = settings; this.file = file; this.api = api; this.now = now; this.passes = new Map(); this.days = {}; this.tickets = new Map(); this.told = () => {};
    if (file) try { const d = JSON.parse(fs.readFileSync(file, 'utf8')); this.passes = new Map(d.passes.map((p) => [plain(p.code), p])); this.days = d.days || {}; } catch (e) { if (e.code !== 'ENOENT') throw new Error(`No se puede leer ${file}, que guarda las ventas. No se toca: ${e.message}`); }
  }
  /** Son ventas: se escribe entero y al momento, y se guarda una copia por día. */
  save() {
    if (!this.file) return; const dir = path.dirname(this.file), tmp = this.file + '.tmp'; fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(tmp, JSON.stringify({ passes: [...this.passes.values()], days: this.days }), { mode: 0o600 }); fs.renameSync(tmp, this.file);
    try {
      const to = path.join(dir, '.copias'), name = `tienda-${this.today()}.json`; if (this.copied === name) return; fs.mkdirSync(to, { recursive: true, mode: 0o700 }); fs.copyFileSync(this.file, path.join(to, name)); this.copied = name;
      for (const f of fs.readdirSync(to).filter((f) => /^tienda-[\d-]+\.json$/.test(f)).sort().slice(0, -KEEP)) fs.unlinkSync(path.join(to, f));
    } catch (e) { console.error('No se ha podido copiar la tienda:', e.message); }
  }

  // ---------- lo que se configura ----------
  get conf() { return this.settings?.data.shop || {}; }
  get owner() { return this.conf.owner || {}; }
  plan(id) { const p = Object.hasOwn(PLANS, id) && PLANS[id]; return p ? { id, ...p, cents: this.conf.prices?.[id] || p.cents } : null; }
  get plans() { return Object.keys(PLANS).map((id) => this.plan(id)); }
  /** Haz Piña, la aplicación hermana para grupos grandes. La web la presenta siempre; el enlace sale cuando tiene dirección. */
  get pina() { return { url: '', note: '', ...this.conf.pina }; }
  /** Adónde va un enlace a Haz Piña, contando desde dónde se pulsó. */
  toPina(from) { if (!this.pina.url) return null; const u = new URL(this.pina.url), de = /^[a-z]{1,12}$/.test(from || '') ? from : 'web'; u.searchParams.set('utm_source', 'sofarra'); u.searchParams.set('utm_medium', 'web'); u.searchParams.set('utm_campaign', de); this.hit('pina'); return u.href; }
  /** Lo que falta para poder vender. */
  get missing() { return [!this.conf.key && 'la clave de Stripe', ...['tu nombre o razón social', 'tu NIF', 'tu dirección', 'un correo de contacto'].filter((x, i) => !this.owner[OWNER[i]]), !/^https:/.test(this.settings?.url || '') && 'la dirección pública de la web, con https'].filter(Boolean); }
  get on() { return !!this.conf.on && !this.missing.length; }
  get test() { return /_test_/.test(this.conf.key || ''); }

  // ---------- qué se puede jugar ----------
  /** Si los juegos de pago están cerrados. Con la venta abierta, siempre. */
  get locks() { return this.on || !!this.conf.lock; }
  today() { return new Date(this.now()).toLocaleDateString('sv', { timeZone: 'Europe/Madrid' }); }
  /** Cada día se abre uno de los de pago, sin repetir hasta que han salido todos. Los de temporada no entran: son del pase. */
  get daily() { if (this.conf.nodaily) return ''; const l = this.paid; return l.length ? l[(Math.floor(Date.parse(this.today()) / DAY) * (l.length % 37 ? 37 : 1)) % l.length] : ''; }
  /** Los gratis y los retirados se eligen en Administración. Los de videoclips son gratis siempre. */
  get free() { this.sorted(); return this.isFree; }
  get paid() { this.sorted(); return this.isPaid; }
  sorted() { const c = this.settings?.data.games || null; if (this.isPaid && this.from === c) return; this.from = c; this.isFree = c?.free ? new Set([...CLIPS, ...c.free]) : FREE; this.isPaid = GAMES.filter((g) => !this.isFree.has(g.id) && !g.season && !c?.off?.includes(g.id)).map((g) => g.id); }
  /** '' si se puede; 'lock' si pide pase; 'clip' si es de videoclips y la sala es de un local. */
  gate(id, pass) { if (!this.locks) return ''; if (this.live(pass)) return KINDS[pass.kind].business && CLIPS.has(id) ? 'clip' : ''; return this.free.has(id) || id === this.daily ? '' : 'lock'; }
  live(p) { return !!p && p.state === 'paid' && !!p.from && p.until > this.now(); }
  find(code) { const p = this.passes.get(plain(code)); return p && ['paid', 'back'].includes(p.state) ? p : null; }
  /** Por qué no vale un pase, o nada si vale. */
  trouble(p) { if (!p) return 'Esa clave no existe. Mírala otra vez.'; if (p.state === 'back') return p.void ? 'Ese pase está anulado.' : 'Ese pase se devolvió.'; if (p.from && p.until <= this.now()) return 'Ese pase ya se ha terminado.'; if (!p.from && p.kind !== 'cuenta' && this.now() - p.paid > 365 * DAY) return 'Ese pase ha caducado sin estrenarse.'; return ''; }
  /** El tiempo empieza a contar al estrenarlo, no al comprarlo: así se puede regalar. */
  start(p) { if (p.from) return; p.from = this.now(); p.until = p.kind === 'cuenta' ? p.days ? p.from + (p.days + (p.more || 0)) * DAY : EVER : p.from + KINDS[p.kind].hours * HOUR + (p.more || 0) * DAY; this.save(); }
  brief(p) { return p && { code: p.code, kind: p.kind, name: KINDS[p.kind].name, time: KINDS[p.kind].time, who: p.kind === 'cuenta' ? p.note : undefined, until: p.until || 0, up: this.on && this.credit(p) || undefined, bad: this.trouble(p) || undefined }; }

  mint(kind, x) { let code; do { const s = Array.from({ length: 12 }, () => SIGNS[randomInt(SIGNS.length)]).join(''); code = `PASE-${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8)}`; } while (this.passes.has(plain(code))); const p = { code, kind, made: this.now(), ...x }; this.passes.set(plain(code), p); return p; }
  /** Un pase regalado, para sorteos, prensa o quien haya tenido un problema. */
  gift(kind, note) { if (!this.plan(kind)) throw new Oops('Ese plan no existe.'); const p = this.mint(kind, { state: 'paid', paid: this.now(), gift: true, note: String(note || '').slice(0, 80) }); this.save(); return p; }

  rooms(p) { return p.rooms || KINDS[p.kind].rooms; }
  /** Crea una cuenta o cambia la que se diga. Sin días, es para siempre. */
  account({ code, who, days, rooms }) {
    const p = code ? this.find(code) : null, note = String(who ?? p?.note ?? '').replace(/[\p{C}]/gu, ' ').trim().slice(0, 40), n = rooms === undefined ? p?.rooms || 2 : Number(rooms), d = days === undefined || days === null || days === '' ? null : Number(days);
    if (code && p?.kind !== 'cuenta') throw new Oops('Esa cuenta no existe.', 404); if (!note) throw new Oops('Escribe para quién es.'); if (!(Number.isInteger(n) && n >= 1 && n <= 20)) throw new Oops('De 1 a 20 teles a la vez.'); if (d !== null && !(Number.isInteger(d) && d >= 0 && d <= 3650)) throw new Oops('La duración va de 1 a 3.650 días.');
    if (!p) { const x = this.mint('cuenta', { state: 'paid', paid: this.now(), gift: true, note, rooms: n, days: d || 0 }); this.save(); return x; }
    Object.assign(p, { note, rooms: n }); if (d !== null) { p.days = d; delete p.more; if (p.from) p.until = d ? this.now() + d * DAY : EVER; } this.save(); return p;
  }
  /** Otra clave para la misma cuenta, por si la vieja ha acabado donde no debía. */
  recode(p) { const x = this.mint('cuenta', {}); this.passes.delete(plain(x.code)); this.passes.delete(plain(p.code)); p.code = x.code; this.passes.set(plain(p.code), p); this.save(); return p; }
  get accounts() { return [...this.passes.values()].filter((p) => p.kind === 'cuenta').sort((a, b) => b.made - a.made).map((p) => ({ code: p.code, who: p.note, rooms: this.rooms(p), days: p.days || 0, from: p.from || 0, until: p.until || 0, ever: p.from ? p.until >= EVER : !p.days, seen: p.seen || 0, state: this.label(p) })); }

  // ---------- del Pase Fiesta a Sofarra Casa ----------
  /** Lo que costaría el año descontando lo que ya se pagó por la fiesta, o nada si no toca. Hay catorce días desde que se acaba. */
  credit(p) {
    if (p?.kind !== 'fiesta' || p.gift || p.state !== 'paid' || !p.from || p.up || this.now() > p.until + UP) return null;
    const full = this.plan('casa').cents, cents = full - p.cents; return cents >= 100 && cents < full ? { cents, price: euros(cents), full: euros(full), off: euros(p.cents), last: p.until + UP } : null;
  }
  upgrade(code) {
    const p = this.find(code); if (!p) throw new Oops('Ese pase no existe. Míralo otra vez.', 404); const c = this.credit(p); if (c) return { ...c, code: p.code };
    throw new Oops(p.kind !== 'fiesta' ? 'Ese no es un Pase Fiesta.' : p.gift ? 'Ese pase fue un regalo nuestro: no hay nada que descontar.' : p.state === 'back' ? 'Ese pase se devolvió.' : p.up ? 'Ese pase ya se descontó en una compra.' : !p.from ? 'Primero estrénalo. Lo descuentas cuando quieras, hasta catorce días después de que acabe.' : this.now() > p.until + UP ? 'Han pasado más de catorce días desde que se acabó.' : 'Ahora mismo no se puede descontar.', 409);
  }
  /** Cierra los pagos a medias que descuentan este pase, para que no se descuente dos veces. */
  async loose(code) { for (const w of [...this.passes.values()]) if (w.state === 'wait' && w.old === code) { if (w.session) { await this.stripe('POST', `/v1/checkout/sessions/${w.session}/expire`, {}).catch(() => {}); await this.settle(w.session); } if (w.state === 'wait' && this.passes.has(plain(w.code))) throw new Oops('Hay otro pago a medias con ese pase. Prueba en unos minutos.', 409); } }
  /** Si se devuelve el año, el Pase Fiesta vuelve a contar por sí mismo. */
  release(p) { const o = p.old && this.passes.get(plain(p.old)); if (o?.up === p.code) delete o.up; }

  // ---------- cobrar ----------
  async stripe(method, where, form, idem, key = this.conf.key) {
    const flat = (o, pre = '') => Object.entries(o).flatMap(([k, v]) => { const n = pre ? `${pre}[${k}]` : k; return v == null ? [] : typeof v === 'object' ? flat(v, n) : [[n, String(v)]]; });
    let r, m; try {
      r = await fetch(this.api + where, { method, signal: AbortSignal.timeout(15000), headers: { authorization: `Bearer ${key}`, 'stripe-version': API, ...(form && { 'content-type': 'application/x-www-form-urlencoded' }), ...(idem && { 'idempotency-key': idem }) }, body: form && new URLSearchParams(flat(form)).toString() }); m = await r.json();
    } catch (e) { throw new Oops('No se puede hablar con Stripe ahora mismo. Prueba en un minuto.', 502); }
    if (!r.ok) { console.error('Stripe:', r.status, m.error?.code || m.error?.type || '', m.error?.param || ''); const e = new Oops(r.status === 401 ? 'Stripe no acepta esa clave.' : r.status === 403 ? 'A esa clave de Stripe le faltan permisos.' : 'Stripe no ha podido hacerlo.', 502); e.why = m.error?.code; throw e; }
    return m;
  }
  /** Guarda la clave si Stripe la acepta, y deja puesto el aviso de pagos sin que haya que tocar nada allí. */
  async connect(key) {
    if (!/^(sk|rk)_(test|live)_\w{10,250}$/.test(key)) throw new Oops('Eso no parece una clave secreta de Stripe: empieza por sk_ o rk_.');
    await this.stripe('GET', '/v1/checkout/sessions?limit=1', null, null, key);
    const url = this.settings.url, conf = { ...this.conf, key, hook: undefined, hookId: undefined };
    if (/^https:/.test(url)) try {
      const h = await this.stripe('POST', '/v1/webhook_endpoints', { url: `${url}/api/tienda/aviso`, api_version: API, enabled_events: ['checkout.session.completed', 'checkout.session.async_payment_succeeded', 'charge.refunded', 'charge.dispute.created'] }, null, key); conf.hook = h.secret; conf.hookId = h.id;
      if (this.conf.hookId) await this.stripe('DELETE', `/v1/webhook_endpoints/${this.conf.hookId}`).catch(() => {});
    } catch { /* sin aviso también funciona: se pregunta cada pocos minutos */ }
    this.settings.save({ shop: conf });
  }
  /** Quien compra desde la partida: al pagar, el pase le llega solo a su móvil. */
  ticket(key) { for (const [k, t] of this.tickets) if (t.at < this.now() - 2 * HOUR) this.tickets.delete(k); if (this.tickets.size > 5000) this.tickets.clear(); const id = randomBytes(12).toString('hex'); this.tickets.set(id, { key, at: this.now() }); return id; }
  async checkout({ plan, agree, ticket, from }) {
    if (!this.on) throw new Oops(this.locks ? 'Todavía no se puede comprar.' : 'Todavía no se puede comprar. Ahora mismo todo es gratis.', 409); const pl = this.plan(plan); if (!pl) throw new Oops('Ese plan no existe.');
    if (agree !== true) throw new Oops('Marca la casilla para seguir.');
    if (from) { if (plan !== 'casa') throw new Oops('Ese descuento es para Sofarra Casa.'); const old = this.upgrade(from).code; await this.loose(old); const c = this.upgrade(old); Object.assign(pl, { cents: c.cents, old, off: c.off }); }
    const p = this.mint(plan, { state: 'wait', cents: pl.cents, ...(pl.old && { old: pl.old }), agree: new Date(this.now()).toISOString(), key: this.tickets.get(ticket)?.key }), base = this.settings.url, what = `${pl.name}. Tu pase: ${p.code}`;
    try {
      const s = await this.stripe('POST', '/v1/checkout/sessions', {
        mode: 'payment', locale: 'es', success_url: `${base}/gracias?s={CHECKOUT_SESSION_ID}`, cancel_url: `${base}/planes`, client_reference_id: p.code, metadata: { pase: p.code },
        line_items: [{ quantity: 1, price_data: { currency: 'eur', unit_amount: pl.cents, tax_behavior: 'inclusive', product_data: { name: pl.name, description: `Todos los juegos durante ${pl.time}. Pago único, sin renovación.${pl.off ? ` Descontados los ${pl.off} de tu Pase Fiesta.` : ''}` } } }],
        payment_intent_data: { description: what, metadata: { pase: p.code } }, invoice_creation: { enabled: true, invoice_data: { description: what } }, ...(pl.business && { tax_id_collection: { enabled: true }, billing_address_collection: 'required' }),
        custom_text: { submit: { message: `Pago único de ${euros(pl.cents)}, IVA incluido. No se renueva solo.` } },
      }, `pase-${p.code}`);
      p.session = s.id; this.hit('checkout'); this.save(); return s.url;
    } catch (e) { this.passes.delete(plain(p.code)); throw e; }
  }
  /** Mira en Stripe si se ha pagado. Da igual por dónde llegue el aviso: solo vale lo que diga Stripe. */
  async settle(id) {
    const p = [...this.passes.values()].find((x) => x.session === id); if (!p) return null; if (p.state !== 'wait') return p;
    const s = await this.stripe('GET', `/v1/checkout/sessions/${encodeURIComponent(id)}`); if (p.state !== 'wait') return p; // mientras tanto ha podido llegar por otro lado
    if (s.payment_status === 'paid' && s.metadata?.pase === p.code && s.currency === 'eur' && s.amount_total >= p.cents) {
      Object.assign(p, { state: 'paid', paid: this.now(), cents: s.amount_total, email: String(s.customer_details?.email || '').toLowerCase(), intent: typeof s.payment_intent === 'string' ? s.payment_intent : s.payment_intent?.id });
      const o = p.old && this.passes.get(plain(p.old)); if (o) { o.up = p.code; this.hit('up'); }
      this.hit('sale'); this.save(); this.told(p);
    } else if (s.status === 'expired') { this.passes.delete(plain(p.code)); this.save(); }
    return p;
  }
  /** Por si el aviso de Stripe se pierde y quien paga cierra la página. */
  async sweep() { for (const p of [...this.passes.values()]) if (p.state === 'wait') { if (this.now() - p.made > 3 * DAY) { this.passes.delete(plain(p.code)); this.save(); } else if (p.session && this.conf.key) await this.settle(p.session).catch(() => {}); } }
  async hook(raw, head) {
    const t = /(?:^|,)t=(\d+)/.exec(head || '')?.[1], ok = this.conf.hook && t && Math.abs(this.now() / 1000 - t) < 300, good = ok && createHmac('sha256', this.conf.hook).update(`${t}.`).update(raw).digest();
    if (!good || ![...head.matchAll(/v1=([0-9a-f]{64})/g)].some((m) => timingSafeEqual(Buffer.from(m[1], 'hex'), good))) throw new Oops('Firma no válida.');
    const e = JSON.parse(raw), o = e.data?.object || {};
    if (e.type.startsWith('checkout.session.')) await this.settle(o.id);
    else if (e.type === 'charge.refunded' && o.refunded || e.type === 'charge.dispute.created') { const p = o.payment_intent && [...this.passes.values()].find((x) => x.intent === o.payment_intent); if (p && p.state === 'paid') { p.state = 'back'; p.backAt = this.now(); this.release(p); this.save(); } }
  }

  // ---------- desistir ----------
  /** Catorce días. El Pase Fiesta ya estrenado se devuelve en proporción a lo que queda, y gastado del todo ya no. */
  quote(p) {
    if (p.gift) return { error: 'Ese pase fue un regalo: no hay nada que devolver.' }; if (p.state === 'back') return { error: 'Ese pase ya se ha devuelto.' }; if (p.up) return { error: `Ese pase se descontó al comprar Sofarra Casa. Desiste primero de Sofarra Casa, con el pase ${p.up}.` }; if (this.now() - p.paid > 14 * DAY) return { error: 'Han pasado los catorce días para desistir.' };
    if (p.kind !== 'fiesta' || !p.from) return { cents: p.cents }; const left = Math.max(0, p.until - this.now()) / (PLANS.fiesta.hours * HOUR); return left > 0 ? { cents: Math.ceil(p.cents * left) } : { error: 'Las 48 horas ya se han disfrutado enteras, así que no se puede desistir.' };
  }
  async withdraw({ code, email, go }) {
    const p = this.find(code); if (!p || !p.gift && (p.email || '') !== String(email || '').trim().toLowerCase()) throw new Oops('No encontramos una compra con ese pase y ese correo.', 404);
    const q = this.quote(p); if (q.error) throw new Oops(q.error, 409); if (!go) return { name: KINDS[p.kind].name, code: p.code, cents: q.cents, back: euros(q.cents) };
    if (p.kind === 'fiesta') { await this.loose(p.code); const again = this.quote(p); if (again.error) throw new Oops(again.error, 409); }
    // Primero queda constancia, y luego el dinero: si Stripe falla, la petición no se pierde.
    Object.assign(p, { state: 'back', backAt: this.now(), back: q.cents, owed: true }); this.release(p); this.save();
    await this.refund(p).catch(() => {}); return { done: true, name: KINDS[p.kind].name, code: p.code, back: euros(q.cents), at: new Date(p.backAt).toLocaleString('es', { timeZone: 'Europe/Madrid', dateStyle: 'long', timeStyle: 'medium' }), sent: !p.owed };
  }
  async refund(p) { try { await this.stripe('POST', '/v1/refunds', { payment_intent: p.intent, amount: p.back, reason: 'requested_by_customer' }, `vuelta-${p.code}`); } catch (e) { if (e.why !== 'charge_already_refunded') throw e; } delete p.owed; this.save(); }

  // ---------- lo que decide quien lleva el negocio ----------
  /** Devolver aunque hayan pasado los plazos, todo o una parte. */
  async giveBack(p, cents = p.cents) {
    if (p.gift || !p.intent) throw new Oops('Ese pase no se pagó: no hay nada que devolver.'); if (p.state === 'back' && !p.void) throw new Oops('Ese pase ya se ha devuelto.'); if (p.up) throw new Oops(`Ese pase se descontó al comprar Sofarra Casa. Devuelve primero ${p.up}.`);
    if (!(Number.isInteger(cents) && cents >= 1 && cents <= p.cents)) throw new Oops(`Se puede devolver hasta ${euros(p.cents)}.`);
    if (p.kind === 'fiesta') await this.loose(p.code); if (p.up || p.owed || p.back) throw new Oops('Ese pase acaba de cambiar. Míralo otra vez.', 409);
    delete p.void; Object.assign(p, { state: 'back', backAt: this.now(), back: cents, owed: true }); this.release(p); this.save(); await this.refund(p);
  }
  /** Anular no devuelve nada, y se puede deshacer. */
  cancel(p) { if (p.state === 'back') throw new Oops('Ese pase ya no vale.'); Object.assign(p, { state: 'back', void: true }); this.save(); }
  revive(p) { if (!p.void) throw new Oops('Ese pase no está anulado.'); delete p.void; p.state = 'paid'; this.save(); }
  extend(p, days) { if (!(Number.isInteger(days) && days >= 1 && days <= 730)) throw new Oops('De 1 a 730 días.'); if (p.state !== 'paid') throw new Oops('Ese pase ya no vale.'); if (p.kind === 'cuenta' && (p.from ? p.until >= EVER : !p.days)) throw new Oops('Esa cuenta ya es para siempre.'); if (p.from) p.until = Math.max(p.until, this.now()) + days * DAY; else p.more = (p.more || 0) + days; this.save(); }
  label(p) { return p.state === 'back' ? p.void ? 'Anulado' : 'Devuelto' : !p.from ? 'Sin estrenar' : this.live(p) ? 'En uso' : 'Terminado'; }
  row(p) { return { code: p.code, kind: p.kind, name: KINDS[p.kind].name, paid: p.paid, cents: p.cents || 0, back: p.back || 0, email: p.email || '', note: p.note || '', gift: !!p.gift, owed: !!p.owed, from: p.from || 0, until: p.until || 0, state: this.label(p), can: p.gift || !p.intent || p.up || p.state === 'back' && !p.void ? 0 : p.cents }; }
  get sold() { return [...this.passes.values()].filter((p) => p.state !== 'wait' && p.kind !== 'cuenta').sort((a, b) => b.paid - a.paid); }
  /** Para la gestoría. Lo que empiece como una fórmula se deja en texto. */
  get csv() {
    const c = (v) => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; return `"${s.replace(/"/g, '""')}"`; }, d = (t) => (t ? new Date(t).toLocaleString('sv', { timeZone: 'Europe/Madrid' }) : ''), n = (x) => (x / 100).toFixed(2).replace('.', ',');
    return '\ufeff' + [['Pase', 'Plan', 'Fecha', 'Cobrado', 'Devuelto', 'Fecha de devolución', 'Correo', 'Estado', 'Regalo para', 'Referencia de Stripe'], ...this.sold.map((p) => [p.code, KINDS[p.kind].name, d(p.paid), n(p.cents || 0), n(p.back || 0), d(p.backAt), p.email, this.label(p), p.gift ? p.note || 'sí' : '', p.intent])].map((l) => l.map(c).join(';')).join('\r\n');
  }

  // ---------- cómo va ----------
  /** Cuántas veces pasa cada cosa, por días. Sin cookies y sin saber de quién. */
  hit(what, n = 1) { const d = this.days[this.today()] ||= {}; if (what === 'peak') { if (!(n > (d.peak || 0))) return; d.peak = n; } else d[what] = (d[what] || 0) + n; if (!this.lazy && this.file) { this.lazy = setTimeout(() => { this.lazy = null; for (const k of Object.keys(this.days).sort().slice(0, -800)) delete this.days[k]; try { this.save(); } catch (e) { console.error('Tienda:', e.message); } }, 30000); this.lazy.unref(); } }
  get report() {
    const l = this.sold, sum = {}, plays = {}, take = (p) => p.gift ? 0 : p.cents - (p.back || (p.state === 'back' && !p.void ? p.cents : 0)), date = (t) => new Date(t).toLocaleDateString('sv', { timeZone: 'Europe/Madrid' }), noon = Date.parse(`${this.today()}T12:00:00Z`);
    const days = Array.from({ length: 30 }, (_, i) => { const day = new Date(noon - (29 - i) * DAY).toISOString().slice(0, 10), d = this.days[day] || {}; for (const [w, n] of Object.entries(d)) { const to = w.startsWith('g_') ? plays : sum, k = w.replace(/^g_/, ''); to[k] = (to[k] || 0) + n; } return { day, visit: d.visit || 0, room: d.room || 0, game: d.game || 0, sale: 0, cents: 0 }; }), at = Object.fromEntries(days.map((d) => [d.day, d]));
    const month = l.filter((p) => !p.gift && at[date(p.paid)]); for (const p of month) { const d = at[date(p.paid)]; d.sale++; d.cents += take(p); }
    return { on: this.on, locks: this.locks, everyday: !this.conf.nodaily, accounts: this.accounts, want: !!this.conf.on, missing: this.missing, test: this.test, hasKey: !!this.conf.key, hook: !!this.conf.hook, owner: this.owner, plans: this.plans.map(({ id, name, cents }) => ({ id, name, cents })), sum, plays, days, month: { n: month.length, cents: month.reduce((n, p) => n + take(p), 0) }, all: { n: l.filter((p) => !p.gift).length, cents: l.reduce((n, p) => n + take(p), 0), live: l.filter((p) => this.live(p)).length, owed: l.filter((p) => p.owed).length }, daily: byId[this.daily]?.name || '', pina: this.conf.pina || {}, pin: !!this.settings?.pin, sales: l.slice(0, 1000).map((p) => this.row(p)) };
  }
}
