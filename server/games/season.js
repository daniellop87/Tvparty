// Los juegos de temporada. Se pueden jugar todo el año, pero en su época salen los primeros.
import { GIFTS, DOORS, PIXELS, TOPS } from '../content/season.js';
import { clamp, int, norm, rankBy, rnd, sample, shuffle } from '../stage.js';
import { awardDuo, duosOf, openDuos, rolesOf } from './crew.js';

const wait = (title, sub, x) => ({ type: 'wait', title, sub, ...x }), r1 = (n) => Math.round(n * 10) / 10;
const face = (p) => ({ id: p.id, label: p.name, avatar: p.avatar, wear: p.wear || undefined, skin: p.skin || undefined, color: p.color });
const cast = (g, r) => duosOf(g).map((d) => ({ d, r: rolesOf(d, r) })).filter((x) => x.r).map(({ d, r: [a, b] }) => ({ d, a, b }));

// ---------- Navidad: el amigo invisible ----------
export const santa = {
  id: 'santa', name: 'El amigo invisible', min: 3, tag: 'Adivinar', kids: true, season: ['navidad', 'reyes'],
  pitch: 'Le haces un regalo absurdo a alguien. Que adivine de quién viene.',
  how: ['Te toca una persona en secreto: escríbele un regalo.', 'Se abren uno a uno en la tele, y todo el mundo busca al culpable.', 'Si no te pillan, el premio es tuyo. Disimula.'],
  async run(g) {
    const ring = shuffle(g.active), to = new Map(ring.map((p, i) => [p, ring[(i + 1) % ring.length]])), spare = shuffle(GIFTS);
    const got = await g.ask({ ms: 50000, tv: { type: 'big', art: 'gift', title: 'Preparad el regalo', sub: 'A quién le toca, ni una palabra' }, pad: (p) => ({ type: 'text', art: 'gift', title: `Le regalas algo a ${to.get(p).name}. ¿Qué es?`, sub: 'Cuanto más absurdo, mejor', max: 60 }), sent: 'Envuelto', check: (p, v) => { const s = String(v).replace(/[\p{C}]/gu, '').trim().slice(0, 60); return norm(s) ? { v: s } : { error: 'Escribe un regalo' }; } });
    for (const [i, giver] of shuffle(ring).entries()) {
      const star = to.get(giver); if (giver.gone || star.gone) continue; g.round = [i + 1, ring.length]; const gift = got.get(giver.id)?.v || spare.pop(), suspects = g.active.filter((p) => p !== star);
      await g.show({ type: 'present', to: star.id, gift, shut: true }, 2600, wait(`Regalo para ${star.name}`, 'Se está abriendo…', { art: 'gift' })); if (g.active.length < 3) return;
      const view = { type: 'present', to: star.id, gift, ids: suspects.map((p) => p.id) };
      const said = await g.ask({ ms: 18000, tv: view, who: g.active, sent: 'Anotado', pad: (p) => ({ type: 'choice', cards: suspects.length > 5, title: p === giver ? 'Es tuyo. Señala a alguien y disimula' : `¿Quién le ha regalado esto a ${star.name}?`, options: suspects.filter((q) => q !== p).map(face) }), check: (p, v) => (suspects.some((q) => q.id === v && q !== p) ? { v } : null) });
      const right = g.race(said, (id, a) => id !== giver.id && a.v === giver.id, { base: 300, top: 300, plus: (p) => (p === star ? 200 : 0) }), all = [...said].filter(([id]) => id !== giver.id), fooled = all.filter(([, a]) => a.v !== giver.id).length;
      if (all.length) g.award(giver, 80 * fooled + (right.has(star.id) ? 0 : 300)); const picks = {}; for (const [id, a] of said) if (id !== giver.id) (picks[a.v] ||= []).push(id);
      await g.show({ ...view, timer: undefined, reveal: { correct: [giver.id], picks } }, 5200, (p) => (p === giver ? wait(right.has(star.id) ? 'Te ha pillado' : '¡No te ha pillado!', `Has engañado a ${fooled}`, { ok: !right.has(star.id), bad: right.has(star.id) }) : right.has(p.id) ? wait('¡Lo sabías!', `+${right.get(p.id)}`, { ok: true }) : wait(`Era ${giver.name}`, 'Qué bien disimula', { bad: true })));
      if ((i + 1) % 4 === 0 && i + 1 < ring.length) await g.board(3500);
    }
  },
};

