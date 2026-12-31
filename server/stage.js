import { randomInt } from 'node:crypto';
import { pack } from './pack.js';
/** El vídeo que lleva una pantalla, si lleva alguno. */
/** ¿Está YouTube fuera de combate en esta tele? SoundCloud va aparte. */
export const down = (room, id) => id.slice(0, 3) !== 'sc:' && Date.now() < (room.deaf || 0);
const filmOf = (v) => v?.track?.id || ((v?.type === 'clip' || v?.type === 'karaoke') && v.id) || null;
import { share } from './items.js';
import { interlude } from './interlude.js';
import { GUIDE } from './content/guide.js';
import { EXTRA } from './content/season.js';
import { share as portion } from './season.js';

export class Abort extends Error {}
/** Mandos en los que no se juega: ahí el hielo no tiene gracia. */
const CALM = new Set(['brief', 'wait', 'react', 'secret', 'ready', 'card', 'judge', 'final']);

export const RANK_POINTS = [1000, 800, 650, 500, 400, 300, 250, 200, 150, 100];
export const rnd = (a, b) => a + Math.random() * (b - a);
export const int = (a, b) => randomInt(a, b + 1);
export const sample = (list) => list[randomInt(list.length)];
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const shuffle = (list) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
/** Minúsculas, sin tildes ni signos (la ñ se conserva). */
export const norm = (s) => String(s).toLowerCase().replace(/ñ/g, '\u0001').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/\u0001/g, 'ñ').replace(/[^a-z0-9ñ ]/g, '').replace(/\s+/g, ' ').trim();

/**
 * Lo que ve un juego. Un juego es `async run(g)` y encadena esperas (`ask`, `show`, `live`).
 * Si se cancela la partida, la espera pendiente se rechaza con Abort y el juego termina solo.
 */
export class Stage {
  constructor(room, def, opts) {
    this.room = room; this.def = def; this.opts = opts; this.kids = opts.kids;
    this.players = shuffle(room.here.filter((p) => p.connected));
    this.scores = new Map(this.players.map((p) => [p.id, 0]));
    this.gains = new Map(); this.lately = new Map(); this.dry = 0; // lo ganado desde el último reparto, y cuántos resultados hace
    this.stats = new Map(this.players.map((p) => [p.id, { n: 0, t: 0, missed: 0, thrown: 0, hit: 0, worst: 0 }]));
    this.mode = room.opts.mode; this.lineup = room.lineup; // quién va con quién
    this.medals = []; this.places = null;
    this.cur = null; this.dead = false; this.askSeq = 0; this.round = null;
  }

  get active() { return this.players.filter((p) => !p.gone); }
  get online() { return this.players.filter((p) => p.connected); }
  /** Valor según la duración elegida: corta, normal o larga. */
  len(s, n, l) { return [s, n, l][this.opts.len]; }

  async play() {
    this.chat = setInterval(() => (this.dead ? clearInterval(this.chat) : this.room.host.idle()), 1000 / this.room.speed); this.chat.unref();
    try { await this.perform(); } finally { clearInterval(this.chat); }
  }
  async perform() {
    await interlude(this);
    await this.brief();
    await this.def.run(this);
    if (this.dead) throw new Abort();
    await this.gala();
  }

  /**
   * La explicación: de qué va, cómo se juega y cómo se puntúa. Se pasa cuando todos pulsan «Entendido», o cuando lo dice quien manda.
   * Si toda la mesa ya la vio esta noche, sale solo el resumen.
   */
  async brief() {
    const id = this.def.id, all = (this.room.taught ||= new Map()), seen = all.get(id) || new Set(), who = this.active, short = who.every((p) => seen.has(p.id)), [goal, hand, pts, tip] = GUIDE[id];
    for (const p of who) seen.add(p.id); all.set(id, seen);
    const ready = new Set(), view = { type: 'intro', short, goal, hand, pts, tip, pages: short ? 1 : 3 }, b = this.briefing = { over: false };
    const full = () => { if (this.online.length && this.online.every((p) => ready.has(p.id))) { b.over = true; this.cur?.end(); } };
    const input = (p, v) => { if (v !== 'ok' || ready.has(p.id)) return; ready.add(p.id); this.pad(p, { type: 'brief', hand, pts, tip, ok: true }); this.tvRt({ k: 'done', ids: [...ready] }); full(); };
    this.pads({ type: 'brief', hand, pts, tip });
    const read = (t) => 2200 + t.length * 78, times = short ? [8000] : [Math.max(7200, read(goal) + 700) + this.room.host.extra(), read(this.def.how.join(' ')) + 2500, read(pts) + 5500];
    for (const [page, ms] of times.entries()) { this.tv({ ...view, page, need: this.online.map((p) => p.id), done: [...ready] }); await this.wait(ms, { input, presence: full }); if (b.over) break; }
    // Un respiro para quien siga leyendo en el móvil.
    if (!short && !b.over) { this.tvRt({ k: 'last' }); await this.wait(8000, { input, presence: full }); }
    this.briefing = null; this.pads({ type: 'wait', title: '¡Allá vamos!', sub: 'Mira la tele' });
  }

