import { MELODIES, HUM, HUM_KIDS, HITS } from '../content/music.js';
import { RECORDINGS } from '../content/recordings.js';
import { mine, clips, cloudList } from '../songs.js';
import { shuffle, sample, int, down } from '../stage.js';
import { ENOUGH, named, suits } from '../content/themes.js';
import { guessing } from './wordplay.js';

/** ¿Falla este vídeo en esta casa? */
export const broken = (g, s) => !!s.id && (g.room.dud.has(s.id) || down(g.room, s.id));
/** La lista de serie y la vuestra, sin los vídeos que hayan fallado en esta casa. */
const every = (g, ok) => {
  const from = g.room.hub?.settings?.data.source || 'yt', good = (v) => ok(v) && !broken(g, v), yt = (v) => !v.id.startsWith('sc:'); if (from === 'no') return [];
  const l = clips().filter((v) => good(v) && (from !== 'sc' || !yt(v))), sc = () => cloudList().filter(good);
  if (from === 'sc') { const c = [...l, ...sc()]; return c.length >= 8 ? c : clips().filter(good); }
  if (l.some(yt)) { const old = g.room.hub?.settings?.data.refused, k = old ? l.filter((v) => !(Date.now() - old[v.id] < 12096e5)) : l; return k.length >= 40 ? k : l; } // las que YouTube no ha dejado poner estos días
  return [...l, ...sc()]; // sin YouTube, lo mismo pero de SoundCloud
};
/** Lo mismo, solo de lo que se ha elegido en el móvil. `skip` pasa por alto la época, en los juegos que van de años. Si con eso no hay para una partida, se toca de todo. */
export const films = (g, ok, skip) => { const l = every(g, ok), t = g.room.opts.songs; if (!t?.length) return l; const k = l.filter((v) => suits(v, t, skip)); return k.length >= ENOUGH ? k : l; };
/** ¿Se está tocando solo lo elegido? Entonces no se cuela nada de otro sitio. */
export const picky = (g) => !!g.room.opts.songs?.length && loud(g) && films(g, forAll(g)).some((v) => suits(v, g.room.opts.songs, 'era'));
export const loud = (g) => !!(g.room.audible && g.room.opts.sound > 0);
const forAll = (g) => (v) => !g.kids || v.kids !== false;
/**
 * La primera vez, y cada vez que YouTube falla, se prueba con un vídeo a la vista. La tele dice si arranca, pero quien
 * mejor lo sabe es quien la está mirando: si alguien contesta que ya suena, no se le discute.
 */
