import { GUIDE } from './content/guide.js';
import fs from 'node:fs';
import path from 'node:path';
import { AUDIO_DIR } from './audio.js';
import { Host } from './host.js';
import { Brake } from './settings.js';
import { Lyrics } from './lyrics.js';
import { score } from './score.js';
import { addClip, clips, dropClip } from './songs.js';
import { randomBytes, randomInt } from 'node:crypto';
import { GAMES, byId, NEW, EASY, SEASONAL } from './games/index.js';
import { BAG, ITEMS, give, use } from './items.js';
import { ACCENT, COLORS, THROWS } from './palette.js';
import { MODES, fits, groups, lineup, verdict } from './modes.js';
import { Stage, Abort, shuffle } from './stage.js';
import { pack } from './pack.js';
import { EVER, KINDS } from './shop.js';
import { count, named, tidy } from './content/themes.js';
import { SEASONS, back, day, open, seasonOf } from './season.js';
import { CLOSET, FREE, Profiles, isKey, opened, outfit } from './closet.js';

export const MAX_PLAYERS = 10;
const MAX_ROOMS = Number(process.env.MAX_SALAS) || 300;
const REFUSED = [2, 5, 100, 101, 150]; // YouTube contesta, pero ese vídeo no
const EMPTY_MS = 10 * 60 * 1000;
const LETTERS = 'BCDFGHJKLMNPRSTVXZ';
const STARS = [5, 3, 2];

const token = () => randomBytes(16).toString('hex');
const clean = (s, n) => String(s ?? '').replace(/[\p{C}]/gu, '').replace(/\s+/g, ' ').trim().slice(0, n);
const CATALOG = GAMES.map(({ id, name, min, max, pair, duo, tag, pitch, how, kids }) => ({ id, name, color: ACCENT[tag], min, max, pair, duo, tag, pitch, how, goal: GUIDE[id][0], pts: GUIDE[id][2], kids: !!kids, fresh: NEW.has(id) || undefined, easy: EASY.has(id) || undefined, season: byId[id].season }));

export class Hub {
  constructor({ speed, voice = null, settings = null, shop = null, always = false }) { this.always = always; this.settings = settings; this.lyrics = new Lyrics(); this.shop = shop; if (shop) shop.told = (p) => this.bought(p); this.brake = new Brake(20, 10 * 60000); this.flood = new Brake(300, 10 * 60000); this.guess = new Map(); /* códigos personales fallados: en total y por dirección */ this.rooms = new Map(); this.speed = speed; this.voice = voice;
    // Lo que ya ha dicho el presentador, para no repetirse aunque se reinicie el servidor.
    this.told = new Map(); this.diary = voice && path.join(AUDIO_DIR, '.dichas.json');
    this.profiles = new Profiles(voice && path.join(AUDIO_DIR, '.vestuario.json'));
    this.records = new Map(); this.shelf = voice && path.join(AUDIO_DIR, '.marcas.json');
    if (this.shelf) try { this.records = new Map(Object.entries(JSON.parse(fs.readFileSync(this.shelf, 'utf8')))); } catch { /* todavía no hay marcas */ }
    if (this.diary) try { this.told = new Map(Object.entries(JSON.parse(fs.readFileSync(this.diary, 'utf8')))); } catch { /* la primera vez no está */ }
  }
  remember() {
    if (!this.diary || this.saving) return;
    this.saving = setTimeout(() => { this.saving = null; fs.promises.mkdir(AUDIO_DIR, { recursive: true }).then(() => fs.promises.writeFile(this.diary, JSON.stringify(Object.fromEntries(this.told)))).catch(() => {}); }, 5000); this.saving.unref();
  }

  record(k, r) { this.records.set(k, r); if (this.shelf) fs.promises.mkdir(AUDIO_DIR, { recursive: true }).then(() => fs.promises.writeFile(this.shelf, JSON.stringify(Object.fromEntries(this.records)))).catch(() => {}); }

  // ---------- vídeos y música ----------
  /** Lo último que han contado las teles de YouTube: con esto se sabe por qué no va sin estar delante. */
  /** ¿Es de la lista? Lo que mande una tele no entra en la memoria de la casa si no se conoce. */
  refuse(id) { return this.settings && clips().some((c) => c.id === id); }
  /** Las que YouTube no deja poner aquí se recuerdan dos semanas, y solo si otras sí suenan: así no se tropieza cada noche con las mismas. */
  shun(ids) {
    const now = Date.now(), old = Object.entries(this.settings.data.refused || {}).filter(([, t]) => now - t < 12096e5); for (const id of ids.slice(0, 15)) old.push([id, now]);
    try { this.settings.save({ refused: Object.fromEntries(old.slice(-400)) }); } catch (e) { console.warn('No se han podido guardar los vídeos rechazados:', e.message); }
  }
  film(room, m, ok) {
    const txt = (x, n) => String(x ?? '').replace(/[^\P{C}]/gu, ' ').slice(0, n), l = this.films ||= [];
    l.unshift({ at: Date.now(), room: room.code, ok, id: txt(m.id, 60), code: ['number', 'string'].includes(typeof m.code) ? m.code : null, ua: txt(m.ua, 220), log: Array.isArray(m.log) ? m.log.slice(-30).map((x) => txt(x, 90)) : [] }); l.length = Math.min(l.length, 25); room.testing = false;
  }
  get score() { return score(this.settings?.data.score); }
  rescore() { const m = { t: 'score', score: this.score }; for (const r of this.rooms.values()) r.tv?.send(m); }

