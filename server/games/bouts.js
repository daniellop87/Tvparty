// Duelos relámpago de uno contra uno: los usan «Duelo de campeones» y «El que pierda, friega».
import { int, rnd, shuffle } from '../stage.js';

export const BOUTS = {
  green: { name: 'Manos quietas', what: 'Toca cuando se ponga verde. Antes, pierdes' },
  mash: { name: 'Dedo de martillo', what: 'Quien más toque en seis segundos' },
  blind: { name: 'Reloj de cabeza', what: 'Toca cuando creas que han pasado cinco segundos' },
  sum: { name: 'Cálculo mortal', what: 'El primer acierto gana. Un fallo, pierdes' },
};
/** Juega un duelo entre `two`. Devuelve 0 o 1, o -1 si empatan. `extra` va a la tele (marcador, equipos). */
export async function bout(g, kind, two, extra = {}, others) {
  const { name, what } = BOUTS[kind], view = { type: 'champ', kind, name, what, ids: two.map((p) => p.id), ...extra }, rest = g.active.filter((p) => !two.includes(p)), now = () => performance.now(), res = [null, null]; let win = -1;
  g.pads(others || { type: 'wait', title: 'Hoy toca animar', sub: 'Mira la tele' }, rest); g.pads({ type: 'wait', title: name, sub: what, art: 'champions' }, two); await g.show({ ...view, state: 'intro' }, 4500);
  const label = { green: 'Espera al verde', mash: '¡Dale!', blind: '¡Cinco!' }[kind], seat = (p) => two.indexOf(p), gone = () => two.some((p) => p.gone || !p.connected);
  if (kind === 'sum') {
    const a = int(6, 19), b = int(4, 19), n = a + b, options = shuffle([n, n + int(1, 3), n - int(1, 3), n + 10]).map((x, i) => ({ id: 'ABCD'[i], label: String(x), mark: i, n: x }));
    const first = []; const got = await g.ask({ ms: 12000, who: two, tv: { ...view, state: 'play', text: `${a} + ${b}` }, pad: { type: 'choice', title: `${a} + ${b}`, options: options.map(({ n: _, ...o }) => o) }, others: others || { type: 'wait', title: 'Hoy toca animar', sub: 'Mira la tele' }, check: (p, v) => { const o = options.find((x) => x.id === v); return o ? { v: o.n } : null; }, onAnswer: (p, v) => { first.push([seat(p), v === n]); g.cur?.end(); } });
    if (first[0]) win = first[0][1] ? first[0][0] : 1 - first[0][0]; for (const [i, p] of two.entries()) res[i] = got.has(p.id) ? String(got.get(p.id).v) : '';
  } else {
    const pad = { type: 'tap', label, art: { green: 'reflex', mash: 'fist', blind: 'stop' }[kind] }; g.pads(pad, two); const n = [0, 0], last = [0, 0]; let go = 0, t0 = now(), early = -1; const wait = rnd(2200, 6000), ms = { green: wait + 2500, mash: 6000, blind: 12000 }[kind];
    g.tv({ ...view, state: 'play', go: kind === 'mash' }, kind === 'mash' ? ms : 0); let time = 0;
    await g.live({ ms, hz: 20, tick: (dt) => { time += dt * 1000; if (kind === 'green' && !go && time >= wait) { go = now(); g.tvRt({ k: 'green' }); } if (kind === 'mash') g.tvRt({ k: 'n', n }); return gone() || early >= 0 || (kind === 'green' ? n.some(Boolean) : kind === 'blind' && n.every(Boolean)); },
      input: (p, v) => {
        const i = seat(p); if (v !== 'tap' || i < 0) return; const t = g.when(p);
        if (kind === 'mash') { if (t - last[i] < 45 / g.room.speed) return; last[i] = t; n[i]++; return; }
        if (n[i]) return; if (kind === 'green' && !go) { early = i; return; } n[i] = Math.max(1, (t - (kind === 'green' ? go : t0)) * g.room.speed); g.pad(p, { type: 'wait', title: 'Tocado', sub: 'A ver qué sale…' }); g.tvRt({ k: 'hit', id: p.id });
      } });
    if (kind === 'mash') { win = n[0] === n[1] ? -1 : n[0] > n[1] ? 0 : 1; n.forEach((x, i) => { res[i] = `${x} toques`; }); }
    else if (kind === 'green') { win = early >= 0 ? 1 - early : n[0] || n[1] ? (n[0] && (!n[1] || n[0] <= n[1]) ? 0 : 1) : -1; n.forEach((x, i) => { res[i] = i === early ? '¡Antes de tiempo!' : x ? `${Math.round(x)} ms` : ''; }); }
    else { const off = n.map((x) => (x ? Math.abs(x - 5000) : 99999)); win = off[0] === off[1] ? -1 : off[0] < off[1] ? 0 : 1; n.forEach((x, i) => { res[i] = x ? `${(x / 1000).toFixed(2).replace('.', ',')} s` : 'Sin tocar'; }); }
  }
  const wins = extra.wins && extra.wins.map((x, i) => x + (i === win ? 1 : 0)); await g.show({ ...view, wins, state: 'end', res, winner: win, over: true }, 4200, (p) => { const i = seat(p); return { type: 'wait', title: i < 0 ? (win < 0 ? 'Empate' : `Gana ${two[win].name}`) : win < 0 ? 'Empate' : i === win ? '¡Tuyo!' : 'Se te escapa', sub: 'Mira la tele', ok: i === win }; });
  return win;
}