// ---------- Nochevieja: las doce uvas ----------
/** Los toques de una ronda: { t, k }. `cuarto` avisa y no se come; `bell` es campanada. En la tercera, el reloj se vuelve loco. */
export function chimes(r, kids) {
  const l = []; let t = 1.2; if (r > 0) { for (let i = 0; i < 4; i++) { l.push({ t, k: 'cuarto' }); t += 0.95; } t += rnd(0.9, 1.8); }
  const gap = (kids ? 1.9 : 1.6) - r * 0.2; for (let i = 0; i < 12; i++) { if (r > 1 && i > 1 && Math.random() < 0.28) { l.push({ t, k: 'cuarto' }); t += 0.9; } l.push({ t, k: 'bell', n: i }); t += r ? gap * rnd(0.72, 1.3) : gap; }
  return l;
}
export const grapes = {
  id: 'grapes', name: 'Las doce uvas', min: 1, tag: 'Reflejos', kids: true, season: ['nochevieja'],
  pitch: 'Una uva por campanada. Y en los cuartos, quietos.',
  how: ['En cada campanada, atrapa la uva de tu móvil. No se va a estar quieta.', 'Si comes en los cuartos, te atragantas y pierdes puntos.', 'Cada ronda, el reloj se porta peor.'],
  async run(g) {
    const n = g.len(1, 2, 3), from = n === 1 ? 1 : 0;
    for (let r = 0; r < n; r++) {
      g.round = n > 1 ? [r + 1, n] : null; const bells = chimes(r + from, g.kids), ps = g.active, st = new Map(ps.map((p) => [p, { ate: Array(12).fill(0), choke: 0 }])), view = { type: 'grapes', ids: ps.map((p) => p.id), ate: ps.map(() => Array(12).fill(0)), loud: true };
      const pad = { type: 'grape', wild: Math.max(1, r + from + 1) - (g.kids ? 1 : 0) }; await g.countdown(view, { ...pad, wait: true }); g.pads(pad); g.tv(view);
      let time = 0, i = 0; const at = [], end = bells.at(-1).t + 1.6, sp = g.room.speed;
      await g.live({ ms: end * 1000 + 4000, hz: 40, tick: (dt) => { time += dt; while (bells[i] && time >= bells[i].t) { at[i] = performance.now(); g.tvRt({ k: 'dong', c: bells[i].k, n: bells[i].n }); i++; } return time > end; },
        input: (p, v) => {
          const s = st.get(p); if (v !== 'tap' || !s) return; const now = g.when(p); let j = -1; for (let q = 0; q < i; q++) if (now >= at[q] - 120 / sp) j = q; if (j < 0) return; const b = bells[j], late = Math.max(0, now - at[j]) * sp / 1000; if (s.last === j) return; s.last = j;
          if (b.k === 'cuarto') { if (late > 0.8) return; s.choke++; g.award(p, -60); g.padRt(p, { k: 'no' }); return g.tvRt({ k: 'choke', id: p.id }); }
          if (late > 1.1) return; const q = late < 0.32 ? 3 : late < 0.6 ? 2 : 1; s.ate[b.n] = q; view.ate[ps.indexOf(p)] = s.ate; g.award(p, [0, 40, 60, 80][q]); g.padRt(p, { k: 'yum', q, n: b.n }); g.tvRt({ k: 'ate', id: p.id, n: b.n, q });
        } });
      const full = ps.filter((p) => st.get(p).ate.every(Boolean)); for (const p of full) g.award(p, 300);
      await g.show({ ...view, over: true, choke: ps.map((p) => st.get(p).choke), full: full.map((p) => p.id) }, 5200, (p) => { const s = st.get(p), k = s?.ate.filter(Boolean).length || 0; return wait(k === 12 ? '¡Las doce!' : `${k} de 12 uvas`, k === 12 ? 'Año de suerte asegurado' : s?.choke ? 'Alguien ha comido en los cuartos' : 'Las demás, en el carrillo', { art: 'grapes', ok: k > 9, bad: k < 5 }); });
      if (r < n - 1) await g.board(3500);
    }
  },
};

// ---------- Reyes: el roscón ----------
/** Un roscón de `n` trozos: el rey, dos habas y fruta. Los que tienen algo dentro abultan, y otros dos también, para despistar. */
export function bake(n) {
  const l = shuffle(['king', 'bean', 'bean', ...Array.from({ length: n - 3 }, () => sample([100, 100, 150, 150, 200, 250]))]), fruit = shuffle(l.map((_, i) => i).filter((i) => typeof l[i] === 'number')).slice(0, 2);
  return l.map((v, i) => ({ v, lump: typeof v !== 'number' || fruit.includes(i) }));
}
export const roscon = {
  id: 'roscon', name: 'El roscón', min: 1, tag: 'Suerte', kids: true, season: ['reyes'],
  pitch: 'Coge trozos hasta donde te atrevas. Dentro hay un rey y dos habas.',
  how: ['Elige un trozo en tu móvil, o guarda lo que llevas.', 'El rey vale 800. El haba te deja sin lo que llevabas en este roscón.', 'Los trozos con bulto esconden algo. O no.'],
  async run(g) {
    const n = g.len(2, 3, 4);
    for (let r = 0; r < n; r++) {
      g.round = [r + 1, n]; const cake = bake(16), gone = Array(16).fill(null), st = new Map(g.active.map((p) => [p, { sum: 0, state: 'in' }]));
      const view = (x) => ({ type: 'roscon', lumps: cake.map((s) => s.lump), gone: gone.map((l, i) => l && { v: cake[i].v, ids: l }), rows: [...st].map(([p, s]) => ({ id: p.id, ...s })), ...x }), live = () => [...st].filter(([p, s]) => s.state === 'in' && !p.gone).map((e) => e[0]);
      for (let k = 0; k < 6 && live().length && gone.some((x) => !x); k++) {
        const who = live(), free = gone.map((x) => !x), got = await g.ask({ ms: 14000, who, tv: view(), sent: 'A ver qué hay…', others: wait('Mira la tele', 'Que se arriesgue el resto'), pad: (p) => ({ type: 'roscon', free, lumps: cake.map((s) => s.lump), sum: st.get(p).sum, first: !k }), check: (p, v) => (v === 'stay' && k ? { v } : Number.isInteger(v) && free[v] ? { v } : null) });
        const cut = new Map(); for (const p of who) { const v = got.get(p.id)?.v, s = st.get(p); if (Number.isInteger(v)) { if (!cut.has(v)) cut.set(v, []); cut.get(v).push(p); } else { s.state = 'safe'; g.award(p, s.sum); } }
        if (!cut.size) break; const note = new Map();
        for (const [i, ps] of cut) { gone[i] = ps.map((p) => p.id); const v = cake[i].v; for (const p of ps) { const s = st.get(p); if (v === 'bean') { s.state = 'bean'; s.sum = 0; note.set(p, wait('¡El haba!', 'Pagas el roscón y te quedas a cero', { art: 'bean', bad: true, buzz: true })); } else { const x = Math.round((v === 'king' ? 800 : v) / ps.length / 10) * 10; s.sum += x; note.set(p, wait(v === 'king' ? '¡El rey!' : ps.length > 1 ? 'A medias' : '¡Qué rico!', `+${x}. Llevas ${s.sum}`, { art: v === 'king' ? 'crown' : undefined, ok: true })); } } }
        await g.show(view({ cut: [...cut.keys()] }), 3600, (p) => note.get(p) || wait(st.get(p)?.state === 'safe' ? 'A salvo' : 'Mira la tele', st.get(p)?.state === 'safe' ? `${st.get(p).sum} puntos guardados` : 'A ver quién pica'));
      }
      for (const [p, s] of st) if (s.state === 'in') { s.state = 'safe'; g.award(p, s.sum); }
      cake.forEach((s, i) => { gone[i] ||= []; }); await g.show(view({ over: true }), 4600, (p) => wait(st.get(p)?.sum ? `+${st.get(p).sum}` : 'Ni las migas', 'Así era por dentro', { ok: !!st.get(p)?.sum })); if (r < n - 1) await g.board(3500);
    }
  },
};