  // ---------- perfiles ----------
  /** Quienes están jugando ahora con esa clave, en cualquier sala. */
  using(key) { return key ? [...this.rooms.values()].flatMap((r) => r.players.filter((p) => p.key === key).map((p) => ({ r, p }))) : []; }
  prof(key) { return this.using(key)[0]?.p.prof || this.profiles.get(key); }
  /** «Ya tengo perfil»: primero dice de quién es; con `go`, este móvil se queda con él y se suma lo que llevara. */
  claim(conn, m) {
    const say = (x) => conn.send({ t: 'claim', ...x }), late = 'Demasiados intentos. Espera diez minutos.';
    const mine = this.guess.get(conn.ip) || new Brake(10, 10 * 60000); if (mine.on || this.flood.on) return say({ error: late });
    const f = this.profiles.find(m.code);
    if (!f) { mine.hit(); this.flood.hit(); if (this.guess.size > 2000) for (const [k, b] of this.guess) if (!b.on) this.guess.delete(k); this.guess.set(conn.ip, mine); return say({ error: 'Ese código no es de nadie. Míralo otra vez.' }); }
    const from = isKey(m.key) ? m.key : null, { prof } = f; if (from === f.key) return say({ error: 'Ese perfil ya es el de este móvil.' });
    const look = { name: prof.name || '', avatar: prof.avatar || 0, wear: prof.wear || 0, skin: prof.skin || 0, cheer: prof.cheer || 0, points: prof.points };
    if (!m.go) return say({ ask: { ...look, mine: this.profiles.map.get(from)?.points || 0 } });
    this.profiles.merge(from, f.key); for (const { r, p } of this.using(from)) { p.key = f.key; p.prof = prof; r.wardrobe(p); }
    say({ done: { ...look, key: f.key, points: prof.points, open: opened(prof) } });
  }

  // ---------- pases ----------
  /** Un pase escrito a mano, o el que ya tenía el móvil. Con `go` se estrena y abre todos los juegos de la sala. */
  redeem(conn, m) {
    const s = this.shop, room = conn.room, p = conn.player, say = (x) => conn.send({ t: 'pass', ...x }); if (!s?.locks) return;
    if (m.drop) { delete p.prof.pass; delete p.pass; if (p.key) this.profiles.code(p.key, p.prof); return say({ mine: null }); }
    const mine = this.guess.get(conn.ip) || new Brake(10, 10 * 60000); if (mine.on || this.flood.on) return say({ error: 'Demasiados intentos. Espera diez minutos.' });
    const x = s.find(m.code), bad = s.trouble(x); if (!x) { mine.hit(); this.flood.hit(); this.guess.set(conn.ip, mine); } if (bad) return say({ error: bad });
    p.pass = x.code; if (p.key && p.prof.pass !== x.code) { p.prof.pass = x.code; this.profiles.code(p.key, p.prof); }
    if (m.go || x.from || x.kind === 'cuenta') { const e = room.unlock(x); if (e) return say({ error: e, mine: s.brief(x) }); }
    say({ mine: s.brief(x) });
  }
  /** Se acaba de pagar: si se compró desde una partida, el pase ya está en su móvil. */
  bought(x) {
    if (!x.key) return; const prof = this.prof(x.key); prof.pass = x.code; this.profiles.code(x.key, prof);
    for (const { p } of this.using(x.key)) { p.pass = x.code; p.conn?.send({ t: 'pass', mine: this.shop.brief(x), fresh: true }); }
  }

  message(conn, m) {
    if (m.t === 'ping') return conn.send({ t: 'pong' });
    if (m.t === 'claim' && !conn.tv) return this.claim(conn, m);
    if (m.t === 'pass' && conn.player) return this.redeem(conn, m);
    if (m.t === 'ticket' && conn.player && this.shop?.on) return conn.send({ t: 'ticket', id: this.shop.ticket(conn.player.key) });
    if (!conn.room) {
      if (m.t === 'tv') return this.openTv(conn, m);
      if (m.t === 'join') return this.join(conn, m);
      return;
    }
    conn.room.message(conn, m);
  }

  openTv(conn, m) {
    let room = [...this.rooms.values()].find((r) => r.tvToken === m.token);
    if (!room) {
      const pin = this.settings?.pin; // solo para abrir salas: los móviles entran con el código
      if (pin && m.pin !== pin) { const wait = this.brake.on; if (m.pin && !wait) this.brake.hit(); return conn.send({ t: 'pin', bad: wait ? 'Demasiados intentos. Espera diez minutos.' : m.pin ? 'Ese PIN no es' : '' }); }
      if (pin && this.brake.on) return conn.send({ t: 'pin', bad: 'Demasiados intentos. Espera diez minutos.' });
      if (this.shop?.on && [...this.rooms.values()].filter((r) => r.ip === conn.ip).length >= 15) return conn.send({ t: 'err', m: 'Hay demasiadas salas abiertas desde esta conexión.' });
      if (this.rooms.size >= MAX_ROOMS) return conn.send({ t: 'err', m: 'El servidor está lleno. Prueba más tarde.' });
      let code;
      do code = Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join(''); while (this.rooms.has(code));
      room = new Room(this, code); room.ip = conn.ip; this.shop?.hit('room');
      this.rooms.set(code, room);
    }
    room.attachTv(conn);
  }

  join(conn, m) {
    const room = this.rooms.get(clean(m.code, 4).toUpperCase());
    if (!room) return conn.send({ t: 'err', code: 'room', m: 'No existe ninguna sala con ese código.' });
    room.join(conn, m);
  }

  closed(conn) { conn.room?.detach(conn); }

  // ---------- administración ----------
  /** Los juegos retirados desde Administración. */
  get off() { return this.settings?.data.games?.off || []; }
  /** Han cambiado los juegos: lo ven también las salas abiertas. */
  regames() { for (const r of this.rooms.values()) { const m = { t: 'games', games: r.catalog }; r.everyone(m); for (const p of r.here) if (p.connected) r.wallet(p); r.sync(); } }
  /** Cuánta gente ha llegado a haber a la vez en el día. */
  crowd() { let n = 0; for (const r of this.rooms.values()) for (const p of r.players) if (p.connected) n++; this.shop?.hit('peak', n); }
  get live() { return [...this.rooms.values()].map((r) => ({ code: r.code, since: r.born, tv: !!r.tv, game: r.stage ? r.stage.def.name : '', games: r.games || 0, pass: this.shop?.live(r.pass) ? (r.pass.kind === 'cuenta' ? `la cuenta de ${r.pass.note}` : KINDS[r.pass.kind].name) : '', players: r.here.map((p) => ({ name: p.name, on: !!p.connected })) })).sort((a, b) => b.since - a.since); }
  shut(room) { this.rooms.delete(room.code); for (const t of ['auto', 'swap', 'swap2']) clearTimeout(room[t]); room.everyone({ t: 'toast', m: 'Esta sala se ha cerrado.' }); const l = [room.tv, ...room.players.map((p) => p.conn)]; room.stage?.abort(); for (const c of l) c?.close(); }

  sweep() {
    for (const room of this.rooms.values()) {
      if (room.tv || room.players.some((p) => p.connected)) room.emptyAt = 0;
      else if (!room.emptyAt) room.emptyAt = Date.now();
      else if (Date.now() - room.emptyAt > EMPTY_MS) { room.stage?.abort(); this.rooms.delete(room.code); }
    }
  }
}

