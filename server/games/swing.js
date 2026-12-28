// Más juegos de movimiento: gestos cortos y golpes de muñeca.
import { clamp, int, rnd, rankBy, sample, shuffle } from '../stage.js';
import { teamsOf, sideWon, crewWins } from './crew.js';

const num = (v, a, b) => (typeof v === 'number' && Number.isFinite(v) ? clamp(v, a, b) : 0), r2 = (x) => Math.round(x * 100) / 100, obj = (v) => v && typeof v === 'object', on = (p) => p.connected && !p.gone;
/** Un golpe de muñeca: fuerza de 0 a 1 y ladeo de -1 a 1. */
const hit = (v) => (obj(v) && typeof v.swing === 'number' ? { f: num(v.swing, 0, 1), x: num(v.x, -1, 1), ago: num(v.ago || 0, 0, 160) } : null); // `ago`: lo que ha tardado el móvil en medir el golpe

const GESTURES = {
  shake: ['¡Agita!', (s) => s.e > 7], down: ['¡Boca abajo!', (s) => s.z < -0.7], stand: ['¡De pie!', (s) => s.y > 0.78], head: ['¡Del revés!', (s) => s.y < -0.65],
  right: ['¡A la derecha!', (s) => s.x > 0.7], left: ['¡A la izquierda!', (s) => s.x < -0.7], still: ['¡Quieto parado!', (s) => s.e < 0.9],
};
export const micro = {
  id: 'micro', name: 'Microgestos', min: 1, tag: 'Movimiento', kids: true,
  pitch: 'Una orden, dos segundos. Luego otra, y menos segundos. ¿Hasta dónde llegas?',
  how: ['La tele da una orden: agita, boca abajo, de pie…', 'Hazla con el móvil antes de que se acabe el tiempo.', 'Cada vez va más rápido. Tienes tres vidas.'],
  async run(g) {
    const st = g.active.map((p) => ({ p, x: 0, y: 0, z: 1, e: 0, g: null, lives: 3, n: 0, q: 0, hold: 0, ok: false })), of = new Map(st.map((s) => [s.p, s])), view = { type: 'micro', ids: st.map((s) => s.p.id), l: st.map(() => 3), g: null, say: 'Preparad la muñeca', turn: 0 }, pad = { type: 'motion', kind: 'gesture', art: 'micro', hint: 'Mira la tele', list: Object.entries(GESTURES).map(([k, [t]]) => [k, t]) };
    await g.countdown(view, { ...pad, wait: true }); g.pads(pad); g.tv(view); let k = null, left = 1, len = 0, turn = 0, rest = true, last = null; const max = g.len(18, 26, 40);
    await g.live({ ms: 240000, hz: 20, input: (p, v) => { const s = of.get(p); if (!s || !obj(v)) return; if (typeof v.g === 'string') { s.g = v.g; return; } s.x = num(v.x, -1, 1); s.y = num(v.y, -1, 1); s.z = num(v.z, -1, 1); s.e = num(v.e, 0, 40); },
      tick: (dt) => {
        left -= dt; const live = st.filter((s) => s.lives && on(s.p));
        if (!rest) for (const s of live) { if (s.ok) continue; const yes = s.g ? s.g === k : GESTURES[k][1](s); s.hold = yes ? s.hold + dt : 0; if (s.g || s.hold > (k === 'still' ? 0.6 : 0.18)) { s.ok = yes; if (yes) { s.n++; s.q += clamp(left / len, 0, 1); g.tvRt({ k: 'ok', id: s.p.id }); g.padRt(s.p, { k: 'good' }); } else s.g = null; } }
        if (left > 0) return;
        if (!rest) { for (const [i, s] of st.entries()) if (s.lives && !s.ok) { s.lives--; view.l[i] = s.lives; g.tvRt({ k: 'miss', id: s.p.id, l: s.lives }); if (s.lives) g.padRt(s.p, { k: 'no', m: `Te quedan ${s.lives}` }); else g.pad(s.p, { type: 'wait', title: 'Fuera', sub: `${s.n} gestos seguidos de vértigo`, bad: true, buzz: true }); } rest = true; left = Math.max(0.35, 0.8 - turn * 0.02); const up = st.filter((s) => s.lives && on(s.p)).length; return !up || (st.length > 1 && up < 2) || turn >= max; }
        k = sample(Object.keys(GESTURES).filter((x) => x !== last)); last = k; turn++; rest = false; len = left = Math.max(g.kids ? 1.7 : 1.15, (g.kids ? 3.6 : 2.9) - turn * 0.09); for (const s of st) { s.ok = false; s.hold = 0; s.g = null; } view.turn = turn; view.g = k; view.say = GESTURES[k][0]; g.tvRt({ k: 'do', g: k, m: view.say, ms: Math.round(len * 1000 / g.room.speed), n: turn }); for (const s of live) g.padRt(s.p, { k: 'do', m: view.say });
      } });
    const v = (s) => s.lives * 1000 + s.n + s.q / 1000, l = rankBy(st.filter((s) => !s.p.gone), (s) => -v(s)); if (st.length === 1) g.award(st[0].p, Math.min(1000, st[0].n * 40)); else g.awardRank(l.map((q) => q.map((s) => s.p))); const w = l[0]?.map((s) => s.p) || [];
    await g.show({ ...view, g: null, say: 'Se acabó', n: st.map((s) => s.n), win: w[0]?.id, over: true }, 4000, (p) => ({ type: 'wait', title: w.includes(p) ? '¡Muñeca de campeonato!' : `${of.get(p)?.n || 0} gestos`, sub: 'Mira la tele', ok: w.includes(p) })); await g.board();
  },
};

