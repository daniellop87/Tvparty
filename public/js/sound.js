/* Efectos y música sintetizados con WebAudio: sin archivos que descargar.
   Si hay grabaciones (npm run audio), suenan ellas en su lugar. */
(function () {
  'use strict';
  var ctx = null, on = true, master = null, bus = null;
  function unlock() { if (!ctx) { var A = window.AudioContext || window.webkitAudioContext; if (!A) return; ctx = new A(); master = ctx.createDynamicsCompressor(); master.connect(ctx.destination); bus = ctx.createGain(); bus.gain.value = 0; bus.connect(master); loadClips(); } if (ctx.state === 'suspended') { var p = ctx.resume(); if (p && p.then) p.then(tune); } else tune(); }
  function note(f, at, dur, type, vol, slide) {
    if (!ctx || !on || ctx.state !== 'running') return;
    var t = ctx.currentTime + (at || 0), o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'triangle'; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(vol || 0.2, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, vol) {
    if (!ctx || !on || ctx.state !== 'running') return;
    var n = Math.floor(ctx.sampleRate * dur), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
    var s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = b; f.type = 'lowpass'; f.frequency.value = 900; g.gain.value = vol; s.connect(f); f.connect(g); g.connect(master); s.start();
  }
  function run(list, step, dur, type) { list.forEach(function (f, i) { note(f, i * step, dur, type, 0.16); }); }
  var last = {};
  var fx = {
    join: function () { run([523, 784], 0.09, 0.2); }, move: function () { note(440, 0, 0.06, 'sine', 0.12); },
    start: function () { run([392, 523, 659, 784], 0.1, 0.28, 'square'); }, count: function () { note(440, 0, 0.18, 'square', 0.12); },
    go: function () { note(880, 0, 0.45, 'square', 0.14); }, tick: function () { note(1000, 0, 0.04, 'square', 0.07); },
    done: function () { note(660, 0, 0.1, 'sine', 0.16); }, good: function () { run([659, 784, 1047], 0.08, 0.22); },
    bad: function () { run([294, 220], 0.14, 0.26, 'sawtooth'); }, hit: function () { note(170, 0, 0.09, 'triangle', 0.25, 70); },
    boom: function () { noise(0.9, 0.9); note(110, 0, 0.7, 'sine', 0.4, 32); }, pop: function () { noise(0.18, 0.7); },
    star: function () { note(1200, 0, 0.09, 'sine', 0.12, 1800); }, board: function () { run([523, 659, 784], 0.07, 0.16); },
    win: function () { run([523, 523, 523, 698, 880, 1047], 0.13, 0.35, 'square'); }, goal: function () { run([523, 659, 784, 1047, 784, 1047], 0.09, 0.25, 'square'); },
    simon: function (i) { note([330, 440, 554, 659][i], 0, 0.3, 'triangle', 0.3); },
  };
  fx.splash = function () { noise(0.5, 0.6); note(500, 0, 0.3, 'sine', 0.14, 120); };
  fx.pop2 = function () { var f = 420 + Math.random() * 380; note(f, 0, 0.07, 'sine', 0.13, f * 1.6); };
  fx.flip = function () { note(520, 0, 0.05, 'triangle', 0.12); };
  fx.whoosh = function () { note(300, 0, 0.35, 'sine', 0.1, 900); }; fx.splat = function () { noise(0.26, 0.95); note(210, 0, 0.2, 'sine', 0.36, 48); note(90, 0.02, 0.16, 'triangle', 0.3, 40); [0.1, 0.17, 0.26].forEach(function (t) { note(700 + Math.random() * 500, t, 0.05, 'sine', 0.07, 260); }); };
  fx.smack = function () { noise(0.07, 1); note(900, 0, 0.05, 'square', 0.12, 200); }; fx.kiss = function () { note(700, 0, 0.12, 'sine', 0.2, 1500); };
  fx.cluck = function () { [0, 0.11, 0.22].forEach(function (t, i) { note(i === 2 ? 900 : 620, t, i === 2 ? 0.2 : 0.07, 'sawtooth', 0.1, i === 2 ? 480 : 520); }); };
  fx.evil = function () { run([330, 311, 294, 277], 0.1, 0.2, 'square'); }; fx.freeze = function () { run([1568, 1976, 2349], 0.05, 0.3, 'sine'); }; fx.drum = function () { for (var i = 0; i < 8; i++) note(150, i * 0.05, 0.05, 'triangle', 0.18, 90); };

  // Campanas: la de las horas y la de los cuartos.
  function toll(f, d, v) { [[1, 1], [2, 0.6], [2.4, 0.45], [3, 0.3], [4.2, 0.2]].forEach(function (p) { note(f * p[0], 0, d / Math.sqrt(p[0]), 'sine', v * p[1]); }); }
  fx.dong = function () { toll(196, 1.7, 0.3); }; fx.ding = function () { toll(587, 0.42, 0.2); setTimeout(function () { toll(494, 0.42, 0.2); }, 210); };

  // ---------- canciones ----------
  var tuneOf = TUNES.get;
  var musicOn = true, want = null, song = null, step = 0, next = 0, hurry = 1, timer = null, hiss = null;
  var pitch = function (n) { return 440 * Math.pow(2, (n - 69) / 12); };
  function num(c) { return c === '.' || !c ? null : parseInt(c, 36); }
  function env(o, t, vol, dur, dest, attack) { var g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + (attack || 0.004)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(dest || bus); o.start(t); o.stop(t + dur + 0.03); return g; }
  function osc(type, f) { var o = ctx.createOscillator(); o.type = type; o.frequency.value = f; return o; }
  function low(freq) { var f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq; f.connect(bus); return f; }
  var VOICES = {
    marimba: function (f, t) { env(osc('sine', f), t, 0.34, 0.42); env(osc('sine', f * 4), t, 0.09, 0.09); },
    pluck: function (f, t) { env(osc('triangle', f), t, 0.3, 0.26); env(osc('sine', f * 2), t, 0.08, 0.12); },
    chip: function (f, t) { env(osc('square', f), t, 0.085, 0.13); },
    brass: function (f, t) { var l = low(2400); env(osc('sawtooth', f), t, 0.13, 0.3, l, 0.015); env(osc('sawtooth', f * 1.006), t, 0.1, 0.3, l, 0.015); },
    whistle: function (f, t) { var o = osc('sine', f * 2); o.frequency.setValueAtTime(f * 1.9, t); o.frequency.exponentialRampToValueAtTime(f * 2, t + 0.05); env(o, t, 0.2, 0.36, null, 0.03); shot(t, 0.02, 0.05, 'bandpass', 3000); },
    flute: function (f, t) { env(osc('sine', f * 2), t, 0.17, 0.42, null, 0.04); env(osc('triangle', f), t, 0.09, 0.4, null, 0.04); },
    organ: function (f, t) { env(osc('sine', f), t, 0.2, 0.26, null, 0.008); env(osc('sine', f * 2), t, 0.12, 0.24, null, 0.008); env(osc('sine', f * 3), t, 0.06, 0.2, null, 0.008); },
    clav: function (f, t) { env(osc('sawtooth', f), t, 0.17, 0.16, low(1900)); env(osc('square', f * 2), t, 0.035, 0.06); },
    clarinet: function (f, t) { env(osc('square', f), t, 0.16, 0.34, low(1300), 0.02); },
    accordion: function (f, t) { var l = low(2100); env(osc('square', f * 0.996), t, 0.08, 0.28, l, 0.02); env(osc('sawtooth', f * 1.004), t, 0.08, 0.28, l, 0.02); },
    strings: function (f, t) { var l = low(1900); env(osc('sawtooth', f * 0.995), t, 0.1, 0.5, l, 0.05); env(osc('sawtooth', f * 1.005), t, 0.1, 0.5, l, 0.05); },
    twang: function (f, t) { env(osc('sawtooth', f), t, 0.16, 0.38, low(1500), 0.002); env(osc('triangle', f * 2.003), t, 0.09, 0.2); },
    guitar: function (f, t) { env(osc('triangle', f), t, 0.2, 0.2); env(osc('sawtooth', f), t, 0.05, 0.08, low(2600)); },
    bell: function (f, t) { env(osc('sine', f * 2), t, 0.2, 0.7); env(osc('sine', f * 5.4), t, 0.045, 0.2); },
    toy: function (f, t) { env(osc('triangle', f * 2), t, 0.2, 0.3); env(osc('sine', f * 6), t, 0.05, 0.08); },
    steel: function (f, t) { env(osc('sine', f), t, 0.28, 0.4); env(osc('sine', f * 2.01), t, 0.13, 0.3); env(osc('sine', f * 3.02), t, 0.04, 0.12); },
  };
  // Lo fuerte que suena cada instrumento cuando acompaña en acordes: tres notas a la vez.
  var side = null; function comping(kind, f, t) { if (!side) { side = ctx.createGain(); side.gain.value = 0.3; side.connect(bus); } var main = bus; bus = side; VOICES[kind](f, t); bus = main; }
  function shot(t, vol, dur, type, freq) {
    if (!hiss) { hiss = ctx.createBuffer(1, ctx.sampleRate * 0.4, ctx.sampleRate); var d = hiss.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    var s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); s.buffer = hiss; f.type = type; f.frequency.value = freq; f.connect(bus); env(s, t, vol, dur, f, 0.001);
  }
  function drum(t) { var o = osc('sine', 130); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(44, t + 0.11); env(o, t, 0.75, 0.2, null, 0.002); }
  function beat(S, n, t, len) {
    var i = n % 16, bar = Math.floor(n / 16), ch = S.chords[bar % S.chords.length], lap = Math.floor(bar / 8) % 4, hit = function (p) { return p && p.charAt(i) === 'x'; };
    // La forma respira: en la primera vuelta entra la base, y cada cuarta se queda en bajo y palmas.
    var full = (lap !== 3 || bar % 8 > 3) && !calm;
    if (hit(S.kick) && full) drum(t);
    if (hit(S.clap) && !calm) { shot(t, 0.32, 0.13, 'bandpass', 1500); shot(t + 0.012, 0.2, 0.1, 'bandpass', 1900); }
    if (hit(S.hat)) shot(t, 0.1, 0.045, 'highpass', 8000);
    if (S.shake && i % 2) shot(t, 0.035, 0.03, 'highpass', 6000);
    if (hit(S.wood)) env(osc('sine', i % 8 === 4 ? 880 : 1175), t, 0.13, 0.06);
    if (bar % 8 === 7 && i > 11 && S.clap) shot(t, 0.1 + (i - 12) * 0.06, 0.09, 'bandpass', 1200 + (i - 12) * 250);
    var b = num(S.bass[bar % S.bass.length].charAt(i)); if (b !== null) env(osc('triangle', pitch(S.root + ch[0] + b - (ch[0] > 0 ? 24 : 12))), t, 0.42, len * 1.7);
    if (hit(S.stab) && S.comp && (full || calm)) ch.forEach(function (c) { comping(S.comp, pitch(S.root + c), t); }); else if (hit(S.stab) && full) { var l = low(1700); ch.forEach(function (c) { env(osc('sawtooth', pitch(S.root + c)), t, 0.05, 0.12, l); }); }
    var m = num(S.melody[bar % S.melody.length].charAt(i)); if (m !== null && !calm) VOICES[S.lead](pitch(S.root + m), t);
    var a = S.answer.length && lap % 2 ? num(S.answer[bar % S.answer.length].charAt(i)) : null; if (a !== null) VOICES.pluck(pitch(S.root + 12 + a), t);
  }
  /** Programa las notas un poco por delante: así un tirón de la tele no rompe el ritmo. */
  function pump() {
    if (!song || !ctx || ctx.state !== 'running') return;
    if (next < ctx.currentTime - 0.3) next = ctx.currentTime + 0.05;
    while (next < ctx.currentTime + 0.28) { var S = tuneOf(song), len = 15 / (S.bpm * hurry); beat(S, step, next + (step % 2 ? S.swing * len : 0), len); if (onbeat && step % 4 === 0) setTimeout(onbeat, Math.max(0, (next - ctx.currentTime) * 1000), step / 4); next += len; step++; }
  }
  var alt = null, calm = false, tape = null, faded = [], onbeat = null;
  function fade(a) { faded.push(a); var iv = setInterval(function () { a.volume = Math.max(0, a.volume - 0.06); if (a.volume <= 0) { clearInterval(iv); a.pause(); a.removeAttribute('src'); faded.splice(faded.indexOf(a), 1); } }, 40); }
  function tapeVol() { return Math.min(1, alt ? 0.42 * alt.v * (calm ? 0.6 : 1) : (want ? tuneOf(want).vol : 0.4) * 0.9) * (talking ? 0.3 : 1); }
  function level() { if (!ctx) return; var v = song ? tuneOf(song).vol * (talking ? 0.3 : 1) : 0; bus.gain.cancelScheduledValues(ctx.currentTime); bus.gain.setTargetAtTime(v, ctx.currentTime, song ? 0.08 : 0.12); if (tape) tape.volume = tapeVol(); if (floor) floor.gain.setTargetAtTime(talking ? 0.25 : 0.9, ctx.currentTime, 0.08); if (disc) disc.volume = talking ? 0.3 : 0.9; }
  /** Pone la canción que toca. Llamarla de nuevo con la misma no la reinicia. */
  function tune() {
    if (!ctx || ctx.state !== 'running') return;
    var n = on && musicOn ? want : null, file = n && (alt ? alt.u : clips.music && clips.music[n] && '/audio/' + clips.music[n]);
    if (tape && (!file || tape.id !== n)) { fade(tape); tape = null; }
    if (file) { song = null; if (!tape) { var a = tape = new Audio(file); a.id = n; a.loop = !(alt && alt.next); a.onended = function () { if (tape === a && alt && alt.next) alt.next(); }; a.volume = tapeVol(); a.onerror = function () { if (tape !== a) return; tape = null; if (alt) { var bad = alt; alt = null; want = null; if (bad.fail) bad.fail(); } else delete clips.music[n]; tune(); }; var p = a.play(); if (p && p.catch) p.catch(function () {}); } if (tape) tape.playbackRate = hurry; return level(); }
    if (song !== n) { song = n; step = 0; next = ctx.currentTime + 0.12; }
    if (n && !timer) timer = setInterval(pump, 90); if (!n && timer) { clearInterval(timer); timer = null; }
    level();
  }

  // ---------- canciones para adivinar ----------
  var floor = null, disc = null, mark = 0;
  function stopSong() { mark++; if (floor) { var f = floor; floor = null; f.gain.cancelScheduledValues(ctx.currentTime); f.gain.setTargetAtTime(0, ctx.currentTime, 0.03); setTimeout(function () { f.disconnect(); }, 300); } if (disc) { fade(disc); disc = null; } }
  function open() { stopSong(); if (!on || !ctx || ctx.state !== 'running') return false; floor = ctx.createGain(); floor.gain.value = talking ? 0.25 : 0.9; floor.connect(master); return true; }
  /** Toca una melodía o un archivo. `mode`: rev, fast, slow, beat (solo palmas) o deep. Devuelve si suena algo.
      Con `secs` se calla al cabo de ese tiempo y llama a `end`. */
  function sing(song, mode, live, secs, end) {
    if (!open()) return false; var mine = floor, cut = function () { if (secs) setTimeout(function () { if (floor === mine) { stopSong(); end(); } }, secs * 1000); };
    if (song.file) {
      var a = disc = new Audio(song.file); a.preload = 'auto'; a.volume = talking ? 0.3 : 0.9; a.playbackRate = a.defaultPlaybackRate = mode === 'fast' ? 1.7 : mode === 'slow' ? 0.6 : 1; a.preservesPitch = a.webkitPreservesPitch = a.mozPreservesPitch = false;
      a.addEventListener('loadedmetadata', function () { if (song.at && isFinite(a.duration)) a.currentTime = a.duration * song.at; }); a.addEventListener('playing', function once() { a.removeEventListener('playing', once); cut(); }); var p = a.play(); if (p && p.catch) p.catch(function () {}); return true;
    }
    cut(); var list = mode === 'rev' ? song.notes.slice().reverse() : song.notes, sec = 60 / (song.bpm * (mode === 'fast' ? 2.4 : mode === 'slow' ? 0.4 : 1)), id = ++mark, t = ctx.currentTime + 0.25, i = 0, d = floor;
    (function ahead() {
      if (id !== mark || floor !== d) return;
      while (t < ctx.currentTime + 0.6) {
        if (i === list.length) { i = 0; t += Math.max(0.7, sec); if (live) live(-1); continue; }
        var n = list[i++], len = n[1] * sec, f = n[0] && pitch(n[0] - (mode === 'deep' ? 24 : 0));
        if (n[0]) { if (mode === 'beat') clapAt(t, d); else lead(song.lead, f, t, Math.max(0.22, Math.min(len * 0.95, 1.6)), d); if (live) setTimeout(live, Math.max(0, (t - ctx.currentTime) * 1000), n[0]); }
        t += len;
      }
      setTimeout(ahead, 150);
    })();
    return true;
  }
  function lead(kind, f, t, len, d) {
    var bass = f < 130; if (kind === 'brass') { var l = ctx.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = 2200; l.connect(d); env(osc('sawtooth', f), t, 0.16, len, l, 0.02); env(osc('sawtooth', f * 1.005), t, 0.12, len, l, 0.02); }
    else if (kind === 'chip') env(osc('square', f), t, 0.13, len, d, 0.006); else { env(osc(kind === 'pluck' ? 'triangle' : 'sine', f), t, 0.42, len + 0.15, d); env(osc('sine', f * (kind === 'pluck' ? 2 : 4)), t, 0.09, 0.14, d); }
    if (bass) env(osc('triangle', f * 2), t, 0.12, len, d);
  }
  function clapAt(t, d) { for (var k = 0; k < 2; k++) { var o = osc('triangle', k ? 420 : 210); o.frequency.exponentialRampToValueAtTime(k ? 160 : 90, t + 0.07); env(o, t, k ? 0.16 : 0.5, 0.09, d, 0.001); } }
  /** Base de batería a `bpm` durante `n` tiempos. `live(i)` avisa en cada uno. */
  function beats(bpm, n, live) {
    var ok = open(), sec = 60 / bpm, t0 = ok ? ctx.currentTime + 0.5 : 0, id = mark;
    for (var i = 0; i < n; i++) { if (ok) { var t = t0 + i * sec, o = osc('sine', 140); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.1); env(o, t, 0.8, 0.2, floor, 0.002); if (i % 2) clapAt(t, floor); lead('marimba', pitch([60, 64, 67, 64][i % 4] + 12), t, 0.2, floor); lead('pluck', pitch([48, 48, 53, 55][Math.floor(i / 2) % 4]), t, sec * 0.8, floor); } setTimeout(function (k) { if (id === mark) live(k); }, 500 + i * sec * 1000, i); }
    return ok;
  }

  // ---------- grabaciones ----------
  var clips = {}, bufs = {}, voice = null, talking = false;
  function loadClips() {
    fetch('/audio/manifest.json').then(function (r) { return r.json(); }).then(function (m) {
      clips = m; tune();
      Object.keys(m.sfx || {}).forEach(function (k) {
        fetch('/audio/' + m.sfx[k]).then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(function (b) {
          ctx.decodeAudioData(b, function (a) { // se salta el silencio inicial para que el golpe caiga a tiempo
            var d = a.getChannelData(0), i = 0, max = 0; for (var j = 0; j < d.length; j += 8) max = Math.max(max, Math.abs(d[j])); while (i < d.length && Math.abs(d[i]) < max * 0.04) i++;
            bufs[k] = { b: a, at: i / a.sampleRate, vol: max ? Math.min(3, 0.6 / max) : 1 };
          }, function () {});
        }).catch(function () {});
      });
    }).catch(function () {});
  }
  function clip(c) { var s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = c.b; g.gain.value = c.vol; s.connect(g); g.connect(master); s.start(0, c.at); }
  /** La voz española más natural que tenga la tele; muchas no tienen ninguna. */
  function native() {
    var l = window.speechSynthesis ? speechSynthesis.getVoices().filter(function (v) { return /^es/i.test(v.lang); }) : [], rank = function (v) { return (/natural|neural|google|premium|enhanced/i.test(v.name) ? 0 : 2) + (/es[-_]ES/i.test(v.lang) ? 0 : 1); };
    return l.sort(function (a, b) { return rank(a) - rank(b); })[0];
  }
  if (window.speechSynthesis) speechSynthesis.getVoices();
  // Trozos de frase ya descifrados: los nombres y las coletillas se repiten mucho.
  var said = {}, order = [];
  function piece(u) {
    if (said[u]) return said[u];
    if (order.length > 80) delete said[order.shift()];
    order.push(u);
    return said[u] = fetch(u).then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(function (b) { return new Promise(function (ok, no) { ctx.decodeAudioData(b, ok, no); }); }).then(function (a) {
      // Fuera el silencio de los bordes, que al pegar trozos se nota.
      var d = a.getChannelData(0), i = 0, j = d.length - 1, max = 0, k; for (k = 0; k < d.length; k += 8) max = Math.max(max, Math.abs(d[k])); while (i < j && Math.abs(d[i]) < max * 0.02) i++; while (j > i && Math.abs(d[j]) < max * 0.02) j--;
      var pad = a.sampleRate * 0.02; i = Math.max(0, i - pad); j = Math.min(d.length, j + pad * 2); return { b: a, at: i / a.sampleRate, len: (j - i) / a.sampleRate };
    }).catch(function (e) { delete said[u]; order = order.filter(function (x) { return x !== u; }); throw e; });
  }
  /** Los toca seguidos, como una sola frase. Devuelve algo que se puede parar. */
  function chain(list, done) {
    var out = ctx.createGain(), src = [], dead = false; out.connect(master);
    Promise.all(list.map(function (c) { return piece(c.u); })).then(function (l) {
      if (dead) return; var t = ctx.currentTime + 0.03;
      l.forEach(function (p, i) { var s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = p.b; s.connect(g); g.connect(out); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 0.008); g.gain.setValueAtTime(1, t + p.len - 0.012); g.gain.linearRampToValueAtTime(0, t + p.len); s.start(t, p.at, p.len); src.push(s); t += p.len + (list[i].g || 0); });
      src[src.length - 1].onended = function () { if (!dead) done(); };
    }).catch(function () { if (!dead) done(); });
    return { pause: function () { dead = true; src.forEach(function (s) { try { s.stop(); } catch (e) { /* ya había acabado */ } }); out.disconnect(); } };
  }
  var line = [], over = null;
  /** Habla el presentador: grabación si la hay, si no la voz de la tele, y si tampoco, solo el bocadillo. */
  function speak(m, start, end) {
    if (talking && !m.queue) return; if (talking) { if (line.length < 5) line.push([m, start, end, Date.now()]); return; }
    var fin = false, t = null, finish = function () { if (fin) return; fin = true; over = null; clearTimeout(t); voice = null; talking = false; level(); end(); var n; do n = line.shift(); while (n && Date.now() - n[3] > 9000); if (n) speak(n[0], n[1], n[2]); };
    var ms = 1500 + m.text.length * 65, live = on && ctx && ctx.state === 'running', v; over = finish; talking = true; start(!!live);
    if (live) level();
    if (live && m.clips) { t = setTimeout(finish, 20000); voice = chain(m.clips, finish); return; }
    if (live && (v = native())) { var u = new SpeechSynthesisUtterance(m.text); u.voice = v; u.lang = v.lang; u.rate = 1.08; u.pitch = 1.12; u.onend = u.onerror = finish; voice = { pause: function () { speechSynthesis.cancel(); } }; t = setTimeout(finish, ms * 2.2); speechSynthesis.speak(u); return; }
    talking = false; level(); talking = true; t = setTimeout(finish, ms);
  }
  function hush() { line = []; if (voice) { voice.onended = voice.onerror = null; voice.pause(); } if (over) over(); }

  window.SFX = {
    onbeat: function (f) { onbeat = f; },
    play: function (n, a) { var now = Date.now(); if (n !== 'simon' && now - (last[n] || 0) < 60) return; last[n] = now; if (!on || !ctx || ctx.state !== 'running') return; if (bufs[n]) clip(bufs[n]); else fx[n](a); },
    loud: function () { return on; }, unlock: unlock, ready: function () { return !!ctx && ctx.state === 'running'; },
    /** 0 nada, 1 sin música, 2 todo. */
    level: function (n) { on = n > 0; musicOn = n > 1; if (!on) { hush(); stopSong(); } tune(); },
    music: function (n, a) { if (want !== n) { want = n; alt = a || null; hurry = 1; calm = false; } tune(); },
    /** Respiro: calla la melodía y los golpes, y deja bajo y acordes. La canción sigue contando por debajo. */
    calm: function (x) { if (calm !== !!x) { calm = !!x; if (tape) level(); } },
    /** Volumen de la canción subida que está sonando. */
    volume: function (v) { if (alt) { alt.v = v; level(); } },
    hurry: function (x) { if (hurry !== x) { hurry = x; if (tape) tape.playbackRate = x; } },
    sing: sing, beats: beats, stopSong: stopSong, speak: speak, hush: hush, flush: function () { line = []; }, talking: function () { return talking; },
    playing: function () { return tape ? 'tape:' + tape.id : song; },
  };
})();
