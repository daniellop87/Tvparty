import fs from 'node:fs';
import path from 'node:path';
import { AUDIO_DIR } from './audio.js';
import { Host } from './host.js';
import { Brake } from './settings.js';
import { addClip, clips, dropClip } from './songs.js';
import { randomBytes, randomInt } from 'node:crypto';
import { GAMES, byId, NEW, EASY } from './games/index.js';
import { BAG, ITEMS, give, use } from './items.js';
import { ACCENT, COLORS, SHAPES, THROWS } from './palette.js';
import { Stage, Abort } from './stage.js';
import { pack } from './pack.js';

export const MAX_PLAYERS = 10;
const MAX_ROOMS = 100;
const EMPTY_MS = 10 * 60 * 1000;
const LETTERS = 'BCDFGHJKLMNPRSTVXZ';
const STARS = [5, 3, 2];

const token = () => randomBytes(16).toString('hex');
const clean = (s, n) => String(s ?? '').replace(/[\p{C}]/gu, '').replace(/\s+/g, ' ').trim().slice(0, n);
const CATALOG = GAMES.map(({ id, name, min, tag, pitch, how, kids }) => ({ id, name, color: ACCENT[tag], min, tag, pitch, how, kids: !!kids, fresh: NEW.has(id) || undefined, easy: EASY.has(id) || undefined }));

export class Hub {
  constructor({ speed, voice = null, settings = null }) { this.settings = settings; this.brake = new Brake(20, 10 * 60000); this.rooms = new Map(); this.speed = speed; this.voice = voice;
    // Lo que ya ha dicho el presentador, para no repetirse aunque se reinicie el servidor.
    this.told = new Map(); this.diary = voice && path.join(AUDIO_DIR, '.dichas.json');
    this.records = new Map(); this.shelf = voice && path.join(AUDIO_DIR, '.marcas.json');
    if (this.shelf) try { this.records = new Map(Object.entries(JSON.parse(fs.readFileSync(this.shelf, 'utf8')))); } catch { /* todavía no hay marcas */ }
    if (this.diary) try { this.told = new Map(Object.entries(JSON.parse(fs.readFileSync(this.diary, 'utf8')))); } catch { /* la primera vez no está */ }
  }
  remember() {
    if (!this.diary || this.saving) return;
    this.saving = setTimeout(() => { this.saving = null; fs.promises.mkdir(AUDIO_DIR, { recursive: true }).then(() => fs.promises.writeFile(this.diary, JSON.stringify(Object.fromEntries(this.told)))).catch(() => {}); }, 5000); this.saving.unref();
  }

  record(k, r) { this.records.set(k, r); if (this.shelf) fs.promises.mkdir(AUDIO_DIR, { recursive: true }).then(() => fs.promises.writeFile(this.shelf, JSON.stringify(Object.fromEntries(this.records)))).catch(() => {}); }

  message(conn, m) {
    if (m.t === 'ping') return conn.send({ t: 'pong' });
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
      if (this.rooms.size >= MAX_ROOMS) return conn.send({ t: 'err', m: 'El servidor está lleno. Prueba más tarde.' });
      let code;
      do code = Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join(''); while (this.rooms.has(code));
      room = new Room(this, code);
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
    this.hub = hub; this.dud = new Set(); // vídeos que no se dejan ver aquí
    this.code = code; this.speed = hub.speed;
    this.tvToken = token(); this.tv = null; this.players = [];
    this.phase = 'lobby'; this.selected = 'boggle'; // se puede jugar sin compañía
    this.opts = { len: 1, kids: false, sound: 2, host: true, items: true, extra: true }; // sonido: 0 nada, 1 sin música, 2 todo
    this.stage = null; this.tvView = null; this.decks = new Map(); this.marathon = null; this.played = [];
    this.emptyAt = 0; this.seq = 0; this.king = null;
    this.host = new Host(this, hub.voice); this.audible = false;
  }

  get here() { return this.players.filter((p) => !p.gone); }
  get vip() { return this.here.find((p) => p.connected) || null; }