/** Los diez bolos: columna de -1 a 1 y fila de 0 a 3. */
export const PINS = [0, 1, 2, 3].flatMap((r) => Array.from({ length: r + 1 }, (_, j) => [(j - r / 2) * 0.5, r]));
/** Qué bolos caen: los que toca la bola y los que se llevan por delante. `up` son los que siguen en pie. */
export function roll(up, x, f, luck = Math.random) {
  const fall = new Set(), q = []; if (Math.abs(x) > 1.05) return fall; for (const i of up) if (Math.abs(PINS[i][0] - x * (1 + PINS[i][1] * 0.08)) < 0.23) { fall.add(i); q.push(i); }
  for (const i of q) for (const j of up) if (!fall.has(j) && PINS[j][1] === PINS[i][1] + 1 && Math.abs(PINS[j][0] - PINS[i][0]) < 0.3 && luck() < 0.5 + f * 0.35) { fall.add(j); q.push(j); } return fall;
}
export const bowl = {
  id: 'bowl', name: 'La bolera del salón', min: 1, tag: 'Movimiento', kids: true,
  pitch: 'Balancea el brazo y lanza. El móvil no se suelta, por favor.',
  how: ['Coge el móvil bien fuerte. No se suelta nunca.', 'Balancea el brazo hacia delante, como en la bolera.', 'Si lo ladeas al lanzar, la bola se va a ese lado. Dos tiros por turno.'],
  async run(g) {
    const n = g.len(3, 4, 6), tot = new Map(g.active.map((p) => [p, 0]));
    for (let r = 0; r < n; r++) {
      g.round = [r + 1, n]; const st = g.active.filter((p) => tot.has(p)).map((p) => ({ p, up: PINS.map((_, i) => i), first: null, sum: 0 })), view = { type: 'bowl', ids: st.map((s) => s.p.id), up: st.map((s) => [...s.up]), tot: st.map((s) => tot.get(s.p)), text: 'Primer tiro' };
      for (const shot of [1, 2]) {
        const who = st.filter((s) => s.up.length && on(s.p)); if (!who.length) break; view.text = shot === 1 ? 'Primer tiro' : 'Segundo tiro'; view.up = st.map((s) => [...s.up]); view.text2 = undefined; g.tv(view, 14000); g.pads((p) => (who.some((s) => s.p === p) ? { type: 'motion', kind: 'swing', art: 'bowl', hint: view.text, grip: true } : { type: 'wait', title: '¡Pleno!', sub: 'Tú ya has cumplido', ok: true })); const gone = new Set();
        await g.live({ ms: 14000, hz: 10, tick: () => who.every((s) => gone.has(s) || !on(s.p)), input: (p, v) => {
          const s = who.find((q) => q.p === p), h = hit(v); if (!s || !h || gone.has(s)) return; gone.add(s); const x = clamp(h.x * 1.25 + rnd(-0.09, 0.09) + (h.f < 0.2 ? rnd(-0.3, 0.3) : 0), -1.3, 1.3), fall = roll(s.up, x, h.f); s.up = s.up.filter((i) => !fall.has(i)); s.sum += fall.size; if (shot === 1) s.first = fall.size;
          g.tvRt({ k: 'roll', id: p.id, x: r2(x), f: r2(h.f), fall: [...fall] }); g.pad(p, { type: 'wait', title: Math.abs(x) > 1.05 ? 'A la canaleta' : fall.size === 10 ? '¡Pleno!' : `${fall.size} ${fall.size === 1 ? 'bolo' : 'bolos'}`, sub: 'Mira la tele', ok: fall.size > 4 }); } });
        await g.wait(2400);
      }
      for (const s of st) { const pts = s.sum + (s.first === 10 ? 10 : s.sum === 10 ? 5 : 0); tot.set(s.p, tot.get(s.p) + pts); g.award(s.p, pts * 50); }
      view.up = st.map((s) => [...s.up]); view.tot = st.map((s) => tot.get(s.p)); await g.show({ ...view, text: 'Así queda el turno', over: true, note: st.map((s) => (s.first === 10 ? 'Pleno' : s.sum === 10 ? 'Semipleno' : String(s.sum))) }, 3200); if (r === n - 1 || r % 2) await g.board(3500);
    }
  },
};