// ---------- Invierno y verano: la batalla ----------
export const battle = {
  id: 'battle', name: 'A bolazo limpio', min: 2, tag: 'Acción', kids: true, season: ['invierno', 'navidad', 'verano'],
  pitch: 'Carga, lanza o agáchate. Todos a la vez, y sin avisar.',
  how: ['En cada turno eliges en secreto: cargar, lanzar a alguien o agacharte.', 'Tienes tres vidas. Sin munición no se lanza, y no puedes agacharte tres veces seguidas.', 'Si caes, vas al balcón: desde ahí se vacían cubos sobre quien siga en pie.'],
  async run(g) {
    const n = g.len(1, 2, 3), wet = ['verano', 'primavera'].includes(g.room.season);
    for (let r = 0; r < n; r++) {
      if (g.active.length < 2) return; g.round = [r + 1, n]; const st = new Map(g.active.map((p) => [p, { life: 3, ammo: 1, duck: 0 }])), out = [], live = () => [...st].filter(([p, s]) => s.life > 0 && !p.gone).map((e) => e[0]);
      const view = (x) => ({ type: 'battle', wet, rows: [...st].map(([p, s]) => ({ id: p.id, life: s.life, ammo: s.ammo })), ...x });
      for (let turn = 1; turn <= 12 && live().length > 1; turn++) {
        const up = live(), foes = (p) => up.filter((q) => q !== p).map((q) => ({ ...face(q), id: 't' + q.id, sub: `${'Una,Dos,Tres'.split(',')[st.get(q).life - 1]} ${st.get(q).life > 1 ? 'vidas' : 'vida'}` })), opts = (p) => { const s = st.get(p); return s.life <= 0 ? foes(p) : [...(s.ammo < 3 ? [{ id: 'load', label: 'Cargar', sub: `Tienes ${s.ammo} de 3`, art: wet ? 'splash' : 'snowball' }] : []), ...(s.duck < 2 ? [{ id: 'duck', label: 'Agacharte', sub: s.duck ? 'Última seguida' : 'No te dan', art: 'shield' }] : []), ...(s.ammo ? foes(p) : [])]; };
        const got = await g.ask({ ms: turn === 1 ? 14000 : 10000, who: g.active.filter((p) => st.has(p)), tv: view({ turn }), sent: 'Decidido', others: wait('Mira la tele', ''), pad: (p) => ({ type: 'choice', cards: opts(p).length > 5, title: st.get(p).life > 0 ? '¿Qué haces?' : 'Desde el balcón: ¿a quién mojas?', options: opts(p) }), check: (p, v) => (opts(p).some((o) => o.id === v) ? { v } : null) });
        const act = new Map(up.map((p) => [p, got.get(p.id)?.v || (st.get(p).ammo < 3 ? 'load' : 'none')])), shots = [], hits = new Map(), pour = new Map();
        for (const [p, a] of act) { const s = st.get(p); s.duck = a === 'duck' ? s.duck + 1 : 0; if (a === 'load') s.ammo = Math.min(3, s.ammo + 1); if (a[0] === 't') { s.ammo--; const q = up.find((x) => 't' + x.id === a), hit = act.get(q) !== 'duck'; shots.push({ from: p.id, to: q.id, hit }); if (hit) { hits.set(q, (hits.get(q) || 0) + 1); g.award(p, 150); } } }
        for (const [id, a] of got) if (!up.some((p) => p.id === id)) pour.set(a.v, (pour.get(a.v) || 0) + 1); const top = [...pour].sort((a, b) => b[1] - a[1])[0], wetted = top && up.find((p) => 't' + p.id === top[0]); if (wetted) st.get(wetted).ammo = 0;
        const fell = []; for (const [p, k] of hits) { const s = st.get(p); s.life = Math.max(0, s.life - k); if (!s.life) fell.push(p); } if (fell.length) out.unshift(fell);
        const ducks = up.filter((p) => act.get(p) === 'duck'), saved = new Set(shots.filter((s) => !s.hit).map((s) => s.to)); for (const p of ducks) if (saved.has(p.id)) g.award(p, 80);
        await g.show(view({ turn, shots, act: Object.fromEntries([...act].map(([p, a]) => [p.id, a[0] === 't' ? 'throw' : a])), pour: wetted?.id, fell: fell.map((p) => p.id), all: true }), 3600 + Math.min(1500, shots.length * 250), (p) => (fell.includes(p) ? wait('¡Al balcón!', 'Ahora mojas tú desde arriba', { bad: true, buzz: true }) : hits.has(p) ? wait('¡Te han dado!', `Te quedan ${st.get(p).life}`, { bad: true, buzz: true }) : p === wetted ? wait('¡Cubazo!', 'Te quedas sin munición', { bad: true, buzz: true }) : saved.has(p.id) && act.get(p) === 'duck' ? wait('¡Por los pelos!', 'Te has agachado a tiempo. +80', { ok: true }) : wait('Mira la tele', st.get(p)?.life > 0 ? 'Sigues en pie' : 'Desde el balcón se ve todo')));
      }
      const alive = rankBy(live(), (p) => -st.get(p).life); g.awardRank([...alive, ...out]); const win = live(); await g.show(view({ over: true, win: win.length === 1 ? win[0].id : undefined }), 4200, (p) => (win.includes(p) ? wait(win.length === 1 ? '¡La última persona en pie!' : 'Sigues en pie', 'Y casi en seco', { ok: true }) : wait('Fin de la batalla', 'Toca secarse')));
      if (r < n - 1) await g.board(3500);
    }
  },
};