class Room {
  constructor(hub, code) {
    this.hub = hub; this.dud = new Set(); this.flops = []; this.deaf = 0; // vídeos que no se dejan ver aquí, los fallos seguidos y hasta cuándo se da YouTube por perdido
    this.code = code; this.speed = hub.speed;
    this.tvToken = token(); this.tv = null; this.players = [];
    this.phase = 'lobby'; this.selected = 'boggle'; // se puede jugar sin compañía
    this.opts = { len: 1, kids: false, sound: 2, host: true, items: true, extra: true, mode: 'free', season: 'auto' }; // sonido: 0 nada, 1 sin música, 2 todo
    this.stage = null; this.tvView = null; this.decks = new Map(); this.marathon = null; this.played = [];
    this.born = Date.now(); this.emptyAt = 0; this.seq = 0; this.king = null; this.lineup = null; this.names = null; this.tally = new Map(); // puntos de la noche por bando o por pareja
    this.host = new Host(this, hub.voice); this.audible = false;
  }

  everyone(m) { this.tv?.send(m); for (const p of this.here) p.conn?.send(m); }
  get here() { return this.players.filter((p) => !p.gone); }
  /** La época que se vive en esta sala: la del calendario, otra elegida a mano o ninguna. */
  get season() { const s = this.opts.season; return s === 'off' ? null : seasonOf(); }
  /** Lo que se puede jugar hoy: los de temporada solo salen en sus fechas. */
  get list() { const off = this.hub.off; return GAMES.filter((g) => (this.hub.always || open(g)) && !off.includes(g.id)); }
  get catalog() { const l = new Set(this.list.map((g) => g.id)); return CATALOG.filter((g) => l.has(g.id)); }
  /** Lo que pega ahora: primero lo propio y luego lo de siempre que le va. */
  get feast() { const id = this.season; return id ? [...SEASONAL[id] || [], ...SEASONS[id].like].filter((x) => !this.hub.off.includes(x)) : []; }
  get vip() { return this.here.find((p) => p.connected) || null; }

  // ---------- conexiones ----------
  attachTv(conn) {
    if (this.tv && this.tv !== conn) { this.tv.room = null; this.tv.send({ t: 'replaced' }); }
    this.audible = false; this.tv = conn; conn.room = this; conn.tv = true;
    const info = conn.joinInfo(this.code);
    conn.send({ t: 'hello', token: this.tvToken, code: this.code, games: this.catalog, max: MAX_PLAYERS, score: this.hub.score, ...info });
    this.sync();
    if (this.tvView) conn.send({ t: 'view', v: pack(this.tvView) });
  }

  join(conn, m) {
    if (this.barred?.some((b) => (m.token && b.token === m.token) || (b.key && [m.key, m.next].includes(b.key)))) return conn.send({ t: 'err', code: 'room', m: 'Quien manda en esta sala te ha sacado. Pídele que te deje volver.' });
    let p = m.token && this.players.find((x) => x.token === m.token);
    // La misma persona con otro móvil recupera su sitio, con sus puntos de esta partida.
    const key = isKey(m.next) && this.hub.profiles.map.has(m.next) ? m.next : isKey(m.key) ? m.key : null;
    if (!p && !m.resume && key && (p = this.players.find((x) => x.key === key))) p.sense = false;
    if (!p && m.resume) return conn.send({ t: 'err', code: 'token', m: 'Tu sesión ha caducado. Vuelve a entrar.' });
    const name = clean(m.name, 12);
    if (!p) {
      if (!name) return conn.send({ t: 'err', m: 'Escribe tu nombre.' });
      if (this.here.length >= MAX_PLAYERS) return conn.send({ t: 'err', code: 'full', m: `La sala está llena (${MAX_PLAYERS} jugadores).`, big: this.hub.shop?.pina.url ? '/ir/hazpina?de=sala' : undefined });
      const used = this.players.map((x) => x.color);
      p = {
        id: 'p' + ++this.seq, token: token(), color: COLORS.find((c) => !used.includes(c)) || COLORS[this.seq % COLORS.length],
        stars: 0, view: null, gone: false, key, prof: this.hub.prof(key),
      };
      this.players.push(p); this.hub.shop?.hit('player');
      if (this.phase === 'game') p.view = { type: 'wait', title: '¡Ya estás dentro!', sub: 'Entrarás en el próximo juego.' };
      if (this.phase === 'final') p.view = { type: 'final' };
    } else if (p.conn) { p.conn.room = null; p.conn.send({ t: 'replaced' }); }
    if (name && !m.resume) { p.name = this.uniqueName(name, p); Object.assign(p, outfit(p.prof, m, { avatar: p.avatar ?? randomInt(FREE) })); this.hub.profiles.wear(p.key, p.prof, { ...p, name }); }
    p.gone = false; p.conn = conn; p.connected = true;
    conn.room = this; conn.player = p; this.hub.crowd();
    if (this.phase === 'lobby' && !p.met) { p.met = true; this.host.join(p); }
    conn.send({ t: 'joined', id: p.id, token: p.token, code: this.code, games: this.catalog, closet: CLOSET, next: !!m.next && p.key === m.next });
    this.sync(); this.wardrobe(p);
    this.wallet(p, m.pass);
    this.bag(p); if (p.view) conn.send({ t: 'view', v: pack(p.view) });
    this.stage?.presence();
  }

  /** El pase o la cuenta que trae el móvil, o el de su perfil. Las cuentas abren solas, sin preguntar. */
  wallet(p, code) {
    const shop = this.hub.shop; if (!shop?.locks) return; const l = [code, p.pass, p.prof.pass].map((c) => c && shop.find(c)), x = l.find((c) => c && !shop.trouble(c)), say = (m) => p.conn?.send({ t: 'pass', ...m });
    if (!x) { const old = l.find((c) => shop.credit(c)); if (old) say({ mine: shop.brief(old) }); else if (code) say({ gone: shop.trouble(shop.find(code)) }); return; }
    p.pass = x.code; if (p.key && p.prof.pass !== x.code) { p.prof.pass = x.code; this.hub.profiles.code(p.key, p.prof); }
    const own = x.kind === 'cuenta', e = (x.from || own) && !shop.live(this.pass) ? this.unlock(x) : ''; say({ mine: shop.brief(x), ...(own && e && { error: e }) });
  }
  /** Abre todos los juegos en esta sala, para todo el mundo. Cada pase vale para unas pocas teles a la vez. */
  unlock(x) {
    const s = this.hub.shop, n = [...this.hub.rooms.values()].filter((r) => r !== this && r.pass === x && (r.tv || r.players.some((p) => p.connected))).length;
    if (n >= s.rooms(x)) { const what = x.kind === 'cuenta' ? 'Esa cuenta' : 'Ese pase'; return n === 1 ? `${what} se está usando en otra tele.` : `${what} ya se está usando en ${n} teles.`; }
    s.start(x); x.seen = s.now(); s.save(); this.pass = x; this.sync(); return '';
  }
  gate(id) { return this.hub.shop?.gate(id, this.pass) || ''; }

