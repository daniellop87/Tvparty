import { SURVEY, WAVE } from '../content/teams.js';
import { DRAW, DRAW_KIDS, IMPOSTOR } from '../content/words.js';
import { clamp, int, norm, shuffle } from '../stage.js';
import { sketchpad, INKS } from './words.js';
import { ofCrew, theCrew, teamsOf, openTeams, closeTeams, sideWon } from './crew.js';

const on = (list) => list.filter((p) => p.connected);

// ---------- palabras en clave ----------
const NOUNS = [...new Set(Object.values(IMPOSTOR).flat())].filter((w) => /^[a-záéíóúüñ]{3,10}$/i.test(w));
export const codes = {
  id: 'codes', name: 'Palabras en clave', min: 4, tag: 'Equipos',
  pitch: 'Una pista para muchas palabras. Y una casilla que lo revienta todo.',
  how: ['Cada equipo tiene un capitán que sabe qué palabras son suyas.', 'Da una sola palabra como pista y cuántas casillas abarca.', 'El equipo vota en el móvil. Si tocáis la bomba, perdéis.'],
  async run(g) {
    const T = await openTeams(g, 'Sentaos juntos y no miréis al capitán'), { team, crew } = T, score = [0, 0]; let win = -1;
    const boards = g.len(1, 1, 2), wins = [0, 0];
    for (let b = 0; b < boards; b++) {
      if (boards > 1) g.round = [b + 1, boards];
      const start = b % 2, key = shuffle(['x', ...Array(6).fill(start), ...Array(5).fill(1 - start), ...Array(4).fill('n')]);
      const words = g.deal('codes', NOUNS, 16).map((w) => ({ w, s: null })), left = [0, 1].map((t) => key.filter((k) => k === t).length); win = -1;
      const view = (o) => ({ type: 'codes', words, left, ...o });
      for (let turn = 0; turn < 16 && win < 0; turn++) {
        const t = (start + turn) % 2, here = on(crew[t]); if (here.length < 2) { await g.wait(200); continue; }
        const cap = here[b % here.length], guess = here.filter((p) => p !== cap);
        const got = await g.ask({
          ms: 75000, who: [cap], tv: view({ team: t, id: cap.id, say: 'piensa una pista' }),
          pad: { type: 'clue', team: t, words, key, max: Math.min(4, left[t]) },
          check: (p, v) => {
            const w = norm(v?.w ?? ''), k = clamp(Math.round(+v?.n) || 1, 1, 4);
            if (w.length < 2 || w.length > 18) return { error: 'Escribe una palabra' };
            if (w.includes(' ')) return { error: 'Solo una palabra' };
            if (words.some((o) => !o.s && (norm(o.w).includes(w) || w.includes(norm(o.w))))) return { error: 'Esa está en el tablero' };
            return { v: { w: String(v.w).trim().slice(0, 18), n: k } };
          },
          others: { type: 'wait', title: `Turno ${ofCrew(g, t)}`, sub: `${cap.name} piensa la pista` },
        });
        const clue = got.get(cap.id)?.v;
        if (!clue) { await g.show(view({ team: t, id: cap.id, say: 'se ha quedado en blanco' }), 1800); continue; }
        for (let k = clue.n + 1; k > 0 && win < 0; k--) {
          const votes = {}, ms = 45000; let pick = null;
          const tv = view({ team: t, id: cap.id, clue, tries: k, votes }); g.tv(tv, ms);
          for (const p of g.active) g.pad(p, guess.includes(p) ? { type: 'codes', words, clue, team: t, stop: k <= clue.n } : { type: 'wait', title: p === cap ? 'Cara de póker' : 'A ver si fallan', sub: p === cap ? 'Ni un gesto' : `Pista: ${clue.w}, ${clue.n}`, team: team.get(p.id) });
          const full = () => { const h = on(guess); if (!h.length || h.every((p) => votes[p.id] != null)) g.cur?.end(); };
          await g.live({
            ms, hz: 1, tick: () => false, presence: full,
            input: (p, v) => {
              if (!guess.includes(p) || !(v === 'stop' ? k <= clue.n : Number.isInteger(v) && words[v] && !words[v].s)) return;
              votes[p.id] = v; g.tvRt({ k: 'votes', votes }); for (const q of guess) g.padRt(q, { k: 'votes', votes }); full();
            },
          });
          const tally = new Map(); for (const v of Object.values(votes)) tally.set(v, (tally.get(v) || 0) + 1);
          pick = [...tally].sort((a, c) => c[1] - a[1])[0]?.[0];
          if (pick == null || pick === 'stop') break;
          const what = key[pick]; words[pick].s = String(what);
          if (what === 0 || what === 1) { left[what]--; score[what]++; }
          if (what === t) for (const p of [...guess, cap]) g.award(p, p === cap ? 130 : 100);
          if (what === 'x') { win = 1 - t; g.medal(guess.find((p) => votes[p.id] === pick), 'Manazas', 'Votó por la bomba', 'bang'); } else if (!left[0]) win = 0; else if (!left[1]) win = 1;
          await g.show(view({ team: t, id: cap.id, clue, last: pick, boom: what === 'x' }), what === 'x' ? 3800 : 2200, (p) => ({ type: 'wait', title: what === t ? (team.get(p.id) === t ? '¡Buena!' : 'Vaya, aciertan') : what === 'x' ? '¡Bum!' : what === 'n' ? 'Casilla vacía' : '¡Punto para los otros!', sub: words[pick].w, ok: (what === t) === (team.get(p.id) === t), team: team.get(p.id) }));
          if (what !== t) break;
        }
      }
      if (win < 0) win = left[0] === left[1] ? -1 : left[0] < left[1] ? 0 : 1;
      if (win >= 0) wins[win]++;
      await g.show(view({ over: true, key, team: Math.max(0, win) }), 5000, { type: 'wait', title: 'Tablero destapado', sub: 'Mira la tele' });
    }
    await closeTeams(g, T, score, { win: boards > 1 ? (wins[0] === wins[1] ? -1 : wins[0] > wins[1] ? 0 : 1) : win, bonus: 800 });
  },
};

