import { MELODIES, HUM, HUM_KIDS, HITS } from '../content/music.js';
import { RECORDINGS } from '../content/recordings.js';
import { VIDEOS } from '../content/videos.js';
import { mine, clips } from '../songs.js';
import { shuffle, sample, int } from '../stage.js';
import { guessing } from './wordplay.js';

/** Vuestra lista y la del juego, sin repetidos ni vídeos que hayan fallado en esta casa. */
const films = (g, ok) => { const own = clips(), has = new Set(own.map((c) => c.title.toLowerCase())); return [...own, ...VIDEOS.filter((v) => ok(v) && !has.has(v.title.toLowerCase()))].filter((v) => !g.room.dud.has(v.id)); };
const by = (g, id) => g.players.find((p) => p.id === id);
/** Sin sonido no hay juego: se avisa y se espera un poco a que lo activen. */
async function hear(g) {
  const ok = () => g.room.audible && g.room.opts.sound > 0; if (ok()) return;
  const mute = !g.room.opts.sound;
  g.tv({ type: 'big', art: 'song', title: 'Este juego se oye', sub: mute ? 'Activad el sonido en el menú del móvil' : 'Pulsad OK en el mando de la tele para activar el sonido' });
  g.pads({ type: 'wait', title: 'Falta el sonido', sub: mute ? 'Actívalo en el menú de arriba' : 'Pulsad OK en el mando de la tele', art: 'song' });
  await g.live({ ms: 15000, hz: 4, tick: ok });
}

