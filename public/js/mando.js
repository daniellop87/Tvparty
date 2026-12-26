(function () {
  'use strict';
  var h = TP.h, fill = TP.fill, top = document.getElementById('top'), pad = document.getElementById('pad'), net = document.getElementById('net'), body = document.body, tint = document.querySelector('meta[name=theme-color]');
  var url = location.pathname.match(/^\/j\/([A-Za-z]{4})$/), code = url ? url[1].toUpperCase() : '', TRY = ['#FF5D5D', '#4C9BFF', '#FFC91F', '#2FBF71', '#FF83C0', '#A583FF', '#FF9330', '#22C3C3', '#A5D328', '#C9A27A', '#FF5D5D', '#4C9BFF'];
  var session = TP.store.get('session'), me = TP.store.get('me') || { name: '' };
  if (!(me.avatar >= 0 && me.avatar < ART.SHAPES)) me.avatar = Math.floor(Math.random() * ART.SHAPES);
  if (session && code && session.code !== code) session = null; // QR de otra sala
  var room = null, games = null, view = null, current = null, stopTimer = null, bar = null, joined = false, menu = false, sure = false, opened = '';

  var link = TP.Link({
    up: function (l) { net.className = ''; if (session) l.send({ t: 'join', code: session.code, token: session.token, resume: true }); else if (!pad.querySelector('.enter')) home(); },
    down: function () { net.className = session ? 'on' : 'on bar'; net.textContent = session ? 'Reconectando…' : 'Sin conexión con el juego. Reintentando…'; },
    message: function (m) {
      if (m.t === 'joined') { joined = true; games = m.games; session = { code: m.code, token: m.token, id: m.id }; TP.store.set('session', session); view = null; keepAwake(); }
      else if (m.t === 'room') { room = m; onRoom(); }
      else if (m.t === 'view') { view = m.v; showPad(); }
      else if (m.t === 'rt') { if (current && current.rt) current.rt(m); }
      else if (m.t === 'splat') splat(m);
      else if (m.t === 'toast') { TP.toast(m.m); }
      else if (m.t === 'clips') drawClips(m);
      else if (m.t === 'err') { if (m.code === 'room' || m.code === 'token') { session = null; TP.store.set('session', null); } joined = false; home(); TP.toast(m.m); }
      else if (m.t === 'left') { leave(); }
      else if (m.t === 'replaced') { link.stop(); clear(); fill(top); fill(pad, h('div.wait', null, h('h1', null, 'Has entrado desde otra pestaña'), h('p', null, 'Recarga esta para volver aquí.'))); }
    },
  });
  var cmd = function (c, x) { link.send(Object.assign({ t: 'cmd', c: c }, x)); };
  var find = function (id) { return room && room.players.filter(function (p) { return p.id === id; })[0]; };
  var mine = function () { return session && find(session.id); };
  window.ME = function () { return mine() || { avatar: me.avatar, color: '#FFC91F' }; };
  window.PLAYER = function (id) { return find(id) || { name: '—', avatar: 0, color: '#C4C8D4' }; };
  window.MYID = function () { return session && session.id; };
  window.COLOR = function (id) { return (find(id) || { color: '#C4C8D4' }).color; };
  var boss = function () { return room && session && room.vip === session.id; };
  function clear() { if (current && current.stop) current.stop(); current = null; if (stopTimer) stopTimer(); stopTimer = null; }
  function leave() { closeTray(); session = null; joined = false; room = null; view = null; TP.store.set('session', null); clear(); home(); }
  function keepAwake() { if (navigator.wakeLock && !document.hidden) navigator.wakeLock.request('screen').catch(function () {}); }
  document.addEventListener('visibilitychange', function () { if (joined) keepAwake(); });
  /** El móvil entero toma el color de su jugador. */
  function dress(cls) { var c = mine() ? mine().color : '#ECEEF2'; body.className = cls; body.style.setProperty('--me', c); tint.setAttribute('content', c); if (window.TVApp) TVApp.tint(c); }

  // ---------- entrada ----------
  function home() {
    clear(); fill(top); dress('home');
    var c = h('input.code', { value: code, maxLength: 4, autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, placeholder: 'ABCD', id: 'c' }), n = h('input', { value: me.name, maxLength: 12, autocomplete: 'off', placeholder: 'Tu nombre', id: 'n' }), f = h('div.shapes');
    function shapes() { var l = []; for (var i = 0; i < ART.SHAPES; i++) (function (i) { var on = i === me.avatar; l.push(h('button' + (on ? '.on' : ''), { type: 'button', 'aria-label': 'Personaje ' + (i + 1), 'aria-pressed': on, onclick: function () { me.avatar = i; shapes(); buzz(8); } }, ART.who({ avatar: i, color: on ? TRY[i] : '#C9CDD8' }, on ? 'happy' : 'idle', 'still'))); })(i); fill(f, l); }
    shapes();
    fill(pad, h('form.form.enter', { onsubmit: function (e) {
      e.preventDefault(); me.name = n.value.trim(); code = c.value.trim().toUpperCase(); TP.store.set('me', me);
      if (code.length !== 4) return TP.toast('El código tiene 4 letras y sale en la tele'); if (!me.name) { n.focus(); return TP.toast('Escribe tu nombre'); }
      if (!link.send({ t: 'join', code: code, name: me.name, avatar: me.avatar })) TP.toast('Sin conexión. Prueba otra vez');
    } }, h('h1', null, 'TV Party'), getApp(), h('label', { htmlFor: 'c' }, 'Código de la tele'), c, h('label', { htmlFor: 'n' }, 'Nombre'), n, h('p.lab', null, 'Tu personaje'), f, h('button.main', { type: 'submit' }, 'Entrar'), extras()));
  }

  /** En un Android sin la app: la descarga, a la vista y de un toque. */
  function getApp() {
    if (window.TVApp || !/Android/.test(navigator.userAgent)) return null;
    return h('div.getapp', null, h('img', { src: '/icon.svg', alt: '' }), h('p', null, h('b', null, 'App Android'), h('a', { href: '/descargar#apps' }, 'Cómo instalar')), h('a.dl', { href: '/app/mando', download: 'tvparty-mando.apk' }, 'Descargar'));
  }
  /** En la app, el lector de QR; en un iPhone, cómo ponerlo en la pantalla de inicio. */
  function extras() {
    if (window.TVApp) return h('div.extras', null, h('button.alt', { type: 'button', onclick: function () { TVApp.scan(); } }, 'Escanear el QR de la tele'), h('button.alt', { type: 'button', onclick: function () { TVApp.setup(); } }, 'Cambiar de servidor'));
    var ios = /iPhone|iPod/.test(navigator.userAgent); if (!ios || navigator.standalone) return null;
    return h('p.tip', null, h('b', null, 'Tenlo como una app: '), 'pulsa Compartir y luego «Añadir a pantalla de inicio».');
  }

  // ---------- cabecera ----------
  function drawTop() {
    var p = mine(); if (!p) return;
    bar = h('i'); if (view && view.timer && current) bar.style.transform = 'scaleX(0)';
    fill(top, h('div.time', null, bar), ART.who(p, 'smile'), h('b', null, p.name), h('span.pts', null, room.phase === 'game' ? p.score : p.stars + (p.stars === 1 ? ' estrella' : ' estrellas')),
      h('button.menu' + (menu ? '.open' : ''), { 'aria-label': 'Menú', 'aria-expanded': menu, onclick: function () { menu = !menu; sure = false; drawTop(); } }, h('i'), h('i')),
      menu ? h('div.sheet', null, boss() && room.phase === 'game' ? [item(room.opts.sound === 2 ? 'Quitar la música' : 'Poner la música', function () { cmd('opts', { sound: room.opts.sound === 2 ? 1 : 2 }); }), item('Saltar esta fase', function () { cmd('skip'); }), sure ? item('Sí, terminar para todos', function () { cmd('lobby'); }) : h('button', { onclick: function () { sure = true; drawTop(); } }, 'Terminar el juego')] : null, h('button', { onclick: function () { location.href = '/ajustes'; } }, 'Ajustes'), item('Salir de la sala', function () { link.send({ t: 'leave' }); })) : null);
  }
  function item(t, fn) { return h('button', { onclick: function () { menu = false; sure = false; fn(); if (room) drawTop(); } }, t); }

  function onRoom() {
    if (!joined) return;
    drawTop();
    if (room.phase === 'lobby') { view = null; lobby(); } else if (view && view.type === 'final') showPad();
    else opened = '';
  }

  // ---------- lanzar cosas ----------
  var ITEMS = [['tomato', 'Tomate'], ['pie', 'Tarta'], ['slipper', 'Zapatilla'], ['hen', 'Gallina'], ['kiss', 'Beso']], tray = null, thrown = 0;
  var SAY = { tomato: 'Tomatazo de ', pie: 'Tartazo de ', slipper: 'Zapatillazo de ', hen: 'Gallinazo de ', kiss: 'Un beso de ' };
  /** Solo se puede enredar cuando no toca jugar. */
  function idle() { return joined && (!view || view.type === 'wait' || view.type === 'final'); }
  function strip() { if (!room || room.players.filter(function (p) { return !p.gone; }).length < 2) return null; return h('div.strip', null, h('p', null, '¿Quién se lo merece?'), h('div', null, ITEMS.map(function (x) { return h('button', { 'aria-label': 'Lanzar ' + x[1].toLowerCase(), onclick: function () { openTray(x[0]); } }, ART.icon(x[0])); }))); }
  function closeTray() { if (tray) { document.body.removeChild(tray); tray = null; } }
  function openTray(k) {
    closeTray(); if (!idle()) return;
    tray = h('div.tray', { onclick: function (e) { if (e.target === tray) closeTray(); } }, h('div.box', null, h('div.pick', null, ITEMS.map(function (x) { return h('button' + (x[0] === k ? '.on' : ''), { 'aria-label': x[1], 'aria-pressed': x[0] === k, onclick: function () { openTray(x[0]); } }, ART.icon(x[0])); })),
      h('div.aim', null, room.players.filter(function (p) { return !p.gone && p.id !== session.id; }).map(function (p) { var face = ART.who(p, 'wow', 'still'); return h('button', { onclick: function () { var t = Date.now(); if (t - thrown < 480) return; thrown = t; link.send({ t: 'throw', to: p.id, k: k }); buzz(25); face.classList.remove('shake'); void face.offsetWidth; face.classList.add('shake'); } }, face, h('b', null, p.name)); })), h('button.main', { onclick: closeTray }, 'Ya está bien')));
    document.body.appendChild(tray);
  }
  // ---------- YouTube y SoundCloud ----------
  var clipBox = null;
  function openClips() {
    closeTray(); clipBox = h('ul.vids'); var err = h('p.near'), url = h('input', { type: 'url', placeholder: 'Pega el enlace', 'aria-label': 'Enlace de YouTube o SoundCloud', autocomplete: 'off' }), title = h('input', { placeholder: 'Título (si no, el original)', 'aria-label': 'Título', maxLength: 80, autocomplete: 'off' }), year = h('input', { placeholder: 'Año', 'aria-label': 'Año', inputMode: 'numeric', maxLength: 4, autocomplete: 'off' }), b = h('button.main', null, 'Añadir');
    var form = h('form.vform', { onsubmit: function (e) { e.preventDefault(); if (!url.value.trim()) return url.focus(); b.disabled = true; err.textContent = 'Buscando…'; link.send({ t: 'clips', op: 'add', url: url.value, title: title.value, year: year.value }); } }, url, title, year, err, b);
    clipBox.done = function (m) { var asked = b.disabled; b.disabled = false; err.textContent = m.error || (asked ? 'Añadido' : ''); if (asked && !m.error) { url.value = title.value = year.value = ''; } };
    tray = h('div.tray', { onclick: function (e) { if (e.target === tray) closeTray(); } }, h('div.box.tall', null, h('h2', null, 'YouTube y SoundCloud'), form, clipBox)); document.body.appendChild(tray); link.send({ t: 'clips' });
  }
  function drawClips(m) {
    if (!tray || !clipBox || !tray.contains(clipBox)) return; clipBox.done(m);
    fill(clipBox, m.list.length ? m.list.map(function (c) { return h('li', null, h('span', null, c.title, c.year ? h('small', null, c.year) : null), h('button', { 'aria-label': 'Quitar ' + c.title, onclick: function () { link.send({ t: 'clips', op: 'del', id: c.id }); } }, 'Quitar')); }) : h('li', null, h('span', null, 'Aún no hay ninguno')));
  }
  function splat(m) {
    if (!idle()) return; // a media jugada no se tapa la pantalla: la mancha se ve solo en la tele
    var e = ART.icon('mess_' + m.k, 'splat'); e.style.left = 8 + Math.random() * 44 + '%'; e.style.top = 16 + Math.random() * 42 + '%'; document.body.appendChild(e); setTimeout(function () { document.body.removeChild(e); }, 2000); buzz([60, 30, 90]); TP.toast(SAY[m.k] + m.from);
  }

  // ---------- mando de cada juego ----------
  function showPad() {
    if (!room) return;
    clear(); menu = false; drawTop(); dress('play p-' + view.type); pad.scrollTop = 0;
    if (!idle()) { closeTray(); Array.prototype.forEach.call(document.querySelectorAll('.splat'), function (e) { e.style.display = 'none'; }); }
    if (view.type === 'final') return final();
    var ask = view.ask, send = function (v) { return link.send({ t: 'in', v: v, a: ask }); };
    current = (PADS[view.type] || PADS.wait)(view, pad, send) || {};
    if (view.type === 'wait') TP.add(pad, [strip()]);
    if (view.timer) stopTimer = TP.countdown(view.timer, function (f) { if (bar) { bar.style.transform = 'scaleX(' + f + ')'; } });
  }
  function final() {
    var v = view, next = v.next && room.marathon;
    fill(pad, h('div.wait', null, ART.who(window.ME(), v.place === 1 ? 'happy' : 'smile'), h('h1', null, v.place ? (v.place === 1 ? (v.score ? 'Has ganado' : 'Empate a cero') : v.place + '.º puesto') : 'Partida terminada'), v.place ? h('p', null, v.score + ' puntos, +' + v.stars + (v.stars === 1 ? ' estrella' : ' estrellas')) : null,
      boss() ? h('div.after', null, h('button.main', { onclick: function () { cmd(next ? 'skip' : 'again'); } }, next ? 'Siguiente juego' : 'Jugar otra vez'), h('button.alt', { onclick: function () { cmd('lobby'); } }, next ? 'Dejar el maratón' : 'Elegir otro juego')) : h('p', null, next ? 'El siguiente juego empieza enseguida.' : 'Esperando el siguiente juego')), strip());
  }

  // ---------- vestíbulo ----------
  function lobby() {
    clear(); dress('lobby');
    var n = room.players.filter(function (p) { return p.on; }).length, v = find(room.vip);
    if (!boss()) { opened = ''; return fill(pad, h('div.wait', null, ART.who(window.ME(), 'happy'), h('h1', null, 'Estás dentro'), h('p', null, (v ? v.name : 'Alguien') + ' elige el juego. Este móvil será tu mando.')), strip()); }
    var keep = opened === 'boss' ? pad.scrollTop : 0; opened = 'boss';
    var sel = games.filter(function (g) { return g.id === room.selected; })[0], tags = [];
    games.forEach(function (g) { if (tags.indexOf(g.tag) < 0) tags.push(g.tag); });
    var others = room.players.filter(function (p) { return p.id !== session.id; }), toggle = room.opts.kids;
    fill(pad, h('div.boss', null, h('h1', null, 'Elige juego'),
      h('div.seg', { role: 'group', 'aria-label': 'Duración' }, ['Corta', 'Normal', 'Larga'].map(function (t, i) { return h('button' + (room.opts.len === i ? '.on' : ''), { 'aria-pressed': room.opts.len === i, onclick: function () { cmd('opts', { len: i }); } }, t); })),
      h('button.opt' + (toggle ? '.on' : ''), { role: 'switch', 'aria-checked': toggle, onclick: function () { cmd('opts', { kids: !toggle }); } }, h('span', null, h('b', null, 'Modo peques'), 'Más fácil y más tranquilo'), h('i.sw')),
      h('div.seg', { role: 'group', 'aria-label': 'Sonido de la tele' }, ['Sin sonido', 'Sin música', 'Con música'].map(function (t, i) { return h('button' + (room.opts.sound === i ? '.on' : ''), { 'aria-pressed': room.opts.sound === i, onclick: function () { cmd('opts', { sound: i }); } }, t); })),
      h('button.opt' + (room.opts.host ? '.on' : ''), { role: 'switch', 'aria-checked': room.opts.host, onclick: function () { cmd('opts', { host: !room.opts.host }); } }, h('span', null, h('b', null, 'Presentador'), 'Comenta la partida y os pica por vuestro nombre'), h('i.sw')),
      h('button.opt', { onclick: function () { cmd('marathon'); } }, h('span', null, h('b', null, 'Maratón'), 'Cinco juegos al azar y un campeón'), h('i.go')),
      h('button.opt', { onclick: openClips }, h('span', null, h('b', null, 'YouTube y SoundCloud'), 'Opcional: suma canciones a las del juego'), h('i.go')),
      tags.map(function (t) { return h('section', null, h('h2', null, t), h('div.games', null, games.filter(function (g) { return g.tag === t; }).map(function (g) { var on = g.id === sel.id; return h('button' + (on ? '.sel' : '') + (n < g.min ? '.few' : ''), { 'aria-pressed': on, style: { '--a': g.color }, onclick: function () { cmd('select', { game: g.id }); } }, ART.icon(g.id), h('b', null, g.name), n < g.min ? h('small', null, 'Desde ' + g.min) : null); }))); }),
      others.length ? h('section', null, h('h2', null, 'Jugadores'), others.map(function (p) { return h('div.kick', null, ART.who(p, p.on ? 'idle' : 'sleep'), h('span', null, p.name + (p.on ? '' : ', sin conexión')), h('button', { 'aria-label': 'Quitar a ' + p.name, onclick: function () { cmd('kick', { id: p.id }); } }, 'Quitar')); }), h('button.alt', { onclick: function () { cmd('reset'); } }, 'Poner las estrellas a cero'), strip()) : null,
      h('div.start', null, h('p', null, sel.pitch), h('button.main', { onclick: function () { cmd('start'); } }, 'Jugar a ' + sel.name))));
    pad.scrollTop = keep;
  }
  if (!session) home(); // la entrada se ve aunque aún no haya conexión
})();