// ---------- lo más típico ----------
const stem = (s) => norm(s).replace(/\b(el|la|los|las|un|una|unos|unas|mi|su|al|del|de|en|se)\b/g, ' ').replace(/\s+/g, ' ').trim().split(' ').map((w) => (w.length > 4 ? w.replace(/s$/, '').replace(/e$/, '') : w)).join(' ');
/** Índice de la respuesta que encaja con lo escrito, o −1. */
export function matchAnswer(text, answers) {
  const g = stem(text); if (g.length < 2) return -1;
  const forms = answers.map(([label, , ...alias]) => [label, ...alias].map(stem));
  const exact = forms.findIndex((f) => f.includes(g)); if (exact >= 0) return exact;
  return forms.findIndex((f) => f.some((x) => x.length > 2 && ` ${g} `.includes(` ${x} `)));
}
export const survey = {
  id: 'survey', name: 'Lo más típico', min: 2, tag: 'Equipos', kids: true,
  pitch: 'Di lo que diría todo el mundo. Tres fallos y el rival te lo roba.',
  how: ['Sale una pregunta con seis respuestas típicas escondidas.', 'Vuestro equipo escribe respuestas: hablad antes de enviar.', 'Al tercer fallo, el otro equipo tiene un intento para robaros el bote.'],
  async run(g) {
    const T = await openTeams(g, 'Hablad antes de enviar'), { team, crew } = T, score = [0, 0], qs = g.deal('survey', SURVEY, g.len(2, 4, 6));
    for (const [r, [q, ans]] of qs.entries()) {
      g.round = [r + 1, qs.length]; const t = r % 2;
      const rows = ans.map(() => null), view = { type: 'survey', q, rows, strikes: 0, team: t, pot: 0, score, steal: false };
      const open = (i, by) => { rows[i] = { label: ans[i][0], pts: ans[i][1], by }; if (by) view.pot += ans[i][1]; g.tvRt({ k: 'open', i, row: rows[i], pot: view.pot }); };
      const guessPad = (title) => ({ type: 'guess', title, sub: 'Habladlo antes de enviar', max: 40 });
      g.tv(view, 70000);
      for (const p of g.active) g.pad(p, team.get(p.id) === t ? { ...guessPad(q), team: t } : { type: 'wait', title: 'Preparad el robo', sub: 'Pensad qué falta por salir', team: 1 - t });
      await g.live({
        ms: 70000, hz: 2, presence: () => { if (!on(crew[t]).length) g.cur?.end(); }, tick: () => view.strikes >= 3 || rows.every(Boolean),
        input: (p, v) => {
          if (team.get(p.id) !== t || typeof v !== 'string' || !norm(v) || view.strikes >= 3) return;
          const i = matchAnswer(v.slice(0, 40), ans);
          if (i >= 0 && rows[i]) return g.padRt(p, { k: 'miss', dup: true });
          if (i >= 0) { open(i, p.id); for (const x of crew[t]) g.padRt(x, { k: 'hit', text: ans[i][0] }); return; }
          view.strikes++; g.padRt(p, { k: 'miss' }); g.tvRt({ k: 'strike', n: view.strikes, text: v.slice(0, 40), by: p.id });
        },
      });
      let won = t;
      if (!rows.every(Boolean) && view.pot && on(crew[1 - t]).length) {
        await g.wait(1200);
        view.steal = true; view.team = 1 - t; let done = false; g.tv(view, 25000);
        for (const p of g.active) g.pad(p, team.get(p.id) === 1 - t ? { ...guessPad('¡Robad el bote! ' + q), sub: 'Un solo intento: vale el primero que envíe', team: 1 - t } : { type: 'wait', title: 'Cruzad los dedos', sub: 'Os quieren robar el bote', team: t });
        await g.live({
          ms: 25000, hz: 2, tick: () => done,
          input: (p, v) => {
            if (done || team.get(p.id) !== 1 - t || typeof v !== 'string' || !norm(v)) return;
            done = true; const i = matchAnswer(v.slice(0, 40), ans);
            if (i >= 0 && !rows[i]) { won = 1 - t; open(i, p.id); g.medal(p, 'Guante blanco', `Robó un bote de ${view.pot}`, 'thieves'); } else g.tvRt({ k: 'strike', n: 1, text: v.slice(0, 40), by: p.id });
          },
        });
        await g.wait(1400);
      }
      score[won] += view.pot; for (const p of crew[won]) g.award(p, view.pot * 5);
      ans.forEach((a, i) => { if (!rows[i]) rows[i] = { label: a[0], pts: a[1], by: null }; });
      await g.show({ ...view, rows, score, team: won, over: true }, 5500, (p) => ({ type: 'wait', title: view.pot ? (team.get(p.id) === won ? `+${view.pot}` : 'Nada de nada') : 'Bote vacío', sub: `Bote para ${theCrew(g, won)}`, ok: view.pot > 0 && team.get(p.id) === won, team: team.get(p.id) }));
    }
    await closeTeams(g, T, score);
  },
};

