// Juegos con videoclips. El reproductor siempre va a la vista y con su título, como pide YouTube:
// por eso aquí no se trata de adivinar qué suena, sino de jugar con ello. Sin YouTube, tocan las melodías de serie.
import { PINCHA, ESTILOS } from '../content/disco.js';
import { MELODIES } from '../content/music.js';
import { mine } from '../songs.js';
import { shuffle, sample, int, rnd, down } from '../stage.js';
import { pick } from '../lyrics.js';
import { ready, films, fresh, by, loud, broken, dated, picky, lead } from './music.js';

const card = (p) => ({ id: p.id, label: p.name, avatar: p.avatar, wear: p.wear || undefined, skin: p.skin || undefined, color: p.color });
const on = (p) => p.connected && !p.gone;
/** Lo que la tele necesita para ponerla: un vídeo o una melodía. */
const reel = (s) => (s.id ? { id: s.id, at: s.at || 40, title: s.title } : s.file ? { title: s.title, song: { file: s.file, at: int(12, 45) / 100 } } : s.notes ? { title: s.title, song: { bpm: s.bpm, notes: s.notes, lead: sample(['marimba', 'pluck', 'brass', 'chip']) } } : { title: s.title });
/** `n` canciones distintas: primero vuestra lista de vídeos, luego vuestros archivos y, si faltan, las de serie. */
export function playlist(g, n, all) {
  const out = [], add = (pool) => { if (out.length < n) out.push(...fresh(g, pool.filter((s) => !out.some((o) => o.title === s.title)), n - out.length)); };
  if (loud(g)) add(films(g, (v) => (all || !v.sing) && (!g.kids || v.kids !== false))); if (!picky(g)) add(mine()); add(g.kids ? MELODIES.filter((s) => !/\(/.test(s.title)) : MELODIES);
  return lead(g, shuffle(out), loud(g) ? films(g, (v) => !v.sing && (!g.kids || v.kids !== false)) : []).map(reel);
}
/** Si se han acabado, otra: con vídeo mientras YouTube vaya; si no, una melodía de las nuestras. */
const spareTune = (g) => { const l = loud(g) ? films(g, (v) => !v.sing && (!g.kids || v.kids !== false)) : []; return reel(sample(l.length > 7 ? l : MELODIES)); };

export const bingo = {
  id: 'bingo', name: 'Bingo musical', min: 1, tag: 'Música', kids: true,
  pitch: 'Un cartón con nueve canciones. Suena una y, si la tienes, la tachas.',
  how: ['Cada móvil es un cartón distinto, con nueve canciones.', 'Cuando suene una de las tuyas, tócala. Si te equivocas, el cartón se bloquea un momento.', 'La primera línea tiene premio. Quien tache las nueve canta bingo.'],
  async run(g) {
    await ready(g); const list = playlist(g, g.len(12, 15, 18)), M = list.length, LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
    const st = new Map(g.active.map((p) => [p, { p, cells: shuffle(list.map((_, i) => i)).slice(0, 9), got: [], lock: 0 }])), all = [...st.values()], open = !loud(g); let line = null, win = null, now = -1, t = 0;
    const cards = () => Object.fromEntries(all.map((s) => [s.p.id, s.cells.map((_, i) => (s.got.includes(i) ? 1 : 0)).join('')]));
    for (const s of all) g.pad(s.p, { type: 'bingo', cells: s.cells.map((i) => list[i].title), got: s.got });
    const input = (p, i) => {
      const s = st.get(p); if (!s || win || !Number.isInteger(i) || i < 0 || i > 8 || s.got.includes(i) || Date.now() < s.lock) return;
      const at = s.cells[i]; if (at > now) { const ms = 3000 / g.room.speed; s.lock = Date.now() + ms; g.award(p, -30); return g.padRt(p, { k: 'no', i, ms }); }
      s.got.push(i); g.award(p, at === now ? 60 + Math.round(Math.max(0, 1 - Math.max(0, t - 1) / 14) * 6) * 10 : 30); const m = { k: 'mark', id: p.id, i }; g.padRt(p, { k: 'yes', i, late: at !== now || undefined });
      if (!line && LINES.some((l) => l.every((x) => s.got.includes(x)))) { line = p; m.line = true; g.award(p, 400); g.room.host.say('linea', { a: p.name }, 2); for (const q of g.active) g.padRt(q, { k: 'line', me: q === p, name: p.name }); }
      if (s.got.length === 9) { win = p; m.bingo = true; g.award(p, 1000); }
      g.tvRt(m);
    };
    for (now = 0; now < M && !win; now++) {
      g.round = [now + 1, M]; t = 0; const cur = list[now], has = all.filter((s) => s.cells.includes(now)); let over = 0;
      const view = { type: 'bingo', hush: true, track: cur, open, n: now + 1, of: M, line: line?.id, past: list.slice(Math.max(0, now - 4), now).map((s) => s.title) }, runs = await g.cue({ ...view, cards: cards() }, 16000, input);
      await g.live({ ms: 16000, hz: 5, input, tick: (dt) => { t += dt; if (win || !runs || broken(g, cur)) return true; if (t > 8 && has.every((s) => !on(s.p) || s.got.includes(s.cells.indexOf(now)))) over += dt; return over > 1.2; } });
      if (win) break;
      // Se dice cuál era y quién la tenía. Aún se puede tachar: cuenta menos, pero nadie se queda sin bingo por un despiste.
      g.room.sync(); g.tv({ ...view, era: cur.title, who: has.map((s) => s.p.id), line: line?.id, cards: cards() }); await g.live({ ms: 2600, hz: 5, input, tick: () => !!win });
    }
    const best = Math.max(...all.map((s) => s.got.length)); if (win) g.room.host.say('bingo', { a: win.name }, 2);
    g.round = null; await g.show({ type: 'bingo', over: true, win: win?.id, line: line?.id, cards: cards(), n: Math.min(now + 1, M), of: M }, 6000, (p) => { const n = st.get(p)?.got.length || 0; return { type: 'wait', title: p === win ? '¡Bingo!' : `${n} de 9`, sub: p === win ? '+1000' : win ? `Bingo de ${win.name}` : 'Nadie ha cantado bingo', ok: p === win || (!win && n === best) }; });
  },
};

export const chairs = {
  id: 'chairs', name: 'Sillas musicales', min: 2, tag: 'Música', kids: true,
  pitch: 'La música para de golpe y falta una silla. Corre, dedo, corre.',
  how: ['Mientras suene la canción, no toques nada.', 'Cuando se corte, toca el móvil para sentarte.', 'Siempre faltan sillas: quien se sienta más tarde, o antes de tiempo, queda fuera.'],
  async run(g) {
    await ready(g); const n = g.active.length > 5 ? g.len(1, 2, 3) : g.len(2, 3, 4);
    for (let r = 0; r < n; r++) {
      g.round = [r + 1, n]; const tracks = playlist(g, 4), ps = g.active; let alive = [...ps], out = [], state = 'play', left = rnd(9, 14), T = 0, tap = new Map(), early = new Set(), loud1 = new Map();
      const spare = () => Math.min(alive.length - 1, Math.max(1, Math.floor(alive.length / 4))), view = { type: 'chairs', hush: true, track: tracks.shift(), ids: ps.map((p) => p.id), alive: alive.map((p) => p.id), seats: 0, state }; if (alive.length < 2) return;
      const pads = () => { for (const p of alive) g.pad(p, { type: 'tap', label: state === 'play' ? 'Espera…' : '¡Siéntate!', art: 'chairs' }); };
      const set = (s) => { state = view.state = s; g.tvRt({ k: 'state', s, seats: view.seats }); };
      view.seats = alive.length - spare(); g.pads({ type: 'wait', title: 'Dedo preparado', sub: 'Empieza cuando suene la música' }); while (!(await g.cue(view))) view.track = tracks.shift() || spareTune(g); pads();
      await g.live({ ms: 300000, hz: 20,
        input: (p, v) => {
          if (!alive.includes(p)) { if (['ja', 'love', 'wow', 'zz'].includes(v) && Date.now() - (loud1.get(p) || 0) > 350) { loud1.set(p, Date.now()); g.tvRt({ k: 'yell', id: p.id, v }); } return; }
          if (v !== 'tap' || tap.has(p) || early.has(p) || state === 'seat') return;
          if (state === 'play') { early.add(p); g.tvRt({ k: 'early', id: p.id }); return g.pad(p, { type: 'wait', title: '¡Aún sonaba!', sub: 'Te has sentado en el suelo', bad: true, buzz: true, mum: true }); }
          tap.set(p, g.when(p, true) - T); g.tvRt({ k: 'tap', id: p.id }); g.pad(p, { type: 'wait', title: 'Sentándote…', sub: 'A ver si has llegado' });
        },
        tick: (dt) => {
          left -= dt; alive = alive.filter((p) => !p.gone); if (alive.length < 2) return true;
          if (state === 'play') { if (broken(g, view.track)) { view.track = tracks.shift() || spareTune(g); left = rnd(9, 13); view.alive = alive.map((p) => p.id); g.tv(view); } if (left <= 0) { left = 3.2; set('stop'); T = performance.now(); pads(); for (const p of early) g.pad(p, { type: 'wait', title: 'En el suelo', sub: 'Por correr demasiado', bad: true }); } return; }
          if (state === 'stop') {
            if (left > 0 && !alive.every((p) => tap.has(p) || early.has(p) || !on(p))) return;
            // Cuenta cuándo tocó cada cual, no cuándo llegó el aviso. Quien se adelanta va a la cola.
            const k = spare(), order = [...alive].sort((a, b) => (tap.get(a) ?? (early.has(a) ? 1e6 : 1e7)) - (tap.get(b) ?? (early.has(b) ? 1e6 : 1e7))), gone = order.slice(-k); alive = order.slice(0, -k); out.unshift(gone);
            for (const p of alive) { g.award(p, 80); g.pad(p, { type: 'wait', title: '¡Sentado va!', sub: tap.has(p) ? `En ${(Math.max(1, tap.get(p)) / 1000).toFixed(2).replace('.', ',')} s` : 'Por los pelos', ok: true }); }
            for (const p of gone) g.pad(p, { type: 'wait', title: 'Sin silla', sub: early.has(p) ? 'Te has adelantado' : 'Ha faltado un pelo', bad: true, buzz: true, mum: true });
            left = 3.4; view.alive = alive.map((p) => p.id); state = view.state = 'seat'; g.tvRt({ k: 'seat', order: view.alive, out: gone.map((p) => p.id) }); g.room.sync(); if (alive.length > 1) g.room.host.say('chair', { a: gone[0].name }, 2); return;
          }
          if (left <= 0) { if (alive.length < 2) return true; for (const l of out) for (const p of l) if (p.view?.type !== 'react') g.pad(p, { type: 'react' }); tap = new Map(); early = new Set(); left = rnd(5, 12); view.seats = alive.length - spare(); set('play'); pads(); }
        } });
      if (alive.length) out.unshift(alive); g.awardRank(out.map((l) => l.filter((p) => !p.gone)).filter((l) => l.length)); const w = alive[0];
      await g.show({ ...view, track: undefined, hush: undefined, state: 'end', over: true, win: w?.id, alive: w ? [w.id] : [] }, 4200, (p) => ({ type: 'wait', title: p === w ? '¡La última silla es tuya!' : 'Hoy duermes de pie', sub: 'Mira la tele', ok: p === w })); if (r < n - 1) await g.board(3500);
    }
  },
};

export const djs = {
  id: 'djs', name: '¿Quién la ha pinchado?', min: 3, tag: 'Música', kids: true,
  pitch: 'Cada cual elige una canción en secreto. Suena, y hay que descubrir de quién es.',
  how: ['La tele pide una canción para un momento. Elige la tuya en secreto.', 'Van sonando de una en una. Toca a quien creas que la ha elegido.', 'Si es la tuya, disimula y vota a cualquiera.'],
  async run(g) {
    await ready(g); const loops = g.len(1, 1, 2), prompts = g.deal('pincha', g.kids ? PINCHA.filter((x) => x[2]) : PINCHA, loops); let num = 0; const each = g.len(4, 7, 7), total = Math.min(each, g.active.length) * loops;
    for (const [ask, , ] of prompts) {
      const ps = g.active; if (ps.length < 3) return; const list = playlist(g, ps.length * 4), k = Math.max(2, Math.min(4, Math.floor(list.length / ps.length))), of = new Map(ps.map((p, i) => [p, list.slice(i * k, i * k + k)]));
      const got = await g.ask({ ms: 30000, tv: { type: 'big', art: 'djs', title: ask, sub: 'Elegid canción en el móvil, y que no os vean' }, pad: (p) => ({ type: 'choice', title: ask, options: of.get(p).map((s, i) => ({ id: 'ABCD'[i], mark: i, label: s.title })) }), check: (p, v) => { const s = of.get(p)['ABCD'.indexOf(v)]; return typeof v === 'string' && v && s && { v: s }; } });
      for (const [id, a] of shuffle([...got]).slice(0, each)) {
        const dj = by(g, id); if (!dj || dj.gone) continue; g.round = [++num, Math.max(total, num)]; const opts = g.active.map(card), v = { type: 'djs', text: ask, track: a.v, options: opts, name: a.v.title };
        const votes = await g.ask({ ms: 24000, tv: { ...v, hush: true }, pad: (p) => ({ type: 'choice', cards: true, title: p === dj ? 'Es la tuya. Disimula y vota' : '¿Quién la ha pinchado?', options: opts.filter((o) => o.id !== p.id) }), check: (p, x) => x !== p.id && opts.some((o) => o.id === x) && { v: x } }); if (!votes) { num--; continue; }
        votes.delete(dj.id); const picks = {}; for (const [q, x] of votes) (picks[x.v] ||= []).push(q);
        const hit = g.race(votes, (q, x) => x.v === dj.id, { base: 300, top: 400 }), fooled = votes.size - hit.size, pts = Math.min(700, fooled * 120); g.award(dj, pts); if (votes.size > 1 && !hit.size) g.room.host.say('dj', { a: dj.name }, 2);
        await g.show({ ...v, track: undefined, dj: dj.id, reveal: { correct: [dj.id], picks } }, 5500, (p) => (p === dj ? { type: 'wait', title: fooled ? `+${pts}` : 'Se te nota todo', sub: fooled ? `Has engañado a ${fooled}` : 'Te han pillado enteros', ok: !!fooled, bad: !fooled } : { type: 'wait', title: hit.has(p.id) ? `+${hit.get(p.id)}` : `Era de ${dj.name}`, sub: a.v.title, ok: hit.has(p.id), bad: !hit.has(p.id) }));
        g.gains.clear(); if (num % 3 === 0) await g.board();
      }
    }
  },
};

export const timeline = {
  id: 'timeline', name: '¿Antes o después?', min: 1, tag: 'Música',
  pitch: 'Una canción suena. ¿Va antes o después de las que ya hay?',
  how: ['En la tele hay una línea del tiempo con canciones y su año.', 'Suena otra. Elige en el móvil en qué hueco va.', 'Se coloca en su sitio, y cada vez hay más huecos y menos margen.'],
  async run(g) {
    await ready(g, (v) => v.year); const n = g.len(4, 6, 8), own = loud(g) ? films(g, (v) => v.year && !v.sing, 'era') : [], span = (l) => { const years = new Set(); return shuffle(l).filter((s) => !years.has(s.year) && years.add(s.year)); }, pool = span(own).length > n ? own : dated(g);
    let list = span(fresh(g, pool, Math.min(pool.length, n * 6))).slice(0, n + 1 + (pool === own ? 3 : 0)); if (list.length <= n) list = span(pool).slice(0, n + 1); if (pool === own) { const id = g.room.tuned, l = lead(g, list, pool, 1), s = l.find((x) => x.id === id); list = s ? l.filter((x) => x === s || x.year !== s.year) : l; } let r = 0;
    const line = [{ title: list[0].title, year: list[0].year }];
    for (let s of list.slice(1)) {
      if (r === n) break; if (broken(g, s) && down(g.room, s.id)) { s = dated(g).find((x) => !line.some((y) => y.title === x.title || y.year === x.year)); if (!s) break; } // YouTube se ha caído: una de siempre
      g.round = [r + 1, n]; const opts = Array.from({ length: line.length + 1 }, (_, i) => ({ id: 'ABCDEFGHI'[i], mark: i % 4, label: !i ? `Antes de ${line[0].year}` : i === line.length ? `Después de ${line[i - 1].year}` : `Entre ${line[i - 1].year} y ${line[i].year}` })), at = line.filter((x) => x.year < s.year).length, right = opts[at].id, title = s.artist ? `${s.title}, de ${s.artist}` : s.title;
      const v = { type: 'timeline', line: [...line], options: opts, name: title }, got = await g.ask({ ms: s.id ? 26000 : 20000, tv: { ...v, hush: true, track: reel(s) }, pad: { type: 'choice', title: `¿Cuándo salió «${s.title}»?`, options: opts }, check: (p, x) => opts.some((o) => o.id === x) && { v: x } }); if (!got) continue;
      const picks = {}; for (const [id, a] of got) (picks[a.v] ||= []).push(id); const hit = g.race(got, (id, a) => a.v === right); line.splice(at, 0, { title: s.title, year: s.year });
      await g.show({ ...v, line: [...line], put: at, year: s.year, reveal: { correct: [right], picks } }, 5800, (p) => { const ok = hit.has(p.id); return { type: 'wait', title: ok ? `+${hit.get(p.id)}` : got.has(p.id) ? 'Fuera de época' : 'Sin respuesta', sub: `Es de ${s.year}`, ok, bad: !ok }; });
      g.gains.clear(); if (++r % 3 === 0 && r < n) await g.board();
    }
  },
};

const NOTAS = ['Perdidísimo', 'Por los pelos', 'Casi clavado', 'Ni se ha notado'], NOTA = [100, 400, 750, 1000];
export const blackout = {
  id: 'blackout', name: 'Se fue la música', min: 2, tag: 'Música', kids: true,
  pitch: 'Cantas por encima del vídeo. Se corta el sonido. Tú no.',
  how: ['Quien canta elige canción en el móvil y canta por encima.', 'Tres veces se va el sonido. Hay que seguir cantando, sin perder el compás.', 'Al volver la música se ve la verdad. Los demás ponen nota.'],
  async run(g) {
    await ready(g); const n = Math.min(Math.max(g.active.length, 2), g.len(3, 5, 8)), order = shuffle(g.active);
    for (let r = 0; r < n; r++) {
      g.round = [r + 1, n]; const live = order.filter(on); if (live.length < 2) return; const star = live[r % live.length], menu = playlist(g, 4, true), opts = menu.map((s, i) => ({ id: 'ABCD'[i], mark: i, label: s.title }));
      const got = await g.ask({ ms: 20000, who: [star], tv: { type: 'big', ids: [star.id], title: star.name, sub: 'Elige qué va a cantar' }, pad: { type: 'choice', title: '¿Qué te sabes de memoria?', options: opts }, check: (p, v) => opts.some((o) => o.id === v) && { v }, others: { type: 'wait', title: `Canta ${star.name}`, sub: 'Haced sitio en el salón' } });
      const s = menu[opts.findIndex((o) => o.id === (got.get(star.id)?.v || 'A'))], view = { type: 'solo', hush: true, star: star.id, track: s, title: s.title, cut: false, n: 0, claps: 0 }, ms = 56000; let left = s.id ? 13 : 9, cuts = 0, t = 0;
      const mine1 = () => g.pad(star, { type: 'wait', title: view.cut ? '¡Sigue tú!' : s.title, sub: view.cut ? 'No pares hasta que vuelva' : 'Canta con ganas, que se va a cortar', bad: view.cut, art: 'blackout' });
      // La letra, solo para quien juzga: si la viera quien canta, no tendría gracia.
      const words = s.id && g.room.hub.settings?.data.lyrics ? g.room.hub.lyrics.find(s.title) : null; let found = null, shown = false; words?.then((l) => { found = l; }); g.pos = null;
      g.pads({ type: 'wait', title: 'Atención a la tele', sub: s.title }); if (!(await g.cue(view, ms))) { await g.show({ type: 'big', art: 'blackout', title: 'Ese vídeo no quiere salir', sub: 'Le tocará cantar otra más adelante' }, 3000, { type: 'wait', title: 'Vídeo rebelde', sub: 'Pasamos a la siguiente' }); order.push(star); continue; }
      for (const p of g.active) if (p !== star) g.pad(p, { type: 'tap', label: '¡Bravo!', art: 'hum' }); mine1();
      await g.live({ ms, hz: 10, presence: () => { if (star.gone) g.cur?.end(); }, input: (p, x) => { if (p !== star && x === 'tap') { view.claps++; g.tvRt({ k: 'clap', id: p.id }); } },
        tick: (dt) => { t += dt; if (broken(g, s)) return true; const at = g.pos?.id === s.id ? g.pos : null;
          if (!shown && found?.length && (at?.dur || t > 4)) { shown = true; const l = pick(found, at?.dur), now = at ? at.at : s.at + t; for (const p of g.active) if (p !== star) g.pad(p, { type: 'lyrics', lines: l.lines, sync: l.sync, at: now, cut: view.cut, star: star.name }); if (at) at.new = false; }
          if (shown && at?.new) { at.new = false; for (const p of g.active) if (p !== star) g.padRt(p, { k: 'at', at: at.at }); } if ((left -= dt) > 0) return; if (!view.cut) { if (cuts === 3) return true; view.cut = true; view.n = ++cuts; left = rnd(4, 7); } else { view.cut = false; left = cuts === 3 ? 5 : rnd(5, 8); } g.tvRt({ k: 'cut', on: view.cut, n: cuts }); g.padRt(star, { k: 'cut' }); if (shown) for (const p of g.active) if (p !== star) g.padRt(p, { k: 'hush', on: view.cut }); mine1(); } });
      if (star.gone) continue; const jury = g.active.filter((p) => p !== star), marks = NOTAS.map((label, i) => ({ id: String(i + 1), mark: i, label }));
      const votes = await g.ask({ ms: 15000, who: jury, tv: { type: 'big', ids: [star.id], title: '¿Cómo ha vuelto de los silencios?', sub: `${star.name}: ${s.title}` }, pad: { type: 'choice', title: `¿Iba a compás ${star.name}?`, options: marks }, check: (p, x) => marks.some((o) => o.id === x) && { v: +x }, others: { type: 'wait', title: 'El jurado delibera', sub: 'Respira, que ya está' } });
      const l = [...votes.values()].map((a) => NOTA[a.v - 1]), pts = l.length ? Math.round(l.reduce((a, b) => a + b, 0) / l.length / 10) * 10 : 200, word = NOTAS[NOTA.findIndex((x) => x >= pts - 170)] || NOTAS[3]; g.award(star, pts); for (const id of votes.keys()) g.award(by(g, id), 50);
      await g.show({ type: 'big', ids: [star.id], title: l.length ? word : 'Sin jurado', sub: `+${pts} puntos y ${view.claps} aplausos` }, 4500, (p) => (p === star ? { type: 'wait', title: `+${pts}`, sub: word, ok: pts >= 500 } : { type: 'wait', title: votes.has(p.id) ? '+50' : 'Sin voto', sub: 'Mira la tele' }));
      g.gains.clear(); if (r % 3 === 2 && r < n - 1) await g.board();
    }
  },
};

export const lipsync = {
  id: 'lipsync', name: 'Playback total', min: 3, tag: 'Música', kids: true,
  pitch: 'Dos personas, una canción y ni una nota de verdad. Solo gestos.',
  how: ['Dos personas salen delante de la tele. Suena una canción.', 'Moved los labios y actuad con el estilo que pida la tele. Cantar de verdad no vale.', 'Los demás aplauden y luego votan la mejor actuación.'],
  async run(g) {
    await ready(g); const n = g.len(2, 4, 5), styles = g.deal('estilos', ESTILOS, n), used = new Map(), tracks = playlist(g, n + 2);
    for (let r = 0; r < n; r++) {
      g.round = [r + 1, n]; const duo = shuffle(g.active.filter(on)).sort((a, b) => (used.get(a.id) || 0) - (used.get(b.id) || 0)).slice(0, 2); if (duo.length < 2 || g.active.length < 3) return;
      for (const p of duo) used.set(p.id, (used.get(p.id) || 0) + 1); const ids = duo.map((p) => p.id), style = styles[r], [a, b] = duo;
      await g.show({ type: 'big', ids, title: `${a.name} contra ${b.name}`, sub: `Estilo: ${style}` }, 6000, (p) => (duo.includes(p) ? { type: 'wait', title: '¡A escena!', sub: style, ok: true, art: 'lipsync' } : { type: 'wait', title: 'Haced hueco', sub: 'Que empieza el espectáculo' }));
      let left = 34; const view = { type: 'lipsync', hush: true, ids, style, track: tracks.shift() || spareTune(g), claps: 0 }; while (!(await g.cue(view, 34000))) view.track = tracks.shift() || spareTune(g); for (const p of g.active) g.pad(p, duo.includes(p) ? { type: 'wait', title: 'Solo los labios', sub: style, art: 'lipsync' } : { type: 'tap', label: '¡Bravo!', art: 'hum' });
      await g.live({ ms: 45000, hz: 4, input: (p, x) => { if (!duo.includes(p) && x === 'tap') { view.claps++; g.tvRt({ k: 'clap', id: p.id }); } }, tick: (dt) => { if (broken(g, view.track)) { view.track = tracks.length > n - r - 1 ? tracks.shift() : spareTune(g); left = Math.max(left, 26); g.tv(view, left * 1000); } return (left -= dt) <= 0; } });
      const jury = g.active.filter((p) => !duo.includes(p)), opts = duo.map(card); if (!jury.length) return;
      const got = await g.ask({ ms: 15000, who: jury, tv: { type: 'big', ids, title: '¿Quién se lo ha creído más?', sub: 'Votad en el móvil' }, pad: { type: 'choice', cards: true, title: '¿Quién gana el playback?', options: opts }, check: (p, x) => ids.includes(x) && { v: x }, others: { type: 'wait', title: 'Están votando', sub: 'Pon cara de ganar' } });
      const picks = {}; for (const [id, x] of got) (picks[x.v] ||= []).push(id); const c = ids.map((id) => picks[id]?.length || 0), tie = c[0] === c[1], w = tie ? null : duo[c[0] > c[1] ? 0 : 1];
      for (const [i, p] of duo.entries()) g.award(p, 100 + Math.round((got.size ? c[i] / got.size : 0.5) * 80) * 10); for (const id of got.keys()) g.award(by(g, id), tie ? 100 : got.get(id).v === w.id ? 200 : 50);
      await g.show({ type: 'lipsync', ids, style, over: true, win: w?.id, picks }, 5000, (p) => ({ type: 'wait', title: duo.includes(p) ? (tie ? 'Empate' : p === w ? '¡Te lo has creído todo!' : 'Se te ha visto la voz') : tie ? 'Empate' : `Gana ${w.name}`, sub: g.gains.get(p.id) ? `+${g.gains.get(p.id)}` : 'Esta vez no has votado', ok: p === w || tie })); g.gains.clear(); if (r % 2 && r < n - 1) await g.board();
    }
  },
};

export const throne = {
  id: 'throne', name: 'El trono', min: 3, tag: 'Música', kids: true,
  pitch: 'Una canción manda y otra viene a quitarle el sitio. Decidís vosotros.',
  how: ['Una canción ocupa el trono. Suena otra que lo quiere.', 'Vota en el móvil cuál se queda.', 'Puntúas si votas lo mismo que la mayoría: piensa en qué dirán los demás.'],
  async run(g) {
    await ready(g); const n = g.len(4, 6, 9), list = playlist(g, n + 4); let king = list.shift(), days = 0, r = 0;
    while (!(await g.cue({ type: 'throne', hush: true, track: king, king: king.title, first: true }, 12000))) king = (list.length > n && list.shift()) || spareTune(g); g.pads({ type: 'wait', title: 'Al trono', sub: king.title, art: 'throne' }); await g.wait(12000);
    for (const s of list) {
      if (r === n) break; g.round = [r + 1, n]; const opts = [{ id: 'A', mark: 0, label: king.title, sub: 'Está en el trono' }, { id: 'B', mark: 1, label: s.title, sub: 'Quiere quitárselo' }], v = { type: 'throne', king: king.title, rival: s.title, days };
      const got = await g.ask({ ms: 22000, tv: { ...v, hush: true, track: s }, pad: { type: 'choice', title: '¿Cuál se queda?', options: opts }, check: (p, x) => (x === 'A' || x === 'B') && { v: x } }), picks = {}; if (!got) continue; for (const [id, a] of got) (picks[a.v] ||= []).push(id);
      const c = [picks.A?.length || 0, picks.B?.length || 0], tie = c[0] === c[1], win = c[1] > c[0] ? 'B' : 'A', hit = tie ? new Map() : g.race(got, (id, a) => a.v === win, { base: 350, top: 250 }); if (tie) for (const id of got.keys()) g.award(by(g, id), 200);
      await g.show({ ...v, tie, reveal: { correct: [win], picks: tie ? {} : picks }, votes: picks }, 4800, (p) => ({ type: 'wait', title: tie ? 'Empate' : hit.has(p.id) ? `+${hit.get(p.id)}` : got.has(p.id) ? 'En minoría' : 'Sin voto', sub: tie ? 'El trono no se mueve' : win === 'B' ? 'Hay canción nueva en el trono' : 'El trono aguanta', ok: tie ? got.has(p.id) : hit.has(p.id), bad: !tie && !hit.has(p.id) }));
      if (win === 'B') { king = s; days = 0; } else days++; g.gains.clear(); if (++r % 3 === 0 && r < n) await g.board();
    }
    g.round = null; g.tv({ type: 'throne', track: king, king: king.title, last: true, over: true, hush: true }); g.pads({ type: 'wait', title: 'El temazo de la noche', sub: king.title, art: 'throne', ok: true }); await g.wait(14000);
  },
};