export const katana = {
  id: 'katana', name: 'La catana', min: 2, tag: 'Movimiento', kids: true,
  pitch: 'Uno da un tajo con el móvil y el otro lo para. De frente, mirándose a los ojos.',
  how: ['Poneos de frente, a dos pasos. Uno ataca y el otro defiende.', 'Quien ataca baja el móvil de golpe cuando quiera.', 'Quien defiende levanta el suyo justo entonces. Ni antes, ni tarde.'],
  async run(g) {
    const n = g.len(4, 6, 10);
    for (let r = 0; r < n; r++) {
      g.round = [r + 1, n]; const l = shuffle(g.active.filter(on)), duel = []; if (l.length < 2) break; while (l.length > 1) duel.push({ a: l.pop(), b: l.pop(), t: 0, res: null }); const of = new Map(duel.flatMap((d) => [[d.a, d], [d.b, d]])), view = { type: 'katana', rows: duel.map((d) => ({ ids: [d.a.id, d.b.id] })) };
      await g.show({ ...view, state: 'ready' }, 6500, (p) => { const d = of.get(p); return d ? { type: 'wait', title: d.a === p ? `Atacas a ${d.b.name}` : `Te ataca ${d.a.name}`, sub: 'Poneos de frente', art: 'katana' } : { type: 'wait', title: 'Esta la miras', sub: 'Y a distancia' }; });
      g.pads((p) => { const d = of.get(p); return d ? { type: 'motion', kind: 'swing', art: d.a === p ? 'katana' : 'shield', hint: d.a === p ? 'Baja el tajo cuando quieras' : 'Levanta el móvil para pararlo', grip: true } : { type: 'wait', title: 'Esta la miras', sub: 'Y a distancia' }; }); g.tv({ ...view, state: 'play' }, 9000);
      const end = (d, res) => { d.res = res; g.tvRt({ k: 'cut', i: duel.indexOf(d), res }); const won = res === 'hit' || res === 'early' ? d.a : d.b; g.award(won, 500); if (res === 'block') g.award(won, 200); for (const p of [d.a, d.b]) g.pad(p, { type: 'wait', title: { hit: p === d.a ? '¡Tajo limpio!' : 'En toda la frente', block: p === d.b ? '¡Parada!' : 'Te la han parado', early: p === d.b ? 'Has parado el aire' : 'Se ha asustado', slow: p === d.a ? 'Te has dormido' : 'Ni se ha atrevido' }[res], sub: 'Mira la tele', ok: p === won, bad: p !== won }); };
      await g.live({ ms: 9000, hz: 20,
        input: (p, v) => { const d = of.get(p); if (!d || d.res || !hit(v)) return; const t = g.when(p, false) - hit(v).ago; if (p === d.a) { if (!d.t) { d.t = t; g.tvRt({ k: 'swing', i: duel.indexOf(d) }); } } else if (!d.t) end(d, 'early'); else end(d, (t - d.t) * g.room.speed < 700 ? 'block' : 'hit'); },
        tick: () => { for (const d of duel) if (!d.res && (!on(d.a) || !on(d.b))) d.res = 'none'; else if (!d.res && d.t && (performance.now() - d.t - 2 * g.lag(d.b, false)) * g.room.speed > 750) end(d, 'hit'); return duel.every((d) => d.res); } });
      for (const d of duel) if (!d.res) end(d, 'slow'); await g.show({ ...view, state: 'end', res: duel.map((d) => d.res), over: true }, 3400); if (r % 2 || r === n - 1) await g.board(3500);
    }
  },
};