// ---------- Carnaval: baile de máscaras ----------
export const masks = {
  id: 'masks', name: 'Baile de máscaras', min: 1, tag: 'Habilidad', kids: true, season: ['carnaval'],
  pitch: 'Todos se ponen la misma máscara y se mezclan. ¿Quién era quién?',
  how: ['Fíjate en dónde está cada personaje antes de que se tape.', 'Bailan y cambian de sitio. No pierdas de vista a ninguno.', 'La tele pregunta por uno: toca el número donde está, y rápido.'],
  async run(g) {
    const n = g.len(5, 7, 10), extra = Array.from({ length: 6 }, (_, i) => ({ avatar: i * 2 + 1, color: ['#FF5D5D', '#4C9BFF', '#FFC91F', '#2FBF71', '#FF83C0', '#A583FF'][i] }));
    for (let r = 0; r < n; r++) {
      g.round = [r + 1, n]; const size = Math.min(7, 3 + Math.floor(r * (g.kids ? 0.5 : 0.8))), folk = shuffle(g.active).slice(0, size).map((p) => ({ p: p.id, name: p.name })); shuffle(extra).slice(0, size - folk.length).forEach((x, i) => folk.push({ ...x, name: ['Quien va de lunares', 'Quien se coló', 'La visita', 'El vecino', 'La prima', 'El de la barra'][i] }));
      const at = shuffle(folk.map((_, i) => i)), start = [...at], swaps = [], k = Math.min(16, 4 + r * 2), beat = (g.kids ? 900 : 760) - r * (g.kids ? 25 : 42);
      for (let i = 0; i < k; i++) { let a = int(0, size - 1), b; do b = int(0, size - 1); while (b === a); swaps.push([a, b]); [at[a], at[b]] = [at[b], at[a]]; } // `at[sitio]` es quién está ahí
      const view = { type: 'masks', folk, start, swaps, beat, sp: g.room.speed }; await g.show(view, 3600 + k * beat + 700, wait('No los pierdas de vista', 'Mira la tele', { art: 'masks' }));
      const ask = int(0, size - 1), spot = at.indexOf(ask), options = at.map((_, i) => ({ id: i, label: `Sitio ${i + 1}` })), got = await g.ask({ ms: 9000, tv: { ...view, ask, end: at, still: true }, pad: { type: 'choice', cards: size > 5, title: `¿Dónde está ${folk[ask].name}?`, options }, check: (p, v) => (Number.isInteger(v) && v >= 0 && v < size ? { v } : null) });
      const pts = g.race(got, (id, a) => a.v === spot), picks = {}; for (const [id, a] of got) (picks[a.v] ||= []).push(id);
      await g.show({ ...view, ask, end: at, still: true, reveal: { correct: [spot], picks } }, 4200, (p) => (pts.has(p.id) ? wait('¡Ahí estaba!', `+${pts.get(p.id)}`, { ok: true }) : wait('Pues no', `Estaba en el ${spot + 1}`, { bad: true }))); if (r === Math.ceil(n / 2) - 1) await g.board(3500);
    }
  },
};

// ---------- Pascua: a la caza del huevo ----------
export const eggs = {
  id: 'eggs', name: 'A la caza del huevo', min: 1, tag: 'Adivinar', kids: true, season: ['pascua', 'primavera'],
  pitch: 'Escondes tus huevos en el jardín y buscas los del resto.',
  how: ['Esconde tres huevos tocando los arbustos en tu móvil.', 'Luego busca: cada vez puedes mirar en tres sitios.', 'Los números dicen cuántos huevos hay pegados. Ojo, que cada huevo solo lo cobra quien llega antes.'],
  async run(g) {
    const W = 7, H = 5, n = g.len(1, 2, 2), turns = g.len(3, 4, 5), near = (c) => { const x = c % W, y = Math.floor(c / W), l = []; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if ((a || b) && x + a >= 0 && x + a < W && y + b >= 0 && y + b < H) l.push(c + a + b * W); return l; };
    const three = (v, ok) => Array.isArray(v) && v.length === 3 && new Set(v).size === 3 && v.every((c) => Number.isInteger(c) && c >= 0 && c < W * H && ok(c));
    for (let r = 0; r < n; r++) {
      g.round = n > 1 ? [r + 1, n] : null; const mine = new Map(), nest = new Map(), dug = {}, base = { type: 'garden', W, H, dug };
      const hid = await g.ask({ ms: 25000, tv: { ...base, title: 'Escondiendo huevos', sub: 'No miréis el móvil de al lado' }, sent: 'Escondidos', pad: { type: 'garden', W, H, n: 3, dug: {}, title: 'Esconde tus tres huevos', button: 'Esconderlos' }, check: (p, v) => (three(v, () => true) ? { v } : { error: 'Elige tres arbustos' }) });
      const put = (c, id) => { if (!nest.has(c)) nest.set(c, []); nest.get(c).push(id); }; for (const p of g.active) { const v = hid.get(p.id)?.v || shuffle([...Array(W * H).keys()]).slice(0, 3); mine.set(p.id, new Set(v)); v.forEach((c) => put(c, p.id)); }
      if (g.active.length < 4) shuffle([...Array(W * H).keys()].filter((c) => !nest.has(c))).slice(0, 8 - g.active.length).forEach((c) => put(c, 'tele'));
      const hint = (c) => near(c).filter((q) => nest.has(q) && !dug[q]).length;
      for (let t = 1; t <= turns; t++) {
        const free = Array.from({ length: W * H }, (_, c) => c).filter((c) => !dug[c]); if (free.length < 6) break;
        const got = await g.ask({ ms: 20000, tv: { ...base, title: `Búsqueda ${t} de ${turns}`, sub: 'Los números cuentan los huevos de alrededor' }, sent: 'A cavar', pad: (p) => ({ type: 'garden', W, H, n: 3, dug, mine: [...mine.get(p.id) || []], title: '¿Dónde buscas?', button: 'Buscar aquí' }), check: (p, v) => (three(v, (c) => !dug[c] && !mine.get(p.id)?.has(c)) ? { v } : { error: 'Elige tres arbustos sin mirar' }) });
        const order = [...got].sort((a, b) => a[1].t - b[1].t), found = [], by = new Map(), fresh = new Set();
        for (const [id, a] of order) for (const c of a.v) { fresh.add(c); const l = nest.get(c); if (!l || by.has(c)) continue; by.set(c, id); const own = l.filter((x) => x !== id).length, p = g.players.find((q) => q.id === id); g.award(p, 200 * own); found.push({ c, id, n: l.length }); }
        for (const c of fresh) dug[c] = by.has(c) ? { egg: nest.get(c).length, by: by.get(c) } : { n: 0 }; for (const c of Object.keys(dug)) if (!dug[c].egg) dug[c].n = hint(+c);
        await g.show({ ...base, title: found.length ? (found.length === 1 ? '¡Un huevo!' : `¡${found.length} huevos!`) : 'Ni uno', sub: found.length ? 'Y quedan más' : 'Cada vez más cerca', fresh: [...fresh], all: true }, 4600, (p) => { const k = found.filter((f) => f.id === p.id).length; return k ? wait(k === 1 ? '¡Un huevo!' : `¡${k} huevos!`, `+${k * 200} como poco`, { art: 'eggs', ok: true }) : wait('Nada por ahí', 'Mira los números de la tele', { art: 'shovel' }); });
      }
      const safe = new Map(g.active.map((p) => [p, [...mine.get(p.id) || []].filter((c) => !dug[c]).length])); for (const [p, k] of safe) g.award(p, k * 150);
      const left = {}; for (const [c, l] of nest) if (!dug[c]) left[c] = l.filter((x) => x !== 'tele'); await g.show({ ...base, title: 'Los que nadie ha visto', sub: 'Cada uno vale 150 para quien lo escondió', left, over: true }, 5200, (p) => wait(safe.get(p) ? `${safe.get(p)} sin encontrar` : 'Te los han visto todos', safe.get(p) ? `+${safe.get(p) * 150}` : 'La próxima, más al fondo', { ok: !!safe.get(p), art: 'eggs' })); if (r < n - 1) await g.board(3500);
    }
  },
};

