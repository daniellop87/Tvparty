(function () {
  'use strict';
  var h = TP.h, fill = TP.fill, $ = function (id) { return document.getElementById(id); };
  var app = $('app'), top = $('top'), scene = $('scene'), bars = $('bars'), floodEl = $('flood');
  var info = null, room = null, view = null, current = null, stopTimer = null, known = {}, risen = {};
  var need = [], done = [];

  function fit() { document.documentElement.style.fontSize = Math.min(innerWidth / 96, innerHeight / 54) + 'px'; }
  addEventListener('resize', fit); fit();

  // ---------- PIN para abrir salas ----------
  var pin = null, at = 0;
  /** Se escribe con las cifras del mando o moviéndose por el teclado de la pantalla. */
  function askPin(bad) {
    pin = ''; at = 0; TP.store.set('pin', null); app.className = 'pinned'; fill(top); fill(document.getElementById('bars'));
    fill(scene, h('div.pinbox', null, h('div.pinsay', null, h('h1', null, 'Escribe el PIN'), h('p', { id: 'pinbad' }, bad || 'Solo hace falta una vez en esta tele.'), h('div.dots', { id: 'dots' })),
      h('div.keys', null, ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'Borrar', '0', 'Entrar'].map(function (k, i) { return h('button' + (i > 8 && i !== 10 ? '.word' : ''), { type: 'button', onclick: function () { at = i; pinKey(k); } }, k); }))));
    drawPin();
  }
  function drawPin() {
    var d = document.getElementById('dots'), l = []; for (var i = 0; i < Math.max(4, pin.length); i++) l.push(h('i' + (i < pin.length ? '.on' : ''))); fill(d, l);
    Array.prototype.forEach.call(document.querySelectorAll('.keys button'), function (b, i) { b.className = b.className.replace(/ ?sel/, '') + (i === at ? ' sel' : ''); });
  }
  function pinKey(k) {
    if (k === 'Borrar') pin = pin.slice(0, -1); else if (k === 'Entrar') { if (pin.length > 3) { TP.store.set('pin', pin); link.send({ t: 'tv', token: TP.store.get('tv'), pin: pin }); } } else if (pin.length < 8) pin += k;
    drawPin();
  }
  function pinMove(e) {
    var c = e.keyCode, d = e.key >= '0' && e.key <= '9' && e.key.length === 1 ? e.key : c >= 96 && c <= 105 ? String(c - 96) : null;
    if (d) return pinKey(d); if (c === 8) { e.preventDefault(); return pinKey('Borrar'); }
    if (c === 13) { e.preventDefault(); return pinKey(document.querySelectorAll('.keys button')[at].textContent); }
    var s = { 37: -1, 38: -3, 39: 1, 40: 3 }[c]; if (s && at + s >= 0 && at + s < 12) { e.preventDefault(); at += s; drawPin(); }
  }

  var told = false; // ¿sabe ya el servidor que hay sonido?
  var link = TP.Link({
    up: function (l) { l.send({ t: 'tv', token: TP.store.get('tv'), pin: TP.store.get('pin') }); },
    down: function () { TP.toast('Sin conexión con el servidor. Reintentando…'); },
    message: function (m) {
      if (m.t === 'pin') askPin(m.bad);
      else if (m.t === 'hello') { info = m; pin = null; told = false; TP.store.set('tv', m.token); tell(); }
      else if (m.t === 'room') { var was = room; room = m; onRoom(was); }
      else if (m.t === 'view') show(m.v);
      else if (m.t === 'rt') { if (m.k === 'done') { done = m.ids; SFX.play('done'); drawBars(); if (current && current.done) current.done(done); } else if (current && current.rt) current.rt(m); }
      else if (m.t === 'throw') toss(m);
      else if (m.t === 'say') hostSays(m);
      else if (m.t === 'toast' || m.t === 'err') TP.toast(m.m);
      else if (m.t === 'replaced') { link.stop(); clear(); flood(null); fill(top); fill(bars); fill(scene, h('div.big', null, h('h1', null, 'La sala se ha abierto en otra pantalla'), h('p', null, 'Recarga esta página para traerla aquí.'))); }
    },
  });
  var cmd = function (c, x) { link.send(Object.assign({ t: 'cmd', c: c }, x)); };
  var game = function (id) { return info.games.filter(function (g) { return g.id === id; })[0]; };
  /** Ficha de un jugador por id; «tele» firma lo que pone el propio juego. */
  var P = function (id) {
    return room.players.filter(function (p) { return p.id === id; })[0] || { id: id, name: id === 'tele' ? 'La tele' : 'Alguien', avatar: 1, color: '#C4C8D4' };
  };
  /** Baña la pantalla de color: crece como un círculo desde el centro, o al instante si `now`. */
  function flood(color, now) {
    floodEl.className = (color ? 'on' : '') + (now ? ' now' : '');
    if (color) floodEl.style.backgroundColor = color;
    app.classList.toggle('dark', color === ART.INK); app.classList.toggle('full', !!color);
  }
  // Siluetas enormes y casi transparentes: dan profundidad sin distraer.
  var deco = $('deco'); [3, 8, 0, 6, 9].forEach(function (s, i) { deco.appendChild(ART.shape(s, 's' + i)); });

  // ---------- el presentador ----------
  var hostEl = $('host'), mouth = null;
  function hostSays(m) {
    SFX.speak(m, function (loud) {
      fill(hostEl, ART.icon('host', 'shut'), ART.icon('hostT', 'open'), m.quiet ? null : h('p' + (m.text.length > 62 ? '.long' : ''), null, m.text));
      hostEl.className = 'on' + (m.quiet ? ' quiet' : ''); if (m.quiet && !loud) hostEl.className = '';
      clearInterval(mouth); mouth = setInterval(function () { hostEl.classList.toggle('talk', Math.random() < 0.55); }, 110);
    }, function () { clearInterval(mouth); hostEl.className = ''; });
  }

  // ---------- lanzamientos entre jugadores ----------
  var flying = 0, HIT = { tomato: 'splat', pie: 'splat', slipper: 'smack', hen: 'cluck', kiss: 'kiss' };
  /** El dibujo más grande y visible de ese jugador en la pantalla. */
  function spot(id) {
    var best = null, area = 0;
    Array.prototype.forEach.call(document.querySelectorAll('[data-p="' + id + '"]'), function (e) { var b = e.getBoundingClientRect(), a = b.width * b.height; if (a > area && b.right > 0 && b.left < innerWidth && b.top < innerHeight && b.bottom > 0) { best = e; area = a; } });
    return best;
  }
  function toss(m) {
    if (flying > 14) return;
    var a = spot(m.from), b = spot(m.to), ar = a && a.getBoundingClientRect(), br = b && b.getBoundingClientRect(), rem = parseFloat(document.documentElement.style.fontSize), z = 5 * rem;
    var x0 = ar ? ar.left + ar.width / 2 : innerWidth * Math.random(), y0 = ar ? ar.top + ar.height / 2 : innerHeight, x1 = br ? br.left + br.width / 2 : innerWidth / 2, y1 = br ? br.top + br.height / 2 : innerHeight * 0.4;
    var e = ART.icon(m.k, 'toss'), t0 = null, up = 9 * rem + Math.abs(x1 - x0) * 0.25; e.style.width = e.style.height = z + 'px'; document.body.appendChild(e); flying++; SFX.play('whoosh');
    requestAnimationFrame(function step(t) {
      t0 = t0 || t; var f = Math.min(1, (t - t0) / 620);
      e.style.transform = 'translate(' + (x0 + (x1 - x0) * f - z / 2) + 'px,' + (y0 + (y1 - y0) * f - Math.sin(f * Math.PI) * up - z / 2) + 'px) rotate(' + f * 540 + 'deg)';
      if (f < 1) return requestAnimationFrame(step);
      document.body.removeChild(e); flying--; SFX.play(HIT[m.k]);
      var w = Math.max(4.4 * rem, br ? br.width * 1.05 : 0), s = ART.icon('mess_' + m.k, 'mess ' + m.k); s.style.width = s.style.height = w + 'px'; s.style.left = x1 - w / 2 + 'px'; s.style.top = y1 - w / 2 + 'px'; document.body.appendChild(s); setTimeout(function () { document.body.removeChild(s); }, 2300);
      if (b) { b.classList.remove('ouch'); void b.offsetWidth; b.classList.add('ouch'); }
    });
  }
  window.TV = { dud: function (id) { link.send({ t: 'dud', id: id }); }, P: P, game: game, flood: flood,
    accent: function () { return view && info ? game(view.game).color : '#FFC91F'; },
    /** El asiento de alguien en la fila de abajo o, si no está, donde se le vea. */
    seat: function (id) { return bars.querySelector('[data-p="' + id + '"]') || spot(id); } };
  // El fondo y quien espera en la sala se mueven con la música.
  if (deco.animate) SFX.onbeat(function (n) {
    if (document.hidden) return;
    deco.animate([{ transform: 'scale(1.05)' }, { transform: 'scale(1)' }], { duration: 420, easing: 'ease-out' });
    if (app.className === 'lobby') Array.prototype.forEach.call(bars.querySelectorAll('.who'), function (e, i) { if ((i + n) % 2) e.animate([{ transform: 'none' }, { transform: 'translateY(-.7rem) rotate(' + (i % 2 ? 5 : -5) + 'deg)' }, { transform: 'none' }], { duration: 380, easing: 'ease-out' }); });
  });

  function onRoom(was) {
    var fresh = []; room.players.forEach(function (p) { if (!known[p.id]) { known[p.id] = 1; if (was) { SFX.play('join'); fresh.push(p); } } });
    SFX.level(room.opts.sound); if (was && was.opts.sound !== room.opts.sound) TP.toast(['Sonido apagado', 'Sin música', 'Música y efectos'][room.opts.sound]);
    if (room.phase === 'lobby') { view = null; SFX.music('lobby'); SFX.hurry(1); if (was && was.phase !== 'lobby') SFX.hush(); drawLobby(); } else if (was && was.phase === 'lobby') SFX.play('start');
    drawBars();
    fresh.forEach(function (p) { var e = TV.seat(p.id); FX.ring(e, p.color, 12); FX.burst(e, { n: 34, colors: [p.color, '#fff', ART.INK], v: 52 }); });
    if (was && was.phase === 'game' && room.phase === 'game') room.players.forEach(function (p) { var o = was.players.filter(function (x) { return x.id === p.id; })[0], n = o && Number(p.score) - Number(o.score), e = n >= 50 && bars.querySelector('[data-p="' + p.id + '"]'); if (e) FX.gain(e, n); });
  }
  function clear() { if (current && current.stop) current.stop(); current = null; if (stopTimer) stopTimer(); stopTimer = null; }

  var shownType = '';
  function show(v) {
    clear(); view = v; need = v.need || []; done = v.done || []; risen = {};
    var g = game(v.game), clock = null, bar = null;
    app.className = 'play t-' + v.type; app.style.setProperty('--a', g.color); app.style.setProperty('--p', '#ECEEF2');
    flood(null);
    if (v.timer) { bar = h('i'); clock = h('b.clock'); }
    fill(top, h('div.line', null, bar), ART.icon(g.id), h('b.gname', null, g.name), v.round ? rounds(v.round) : null, h('span.space'), clock, h('span.mini', null, info.code));
    fill(scene);
    if (v.type !== shownType) { scene.classList.remove('enter'); void scene.offsetWidth; scene.classList.add('enter'); shownType = v.type; }
    current = (SCENES[v.type] || SCENES.big)(v, scene) || {};
    if (v.timer) stopTimer = TP.countdown(v.timer, function (f, s, changed) {
      bar.style.transform = 'scaleX(' + f + ')'; clock.textContent = s;
      top.className = s <= 5 ? 'hurry' : ''; app.classList.toggle('alarm', s <= 5 && s > 0);
      if (changed && s === 10 && v.timer) SFX.hurry(1.12);
      if (changed && s <= 5 && s > 0) SFX.play('tick');
    }); else top.className = '';
    drawBars(); sound(v);
  }
  // ---------- banda sonora ----------
  var TUNES = { clash: 'action', saga: 'sneaky', tone: 'sneaky',  reflex: 'sneaky', stop: null, memory: null, thieves: 'sneaky', impostor: 'sneaky', bluff: 'sneaky', codes: 'think', wave: 'think', duel: 'think', boggle: 'groove', bomb: 'action', splat: 'action', boats: 'action', soccer: 'action', tug: 'action', count: 'think', penalty: 'action', whosaid: 'sneaky' };
  var BY_TAG = { Palabras: 'think', Saber: 'think', 'Acción': 'action', 'Música': null };
  function sound(v) {
    var g = game(v.game), key = v.type === 'final' || v.type === 'awards' ? 'final' : v.type === 'intro' ? 'groove' : g.id in TUNES ? TUNES[g.id] : g.tag in BY_TAG ? BY_TAG[g.tag] : 'groove';
    SFX.music(key); SFX.hurry(1);
    if (v.type === 'intro' || v.type === 'pulse' && v.state === 'play' || v.type === 'listen' && !v.reveal) SFX.hush(); // cuando hay que escuchar, nadie habla
    if (v.type === 'awards' || v.type === 'final') SFX.flush(); // lo que quedaba por decir ya es viejo
  }
  function rounds(r) { var l = []; for (var i = 1; i <= r[1]; i++) l.push(h('i' + (i < r[0] ? '.past' : i === r[0] ? '.now' : ''))); return h('span.rounds', { 'aria-label': 'Ronda ' + r[0] + ' de ' + r[1] }, l); }

  function tag(id, e) { e.setAttribute('data-p', id); return e; }
  // ---------- la fila de jugadores ----------
  function drawBars() {
    if (!room || !info) return;
    var lobby = room.phase === 'lobby', list = lobby ? room.players : room.players.filter(function (p) { return !p.gone && (!room.playing || room.playing.indexOf(p.id) >= 0); });
    var out = list.map(function (p) {
      var asked = need.length && view, up = asked && done.indexOf(p.id) >= 0, wait = asked && need.indexOf(p.id) >= 0 && !up, fresh = up && !risen[p.id];
      if (up) risen[p.id] = 1;
      var note = !p.on ? 'sin conexión' : lobby || room.phase === 'final' ? (p.stars ? p.stars + (p.stars === 1 ? ' estrella' : ' estrellas') : p.id === room.vip ? 'elige el juego' : 'dentro') : String(p.score);
      return h('div.pl' + (up ? '.up' : '') + (fresh ? '.fresh' : '') + (wait ? '.wait' : '') + (p.on ? '' : '.off') + (lobby && p.id === room.vip ? '.vip' : ''), null,
        tag(p.id, ART.who(p, !p.on ? 'sleep' : up ? 'happy' : lobby ? 'smile' : 'idle', '', wait ? [0, -1] : null)), h('b', null, p.name), h('small', null, note));
    });
    if (lobby) for (var i = list.length; i < info.max; i++) out.push(h('div.pl.free', null, h('i')));
    fill(bars, out);
    Array.prototype.forEach.call(bars.querySelectorAll('.idle .fc, .smile .fc'), function (f, i) { f.style.animationDelay = -(i * 1.7 % 5) + 's'; });
  }

  // ---------- QR propio: módulos redondeados y esquinas de una pieza ----------
  function qr(q) {
    var n = q.size, d = '', on = function (x, y) { return x >= 0 && y >= 0 && x < n && y < n && q.cells[y * n + x] === '1'; }, eye = function (x, y) { return (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7); };
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) if (on(x, y) && !eye(x, y)) {
      var w = 1; while (on(x + w, y) && !eye(x + w, y)) w++;
      d += 'M' + (x + 0.45) + ' ' + (y + 0.04) + 'h' + (w - 0.9) + 'a.46 .46 0 0 1 0 .92h' + (0.9 - w) + 'a.46 .46 0 0 1 0-.92z'; x += w - 1;
    }
    var svg = TP.svg('svg', { viewBox: '-3 -3 ' + (n + 6) + ' ' + (n + 6), role: 'img', 'aria-label': 'Código QR para entrar' });
    svg.appendChild(TP.svg('path', { d: d, fill: ART.INK }));
    [[0, 0], [n - 7, 0], [0, n - 7]].forEach(function (c) {
      svg.appendChild(TP.svg('rect', { x: c[0] + 0.5, y: c[1] + 0.5, width: 6, height: 6, rx: 1.7, fill: 'none', stroke: ART.INK, 'stroke-width': 1 }));
      svg.appendChild(TP.svg('rect', { x: c[0] + 2, y: c[1] + 2, width: 3, height: 3, rx: 0.9, fill: ART.INK }));
    });
    return svg;
  }

  // ---------- vestíbulo ----------
  var lastSel = null;
  function drawLobby() {
    clear(); need = []; done = []; flood(null);
    var g = game(room.selected), n = room.players.filter(function (p) { return p.on; }).length, moved = lastSel !== g.id; lastSel = g.id;
    app.className = 'lobby'; app.style.setProperty('--a', g.color); app.style.setProperty('--p', '#fff');
    fill(top);
    var facts = [g.min === 1 ? 'Para cualquiera' : 'Desde ' + g.min + ' jugadores', 'Partida ' + ['corta', 'normal', 'larga'][room.opts.len]].concat(room.opts.kids ? ['Modo peques'] : []);
    fill(scene,
      h('section.join', null, h('h1', null, 'TV Party'), h('div.qr', null, qr(info.qr)), h('p', null, 'Escanea para jugar, o entra en'), h('p.url', null, info.base),
        h('div.code', { 'aria-label': 'Código ' + info.code }, info.code.split('').map(function (c) { return h('b', null, c); }))),
      h('section.shelf', null,
        h('div.hero' + (moved ? '.moved' : ''), { style: { backgroundColor: g.color, '--p': g.color, '--a': '#fff' } }, h('div.what', null, h('small', null, g.tag), h('h2', null, g.name), h('p', null, g.pitch), h('div.facts', null, facts.map(function (f) { return h('span', null, f); }))), ART.icon(g.id)),
        h('div.grid', null, info.games.map(function (x) {
          return h('button.card' + (x.id === g.id ? '.sel' : '') + (n && n < x.min ? '.few' : ''), {
            style: { '--a': x.id === g.id ? '#fff' : x.color, backgroundColor: x.id === g.id ? x.color : '' }, tabIndex: -1, 'aria-label': x.name, onclick: function () { if (x.id === room.selected) cmd('start'); else cmd('select', { game: x.id }); },
          }, ART.icon(x.id));
        })),
        h('p.hint', null, SFX.ready() ? (n ? 'Elige desde el móvil, o con las flechas y OK' : 'Esperando al primer jugador') : 'Pulsa OK para activar el sonido')));
  }

  // ---------- mando de la tele o teclado ----------
  addEventListener('click', function () { wake(); });
  /** El navegador solo deja sonar tras un toque: al conseguirlo se avisa al servidor para que grabe voces. */
  // El servidor solo pone música y voz si sabe que aquí suena. Hay teles que tardan segundos en activar el sonido: se mira hasta que lo esté.
  function tell() { if (!told && info && SFX.ready() && link.send({ t: 'audio' })) { told = true; refresh(); } }
  function wake() { var r = SFX.ready(); SFX.unlock(); if (!r) setTimeout(tell, 100); return r; }
  setInterval(tell, 500);
  if (/TVPartyTele/.test(navigator.userAgent)) wake(); // la app sí puede sonar sin que nadie toque nada
  function refresh() { if (room && room.phase === 'lobby') drawLobby(); }
  addEventListener('keydown', function (e) {
    var k = e.key, code = e.keyCode, was = wake();
    if (pin !== null) return pinMove(e);
    if (!room) return;
    if (k === 'm' || k === 'M') return cmd('opts', { sound: (room.opts.sound + 2) % 3 });
    var ok = k === 'Enter' || code === 13;
    if (room.phase === 'lobby') {
      if (ok) { e.preventDefault(); if (!was) return; return cmd('start'); }
      var step = { 37: -1, 38: -13, 39: 1, 40: 13 }[code]; if (!step) return;
      e.preventDefault();
      var i = info.games.indexOf(game(room.selected)) + step;
      if (i >= 0 && i < info.games.length) { SFX.play('move'); cmd('select', { game: info.games[i].id }); }
    } else if (room.phase === 'final' && ok) cmd(room.marathon ? 'skip' : 'lobby');
  });
  if (navigator.wakeLock) { var keep = function () { if (!document.hidden) navigator.wakeLock.request('screen').catch(function () {}); }; keep(); document.addEventListener('visibilitychange', keep); }
})();
