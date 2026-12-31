// El presentador: mira lo que pasa en la partida y lo comenta llamando a cada cual por su nombre.
// Con ElevenLabs la voz se graba al momento; sin él, habla la síntesis del navegador de la tele.
import { randomInt } from 'node:crypto';
import { LINES } from './content/host.js';
import { GUIDE } from './content/guide.js';
import { BANTER } from './content/banter.js';
import { CALLS } from './content/bingo.js';
import { cut, plain, split } from './pieces.js';
import { aloud, QUESTIONS, solution, SOLUTIONS } from './content/spoken.js';

const long = (t) => 800 + plain(t).length * 66 + (t.split('|').length - 1) * 400 + (/</.test(t) ? 500 : 0); // lo que se tarda en decirlo, en ms
const pick = (l) => l[randomInt(l.length)];
const HUSH = new Set(['intro', 'listen', 'clip', 'karaoke', 'pulse', 'awards']); // aquí hay que escuchar, o ya habla él
const hush = (v) => v.hush || (HUSH.has(v.type) && v.state !== 'end') || (v.type === 'simon' && v.play);
const CALM = new Set(['angle', 'safes', 'quiz', 'match', 'paper2', 'order', 'zoom', 'cross', 'soup', 'hidden', 'letters', 'tutti', 'panel', 'codes', 'survey', 'wave', 'pairs', 'boggle', 'clue']); // se piensa más que se corre
/** Lo que hace falta decir aunque se acaben las frases: se repite la que haga más que no se oye. El resto, antes callar que cansar. */
const NEEDED = new Set(['bfalse', 'bswap', 'bbox', 'brace', 'bparity', 'bgold', 'girls', 'boys', 'sidetie', 'nightg', 'nightb', 'nighttie', 'pairwin', 'duowin', 'duotie', 'mode_free', 'mode_sexes', 'mode_pairs', 'mode_duo', 'sfirst', 'slead', 'shold', 'stie', 'sclimb', 'sfall', 'srun', 'snear', 'smid', 'b_gift', 'b_steal', 'b_bet', 'b_chest', 'b_wheel', 'b_tax', 'b_last', 'b_grab', 'b_pull', 'b_flip', 'b_pact', 'b_heist', 'bwin', 'blose', 'bmutual', 'bcaught', 'btraitor', 'bmeh', 'record', 'hello', 'turn', 'win', 'champ', 'teamwin', 'award', 'gala', 'goal', 'save', 'out', 'rush']);
/** La cara que pone según lo que cuenta. */
const FEEL = Object.fromEntries(Object.entries({
  joy: 'bgold brace linea unlock join newbie go ok back hello rush doubled goal quick swift first live gift heat b_gift b_chest b_wheel bmutual', clap: 'bingo girls boys pairwin duowin record bwin all best gala award win champ teamwin solo clap roster word sweep unison', laugh: 'bfalse bswap chair bcaught flop fooled far robbed bounced storm funny mob slast sfall', shock: 'bnear only close save caught quickall newlead drama sclimb slead streak btraitor',
  sad: 'blose none out cold flat', sly: 'bhello bbox bquiet bparity bsleep dj mode_free mode_sexes mode_pairs mode_duo nightg nightb pairlast b_steal b_heist b_pact b_last b_tax eye voted hexed armed robin giftlast king lead runaway chat smid srun shold confess', think: 'sidetie nighttie duotie think ask tight stie snear', bored: 'bmeh late hurry', point: 'b_grab b_pull b_bet b_flip turn rally last round sfirst',
}).flatMap(([m, l]) => l.split(' ').map((k) => [k, m])));
const mien = (t) => (/<laugh>/.test(t) ? 'laugh' : /<sigh>/.test(t) ? 'sad' : null), guess = (t) => mien(t) || (/\?/.test(t) ? 'think' : /¡/.test(t) ? 'joy' : pick(['smile', 'sly', 'smile']));
const REST = 20 * 3600000; // una broma no vuelve en toda la sesión
/** La explicación hablada: el objetivo, los pasos y los puntos. */
export const lesson = (d) => [`${title(d)} | ${GUIDE[d.id][0]}`, d.how.join(' | '), GUIDE[d.id][2]];
export const title = (d) => `¡${d.name.replace(/[¡!]/g, '')}!`;
const WAIT = 2500; // (la gratuita pide algo más en `wait`) si la voz tarda más, la frase sale sin ella: un chiste tarde no es un chiste