  uniqueName(name, me) {
    let n = name;
    for (let i = 2; this.here.some((p) => p !== me && p.name.toLowerCase() === n.toLowerCase()); i++) n = `${name.slice(0, 10)} ${i}`;
    return n;
  }

  detach(conn) {
    if (this.tv === conn) this.tv = null;
    const p = conn.player;
    if (p && p.conn === conn) {
      p.conn = null; p.connected = false;
      this.sync();
      this.stage?.presence();
    }
  }

  /** Con `why`, lo ha sacado quien manda: se le dice. */
  remove(p, why) {
    p.gone = true; p.connected = false; this.split(p);
    if (p.conn) { p.conn.room = null; p.conn.player = null; p.conn.send({ t: 'left', m: why }); p.conn = null; }
    if (this.phase === 'lobby') this.players = this.here;
    this.sync();
    this.stage?.presence();
  }

  // ---------- mensajes ----------
  message(conn, m) {
    const p = conn.player;
    if (m.t === 'dud' && conn.tv) { if (typeof m.id === 'string') { this.hub.film(this, m, false); this.flop(m.id.slice(0, 200), m.code); } return; }
    if (m.t === 'stuck' && conn.tv) { this.hub.film(this, m, false); return; }
    if (m.t === 'roll' && conn.tv) { if (typeof m.id === 'string') { if (!this.heard || this.testing) this.hub.film(this, m, true); this.rolling = m.id.slice(0, 200); this.flops = []; if (!this.rolling.startsWith('sc:')) { this.heard = true; this.deaf = 0; this.shy = 0; if (this.shunned?.length) { this.hub.shun(this.shunned); this.shunned = []; } } } return; } // el vídeo ya suena
    if (m.t === 'pos' && conn.tv) { if (this.stage && typeof m.id === 'string' && m.at >= 0 && m.at < 36000) this.stage.pos = { id: m.id, at: +m.at, dur: m.dur > 0 && m.dur < 36000 ? +m.dur : 0, new: true }; return; } // por dónde va el vídeo
    if (m.t === 'audio' && conn.tv) { this.audible = true; for (const p of this.players) this.host.learn(p); if (this.phase === 'lobby') { if (!this.players.length) this.host.say('hello'); this.greet(); } return; }
    if (m.t === 'in' && p) return this.stage?.input(p, m.v, m.a);
    if (m.t === 'throw' && p) return this.throwAt(p, m);
    if (m.t === 'use' && p) return this.useItem(p, m);
    if (m.t === 'side' && p) return this.takeSide(p, m.v);
    if (m.t === 'dress' && p) { if (this.phase !== 'game') { Object.assign(p, outfit(p.prof, m, p)); this.hub.profiles.wear(p.key, p.prof, { ...p, name: p.prof.name }); this.sync(); } return; }
    if (m.t === 'me' && p) return this.identity(p, m);
    if (m.t === 'cheer' && p) { const now = Date.now(), st = this.stage; if (now - (p.danced || 0) < 1800 || (st && p.view && p.view.type !== 'wait')) return; p.danced = now; this.tv?.send({ t: 'cheer', id: p.id }); return; } // se pavonea en la tele
    if (m.t === 'mate' && p) return this.takeMate(p, m.id);
    if (m.t === 'sense' && p) { p.sense = !!m.v; return; } // su móvil tiene sensores y los deja usar
    if (m.t === 'leave' && p) return this.remove(p);
    if (m.t === 'clips' && p && p === this.vip) return this.clips(p, m);
    if (m.t === 'cmd' && (conn.tv || p === this.vip)) this.command(m, conn);
  }

  // ---------- vestuario ----------
  /** Lo que lleva ganado, solo a su móvil. */
  wardrobe(p, got) { const { points, games, wins, last, thrown, streak } = p.prof; p.conn?.send({ t: 'closet', points, games, wins, last, thrown, streak, open: opened(p.prof), got }); }
  /** Su código personal y el QR para pasarse a otro móvil. Solo va a su móvil: en la tele no sale nunca. */
  identity(p, m) {
    if (!p.key) return p.conn?.send({ t: 'me', error: 'Este navegador no deja guardar el perfil.' });
    const { profiles } = this.hub; let key;
    if (m.renew) {
      if (!isKey(m.renew) || profiles.map.has(m.renew) || Date.now() - (p.renewed || 0) < 3000) return; p.renewed = Date.now();
      const old = p.key; for (const { p: q } of this.hub.using(old)) if (q !== p) { q.key = null; q.prof = { ...q.prof, code: undefined }; } // siguen esta noche, pero ya no se guarda en el perfil
      profiles.rekey(old, m.renew, p.prof); p.key = key = m.renew;
    }
    const code = profiles.code(p.key, p.prof); p.conn?.send({ t: 'me', code, key, ...p.conn.moveInfo(this.code, code) });
  }
  /** Al acabar, los puntos se suman a los de siempre: en su móvil sale el premio y en la tele se enseña a todo el mundo. */
  credit(stage, ranking) {
    const news = [], low = ranking.at(-1), many = ranking.length > 1;
    for (const r of ranking) {
      const p = this.players.find((x) => x.id === r.id); if (!p?.prof) continue;
      const got = this.hub.profiles.credit(p.prof, p.key, { score: r.score, win: many && r.place === 1 && r.score > 0, last: many && r.place === low.place && r.place > 1, thrown: stage.stats.get(p.id)?.thrown || 0 });
      this.wardrobe(p, got.length ? got : undefined); if (got.length) news.push({ id: p.id, list: got });
    }
    clearTimeout(this.gala); if (news.length) this.gala = setTimeout(() => { if (this.phase !== 'final') return; this.tv?.send({ t: 'unlock', news }); const one = news[randomInt(news.length)]; this.host.say('unlock', { a: this.host.name(one.id) }); }, 4600 / this.speed);
  }

