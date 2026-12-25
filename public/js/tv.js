(function () {
  'use strict';
  var h = TP.h, fill = TP.fill, $ = function (id) { return document.getElementById(id); };
  var app = $('app'), top = $('top'), scene = $('scene'), bars = $('bars');
  var info = null, room = null, view = null, current = null, stopTimer = null, known = {};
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
      else if (m.t === 'replaced') { link.stop(); clear(); fill(top); fill(bars); fill(scene, h('div.big', null, h('h1', null, 'La sala se ha abierto en otra pantalla'), h('p', null, 'Recarga esta página para traerla aquí.'))); }
    },
  });
  var cmd = function (c, x) { link.send(Object.assign({ t: 'cmd', c: c }, x)); };
  var game = function (id) { return info.games.filter(function (g) { return g.id === id; })[0]; };
  /** Ficha de un jugador por id; «tele» firma las mentiras de relleno. */
  var P = function (id) {
    return room.players.filter(function (p) { return p.id === id; })[0] || { id: id, name: id === 'tele' ? 'La tele' : '—', avatar: id === 'tele' ? '📺' : '👤', color: '#E3D0B4' };
  };
  window.TV = { P: P, game: game, room: function () { return room; } };

  function onRoom(was) {
    room.players.forEach(function (p) { if (!known[p.id]) { known[p.id] = 1; if (was) SFX.play('join'); } });
    if (room.phase === 'lobby') { view = null; drawLobby(); } else if (was && was.phase === 'lobby') SFX.play('start');
    drawBars();
  }

  function clear() { if (current && current.stop) current.stop(); current = null; if (stopTimer) stopTimer(); stopTimer = null; }

  function show(v) {
    clear(); view = v; need = v.need || []; done = v.done || [];
    var g = game(v.game), timerEl = null, bar = null;
    app.className = 'play t-' + v.type; app.style.backgroundColor = g.color;
    if (v.timer) { bar = h('i'); timerEl = h('div.clock', null, h('b'), h('span', null, bar)); }
    fill(top, h('div.gname', null, h('span', null, g.icon), ' ', g.name),
      v.round ? h('div.round', null, 'Ronda ' + v.round[0] + ' de ' + v.round[1]) : null,
      timerEl, h('div.mini', null, 'Sala ', h('b', null, info.code)));
    fill(scene);
    current = (SCENES[v.type] || SCENES.big)(v, scene) || {};
    if (v.timer) stopTimer = TP.countdown(v.timer, function (f, s, changed) {
      bar.style.width = f * 100 + '%'; timerEl.firstChild.textContent = s;
      timerEl.className = 'clock' + (s <= 5 ? ' hurry' : '');
      if (changed && s <= 5 && s > 0) SFX.play('tick');
    });
    drawBars();
  }

  // ---------- las barras: cada jugador es una franja de color ----------
  function drawBars() {
    if (!room || !info) return;
    var lobby = room.phase === 'lobby', list = lobby ? room.players : room.players.filter(function (p) { return !p.gone && (!room.playing || room.playing.indexOf(p.id) >= 0); });
    var out = list.map(function (p) {
      var up = need.length && view ? done.indexOf(p.id) >= 0 : false, wait = need.length && view && need.indexOf(p.id) >= 0 && !up;
      return h('div.bar' + (up ? '.up' : '') + (wait ? '.wait' : '') + (p.on ? '' : '.off'), { style: { backgroundColor: p.color } },
        h('span.av', null, p.avatar), h('b', null, p.name),
        h('small', null, !p.on ? 'sin conexión' : lobby || room.phase === 'final' ? (p.stars ? '★ ' + p.stars : p.id === room.vip ? 'manda' : 'dentro') : up ? '✓ listo' : p.score + ' pts'));
    });
    if (lobby) for (var i = list.length; i < info.max; i++) out.push(h('div.bar.free', null, h('b', null, i === list.length ? 'Tu sitio' : '')));
    fill(bars, out);
  }

  // ---------- vestíbulo ----------
  function drawLobby() {
    clear(); need = []; done = [];
    var g = game(room.selected), n = room.players.filter(function (p) { return p.on; }).length;
    app.className = 'lobby'; app.style.backgroundColor = '';
    fill(top);
    var qr = h('div.qr'); qr.innerHTML = info.qr; // SVG generado por nuestro servidor
    var len = ['Corta', 'Normal', 'Larga'][room.opts.len];
    fill(scene,
      h('section.join', null, h('h1', null, 'TV', h('br'), 'Party'), qr,
        h('p', null, 'Escanea el QR o entra en'), h('p.url', null, info.base), h('p.code', null, info.code)),
      h('section.shelf', null,
        h('div.grid', null, info.games.map(function (x) {
          return h('button.card' + (x.id === g.id ? '.sel' : '') + (n && n < x.min ? '.few' : ''), {
            style: { backgroundColor: x.color }, tabIndex: -1, onclick: function () { if (x.id === room.selected) cmd('start'); else cmd('select', { game: x.id }); },
          }, h('span', null, x.icon), h('b', null, x.name));
        })),
        h('div.about', null,
          h('div.what', null, h('h2', null, g.name), h('p', null, g.pitch)),
          h('div.meta', null, h('p', null, g.tag + ' · desde ' + g.min + (g.min === 1 ? ' jugador' : ' jugadores')), h('p', null, 'Partida ' + len.toLowerCase() + (room.opts.kids ? ' · modo peques' : '')),
            h('p.how', null, SFX.ready() ? (n ? 'Elige desde el móvil que manda, o con el mando de la tele' : 'Esperando a que entre alguien…') : 'Pulsa OK en la tele para activar el sonido')))));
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
      var step = { 37: -1, 38: -6, 39: 1, 40: 6 }[code]; if (!step) return;
      e.preventDefault();
      var i = info.games.indexOf(game(room.selected)) + step;
      if (i >= 0 && i < info.games.length) { SFX.play('move'); cmd('select', { game: info.games[i].id }); }
    } else if (room.phase === 'final' && ok) cmd(room.marathon ? 'skip' : 'lobby');
  });
  if (navigator.wakeLock) { var keep = function () { if (!document.hidden) navigator.wakeLock.request('screen').catch(function () {}); }; keep(); document.addEventListener('visibilitychange', keep); }
})();
