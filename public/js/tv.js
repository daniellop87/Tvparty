(function () {
  'use strict';
  var h = TP.h, fill = TP.fill, $ = function (id) { return document.getElementById(id); };
  var app = $('app'), top = $('top'), scene = $('scene'), bars = $('bars'), floodEl = $('flood');
  var info = null, room = null, view = null, current = null, stopTimer = null, known = {}, risen = {};
  var need = [], done = [];

  function fit() { document.documentElement.style.fontSize = Math.min(innerWidth / 96, innerHeight / 54) + 'px'; }
  addEventListener('resize', fit); fit();

  var link = TP.Link({
    up: function (l) { l.send({ t: 'tv', token: TP.store.get('tv') }); },
    down: function () { TP.toast('Sin conexión con el servidor. Reintentando…'); },
    message: function (m) {
      if (m.t === 'hello') { info = m; TP.store.set('tv', m.token); }
      else if (m.t === 'room') { var was = room; room = m; onRoom(was); }
      else if (m.t === 'view') show(m.v);
      else if (m.t === 'rt') { if (m.k === 'done') { done = m.ids; SFX.play('done'); drawBars(); } else if (current && current.rt) current.rt(m); }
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
    app.classList.toggle('dark', color === ART.INK);
  }
  window.TV = { P: P, game: game, flood: flood };

  function onRoom(was) {
    room.players.forEach(function (p) { if (!known[p.id]) { known[p.id] = 1; if (was) SFX.play('join'); } });
    if (room.phase === 'lobby') { view = null; drawLobby(); } else if (was && was.phase === 'lobby') SFX.play('start');
    drawBars();
  }
  function clear() { if (current && current.stop) current.stop(); current = null; if (stopTimer) stopTimer(); stopTimer = null; }

  function show(v) {
    clear(); view = v; need = v.need || []; done = v.done || []; risen = {};
    var g = game(v.game), clock = null, bar = null;
    app.className = 'play t-' + v.type; app.style.setProperty('--a', g.color); app.style.setProperty('--p', '#ECEEF2');
    flood(null);
    if (v.timer) { bar = h('i'); clock = h('b.clock'); }
    fill(top, h('div.line', null, bar), ART.icon(g.id), h('b.gname', null, g.name), v.round ? rounds(v.round) : null, h('span.space'), clock, h('span.mini', null, info.code));
    fill(scene);
    current = (SCENES[v.type] || SCENES.big)(v, scene) || {};
    if (v.timer) stopTimer = TP.countdown(v.timer, function (f, s, changed) {
      bar.style.transform = 'scaleX(' + f + ')'; clock.textContent = s;
      top.className = s <= 5 ? 'hurry' : '';
      if (changed && s <= 5 && s > 0) SFX.play('tick');
    }); else top.className = '';
    drawBars();
  }
  function rounds(r) { var l = []; for (var i = 1; i <= r[1]; i++) l.push(h('i' + (i < r[0] ? '.past' : i === r[0] ? '.now' : ''))); return h('span.rounds', { 'aria-label': 'Ronda ' + r[0] + ' de ' + r[1] }, l); }

  // ---------- la fila de jugadores ----------
  function drawBars() {
    if (!room || !info) return;
    var lobby = room.phase === 'lobby', list = lobby ? room.players : room.players.filter(function (p) { return !p.gone && (!room.playing || room.playing.indexOf(p.id) >= 0); });
    var out = list.map(function (p) {
      var asked = need.length && view, up = asked && done.indexOf(p.id) >= 0, wait = asked && need.indexOf(p.id) >= 0 && !up, fresh = up && !risen[p.id];
      if (up) risen[p.id] = 1;
      var note = !p.on ? 'sin conexión' : lobby || room.phase === 'final' ? (p.stars ? p.stars + (p.stars === 1 ? ' estrella' : ' estrellas') : p.id === room.vip ? 'elige el juego' : 'dentro') : String(p.score);
      return h('div.pl' + (up ? '.up' : '') + (fresh ? '.fresh' : '') + (wait ? '.wait' : '') + (p.on ? '' : '.off') + (lobby && p.id === room.vip ? '.vip' : ''), null,
        ART.who(p, !p.on ? 'sleep' : up ? 'happy' : lobby ? 'smile' : 'idle', '', wait ? [0, -1] : null), h('b', null, p.name), h('small', null, note));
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
  addEventListener('click', function () { var r = SFX.ready(); SFX.unlock(); if (!r) setTimeout(refresh, 200); });
  function refresh() { if (room && room.phase === 'lobby') drawLobby(); }
  addEventListener('keydown', function (e) {
    var k = e.key, code = e.keyCode, was = SFX.ready(); SFX.unlock();
    if (!room) return;
    if (k === 'm' || k === 'M') return TP.toast(SFX.toggle() ? 'Sonido activado' : 'Sonido apagado');
    var ok = k === 'Enter' || code === 13;
    if (room.phase === 'lobby') {
      if (ok) { e.preventDefault(); if (!was) return setTimeout(refresh, 200); return cmd('start'); }
      var step = { 37: -1, 38: -8, 39: 1, 40: 8 }[code]; if (!step) return;
      e.preventDefault();
      var i = info.games.indexOf(game(room.selected)) + step;
      if (i >= 0 && i < info.games.length) { SFX.play('move'); cmd('select', { game: info.games[i].id }); }
    } else if (room.phase === 'final' && ok) cmd(room.marathon ? 'skip' : 'lobby');
  });
  if (navigator.wakeLock) { var keep = function () { if (!document.hidden) navigator.wakeLock.request('screen').catch(function () {}); }; keep(); document.addEventListener('visibilitychange', keep); }
})();