  // ---------- bandos y parejas ----------
  takeSide(p, v) { if (this.phase === 'game') return; p.side = v === 0 || v === 1 ? v : null; this.sync(); }
  /** Emparejarse es cosa de dos, pero basta con que toque uno: así no hay que ponerse de acuerdo dos veces. */
  takeMate(p, id) {
    if (this.phase === 'game') return; const q = id && this.here.find((x) => x.id === id && x !== p); if (id && !q) return;
    this.split(p); if (q) { this.split(q); p.mate = q.id; q.mate = p.id; q.conn?.send({ t: 'toast', m: `${p.name} quiere ir contigo` }); } this.sync();
  }
  split(p) { for (const x of this.players) if (x.mate === p.id) x.mate = null; p.mate = null; }
  /** Nombres de los dos equipos de esta partida, para la tele y los móviles. */
  name(names) { if (this.names === names) return; this.names = names; this.sync(); }
  count(rows) { for (const r of rows) { const t = this.tally.get(r.k) || { wins: 0 }; t.wins += r.win ? 1 : 0; this.tally.set(r.k, t); r.wins = t.wins; } return rows; }

  /** Hasta dos seguidos y luego uno cada 0,45 s. Con un tope fijo entre golpes, la red junta dos y el segundo se perdía. */
  arm(p, now) { const q = Math.min(2, (p.ammo ?? 2) + (now - (p.threw || now)) / 650); p.threw = now; p.ammo = q; if (q < 1) return false; p.ammo--; return true; }

  /** Tomatazo: sale en la tele y mancha el móvil de quien lo recibe. */
  throwAt(p, m) {
    const to = this.here.find((q) => q.id === m.to), now = Date.now();
    if (!to || to === p || !THROWS.includes(m.k) || !this.arm(p, now)) return;
    // Con diez personas tirando a la vez, la tele solo recibe las que da tiempo a ver; a los móviles llegan todas.
    this.air = Math.min(6, (this.air ?? 6) + (now - (this.aired || now)) / 170); this.aired = now; if (this.air >= 1) { this.air--; this.tv?.send({ t: 'throw', from: p.id, to: to.id, k: m.k }); }
    to.conn?.send({ t: 'splat', from: p.name, by: p.id, k: m.k });
    const a = this.stage?.stats.get(p.id), b = this.stage?.stats.get(to.id); if (a && b) { a.thrown++; b.hit++; (b.mud ||= {})[m.k] = (b.mud[m.k] || 0) + 1; }
    this.host.thrown(p, to);
  }

  // ---------- botín ----------
  bag(p, got) { p.conn?.send({ t: 'bag', list: (p.bag || []).map((k) => ({ k, name: ITEMS[k].name, what: ITEMS[k].what, to: !!ITEMS[k].to })), got }); }
  /** Regalos recién repartidos: se ven en la tele y llegan al móvil. */
  gifts(list) {
    if (!list.length) return; const mine = new Map(); for (const g of list) mine.set(g.id, (mine.get(g.id) || []).concat(g));
    for (const [id, l] of mine) { const p = this.players.find((x) => x.id === id); if (p) this.bag(p, { why: l[0].why, names: l.map((g) => ITEMS[g.k].name) }); }
  }
  useItem(p, m) {
    const s = this.stage, no = (t) => p.conn?.send({ t: 'toast', m: t });
    if (!this.opts.items) return no('Las jugarretas están apagadas.'); if (!s || !s.scores.has(p.id)) return no('Guárdala para cuando empiece la partida.'); if (s.bonus) return no('Ahora se juega con estrellas. Guárdala para el juego.');
    if (p.view && p.view.type !== 'wait' && p.view.type !== 'brief') return no('Termina antes lo que tienes entre manos.');
    const r = use(s, p, m.k, m.to); if (r.error) return no(r.error);
    this.bag(p); const at = (id) => this.players.find((q) => q.id === id), hurt = r.blocked ? p : at(r.to);
    this.sync(); this.tv?.send({ t: 'item', ...r });
    // En cada móvil, lo suyo: a quién le toca perder, quién gana y a quién ha salvado el escudo.
    const other = (q, role) => (q === p ? (r.k === 'storm' || !r.to || r.to === p.id ? hurt === p ? undefined : hurt?.id : r.to) : p.id);
    const hit = (q, role, n = 0, text = r.text) => q?.conn?.send({ t: 'hit', k: r.k, role, n, text, blocked: r.blocked, by: other(q, role) }), foe = r.blocked ? at(r.to) : p;
    if (r.k === 'steal') { hit(hurt, 'lost', -r.n); hit(foe, r.blocked ? 'saved' : 'won', r.n); }
    else if (r.k === 'robin') { hit(hurt, 'lost', -r.n); if (r.blocked) hit(foe, 'saved', r.n); else for (const id of r.hits) hit(at(id), 'won', r.each); }
    else if (r.k === 'storm') { hit(p, 'mine'); for (const id of r.hits) hit(at(id), 'lost', -50); for (const id of r.saved || []) hit(at(id), 'saved', 0, `Tu escudo para la tomatina de ${p.name}`); }
    else if (r.to) { hit(hurt, 'lost'); hit(foe, r.blocked ? 'saved' : 'mine'); } else hit(p, 'mine');
    this.host.item(r, p);
  }
  doubled(p, n) { p.conn?.send({ t: 'hit', k: 'double', role: 'won', n, text: '¡Cobras el doble!' }); this.host.say('doubled', { a: p.name }); this.tv?.send({ t: 'item', k: 'doubled', from: p.id, n, hits: [], text: `¡Doble! ${n} puntos para ${p.name}` }); }

  /** Un vídeo que no sale. Tres seguidos no son culpa de los vídeos: diez minutos sin YouTube, y a tocar con lo nuestro. */
  /** Un vídeo que se queja de sí mismo se aparta y ya está. Si es YouTube quien no contesta, a la tercera se le deja en paz un rato. */
  flop(id, code) { if (this.dud.has(id)) return; if (this.dud.size < 500) this.dud.add(id); if (id.startsWith('sc:')) return; if (REFUSED.includes(code)) { this.refused = id; if (this.hub?.refuse(id)) this.shunned = [...(this.shunned || []), id]; if ((this.shy = (this.shy || 0) + 1) < 12) return; } this.mutes = code === 'mudo'; this.flops.push(id); if (this.flops.length > 2) this.mute(); }
  mute() { const heard = this.heard; this.shunned = []; this.trust = false; this.mutes = false; this.shy = 0; for (const id of this.flops) this.dud.delete(id); this.flops = []; this.heard = false; this.deaf = Date.now() + (heard ? 12e4 : 6e5); } // si hoy ya ha ido, se vuelve a probar antes