  // ---------- vistas ----------
  tv(view, ms) {
    view.game = this.def.id;
    if (this.round) view.round = this.round;
    if (ms) view.timer = this.room.timer(ms); else delete view.timer;
    this.room.tvView = view;
    // Los puntos nuevos salen en las barras cuando se destapa el resultado, no antes.
    if (this.stale && (view.reveal?.correct.length || view.answers || view.all || view.over || view.win != null)) { this.stale = false; this.room.sync(); }
    this.room.tv?.send({ t: 'view', v: pack(view) });
    this.room.host.view(view);
    return view;
  }
  pad(p, view, ms) {
    view.game = this.def.id;
    if (ms) view.timer = this.room.timer(ms);
    p.view = view;
    if (view.bad && view.buzz && !view.mum) this.room.host.out(p);
    p.conn?.send({ t: 'view', v: pack(view) });
    if (view.ask || this.cur?.live) this.curse(p); // los demás mandos esperan a que arranque el juego
  }
  /** El hielo y la tinta esperan a que haya algo que jugar. */
  curse(p) {
    if (!p.hex || !p.conn || !p.view || CALM.has(p.view.type)) return;
    p.conn.send({ t: 'hex', k: p.hex.k, from: p.hex.from, by: p.hex.by, ms: 6000 / this.room.speed }); p.hex = null;
  }
  pads(view, who = this.active) { for (const p of who) this.pad(p, typeof view === 'function' ? view(p) : { ...view }); }
  // `t` es el tipo del mensaje: si un juego lo usa como dato, se perdería sin avisar.
  tvRt(m) { if ('t' in m && m.t !== 'rt') throw new Error(`El mensaje «${m.k}» no puede usar el campo t`); m.t = 'rt'; this.room.tv?.send(m); this.room.host.rt(m); }
  padRt(p, m) { if ('t' in m && m.t !== 'rt') throw new Error(`El mensaje «${m.k}» no puede usar el campo t`); m.t = 'rt'; p.conn?.send(m); }
  toast(p, m) { p.conn?.send({ t: 'toast', m }); }