export async function tune(g, ok = () => true) {
  const room = g.room; room.tuned = null; if (!loud(g) || room.heard || down(room, 'yt')) return; const l = shuffle(films(g, (v) => !v.id.startsWith('sc:') && !v.sing && forAll(g)(v) && ok(v))).slice(0, 10); let slow = 0; if (!l.length) return;
  const pad = { type: 'choice', title: '¿Se ve y se oye el vídeo?', options: [{ id: 'A', mark: 1, label: 'Sí, ya suena' }, { id: 'B', mark: 2, label: 'No, prueba otro' }, { id: 'C', mark: 0, label: 'Seguir sin vídeos' }] };
  for (const s of l) {
    let said = null; room.rolling = null; g.pads(pad); g.tv({ type: 'tuning', hush: true, track: { id: s.id, at: s.at || 40, title: s.title }, title: s.title });
    await g.wait(30000, { hz: 10, input: (p, v) => { if ('ABC'.includes(v)) said = v; }, tick: () => said || room.rolling === s.id || broken(g, s) });
    if (said === 'A') { room.heard = room.trust = true; room.flops = []; room.tuned = s.id; return; } if (room.rolling === s.id) { room.tuned = s.id; return; } if (said === 'C') break;
    if (room.refused === s.id) continue; // ese no se deja, pero YouTube ha contestado: otro
    if (!room.dud.has(s.id)) room.flop(s.id); if (room.mutes || ++slow === 3) break; // no contesta por ninguna puerta: insistir es perder el tiempo
  }
  if (room.heard) return; room.mute(); const sc = films(g, forAll(g)).length >= 8; await g.show({ type: 'big', art: 'song', title: 'YouTube no contesta', sub: sc ? 'Hoy la música viene de SoundCloud' : 'Hoy ponemos la música nosotros' }, 3500, { type: 'wait', title: 'Sin vídeos por ahora', sub: sc ? 'Suena SoundCloud' : 'Suenan nuestras melodías', art: 'song' });
}
/** Con año y que suenen aunque no haya vídeos: piezas de siempre. Solo sin sonido se juega de memoria. */
export const dated = (g) => (loud(g) ? MELODIES.filter((s) => s.year) : HITS);
export const by = (g, id) => g.players.find((p) => p.id === id);
/** La canción con la que se ha probado YouTube ya está sonando: que sea la primera, en vez de cortarla al segundo para poner otra. */
export function lead(g, l, pool = l, at = 0) {
  const id = g.room.tuned, s = id && pool.find((x) => x.id === id); if (!s) return l; g.room.tuned = null; (g.room.discos ||= new Set()).add(s.title);
  const rest = l.filter((x) => x.id !== id && x.title !== s.title); if (rest.length === l.length) rest.pop(); rest.splice(at, 0, l.find((x) => x.id === id) || s); return rest;
}
/** De una baraja, lo que aún no ha sonado hoy; cuando se acaba, vuelta a empezar. */
export function fresh(g, pool, n) {
  const seen = g.room.discos ||= new Set(), names = new Set(), l = shuffle(pool).filter((s) => !names.has(s.title) && names.add(s.title)), out = l.filter((s) => !seen.has(s.title)).slice(0, n);
  if (out.length < n) { for (const s of l) seen.delete(s.title); for (const s of l) if (out.length < n && !out.includes(s)) out.push(s); }
  for (const s of out) seen.add(s.title); return out;
}
/** Sin sonido no hay juego: se avisa y se espera un poco a que lo activen. */
export async function hear(g) {
  const ok = () => g.room.audible && g.room.opts.sound > 0; if (ok()) return;
  const mute = !g.room.opts.sound;
  g.tv({ type: 'big', art: 'song', title: 'Este juego se oye', sub: mute ? 'Activad el sonido en el menú del móvil' : 'Pulsad OK en el mando de la tele para activar el sonido' });
  g.pads({ type: 'wait', title: 'Falta el sonido', sub: mute ? 'Actívalo en el menú de arriba' : 'Pulsad OK en el mando de la tele', art: 'song' });
  await g.live({ ms: 15000, hz: 4, tick: ok });
}
/** Con sonido y, si se puede, con videoclips. */
export const ready = async (g, ok) => { await hear(g); await tune(g, ok); };