// ---------- en la misma onda ----------
export const waveScore = (d) => (d <= 4 ? 4 : d <= 10 ? 3 : d <= 17 ? 2 : 0);
export const wave = {
  id: 'wave', name: 'En la misma onda', min: 4, tag: 'Equipos',
  pitch: '¿Pensáis igual? Acertad en qué punto del dial está tu compañero.',
  how: ['Uno del equipo ve la diana entre dos extremos y da una pista.', 'Los demás mueven la aguja: cuenta la media de todos.', 'El otro equipo apuesta si os habéis quedado cortos o pasados.'],
  async run(g) {
    const T = await openTeams(g, 'Vais a leeros la mente'), { team, crew } = T, score = [0, 0], turns = 2 * g.len(1, 2, 4), pairs = g.deal('wave', WAVE, turns);
    for (let i = 0; i < turns; i++) {
      const t = i % 2, here = on(crew[t]); g.round = [i + 1, turns]; if (here.length < 2) { await g.wait(200); continue; }
      const id = here[Math.floor(i / 2) % here.length], mates = here.filter((p) => p !== id), [a, b] = pairs[i], target = int(6, 94);
      const base = { type: 'wave', a, b, team: t, id: id.id, score };
      const got = await g.ask({
        ms: 60000, who: [id], tv: { ...base, x: 50 }, pad: { type: 'wave', mode: 'clue', a, b, target, team: t },
        check: (p, v) => (typeof v === 'string' && v.trim().length > 1 ? { v: v.trim().slice(0, 40) } : { error: 'Escribe una pista' }),
        others: { type: 'wait', title: `Turno ${ofCrew(g, t)}`, sub: `${id.name} busca una pista` },
      });
      const clue = got.get(id.id)?.v; if (!clue) { await g.show({ ...base, x: 50, clue: 'Sin pista' }, 1800); continue; }
      const at = new Map(), ready = new Set(); const mean = () => (at.size ? [...at.values()].reduce((s, x) => s + x, 0) / at.size : 50);
      const view = { ...base, clue, x: 50 }; g.tv(view, 45000);
      for (const p of g.active) g.pad(p, mates.includes(p) ? { type: 'wave', mode: 'needle', a, b, clue, x: 50, team: t } : { type: 'wait', title: p === id ? 'Ni una mueca' : 'Pensad la apuesta', sub: `Pista: ${clue}`, team: team.get(p.id) });
      const full = () => { const h = on(mates); if (!h.length || h.every((p) => ready.has(p.id))) g.cur?.end(); }; let moved = false;
      await g.live({
        ms: 45000, hz: 12, presence: full,
        tick: () => { if (moved) { moved = false; view.x = Math.round(mean() * 10) / 10; g.tvRt({ k: 'needle', x: view.x }); for (const p of mates) g.padRt(p, { k: 'needle', x: view.x }); } },
        input: (p, v) => { if (!mates.includes(p)) return; if (Number.isFinite(v?.x)) { at.set(p.id, clamp(v.x, 0, 100)); moved = true; } if (v?.ok) { ready.add(p.id); if (!at.has(p.id)) at.set(p.id, 50); full(); } },
      });
      const x = mean(), foes = on(crew[1 - t]);
      let bet = new Map();
      if (foes.length) bet = await g.ask({ ms: 14000, who: foes, tv: { ...view, x, bet: true }, pad: { type: 'choice', title: `«${clue}». La diana está…`, team: 1 - t, options: [{ id: 'L', label: `Más hacia «${a}»` }, { id: 'R', label: `Más hacia «${b}»` }] }, check: (p, v) => ['L', 'R'].includes(v) && { v }, others: { type: 'wait', title: 'Aguja clavada', sub: 'El rival está apostando' } });
      const d = Math.abs(x - target), pts = waveScore(d), side = target < x ? 'L' : 'R', c = { L: 0, R: 0 }; for (const v of bet.values()) c[v.v]++;
      const steal = pts < 4 && c.L !== c.R && (c.L > c.R ? 'L' : 'R') === side ? 1 : 0;
      score[t] += pts; score[1 - t] += steal;
      for (const p of crew[t]) g.award(p, pts * 150); if (steal) for (const p of crew[1 - t]) g.award(p, 150);
      if (pts === 4) g.medal(id, 'Telepatía', `Diana con «${clue}»`, 'wave');
      await g.show({ ...view, x, score, target, pts, steal, over: true }, 6000, (p) => { const mine = team.get(p.id) === t, n = mine ? pts : steal; return { type: 'wait', title: n ? `+${n}` : 'Cero', sub: mine ? ['Cada uno en su planeta', '', 'Os vais entendiendo', '¡Muy cerca!', '¡Telepatía!'][pts] : steal ? 'Apuesta ganada' : 'Apuesta perdida', ok: n > 0, team: team.get(p.id) }; });
    }
    await closeTeams(g, T, score);
  },
};