export const tennis = {
  id: 'tennis', name: 'Tenis de sofá', min: 2, tag: 'Movimiento', kids: true,
  pitch: 'Dos equipos, una red y una pelota que cada vez va más rápido. El móvil es la raqueta.',
  how: ['La tele dice a quién le llega la pelota.', 'Da un raquetazo con el móvil justo cuando la pelota llegue a tu lado.', 'Ni antes, ni después. Cada golpe va más rápido.'],
  async run(g) {
    const team = teamsOf(g), teams = Object.fromEntries(team), crew = [0, 1].map((t) => g.active.filter((p) => team.get(p.id) === t)), goal = g.len(3, 5, 7), score = [0, 0], idx = [0, 0], view = { type: 'tennis', teams, score, goal };
    const next = (t) => { const l = crew[t].filter(on); return l.length ? l[idx[t]++ % l.length] : null; };
    await g.show({ type: 'teams', teams }, 4500, (p) => ({ type: 'wait', title: 'A la pista', sub: 'Coge bien la raqueta', team: team.get(p.id) })); let serve = int(0, 1), points = 0;
    while (Math.max(...score) < goal && points++ < goal * 2) {
      let t = serve, flight = g.kids ? 2.5 : 2.1, who = next(t), rally = 0, at = 0, time = 0, lost = -1, why = ''; if (!who) break; const tried = new Map();
      g.pads((p) => ({ type: 'motion', kind: 'swing', art: 'tennis', team: team.get(p.id), hint: 'Prepara la raqueta', grip: true })); g.tv(view); const go = () => { at = time + flight; view.to = who.id; view.side = t; g.tvRt({ k: 'fly', side: t, id: who.id, ms: Math.round(flight * 1000 / g.room.speed), n: rally }); for (const p of g.active) g.padRt(p, { k: 'do', m: p === who ? '¡Tuya!' : `Va para ${who.name}`, me: p === who }); }; go();
      await g.live({ ms: 60000, hz: 30,
        input: (p, v) => { const h = hit(v); if (!h || p !== who || lost >= 0) return; const off = time - at - (g.lag(p) + h.ago) * g.room.speed / 1000; if (off < -0.75) return; if (off < -0.34) { if (tried.get(p) === rally) return; tried.set(p, rally); return g.padRt(p, { k: 'no', m: '¡Muy pronto! Dale otra vez' }); } g.award(p, 60 + (Math.abs(off) < 0.1 ? 40 : 0)); rally++; g.tvRt({ k: 'pock', id: p.id, good: Math.abs(off) < 0.1 }); g.padRt(p, { k: 'good' }); t = 1 - t; who = next(t); flight = Math.max(g.kids ? 1.1 : 0.85, flight * 0.92); if (!who) { lost = t; return; } go(); },
        tick: (dt) => { time += dt; if (lost < 0 && time > at + 0.36 + (who ? g.lag(who) * g.room.speed / 1000 : 0)) { lost = t; why = who.name; } return lost >= 0; } });
      if (lost < 0) break; score[1 - lost]++; serve = lost; for (const p of crew[1 - lost]) g.award(p, 150); await g.show({ ...view, point: 1 - lost, rally, miss: why }, 2600, (p) => ({ type: 'wait', title: team.get(p.id) === lost ? (why === p.name ? 'Se te ha escapado' : 'Punto en contra') : '¡Punto!', sub: `${score[0]} – ${score[1]}`, ok: team.get(p.id) !== lost, team: team.get(p.id) }));
    }
    const win = score[0] === score[1] ? -1 : score[0] > score[1] ? 0 : 1; sideWon(g, win); if (win >= 0) for (const p of crew[win]) g.award(p, 400);
    await g.show({ type: 'big', title: win < 0 ? '¡Empate!' : crewWins(g, win), sub: `${score[0]} – ${score[1]}`, ids: win < 0 ? [] : crew[win].map((p) => p.id) }, 3800, (p) => ({ type: 'wait', title: team.get(p.id) === win ? '¡Juego, set y partido!' : 'Culpa del árbitro', sub: `${score[0]} – ${score[1]}`, ok: team.get(p.id) === win })); await g.board();
  },
};