  // ---------- esperas ----------
  wait(ms, h = {}) {
    if (this.dead) return Promise.reject(new Abort());
    // Quien no contestó a tiempo no se queda mirando una pregunta que ya no vale.
    for (const p of this.active) if (p.view?.ask && p.view.ask !== h.ask) this.pad(p, { type: 'wait', title: 'Se acabó el tiempo', sub: 'Mira la tele' });
    return new Promise((resolve, reject) => {
      const c = { input: h.input, presence: h.presence, live: !!h.input, fail: null, end: null };
      const stop = () => { clearTimeout(c.timer); clearInterval(c.iv); if (this.cur === c) this.cur = null; };
      c.end = () => { stop(); resolve(); };
      c.fail = (e) => { stop(); reject(e); };
      this.cur = c; if (c.live) for (const p of this.active) this.curse(p);
      if (ms) c.timer = setTimeout(c.end, ms / this.room.speed);
      if (h.tick) {
        let last = performance.now();
        c.iv = setInterval(() => {
          const now = performance.now();
          // Tope contra parones, siempre por encima del paso normal: si no, el juego iría a cámara lenta.
          const dt = Math.min(Math.max(0.1, 2 / (h.hz || 20)), (now - last) / 1000) * this.room.speed; last = now;
          try { if (h.tick(dt)) c.end(); } catch (e) { c.fail(e); }
        }, 1000 / (h.hz || 20));
      }
      h.presence?.();
    });
  }
  /** Enseña algo en la tele durante un rato. */
  show(view, ms, pad) {
    const gifts = view && this.drip(view); if (gifts?.length) view.gifts = gifts;
    const quick = this.swift; this.swift = null;
    if (quick?.length && view) { view.swift = quick.map((x) => ({ id: x.id, s: x.s })); if (pad) { const f = pad; pad = (p) => { const m = typeof f === 'function' ? f(p) : { ...f }, x = quick.find((q) => q.id === p.id); if (x) { m.sub = `+${x.pts} en ${x.s} s`; if (x.first) m.tag = 'La respuesta más rápida'; } return m; }; } }
    if (view) this.tv(view, 0); if (pad) this.pads(pad); if (gifts?.length) this.room.gifts(gifts); return this.wait(ms);
  }
  /** Hay juegos sin marcador entre rondas: ahí las jugarretas caen cada tres resultados. */
  drip(v) {
    if (v.type === 'board' || v.type === 'teams' || v.type === 'awards' || !(v.reveal?.correct.length || v.answers || v.all || v.over || v.boom)) return;
    if (++this.dry < 3 || !this.opts.items) return;
    const l = share(this.ranking(), this.lately); this.lately.clear(); this.dry = 0; if (l.length) this.room.sync(); return l;
  }

  /**
   * Pone una pantalla con vídeo y no echa a andar el reloj hasta que suena de verdad: la carga o un anuncio no le quitan tiempo a nadie.
   * Devuelve false si el vídeo no se deja ver; si solo tarda, sigue sin esperar más. Sin vídeo, es lo mismo que `tv`.
   */
  async cue(view, ms, input) {
    const id = filmOf(view), room = this.room; if (!id || !room.tv) { this.tv(view, ms); return true; }
    const bad = () => room.dud.has(id) || down(room, id); if (bad()) return false;
    // Un vídeo lento puede ser un anuncio; dos seguidos ya no.
    room.rolling = null; this.tv(view); if (room.trust) await this.wait(5000, { hz: 10, input, tick: () => room.rolling === id || bad() }); else await this.wait(22000, { hz: 10, input, tick: () => room.rolling === id || bad() }); if (!room.trust) { if (!bad() && room.rolling !== id && room.flops.length) room.flop(id); else if (!bad() && room.rolling !== id) room.flops.push(id); } if (bad()) return false;
    if (ms) { view.timer = room.timer(ms); this.tvRt({ k: 'timer', timer: pack({ timer: view.timer }).timer }); } return true;
  }

  /**
   * Pregunta a los móviles y espera a que contesten todos los conectados, o al tiempo límite.
   * `check(p, v)` devuelve { v } si vale o { error } para rechazarla. Con un vídeo que falla devuelve null: no hay nada que preguntar.
   */
  async ask({ ms, tv, pad, who = this.active, check, onAnswer, others, sent = '¡Enviado!' }) {
    const film = filmOf(tv);
    if (film) { this.pads({ type: 'wait', title: 'Atención a la tele', sub: 'Está a punto de sonar' }); tv.need = who.map((p) => p.id); tv.done = []; if (!(await this.cue(tv, ms))) return null; }
    const got = new Map();
    const a = ++this.askSeq;
    const t0 = Date.now();
    const total = ms / this.room.speed;
    for (const p of this.active) {
      if (who.includes(p)) this.pad(p, { ...(typeof pad === 'function' ? pad(p) : pad), ask: a }, ms);
      else this.pad(p, others ? { ...others } : { type: 'wait', title: 'Mira la tele' });
    }
    if (tv && !(film && this.room.tv)) { tv.need = who.map((p) => p.id); tv.done = []; this.tv(tv, ms); }
    const full = () => {
      const left = who.filter((p) => p.connected && !got.has(p.id));
      if (!left.length && (got.size || who.every((p) => p.gone))) this.cur?.end();
    };
    // A quien se queda en blanco el último, el presentador le mete prisa.
    const nag = setTimeout(() => { const left = who.filter((p) => p.connected && !got.has(p.id)); if (this.askSeq === a && this.cur && left.length === 1 && who.length > 2) this.room.host.late(left[0]); }, total * 0.55);
    await this.wait(ms, {
      ask: a,
      input: (p, v, ask) => {
        if (ask !== a || got.has(p.id) || !who.includes(p)) return;
        const r = check(p, v);
        if (!r) return;
        if (r.error) return this.toast(p, r.error);
        const took = Math.max(1, Date.now() - t0 - this.lag(p));
        got.set(p.id, { v: r.v, left: clamp(1 - took / total, 0, 1), t: took * this.room.speed });
        this.pad(p, { type: 'wait', title: sent, sub: r.note || 'Esperando al resto…', ok: true });
        if (tv) { tv.done.push(p.id); this.tvRt({ k: 'done', ids: tv.done }); }
        onAnswer?.(p, r.v);
        full();
      },
      presence: full,
    }).finally(() => clearTimeout(nag));
    for (const p of who) { const s = this.stats.get(p.id), a = got.get(p.id); if (a) { s.n++; s.t += a.t; } else if (p.connected) s.missed++; }
    return got;
  }