// ---------- Vuelta al cole: la chuleta ----------
export const cheat = {
  id: 'cheat', name: 'La chuleta', min: 1, tag: 'Reflejos', kids: true, season: ['cole'],
  pitch: 'Copia mientras el profe escribe. Y si alguien copia más, chívate.',
  how: ['Mantén pulsado para copiar. Suelta antes de que el profe se gire.', 'Si te pilla, te tacha un trozo del examen.', 'Tienes un «¡Profe!» por examen: se gira al momento y caza a quien esté copiando.'],
  async run(g) {
    const n = g.len(2, 3, 4), GOAL = 100;
    for (let r = 0; r < n; r++) {
      g.round = [r + 1, n]; const ps = g.active, st = new Map(ps.map((p) => [p, { x: 0, on: false, tell: ps.length > 1 ? 1 : 0, stun: 0 }])), view = { type: 'cheat', ids: ps.map((p) => p.id), x: ps.map(() => 0), s: 'write', loud: true }, pad = (p) => ({ type: 'copy', tell: st.get(p)?.tell || 0, x: st.get(p)?.x || 0, wait: false });
      await g.countdown(view, (p) => ({ ...pad(p), wait: true })); g.pads(pad); g.tv(view, 60000); const done = []; let time = 0, s = 'write', till = rnd(2.2, 4.2), next, tally = 0;
      const turn = (to, sec, by) => { s = to; till = time + sec; view.s = s; g.tvRt({ k: 'turn', s, by }); for (const p of ps) g.padRt(p, { k: 'turn', s }); };
      const catchOne = (p, x) => { x.on = false; x.stun = time + 1.4; x.x = Math.max(0, x.x - 18); g.award(p, -40); g.padRt(p, { k: 'caught', x: Math.round(x.x) }); return p.id; };
      await g.live({ ms: 60000, hz: 20,
        input: (p, v) => {
          const x = st.get(p); if (!x || x.done) return; if (v === 1 || v === 0) { x.on = v === 1 && time >= x.stun; return; }
          if (v === 'tell' && x.tell && s !== 'look') { x.tell = 0; x.on = false; const got = ps.filter((q) => q !== p && st.get(q).on && !st.get(q).done); g.award(p, got.length * 120); turn('look', 1.7, p.id); const ids = got.map((q) => catchOne(q, st.get(q))); if (ids.length) g.tvRt({ k: 'caught', ids, by: p.id }); else g.padRt(p, { k: 'nobody' }); }
        },
        tick: (dt) => {
          time += dt; if (time >= till) { if (s === 'write') { if (Math.random() < 0.3 && !next) { next = true; turn('fake', 0.55); } else { next = false; turn('warn', Math.max(0.42, 0.85 - r * 0.1 - time * 0.005)); } } else if (s === 'fake') turn('write', rnd(0.8, 2)); else if (s === 'warn') turn('look', rnd(1.1, 2.1)); else turn('write', rnd(1.6, 4.2)); }
          const ids = []; for (const [p, x] of st) { if (!p.connected) x.on = false; if (!x.on || x.done) continue; if (s === 'look') { ids.push(catchOne(p, x)); continue; } x.x = Math.min(GOAL, x.x + dt * 7.2); if (x.x >= GOAL) { x.done = true; x.on = false; done.push([p]); g.pad(p, wait('¡Entregado!', 'Y con buena letra', { ok: true })); g.tvRt({ k: 'end', id: p.id }); } }
          if (ids.length) g.tvRt({ k: 'caught', ids }); if (++tally % 3 === 0) { view.x = ps.map((p) => Math.round(st.get(p).x)); g.tvRt({ k: 'x', x: view.x, on: ps.map((p) => (st.get(p).on ? 1 : 0)) }); } return ps.every((p) => st.get(p).done || p.gone);
        } });
      view.x = ps.map((p) => Math.round(st.get(p).x)); g.awardRank([...done, ...rankBy(ps.filter((p) => !st.get(p).done), (p) => -Math.round(st.get(p).x)).filter((gr) => st.get(gr[0]).x > 0)]);
      await g.show({ ...view, timer: undefined, s: 'write', over: true, first: done[0]?.[0].id }, 4400, (p) => { const x = st.get(p); return wait(x?.done ? '¡Sobresaliente!' : `Un ${r1((x?.x || 0) / 10).toString().replace('.', ',')}`, x?.done ? 'Nadie se lo explica' : 'Para septiembre', { ok: !!x?.done, bad: (x?.x || 0) < 50 }); }); if (r < n - 1) await g.board(3500);
    }
  },
};