  /** Lista de vídeos y canciones de YouTube y SoundCloud, desde el móvil de quien manda. */
  async clips(p, m) {
    const tell = (error) => p.conn?.send({ t: 'clips', list: clips().map(({ id, title, year }) => ({ id, title, year })), error });
    if (m.op && this.hub.shop?.locks) return tell('Aquí juega más gente: la lista se cambia en Ajustes.'); // con la tienda abierta, la lista es de todos
    if (m.op === 'del') { dropClip(clean(m.id, 200)); return tell(); }
    if (m.op !== 'add') return tell();
    if (p.adding) return; p.adding = true;
    try { const r = await addClip({ url: clean(m.url, 300), title: clean(m.title, 80), year: m.year }); tell(r.error); } finally { p.adding = false; }
  }

  command(m, conn) {
    switch (m.c) {
      case 'mode': if (this.phase === 'lobby' && MODES.includes(m.mode) && m.mode !== this.opts.mode) {
        this.opts.mode = m.mode; const n = this.here.filter((p) => p.connected).length, ok = this.list.filter((g) => fits(g, m.mode, n || 1)), top = ok.find((g) => (m.mode === 'pairs' ? g.pair : m.mode === 'duo' ? g.duo : m.mode === 'sexes' && g.tag === 'Equipos'));
        if (top && !fits(byId[this.selected], m.mode, n || 1) || top && m.mode !== 'free') this.selected = top.id; else if (!fits(byId[this.selected], m.mode, n || 1) && ok[0]) this.selected = ok[0].id;
        this.browse = null; this.sync(); this.host.say(`mode_${m.mode}`, {}, 2);
      } break;
      case 'mix': if (this.phase === 'lobby') { const l = shuffle(this.here); for (const p of l) p.mate = null; while (l.length > 1) { const [a, b] = l.splice(0, 2); a.mate = b.id; b.mate = a.id; } this.sync(); } break;
      case 'select': if (byId[m.game] && this.phase === 'lobby') { this.selected = m.game; this.sync(); } break;
      case 'browse': if (this.phase === 'lobby') { this.browse = m.tag === 'season' && this.season || m.tag === 'new' || m.tag === 'easy' || this.list.some((g) => g.tag === m.tag) ? m.tag : null; const feast = this.feast; const n = this.here.filter((p) => p.connected).length || 1, l = this.list.filter((g) => (fits(g, this.opts.mode, Math.max(n, g.min)) && (this.browse === 'season' ? feast.includes(g.id) : this.browse === 'new' ? NEW.has(g.id) : this.browse === 'easy' ? EASY.has(g.id) : g.tag === this.browse))); if (this.browse === 'season') l.sort((a, b) => feast.indexOf(a.id) - feast.indexOf(b.id)); if (l.length && !l.some((g) => g.id === this.selected)) this.selected = l[0].id; this.sync(); } break;
      case 'opts':
        if ([0, 1, 2].includes(m.len)) this.opts.len = m.len;
        if ([0, 1, 2].includes(m.sound)) this.opts.sound = m.sound;
        if (typeof m.kids === 'boolean') this.opts.kids = m.kids;
        if (typeof m.host === 'boolean') this.opts.host = m.host;
        if (typeof m.items === 'boolean') this.opts.items = m.items;
        if ((m.season === 'auto' || m.season === 'off') && this.phase === 'lobby' && m.season !== this.opts.season) { this.opts.season = m.season; if (this.browse === 'season') this.browse = null; this.greet(); }
        if (typeof m.extra === 'boolean') this.opts.extra = m.extra;
        if (typeof m.lite === 'boolean') this.opts.lite = m.lite || undefined;
        this.sync(); break;
      case 'songs': if (this.phase === 'lobby') { if (m.set) { this.opts.songs = tidy(m.set); this.opts.tune = named(this.opts.songs) || undefined; this.sync(); } conn?.send({ t: 'songs', ...count(clips().filter((c) => !c.sing && (!this.opts.kids || c.kids !== false)), this.opts.songs || []) }); } break;
      case 'start': if (this.phase === 'lobby') this.start(this.selected, conn); break;
      case 'marathon':
        if (this.phase === 'lobby') { this.marathon = { left: 5, total: 5, base: new Map(this.here.map((p) => [p.id, p.stars])) }; this.nextMarathon(conn); }
        break;
      case 'again': if (this.phase === 'final' && !this.marathon) { const next = byId[m.game] ? m.game : this.selected; this.toLobby(); this.start(next, conn); } break;
      case 'lobby': this.marathon = null; this.toLobby(); break;
      case 'skip': if (this.phase === 'game') this.stage?.skip(); else if (this.phase === 'final' && this.marathon) this.nextMarathon(conn); break;
      case 'kick': { const x = this.here.find((q) => q.id === m.id); if (!x || x === conn?.player) break; if (m.ban) (this.barred ||= []).push({ id: x.id, name: x.name, token: x.token, key: x.key }); this.remove(x, m.ban ? 'Quien manda te ha sacado de la sala.' : 'Quien manda te ha sacado. Puedes volver a entrar con el código.'); break; }
      case 'pardon': if (this.barred) { this.barred = this.barred.filter((b) => b.id !== m.id); this.sync(); } break;
      case 'reset': if (this.phase === 'lobby') { for (const q of this.players) { q.stars = q.wins = q.total = 0; q.gain = null; } this.games = 0; this.tally.clear(); this.host.boss = null; this.sync(); } break;
    }
  }

