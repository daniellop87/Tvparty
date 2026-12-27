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
      else if (m.t === 'bag') onBag(m);
      else if (m.t === 'hit') struck(m);
      else if (m.t === 'hex') hexed(m);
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
  function clear() { if (!view) thaw(); if (current && current.stop) current.stop(); current = null; if (stopTimer) stopTimer(); stopTimer = null; }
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
  var ITEMS = [['tomato', 'Tomate'], ['pie', 'Tarta'], ['slipper', 'Zapatilla'], ['hen', 'Gallina'], ['sardine', 'Sardina'], ['bucket', 'Cubo de agua'], ['kiss', 'Beso'], ['rose', 'Rosa']], tray = null, thrown = 0;
  var SAY = { tomato: 'Tomatazo de ', pie: 'Tartazo de ', slipper: 'Zapatillazo de ', hen: 'Gallinazo de ', sardine: 'Sardinazo de ', bucket: 'Cubazo de agua de ', rose: 'Una rosa de ', kiss: 'Un beso de ' };
  /** Solo se puede enredar cuando no toca jugar. */
  function idle() { return joined && (!view || view.type === 'wait' || view.type === 'final'); }
  function strip() { if (!room || room.players.filter(function (p) { return !p.gone; }).length < 2) return null; return h('div.strip', null, loot(), h('p', null, '¿Quién se lo merece?'), h('div', null, ITEMS.map(function (x) { return h('button', { 'aria-label': 'Lanzar ' + x[1].toLowerCase(), onclick: function () { openTray(x[0]); } }, ART.icon(x[0])); }))); }
  // ---------- botín ----------
  var bag = [];
  var WHY = { last: 'Un empujón para remontar', behind: 'Un empujón para remontar', star: '¡Menuda ronda!', champ: 'Para defender el trono', next: 'Para la revancha' };
  function onBag(m) {
    bag = m.list; if (m.got) { buzz([40, 40, 40, 40, 120]); prize(m.got); }
    if (view && idle()) { var old = pad.querySelector('.strip'), now = old && strip(); if (now) old.parentNode.replaceChild(now, old); }
  }
  function prize(g) {
    var e = h('div.prize', { onclick: function () { off(); } }, h('small', null, WHY[g.why]), h('div', null, bag.slice(-g.names.length).map(function (x) { return h('span', null, ART.icon(x.k), h('b', null, x.name)); }))), off = function () { if (e.parentNode) document.body.removeChild(e); };
    document.body.appendChild(e); setTimeout(off, 3200);
  }
  function loot() {
    if (!room.opts.items) return null;
    if (room.phase !== 'game') return bag.length ? h('div.loot.kept', null, h('p', null, 'Tu botín para el próximo juego'), h('div', null, bag.map(function (x) { return h('span', null, ART.icon(x.k), h('b', null, x.name)); }))) : null;
    if (room.playing && room.playing.indexOf(session.id) < 0) return null;
    return h('div.loot', null, h('p', null, bag.length ? 'Tu botín: gástalo cuando quieras' : 'Sin jugarretas. Puntúa mucho, o ve en último lugar, y te caerá alguna'), bag.length ? h('div', null, bag.map(function (x) { return h('button', { onclick: function () { aim(x); } }, ART.icon(x.k), h('b', null, x.name)); })) : null);
  }
  function aim(x) {
    closeTray(); if (!idle()) return; var go = function (to) { link.send({ t: 'use', k: x.k, to: to }); buzz(40); closeTray(); };
    tray = h('div.tray', { onclick: function (e) { if (e.target === tray) closeTray(); } }, h('div.box', null, h('div.power', null, ART.icon(x.k), h('div', null, h('h2', null, x.name), h('p', null, x.what))),
      x.to ? h('div.aim', null, room.players.filter(function (p) { return !p.gone && p.id !== session.id && room.playing.indexOf(p.id) >= 0; }).sort(function (a, b) { return b.score - a.score; }).map(function (p) { return h('button', { onclick: function () { go(p.id); } }, ART.who(p, 'wow', 'still'), h('b', null, p.name), h('small', null, p.score)); })) : h('button.main', { onclick: function () { go(); } }, 'Usar ahora'), h('button.alt', { onclick: closeTray }, 'Mejor luego')));
    document.body.appendChild(tray);
  }
  /** Te han echado hielo o tinta: el hielo se rompe a golpes; la tinta se frota o se espera. */
  function hexed(m) {
    thaw(); var hits = 0, need = 9, e = h('div.hex.' + m.k, null), off = function () { if (e.parentNode) document.body.removeChild(e); }; buzz([250, 80, 250, 80, 400]); ART.feel(session.id, m.k === 'ice' ? 'cold' : 'yuck', 5000); TP.toast((m.k === 'ice' ? 'Te ha congelado ' : 'Calamar de ') + m.from);
    if (m.k === 'ice') {
      var cracks = TP.svg('svg', { viewBox: '0 0 100 100', preserveAspectRatio: 'none' }), say = h('b', null, '¡Rómpelo a golpes!'); e.appendChild(cracks); e.appendChild(ART.icon('ice')); e.appendChild(say);
      e.addEventListener('pointerdown', function (ev) {
        ev.preventDefault(); hits++; buzz(30); var x = ev.clientX / innerWidth * 100, y = ev.clientY / innerHeight * 100, d = '';
        for (var i = 0; i < 6; i++) { var t = i / 6 * 6.28 + Math.random(), r = 12 + Math.random() * 22; d += 'M' + x + ' ' + y + 'l' + Math.cos(t) * r * 0.5 + ' ' + Math.sin(t) * r * 0.4 + 'l' + Math.cos(t + 0.4) * r * 0.5 + ' ' + Math.sin(t + 0.4) * r * 0.5; }
        cracks.appendChild(TP.svg('path', { d: d })); e.classList.remove('shake'); void e.offsetWidth; e.classList.add('shake'); if (hits >= need) { e.classList.add('gone'); setTimeout(off, 260); }
      });
    } else {
      for (var i = 0; i < 9; i++) (function (i) { var b = ART.blot('ink', 'blob'); b.style.left = (i % 3) * 32 - 8 + Math.random() * 8 + '%'; b.style.top = 12 + Math.floor(i / 3) * 27 + Math.random() * 8 + '%'; b.style.animationDelay = i * 0.06 + 's'; e.appendChild(b); })(i);
      e.addEventListener('pointermove', function (ev) { var b = document.elementFromPoint(ev.clientX, ev.clientY); b = b && b.closest && b.closest('.blob'); if (b) { b.n = (b.n || 0) + 1; b.style.opacity = Math.max(0, 1 - b.n / 14); if (b.n > 14) { e.removeChild(b); if (!e.querySelector('.blob')) off(); } } });
    }
    document.body.appendChild(e); setTimeout(off, m.ms);
  }
  function thaw() { Array.prototype.forEach.call(document.querySelectorAll('.hex'), function (e) { e.parentNode.removeChild(e); }); }
  function closeTray() { if (tray) { document.body.removeChild(tray); tray = null; } }
  function openTray(k) {
    closeTray(); if (!idle()) return;
    tray = h('div.tray', { onclick: function (e) { if (e.target === tray) closeTray(); } }, h('div.box', null, h('div.pick', null, ITEMS.map(function (x) { return h('button' + (x[0] === k ? '.on' : ''), { 'aria-label': x[1], 'aria-pressed': x[0] === k, onclick: function () { openTray(x[0]); } }, ART.icon(x[0])); })),
      h('div.aim', null, room.players.filter(function (p) { return !p.gone && p.id !== session.id; }).map(function (p) { var face = ART.who(p, 'wow'); return h('button', { onclick: function () { var t = Date.now(); if (t - thrown < 480) return; thrown = t; link.send({ t: 'throw', to: p.id, k: k }); buzz(25); var b = face.getBoundingClientRect(), up = ART.icon(k, 'launch'); up.style.left = b.left + b.width / 2 - 38 + 'px'; up.style.top = b.top - 20 + 'px'; show(up, 620); ART.react(p.id, k);  face.classList.remove('shake'); void face.offsetWidth; face.classList.add('shake'); } }, face, h('b', null, p.name)); })), h('button.main', { onclick: closeTray }, 'Ya está bien')));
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
  function shake2() { pad.classList.remove('jolted'); void pad.offsetWidth; pad.classList.add('jolted'); }
  function show(e, ms) { document.body.appendChild(e); setTimeout(function () { if (e.parentNode) e.parentNode.removeChild(e); }, ms); return e; }
  var THUD = { tomato: [70, 30, 110], pie: [160], slipper: [40, 30, 40, 30, 180], hen: [30, 40, 30, 40, 30, 40, 90], sardine: [40, 20, 120], bucket: [260], kiss: [25, 60, 25], rose: [20, 50, 20, 50, 40] }, NICE = { kiss: 1, rose: 1 }, hurts = 0, hurtAt = 0;
  /** Te han dado: llega volando hacia la pantalla, revienta y mancha. Jugando se ve más pequeño y a un lado, sin tapar ni robar toques. */
  function splat(m) {
    var busy = !idle(), z = busy ? 120 : 210 + Math.random() * 110, x = busy ? (Math.random() < 0.5 ? -34 : innerWidth - 86) : innerWidth * (0.08 + Math.random() * 0.44), y = innerHeight * (0.16 + Math.random() * 0.42), now = Date.now(), fly = ART.icon(m.k, 'incoming');
    hurts = now - hurtAt < 5000 ? hurts + 1 : 1; hurtAt = now; fly.style.width = fly.style.height = z * 0.7 + 'px'; fly.style.left = x + z * 0.15 + 'px'; fly.style.top = y + z * 0.15 + 'px'; show(fly, 330);
    setTimeout(function () {
      var e = ART.blot(m.k, 'splat' + (busy ? ' side' : '')); e.style.width = e.style.height = z + 'px'; e.style.left = x + 'px'; e.style.top = y + 'px'; show(e, busy ? 1700 : 2600);
      buzz(THUD[m.k] || [80]); if (!NICE[m.k] && !busy) shake2(); if (NICE[m.k]) rain(m.k === 'kiss' ? 'heart' : 'petal', busy ? 5 : 12); ART.react(session.id, m.k, hurts > 3); TP.toast(SAY[m.k] + m.from);
    }, 300);
  }
  /** Lluvia de cosas por la pantalla del móvil: monedas, copos, tomates, corazones… */
  function rain(k, n) {
    var MAKE = { heart: ['#FF3D7F', '#FF9BC0'], petal: ['#FF3D6E', '#FF9BB4'], coin: ['#FFC91F', '#FFB000'], loss: ['#FFC91F', '#FFB000'], snow: ['#fff', '#BFE6FF'], ink: ['#1B1B2B', '#34344A'], tomato: ['#F0483E', '#FF6A5E'], spark: ['#fff', '#9CCBFF'] }[k];
    for (var i = 0; i < n; i++) { var s = 10 + Math.random() * 16; show(h('i.drop.d-' + k, { style: { left: Math.random() * 96 + '%', width: s + 'px', height: s + 'px', backgroundColor: MAKE[i % 2], animationDelay: Math.random() * 0.6 + 's' } }), 2300); }
  }
  var FX2 = { steal: { won: 'coin', lost: 'loss' }, robin: { won: 'coin', lost: 'loss' }, storm: { lost: 'tomato' }, ice: { lost: 'snow' }, ink: { lost: 'ink' }, double: { won: 'coin', mine: 'coin' }, shield: { mine: 'spark', won: 'spark' } };
  var BEAT = { won: [40, 50, 40, 50, 200], lost: [200, 80, 200, 80, 300], mine: [60, 40, 60], saved: [30, 30, 30, 30, 160] };
  /** Una jugarreta te toca, para bien o para mal: tarjeta grande si esperas y aviso arriba si estás jugando. */
  function struck(m) {
    var busy = !idle(), role = m.role, k = m.k, mood = role === 'lost' ? { ice: 'cold', ink: 'yuck', storm: 'angry' }[k] || 'cry' : role === 'won' ? 'laugh' : role === 'saved' ? 'smug' : 'evil', old = document.querySelector('.hit'); if (old) old.parentNode.removeChild(old);
    closeTray(); document.getElementById('toast').className = ''; buzz(BEAT[role]); ART.feel(session.id, mood, 4500); if (role === 'lost') shake2(); var r = FX2[k] && FX2[k][role]; if (r) rain(r, busy ? 8 : 26);
    show(h('div.hit.' + role + (busy ? '.small' : ''), null, busy ? null : ART.who(window.ME(), mood), ART.icon(role === 'saved' || m.blocked ? 'shield' : k), h('div', null, m.n ? h('strong', null, (m.n > 0 ? '+' : '−') + Math.abs(m.n)) : null, h('b', null, m.text))), busy ? 2300 : 3200);
  }

  // ---------- mando de cada juego ----------
  // Quien machaca el móvil no debe votar ni lanzar nada sin querer cuando cambia la pantalla bajo su dedo.
  var touched = 0, cold = 0, muted = false, shown = null, MASH = /^(tap|run|stick|dpad|hold|beat|duo|react)$/;
  document.addEventListener('pointerdown', function (e) { var now = Date.now(); touched = now; muted = now < cold && !top.contains(e.target); if (muted) { e.stopPropagation(); e.preventDefault(); } }, true);
  document.addEventListener('click', function (e) { if ((muted || Date.now() < cold) && e.detail && !top.contains(e.target)) { e.stopPropagation(); e.preventDefault(); } muted = false; }, true);
  function clock() { if (stopTimer) stopTimer(); stopTimer = view.timer ? TP.countdown(view.timer, function (f) { if (bar) bar.style.transform = 'scaleX(' + f + ')'; }) : null; }
  function showPad() {
    if (!room) return;
    var was = shown; shown = view;
    if (was && was.type !== view.type && !MASH.test(view.type) && Date.now() - touched < 450) cold = Date.now() + 500;
    // El mismo mando que ya está en la mano (tras el 3, 2, 1) no se rehace: el dedo sigue apoyado.
    if (was && current && current.again && was.type === view.type && was.team === view.team && was.art === view.art && was.flat === view.flat) { menu = false; drawTop(); current.again(view); return clock(); }
    if (idle() || /^(react|ready|secret|card|judge)$/.test(view.type)) thaw(); // el hielo no sobrevive a la jugada
    clear(); menu = false; drawTop(); dress('play p-' + view.type); pad.scrollTop = 0;
    if (!idle()) { closeTray(); document.getElementById('toast').className = ''; Array.prototype.forEach.call(document.querySelectorAll('.splat'), function (e) { e.style.display = 'none'; }); }
    if (view.type === 'final') return final();
    var ask = view.ask, send = function (v) { return link.send({ t: 'in', v: v, a: ask }); };
    current = (PADS[view.type] || PADS.wait)(view, pad, send) || {};
    if (view.type === 'wait') TP.add(pad, [strip()]);
    clock();
  }
  function final() {
    var v = view, next = v.next && room.marathon;
    fill(pad, h('div.wait', null, ART.who(window.ME(), v.place === 1 ? 'happy' : 'smile'), h('h1', null, v.place ? (v.place === 1 ? (v.score ? 'Has ganado' : 'Empate a cero') : v.place + '.º puesto') : 'Partida terminada'), v.place ? h('p', null, v.score + ' puntos, +' + v.stars + (v.stars === 1 ? ' estrella' : ' estrellas')) : null, v.night ? h('p.night', null, 'En la noche vas ' + v.night.place + '.º con ' + v.night.stars + (v.night.stars === 1 ? ' estrella' : ' estrellas')) : null,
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
      h('button.opt' + (room.opts.items ? '.on' : ''), { role: 'switch', 'aria-checked': room.opts.items, onclick: function () { cmd('opts', { items: !room.opts.items }); } }, h('span', null, h('b', null, 'Jugarretas'), 'Robos, hielo y tinta para quien puntúa mucho o va por detrás'), h('i.sw')),
      h('button.opt' + (room.opts.extra ? '.on' : ''), { role: 'switch', 'aria-checked': room.opts.extra, onclick: function () { cmd('opts', { extra: !room.opts.extra }); } }, h('span', null, h('b', null, 'Rondas sorpresa'), 'Entre juegos: regalar, robar o jugarse las estrellas de la noche'), h('i.sw')),
      h('button.opt', { onclick: function () { cmd('marathon'); } }, h('span', null, h('b', null, 'Maratón'), 'Cinco juegos al azar y un campeón'), h('i.go')),
      h('button.opt', { onclick: openClips }, h('span', null, h('b', null, 'YouTube y SoundCloud'), 'Añade canciones pegando su enlace'), h('i.go')),
      tags.map(function (t) { return h('section', null, h('h2', null, t), h('div.games', null, games.filter(function (g) { return g.tag === t; }).map(function (g) { var on = g.id === sel.id; return h('button' + (on ? '.sel' : '') + (n < g.min ? '.few' : ''), { 'aria-pressed': on, style: { '--a': g.color }, onclick: function () { cmd('select', { game: g.id }); } }, ART.icon(g.id), h('b', null, g.name), n < g.min ? h('small', null, 'Desde ' + g.min) : null); }))); }),
      others.length ? h('section', null, h('h2', null, 'Jugadores'), others.map(function (p) { return h('div.kick', null, ART.who(p, p.on ? 'idle' : 'sleep'), h('span', null, p.name + (p.on ? '' : ', sin conexión')), h('button', { 'aria-label': 'Quitar a ' + p.name, onclick: function () { cmd('kick', { id: p.id }); } }, 'Quitar')); }), h('button.alt', { onclick: function () { cmd('reset'); } }, 'Poner las estrellas a cero'), strip()) : null,
      h('div.start', null, h('p', null, sel.pitch), h('button.main', { onclick: function () { cmd('start'); } }, 'Jugar a ' + sel.name))));
    pad.scrollTop = keep;
  }
  if (!session) home(); // la entrada se ve aunque aún no haya conexión
})();