  /** Lo que tarda la red en el viaje de ida del móvil y, si se reaccionaba a la tele, también el suyo. */
  lag(p, seen = true) { return (p.conn?.lag || 0) + (seen ? this.room.tv?.lag || 0 : 0); }
  /** El momento en que alguien tocó de verdad: así no pierde quien tiene peor wifi. */
  when(p, seen) { return performance.now() - this.lag(p, seen); }

  /** Bucle en tiempo real: `tick(dt)` devuelve true para acabar; `input(p, v)` recibe el mando. */
  live({ ms, hz = 20, tick, input, presence }) { return this.wait(ms, { hz, tick, input, presence }); }

  async countdown(view, pads) {
    if (pads) this.pads(pads);
    for (const n of ['3', '2', '1']) { view.count = n; this.tv(view); await this.wait(800); }
    view.count = ''; view.go = true;
  }

  input(p, v, a) {
    if (!this.cur?.input || !this.scores.has(p.id)) return;
    try { this.cur.input(p, v, a); } catch (e) { this.cur?.fail(e); }
  }
  presence() { try { this.cur?.presence?.(); } catch (e) { this.cur?.fail(e); } }
  skip() { if (this.briefing) this.briefing.over = true; this.cur?.end(); }
  abort() { this.dead = true; this.cur?.fail(new Abort()); }

  // ---------- puntos ----------
  award(p, pts) {
    pts = Math.round(pts);
    if (!pts || !this.scores.has(p.id)) return;
    if (pts >= 100 && p.fx?.double) { p.fx.double = false; pts *= 2; this.room.doubled(p, pts); }
    this.stale = true;
    this.scores.set(p.id, Math.max(0, this.scores.get(p.id) + pts));
    for (const m of [this.gains, this.lately]) m.set(p.id, (m.get(p.id) || 0) + pts);
  }
  /**
   * Premia acertar y hacerlo pronto. `ok` lleva los que han acertado, `base` es fijo y `top` se reparte por rapidez:
   * mitad según el tiempo que sobra, mitad según lo que se tarda frente a quien contestó antes, y un extra para los dos primeros.
   */
  race(got, ok, { base = 400, top = 600, plus } = {}) {
    const l = [...got].filter(([id, a]) => ok(id, a)).sort((a, b) => a[1].t - b[1].t), t0 = l[0]?.[1].t || 0;
    this.swift = l.map(([id, a], i) => {
      const p = this.players.find((q) => q.id === id), near = l.length > 1 ? (t0 + 1000) / (a.t + 1000) : a.left, first = l.length > 1 ? [0.16, 0.08][i] || 0 : 0.16;
      const pts = Math.round((base + top * (0.84 * (a.left + near) / 2 + first)) / 10) * 10 + (plus?.(p) || 0), was = this.scores.get(id);
      this.award(p, pts); return { id, pts: this.scores.get(id) - was, s: (a.t / 1000).toFixed(1).replace('.', ','), first: !i && l.length > 1 };
    });
    return new Map(this.swift.map((x) => [x.id, x.pts]));
  }
  /** Reparte por puestos. `groups` va del mejor al peor; cada grupo es un empate. */
  awardRank(groups, scale = 1) {
    let i = 0;
    for (const gr of groups) { for (const p of gr) this.award(p, (RANK_POINTS[i] ?? 100) * scale); i += gr.length; }
  }
  ranking() { return this.active.map((p) => ({ p, score: this.scores.get(p.id) })).sort((a, b) => b.score - a.score); }
  async board(ms = 4500) {
    const say = this.gossip(), rows = this.ranking().map((r) => ({ id: r.p.id, score: r.score, gain: this.gains.get(r.p.id) || 0 }));
    const gifts = this.opts.items ? share(this.ranking(), this.gains) : []; this.gains.clear(); this.lately.clear(); this.dry = 0;
    this.room.sync(); this.room.gifts(gifts);
    if (this.opts.items && this.active.some((p) => p.bag?.length)) ms += 3000; // tiempo para liarla
    await this.show({ type: 'board', rows, say, gifts: gifts.length ? gifts : undefined }, ms, { type: 'wait', title: 'Marcador', sub: 'Mira la tele' });
  }