const BONUS = [500, 300, 150];
const s0 = (song, steps) => (steps ? 0 : song.at ?? int(12, 45) / 100); // las de serie ya vienen cortadas por lo bueno
/** Una ronda de «¿qué suena?»: `mode` estropea la canción. */
async function listen(g, song, pool, mode, steps) {
  const label = (s) => s.title, opts = shuffle([song, ...shuffle(pool.filter((s) => s !== song && s.title !== song.title)).slice(0, 3)]).map((s, i) => ({ id: 'ABCD'[i], mark: i, label: label(s) })), right = opts.find((o) => o.label === song.title).id;
  const src = song.file ? { file: song.file, at: s0(song, steps) } : { bpm: song.bpm, notes: song.notes, lead: sample(['marimba', 'pluck', 'brass', 'chip']) }, v = { type: 'listen', song: src, options: opts, mode, steps };
  const got = await g.ask({ ms: g.kids ? 30000 : 22000, tv: v, pad: { type: 'choice', title: '¿Qué canción es?', options: opts }, check: (p, x) => opts.some((o) => o.id === x) && { v: x } });
  const picks = {}; for (const [id, a] of got) { (picks[a.v] ||= []).push(id); if (a.v === right) g.award(by(g, id), 300 + 700 * a.left); }
  // En «La intro» correr tiene premio aparte: los tres primeros en acertar.
  const fast = steps ? [...got].filter(([, a]) => a.v === right).sort((a, b) => a[1].t - b[1].t).slice(0, 3).map(([id], i) => ({ id, bonus: BONUS[i] })) : [];
  for (const f of fast) g.award(by(g, f.id), f.bonus);
  if (fast.length && g.active.length > 1) g.room.host.say('quick', { a: by(g, fast[0].id).name });
  await g.show({ type: 'listen', song: src, options: opts, name: song.title, fast, reveal: { correct: [right], picks } }, 6000, (p) => { const a = got.get(p.id), ok = a?.v === right; return { type: 'wait', title: ok ? `+${g.gains.get(p.id) || 0}` : a ? 'No era esa' : 'Sin respuesta', sub: song.title, ok, bad: !ok }; });
  g.gains.clear();
}
// Si hay grabación de verdad, sobra la versión tocada con notas; con peques mandan las infantiles.
const real = new Set(RECORDINGS.map((s) => s.title)), BUILTIN = MELODIES.filter((s) => !real.has(s.title)), KNOWN = BUILTIN.filter((s) => !/\(/.test(s.title));
const list = (g, n) => {
  // Con cuatro archivos propios ya hay de qué dudar: mandan ellos, y las de serie ponen el resto.
  const own = mine(), k = own.length < 4 ? 0 : Math.min(own.length, Math.ceil(n * 0.75)), tunes = g.kids ? KNOWN : BUILTIN, some = RECORDINGS.length < 8 ? 0 : Math.round((n - k) * (g.kids ? 0.3 : 0.7));
  return shuffle([...g.deal('propias', own, k).map((s) => [s, own]), ...g.deal('grabadas', RECORDINGS, some).map((s) => [s, RECORDINGS]), ...g.deal(g.kids ? 'melodias-k' : 'melodias', tunes, n - k - some).map((s) => [s, tunes])]);
};

export const song = {
  id: 'song', name: '¿Qué canción es?', min: 1, tag: 'Música', kids: true,
  pitch: 'Suena una canción. Reconócela antes que nadie.',
  how: ['La tele toca una canción conocida.', 'Elige el título en el móvil: cuanto antes, más puntos.', 'Si ponéis vuestros propios archivos, jugaréis con vuestra música.'],
  async run(g) {
    await hear(g); const l = list(g, g.len(4, 7, 11));
    for (const [r, [s, pool]] of l.entries()) { g.round = [r + 1, l.length]; await listen(g, s, pool); if (r % 3 === 2 && r < l.length - 1) await g.board(); }
  },
};

export const opening = {
  id: 'opening', name: 'La intro', min: 1, tag: 'Música', kids: true,
  pitch: 'Dos segundos del principio. ¿Ya sabes cuál es?',
  how: ['Suena solo el arranque de una canción.', 'Si nadie cae, se repite un poco más largo: dos, cuatro y ocho segundos.', 'Elige en el móvil. Los tres primeros en acertar se llevan premio.'],
  async run(g) {
    await hear(g); const l = list(g, g.len(5, 8, 12));
    for (const [r, [s, pool]] of l.entries()) { g.round = [r + 1, l.length]; await listen(g, s, pool, null, g.kids ? [4, 7, 10] : [2, 4, 8]); if (r % 3 === 2 && r < l.length - 1) await g.board(); }
  },
};

export const remix = {
  id: 'remix', name: 'Canción estropeada', min: 1, tag: 'Música',
  pitch: 'Al revés, a cámara lenta, solo con palmas… ¿Aún la reconoces?',
  how: ['Suena una canción, pero algo le ha pasado.', 'Averigua cuál es y elige el título en el móvil.', 'Al final de cada ronda se oye como tiene que ser.'],
  async run(g) {
    await hear(g); const l = list(g, g.len(4, 7, 11)); let bag = [], tape = [];
    for (const [r, [s, pool]] of l.entries()) {
      g.round = [r + 1, l.length]; let mode; if (s.file) { if (!tape.length) tape = shuffle(['fast', 'slow']); mode = tape.pop(); } else { if (!bag.length) bag = shuffle(['rev', 'fast', 'slow', 'beat', 'deep']); mode = bag.pop(); }
      await listen(g, s, pool, mode); if (r % 3 === 2 && r < l.length - 1) await g.board();
    }
  },
};

export const hum = guessing({
  id: 'hum', name: 'Tararea', tag: 'Música', kids: true, pitch: 'Tararea, silba o haz la trompeta. La letra está prohibida.',
  how: ['Dos equipos. Quien canta ve el título en su móvil.', 'Solo vale tararear o silbar: ni una palabra. Tu equipo dice el título.', 'El otro equipo vigila: si se escapa la letra, pulsa el botón.'],
  brief: 'Tararea o silba la canción, sin decir la letra.', ready: 'Va a tararear. Silencio en la sala.', shout: 'tararea, su equipo adivina', foul: '¡Ha dicho letra!', cards: (g) => (g.kids ? HUM_KIDS : HUM).map((w) => [w]),
});

export const hits = {
  id: 'hits', name: '¿De qué año es?', min: 1, tag: 'Música',
  pitch: 'Un éxito, un año. Gana quien más se acerque.',
  how: ['La tele dice una canción; suena un éxito al azar con su videoclip.', 'Escúchala bien: la época se nota.', 'Escribe en el móvil de qué año crees que es.'],
  async run(g) {
    await hear(g); const n = g.len(4, 7, 10), some = g.room.audible && g.room.opts.sound ? films(g, (v) => !v.sing).filter((c) => c.year).map((c) => ({ ...c, at: c.at || 40 })) : [], pool = some.length >= n ? some : HITS; // sin sonido, de memoria
    const seen = g.room.years ||= new Set(); let left = pool.filter((c) => !seen.has(c.title)); if (left.length < n) { seen.clear(); left = pool; }
    const qs = shuffle(left).slice(0, n); for (const q of qs) seen.add(q.title);
    for (const [r, q] of qs.entries()) {
      g.round = [r + 1, qs.length];
      const got = await g.ask({ ms: q.id ? 32000 : 24000, tv: { type: 'clip', id: q.id, at: q.at, title: q.title, artist: q.artist }, pad: { type: 'number', title: `¿De qué año es «${q.title}»?` }, check: (p, v) => { const y = parseInt(v, 10); return y >= 1000 && y <= 2100 ? { v: y } : { error: 'Escribe un año con cuatro cifras' }; } });
      const l = [...got].map(([id, a]) => { const d = Math.abs(a.v - q.year), gain = d === 0 ? 1000 : Math.max(0, 700 - d * 70); g.award(by(g, id), gain); return { id, d, text: String(a.v), gain, good: d === 0 }; }).sort((a, b) => a.d - b.d);
      await g.show({ type: 'numbers', text: q.artist ? `${q.title}, de ${q.artist}` : q.title, value: String(q.year), answers: l }, 5500, (p) => { const a = l.find((x) => x.id === p.id); return { type: 'wait', title: !a ? 'Sin respuesta' : a.d ? `Por ${a.d} ${a.d === 1 ? 'año' : 'años'}` : '¡Clavado!', sub: `Es de ${q.year}`, ok: !!a && a.d < 3, bad: !a || a.d > 9 }; });
      g.gains.clear(); if (r % 3 === 2 && r < qs.length - 1) await g.board();
    }
  },
};

const MARKS = ['Inolvidable, por desgracia', 'Con muchas ganas', 'Muy digno', 'De gira ya', 'Estrella mundial'];
export const karaoke = {
  id: 'karaoke', name: 'Karaoke', min: 2, tag: 'Música', kids: true,
  pitch: 'Uno canta, los demás aplauden y luego ponen nota sin piedad.',
  how: ['Quien canta elige canción en su móvil.', 'Suena en la tele: cántala por encima, con ganas.', 'Los demás aplauden con el móvil y al final puntúan.'],
  async run(g) {
    await hear(g); const own = g.room.audible && g.room.opts.sound ? films(g, (v) => !g.kids || v.kids) : [], n = Math.min(Math.max(g.active.length, 2), g.len(3, 6, 10)), order = shuffle(g.active);
    for (let r = 0; r < n; r++) {
      g.round = [r + 1, n]; const live = order.filter((p) => p.connected && !p.gone); if (live.length < 2) return; const star = live[r % live.length];
      const some = g.deal('karaoke', own.filter((v) => !g.room.dud.has(v.id)), 4), menu = [...some, ...g.deal(g.kids ? 'hum-k' : 'hum-s', g.kids ? HUM_KIDS : HUM, 4 - some.length).map((title) => ({ title }))], opts = menu.map((s, i) => ({ id: 'ABCD'[i], mark: i, label: s.title }));
      const got = await g.ask({ ms: 20000, who: [star], tv: { type: 'big', ids: [star.id], title: star.name, sub: 'Elige qué va a cantar' }, pad: { type: 'choice', title: '¿Qué cantas?', options: opts }, check: (p, v) => opts.some((o) => o.id === v) && { v }, others: { type: 'wait', title: `Canta ${star.name}`, sub: 'Id preparando el mechero' } });
      const s = menu[opts.findIndex((o) => o.id === (got.get(star.id)?.v || 'A'))], v = { type: 'karaoke', star: star.id, id: s.id, at: s.at, title: s.title, claps: 0 }; let t = 0;
      const pad = (p) => (p === star ? { type: 'ready', title: s.title, sub: s.id ? 'Suena en la tele. ¡A por todas!' : 'A pelo y con sentimiento', button: 'Ya está' } : { type: 'tap', label: '¡Bravo!', art: 'hum' });
      g.tv(v, s.id ? 75000 : 35000); g.pads(pad);
      await g.live({ ms: s.id ? 75000 : 35000, hz: 4, presence: () => { if (star.gone) g.cur?.end(); }, tick: (dt) => { t += dt; }, input: (p, x) => { if (p === star) { if (x === 1 && t > 5) g.cur.end(); } else if (x === 'tap') { v.claps++; g.tvRt({ k: 'clap', id: p.id }); } } });
      const jury = g.active.filter((p) => p !== star), marks = MARKS.map((label, i) => ({ id: String(i + 1), mark: i % 4, label }));
      const votes = await g.ask({ ms: 15000, who: jury, tv: { type: 'big', ids: [star.id], title: '¿Qué nota le ponéis?', sub: `${star.name}: ${s.title}` }, pad: { type: 'choice', title: `¿Qué tal ${star.name}?`, options: marks }, check: (p, x) => marks.some((o) => o.id === x) && { v: +x }, others: { type: 'wait', title: 'El jurado delibera', sub: 'Saluda, saluda' } });
      const l = [...votes.values()].map((a) => a.v), avg = l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0, pts = Math.round(avg * 20) * 10; g.award(star, pts); for (const id of votes.keys()) g.award(by(g, id), 50);
      await g.show({ type: 'big', ids: [star.id], title: l.length ? `${avg.toFixed(1).replace('.', ',')} de 5` : 'Sin jurado', sub: l.length ? `${MARKS[Math.round(avg) - 1]}. ${v.claps} aplausos` : 'Nadie ha votado' }, 4500, (p) => (p === star ? { type: 'wait', title: `+${pts}`, sub: l.length ? MARKS[Math.round(avg) - 1] : '', ok: avg >= 3 } : { type: 'wait', title: 'Voto contado', sub: '+50' }));
      g.gains.clear(); if (r % 3 === 2 && r < n - 1) await g.board();
    }
  },
};

/** Cuánto se desvía del pulso. Vale llevarlo a la mitad o al doble: eso también es seguir el ritmo. */
export function pulseOf(taps, beat) {
  const gaps = taps.slice(1).map((t, i) => t - taps[i]).filter((x) => x > 60); if (gaps.length < 4) return null;
  const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length, base = [beat / 2, beat, beat * 2].sort((a, b) => Math.abs(Math.log(mean / a)) - Math.abs(Math.log(mean / b)))[0];
  const drift = (mean - base) / base, wobble = gaps.reduce((a, x) => a + Math.abs(x - mean), 0) / gaps.length / base; return { drift, err: Math.round((Math.abs(drift) * 100 + wobble * 30) * 10) / 10 };
}
export const pulse = {
  id: 'pulse', name: 'Metrónomo humano', min: 1, tag: 'Música', kids: true,
  pitch: 'La música se calla. Tú sigues el ritmo sin perderlo.',
  how: ['Suena un ritmo: síguelo tocando el móvil.', 'De golpe se hace el silencio. No pares.', 'Gana quien mantenga el pulso más parecido al original.'],
  async run(g) {
    await hear(g); const n = g.len(2, 4, 6), tempos = shuffle([76, 88, 96, 108, 120, 132, 144]);
    for (let r = 0; r < n; r++) {
      g.round = [r + 1, n]; const bpm = tempos[r], beat = 60000 / bpm, taps = new Map(); let open = false;
      const input = (p, v) => { if (!open || !Number.isFinite(v)) return; const l = taps.get(p.id) || []; if (l.length < 80 && (!l.length || v > l.at(-1))) { l.push(v); taps.set(p.id, l); g.tvRt({ k: 'tap', id: p.id }); } };
      g.pads({ type: 'beat', label: 'Sigue el ritmo' }); g.tv({ type: 'pulse', bpm, state: 'play' }); await g.live({ ms: 700 + beat * 12, hz: 2, input });
      open = true; for (const p of g.active) g.padRt(p, { k: 'mute' }); g.tvRt({ k: 'mute' }); await g.live({ ms: 9000, hz: 2, input });
      const res = g.active.map((p) => ({ p, s: pulseOf(taps.get(p.id) || [], beat) })).filter((x) => x.s).sort((a, b) => a.s.err - b.s.err);
      for (const x of res) { x.pts = Math.max(50, Math.round((1000 - x.s.err * 35) / 10) * 10); g.award(x.p, x.pts); }
      const say = (s) => (Math.abs(s.drift) < 0.025 ? 'clavado' : s.drift < 0 ? `${Math.round(-s.drift * 100)} % deprisa` : `${Math.round(s.drift * 100)} % lento`);
      await g.show({ type: 'pulse', bpm, state: 'end', res: res.map((x) => ({ id: x.p.id, text: say(x.s), drift: Math.max(-0.3, Math.min(0.3, x.s.drift)), pts: x.pts })) }, 6000, (p) => { const x = res.find((q) => q.p === p); return { type: 'wait', title: x ? say(x.s)[0].toUpperCase() + say(x.s).slice(1) : 'Te has parado', sub: x ? `+${x.pts}` : 'Hay que seguir tocando', ok: x?.s.err < 6, bad: !x }; });
      g.gains.clear(); if (r % 2 && r < n - 1) await g.board();
    }
  },
};