  // ---------- conexiones ----------
  attachTv(conn) {
    if (this.tv && this.tv !== conn) { this.tv.room = null; this.tv.send({ t: 'replaced' }); }
    this.audible = false; this.tv = conn; conn.room = this; conn.tv = true;
    const info = conn.joinInfo(this.code);
    conn.send({ t: 'hello', token: this.tvToken, code: this.code, games: CATALOG, max: MAX_PLAYERS, ...info });
    this.sync();
    if (this.tvView) conn.send({ t: 'view', v: pack(this.tvView) });
  }

  join(conn, m) {
    let p = m.token && this.players.find((x) => x.token === m.token);
    if (!p && m.resume) return conn.send({ t: 'err', code: 'token', m: 'Tu sesión ha caducado. Vuelve a entrar.' });
    const name = clean(m.name, 12);
    const avatar = Number.isInteger(m.avatar) && m.avatar >= 0 && m.avatar < SHAPES ? m.avatar : randomInt(SHAPES);
    if (!p) {
      if (!name) return conn.send({ t: 'err', m: 'Escribe tu nombre.' });
      if (this.here.length >= MAX_PLAYERS) return conn.send({ t: 'err', m: `La sala está llena (${MAX_PLAYERS} jugadores).` });
      const used = this.players.map((x) => x.color);
      p = {
        id: 'p' + ++this.seq, token: token(), color: COLORS.find((c) => !used.includes(c)) || COLORS[this.seq % COLORS.length],
        stars: 0, view: null, gone: false,
      };
      this.players.push(p);
      if (this.phase === 'game') p.view = { type: 'wait', title: '¡Ya estás dentro!', sub: 'Entrarás en el próximo juego.' };
      if (this.phase === 'final') p.view = { type: 'final' };
    } else if (p.conn) { p.conn.room = null; p.conn.send({ t: 'replaced' }); }
    if (name && !m.resume) { p.name = this.uniqueName(name, p); p.avatar = avatar; }
    p.gone = false; p.conn = conn; p.connected = true;
    conn.room = this; conn.player = p;
    if (this.phase === 'lobby' && !p.met) { p.met = true; this.host.join(p); }
    conn.send({ t: 'joined', id: p.id, token: p.token, code: this.code, games: CATALOG });
    this.sync();
    this.bag(p); if (p.view) conn.send({ t: 'view', v: pack(p.view) });
    this.stage?.presence();
  }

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

  remove(p) {
    p.gone = true; p.connected = false;
    if (p.conn) { p.conn.room = null; p.conn.player = null; p.conn.send({ t: 'left' }); p.conn = null; }
    if (this.phase === 'lobby') this.players = this.here;
    this.sync();
    this.stage?.presence();
  }

  // ---------- mensajes ----------
  message(conn, m) {
    const p = conn.player;
    if (m.t === 'dud' && conn.tv) { if (typeof m.id === 'string' && this.dud.size < 500) this.dud.add(m.id.slice(0, 200)); return; }
    if (m.t === 'audio' && conn.tv) { this.audible = true; for (const p of this.players) this.host.learn(p); if (this.phase === 'lobby' && !this.players.length) this.host.say('hello'); return; }
    if (m.t === 'in' && p) return this.stage?.input(p, m.v, m.a);
    if (m.t === 'throw' && p) return this.throwAt(p, m);
    if (m.t === 'use' && p) return this.useItem(p, m);
    if (m.t === 'leave' && p) return this.remove(p);
    if (m.t === 'clips' && p && p === this.vip) return this.clips(p, m);
    if (m.t === 'cmd' && (conn.tv || p === this.vip)) this.command(m, conn);
  }

  /** Hasta cuatro seguidos y luego uno cada 0,45 s. Con un tope fijo entre golpes, la red junta dos y el segundo se perdía. */
  arm(p, now) { const q = Math.min(4, (p.ammo ?? 4) + (now - (p.threw || now)) / 450); p.threw = now; p.ammo = q; if (q < 1) return false; p.ammo--; return true; }

