// El vestuario: personajes, complementos, acabados y celebraciones que cada persona va ganando con los puntos de todas sus noches.
// El orden es el de public/js/avatars.js y public/js/antics.js. Los perfiles se guardan en el servidor con una clave que solo conoce cada móvil.
import fs from 'node:fs';
import path from 'node:path';
import { randomInt } from 'node:crypto';

export const FREE = 18; // los que tiene todo el mundo desde el principio
const WHO = ['Bolo', 'Dado', 'Pico', 'Flor', 'Duende', 'Tuerca', 'Estrella', 'Gota', 'Rombo', 'Trébol', 'Corazón', 'Cápsula', 'Gato', 'Perro', 'Oso', 'Conejo', 'Rana', 'Pollito',
  'Zorro', 'Panda', 'Cerdito', 'Koala', 'Pingüino', 'Búho', 'Mono', 'Abeja', 'Pulpo', 'Tiburón', 'Aguacate', 'Cactus', 'Seta', 'Helado', 'Fantasma', 'Robot', 'Alien', 'Calabaza', 'Dinosaurio', 'León', 'Unicornio', 'Yeti', 'Dragón', 'Ninja',
  'Caracol', 'Tomate', 'Volcán', 'Planeta', 'Trofeo', 'Sol'];
const WEAR = [null, 'Gorra', 'Gorro de fiesta', 'Margarita', 'Lazo', 'Gorro de lana', 'Auriculares', 'Bigote', 'Pajarita', 'Chistera', 'Gafas de sol', 'Sombrero vaquero', 'Gorro de chef', 'Monóculo', 'Sombrero pirata', 'Casco vikingo', 'Aureola', 'Cuernos', 'Gorra con hélice'];
const SKIN = [null, 'Lunares', 'Marinero', 'Estrellas', 'Corazones', 'Arlequín', 'Camuflaje', 'Arcoíris', 'Galaxia', 'Oro'];

const CHEER = ['Saltitos', 'Meneo', 'Palmas', 'Voltereta', 'Peonza', 'Robot', 'La ola', 'Cohete', 'Moonwalk', 'Guitarrazo', 'Reverencia', 'Flexiones', 'Globo', 'Abracadabra', 'Besos al público'];

/** En qué orden caen con los puntos: siempre alternando, para que lo siguiente nunca sea más de lo mismo. */
const ROAD = 'a18 w1 c4 a20 s1 w2 a19 c6 w3 a24 s2 a22 c5 w4 a25 w5 a28 c8 s3 a21 w7 a30 c10 w6 a29 s4 a23 w8 c9 a26 w10 a31 s5 a27 c11 w11 a32 w12 a35 s6 a33 c14 w9 a34 w13 a36 w18 c7 a39 s7 a37 w14 a41 w15 c13 a38 s8 a40'.split(' ');
const price = (i) => Math.round((600 * i + 40 * i * i) / 100) * 100;
/** Y estos no se compran: hay que hacer algo. */
const FEATS = {
  a42: ['last', 5, 'Queda en último puesto 5 veces'], a43: ['thrown', 100, 'Lanza 100 cosas a los demás'], a44: ['streak', 3, 'Gana 3 juegos seguidos'], a45: ['games', 30, 'Juega 30 partidas'], a46: ['wins', 10, 'Gana 10 juegos'], a47: ['wins', 30, 'Gana 30 juegos'],
  c3: ['wins', 1, 'Gana tu primer juego'], c12: ['streak', 2, 'Gana 2 juegos seguidos'],
  w16: ['last', 2, 'Queda en último puesto 2 veces'], w17: ['thrown', 40, 'Lanza 40 cosas a los demás'], s9: ['wins', 20, 'Gana 20 juegos'],
};
const list = (k, names, from) => names.map((name, i) => {
  if (i < from) return { id: k + i, name: name || (k === 'w' ? 'Sin nada' : 'Liso') };
  const id = k + i, r = ROAD.indexOf(id), f = FEATS[id];
  return { id, name, need: r >= 0 ? price(r + 1) : undefined, feat: f && f[2], stat: f && f[0], goal: f && f[1] };
});
export const CLOSET = { who: list('a', WHO, FREE), wear: list('w', WEAR, 1), skin: list('s', SKIN, 1), cheer: list('c', CHEER, 3) };
const ALL = [...CLOSET.who, ...CLOSET.wear, ...CLOSET.skin, ...CLOSET.cheer], byId = Object.fromEntries(ALL.map((x) => [x.id, x]));
export const has = (prof, id) => { const x = byId[id]; return !!x && (x.need ? prof.points >= x.need : x.stat ? (prof[x.stat] || 0) >= x.goal : true); };
export const opened = (prof) => ALL.filter((x) => (x.need || x.stat) && has(prof, x.id)).map((x) => x.id);
const blank = () => ({ points: 0, games: 0, wins: 0, last: 0, thrown: 0, streak: 0, run: 0, seen: Date.now() });
const MAX = 5000;

