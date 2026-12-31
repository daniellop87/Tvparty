/* La banda sonora: partituras escritas a mano para los momentos y una canción propia para cada juego.
   Aquí solo hay notas; quien las toca es sound.js. */
(function (root) {
  'use strict';
  // Cada compás son 16 semicorcheas. Los signos son semitonos desde la tónica: 0-9 y luego a, b, c…; el punto calla.
  var SONGS = {
    // Do, Sol, La menor, Fa con acento 3-3-2: la que se te queda.
    lobby: { bpm: 112, swing: 0.12, root: 60, vol: 0.5, lead: 'marimba', chords: [[0, 4, 7], [-5, -1, 2], [-3, 0, 4], [-7, -3, 0]],
      melody: ['g..g..e.c...7...', 'e..e..c.b...7...', 'c..c..e.g...e.c.', '9...c...9.c.e...', 'g..g..e.c...7...', 'e..e..g.e...b...', 'c.c.e.e.g...j...', 'h..g..e.c.......'],
      answer: ['..........7.9.7.', '..........7.9.b.', '..........c.b.9.', '..............7.'], bass: ['0..0..c.0..0c.7.'], stab: '..x...x...x..x..', kick: 'x...x...x...x...', clap: '....x.......x...', hat: '..x...x...x...x.', shake: true },
    final: { bpm: 128, swing: 0, root: 60, vol: 0.5, lead: 'brass', chords: [[0, 4, 7], [-7, -3, 0], [-5, -1, 2], [0, 4, 7]],
      melody: ['c.cc..c.g...e.g.', 'h.hh..h.l...j.h.', 'j.jj..j.n...l.j.', 'o.......j.g.c...'], answer: [], bass: ['0..0..c.0..0c.7.'], stab: '..x...x...x...x.', kick: 'x...x...x...x...', clap: '....x.......x...', hat: '..x...x...x...x.', shake: true },
    // ---------- los momentos entre juegos ----------
    // Tres salas de espera distintas: cada vez que se vuelve, suena otra.
    lobby2: { bpm: 104, swing: 0.16, root: 65, vol: 0.46, lead: 'whistle', comp: 'guitar', chords: [[0, 4, 7], [-3, 0, 4], [-7, -3, 0], [-5, -1, 2]],
      melody: ['7...c.e.g...e...', 'g.e.c...9.......', '9...c.e.h...g...', 'e...e.b.7.......', '7...c.e.g...j...', 'l.j.g...e.......', 'h.g.e.c.9...c...', 'b...7.b.e.......'],
      answer: ['............c.7.', '..........4.7.9.', '............9.c.', '..........7.b.e.'], bass: ['0.....7.0...7...'], stab: '....x..x....x..x', kick: 'x.......x.......', clap: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', shake: true },
    lobby3: { bpm: 122, swing: 0, root: 62, vol: 0.44, lead: 'organ', comp: 'organ', chords: [[0, 4, 7], [-7, -3, 0], [0, 4, 7], [-5, -1, 2]],
      melody: ['7.7.c..c..e.c...', '9.9.c..c..h.e...', '7.7.c..c..e.g...', 'e.b.7..b..e.....', 'g.g.e..c..e.g...', 'l.j.h..e..c.9...', 'g.g.j..g..e.c...', 'b..e..b.7.......'],
      answer: ['............g.e.', '............h.c.', '............g.j.', '............e.b.'], bass: ['0..0..0.7..7..7.'], stab: '..x...x...x...x.', kick: 'x..x..x...x.x...', clap: '....x.......x...', hat: '..x...x...x...x.' },
    // Rondas de estrellas: feria y regateo.
    market: { bpm: 132, swing: 0, root: 62, vol: 0.4, lead: 'accordion', comp: 'accordion', chords: [[0, 3, 7], [5, 8, 12], [-5, -1, 2], [0, 3, 7]],
      melody: ['c...f.c.7.c.f...', 'h...f.c.8.c.h...', 'e.b.7.b.e.h.e...', 'f.e.f.c.7.......', 'j...j.h.f.h.j...', 'k.j.h.f.c.f.h...', 'e.h.k.h.e.b.7...', 'c.b.c...0.......'],
      answer: [], bass: ['0...7...0...7...'], stab: '..x...x...x...x.', kick: 'x.......x.......', clap: '....x.......x..x', hat: '' },
    // La clasificación de la noche: paso de desfile, con redoble.
    ranking: { bpm: 116, swing: 0, root: 58, vol: 0.44, lead: 'brass', comp: 'organ', chords: [[0, 4, 7], [-3, 0, 4], [-7, -3, 0], [-5, -1, 2]],
      melody: ['7..77.c...e.c...', '9..99.c...e.g...', 'h..hh.g...e.c...', 'e..ee.b...7.....', 'g..gg.e...g.j...', 'l..ll.j...g.e...', 'h.g.e.h...g.e...', 'b..bb.e...j.....'],
      answer: [], bass: ['0...0...7...7...'], stab: '....x.......x...', kick: 'x.......x.......', clap: '', hat: 'x.xxx.x.x.xxx.xx', shake: true },
    // Gala de premios: alfombra roja.
    gala: { bpm: 126, swing: 0.2, root: 60, vol: 0.44, lead: 'brass', comp: 'pluck', chords: [[0, 4, 7], [-3, 0, 4], [2, 5, 9], [-5, -1, 2]],
      melody: ['g...e.c.e...g...', 'l...j.g.e.......', 'h...e.c.9...e...', 'b...e.h.j.......', 'j...g.e.g...j...', 'l...j.l.o.......', 'l...h.e.h...l...', 'j.h.e.b.7.......'],
      answer: ['..............c.', '..........c.e.g.', '..............9.', '..........7.b.e.'], bass: ['0...4...7...4...'], stab: '..x.......x.....', kick: 'x.......x.......', clap: '....x.......x...', hat: 'x..xx..xx..xx..x' },
  };

  // ---------- una canción por juego ----------
  var M = [0, 4, 7], P5 = [-5, -1, 2], P4 = [-7, -3, 0], VI = [-3, 0, 4], II = [2, 5, 9], III = [4, 7, 11];
  var m1 = [0, 3, 7], m4 = [5, 8, 12], mV = [-5, -1, 2], m6 = [-4, 0, 3], m7 = [-2, 2, 5], m3 = [3, 7, 10];
  var MAJ = [[M, P4, P5, M], [M, VI, P4, P5], [M, P5, VI, P4], [VI, P4, M, P5], [M, III, P4, P5], [M, II, P5, M]];
  var MIN = [[m1, m6, m3, m7], [m1, m7, m6, m7], [m1, m4, mV, m1], [m1, m6, m4, mV]], AND = [[m1, m7, m6, mV], [m1, mV, m1, mV]];
  // Cada estilo lleva su batería, su bajo, sus instrumentos y los ritmos con los que canta.
  var STYLES = {
    funk: { bpm: 108, vol: 0.37, minor: 1, swing: 0.1, prog: MIN, lead: ['clav', 'brass', 'organ'], comp: 'guitar', bass: ['0..0..c..0.7..a.', '0.....0.c..a..7.'], stab: '....x.....x..x..', kick: 'x..x..x...x.....', clap: '....x.......x...', hat: 'x.xxx.xxx.xxx.xx', say: ['x..x..x...x.x...', '..x.x..x..x.....', 'x.x...x.x..x....'] },
    disco: { bpm: 120, vol: 0.33, prog: MAJ, lead: ['strings', 'brass', 'pluck'], comp: 'guitar', bass: ['0.c.0.c.0.c.0.c.'], stab: '..x..xx...x..xx.', kick: 'x...x...x...x...', clap: '....x.......x...', hat: '..x...x...x...x.', say: ['x...x..x..x.....', 'x..x..x.x...x...', '..x...x.x.x.....'] },
    bossa: { bpm: 126, vol: 0.35, prog: [[M, II, P5, M], [M, VI, II, P5]], lead: ['flute', 'whistle', 'marimba'], comp: 'guitar', bass: ['0.....7.7.....0.'], stab: 'x..x..x...x..x..', kick: 'x.....x.x.....x.', wood: 'x..x..x...x..x..', hat: 'x.x.x.x.x.x.x.x.', shake: true, say: ['x.....x...x.....', '..x...x.x.......', 'x...x.....x.x...'] },
    swing: { bpm: 138, vol: 0.39, swing: 0.32, prog: [[M, VI, II, P5], [M, P4, M, P5]], lead: ['clarinet', 'brass', 'marimba'], comp: 'pluck', bass: ['0...4...7...9...', '0...7...4...2...'], stab: '......x.......x.', kick: 'x.......x.......', clap: '....x.......x...', hat: 'x...x.x.x...x.x.', say: ['x.x.x...x.x.....', '..x.x.x.x...x...', 'x...x.x...x.....'] },
    chip: { bpm: 146, vol: 0.30, minor: 1, prog: MIN, lead: ['chip', 'toy'], comp: 'chip', bass: ['0.c.0.c.0.c.0.c.', '0.0.c.0.0.0.c.7.'], stab: '..x...x...x...x.', kick: 'x...x...x...x.x.', clap: '....x.......x...', hat: 'x.x.x.x.x.x.x.xx', say: ['x.x.x.x.x...x...', 'x..x..x.x.x.x...', 'x.xxx...x.xxx...'] },
    western: { bpm: 112, vol: 0.43, minor: 1, prog: [[m1, m7, m6, m7], [m1, m3, m7, m1]], lead: ['whistle', 'twang'], comp: 'twang', bass: ['0...7...0...7...'], stab: '..x.xx....x.xx..', kick: 'x.......x.......', wood: 'x.xxx.xxx.xxx.xx', say: ['x...x.x.x.......', 'x.xxx...x.......', '..x.x.x.x.......'] },
    spanish: { bpm: 118, vol: 0.39, minor: 1, prog: AND, lead: ['twang', 'brass', 'accordion'], comp: 'guitar', bass: ['0..0..0.0...0...', '0.....7.0...7...'], stab: 'x.xxx.x.x.xxx.x.', kick: 'x.....x.x.......', clap: '..x..x..x.x.x...', say: ['x.x.x.xxx...x...', 'x..x..x.x.......', 'xxx.x.x.x.......'] },
    surf: { bpm: 152, vol: 0.30, minor: 1, prog: MIN.slice(1), lead: ['twang', 'organ'], comp: 'twang', bass: ['0.0.0.0.c.c.7.7.', '0.0.7.7.c.c.7.7.'], stab: '....x.......x...', kick: 'x...x...x.x.x...', clap: '....x.x.....x...', hat: 'x.x.x.x.x.x.x.x.', say: ['x.x.x.x.x.......', 'xxxxx.x.x...x...', 'x...x.x.x.x.....'] },
    dembow: { bpm: 96, vol: 0.37, minor: 1, prog: [[m1, m6, m3, m7], [m1, m7, m6, m7]], lead: ['flute', 'bell', 'pluck'], comp: 'pluck', bass: ['0.....0.7...0...', '0..0....c..a....'], stab: '...x..x....x..x.', kick: 'x...x...x...x...', clap: '...x..x....x..x.', hat: 'x.x.x.x.x.x.x.x.', say: ['x..x..x.....x...', 'x..x..x.x.......', '..x..x..x..x....'] },
    ska: { bpm: 142, vol: 0.39, prog: MAJ, lead: ['brass', 'organ', 'clarinet'], comp: 'organ', bass: ['0...4...7...4...', '0...7...c...7...'], stab: '..x...x...x...x.', kick: '....x.......x...', clap: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', say: ['x.x.x...x...x...', '..x.x.x.x.......', 'x...x.x.x.x.....'] },
    circus: { bpm: 134, vol: 0.40, prog: [[M, P5, P5, M], [M, P4, P5, M]], lead: ['accordion', 'clarinet', 'toy'], comp: 'accordion', bass: ['0...7...0...7...'], stab: '..x...x...x...x.', kick: 'x.......x.......', clap: '..x...x...x...x.', say: ['x.xxx.x.x.x.x...', 'xxxxx.x.x...x...', 'x.x.xxx.x.......'] },
    spy: { bpm: 100, vol: 0.45, minor: 1, swing: 0.18, prog: [[m1, m1, m4, mV], [m1, m6, m1, mV]], lead: ['twang', 'marimba', 'clarinet'], comp: 'pluck', bass: ['0...3...6...7...', '0...7...6...5...'], stab: '......x.......x.', kick: 'x.......x.......', wood: '....x..x....x...', hat: 'x...x.x.x...x.x.', say: ['....x.x.x.......', 'x.......x.x.x...', '..x...x.x.......'] },
    toy: { bpm: 104, vol: 0.44, prog: MAJ, lead: ['toy', 'bell', 'marimba'], comp: 'marimba', bass: ['0.......7.......', '0.....7.0.......'], stab: '....x.......x...', kick: 'x.......x.......', wood: '....x.x.....x.x.', shake: true, say: ['x...x...x.x.x...', 'x.x.x...x.......', '..x...x...x.x...'] },
    samba: { bpm: 128, vol: 0.27, prog: MAJ, lead: ['whistle', 'flute', 'brass'], comp: 'guitar', bass: ['0.....7.7...7.0.', '0..0..7.7..7..0.'], stab: 'x.x..x.x..x.x..x', kick: 'x..xx..xx..xx..x', wood: 'x.x..x.x..x.x..x', shake: true, clap: '....x.......x...', say: ['x.x..x.x..x.....', '..x..x.x..x.x...', 'x..x..x...x.....'] },
    lofi: { bpm: 84, vol: 0.44, swing: 0.24, prog: [[II, P5, M, VI], [P4, III, II, M], [VI, II, P5, M]], lead: ['bell', 'pluck', 'flute'], comp: 'organ', bass: ['0.......0..7....', '0.....0...7.....'], stab: 'x.......x.......', kick: 'x.....x...x.....', clap: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', say: ['x.......x.x.....', '..x...x.....x...', 'x...x.....x.....'] },
    march: { bpm: 122, vol: 0.43, prog: [[M, P4, P5, M], [M, VI, P4, P5]], lead: ['brass', 'whistle', 'strings'], comp: 'brass', bass: ['0...7...0...7...'], stab: '....x.......x...', kick: 'x.......x.......', hat: 'x..xx.x.x..xx.xx', say: ['x..xx...x...x...', 'x...x..xx.......', 'x..xx..xx...x...'] },
    calypso: { bpm: 116, vol: 0.30, prog: [[M, P4, P5, M], [M, M, P5, P5]], lead: ['steel', 'marimba', 'flute'], comp: 'steel', bass: ['0..4..7...7.4...', '0.....4..7..4...'], stab: '..x..x....x..x..', kick: 'x..x..x.x..x..x.', wood: 'x..x..x...x.x...', shake: true, say: ['x..x..x.x.......', '..x..x..x...x...', 'x..x..x...x.x...'] },
    synth: { bpm: 114, vol: 0.33, minor: 1, prog: MIN.slice(0, 2), lead: ['strings', 'chip', 'bell'], comp: 'strings', bass: ['0.0.0.0.0.0.0.0.', '0.0c0.0c0.0c0.0c'], stab: 'x.......x.......', kick: 'x...x...x...x...', clap: '....x.......x...', hat: '..x...x...x...x.', say: ['x.....x...x.....', 'x...x.....x.x...', 'x..x..x.....x...'] },
  };
  // El estilo pega con lo que se hace: bucólico en los patos, del oeste en los duelos, de espías donde hay que mentir…
  var CAST = {
    quip: 'circus', cards: 'spanish', comic: 'toy', clash: 'western', saga: 'swing', tone: 'spy', likely: 'funk', whosaid: 'spy',
    bluff: 'swing', impostor: 'spy', thieves: 'spy', knowme: 'lofi', minds: 'synth', draw: 'bossa', seven: 'swing', poker: 'western', ducks: 'calypso',
    boggle: 'funk', crossword: 'bossa', search: 'toy', hidden: 'lofi', panel: 'disco', letters: 'march', bomb: 'chip', tutti: 'samba',
    trivia: 'disco', estimate: 'bossa', math: 'chip', higher: 'calypso', order: 'lofi', zoom: 'toy',
    codes: 'spy', survey: 'funk', wave: 'synth', sketch: 'ska', splat: 'samba', boats: 'march', taboo: 'dembow', mime: 'circus', duel: 'western', ship: 'synth', soccer: 'samba', tug: 'march', penalty: 'spanish',
    sumo: 'dembow', tag: 'ska', tron: 'synth', paint: 'funk', stars: 'disco', jump: 'chip', race: 'surf', floor: 'spanish', statues: 'swing', holes: 'surf', bridge: 'calypso',
    flappy: 'toy', tiles: 'disco', reflex: 'western', stop: 'lofi', balloon: 'circus', memory: 'bossa', odd: 'dembow', count: 'march', tower: 'calypso', pairs: 'lofi',
    song: 'disco', opening: 'ska', remix: 'dembow', hum: 'bossa', karaoke: 'surf', hits: 'funk', pulse: 'samba', bingo: 'calypso', balls: 'swing', chairs: 'circus', djs: 'spy', timeline: 'lofi', blackout: 'synth', lipsync: 'disco', throne: 'march', hot: 'circus',
    halves: 'bossa', meyou: 'swing', meld: 'synth', blind: 'chip', sync: 'lofi', legs: 'ska', talk: 'lofi', dares: 'dembow', stakes: 'western', mirror: 'disco', champions: 'march', dare: 'funk',
    nitro: 'spy', waiter: 'swing', western: 'western', freeze: 'disco', bottle: 'surf', safe: 'bossa', duet: 'ska', tremor: 'toy', wire: 'chip', angle: 'circus', micro: 'dembow', bowl: 'funk', katana: 'spy', tennis: 'swing', fishing: 'calypso', marbles: 'toy', wheel: 'surf', omelet: 'spanish', golf: 'bossa', moles: 'circus', snap: 'ska', stroop: 'synth', upto: 'chip', slice: 'swing', circle: 'lofi', crane: 'calypso', lander: 'synth',
    santa: 'toy', grapes: 'spanish', roscon: 'march', battle: 'surf', masks: 'swing', eggs: 'bossa', cheat: 'spy', doors: 'spy', chestnut: 'ska', cupid: 'swing', dictate: 'lofi', topfour: 'disco',
  };
  var KEYS = [0, 5, -3, 2, -5, 3], DEFAULT = Object.keys(STYLES), made = {}, chr = function (n) { return n.toString(36); };
  /** Azar con semilla: la misma entrada da siempre la misma canción, y así se acaba reconociendo. */
  function dice(s) { var a = 7; for (var i = 0; i < s.length; i++) a = (a * 31 + s.charCodeAt(i)) >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function near(list, n) { return list.reduce(function (a, b) { return Math.abs(b - n) < Math.abs(a - n) ? b : a; }); }
  function ladder(steps) { var l = []; for (var o = 0; o < 3; o++) steps.forEach(function (s) { var n = ((s % 12) + 12) % 12 + o * 12; if (n >= 5 && n <= 24 && l.indexOf(n) < 0) l.push(n); }); return l.sort(function (a, b) { return a - b; }); }
  /** Compone la canción de un juego: un motivo corto que se repite, se responde y vuelve (A A' B A), con las notas fuertes dentro del acorde. */
  function compose(id) {
    var rnd = dice(id), name = CAST[id] || DEFAULT[Math.floor(rnd() * DEFAULT.length)], S = STYLES[name], k = Object.keys(CAST).filter(function (g) { return CAST[g] === name; }).indexOf(id); if (k < 0) k = 0;
    var pick = function (l) { return l[Math.floor(rnd() * l.length)]; }, scale = ladder(S.minor ? [0, 3, 5, 7, 10] : [0, 2, 4, 7, 9]), prog = S.prog[k % S.prog.length], alt = S.prog[(k + 1) % S.prog.length];
    var chords = prog.concat(prog, S.prog.length > 1 ? alt : [prog[2], prog[3], prog[0], prog[3]], prog);
    // Dos frases, cada una con su ritmo y su dibujo: hasta dónde sube o baja cada nota.
    var idea = function (say, home) { var at = home, moves = []; for (var i = 0; i < 16; i++) if (say.charAt(i) === 'x') { moves.push(at); at += pick([-1, 1, 1, -1, 2, -2, 0]); if (at > home + 3) at = home + 1; if (at < home - 3) at = home - 1; } return { say: say, moves: moves }; };
    var one = S.say[k % 3], two = S.say[(k + 1) % 3], mid = Math.floor(scale.length / 2), A = idea(one, mid), B = idea(two, mid - 1), C = idea(S.say[(k + 2) % 3], mid + 2), last = -1;
    var sing = function (I, bar, end) {
      var tones = ladder(chords[bar]), out = '', n = 0;
      for (var i = 0; i < 16; i++) {
        if (I.say.charAt(i) !== 'x' || end && i > 10) { out += '.'; continue; }
        var p = scale[Math.max(0, Math.min(scale.length - 1, I.moves[n++]))]; if (i % 8 === 0 || i % 4 === 0 && rnd() < 0.5 || end && i > 7) p = near(tones, p);
        out += chr(p); last = p;
      }
      return out;
    };
    var melody = [A, B, A, B, A, B, A, B, C, C, C, B, A, B, A, B].map(function (I, bar) { return sing(I, bar, bar % 4 === 3); });
    var fill = [0, 1, 2, 3].map(function (i) { var t = ladder(chords[i]).slice(0, 3), s = ''; for (var j = 0; j < 16; j++) s += melody[i].charAt(j) === '.' && j > 9 && j % 2 === 0 ? chr(t[(j / 2 + i) % t.length]) : '.'; return s; });
    return { id: id, style: name, bpm: S.bpm + [0, 6, -4, 10][k % 4], swing: S.swing || 0, root: 60 + KEYS[k % KEYS.length], vol: S.vol, lead: S.lead[k % S.lead.length], comp: S.comp, chords: chords, melody: melody, answer: fill, bass: [S.bass[k % S.bass.length]], stab: S.stab, kick: S.kick, clap: S.clap || '', hat: S.hat || '', wood: S.wood || '', shake: S.shake };
  }
  root.TUNES = { songs: SONGS, cast: CAST, get: function (n) { return n && (SONGS[n] || made[n] || (made[n] = compose(n))); } };
})(typeof window === 'undefined' ? globalThis : window);