const BONUS = [500, 300, 150];
const s0 = (song, steps) => (steps ? 0 : song.at ?? int(12, 45) / 100); // las de serie ya vienen cortadas por lo bueno
/** Con videoclip. El título se ve en el propio reproductor, como pide YouTube: aquí gana quien caza antes la canción entre seis. */
async function watch(g, song, pool, mode, steps) {
  const near = (s) => Math.abs((s.year || 1990) - (song.year || 1990)); // las otras cinco son de su época: si no, se adivina por descarte
  const opts = shuffle([song, ...shuffle(pool.filter((s) => s.title !== song.title)).slice(0, 60).sort((a, b) => near(a) - near(b)).slice(0, 5)]).map((s, i) => ({ id: 'ABCDEF'[i], mark: i % 4, label: s.title })), right = opts.find((o) => o.label === song.title).id;
  const v = { type: 'listen', track: { id: song.id, at: steps ? 0 : song.at || 40, title: song.title, rate: { fast: 1.75, slow: 0.5 }[mode] }, options: opts, mode, steps: steps?.map((x) => x + 2), theme: suits(song, g.room.opts.songs) && named(g.room.opts.songs) || undefined }, got = await g.ask({ ms: 24000, tv: v, pad: { type: 'choice', title: '¿Qué canción es?', options: opts }, check: (p, x) => opts.some((o) => o.id === x) && { v: x } }); if (!got) return false;
  const picks = {}; for (const [id, a] of got) (picks[a.v] ||= []).push(id); const fast = steps ? [...got].filter(([, a]) => a.v === right).sort((a, b) => a[1].t - b[1].t).slice(0, 3).map(([id], i) => ({ id, bonus: BONUS[i] })) : [];
  g.race(got, (id, a) => a.v === right, { plus: (p) => fast.find((f) => f.id === p.id)?.bonus || 0 }); if (fast.length && g.active.length > 1) g.room.host.say('quick', { a: by(g, fast[0].id).name });
  await g.show({ type: 'listen', track: v.track, options: opts, name: song.title, fast, reveal: { correct: [right], picks } }, 7000, (p) => { const a = got.get(p.id), ok = a?.v === right; return { type: 'wait', title: ok ? `+${g.gains.get(p.id) || 0}` : a ? 'No era esa' : 'Sin respuesta', sub: song.title, ok, bad: !ok }; });
  g.gains.clear(); return true;
}
/** Una ronda de «¿qué suena?»: `mode` estropea la canción. */
async function listen(g, song, pool, mode, steps) {
  if (song.id) return watch(g, song, pool, mode, steps);
  const label = (s) => s.title, opts = shuffle([song, ...shuffle(pool.filter((s) => s !== song && s.title !== song.title)).slice(0, 3)]).map((s, i) => ({ id: 'ABCD'[i], mark: i, label: label(s) })), right = opts.find((o) => o.label === song.title).id;
  const src = song.file ? { file: song.file, at: s0(song, steps) } : { bpm: song.bpm, notes: song.notes, lead: sample(['marimba', 'pluck', 'brass', 'chip']) }, v = { type: 'listen', song: src, options: opts, mode, steps };
  const got = await g.ask({ ms: g.kids ? 30000 : 22000, tv: v, pad: { type: 'choice', title: '¿Qué canción es?', options: opts }, check: (p, x) => opts.some((o) => o.id === x) && { v: x } });
  const picks = {}; for (const [id, a] of got) { (picks[a.v] ||= []).push(id); }
  // En «La intro» correr tiene premio aparte: los tres primeros en acertar.
  const fast = steps ? [...got].filter(([, a]) => a.v === right).sort((a, b) => a[1].t - b[1].t).slice(0, 3).map(([id], i) => ({ id, bonus: BONUS[i] })) : [];
  g.race(got, (id, a) => a.v === right, { plus: (p) => fast.find((f) => f.id === p.id)?.bonus || 0 });
  if (fast.length && g.active.length > 1) g.room.host.say('quick', { a: by(g, fast[0].id).name });
  await g.show({ type: 'listen', song: src, options: opts, name: song.title, fast, reveal: { correct: [right], picks } }, 6000, (p) => { const a = got.get(p.id), ok = a?.v === right; return { type: 'wait', title: ok ? `+${g.gains.get(p.id) || 0}` : a ? 'No era esa' : 'Sin respuesta', sub: song.title, ok, bad: !ok }; });
  g.gains.clear();
}
// Si hay grabación de verdad, sobra la versión tocada con notas; con peques mandan las infantiles.
const real = new Set(RECORDINGS.map((s) => s.title)), BUILTIN = MELODIES.filter((s) => !real.has(s.title)), KNOWN = BUILTIN.filter((s) => !/\(/.test(s.title));
/** Juega `n` rondas con videoclips. Las melodías solo salen si YouTube no va; vuestros archivos, si hay cuatro o más, se cuelan en una de cada tres. */
async function rounds(g, n, play) {
  const reels = loud(g) ? films(g, (v) => !v.sing && forAll(g)(v)) : [], tape = reels.length < 8 ? [] : lead(g, fresh(g, reels, n + 6), reels), notes = tunes(g, n), files = picky(g) ? [] : mine(), extra = tape.length && files.length > 3 ? g.deal('propias', files, Math.floor(n / 3)) : [];
  for (let r = 0; r < n;) {
    while (tape.length && broken(g, tape[0])) tape.shift();
    if (!tape.length && reels.length >= 8) { const more = films(g, (v) => !v.sing && forAll(g)(v)); if (more.length >= 8) tape.push(...fresh(g, more, 6)); } // se han gastado en vídeos que no se dejaban: a por más
    const x = tape.length ? r % 3 === 2 && extra.length ? [extra.pop(), files] : [tape.shift(), reels] : notes.shift(); if (!x) return; g.round = [r + 1, n];
    if ((await play(...x)) === false) continue; if (++r % 3 === 0 && r < n) await g.board();
  }
}
const tunes = (g, n) => {
  // Con cuatro archivos propios ya hay de qué dudar: mandan ellos, y las de serie ponen el resto.
  const own = mine(), k = own.length < 4 ? 0 : Math.min(own.length, Math.ceil(n * 0.75)), base = g.kids ? KNOWN : BUILTIN, some = RECORDINGS.length < 8 ? 0 : Math.round((n - k) * (g.kids ? 0.3 : 0.7));
  return shuffle([...g.deal('propias', own, k).map((s) => [s, own]), ...g.deal('grabadas', RECORDINGS, some).map((s) => [s, RECORDINGS]), ...g.deal(g.kids ? 'melodias-k' : 'melodias', base, n - k - some).map((s) => [s, base])]);
};

export const song = {
  id: 'song', name: '¿Qué canción es?', min: 1, tag: 'Música', kids: true,
  pitch: 'Suena una canción. Reconócela antes que nadie.',
  how: ['La tele pone una canción conocida, con su videoclip.', 'Elige el título en el móvil: cuanto antes, más puntos.', 'Hay más de mil canciones, de los sesenta a hoy. En Ajustes podéis añadir las vuestras.'],
  async run(g) {
    await ready(g); await rounds(g, g.len(4, 7, 11), (s, pool) => listen(g, s, pool));
  },
};

export const opening = {
  id: 'opening', name: 'La intro', min: 1, tag: 'Música', kids: true,
  pitch: 'Dos segundos del principio. ¿Ya sabes cuál es?',
  how: ['Suena solo el arranque de una canción.', 'Si nadie cae, se repite un poco más largo: dos, cuatro y ocho segundos.', 'Elige en el móvil. Los tres primeros en acertar se llevan premio.'],
  async run(g) {
    await ready(g); await rounds(g, g.len(5, 8, 12), (s, pool) => listen(g, s, pool, null, g.kids ? [4, 7, 10] : [2, 4, 8]));
  },
};

export const remix = {
  id: 'remix', name: 'Canción estropeada', min: 1, tag: 'Música',
  pitch: 'Al revés, a cámara lenta, solo con palmas… ¿Aún la reconoces?',
  how: ['Suena una canción, pero algo le ha pasado.', 'Averigua cuál es y elige el título en el móvil.', 'Al final de cada ronda se oye como tiene que ser.'],
  async run(g) {
    await ready(g); let bag = [], tape = [];
    await rounds(g, g.len(4, 7, 11), (s, pool) => {
      let mode; if (s.file || s.id) { if (!tape.length) tape = shuffle(['fast', 'slow']); mode = tape.pop(); } else { if (!bag.length) bag = shuffle(['rev', 'fast', 'slow', 'beat', 'deep']); mode = bag.pop(); }
      return listen(g, s, pool, mode);
    });
  },
};

export const hum = guessing({
  id: 'hum', name: 'Tararea', tag: 'Música', kids: true, pitch: 'Tararea, silba o haz la trompeta. La letra está prohibida.',
  how: ['Dos equipos. Quien canta ve el título en su móvil.', 'Solo vale tararear o silbar: ni una palabra. Tu equipo dice el título.', 'El otro equipo vigila: si se escapa la letra, pulsa el botón.'],
  brief: 'Tararea o silba la canción, sin decir la letra.', ready: 'Va a tararear. Silencio en la sala.', shout: 'tararea, su equipo adivina', foul: '¡Ha dicho letra!', cards: (g) => { const base = g.kids ? HUM_KIDS : HUM, own = clips().filter(forAll(g)).map((v) => v.title); return [...new Set([...base, ...shuffle(own).slice(0, base.length)])].map((w) => [w]); },
  start: tune,
  /** Al acabar el turno se oye cómo era de verdad la última que tenga vídeo. */
  async after(g, log) {
    if (!loud(g)) return; const l = films(g, forAll(g)), s = [...log].reverse().sort((a, b) => (b.kind === 'ok') - (a.kind === 'ok')).map((e) => l.find((v) => v.title === e.w)).find(Boolean); if (!s) return;
    g.pads({ type: 'wait', title: 'Así era de verdad', sub: s.title, art: 'hum' }); if (await g.cue({ type: 'clip', id: s.id, at: s.at || 40, title: s.title, kicker: 'Así era de verdad', hush: true })) await g.wait(12000);
  },
});

export const hits = {
  id: 'hits', name: '¿De qué año es?', min: 1, tag: 'Música',
  pitch: 'Un éxito, un año. Gana quien más se acerque.',
  how: ['La tele pone una canción con su videoclip.', 'Escúchala bien: la época se nota.', 'Escribe en el móvil de qué año crees que es.'],
  async run(g) {
    await ready(g, (v) => v.year); const n = g.len(4, 7, 10), reels = () => (loud(g) ? films(g, (v) => v.year && !v.sing, 'era').map((c) => ({ ...c, at: c.at || 40 })) : []), old = dated(g), spare = shuffle(old), seen = g.room.years ||= new Set(), bag = []; let r = 0;
    const next = () => {
      const l = reels(); while (bag.length && broken(g, bag[0])) bag.shift(); if (l.length < n) return spare.find((c) => !seen.has(c.title)) || spare[r % spare.length];
      if (!bag.length) { let left = l.filter((c) => !seen.has(c.title)); if (left.length < n) { seen.clear(); left = l; } bag.push(...lead(g, shuffle(left).slice(0, n), l)); } return bag.shift();
    };
    for (let tries = 0; r < n && tries < n + 40; tries++) {
      const q = next(), far = q.year < 1930 ? 9 : 70; g.round = [r + 1, n]; // con una de hace dos siglos, fallar por diez años es bordarlo
      const got = await g.ask({ ms: q.id ? 32000 : 24000, tv: { type: 'clip', id: q.id, at: q.at, title: q.title, artist: q.artist, song: q.notes && { bpm: q.bpm, notes: q.notes, lead: sample(['marimba', 'pluck', 'brass']) } }, pad: { type: 'number', title: `¿De qué año es «${q.title}»?` }, check: (p, v) => { const y = parseInt(v, 10); return y >= 1000 && y <= 2100 ? { v: y } : { error: 'Escribe un año con cuatro cifras' }; } }); if (!got) continue; seen.add(q.title);
      const l = [...got].map(([id, a]) => { const d = Math.abs(a.v - q.year), gain = Math.round(((d === 0 ? 1000 : Math.max(0, 1000 - d * far)) + (d < 4 ? 200 * a.left : 0)) / 10) * 10; g.award(by(g, id), gain); return { id, d, text: String(a.v), gain, good: d === 0 }; }).sort((a, b) => a.d - b.d);
      await g.show({ type: 'numbers', text: q.artist ? `${q.title}, de ${q.artist}` : q.title, value: String(q.year), answers: l }, 5500, (p) => { const a = l.find((x) => x.id === p.id); return { type: 'wait', title: !a ? 'Sin respuesta' : a.d ? `Por ${a.d} ${a.d === 1 ? 'año' : 'años'}` : '¡Clavado!', sub: `Es de ${q.year}`, ok: !!a && a.d < 3, bad: !a || a.d > 9 }; });
      g.gains.clear(); if (++r % 3 === 0 && r < n) await g.board();
    }
  },
};

const MARKS = ['Inolvidable, por desgracia', 'Con muchas ganas', 'Muy digno', 'De gira ya', 'Estrella mundial'];
export const karaoke = {
  id: 'karaoke', name: 'Karaoke', min: 2, tag: 'Música', kids: true,
  pitch: 'Uno canta, los demás aplauden y luego ponen nota sin piedad.',
  how: ['Quien canta elige canción en su móvil.', 'Suena en la tele: cántala por encima, con ganas.', 'Los demás aplauden con el móvil y al final puntúan.'],
  async run(g) {
    await ready(g); const own = loud(g) ? films(g, forAll(g)) : [], n = Math.min(Math.max(g.active.length, 2), g.len(3, 6, 10)), order = shuffle(g.active);
    for (let r = 0; r < n; r++) {
      g.round = [r + 1, n]; const live = order.filter((p) => p.connected && !p.gone); if (live.length < 2) return; const star = live[r % live.length];
      const some = g.deal('karaoke', own.filter((v) => !broken(g, v)), 4), menu = [...some, ...g.deal(g.kids ? 'hum-k' : 'hum-s', g.kids ? HUM_KIDS : HUM, 4 - some.length).map((title) => ({ title }))], opts = menu.map((s, i) => ({ id: 'ABCD'[i], mark: i, label: s.title }));
      const got = await g.ask({ ms: 20000, who: [star], tv: { type: 'big', ids: [star.id], title: star.name, sub: 'Elige qué va a cantar' }, pad: { type: 'choice', title: '¿Qué cantas?', options: opts }, check: (p, v) => opts.some((o) => o.id === v) && { v }, others: { type: 'wait', title: `Canta ${star.name}`, sub: 'Id preparando el mechero' } });
      let s = menu[opts.findIndex((o) => o.id === (got.get(star.id)?.v || 'A'))]; const v = { type: 'karaoke', star: star.id, id: s.id, at: s.at, title: s.title, claps: 0 }; let t = 0;
      const pad = (p) => (p === star ? { type: 'ready', title: s.title, sub: s.id ? 'Suena en la tele. ¡A por todas!' : 'A pelo y con sentimiento', button: 'Ya está' } : { type: 'tap', label: '¡Bravo!', art: 'hum' });
      g.pads({ type: 'wait', title: 'Atención a la tele', sub: s.title }); if (!(await g.cue(v, s.id ? 75000 : 35000))) { s = { title: s.title }; v.id = undefined; g.tv(v, 35000); } g.pads(pad); // si el vídeo falla, a pelo
      await g.live({ ms: s.id ? 75000 : 35000, hz: 4, presence: () => { if (star.gone) g.cur?.end(); }, tick: (dt) => { t += dt; }, input: (p, x) => { if (p === star) { if (x === 1 && t > 5) g.cur.end(); } else if (x === 'tap') { v.claps++; g.tvRt({ k: 'clap', id: p.id }); } } });
      const jury = g.active.filter((p) => p !== star), marks = MARKS.map((label, i) => ({ id: String(i + 1), mark: i % 4, label }));
      const votes = await g.ask({ ms: 15000, who: jury, tv: { type: 'big', ids: [star.id], title: '¿Qué nota le ponéis?', sub: `${star.name}: ${s.title}` }, pad: { type: 'choice', title: `¿Qué tal ${star.name}?`, options: marks }, check: (p, x) => marks.some((o) => o.id === x) && { v: +x }, others: { type: 'wait', title: 'El jurado delibera', sub: 'Saluda, saluda' } });
      const l = [...votes.values()].map((a) => a.v), avg = l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0, pts = Math.round(avg * 20) * 10; g.award(star, pts); for (const id of votes.keys()) g.award(by(g, id), 50);
      await g.show({ type: 'big', ids: [star.id], title: l.length ? `${avg.toFixed(1).replace('.', ',')} de 5` : 'Sin jurado', sub: l.length ? `${MARKS[Math.round(avg) - 1]}. ${v.claps} aplausos` : 'Nadie ha votado' }, 4500, (p) => (p === star ? { type: 'wait', title: `+${pts}`, sub: l.length ? MARKS[Math.round(avg) - 1] : '', ok: avg >= 3 } : { type: 'wait', title: votes.has(p.id) ? 'Voto contado' : 'Te has dormido', sub: votes.has(p.id) ? '+50' : 'Sin voto no hay propina' }));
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