const KEEP = 7; // copias diarias que se guardan
// El código personal: un animal y seis signos sin vocales ni parecidos (0 y O, 1 e I), para dictarlo o apuntarlo sin líos.
const PETS = 'GATO OSO LOBO PATO RANA BUHO TORO PUMA ZORRO TIGRE PANDA KOALA CEBRA LINCE BURRO CISNE GRILLO PULPO FOCA MORSA NUTRIA ERIZO TOPO CUERVO LORO TUCAN CAMELLO JIRAFA MONO LLAMA ORCA CASTOR'.split(' '), SIGNS = '2346789BCDFGHJKMNPQRTVWXZ';
/** «gato 7k4mp2» y «GATO-7K4M-P2» son el mismo código. */
export const plain = (code) => String(code ?? '').slice(0, 40).normalize('NFD').replace(/[^a-z0-9]/gi, '').toUpperCase();
export const isKey = (k) => typeof k === 'string' && /^[a-f0-9]{32}$/.test(k);
const LOOK = ['name', 'avatar', 'wear', 'skin', 'cheer'], SUMS = ['points', 'games', 'wins', 'last', 'thrown'];
const read = (file) => { const o = JSON.parse(fs.readFileSync(file, 'utf8')); if (!o || typeof o !== 'object' || Array.isArray(o)) throw new Error('no es un vestuario'); return new Map(Object.entries(o)); };