  // ---------- piques y premios ----------
  /** Comentario del marcador: quién ha adelantado a quién, y poco cariño. */
  gossip() {
    const r = this.ranking(), was = this.places, now = new Map(r.map((x, i) => [x.p.id, i])); this.places = now;
    for (const [id, i] of now) { const s = this.stats.get(id); s.worst = Math.max(s.worst, i); }
    if (r.length < 2 || !r[0].score) return '';
    const a = r[0].p.name, z = r.at(-1).p.name, lines = [];
    if (was) for (const [i, x] of r.entries()) { const y = r[i + 1]; if (y && was.get(x.p.id) > was.get(y.p.id)) lines.push(`${x.p.name} adelanta a ${y.p.name} sin mirar atrás`, `${y.p.name}, te acaba de pasar ${x.p.name}`); }
    if (r[0].score > r[1].score * 1.6) lines.push(`¿Alguien piensa parar a ${a}?`, `${a} ya está escribiendo el discurso`);
    else if (r[0].score - r[1].score < 150) lines.push(`${r[1].p.name} le respira en la nuca a ${a}`);
    if (r.length > 2 && r.at(-1).score < r.at(-2).score && !this.kids) lines.push(`${z} vigila la retaguardia`, `${z} dice que lo bueno viene ahora`);
    return lines.length ? sample(lines) : '';
  }
  /** Premio con nombre propio; vale una estrella. */
  medal(p, title, why, art) { if (p && !p.gone) this.medals.push({ id: p.id, title, why, art }); }
  /** Gala final: hasta cuatro premios, uno por persona. */
  async gala() {
    this.closed = true;
    const r = this.ranking().filter((x) => !x.p.gone), st = (x) => this.stats.get(x.p.id); if (r.length < 2) { this.medals = []; return; }
    const top = (f, min) => { const l = r.map((x) => [x.p, f(st(x))]).sort((a, b) => b[1] - a[1]); return l[0][1] >= min ? l[0] : [null, 0]; };
    let [p, v] = top((s) => s.thrown, 3); if (p) this.medal(p, 'Puntería', `${v} proyectiles lanzados`, 'tomato');
    [p, v] = top((s) => s.stolen || 0, 200); if (p) this.medal(p, 'Guante blanco', `${v} puntos robados`, 'steal');
    [p, v] = top((s) => s.hit, 3); if (p) this.medal(p, 'Diana humana', `Le han dado ${v} veces`, 'pie');
    const climb = r.map((x, i) => [x.p, st(x).worst - i, i]).sort((a, b) => b[1] - a[1])[0]; if (climb[1] >= 2) this.medal(climb[0], 'Remontada', `Del puesto ${climb[1] + climb[2] + 1} al ${climb[2] + 1}`, 'rocket');
    if (r[0].score > r[1].score && r[0].score - r[1].score < r[0].score * 0.05) this.medal(r[1].p, 'Por los pelos', `A ${r[0].score - r[1].score} puntos de ganar`, 'stop');
    const quick = r.filter((x) => st(x).n > 2).map((x) => [x.p, st(x).t / st(x).n / 1000]).sort((a, b) => a[1] - b[1]); if (quick.length > 1) this.medal(quick[0][0], 'Dedo veloz', `Responde en ${quick[0][1].toFixed(1).replace('.', ',')} s de media`, 'reflex');
    [p, v] = top((s) => s.missed, 2); if (p) this.medal(p, 'En las nubes', `Se le pasaron ${v} turnos`, 'moon');
    if (r.length > 2 && !this.kids && r.at(-1).score < r.at(-2).score) this.medal(r.at(-1).p, 'Farolillo rojo', 'Alguien tenía que sujetar la tabla', 'lantern');
    const seen = new Set(); this.medals = this.medals.filter((m) => !seen.has(m.id) && r.some((x) => x.p.id === m.id) && seen.add(m.id)).slice(0, 4);
    if (!this.medals.length) return;
    this.round = null; const mine = (q) => this.medals.find((m) => m.id === q.id);
    await this.show({ type: 'awards', list: this.medals }, 4200 + this.medals.length * 2600, (q) => (mine(q) ? { type: 'wait', title: mine(q).title, sub: `${mine(q).why}. +1 estrella`, art: mine(q).art, ok: true } : { type: 'wait', title: 'Gala de premios', sub: 'Aplaude, aunque duela' }));
  }