// ---------- Halloween: truco o trato ----------
export const doors = {
  id: 'doors', name: 'Truco o trato', min: 1, tag: 'Suerte', kids: true, season: ['halloween'],
  pitch: 'Llama a una puerta: caramelos o susto. Y vuelve a casa a tiempo.',
  how: ['Lee las pistas de las cuatro casas y llama a una.', 'Si hay caramelos, os los repartís los que llaméis. Si hay susto, sueltas la mitad.', 'Lo que llevas en la bolsa no cuenta hasta que vuelves a casa a guardarlo.'],
  async run(g) {
    const n = g.len(6, 9, 12), st = new Map(g.active.map((p) => [p, { bag: 0, safe: 0 }])); let calm = 0;
    for (let r = 0; r < n; r++) {
      g.round = [r + 1, n]; const last = r === n - 1, kinds = shuffle([DOORS[0], DOORS[1], DOORS[2], sample(DOORS)]), houses = kinds.map((d) => { const good = Math.random() < d.good; return { clue: sample(d.clue), k: d.k, good, candy: { sweet: 200, mid: 400, dark: 900 }[d.k] * (last ? 2 : 1) }; }); for (const [i, h] of houses.entries()) while (houses.findIndex((x) => x.clue === h.clue) < i) h.clue = sample(kinds[i].clue);
      const rows = () => [...st].map(([p, s]) => ({ id: p.id, ...s })), view = { type: 'street', title: last ? 'Última calle: vale doble' : 'Elegid puerta', houses: houses.map((h) => ({ clue: h.clue, k: h.k, candy: h.candy })), rows: rows() };
      const got = await g.ask({ ms: 16000, tv: view, sent: '¡Toc, toc!', pad: (p) => ({ type: 'choice', title: `Llevas ${st.get(p)?.bag || 0} en la bolsa`, options: [...houses.map((h, i) => ({ id: i, label: h.clue, sub: `Hasta ${h.candy} caramelos`, art: 'doors', tint: ['#FF7A2E', '#8FD14F', '#4C9BFF', '#FF83C0'][i] })), ...(st.get(p)?.bag ? [{ id: 'home', label: 'Volver a casa', sub: `Guardas ${st.get(p).bag}`, art: 'shield' }] : [])] }), check: (p, v) => ((v === 'home' && st.get(p)?.bag) || (Number.isInteger(v) && houses[v]) ? { v } : null) });
      const at = houses.map(() => []), home = [], note = new Map(); for (const p of g.active) { const v = got.get(p.id)?.v, s = st.get(p); if (!s) continue; if (v === 'home') { home.push(p.id); s.safe += s.bag; g.award(p, s.bag); note.set(p, wait('En casa', `${s.bag} a salvo`, { ok: true, art: 'shield' })); s.bag = 0; } else if (v != null) at[v].push(p); }
      houses.forEach((h, i) => { for (const p of at[i]) { const s = st.get(p); if (h.good) { const x = Math.round(h.candy / at[i].length / 10) * 10; s.bag += x; note.set(p, wait('¡Trato!', `+${x} a la bolsa`, { ok: true, art: 'candy' })); } else { const lost = Math.ceil(s.bag / 20) * 10; s.bag -= lost; note.set(p, wait('¡Susto!', lost ? `Sueltas ${lost} caramelos` : 'Menos mal que ibas de vacío', { bad: true, buzz: true, art: 'ghost' })); } } });
      calm = houses.some((h, i) => !h.good && at[i].length) ? 0 : calm + 1; await g.show({ ...view, timer: undefined, rows: rows(), open: houses.map((h, i) => ({ good: h.good, ids: at[i].map((p) => p.id) })), home, all: true }, 5200, (p) => note.get(p) || wait('Te has quedado en la acera', 'Hay que llamar a alguna puerta'));
      if (!last && (r + 1) % 4 === 0) await g.board(3000);
    }
    for (const [p, s] of st) { g.award(p, Math.round(s.bag / 2)); s.safe += Math.round(s.bag / 2); s.bag = 0; } g.round = null; await g.show({ type: 'big', art: 'candy', title: 'Se acabó la noche', sub: 'Lo que quedaba en las bolsas cuenta la mitad' }, 3600, wait('A contar caramelos', 'La bolsa sin guardar vale la mitad', { art: 'candy' })); await g.board();
  },
};

// ---------- Otoño: castañada ----------
const FALL = { nut: [60, 3], gold: [250, 3], burr: [-60, 3.6] };
export const chestnut = {
  id: 'chestnut', name: 'Castañada', min: 1, tag: 'Acción', kids: true, season: ['otono'],
  pitch: 'Llueven castañas. Corre a por ellas y cuidado con los erizos.',
  how: ['Arrastra el dedo para correr de lado a lado.', 'Coge castañas. Si llegáis varios a la misma, la gana quien esté más cerca.', 'Los erizos pinchan: pierdes puntos y te quedas un momento sin moverte.'],
  async run(g) {
    const n = g.len(1, 2, 3), W = 160, Y = 70;
    for (let r = 0; r < n; r++) {
      g.round = n > 1 ? [r + 1, n] : null; const ps = g.active, bs = ps.map((p, i) => ({ p, x: W * (i + 0.5) / ps.length, vx: 0, ix: 0, stun: 0, pts: 0 })), of = new Map(bs.map((b) => [b.p, b])), view = { type: 'chestnut', ids: ps.map((p) => p.id), x: bs.map((b) => b.x), pts: ps.map(() => 0), loud: true }, ms = 45000, pad = { type: 'stick', flat: true, hint: 'De lado a lado' };
      await g.countdown(view, { ...pad, hint: 'Prepárate…' }); g.pads(pad); g.tv(view, ms); let time = 0, next = 0.4, id = 0, drops = [];
      await g.live({ ms, hz: 30, input: (p, v) => { const b = of.get(p); if (b && Number.isFinite(v?.x)) b.ix = clamp(v.x, -1, 1); },
        tick: (dt) => {
          time += dt; const got = [], end = time > 38;
          if (time > next) { next = time + rnd(0.5, 1.1) / (1 + ps.length * 0.22 + time * 0.02) * (end ? 0.5 : 1); const q = Math.random(), k = q < 0.09 ? 'gold' : q < (g.kids ? 0.22 : 0.32) ? 'burr' : 'nut', d = { id: ++id, k, x: rnd(8, W - 8), y: -5, v: rnd(26, 36) + time * 0.35 + (k === 'gold' ? 10 : 0) }; drops.push(d); got.push(['new', d.id, k, r1(d.x), r1(d.v)]); }
          for (const b of bs) { if (!b.p.connected) b.ix = 0; b.vx += ((time < b.stun ? 0 : b.ix) * 520 - b.vx * 8) * dt; b.x = clamp(b.x + b.vx * dt, 5, W - 5); }
          for (const d of drops) { d.y += d.v * dt; if (d.y < Y - 5) continue; const near = bs.filter((b) => !b.p.gone && time >= b.stun && Math.abs(b.x - d.x) < FALL[d.k][1] + 4.2).sort((a, b) => Math.abs(a.x - d.x) - Math.abs(b.x - d.x))[0]; if (near) { d.hit = true; near.pts += FALL[d.k][0]; g.award(near.p, FALL[d.k][0]); if (d.k === 'burr') { near.stun = time + 1.1; g.padRt(near.p, { k: 'no' }); } got.push(['hit', d.id, near.p.id]); } else if (d.y > Y + 3) { d.hit = true; got.push(['miss', d.id]); } }
          drops = drops.filter((d) => !d.hit); view.x = bs.map((b) => b.x); view.pts = bs.map((b) => b.pts); g.tvRt({ k: 'f', x: bs.map((b) => r1(b.x)), s: bs.map((b) => (time < b.stun ? 1 : 0)), e: got.length ? got : undefined });
        } });
      const best = Math.max(...bs.map((b) => b.pts)); await g.show({ ...view, timer: undefined, over: true, x: bs.map((b) => b.x), pts: bs.map((b) => b.pts) }, 4200, (p) => { const b = of.get(p); return wait(`${b?.pts || 0} puntos`, b && b.pts === best && best > 0 ? 'La cesta más llena' : 'A la próxima, más piernas', { ok: b?.pts === best && best > 0, art: 'chestnut' }); }); if (r < n - 1) await g.board(3500);
    }
  },
};

