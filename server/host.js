// El presentador: mira lo que pasa en la partida y lo comenta llamando a cada cual por su nombre.
// Con ElevenLabs la voz se graba al momento; sin él, habla la síntesis del navegador de la tele.
import { randomInt } from 'node:crypto';
import { LINES } from './content/host.js';
import { cut, split } from './pieces.js';
import TRIVIA from './content/trivia.js';
import ESTIMATE from './content/estimate.js';
import { SURVEY } from './content/teams.js';

const pick = (l) => l[randomInt(l.length)];
const QUESTIONS = new Set([...TRIVIA, ...ESTIMATE, ...SURVEY].map((q) => q[0])); // sin nombres de nadie, aunque alguien se llame Luna
const WAIT = 2500; // (la gratuita pide algo más en `wait`) si la voz tarda más, la frase sale sin ella: un chiste tarde no es un chiste

export class Host {
  constructor(room, voice) { this.room = room; this.voice = voice; // lo que hay detrás puede cambiar en marcha
    this.until = 0; this.recent = []; this.last = {}; this.hits = []; }
  get on() { return this.room.opts.host && !!this.room.tv; }
  name(id) { return this.room.players.find((p) => p.id === id)?.name; }

  /** Elige una frase de `kind`. `prio` 2 se pone en cola; el resto se calla si ya está hablando. */
  say(kind, vars = {}, prio = 1) {
    if (!this.on || (prio < 2 && Date.now() < this.until)) return;
    const kids = this.room.opts.kids, need = (t) => [...t.matchAll(/\{(\w)\}/g)].every((m) => vars[m[1]]);
    const all = LINES[kind].filter((t) => need(t) && !(kids && t[0] === '!')), fresh = all.filter((t) => !this.recent.includes(t));
    if (!all.length) return;
    const t = pick(fresh.length ? fresh : all); this.recent = [t, ...this.recent].slice(0, 40);
    return this.speak(t.replace(/^!/, '').replace(/\{(\w)\}/g, (_, k) => vars[k]), { prio, pieces: /\{/.test(t) ? cut(t, vars) : null });
  }
  /** `quiet`: el texto ya está en pantalla, no hace falta el bocadillo. `view`: solo vale mientras siga esa pantalla. */
  async speak(text, { prio = 1, quiet, view, pieces } = {}) {
    if (!this.on || (prio < 2 && Date.now() < this.until)) return;
    this.until = Math.max(Date.now(), prio > 1 ? this.until : 0) + (1800 + text.length * 62) / this.room.speed;
    let clips = null; if (pieces === undefined && !QUESTIONS.has(text)) pieces = split(text, this.room.players.map((p) => p.name));
    if (this.voice && this.room.audible && this.room.opts.sound) clips = await Promise.race([this.voice.say(text, pieces), new Promise((r) => { setTimeout(r, this.voice.wait || WAIT, null).unref(); })]);
    if (!this.on || (view && this.room.tvView !== view)) return;
    this.room.tv.send({ t: 'say', text, clips: clips ? clips.map((c) => ({ u: `/audio/${c.file}`, g: c.gap })) : undefined, quiet, queue: prio > 1 || undefined });
  }
  /** Como mucho una de cada `n` veces. */
  maybe(n, ...a) { if (randomInt(n) === 0) this.say(...a); }

  // ---------- lo que ve ----------
  view(v) {
    if (!this.on) return;
    const N = (id) => this.name(id), ids = this.room.stage?.active.map((p) => p.id) || [];
    const once = (key) => { if (this.last[v.type] === key) return false; this.last[v.type] = key; return true; };
    if (v.type === 'intro') {
      const d = this.room.stage.def; this.last = {}; this.speak(`¡${d.name.replace(/[¡!]/g, '')}! ${d.pitch}`, { prio: 2, quiet: true, view: v });
      if (ids.length > 1 && randomInt(2)) this.say('eye', { a: N(pick(ids)) }, 2);
    } else if (v.type === 'teams') {
      if (v.win == null) this.say('teams');
      else if (v.win >= 0) { const of = (t) => pick(Object.keys(v.teams).filter((id) => v.teams[id] === t)); this.say('teamwin', { t: ['Sol', 'Luna'][v.win], a: N(of(v.win)), b: N(of(1 - v.win)) }, 2); }
    } else if (v.type === 'quiz') this.quiz(v, N, once);
    else if (v.type === 'numbers' && v.answers.length > 1 && once(v.text)) {
      const l = v.answers; if (randomInt(2)) this.say('close', { a: N(l[0].id) }); else this.say('far', { a: N(l.at(-1).id) });
    } else if (v.type === 'board') { if (v.say) this.speak(`${v.say}.`.replace(/([?!])\.$/, '$1'), { quiet: true }); }
    else if (v.type === 'awards') { this.say('gala', {}, 2); for (const m of v.list) this.say('award', { t: m.title, a: N(m.id) }, 2); }
    else if (v.type === 'boggled') { const t = [...v.tops].sort((a, b) => b.word.length - a.word.length)[0]; if (t?.word.length > 4) this.say('word', { a: N(t.id) }); }
    else if (v.type === 'heist' && v.over) { const p = v.plays?.filter((x) => x.text); if (p?.length) this.speak(pick(p).text); }
    else if (v.type === 'penalty' && v.over) this.say(v.over.goal ? 'goal' : 'save', { a: N(v.kicker), b: N(v.keeper) }, 2);
    else if (['turn', 'guessing', 'draw'].includes(v.type) && v.id && !v.over && once(v.id + (v.round || ''))) this.say('turn', { a: N(v.id) });
  }
  quiz(v, N, once) {
    const r = v.reveal;
    if (!r) { if (v.timer && !v.big && once(v.text)) this.speak(v.text.replace(/_{3}/g, 'bip'), { prio: 1, quiet: true, view: v }); return; }
    if (!r.correct.length) return;
    const right = r.correct.flatMap((o) => r.picks[o] || []), wrong = Object.entries(r.picks).filter(([o]) => !r.correct.includes(o)).flatMap((e) => e[1]), n = right.length + wrong.length;
    const by = (o) => r.authors?.[o]?.find((id) => N(id));
    if (N(r.correct[0])) return this.say('voted', { a: N(r.correct[0]) });
    if (by(r.correct[0])) return this.say('best', { a: N(by(r.correct[0])) });
    const lie = Object.keys(r.picks).find((o) => by(o) && r.picks[o].length); if (lie) return this.say('fooled', { a: N(by(lie)), b: N(pick(r.picks[lie])) });
    if (r.team || n < 2) return;
    if (!right.length) this.say('none'); else if (n > 2 && right.length === 1) this.say('only', { a: N(right[0]) });
    else if (n > 2 && wrong.length === 1) this.say('flop', { a: N(wrong[0]) }); else if (!wrong.length) this.maybe(2, 'all'); else this.maybe(2, 'ok', { a: N(pick(right)) });
  }
  /** Mensajes en directo: jugarretas del Boggle y pillados en el escondite. */
  rt(m) {
    if (m.k === 'ev' && m.e.p !== 'word') this.speak(m.e.text, { quiet: true });
    if (m.k === 'caught' && m.ids.length) this.say('caught', { a: this.name(pick(m.ids)) });
    if (m.k === 'rush') this.say('rush', {}, 2);
    if (m.k === 'goal' && m.by) this.say('goal', { a: this.name(m.by) });
  }
  out(p) { this.maybe(2, 'out', { a: p.name }); }
  late(p) { if (this.room.tvView?.type !== 'listen') this.say('late', { a: p.name }); }
  /** Deja el nombre grabado en cuanto se sabe, para que la primera frase no llegue tarde. */
  learn(p) { if (this.on && this.voice && this.room.audible && this.room.opts.sound) this.voice.learn(p.name, this.room.opts.kids); }
  join(p) { this.learn(p); this.say('join', { a: p.name }, 2); }
  thrown(a, b) {
    const now = Date.now(); this.hits = this.hits.filter((x) => now - x.at < 9000).concat({ at: now, to: b.id });
    if (this.hits.filter((x) => x.to === b.id).length >= 3) { this.hits = []; this.say('mob', { a: a.name, b: b.name }); }
  }
  final(v) {
    const N = (id) => this.name(id), l = v.champions || v.ranking; if (!l.length) return;
    if (l.length === 1) this.say('solo', { a: N(l[0].id) }, 2); else if (v.champions) this.say('champ', { a: N(l[0].id) }, 2);
    else if (l[0].score > 0) this.say('win', { a: N(l[0].id), b: N(l.at(-1).id) }, 2);
  }
}
/** Frases que no dependen de los jugadores: se pueden dejar grabadas de antemano. */
export const FIXED = Object.values(LINES).flat().filter((t) => !/\{/.test(t)).map((t) => t.replace(/^!/, ''));