const FISH = [['Bota vieja', 0], ['Sardinilla', 1], ['Boquerón', 1], ['Trucha', 2], ['Lubina', 3], ['Merluza', 4], ['Atún', 6], ['Pez espada', 8]];
export const fishing = {
  id: 'fishing', name: 'De pesca', min: 1, tag: 'Movimiento', kids: true,
  pitch: 'Paciencia, silencio y, cuando pique de verdad, un buen tirón.',
  how: ['Sujeta el móvil como una caña y no lo muevas.', 'Los toquecitos son mentira. Espera al tirón fuerte.', 'Cuando pique, levanta el móvil de golpe. Gana quien más kilos saque.'],
  async run(g) {
    const ms = g.len(45000, 65000, 90000), st = g.active.map((p) => ({ p, kg: 0, s: 'wait', left: rnd(3, 7), nib: int(0, 2), fish: null, n: 0, best: 0 })), of = new Map(st.map((s) => [s.p, s])), view = { type: 'fishing', ids: st.map((s) => s.p.id), kg: st.map(() => 0) }, pad = { type: 'motion', kind: 'swing', art: 'fishing', hint: 'Quieto, que los asustas', grip: true };
    await g.countdown(view, { ...pad, wait: true }); g.pads(pad); g.tv(view, ms); const again = (s, t = rnd(2.5, 6.5)) => { s.s = 'wait'; s.left = t; s.nib = int(0, 2); s.fish = null; };
    const tell = (s, w, x) => { view.kg = st.map((q) => q.kg); g.tvRt({ k: 'f', id: s.p.id, s: w, kg: s.kg, ...x }); };
    await g.live({ ms, hz: 20,
      input: (p, v) => { const s = of.get(p); if (!s || !hit(v) || s.s === 'rest') return; if (s.s === 'bite') { const [name, kg] = s.fish; s.kg += kg; s.n++; s.best = Math.max(s.best, kg); g.padRt(p, { k: kg ? 'good' : 'no', m: kg ? `¡${name}! ${kg} kg` : `${name}. Vaya` }); tell(s, 'catch', { m: name, w: kg }); } else { g.padRt(p, { k: 'no', m: 'Lo has asustado' }); tell(s, 'scare'); } s.s = 'rest'; s.left = 1.6; },
      tick: (dt) => { for (const s of st) { if (!on(s.p) || (s.left -= dt) > 0) continue; if (s.s === 'rest') { again(s); tell(s, 'wait'); g.padRt(s.p, { k: 'do', m: 'Quieto, que los asustas', calm: true }); } else if (s.s === 'bite') { g.padRt(s.p, { k: 'no', m: 'Se ha escapado' }); tell(s, 'gone'); s.s = 'rest'; s.left = 1; } else if (s.nib-- > 0) { s.left = rnd(1, 2.6); g.padRt(s.p, { k: 'nibble' }); tell(s, 'nibble'); } else { s.s = 'bite'; s.fish = sample(FISH.slice(randomSkew())); s.left = g.kids ? 1.4 : Math.max(0.75, 1.2 - s.fish[1] * 0.05); s.left += 2 * g.lag(s.p, false) * g.room.speed / 1000; g.padRt(s.p, { k: 'bite' }); tell(s, 'bite'); } } } });
    if (st.length === 1) g.award(st[0].p, Math.min(1000, st[0].kg * 40)); else g.awardRank(rankBy(st.filter((s) => s.kg && !s.p.gone), (s) => -s.kg).map((l) => l.map((s) => s.p))); const hi = Math.max(...st.map((s) => s.kg));
    await g.show({ ...view, kg: st.map((s) => s.kg), over: true, win: hi ? st.find((s) => s.kg === hi).p.id : undefined }, 4000, (p) => ({ type: 'wait', title: `${of.get(p)?.kg || 0} kilos`, sub: of.get(p)?.kg === hi && hi ? 'Hoy cenamos pescado' : 'Se te veía con hambre', ok: !!hi && of.get(p)?.kg === hi })); await g.board();
  },
};
const randomSkew = () => int(0, 2);