// ---------- duelo de pinceles ----------
export const sketch = {
  id: 'sketch', name: 'Duelo de pinceles', min: 4, tag: 'Equipos',
  pitch: 'Dos dibujan lo mismo a la vez. Gana el equipo que antes lo adivine.',
  how: ['Una persona de cada equipo dibuja la misma palabra a la vez.', 'Los dos dibujos salen en la tele. Escribe qué es en tu móvil.', 'Punto para el primer equipo que acierte. Copiar del rival está permitido.'],
  async run(g) {
    const T = await openTeams(g, 'Turnaos el pincel'), { team, crew } = T, score = [0, 0], n = g.len(3, 5, 8), words = g.deal('draw', g.kids ? DRAW_KIDS : DRAW, n);
    for (const [r, word] of words.entries()) {
      g.round = [r + 1, n]; const here = crew.map(on); if (here.some((h) => h.length < 2)) { await g.wait(200); continue; }
      const artists = here.map((h) => h[r % h.length]), target = norm(word), ms = 75000;
      const sheets = artists.map((_, b) => sketchpad((m) => g.tvRt({ ...m, b })));
      const view = { type: 'sketch', artists: artists.map((p) => p.id), strokes: sheets.map((s) => s.strokes), feed: [], score, size: word.length };
      await g.show({ type: 'big', title: 'Pinceles listos', sub: `Dibujan ${artists[0].name} y ${artists[1].name}`, ids: view.artists }, 2600, (p) => ({ type: 'wait', title: artists.includes(p) ? 'Te toca dibujar' : 'Te toca adivinar', sub: 'Prepárate', team: team.get(p.id) }));
      g.tv(view, ms); let win = null;
      for (const p of g.active) { const b = artists.indexOf(p); g.pad(p, b >= 0 ? { type: 'draw', word, inks: INKS, strokes: sheets[b].strokes, team: b } : { type: 'guess', title: '¿Qué dibujan?', max: 30, team: team.get(p.id) }, ms); }
      await g.live({
        ms, hz: 2, presence: () => { if (artists.every((p) => p.gone)) g.cur?.end(); }, tick: () => !!win,
        input: (p, v) => {
          const b = artists.indexOf(p); if (b >= 0) return sheets[b].input(v);
          if (typeof v !== 'string' || win) return; const w = norm(v.slice(0, 30)); if (!w) return;
          if (w === target) { win = p; return g.cur?.end(); }
          const m = { id: p.id, text: v.slice(0, 30) }; view.feed.push(m); g.tvRt({ k: 'feed', m }); g.padRt(p, { k: 'miss' });
        },
      });
      const t = win ? team.get(win.id) : -1;
      if (win) { score[t]++; for (const p of crew[t]) g.award(p, p === win ? 400 : p === artists[t] ? 350 : 200); }
      await g.show({ ...view, score, word, win: t, by: win?.id, over: true }, 4800, (p) => ({ type: 'wait', title: word, sub: win ? `Lo adivinó ${win.name}` : 'No lo ha visto nadie', ok: team.get(p.id) === t, team: team.get(p.id) }));
    }
    await closeTeams(g, T, score);
  },
};