  // ---------- partida ----------
  start(id, conn) {
    const def = byId[id];
    if (!this.list.includes(def)) { this.marathon = null; this.sync(); return conn?.send({ t: 'toast', m: !def.season || open(def) ? `${def.name} no está disponible ahora.` : `${def.name} es de temporada: vuelve el ${day(back(def))}.` }); }
    const n = this.here.filter((p) => p.connected).length, shut = this.gate(id), shop = this.hub.shop;
    if (shut) { this.marathon = null; this.sync(); conn?.send({ t: 'toast', m: shut === 'clip' ? `${def.name} usa videoclips y no está en Sofarra Local.` : `${def.name} es de pago.` }); if (shut === 'lock') this.tv?.send({ t: 'shut', game: id, sell: shop.on, who: this.vip?.name }); if (shut === 'lock') this.vip?.conn?.send({ t: 'lock', game: id }); return; }
    if (n < def.min) { this.marathon = null; return conn?.send({ t: 'toast', m: `Para jugar a ${def.name} hacen falta al menos ${def.min}.` }); }
    const mode = this.opts.mode, stop = (t) => { this.marathon = null; this.sync(); return conn?.send({ t: 'toast', m: t }); }, line = lineup(mode, this.here.filter((p) => p.connected));
    if (line.error) return stop(line.error);
    if (!fits(def, mode, n)) return stop(def.duo && mode !== 'duo' ? `${def.name} es para el modo «En pareja».` : def.max && n > def.max ? `${def.name} es solo para ${def.max}.` : `${def.name} no encaja en esta modalidad.`);
    if (mode === 'pairs') for (const { ps } of line.list) if (ps.length === 2 && ps.every((p) => !this.here.some((q) => q.id === p.mate))) { ps[0].mate = ps[1].id; ps[1].mate = ps[0].id; } // las hechas al azar se quedan para toda la noche
    this.lineup = line.list; this.names = null;
    clearTimeout(this.auto); clearTimeout(this.swap); clearTimeout(this.swap2);
    this.phase = 'game';
    this.selected = id;
    this.played = [...this.played.filter((g) => g !== id), id].slice(-30);
    this.hub.shop?.hit('game'); this.hub.shop?.hit(`g_${id}`); this.hub.shop?.hit(`h_${new Date().toLocaleString('en-GB', { timeZone: 'Europe/Madrid', hour: 'numeric', hour12: false }).replace(/^0(?=\d)|^24$/, (x) => (x === '24' ? '0' : ''))}`); this.since = Date.now(); this.hub.crowd();
    const stage = this.stage = new Stage(this, def, { ...this.opts });
    for (const p of this.here) if (!p.connected) p.view = { type: 'wait', title: 'Partida en marcha', sub: 'Entrarás en el próximo juego.' };
    this.sync();
    stage.play().then(() => this.finish(stage), (e) => {
      if (this.stage !== stage) return;
      if (!(e instanceof Abort)) console.error(`Error en el juego ${id}:`, e);
      this.marathon = null;
      this.toLobby();
    });
  }