// ---------- San Valentín: flechazo ----------
export const cupid = {
  id: 'cupid', name: 'Flechazo', min: 2, pair: true, tag: 'Parejas', kids: true, season: ['amor'],
  pitch: 'Una persona apunta y la otra dispara. Hablad, o no hay amor posible.',
  how: ['Una persona apunta: arrastra el dedo arriba y abajo.', 'La otra mantiene pulsado para tensar el arco y suelta para disparar.', 'Dad a los corazones. El dorado vale por tres, y el roto resta. A mitad cambiáis los papeles.'],
  async run(g) {
    await openDuos(g, 'Uno apunta y otro dispara'); const n = g.len(2, 2, 4), W = 160, H = 80, HEART = { heart: 100, gold: 300, broken: -80 };
    for (let r = 0; r < n; r++) {
      g.round = [r + 1, n]; const l = cast(g, r).map((x, i, all) => ({ ...x, y: H * (i + 0.7) / (all.length + 0.4), ang: 0, ia: 0, pull: 0, on: false, pts: 0, cool: 0 })), aim = new Map(l.map((x) => [x.a, x])), shoot = new Map(l.map((x) => [x.b, x])); if (!l.length) return;
      const view = { type: 'cupid', rows: l.map((x) => ({ ids: [x.a.id, x.b.id], y: r1(x.y), pts: 0 })), loud: true }, pad = (p, off) => (aim.has(p) ? { type: 'stick', hint: off ? 'Tú apuntas' : `Apunta para ${aim.get(p).b.name}` } : shoot.has(p) ? { type: 'hold', plain: true, art: 'cupid', wait: off, hint: off ? 'Tú disparas' : 'Mantén para tensar y suelta' } : wait('Esta la miras', 'Vuelves en la siguiente')), ms = 40000;
      await g.countdown(view, (p) => pad(p, true)); g.pads((p) => pad(p)); g.tv(view, ms); let time = 0, next = 0, id = 0, hearts = [], arrows = [];
      const fire = (x) => { const v = 60 + 95 * x.pull; arrows.push({ id: ++id, x: 14, y: x.y, vx: Math.cos(x.ang) * v, vy: Math.sin(x.ang) * v, of: x }); x.pull = 0; x.cool = time + 0.35; return true; };
      await g.live({ ms, hz: 30,
        input: (p, v) => { const x = aim.get(p), y = shoot.get(p); if (x && Number.isFinite(v?.y)) x.ia = clamp(v.y, -1, 1); else if (y) { if (v === 1 && time >= y.cool) y.on = true; else if (v === 0 && y.on) { y.on = false; if (y.pull > 0.12) fire(y); else y.pull = 0; } } },
        tick: (dt) => {
          time += dt; const e = []; if (time > next) { next = time + rnd(0.45, 1) / (0.7 + l.length * 0.25); const q = Math.random(), k = q < 0.12 ? 'gold' : q < 0.3 ? 'broken' : 'heart'; hearts.push({ id: ++id, k, x: rnd(70, W - 10), y: H + 6, v: rnd(11, 20) * (k === 'gold' ? 1.5 : 1), w: rnd(0, 6), z: k === 'gold' ? 4.4 : 5.4 }); }
          for (const x of l) { x.ang += (x.ia * 1.05 - x.ang) * Math.min(1, dt * 9); if (!x.b.connected) x.on = false; if (x.on) x.pull = Math.min(1, x.pull + dt * 1.15); }
          for (const h of hearts) { h.y -= h.v * dt; h.dx = Math.sin(time * 1.5 + h.w) * 3; }
          for (const a of arrows) { for (let s = 0; s < 3; s++) { a.x += a.vx * dt / 3; a.y += a.vy * dt / 3; a.vy += 32 * dt / 3; const h = hearts.find((q) => !q.hit && Math.hypot(q.x + q.dx - a.x, q.y - a.y) < q.z + 1); if (h) { h.hit = a.hit = true; a.of.pts += HEART[h.k]; awardDuo(g, a.of.d, HEART[h.k]); e.push([r1(h.x + h.dx), r1(h.y), HEART[h.k], l.indexOf(a.of)]); for (const p of [a.of.a, a.of.b]) if (h.k === 'broken') g.padRt(p, { k: 'no' }); break; } } if (a.x > W + 5 || a.y > H + 8 || a.y < -40) a.hit = true; }
          hearts = hearts.filter((h) => !h.hit && h.y > -8); arrows = arrows.filter((a) => !a.hit); view.rows.forEach((v, i) => { v.pts = l[i].pts; });
          g.tvRt({ k: 'f', b: l.map((x) => [Math.round(x.ang * 100) / 100, Math.round(x.pull * 100) / 100, x.pts]), h: hearts.map((h) => [h.id, r1(h.x + h.dx), r1(h.y), { heart: 0, gold: 1, broken: 2 }[h.k]]), a: arrows.map((a) => [a.id, r1(a.x), r1(a.y), Math.round(Math.atan2(a.vy, a.vx) * 100) / 100]), e: e.length ? e : undefined });
        } });
      const best = Math.max(...l.map((x) => x.pts)); await g.show({ ...view, timer: undefined, over: true }, 4600, (p) => { const x = aim.get(p) || shoot.get(p); return x ? wait(`${x.pts} de amor`, x.pts === best && best > 0 ? 'Cupido os contrata' : 'El roce hace el cariño', { ok: x.pts === best && best > 0, art: 'cupid' }) : wait('Ahora os toca', ''); }); await g.board(3500);
    }
  },
};