// ---------- regata ----------
export const boats = {
  id: 'boats', name: 'Regata', min: 2, tag: 'Equipos', kids: true,
  pitch: 'Remad a la vez o daréis vueltas. Se permite gritar.',
  how: ['Cada equipo va en una barca y cada móvil es un remo.', 'Tocad todos a la vez: cuanto más juntos, más avanza.', 'Si cada uno va a su aire, no os movéis. Marcad el ritmo en voz alta.'],
  async run(g) {
    const n = g.len(2, 3, 5), goal = 34, sync = new Map(g.players.map((p) => [p.id, [0, 0]]));
    for (let r = 0; r < n; r++) {
      if (g.active.length < 2) return;
      g.round = [r + 1, n]; const team = teamsOf(g), size = [0, 0], x = [0, 0]; for (const t of team.values()) size[t]++;
      const pad = (p) => ({ type: 'tap', label: 'Rema', art: 'oar', team: team.get(p.id) }), view = { type: 'boats', teams: Object.fromEntries(team), x, goal };
      await g.countdown(view, pad); g.pads(pad); g.tv(view, 60000);
      let time = 0; const cur = [null, null], lock = [0, 0];
      const pull = (t) => {
        const c = cur[t]; cur[t] = null; lock[t] = time + 0.22; const live = g.active.filter((p) => team.get(p.id) === t), q = Math.min(1, c.ids.size / Math.max(1, live.length));
        x[t] = Math.min(goal, x[t] + q ** 1.6); for (const p of live) { const s = sync.get(p.id); s[1]++; if (c.ids.has(p.id)) s[0]++; g.padRt(p, { k: 'sync', q, me: c.ids.has(p.id) }); }
        g.tvRt({ k: 'row', b: t, x: x[t], q: Math.round(q * 100) / 100, ids: [...c.ids] });
      };
      await g.live({
        ms: 60000, hz: 30,
        input: (p, v) => { const t = team.get(p.id); if (v !== 'tap' || t == null || time < lock[t] || x[t] >= goal) return; (cur[t] ||= { t: time, ids: new Set() }).ids.add(p.id); if (cur[t].ids.size >= on(g.active.filter((q) => team.get(q.id) === t)).length) pull(t); },
        tick: (dt) => { time += dt; for (const t of [0, 1]) if (cur[t] && time - cur[t].t > 0.3) pull(t); return x[0] >= goal || x[1] >= goal; },
      });
      const win = x[0] === x[1] ? -1 : x[0] > x[1] ? 0 : 1; sideWon(g, win);
      for (const p of g.active) if (team.has(p.id) && sync.get(p.id)[0]) g.award(p, win < 0 ? 500 : team.get(p.id) === win ? 1000 : 250);
      await g.show({ ...view, win }, 3500, (p) => ({ type: 'wait', title: win < 0 ? 'Empate' : team.get(p.id) === win ? '¡A la meta!' : 'Habéis hecho agua', sub: 'Mira la tele', ok: team.get(p.id) === win, bad: win >= 0 && team.get(p.id) !== win }));
      await g.board(3500);
    }
    const l = g.active.filter((p) => sync.get(p.id)?.[1] > 10).map((p) => [p, sync.get(p.id)[0] / sync.get(p.id)[1]]).sort((a, b) => b[1] - a[1]);
    if (l.length > 1) { g.medal(l[0][0], 'Metrónomo', `Al compás el ${Math.round(l[0][1] * 100)} % de las veces`, 'oar'); if (l.at(-1)[1] < 0.6) g.medal(l.at(-1)[0], 'Oído de corcho', 'Remando a su bola', 'oar'); }
  },
};