  // ---------- marcas de la casa ----------
  best() { return this.room.hub?.records.get(this.def.id + (this.kids ? ':k' : '')) || null; }
  /** Si alguien bate la marca de la casa, se celebra y se guarda para otras noches. */
  async record(p, v, unit) {
    const was = this.best(); if (!p || p.gone || !(v > 0) || (was && v <= was.v)) return false;
    this.room.hub?.record(this.def.id + (this.kids ? ':k' : ''), { v, name: p.name, unit }); if (!was) return true; // la primera marca no se celebra: no había nada que batir
    const say = (x) => String(x).replace('.', ','); this.room.host.say('record', { a: p.name }, 2);
    await this.show({ type: 'big', art: 'crown', title: '¡Récord de la casa!', sub: `${p.name}: ${say(v)} ${unit}. Antes, ${say(was.v)} de ${was.name}` }, 4200, (q) => (q === p ? { type: 'wait', title: '¡Récord!', sub: `${say(v)} ${unit}`, ok: true } : { type: 'wait', title: `Récord de ${p.name}`, sub: `${say(v)} ${unit}. Habrá que superarlo` })); return true;
  }

  // ---------- contenido ----------
  /** Saca n elementos de una baraja que recuerda lo ya salido en esta sala. */
  deal(key, list, n, plain) {
    // Las que ha escrito quien lleva el negocio: unas cuantas en cada partida, o solo esas.
    const box = !plain && this.room.hub?.settings?.data.words?.[key], mine = (box?.list || []).filter((x) => !this.kids || x.at(-1)).map((x) => (key === 'trivia' ? x : x[0]));
    if (mine.length) { if (box.only && mine.length >= n) return this.deal(`${key}@mias`, mine, n, true); const l = this.deal(`${key}@mias`, mine, Math.min(portion(n), n > 1 ? n : Number(Math.random() < 0.4)), true); return shuffle([...l, ...this.deal(key, list.filter((x) => !l.includes(x)), n - l.length, 'mias')]); }
    // En su época, unas cuantas de temporada repartidas entre las de siempre.
    const own = plain !== true && (EXTRA[this.room.season]?.[key] || []).filter((x) => key !== 'trivia' || !this.kids || x[5]);
    if (own?.length) { const l = this.deal(`${key}@${this.room.season}`, own, Math.min(portion(n), n > 1 ? n : Number(Math.random() < 0.4)), true), rest = this.deal(key, list.filter((x) => !l.includes(x)), n - l.length, true); return shuffle([...l, ...rest]); }
    const k = key + (this.kids ? ':k' : '');
    let deck = this.room.decks.get(k) || [];
    const out = [];
    while (out.length < Math.min(n, list.length)) {
      if (!deck.length) deck = shuffle(list).filter((x) => !out.includes(x));
      out.push(deck.pop());
    }
    this.room.decks.set(k, deck);
    return out;
  }
}

/** Agrupa jugadores empatados y ordena por `val` (menor es mejor). */
export function rankBy(players, val) {
  const m = new Map();
  for (const p of players) { const v = val(p); if (v == null) continue; if (!m.has(v)) m.set(v, []); m.get(v).push(p); }
  return [...m.entries()].sort((a, b) => a[0] - b[0]).map((e) => e[1]);
}