export const marbles = {
  id: 'marbles', name: '¿Cuántas canicas?', min: 1, tag: 'Movimiento', kids: true,
  pitch: 'Tu móvil es una caja cerrada con canicas dentro. Ladéala y cuéntalas a oído.',
  how: ['Inclina el móvil a un lado y a otro, despacio.', 'Nota los golpecitos de las canicas al rodar.', 'Di cuántas hay. Todas las cajas llevan las mismas.'],
  async run(g) {
    const n = g.len(3, 4, 6), options = [1, 2, 3, 4, 5, 6].map((x) => ({ id: String(x), label: String(x) })); let was = 0;
    for (let r = 0; r < n; r++) {
      g.round = [r + 1, n]; let c; do c = int(1, 6); while (c === was); was = c; g.pads({ type: 'motion', kind: 'marbles', art: 'marbles', n: c, hint: 'Ladéala despacio' }); g.tv({ type: 'marbles' }, 13000); await g.wait(13000);
      const got = await g.ask({ ms: 10000, tv: { type: 'marbles', ask: true }, pad: { type: 'choice', title: '¿Cuántas había?', options }, check: (p, v) => (options.some((o) => o.id === v) ? { v: +v } : null) });
      const off = (id) => Math.abs(got.get(id).v - c); for (const p of g.active) if (got.has(p.id) && off(p.id) === 1) g.award(p, 150); g.race(got, (id) => !off(id), { base: 400, top: 300 }); const good = [...got.keys()].filter((id) => !off(id));
      await g.show({ type: 'marbles', n: c, says: [...got].map(([id, a]) => [id, a.v]), good, over: true }, 4800, (p) => ({ type: 'wait', title: good.includes(p.id) ? '¡Oído de murciélago!' : `Había ${c}`, sub: 'Mira la tele', ok: good.includes(p.id) }));
    }
    g.round = null; await g.board();
  },
};