  /** Tomatazo: sale en la tele y mancha el móvil de quien lo recibe. */
  throwAt(p, m) {
    const to = this.here.find((q) => q.id === m.to), now = Date.now();
    if (!to || to === p || !THROWS.includes(m.k) || !this.arm(p, now)) return;
    this.tv?.send({ t: 'throw', from: p.id, to: to.id, k: m.k });
    to.conn?.send({ t: 'splat', from: p.name, by: p.id, k: m.k });
    const a = this.stage?.stats.get(p.id), b = this.stage?.stats.get(to.id); if (a && b) { a.thrown++; b.hit++; }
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
    if (p.view && p.view.type !== 'wait') return no('Termina antes lo que tienes entre manos.');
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

  /** Lista de vídeos y canciones de YouTube y SoundCloud, desde el móvil de quien manda. */
  async clips(p, m) {
    const tell = (error) => p.conn?.send({ t: 'clips', list: clips().map(({ id, title, year }) => ({ id, title, year })), error });
    if (m.op === 'del') { dropClip(clean(m.id, 200)); return tell(); }
    if (m.op !== 'add') return tell();
    if (p.adding) return; p.adding = true;
    try { const r = await addClip({ url: clean(m.url, 300), title: clean(m.title, 80), year: m.year }); tell(r.error); } finally { p.adding = false; }
  }

  command(m, conn) {
    switch (m.c) {
      case 'select': if (byId[m.game] && this.phase === 'lobby') { this.selected = m.game; this.sync(); } break;
      case 'browse': if (this.phase === 'lobby') { this.browse = m.tag === 'new' || m.tag === 'easy' || GAMES.some((g) => g.tag === m.tag) ? m.tag : null; const l = GAMES.filter((g) => (this.browse === 'new' ? NEW.has(g.id) : this.browse === 'easy' ? EASY.has(g.id) : g.tag === this.browse)); if (l.length && !l.some((g) => g.id === this.selected)) this.selected = l[0].id; this.sync(); } break;
      case 'opts':
        if ([0, 1, 2].includes(m.len)) this.opts.len = m.len;
        if ([0, 1, 2].includes(m.sound)) this.opts.sound = m.sound;
        if (typeof m.kids === 'boolean') this.opts.kids = m.kids;
        if (typeof m.host === 'boolean') this.opts.host = m.host;
        if (typeof m.items === 'boolean') this.opts.items = m.items;
        if (typeof m.extra === 'boolean') this.opts.extra = m.extra;
        this.sync(); break;
      case 'start': if (this.phase === 'lobby') this.start(this.selected, conn); break;
      case 'marathon':
        if (this.phase === 'lobby') { this.marathon = { left: 5, total: 5, base: new Map(this.here.map((p) => [p.id, p.stars])) }; this.nextMarathon(conn); }
        break;
      case 'again': if (this.phase === 'final' && !this.marathon) { const next = byId[m.game] ? m.game : this.selected; this.toLobby(); this.start(next, conn); } break;
      case 'lobby': this.marathon = null; this.toLobby(); break;
      case 'skip': if (this.phase === 'game') this.stage?.skip(); else if (this.phase === 'final' && this.marathon) this.nextMarathon(conn); break;
      case 'kick': { const x = this.here.find((q) => q.id === m.id); if (x && this.phase === 'lobby') this.remove(x); break; }
      case 'reset': if (this.phase === 'lobby') { for (const q of this.players) { q.stars = q.wins = q.total = 0; q.gain = null; } this.games = 0; this.host.boss = null; this.sync(); } break;
    }
  }

  // ---------- partida ----------
  start(id, conn) {
    const def = byId[id];
    const n = this.here.filter((p) => p.connected).length;
    if (n < def.min) { this.marathon = null; return conn?.send({ t: 'toast', m: `Para jugar a ${def.name} hacen falta al menos ${def.min}.` }); }
    clearTimeout(this.auto); clearTimeout(this.swap);
    this.phase = 'game';
    this.selected = id;
    this.played = [...this.played.filter((g) => g !== id), id].slice(-30);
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
    this.stage = null; this.phase = 'final';
    const rows = stage.ranking().filter((r) => !r.p.gone);
    let place = 0;
    const ranking = rows.map((r, i) => {
      if (i === 0 || r.score < rows[i - 1].score) place = i + 1;
      const medal = stage.medals.some((q) => q.id === r.p.id) ? 1 : 0, stars = (r.score > 0 ? (STARS[place - 1] ?? 1) : 0) + medal;
      r.p.stars += stars; r.p.total = (r.p.total || 0) + r.score; if (place === 1 && r.score > 0) r.p.wins = (r.p.wins || 0) + 1; r.p.gain = stars;
      return { id: r.p.id, score: r.score, place, stars };
    });
    this.games = (this.games || 0) + 1; const table = this.table();
    this.king = ranking[0]?.score > 0 && ranking.length > 1 ? ranking[0].id : null;
    for (const p of this.players) { // lo que no ha llegado a caer vuelve a su bolsa
      const q = p.hex && this.here.find((x) => x.id === p.hex.by); if (q && q !== p && (q.bag ||= []).length < BAG) { q.bag.push(p.hex.k); this.bag(q); } p.hex = null;
    }
    if (this.opts.items && ranking.length > 1) { // algo para empezar el próximo con ganas
      const got = []; for (const [r, why] of [[ranking[0], 'champ'], [ranking.at(-1), 'next'], [ranking.at(-1), 'next']]) { if (!r.score && r === ranking[0]) continue; const k = give(this.players.find((x) => x.id === r.id), why === 'next'); if (k) got.push({ id: r.id, k, why }); }
      this.gifts(got);
    }
    const mar = this.marathon;
    if (mar) mar.left--;
    const champion = mar && mar.left === 0;
    this.tvView = {
      type: 'final', game: stage.def.id, ranking,
      marathon: mar && { left: mar.left, total: mar.total },
      champions: champion ? this.here.map((p) => ({ id: p.id, stars: Math.max(0, p.stars - (mar.base.get(p.id) || 0)) })).sort((a, b) => b.stars - a.stars) : null,
    };
    if (mar && !champion) this.tvView.timer = this.timer(20000);
    for (const p of this.here) {
      const r = ranking.find((x) => x.id === p.id);
      p.view = { type: 'final', place: r?.place, score: r?.score, stars: r?.stars, next: !!mar && !champion, night: table && this.games > 1 ? { place: table.rows.find((x) => x.id === p.id)?.place, stars: p.stars, n: this.games } : undefined };
      p.conn?.send({ t: 'view', v: pack(p.view) });
    }
    if (champion) this.marathon = null;
    this.tv?.send({ t: 'view', v: pack(this.tvView) });
    this.host.final(this.tvView);
    if (mar && !champion) this.auto = setTimeout(() => this.nextMarathon(), 20000 / this.speed);
    // Tras el podio, cómo queda la noche entera.
    if (table) this.swap = setTimeout(() => {
      this.tvView = { type: 'session', game: stage.def.id, ...table, timer: this.tvView.timer }; this.tv?.send({ t: 'view', v: pack(this.tvView) }); this.host.session(this.tvView);
    }, 8500 / this.speed);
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
    const ok = GAMES.filter((g) => g.min <= n && (!this.opts.kids || g.kids));
    if (!ok.length || !n) { this.marathon = null; this.sync(); return conn?.send({ t: 'toast', m: 'Hace falta al menos un jugador.' }); }
    const last = this.played.slice(-12), fresh = ok.filter((g) => !last.includes(g.id));
    const pool = fresh.length ? fresh : ok;
    this.start(pool[randomInt(pool.length)].id, conn);
  }

  toLobby() {
    clearTimeout(this.auto); clearTimeout(this.swap);
    const s = this.stage; this.stage = null; s?.abort();
    this.phase = 'lobby'; this.tvView = null;
    this.players = this.here;
    for (const p of this.players) p.view = null;
    this.sync();
  }

  timer(ms) { return { total: ms / this.speed, ends: Date.now() + ms / this.speed }; }

  sync() {
    const vip = this.vip?.id;
    const msg = {
      t: 'room', phase: this.phase, selected: this.selected, browse: this.browse || undefined, played: this.played, opts: this.opts, vip,
      marathon: this.marathon && { left: this.marathon.left, total: this.marathon.total },
      playing: this.stage ? this.stage.players.map((p) => p.id) : null,
      players: this.players.map((p) => ({
        id: p.id, name: p.name, avatar: p.avatar, color: p.color, on: !!p.connected, gone: p.gone, stars: p.stars,
        hat: p.id === this.king ? 'crown' : undefined,
        score: this.stage?.scores.get(p.id) ?? 0, bag: this.opts.items ? p.bag?.length || 0 : 0, fx: p.fx?.shield || p.fx?.double ? ['shield', 'double'].filter((k) => p.fx[k]) : undefined,
      })),
    };
    this.tv?.send(msg);
    for (const p of this.here) p.conn?.send(msg);
  }
}