  finish(stage) {
    if (this.stage !== stage) return;
    this.stage = null; this.phase = 'final'; this.hub.shop?.hit(`f_${stage.def.id}`); this.hub.shop?.hit('min', Math.max(1, Math.round((Date.now() - (this.since || Date.now())) / 60000)));
    const rows = stage.ranking().filter((r) => !r.p.gone);
    let place = 0;
    const ranking = rows.map((r, i) => {
      if (i === 0 || r.score < rows[i - 1].score) place = i + 1;
      const medal = stage.medals.some((q) => q.id === r.p.id) ? 1 : 0, stars = (r.score > 0 ? (STARS[place - 1] ?? 1) : 0) + medal;
      r.p.stars += stars; r.p.total = (r.p.total || 0) + r.score; if (place === 1 && r.score > 0) r.p.wins = (r.p.wins || 0) + 1; r.p.gain = stars;
      return { id: r.p.id, score: r.score, place, stars };
    });
    this.credit(stage, ranking); this.games = (this.games || 0) + 1; const table = this.table();
    this.king = ranking[0]?.score > 0 && ranking.length > 1 ? ranking[0].id : null;
    for (const p of this.players) { // lo que no ha llegado a caer vuelve a su bolsa
      const q = p.hex && this.here.find((x) => x.id === p.hex.by); if (q && q !== p && (q.bag ||= []).length < BAG) { q.bag.push(p.hex.k); this.bag(q); } p.hex = null;
    }
    if (this.opts.items && ranking.length > 1) { // algo para empezar el próximo con ganas
      const got = []; for (const [r, why] of [[ranking[0], 'champ'], [ranking.at(-1), 'next'], [ranking.at(-1), 'next']]) { if (!r.score && r === ranking[0]) continue; const k = give(this.players.find((x) => x.id === r.id), why === 'next'); if (k) got.push({ id: r.id, k, why }); }
      this.gifts(got);
    }
    const mode = this.opts.mode, two = mode === 'duo' && ranking.length === 2, sides = stage.lineup || two ? this.count(verdict(stage.lineup || rows.map((r) => ({ k: r.p.id, name: r.p.name, ps: [r.p] })), ranking, mode === 'sexes' ? stage.won : null)) : null;
    const mar = this.marathon;
    if (mar) mar.left--;
    const champion = mar && mar.left === 0;
    this.tvView = {
      type: 'final', game: stage.def.id, ranking,
      marathon: mar && { left: mar.left, total: mar.total },
      champions: champion ? this.here.map((p) => ({ id: p.id, stars: Math.max(0, p.stars - (mar.base.get(p.id) || 0)) })).sort((a, b) => b.stars - a.stars) : null,
    };
    if (mar && !champion) this.tvView.timer = this.timer(sides ? 26000 : 20000);
    // Lo justo para que cada móvil pueda dibujar la foto del final.
    const mud = (id) => Object.entries(stage.stats.get(id)?.mud || {}).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => k);
    const photo = ranking[0] && { game: stage.def.id, name: stage.def.name, list: ranking.map((r) => ({ id: r.id, score: r.score, place: r.place, mud: mud(r.id) })), medals: stage.medals.map(({ id, title, why, art }) => ({ id, title, why, art })) };
    for (const p of this.here) {
      const r = ranking.find((x) => x.id === p.id);
      p.view = { type: 'final', photo, place: r?.place, score: r?.score, stars: r?.stars, next: !!mar && !champion, crew: sides && !two ? (({ name, win }) => ({ name, win, tie: !sides.some((x) => x.win) }))(sides.find((x) => x.ids.includes(p.id)) || {}) : undefined, night: table && this.games > 1 ? { place: table.rows.find((x) => x.id === p.id)?.place, stars: p.stars, n: this.games } : undefined };
      p.conn?.send({ t: 'view', v: pack(p.view) });
    }
    if (champion) this.marathon = null;
    this.tv?.send({ t: 'view', v: pack(this.tvView) });
    this.host.final(this.tvView);
    if (mar && !champion) this.auto = setTimeout(() => this.nextMarathon(), (sides ? 26000 : 20000) / this.speed);
    // Tras el podio, cómo queda la noche entera.
    const later = this.tvView.timer; if (sides) this.swap2 = setTimeout(() => { this.tvView = { type: 'sides', mode, game: stage.def.id, rows: sides, timer: later }; this.tv?.send({ t: 'view', v: pack(this.tvView) }); this.host.sides(this.tvView); }, 8000 / this.speed);
    if (table && !two) this.swap = setTimeout(() => {
      this.tvView = { type: 'session', game: stage.def.id, ...table, timer: this.tvView.timer }; this.tv?.send({ t: 'view', v: pack(this.tvView) }); this.host.session(this.tvView);
    }, (sides ? 16000 : 8500) / this.speed);
    this.sync();
  }

  /** La clasificación de la sesión, con el puesto que tenía cada cual antes de este juego. */
  table() {
    const all = this.here.filter((p) => p.gain != null || p.stars); if (all.length < 2) return null;
    const by = (f) => [...all].sort((a, b) => f(b) - f(a) || (b.total || 0) - (a.total || 0)), now = by((p) => p.stars), old = this.games > 1 ? by((p) => p.stars - (p.gain || 0)) : now;
    const rows = now.map((p) => ({ id: p.id, stars: p.stars, gain: p.gain || 0, was: old.indexOf(p), wins: p.wins || 0, total: p.total || 0 }));
    rows.forEach((r, i) => { r.place = i && r.stars === rows[i - 1].stars ? rows[i - 1].place : i + 1; }); for (const p of this.players) p.gain = null;
    return { n: this.games, rows };
  }

  nextMarathon(conn) {
    clearTimeout(this.auto);
    if (!this.marathon) return;
    this.toLobby();
    const n = this.here.filter((p) => p.connected).length;
    const ok = this.list.filter((g) => fits(g, this.opts.mode, n) && !this.gate(g.id) && (!this.opts.kids || g.kids));
    if (!ok.length || !n) { this.marathon = null; this.sync(); return conn?.send({ t: 'toast', m: 'Hace falta al menos un jugador.' }); }
    const last = this.played.slice(-12), fresh = ok.filter((g) => !last.includes(g.id));
    const own = { duo: (g) => g.duo || g.pair, pairs: (g) => g.pair || g.tag === 'Equipos', sexes: (g) => g.tag === 'Equipos' }[this.opts.mode], best = own ? fresh.filter(own) : [];
    const pool = best.length && randomInt(3) ? best : fresh.length ? fresh : ok; // en cada modalidad, sobre todo lo suyo
    this.start(pool[randomInt(pool.length)].id, conn);
  }

  /** El presentador saluda a la época, una vez por noche. */
  greet() { const id = this.season; if (id && this.greeted !== id) { this.greeted = id; this.host.say(`s_${id}`, {}, 2); } }

  toLobby() {
    clearTimeout(this.gala); clearTimeout(this.auto); clearTimeout(this.swap); clearTimeout(this.swap2); this.names = null;
    const s = this.stage; this.stage = null; s?.abort();
    this.phase = 'lobby'; this.tvView = null;
    this.players = this.here;
    for (const p of this.players) p.view = null;
    this.sync();
  }

  timer(ms) { return { total: ms / this.speed, ends: Date.now() + ms / this.speed }; }

  sync() {
    // Si cambia la época con la sala abierta, cambian los juegos.
    const now = seasonOf(); if (this.when && this.when !== now) { const m = { t: 'games', games: this.catalog }; this.tv?.send(m); for (const p of this.here) p.conn?.send(m); } this.when = now;
    if (!this.list.includes(byId[this.selected])) this.selected = this.list[0].id;
    const vip = this.vip?.id, mode = this.opts.mode, g = mode === 'sexes' || mode === 'pairs' ? groups(mode, this.here) : null, wins = (k) => this.tally.get(k)?.wins || 0;
    const shop = this.hub.shop, live = shop?.locks && shop.live(this.pass);
    const msg = {
      shop: shop?.locks ? { sell: shop.on || undefined, who: live && this.pass.kind === 'cuenta' ? this.pass.note : undefined, ever: live && this.pass.until >= EVER || undefined, shut: this.list.filter((g) => this.gate(g.id)).map((g) => g.id), pass: live ? KINDS[this.pass.kind].name : undefined, until: live ? this.pass.until : undefined, daily: live ? undefined : shop.daily } : undefined,
      season: this.season ? { id: this.season, name: SEASONS[this.season].name, say: SEASONS[this.season].say, art: SEASONS[this.season].art, color: SEASONS[this.season].color, own: SEASONAL[this.season] || [], list: this.feast } : undefined,
      t: 'room', phase: this.phase, barred: this.barred?.length ? this.barred.map(({ id, name }) => ({ id, name })) : undefined, selected: this.selected, browse: this.browse || undefined, played: this.played, opts: this.opts, vip,
      crews: g && { list: g.list.map((x) => ({ name: x.name, ids: x.ps.map((p) => p.id), wins: wins(x.k) })), loose: g.loose.map((p) => p.id) }, names: this.names || undefined, duo: mode === 'duo' ? Object.fromEntries(this.here.map((p) => [p.id, wins(p.id)])) : undefined,
      marathon: this.marathon && { left: this.marathon.left, total: this.marathon.total },
      playing: this.stage ? this.stage.players.map((p) => p.id) : null,
      players: this.players.map((p) => ({
        id: p.id, name: p.name, avatar: p.avatar, wear: p.wear || undefined, skin: p.skin || undefined, cheer: p.cheer || undefined, color: p.color, on: !!p.connected, gone: p.gone, stars: p.stars, side: p.side ?? undefined, mate: p.mate || undefined,
        hat: p.id === this.king ? 'crown' : undefined,
        score: this.stage?.scores.get(p.id) ?? 0, bag: this.opts.items ? p.bag?.length || 0 : 0, fx: p.fx?.shield || p.fx?.double ? ['shield', 'double'].filter((k) => p.fx[k]) : undefined,
      })),
    };
    this.tv?.send(msg);
    for (const p of this.here) p.conn?.send(msg);
  }
}