// ---------- Todo el año, en pareja ----------
export const dictate = {
  id: 'dictate', name: 'Dibujo al dictado', min: 2, pair: true, tag: 'Parejas', kids: true,
  pitch: 'Uno ve el dibujo y lo cuenta. El otro lo pinta sin verlo.',
  how: ['Una persona ve un dibujo de cuadritos en su móvil.', 'La otra lo pinta en el suyo escuchando las instrucciones.', 'Cuando lo tengáis clavado se entrega solo. Cuanto antes, más puntos.'],
  async run(g) {
    await openDuos(g, 'Poneos cerca, que hay que hablar'); const n = g.len(2, 4, 6);
    for (let r = 0; r < n; r++) {
      const [[name, ...art]] = g.deal('pixels', PIXELS, 1), flip = Math.random() < 0.5, goal = art.map((s) => (flip ? [...s].reverse().join('') : s)).join(''), S = 5; g.round = [r + 1, n];
      const l = cast(g, r).map((x) => ({ ...x, now: '.'.repeat(S * S), done: 0 })), eye = new Map(l.map((x) => [x.a, x])), hand = new Map(l.map((x) => [x.b, x])), ok = (x) => [...goal].filter((c, i) => c === x.now[i]).length, base = ok({ now: '.'.repeat(S * S) }), pct = (x) => clamp(Math.round((ok(x) - base) / (S * S - base) * 100), 0, 100), ms = g.kids ? 110000 : 85000;
      const view = { type: 'dictate', S, rows: l.map((x) => ({ ids: [x.a.id, x.b.id], pct: 0 })) }; g.pads((p) => (eye.has(p) ? { type: 'pixels', S, goal, look: true, title: `Cuéntaselo a ${eye.get(p).b.name}` } : hand.has(p) ? { type: 'pixels', S, now: '.'.repeat(S * S), title: `Pinta lo que diga ${hand.get(p).a.name}` } : wait('Esta la miras', 'Vuelves en la siguiente'))); g.tv(view, ms); let time = 0; const out = [];
      await g.live({ ms, hz: 10, tick: (dt) => { time += dt; return l.every((x) => x.done || !x.a.connected || !x.b.connected); }, input: (p, v) => {
        const x = hand.get(p); if (!x || x.done || !Number.isInteger(v?.i) || v.i < 0 || v.i >= S * S || typeof v.c !== 'string' || v.c.length !== 1 || !'.rby'.includes(v.c)) return; x.now = x.now.slice(0, v.i) + v.c + x.now.slice(v.i + 1); p.view.now = x.now; const row = view.rows[l.indexOf(x)]; row.pct = pct(x);
        if (x.now === goal) { x.done = time; out.push(x); row.done = out.length; awardDuo(g, x.d, Math.round((500 + 500 * Math.max(0, 1 - time * 1000 / ms)) / 10) * 10 + (out.length === 1 && l.length > 1 ? 150 : 0)); for (const q of [x.a, x.b]) g.pad(q, wait('¡Clavado!', `Era: ${name.toLowerCase()}`, { ok: true })); } g.tvRt({ k: 'pct', i: l.indexOf(x), n: row.pct, d: row.done });
      } });
      for (const x of l) if (!x.done) awardDuo(g, x.d, pct(x) * 3); const won = new Set(out.flatMap((x) => [x.a.id, x.b.id]));
      await g.show({ ...view, timer: undefined, over: true, name, goal, rows: l.map((x, i) => ({ ...view.rows[i], now: x.now })) }, 5600, (p) => (won.has(p.id) ? wait('¡Clavado!', 'Qué bien os explicáis', { ok: true }) : wait(name, 'Eso es lo que era', {}))); if (r % 2 || r === n - 1) await g.board(3500);
    }
  },
};
export const topfour = {
  id: 'topfour', name: 'Tu top cuatro', min: 2, pair: true, tag: 'Parejas', kids: true,
  pitch: 'Ordenas cuatro cosas a tu gusto y tu pareja intenta clavar la lista.',
  how: ['Una persona ordena cuatro cosas, de la que más a la que menos.', 'La otra las ordena como cree que lo hará su pareja.', 'Cada una en su sitio suma. Las cuatro, premio gordo.'],
  async run(g) {
    await openDuos(g, 'Sin mirar el móvil de al lado'); const n = g.len(4, 6, 10);
    for (const [i, [text, ...things]] of g.deal('topfour', TOPS, n).entries()) {
      g.round = [i + 1, n]; const l = cast(g, i), of = new Map(l.map((x) => [x.b, x])), who = l.flatMap((x) => [x.a, x.b]), items = shuffle(things).map((label, k) => ({ id: 'abcd'[k], label })), tag = (id) => items.find((o) => o.id === id).label;
      const got = await g.ask({ ms: 32000, who, tv: { type: 'match', kicker: 'Tu top cuatro', text, rows: l.map((x) => ({ ids: [x.a.id, x.b.id], note: ['ordena', 'adivina'] })) }, pad: (p) => ({ type: 'order', title: of.has(p) ? `${text}. ¿Cómo lo ordenaría ${of.get(p).a.name}?` : `${text}. Del que más al que menos`, items }), others: wait('Esta la miras', 'Vuelves en la siguiente'), check: (p, v) => (Array.isArray(v) && v.length === 4 && new Set(v).size === 4 && v.every((k) => items.some((o) => o.id === k)) ? { v } : null) });
      const ok = new Set(), rows = l.map((x) => { const u = got.get(x.a.id)?.v, w = got.get(x.b.id)?.v, k = u && w ? u.filter((id, j) => id === w[j]).length : 0; if (k) awardDuo(g, x.d, k === 4 ? 1000 : k * 200); if (k > 1) ok.add(x.a.id).add(x.b.id); return { ids: [x.a.id, x.b.id], big: u && w ? `${k} de 4` : 'En blanco', ok: k > 1, tag: u ? `1.º ${tag(u[0])}` : undefined }; });
      await g.show({ type: 'match', kicker: 'Tu top cuatro', text, rows, over: true, good: ok.size > 0 }, 5600, (p) => (ok.has(p.id) ? wait('¡Qué bien os leéis!', 'Mirad la tele', { ok: true }) : wait('Vaya', 'Hay tema de conversación'))); if (i === Math.ceil(n / 2) - 1) await g.board(3500);
    }
    g.round = null; await g.board();
  },
};