export class Host {
  constructor(room, voice) { this.room = room; this.voice = voice; // lo que hay detrás puede cambiar en marcha
    this.until = 0; this.told = room.hub?.told || new Map(); this.last = {}; this.hits = []; this.rest = 5000; }
  get on() { return this.room.opts.host && !!this.room.tv; }
  name(id) { return this.room.players.find((p) => p.id === id)?.name; }

  get heard() { return !!(this.voice && this.room.audible && this.room.opts.sound); }
  fill(t, vars) { return t.replace(/^!/, '').replace(/\{(\w)\}/g, (_, k) => vars[k]); }
  /** Las que aún no se han oído hoy. Lo recuerda el servidor, no la sala: abrir otra no las trae de vuelta. */
  fresh(l, needed) {
    const at = (t) => this.told.get(t) || 0, now = Date.now(), f = l.filter((t) => now - at(t) > REST); if (f.length || !needed) return f;
    return [...l].sort((a, b) => at(a) - at(b)).slice(0, Math.ceil(l.length / 3));
  }
  /** A quién nombrar: a quien menos se haya oído, para que salga todo el mundo. */
  who(l) { const c = this.called ||= new Map(), n = (id) => c.get(id) || 0, min = Math.min(...l.map(n)); return pick(l.filter((id) => n(id) === min)); }
  note(t) { this.told.set(t, Date.now()); this.room.hub?.remember?.(); }
  /** Elige una frase de `kind`; si el servidor va lento, una de las que ya están grabadas. `prio` 2 se pone en cola; el resto se calla si ya está hablando. */
  say(kind, vars = {}, prio = 1) {
    if (!this.on || (prio < 2 && Date.now() < this.until)) return;
    const kids = this.room.opts.kids, need = (t) => [...t.matchAll(/\{(\w)\}/g)].every((m) => vars[m[1]]);
    const all = LINES[kind].filter((t) => need(t) && !(kids && t[0] === '!')), quick = this.heard ? all.filter((t) => this.voice.soon?.(this.fill(t, vars)) ?? true) : all;
    if (!all.length) return;
    const l = this.fresh(quick.length ? quick : all, NEEDED.has(kind)); if (!l.length) return;
    // Mejor con nombre que sin él, si se puede: se habla con personas, no con una sala vacía.
    const near = l.filter((x) => /\{/.test(x)), t = pick(near.length && randomInt(3) ? near : l); this.note(t);
    for (const [k, v] of Object.entries(vars)) if (t.includes(`{${k}}`)) { const q = this.room.players.find((x) => x.name === v); if (q) { this.called ||= new Map(); this.called.set(q.id, (this.called.get(q.id) || 0) + 1); } }
    return this.speak(this.fill(t, vars), { prio, mood: mien(t) || FEEL[kind], to: Object.entries(vars).filter(([k]) => t.includes(`{${k}}`)).map(([, v]) => this.room.players.find((x) => x.name === v)?.id).find(Boolean), spare: kind, pieces: /\{/.test(t) ? cut(t, vars) : null });
  }
  /** `quiet`: el texto ya está en pantalla, no hace falta el bocadillo. `view`: solo vale mientras siga esa pantalla.
   *  `spare`: de dónde sacar otra frase, ya grabada, si esta no llega a tiempo. */
  async speak(text, { prio = 1, quiet, view, pieces, spare, vars, mood, to } = {}) {
    if (!this.on || (prio < 2 && Date.now() < this.until)) return;
    if (spare && vars && this.heard && this.voice.soon && !this.voice.soon(text)) { this.voice.prepare?.(text); return this.say(spare, vars, prio); } // para la próxima ya estará
    this.until = Math.max(Date.now(), prio > 1 ? this.until : 0) + long(text) / this.room.speed;
    mood ||= guess(text); let clips = null; if (pieces === undefined && !QUESTIONS.has(text)) pieces = split(text, this.room.players.map((p) => p.name));
    if (this.heard) clips = await Promise.race([this.voice.say(text, pieces), new Promise((r) => { setTimeout(r, this.voice.wait || WAIT, null).unref(); })]);
    if (!this.on || (view && this.room.tvView !== view)) return;
    if (!clips && spare && this.heard) { // no ha llegado: mejor otra frase que un silencio
      const l = this.fresh(LINES[spare].filter((x) => !/\{/.test(x) && !(this.room.opts.kids && x[0] === '!') && this.voice.has?.(this.fill(x, {}))), NEEDED.has(spare));
      if (l.length) { const t = pick(l); this.note(t); text = this.fill(t, {}); quiet = false; mood = mien(t) || FEEL[spare]; to = undefined; clips = await this.voice.say(text, null); if (!this.on || (view && this.room.tvView !== view)) return; }
    }
    if (!clips && this.heard && this.voice.steady) { this.until = Date.now(); return; } // con voz propia, un bocadillo mudo sobra
    this.until = Math.max(this.until, Date.now() + long(text) / this.room.speed);
    this.room.tv.send({ t: 'say', text: plain(text), mood, to, clips: clips ? clips.map((c) => ({ u: `/audio/${c.file}`, g: c.gap })) : undefined, quiet, queue: prio > 1 || undefined });
  }

  /** Cuánto alargar la entrada para pasar lista a quien aún no se ha presentado. */
  extra() {
    const seen = this.met ||= new Set(), all = this.room.stage.active, l = this.on && this.heard && all.length > 1 ? all.filter((p) => !seen.has(p.id) && (this.voice.has?.(`¡${p.name}!`) ?? true)) : [];
    this.arrived = l.map((p) => p.id); l.forEach((p) => seen.add(p.id)); return l.length ? 3500 + l.length * 950 : 0;
  }
  /** «Con nosotros, esta noche… ¡Ana! ¡Luis!»: cada nombre es una grabación suelta, como quien pasa lista. */
  async roster(ids, v) {
    const N = (id) => `¡${this.name(id)}!`, fix = (k) => { const l = this.fresh(LINES[k].filter((t) => !/\{/.test(t)), true), t = pick(l); this.note(t); return t; }, parts = [fix('roster'), ...ids.map(N), fix('clap')];
    const got = await Promise.all(parts.map((t) => this.voice.say(t, null))); if (!this.on || this.room.tvView !== v) return;
    const clips = got.filter(Boolean).flat(); if (clips.length) this.room.tv.send({ t: 'say', text: parts.map(plain).join(' '), clips: clips.map((c) => ({ u: `/audio/${c.file}`, g: 0.12 })), mood: 'clap', quiet: true, queue: true, ids });
    this.until = Math.max(this.until, Date.now()) + (3500 + ids.length * 950) / this.room.speed;
  }
  /** Una jugarreta: lo cuenta en caliente. */
  item(r, a) { this.say(r.blocked ? 'bounced' : { steal: 'robbed', robin: 'robin', storm: 'storm', ice: 'hexed', ink: 'hexed' }[r.k] || 'armed', { a: a.name }, 2); }

  // ---------- lo que ve ----------
  view(v) {
    if (!this.on || v.type === 'between') return; // las rondas sorpresa las cuenta quien las dirige
    const N = (id) => this.name(id), ids = this.room.stage?.active.map((p) => p.id) || [];
    const once = (key) => { if (this.last[v.type] === key) return false; this.last[v.type] = key; return true; };
    const round = v.round || [0, 0], fresh = v.type !== 'intro' && this.at !== round.join();
    if (fresh) this.at = round.join();
    if (v.type === 'intro') {
      const d = this.room.stage.def; this.until = 0; // la tele corta lo que viniera de antes
      if (v.page) { this.speak(lesson(d)[v.page], { prio: 2, quiet: true, view: v, pieces: null }); return; }
      this.at = null; this.last = {}; const key = `juego ${d.id}`, first = v.short && this.fresh([key]).length; if (v.short) this.note(key); // el resumen lleva gancho la primera vez; luego, el título basta
      this.speak(!v.short ? lesson(d)[0] : first ? `${title(d)} | ${d.pitch}` : title(d), { prio: 2, quiet: true, view: v, pieces: null });
      this.run = {}; this.top = null; const king = ids.includes(this.room.king) && N(this.room.king);
      if (this.arrived?.length) { if (this.arrived.length > 1) this.roster(this.arrived, v); else this.say('newbie', { a: N(this.arrived[0]) }, 2); return; }
      if (v.short && ids.length > 1 && randomInt(3)) this.say(king && randomInt(2) ? 'king' : 'eye', { a: king || N(this.who(ids)) }, 2);
    } else if (v.type === 'teams') {
      if (v.win == null) this.say('teams');
      else if (v.win >= 0 && this.crew(v)) { /* con bandos o parejas, lo cuenta a su manera */ } else if (v.win >= 0) { const of = (t) => pick(Object.keys(v.teams).filter((id) => v.teams[id] === t)); this.say('teamwin', { t: ['Sol', 'Luna'][v.win], a: N(of(v.win)), b: N(of(1 - v.win)) }, 2); }
    } else if (v.type === 'quiz') this.quiz(v, N, once);
    else if (v.read && once(v.read)) this.speak(aloud(v.read), { prio: 2, quiet: true, view: v });
    else if (v.type === 'faceoff') { const r = v.reveal; if (r) this.say(v.sweep ? 'sweep' : r.correct.length === 1 ? 'best' : 'drama', { a: N(r.authors[r.correct[0]]?.[0]) }, 2); }
    else if (v.type === 'verdict') this.say({ 'Por unanimidad': 'unison', 'Y lo reconoce': 'confess' }[v.stamp] || 'voted', { a: N(v.ids[0]) }, 2);
    else if (v.type === 'numbers' && v.answers.length > 1 && once(v.text)) {
      const l = v.answers; if (randomInt(2)) this.say('close', { a: N(l[0].id) }, 2); else this.say('far', { a: N(l.at(-1).id) }, 2);
    } else if (v.type === 'board') this.board(v, N);
    else if (v.type === 'awards') { this.say('gala', {}, 2); for (const m of v.list) this.say('award', { t: m.title, a: N(m.id) }, 2); }
    else if (v.type === 'boggled') { const t = [...v.tops].sort((a, b) => b.word.length - a.word.length)[0]; if (t?.word.length > 4) this.say('word', { a: N(t.id) }); }
    else if (v.type === 'heist' && v.over) { const p = v.plays?.filter((x) => x.text); if (p?.length) this.speak(pick(p).text, { spare: 'drama', vars: {} }); }
    else if (v.type === 'penalty' && v.over) this.say(v.over.goal ? 'goal' : 'save', { a: N(v.kicker), b: N(v.keeper) }, 2);
    else if (['turn', 'guessing', 'draw'].includes(v.type) && v.id && !v.over && once(v.id + (v.round || ''))) this.say('turn', { a: N(v.id) });
    else if (v.type === 'listen' && v.reveal && !v.fast?.length) { if (once('nadie' + round)) this.say('none'); }
    else if (hush(v)) return;
    else if (v.type === 'simon' && v.all) { if (v.good.length) this.say('ok', { a: N(this.who(v.good)) }); else this.say('none'); }
    else if (v.type === 'pulse') { if (once('fin' + round)) this.say('done'); }
    else if ((v.over || v.win != null) && v.type !== 'penalty') { if (once('fin' + round)) this.say('done'); }
    else if (fresh && !v.count && (round[0] < 2 || round[0] === round[1] || randomInt(2))) this.say(round[0] > 1 ? (round[0] === round[1] ? 'last' : 'round') : 'go');
  }
  /** Un vistazo por segundo: si lleva un rato sin decir nada, anima a quien juega. */
  idle() {
    const v = this.room.tvView, now = Date.now(); if (!this.on || !v || hush(v) || now < this.until + this.rest / this.room.speed) return;
    this.rest = 6000 + randomInt(7000); // sin compás fijo, que si no cansa
    const left = (v.need || []).filter((id) => !v.done?.includes(id)), asking = v.need && v.timer && !v.reveal, ids = this.room.stage?.active.filter((p) => p.connected).map((p) => p.id) || [];
    const t = v.timer, rest = t && t.ends - now, real = 1 / this.room.speed;
    if (asking && left.length && t.total > 14000 * real && rest < 7000 * real) { if (this.warned !== v && rest > 3000 * real) { this.warned = v; this.say('hurry'); } return; }
    const own = this.fresh(BANTER[this.room.stage?.def.id] || []).filter((t) => !this.heard || (this.voice.soon?.(t) ?? true));
    if (own.length && randomInt(3)) { const t = pick(own); this.note(t); this.speak(t, { pieces: null }); return; }
    const who = asking ? left : ids; this.say(asking ? 'think' : v.timer && !CALM.has(v.type) ? 'live' : v.timer && CALM.has(v.type) && randomInt(2) ? 'think' : 'chat', { a: who.length && ids.length > 1 ? this.name(this.who(who)) : null });
  }
  /** El marcador se cuenta según lo que haya cambiado, no leyendo números. */
  board(v, N) {
    const [a, b] = v.rows, was = this.top; if (!a?.score || !b) return;
    this.top = a.id; const kind = was && was !== a.id ? 'newlead' : a.score - b.score < 150 ? 'tight' : a.score > b.score * 1.6 ? 'runaway' : 'lead';
    this.say(kind, { a: N(a.id) }, 2);
    // Una cosa más, y no siempre: un regalo que anunciar o una palabra para quien va detrás.
    const last = v.rows.at(-1), g = v.gifts?.find((x) => x.why === 'last'), star = v.gifts?.find((x) => x.why === 'star');
    if (g && randomInt(3)) this.say('giftlast', { a: N(g.id) }, 2); else if (star && randomInt(2)) this.say('gift', { a: N(star.id) }, 2); else if (last.score < a.score && v.rows.length > 2 && randomInt(2)) this.say('rally', { a: N(last.id) }, 2);
  }
  /** Rachas: devuelve a quién hay que nombrar, y por qué. */
  runs(right, wrong) {
    let out = null; const run = this.run ||= {};
    for (const id of wrong) { run[id] = Math.min(0, run[id] || 0) - 1; if (run[id] === -3) out ||= ['cold', id]; }
    for (const id of right) { const was = run[id] || 0; run[id] = Math.max(0, was) + 1; if (was <= -3) out = ['back', id]; else if (run[id] === 3 || run[id] === 6) out = ['streak', id]; }
    return out;
  }
  quiz(v, N, once) {
    const r = v.reveal;
    if (!r && v.mute) return;
    if (!r) { if (v.timer && once(v.text)) { this.asked = Date.now(); if (v.big) this.say('ask'); else this.speak(aloud(v.text), { prio: this.until - Date.now() < 3000 ? 2 : 1, quiet: true, view: v, spare: 'ask', vars: {} }); } return; }
    if (!r.correct.length) return this.say('drama');
    const right = r.correct.flatMap((o) => r.picks[o] || []), wrong = Object.entries(r.picks).filter(([o]) => !r.correct.includes(o)).flatMap((e) => e[1]), n = right.length + wrong.length;
    const by = (o) => r.authors?.[o]?.find((id) => N(id));
    const good = r.correct.length === 1 && v.options?.find((o) => o.id === r.correct[0]), sol = good && solution(good.label);
    if (sol && SOLUTIONS.has(sol)) { this.speak(sol, { prio: 2, quiet: true, view: v }); if (randomInt(2)) return n > 1 && !r.team ? ((x) => x && this.say(x[0], { a: N(x[1]) }, 2))(this.runs(right, wrong)) : undefined; } // la solución siempre; la coletilla, a ratos
    if (N(r.correct[0])) return this.say('voted', { a: N(r.correct[0]) });
    if (by(r.correct[0])) return this.say('best', { a: N(by(r.correct[0])) });
    const lie = Object.keys(r.picks).find((o) => by(o) && r.picks[o].length); if (lie) return this.say('fooled', { a: N(by(lie)), b: N(pick(r.picks[lie])) });
    const run = !r.team && this.runs(right, wrong);
    if (!run && n > 2 && Date.now() - this.asked < 4500 / this.room.speed && !randomInt(3)) return this.say('quickall', {}, 2); if (run && n > 1) return this.say(run[0], { a: N(run[1]) }, 2);
    if (v.swift?.length > 1 && !randomInt(3)) return this.say('swift', { a: N(v.swift[0].id) }, 2);
    if (r.team || n < 2) return this.say(right.length ? 'ok' : 'none', right.length ? { a: N(right[0]) } : {}, 2);
    if (!right.length) this.say('none', {}, 2); else if (n > 2 && right.length === 1) this.say('only', { a: N(right[0]) }, 2);
    else if (n > 2 && wrong.length === 1) this.say('flop', { a: N(wrong[0]) }, 2); else if (!wrong.length) this.say('all', {}, 2); else this.say('ok', { a: N(this.who(right)) }, 2);
  }
  /** Mensajes en directo: jugarretas del Boggle y pillados en el escondite. */
  rt(m) {
    if (m.k === 'ev' && m.e.p !== 'word') this.speak(m.e.text, { quiet: true, spare: 'drama', vars: {} });
    if (m.k === 'caught' && m.ids.length) this.say('caught', { a: this.name(pick(m.ids)) });
    if (m.k === 'laughs' && m.of) { const f = m.n / m.of; if (f >= 0.6 && randomInt(3)) this.say('funny'); else if (!m.n && randomInt(2)) this.say('flat'); } // casi nunca dos seguidas
    if (m.k === 'rush') this.say('rush', {}, 2);
    if (m.k === 'goal' && m.by) this.say('goal', { a: this.name(m.by) });
  }
  out(p) { this.say('out', { a: p.name }); }
  late(p) { const v = this.room.tvView; if (v && !hush(v)) this.say('late', { a: p.name }); }
  /** Deja el nombre grabado en cuanto se sabe, para que la primera frase no llegue tarde. */
  learn(p) { if (this.on && this.voice && this.room.audible && this.room.opts.sound) this.voice.learn(p.name, this.room.opts.kids); }
  join(p) { this.learn(p); this.say('join', { a: p.name }, 2); }
  thrown(a, b) {
    const now = Date.now(); this.hits = this.hits.filter((x) => now - x.at < 9000).concat({ at: now, to: b.id });
    if (this.hits.filter((x) => x.to === b.id).length >= 3) { this.hits = []; this.say('mob', { a: a.name, b: b.name }); }
  }
  crew(v) {
    const n = this.room.names?.[v.win]; if (!n || n === 'Sol' || n === 'Luna') return false; if (n === 'Chicas' || n === 'Chicos') return this.say(n === 'Chicas' ? 'girls' : 'boys', {}, 2), true;
    const l = Object.keys(v.teams).filter((id) => v.teams[id] === v.win); this.say('pairwin', { a: this.name(l[0]), b: this.name(l[1]) }, 2); return true;
  }
  /** Bando contra bando o pareja contra pareja: quién se lleva el juego y cómo va la noche. */
  sides(v) {
    const N = (id) => this.name(id), l = v.rows, w = l.find((r) => r.win), z = [...l].sort((a, b) => a.score - b.score)[0];
    if (v.mode === 'sexes') { this.say(w ? (w === l[0] ? 'girls' : 'boys') : 'sidetie', {}, 2); if (l[0].wins + l[1].wins > 1) this.say(l[0].wins === l[1].wins ? 'nighttie' : l[0].wins > l[1].wins ? 'nightg' : 'nightb', {}, 2); return; }
    if (v.mode === 'duo') return this.say(w ? 'duowin' : 'duotie', w ? { a: N(w.ids[0]), b: N(l.find((r) => r !== w).ids[0]) } : {}, 2);
    this.say(w ? 'pairwin' : 'sidetie', w ? { a: N(w.ids[0]), b: N(w.ids[1]) } : {}, 2); if (l.length > 2 && z !== w && randomInt(2)) this.say('pairlast', { a: N(z.ids[0]), b: N(z.ids[1]) }, 2);
  }
  /** La tabla de la noche: cuenta lo más jugoso que haya pasado en ella, y no lo mismo que la vez anterior. */
  session(v) {
    const N = (id) => this.name(id), l = v.rows, [a, b] = l, jump = (s) => l.map((r, i) => [r, (r.was - i) * s]).sort((x, y) => y[1] - x[1])[0], [up, u] = jump(1), [down, d] = jump(-1), last = l.at(-1);
    this.reign = this.boss === a.id ? (this.reign || 0) + 1 : 1; const old = this.boss; this.boss = a.id;
    const news = v.n === 1 ? [['sfirst', a]] : [a.stars === b.stars && ['stie', a, b], a.stars > b.stars && old && old !== a.id && ['slead', a, l.find((r) => r.id === old)], u > 1 && ['sclimb', up], d > 1 && ['sfall', down], a.stars - b.stars > 5 && ['srun', a], a.stars - b.stars === 1 && ['snear', b, a], this.reign > 2 && a.stars > b.stars && ['shold', a], ['smid', a]].filter(Boolean);
    const [k, x, y] = news.find((n) => n[0] !== this.told1) || news[0]; this.told1 = k; this.say(k, { a: N(x.id), b: y && N(y.id) }, 2);
    if (l.length > 2 && k !== 'sfall' && last.stars < l.at(-2).stars && randomInt(2)) this.say('slast', { a: N(last.id) }, 2);
  }
  final(v) {
    const N = (id) => this.name(id), l = v.champions || v.ranking; if (!l.length) return;
    if (l.length === 1) this.say('solo', { a: N(l[0].id) }, 2); else if (v.champions) this.say('champ', { a: N(l[0].id) }, 2);
    else if (l[0].score > 0) this.say('win', { a: N(l[0].id), b: N(l.at(-1).id) }, 2);
  }
}
/** Frases que no dependen de los jugadores: se pueden dejar grabadas de antemano. */
export const FIXED = [...Object.values(LINES), ...Object.values(BANTER), CALLS].flat().filter((t) => !/\{/.test(t)).map((t) => t.replace(/^!/, ''));
