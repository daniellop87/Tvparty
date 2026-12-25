/* Efectos sintetizados con WebAudio: sin archivos que descargar. */
(function () {
  'use strict';
  var ctx = null, on = true;
  function unlock() { if (!ctx) { var A = window.AudioContext || window.webkitAudioContext; if (!A) return; ctx = new A(); } if (ctx.state === 'suspended') ctx.resume(); }
  function note(f, at, dur, type, vol, slide) {
    if (!ctx || !on || ctx.state !== 'running') return;
    var t = ctx.currentTime + (at || 0), o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'triangle'; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(vol || 0.2, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, vol) {
    if (!ctx || !on || ctx.state !== 'running') return;
    var n = Math.floor(ctx.sampleRate * dur), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
    var s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = b; f.type = 'lowpass'; f.frequency.value = 900; g.gain.value = vol; s.connect(f); f.connect(g); g.connect(ctx.destination); s.start();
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
  fx.flip = function () { note(520, 0, 0.05, 'triangle', 0.12); };
  fx.whoosh = function () { note(300, 0, 0.35, 'sine', 0.1, 900); }; fx.splat = function () { noise(0.22, 0.8); note(180, 0, 0.18, 'sine', 0.3, 60); };
  fx.smack = function () { noise(0.07, 1); note(900, 0, 0.05, 'square', 0.12, 200); }; fx.kiss = function () { note(700, 0, 0.12, 'sine', 0.2, 1500); };
  fx.cluck = function () { [0, 0.11, 0.22].forEach(function (t, i) { note(i === 2 ? 900 : 620, t, i === 2 ? 0.2 : 0.07, 'sawtooth', 0.1, i === 2 ? 480 : 520); }); };
  fx.evil = function () { run([330, 311, 294, 277], 0.1, 0.2, 'square'); }; fx.freeze = function () { run([1568, 1976, 2349], 0.05, 0.3, 'sine'); }; fx.drum = function () { for (var i = 0; i < 8; i++) note(150, i * 0.05, 0.05, 'triangle', 0.18, 90); };
  window.SFX = {
    play: function (n, a) { var now = Date.now(); if (n !== 'simon' && now - (last[n] || 0) < 60) return; last[n] = now; fx[n](a); },
    unlock: unlock, ready: function () { return !!ctx && ctx.state === 'running'; },
    toggle: function () { on = !on; return on; },
  };
})();