export class Profiles {
  constructor(file) {
    this.file = file; this.map = new Map(); this.codes = new Map(); if (!file) return;
    this.store = path.join(path.dirname(file), '.copias'); let lost = false;
    try { this.map = read(file); } catch (e) { lost = true; if (e.code !== 'ENOENT') { console.error('No se puede leer el vestuario; se aparta:', e.message); try { fs.renameSync(file, file + '.roto'); } catch { /* se queda como está */ } } }
    // Si falta o está roto, vale la última copia que se deje leer.
    if (lost) for (const c of this.copies().reverse()) try { this.map = read(path.join(this.store, c)); console.log(`Vestuario recuperado de la copia ${c}`); this.save(); break; } catch { /* la anterior */ }
    for (const [k, p] of this.map) if (p.code) this.codes.set(plain(p.code), k);
  }
  copies() { try { return fs.readdirSync(this.store).filter((f) => /^vestuario-\d{4}-\d\d-\d\d\.json$/.test(f)).sort(); } catch { return []; } }
  /** Una copia por día, y se tiran las más viejas. */
  async backup() {
    const name = `vestuario-${new Date().toISOString().slice(0, 10)}.json`, old = this.copies(); if (!this.map.size || old.includes(name)) return;
    const to = path.join(this.store, name); await fs.promises.mkdir(this.store, { recursive: true, mode: 0o700 }); await fs.promises.copyFile(this.file, to + '.tmp'); await fs.promises.rename(to + '.tmp', to);
    for (const f of [...old, name].slice(0, -KEEP)) await fs.promises.unlink(path.join(this.store, f)).catch(() => {});
  }
  /** El código de un perfil. La primera vez se inventa, y el perfil queda guardado aunque aún no tenga puntos. */
  code(key, prof, renew) {
    if (!prof.code || renew) {
      if (prof.code) this.codes.delete(plain(prof.code)); let c;
      do { const x = Array.from({ length: 6 }, () => SIGNS[randomInt(SIGNS.length)]).join(''); c = `${PETS[randomInt(PETS.length)]}-${x.slice(0, 4)}-${x.slice(4)}`; } while (this.codes.has(plain(c)));
      prof.code = c;
    }
    this.codes.set(plain(prof.code), key); this.map.set(key, prof); prof.seen = Date.now(); this.save(); return prof.code;
  }
  /** De quién es un código: { key, prof }, o nada. */
  find(code) { const key = this.codes.get(plain(code)), prof = key && this.map.get(key); return prof ? { key, prof } : null; }
  /** Cómo se llama y qué lleva puesto, para que al cambiar de móvil vuelva igual. */
  wear(key, prof, look) { for (const k of LOOK) prof[k] = look[k]; if (key && this.map.has(key)) { prof.seen = Date.now(); this.save(); } }
  /** Suma lo ganado en `from` a `to`, y `from` desaparece. */
  merge(from, to) {
    const a = this.map.get(from), b = this.map.get(to); if (!a || !b || a === b) return;
    for (const k of SUMS) b[k] = (b[k] || 0) + (a[k] || 0); b.streak = Math.max(b.streak || 0, a.streak || 0); b.seen = Date.now(); b.pass ||= a.pass;
    if (a.code) this.codes.delete(plain(a.code)); this.map.delete(from); this.save();
  }
  /** Clave y código nuevos: los móviles que tenían los de antes se quedan sin él. */
  rekey(old, next, prof) { this.map.delete(old); return this.code(next, prof, true); }
  /** Sin clave (navegadores antiguos) se juega igual, pero lo ganado dura lo que dura la sala. */
  get(key) { return isKey(key) ? this.map.get(key) || Object.defineProperty(blank(), 'key', { value: key }) : blank(); }
  /** Apunta una partida y devuelve lo que se acaba de ganar. */
  credit(prof, key, { score, win, last, thrown }) {
    const before = new Set(opened(prof));
    prof.points += Math.max(0, Math.round(score) || 0); prof.games++; prof.thrown += thrown || 0; prof.seen = Date.now();
    if (win) { prof.wins++; prof.run = (prof.run || 0) + 1; prof.streak = Math.max(prof.streak || 0, prof.run); } else prof.run = 0;
    if (last) prof.last++;
    if (key) { this.map.set(key, prof); this.save(); }
    return opened(prof).filter((id) => !before.has(id)).map((id) => ({ id, name: byId[id].name }));
  }
  save() {
    if (!this.file || this.busy) { this.again = !!this.busy; return; }
    if (this.map.size > MAX) for (const [k, p] of [...this.map].sort((a, b) => !!a[1].points - !!b[1].points || a[1].seen - b[1].seen).slice(0, this.map.size - MAX)) { this.map.delete(k); if (p.code) this.codes.delete(plain(p.code)); }
    // Primero en otro archivo y luego se cambia el nombre: un corte de luz no deja el vestuario a medias.
    const tmp = this.file + '.tmp'; this.busy = fs.promises.mkdir(path.dirname(this.file), { recursive: true }).then(() => fs.promises.writeFile(tmp, JSON.stringify(Object.fromEntries(this.map)), { mode: 0o600 })).then(() => fs.promises.rename(tmp, this.file)).then(() => this.backup())
      .catch((e) => console.error('No se ha podido guardar el vestuario:', e.message)).then(() => { this.busy = null; if (this.again) { this.again = false; this.save(); } });
  }
}
/** Lo que alguien puede llevar puesto de verdad: lo que no se ha ganado, no cuela. */
export function outfit(prof, m, old = {}) {
  const ok = (v, l, k) => Number.isInteger(v) && v >= 0 && v < l.length && has(prof, k + v);
  return { avatar: ok(m.avatar, CLOSET.who, 'a') ? m.avatar : old.avatar, wear: ok(m.wear, CLOSET.wear, 'w') ? m.wear : old.wear || 0, skin: ok(m.skin, CLOSET.skin, 's') ? m.skin : old.skin || 0, cheer: ok(m.cheer, CLOSET.cheer, 'c') ? m.cheer : old.cheer || 0 };
}
