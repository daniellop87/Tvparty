(function () {
  'use strict';
  var h = TP.h, fill = TP.fill, top = document.getElementById('top'), pad = document.getElementById('pad'), net = document.getElementById('net');
  var FACES = ['🦊', '🐼', '🐸', '🦁', '🐙', '🦄', '🐵', '🐯', '🐷', '🐧', '🦖', '🐨', '👽', '🤖', '👻', '🤠', '🧙', '🥷', '🧜', '🦸', '🐶', '🐱', '🐻', '🐔'];
  var url = location.pathname.match(/^\/j\/([A-Za-z]{4})$/), code = url ? url[1].toUpperCase() : '';
  var session = TP.store.get('session'), me = TP.store.get('me') || { name: '', avatar: FACES[Math.floor(Math.random() * FACES.length)] };
  if (session && code && session.code !== code) session = null; // QR de otra sala
  var room = null, games = null, view = null, current = null, stopTimer = null, bar = null, joined = false, menu = false, sure = false, opened = '';

  var link = TP.Link({
    up: function (l) { net.className = ''; if (session) l.send({ t: 'join', code: session.code, token: session.token, resume: true }); else home(); },
    down: function () { net.className = 'on'; },
    message: function (m) {
      if (m.t === 'joined') { joined = true; games = m.games; session = { code: m.code, token: m.token, id: m.id }; TP.store.set('session', session); view = null; keepAwake(); }
      else if (m.t === 'room') { room = m; onRoom(); }
      else if (m.t === 'view') { view = m.v; showPad(); }
      else if (m.t === 'rt') { if (current && current.rt) current.rt(m); }
      else if (m.t === 'toast') { TP.toast(m.m); }
      else if (m.t === 'err') { if (m.code === 'room' || m.code === 'token') { session = null; TP.store.set('session', null); } joined = false; home(); TP.toast(m.m); }
      else if (m.t === 'left') { leave(); }
      else if (m.t === 'replaced') { link.stop(); clear(); fill(top); fill(pad, h('div.wait', null, h('h1', null, 'Has entrado desde otra pestaña'), h('p', null, 'Recarga esta para volver aquí.'))); }
    },
  });
  var cmd = function (c, x) { link.send(Object.assign({ t: 'cmd', c: c }, x)); };
  var mine = function () { return room.players.filter(function (p) { return p.id === session.id; })[0]; };
  var boss = function () { return room && session && room.vip === session.id; };
  function clear() { if (current && current.stop) current.stop(); current = null; if (stopTimer) stopTimer(); stopTimer = null; }
  function leave() { session = null; joined = false; room = null; view = null; TP.store.set('session', null); clear(); home(); }
  function keepAwake() { if (navigator.wakeLock && !document.hidden) navigator.wakeLock.request('screen').catch(function () {}); }
  document.addEventListener('visibilitychange', function () { if (joined) keepAwake(); });

  // ---------- entrada ----------
  function home() {
    clear(); fill(top); document.body.style.backgroundColor = ''; document.body.className = 'home';
    var c = h('input.code', { value: code, maxLength: 4, autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, placeholder: 'ABCD', id: 'c' }), n = h('input', { value: me.name, maxLength: 12, autocomplete: 'off', placeholder: 'Tu nombre', id: 'n' }), f = h('div.faces');
    function faces() { fill(f, FACES.map(function (x) { return h('button' + (x === me.avatar ? '.on' : ''), { type: 'button', onclick: function () { me.avatar = x; faces(); } }, x); })); }
    faces();
    fill(pad, h('form.form.enter', { onsubmit: function (e) {
      e.preventDefault(); me.name = n.value.trim(); code = c.value.trim().toUpperCase(); TP.store.set('me', me);
      if (code.length !== 4) return TP.toast('El código tiene 4 letras y sale en la tele.'); if (!me.name) { n.focus(); return TP.toast('Escribe tu nombre.'); }
      if (!link.send({ t: 'join', code: code, name: me.name, avatar: me.avatar })) TP.toast('Sin conexión. Prueba otra vez.');
    } }, h('h1', null, 'TV Party'), h('label', { htmlFor: 'c' }, 'Código de la tele'), c, h('label', { htmlFor: 'n' }, 'Nombre'), n, h('p.lab', null, 'Elige tu cara'), f, h('button.main', { type: 'submit' }, 'Entrar')));
  }

  // ---------- cabecera ----------
  function drawTop() {
    var p = mine(); if (!p) return;
    bar = h('i');
    fill(top, h('div.me', { style: { backgroundColor: p.color } }, p.avatar + ' ' + p.name), h('div.pts', null, room.phase === 'game' ? p.score + ' pts' : '★ ' + p.stars),
      h('button.menu', { 'aria-label': 'Menú', 'aria-expanded': menu, onclick: function () { menu = !menu; sure = false; drawTop(); } }, menu ? '✕' : '☰'), h('div.time', null, bar),
      menu ? h('div.sheet', null, boss() && room.phase === 'game' ? [item('Saltar esta fase', function () { cmd('skip'); }), sure ? item('Sí, terminar para todos', function () { cmd('lobby'); }) : h('button', { onclick: function () { sure = true; drawTop(); } }, 'Terminar el juego')] : null, item('Salir de la sala', function () { link.send({ t: 'leave' }); })) : null);
  }
  function item(t, fn) { return h('button', { onclick: function () { menu = false; sure = false; fn(); if (room) drawTop(); } }, t); }

  function onRoom() {
    if (!joined) return;
    drawTop();
    if (room.phase === 'lobby') { view = null; lobby(); } else if (view && view.type === 'final') showPad();
    else opened = '';
  }

  // ---------- mando de cada juego ----------
  function showPad() {
    if (!room) return;
    clear(); menu = false; drawTop();
    var g = games.filter(function (x) { return x.id === view.game; })[0];
    document.body.className = 'play p-' + view.type; document.body.style.backgroundColor = g ? g.color : '';
    if (view.type === 'final') return final();
    var ask = view.ask, send = function (v) { return link.send({ t: 'in', v: v, a: ask }); };
    current = (PADS[view.type] || PADS.wait)(view, pad, send) || {};
    if (view.timer) { var t = view.timer; stopTimer = TP.countdown(t, function (f) { if (bar) { bar.style.width = f * 100 + '%'; bar.className = f < 0.2 ? 'hurry' : ''; } }); }
  }
  function final() {
    var v = view;
    fill(pad, h('div.wait' + (v.place === 1 ? '.ok' : ''), null, h('h1', null, v.place ? (v.place === 1 ? '¡Has ganado!' : v.place + '.º puesto') : 'Partida terminada'), v.place ? h('p', null, v.score + ' puntos · +' + v.stars + ' ★') : null,
      boss() ? h('div.after', null, v.next && room.marathon ? h('button.main', { onclick: function () { cmd('skip'); } }, 'Siguiente juego') : h('button.main', { onclick: function () { cmd('again'); } }, 'Jugar otra vez'), h('button.alt', { onclick: function () { cmd('lobby'); } }, v.next && room.marathon ? 'Dejar el maratón' : 'Elegir otro juego')) : h('p', null, v.next && room.marathon ? 'El siguiente juego empieza enseguida.' : 'Esperando a que elijan el siguiente juego…')));
  }

  // ---------- vestíbulo ----------
  function lobby() {
    clear(); document.body.className = 'lobby'; document.body.style.backgroundColor = '';
    var n = room.players.filter(function (p) { return p.on; }).length;
    if (!boss()) { var v = room.players.filter(function (p) { return p.id === room.vip; })[0]; opened = ''; return fill(pad, h('div.wait', null, h('h1', null, '¡Estás dentro!'), h('p', null, (v ? v.name : 'Alguien') + ' elige el juego. Mira la tele.'), h('p.tip', null, 'Este móvil será tu mando: cambia con cada juego.'))); }
    var keep = opened === 'boss' ? pad.scrollTop : 0; opened = 'boss';
    var sel = games.filter(function (g) { return g.id === room.selected; })[0], tags = [];
    games.forEach(function (g) { if (tags.indexOf(g.tag) < 0) tags.push(g.tag); });
    var others = room.players.filter(function (p) { return p.id !== session.id; });
    fill(pad, h('div.boss', null, h('h1', null, 'Tú mandas'), h('p', null, 'Elige juego para todos. Sois ' + n + '.'),
      h('div.seg', { role: 'group', 'aria-label': 'Duración' }, ['Corta', 'Normal', 'Larga'].map(function (t, i) { return h('button' + (room.opts.len === i ? '.on' : ''), { 'aria-pressed': room.opts.len === i, onclick: function () { cmd('opts', { len: i }); } }, t); })),
      h('button.kids' + (room.opts.kids ? '.on' : ''), { 'aria-pressed': room.opts.kids, onclick: function () { cmd('opts', { kids: !room.opts.kids }); } }, h('b', null, 'Modo peques'), h('span', null, room.opts.kids ? 'Activado: más fácil y más lento' : 'Preguntas fáciles y ritmo tranquilo')),
      h('button.kids', { onclick: function () { cmd('marathon'); } }, h('b', null, 'Maratón'), h('span', null, 'Cinco juegos al azar seguidos, con campeón final')),
      tags.map(function (t) { return h('section', null, h('h2', null, t), h('div.games', null, games.filter(function (g) { return g.tag === t; }).map(function (g) { return h('button' + (g.id === sel.id ? '.sel' : '') + (n < g.min ? '.few' : ''), { style: { backgroundColor: g.color }, onclick: function () { cmd('select', { game: g.id }); } }, h('span', null, g.icon), h('b', null, g.name), n < g.min ? h('small', null, 'Mínimo ' + g.min) : null); }))); }),
      others.length ? h('section', null, h('h2', null, 'Jugadores'), others.map(function (p) { return h('div.kick', null, h('span', null, p.avatar + ' ' + p.name + (p.on ? '' : ' (sin conexión)')), h('button', { onclick: function () { cmd('kick', { id: p.id }); } }, 'Quitar')); }), h('button.alt', { onclick: function () { cmd('reset'); } }, 'Poner las estrellas a cero')) : null,
      h('div.play', null, h('p', null, sel.pitch), h('button.main', { onclick: function () { cmd('start'); } }, 'Jugar a ' + sel.name))));
    pad.scrollTop = keep;
  }
})();
