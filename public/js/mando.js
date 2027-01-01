(function () {
  'use strict';
  var h = TP.h, fill = TP.fill, top = document.getElementById('top'), pad = document.getElementById('pad'), net = document.getElementById('net'), body = document.body, tint = document.querySelector('meta[name=theme-color]');
  var url = location.pathname.match(/^\/j\/([A-Za-z]{4})$/), code = url ? url[1].toUpperCase() : '', TRY = ['#FF5D5D', '#4C9BFF', '#FFC91F', '#2FBF71', '#FF83C0', '#A583FF', '#FF9330', '#22C3C3', '#A5D328', '#C9A27A', '#FF5D5D', '#4C9BFF'];
  var card = function () { var a = /^#cuenta=(PASE(?:-[A-Z0-9]{4}){3})$/i.exec(location.hash); if (!a) return false; TP.store.set('pass', a[1].toUpperCase()); history.replaceState(null, '', location.pathname); return true; }, withAcc = card(); // enlace de una cuenta: se queda en este móvil
  addEventListener('hashchange', function () { if (card() || /^#perfil=/.test(location.hash)) location.reload(); });
  var session = TP.store.get('session'), me = TP.store.get('me') || { name: '' };
  if (!(me.avatar >= 0 && me.avatar < ART.SHAPES)) me.avatar = Math.floor(Math.random() * ART.SHAPES);
  // La clave de cada móvil: con ella el servidor sabe qué ha ganado cada cual. No la ve nadie más.
  if (!/^[a-f0-9]{32}$/.test(me.key || '') && window.crypto && crypto.getRandomValues) { me.key = Array.prototype.map.call(crypto.getRandomValues(new Uint8Array(16)), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); TP.store.set('me', me); }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {}); // que el navegador no la borre para hacer sitio
  var gift = /^#perfil=([\w-]{4,30})$/.exec(location.hash); gift = gift && gift[1]; if (gift) history.replaceState(null, '', location.pathname); // viene del QR de otro móvil
  var closet = TP.store.get('closet'), catalog = TP.store.get('catalog'), FREE = 18; // lo último que se supo, para poder elegir antes de entrar
  if (session && code && session.code !== code) session = null; // QR de otra sala
  var room = null, games = null, view = null, current = null, stopTimer = null, bar = null, joined = false, menu = false, sure = false, lag = null, opened = '';

  var link = TP.Link({
    up: function (l) { net.className = ''; if (session) l.send({ t: 'join', code: session.code, token: session.token, resume: true, next: me.next, pass: TP.store.get('pass') }); else if (!pad.querySelector('.enter')) home(); if (gift) { claim(gift); gift = null; } },
    down: function () { net.className = session ? 'on' : 'on bar'; net.textContent = session ? 'Reconectando…' : 'Sin conexión con el juego. Reintentando…'; },
    message: function (m) {
      if (m.t === 'joined') { MOTION.when(function () { link.send({ t: 'sense', v: 1 }); }); joined = true; games = m.games; if (me.next) { if (m.next) me.key = me.next; delete me.next; TP.store.set('me', me); } if (m.closet) { catalog = m.closet; TP.store.set('catalog', catalog); } session = { code: m.code, token: m.token, id: m.id }; TP.store.set('session', session); view = null; keepAwake(); }
      else if (m.t === 'room') { room = m; TP.TEAMS = m.names || ['Sol', 'Luna']; onRoom(); }
      else if (m.t === 'lag') lag = m.ms;
      else if (m.t === 'view') { view = m.v; showPad(); }
      else if (m.t === 'rt') { if (current && current.rt) current.rt(m); }
      else if (m.t === 'splat') splat(m);
      else if (m.t === 'bag') onBag(m);
      else if (m.t === 'closet') onCloset(m);
      else if (m.t === 'claim') claimed(m);
      else if (m.t === 'pass') passed(m);
      else if (m.t === 'ticket') { ticket = m.id; var wb = tray && tray.querySelector('.topay'); if (wb) wb.href = '/planes#t=' + ticket + (wb.getAttribute('data-up') ? '&m=' + wb.getAttribute('data-up') : ''); }
      else if (m.t === 'games') games = m.games;
      else if (m.t === 'lock') { var lg = games.filter(function (g) { return g.id === m.game; })[0]; if (lg) offer(lg); }
      else if (m.t === 'me') identity(m);
      else if (m.t === 'hit') struck(m);
      else if (m.t === 'hex') hexed(m);
      else if (m.t === 'toast') { TP.toast(m.m, m.ms); }
      else if (m.t === 'clips') drawClips(m);
      else if (m.t === 'songs') drawSongs(m);
      else if (m.t === 'err') { if (m.code === 'room' || m.code === 'token') { session = null; TP.store.set('session', null); } joined = false; home(); TP.toast(m.m); if (m.big) bigger(m.big); }
      else if (m.t === 'left') { leave(); if (m.m) TP.toast(m.m, 6000); }
      else if (m.t === 'replaced') { link.stop(); clear(); fill(top); fill(pad, h('div.wait', null, h('h1', null, 'Has entrado desde otro sitio'), h('p', null, 'Tu partida sigue en el otro móvil o en otra pestaña. Recarga para volver aquí.'))); }
    },
  });
  var cmd = function (c, x) { link.send(Object.assign({ t: 'cmd', c: c }, x)); };
  var find = function (id) { return room && room.players.filter(function (p) { return p.id === id; })[0]; };
  var mine = function () { return session && find(session.id); };
  window.ME = function () { return mine() || { avatar: me.avatar, wear: me.wear, skin: me.skin, color: '#FFC91F' }; };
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
  /** No caben: quien se queda fuera sabe que hay otra cosa pensada para grupos grandes. */
  function bigger(url) { var f = pad.querySelector('.form'); if (f) f.insertBefore(h('a.bigger', { href: url, target: '_blank', rel: 'noopener' }, h('b', null, 'Aquí caben diez. ¿Sois más?'), h('span', null, 'Con Haz Piña juega toda la fiesta a la vez: tú escribes las preguntas y cada cual contesta con su móvil.'), h('u', null, 'Ver Haz Piña')), f.children[1]); }
  function home() {
    clear(); fill(top); dress('home');
    var c = h('input.code', { value: code, maxLength: 4, autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, placeholder: 'ABCD', id: 'c' }), n = h('input', { value: me.name, maxLength: 12, autocomplete: 'off', placeholder: 'Tu nombre', id: 'n' }), f = h('div.shapes');
    function shapes() {
      var l = [], can = function (i) { return i < FREE || closet && closet.open.indexOf('a' + i) >= 0; }, n = 0; if (!can(me.avatar)) me.avatar = 0;
      for (var i = 0; i < ART.SHAPES; i++) if (can(i)) (function (i) { var on = i === me.avatar, c = TRY[n++ % TRY.length]; l.push(h('button' + (on ? '.on' : ''), { type: 'button', 'aria-label': catalog ? catalog.who[i].name : 'Personaje ' + (i + 1), 'aria-pressed': on, onclick: function () { me.avatar = i; shapes(); buzz(8); } }, ART.who({ avatar: i, color: c, wear: on ? me.wear : 0, skin: on ? me.skin : 0 }, on ? 'happy' : 'idle', on ? '' : 'still'))); })(i);
      fill(f, l);
    }
    shapes();
    fill(pad, h('form.form.enter', { onsubmit: function (e) {
      e.preventDefault(); me.name = n.value.trim(); code = c.value.trim().toUpperCase(); TP.store.set('me', me);
      if (code.length !== 4) return TP.toast('El código tiene 4 letras y sale en la tele'); if (!me.name) { n.focus(); return TP.toast('Escribe tu nombre'); }
      if (!link.send({ t: 'join', code: code, name: me.name, avatar: me.avatar, wear: me.wear, skin: me.skin, cheer: me.cheer, key: me.key, next: me.next, pass: TP.store.get('pass') })) TP.toast('Sin conexión. Prueba otra vez');
    } }, h('h1.marca', null, h('img', { src: '/logo.svg', alt: 'Sofarra' })), getApp(), withAcc ? h('p.passon.newacc', null, ART.icon('crown'), 'Cuenta guardada en este móvil. Entra en una tele y se abre todo.') : null, h('label', { htmlFor: 'c' }, 'Código de la tele'), c, h('label', { htmlFor: 'n' }, 'Nombre'), n, h('p.lab', null, 'Tu personaje'), f, h('button.main', { type: 'submit' }, 'Entrar'), h('button.alt.have', { type: 'button', onclick: function () { me.name = n.value.trim(); code = c.value.trim().toUpperCase(); claim(); } }, 'Ya tengo perfil'), extras()));
  }

  // El iPad se presenta como un Mac: se le nota en que tiene pantalla táctil.
  var UA = navigator.userAgent, APPLE = /iPhone|iPod|iPad/.test(UA) || /Macintosh/.test(UA) && navigator.maxTouchPoints > 1, HOMED = navigator.standalone || !!window.matchMedia && matchMedia('(display-mode: standalone)').matches;
  /** iOS no deja instalar con un botón: se enseña dónde tocar. */
  function install() {
    var draw = function (d) { var e = TP.svg('svg', { viewBox: '0 0 24 24' }); e.appendChild(TP.svg('path', { d: d })); return h('i', null, e); }, step = function (d, t, x) { return h('li', null, draw(d), h('span', null, h('b', null, t), x)); };
    var share = 'M12 15V3M8 6.500L12 2.500l4 4M8 10H6v11h12V10h-2', add = 'M4 4h16v16H4zM12 8v8M8 12h8', ok = 'M4 12.500l5.500 5.500L20 7', out = 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M15.500 8.500l-2 5-5 2 2-5z';
    var other = /CriOS|FxiOS|EdgiOS|OPiOS|OPT\//.test(UA), inside = !other && !/Safari\//.test(UA) || /FBAN|FBAV|Instagram|Line\/|TikTok|musical_ly|Snapchat/.test(UA);
    sheet('ios', [h('h2', null, 'Instalar Sofarra'), h('ol', null,
      inside ? step(out, 'Ábrelo en Safari', 'Desde dentro de otra app no se puede instalar. Copia el enlace y pégalo allí.') : null,
      step(share, 'Toca Compartir', other || !/iPhone|iPod/.test(UA) ? 'Está arriba, junto a la dirección.' : 'Está abajo, en el centro. Si no lo ves, toca antes los tres puntos.'),
      step(add, '«Añadir a pantalla de inicio»', 'Baja por la lista hasta encontrarlo. Si no sale, toca «Ver más».'),
      step(ok, 'Toca «Añadir»', 'Y ábrelo desde su icono. Si pregunta, deja activado abrirlo como app web.')),
      h('p.fine', null, 'La primera vez, pon tu nombre y el código de cuatro letras que sale en la tele.'),
      inside && navigator.clipboard ? h('button.main', { onclick: function () { navigator.clipboard.writeText(location.origin + '/jugar').then(function () { TP.toast('Enlace copiado'); }, function () { TP.toast(location.host + '/jugar'); }); } }, 'Copiar el enlace') : h('button.main', { onclick: shut }, 'Entendido')]);
  }
  /** En un Android sin la app: la descarga, a la vista y de un toque. */
  function getApp() {
    if (APPLE && !HOMED) return h('div.getapp', null, h('img', { src: '/apple-touch-icon.png', alt: '' }), h('p', null, h('b', null, 'Ponlo como app'), 'Con icono y sin barras'), h('button.dl', { type: 'button', onclick: install }, 'Instalar'));
    if (window.TVApp || !/Android/.test(navigator.userAgent)) return null;
    return h('div.getapp', null, h('img', { src: '/icon.svg', alt: '' }), h('p', null, h('b', null, 'App Android'), h('a', { href: '/descargar#apps' }, 'Cómo instalar')), h('a.dl', { href: '/app/mando', download: 'sofarra-mando.apk' }, 'Descargar'), h('a.have', { href: 'intent://' + location.host + (/^\/j\/[a-z]{4}$/i.test(location.pathname) ? location.pathname : '/jugar') + (location.protocol === 'https:' ? '' : '?s=http') + '#Intent;scheme=sofarra;package=casa.tvparty.mando;S.browser_fallback_url=' + encodeURIComponent(location.origin + '/descargar#apps') + ';end' }, 'Ya la tengo: abrir la app'));
  }
  /** En la app, el lector de QR; el cambio de servidor. */
  function extras() {
    if (window.TVApp) return h('div.extras', null, h('button.alt', { type: 'button', onclick: function () { TVApp.scan(); } }, 'Escanear el QR de la tele'), h('button.alt', { type: 'button', onclick: function () { TVApp.setup(); } }, 'Cambiar de servidor'));
    return null;
  }

  // ---------- cabecera ----------
  function drawTop() {
    var p = mine(); if (!p) return;
    bar = h('i'); if (view && view.timer && current) bar.style.transform = 'scaleX(0)';
    fill(top, h('div.time', null, bar), room.phase === 'game' ? ART.who(p, 'smile') : h('button.mine', { 'aria-label': 'Abrir el vestuario', onclick: function () { wardrobe(); } }, ART.who(p, 'smile')), h('b', null, p.name), h('span.pts', null, room.phase === 'game' ? p.score : p.stars + (p.stars === 1 ? ' estrella' : ' estrellas')),
      h('button.menu' + (menu ? '.open' : ''), { 'aria-label': 'Menú', 'aria-expanded': menu, onclick: function () { menu = !menu; sure = false; drawTop(); } }, h('i'), h('i')),
      menu ? h('div.sheet', null, boss() && room.players.length > 1 ? item('Participantes', people) : null, room.phase !== 'game' ? item('Vestuario', function () { wardrobe(); }) : null, room.phase === 'game' && view && view.game ? item('Cómo se juega', function () { rules(view.game); }) : null, boss() && room.phase === 'game' ? [item(room.opts.sound === 2 ? 'Quitar la música' : 'Poner la música', function () { cmd('opts', { sound: room.opts.sound === 2 ? 1 : 2 }); }), item('Saltar esta fase', function () { cmd('skip'); }), sure ? item('Sí, terminar para todos', function () { cmd('lobby'); }) : h('button', { onclick: function () { sure = true; drawTop(); } }, 'Terminar el juego')] : null, h('button', { onclick: function () { location.href = '/ajustes'; } }, 'Ajustes'), item('Salir de la sala', function () { link.send({ t: 'leave' }); }), lag == null ? null : h('small.delay', null, 'Retardo de la conexión: ' + lag + ' ms')) : null);
  }
  /** Las reglas a mano durante la partida, sin parar a nadie. */
  function rules(id) {
    var g = games.filter(function (x) { return x.id === id; })[0]; if (!g) return; var close = function () { if (e.parentNode) e.parentNode.removeChild(e); };
    var e = h('div.rules', { onclick: close }, h('div', null, h('h2', null, g.name), h('p', null, g.goal), h('ol', null, g.how.map(function (t) { return h('li', null, t); })), h('p', null, g.pts), h('button.main', { onclick: close }, 'Seguir jugando'))); document.body.appendChild(e);
  }
  function item(t, fn) { return h('button', { onclick: function () { menu = false; sure = false; fn(); if (room) drawTop(); } }, t); }

  function onRoom() {
    if (!joined) return;
    drawTop(); if (crowdBox && tray && tray.contains(crowdBox)) { if (boss()) people(); else shut(); }
    if (trying) { if (room.phase === 'game') { trying = null; closeTray(); } else tryOn(); }
    if (room.phase === 'lobby') { view = null; lobby(); } else if (view && view.type === 'final') showPad();
    else { opened = ''; if (setup || tray && tray.querySelector('.ident')) shut(); }
  }

  // ---------- vestuario ----------
  var RACK = [['who', 'avatar', 'a', 'Personajes'], ['wear', 'wear', 'w', 'Complementos'], ['skin', 'skin', 's', 'Acabados'], ['cheer', 'cheer', 'c', 'Bailes']], FACES = ['happy', 'laugh', 'cool', 'love', 'starry', 'wink', 'party', 'evil', 'gasp', 'cheeky', 'angry', 'shy', 'whistle', 'sob', 'think', 'proud', 'lol', 'scared'], trying = null;
  var thou = function (n) { return String(n).replace(/\B(?=(\d{3})+$)/g, '.'); };
  function has(id, i) { return i < (id === 'a' ? FREE : id === 'c' ? 3 : 1) || closet && closet.open.indexOf(id + i) >= 0; }
  function onCloset(m) {
    closet = m; TP.store.set('closet', { points: m.points, open: m.open }); if (trying) tryOn(); else if (room && room.phase !== 'game' && !view) lobby();
    if (m.got) unlocked(m.got);
  }
  /** Lo siguiente que va a caer con puntos. */
  function nextUp() { var l = []; if (!catalog || !closet) return null; RACK.forEach(function (k) { catalog[k[0]].forEach(function (x, i) { if (x.need && x.need > closet.points) l.push({ k: k, i: i, x: x }); }); }); l.sort(function (a, b) { return a.x.need - b.x.need; }); return l[0] || null; }
  function dressed(k, i, still) { var p = Object.assign({}, window.ME()); p.hat = null; if (k[0] === 'who') { p.wear = p.skin = 0; } p.id = null; p[k[1]] = i; return ART.who(p, 'smile', still); }
  function goal(short) {
    var q = nextUp(); if (!q) return null; var all = []; catalog.who.concat(catalog.wear, catalog.skin, catalog.cheer).forEach(function (x) { if (x.need && x.need <= closet.points) all.push(x.need); }); var from = Math.max.apply(null, [0].concat(all));
    return h('div.goal', null, h('span.shade', null, dressed(q.k, q.i, 'still')), h('span', null, h('b', null, short ? 'Próximo premio' : 'Próximo: ' + q.x.name), h('i.gbar', null, h('i', { style: { transform: 'scaleX(' + Math.max(0.03, (closet.points - from) / (q.x.need - from)) + ')' } })), h('small', null, 'Te faltan ' + thou(q.x.need - closet.points) + ' puntos')));
  }
  function closetCard() { if (!closet || !catalog) return null; return h('button.dressb', { onclick: function () { wardrobe(); } }, ART.who(window.ME(), 'cool'), h('span', null, h('b', null, 'Tu vestuario'), h('small', null, nextUp() ? 'Próximo premio a ' + thou(nextUp().x.need - closet.points) + ' puntos' : 'Lo tienes todo. Presume.'))); }
  function wardrobe(tab) { if (!catalog || !closet || !joined || room.phase === 'game') return; trying = { tab: tab || 0, face: 0 }; sheet('closet', [h('div.stage'), h('div.rack')]); tryOn(); }
  function tryOn() {
    var box = tray && tray.querySelector('.closet'); if (!box) { trying = null; return; }
    var p = window.ME(), k = RACK[trying.tab], at = box.scrollTop, cur = p[k[1]] || 0, x = catalog[k[0]][trying.look != null ? trying.look : cur], seen = trying.look != null ? trying.look : cur, mineIt = has(k[2], seen), show = Object.assign({}, p, { hat: null }); show[k[1]] = seen;
    var why = mineIt ? '' : x.need ? 'Te faltan ' + thou(x.need - closet.points) + ' puntos' : x.feat + ' (' + Math.min(closet[x.stat] || 0, x.goal) + ' de ' + x.goal + ')';
    fill(box, h('div.stage', { style: { '--me': p.color } }, h('button.model', { 'aria-label': 'Cambiar de cara', onclick: function () { trying.face++; buzz(8); tryOn(); } }, ART.who(Object.assign(show, { id: null }), FACES[trying.face % FACES.length])), h('div', null, h('h2', null, x.name), h('p', null, why || (k[0] === 'cheer' ? 'Lo harás en la tele cuando ganes' : 'Tócalo y verás qué caras pone')), h('small', null, thou(closet.points) + ' puntos en ' + closet.games + (closet.games === 1 ? ' partida' : ' partidas'))), h('button.cog', { 'aria-label': 'Cerrar', onclick: function () { trying = null; closeTray(); } }, ART.icon('left'))),
      goal(), h('button.keepb', { onclick: profile }, ART.icon('shield'), 'Guardar mi perfil o pasarlo a otro móvil'), h('div.tabs', null, RACK.map(function (r, i) { var n = catalog[r[0]].filter(function (q, j) { return has(r[2], j); }).length; return h('button' + (i === trying.tab ? '.on' : ''), { 'aria-pressed': i === trying.tab, onclick: function () { trying.tab = i; trying.look = null; box.scrollTop = 0; tryOn(); } }, r[3], h('small', null, n + '/' + catalog[r[0]].length)); })),
      h('div.rack', null, catalog[k[0]].map(function (q, i) { var mineQ = has(k[2], i), e = h('button' + (i === cur ? '.on' : '') + (mineQ ? '' : '.no') + (i === seen ? '.look' : ''), { 'aria-label': q.name + (mineQ ? '' : ', sin conseguir'), 'aria-pressed': i === cur, onclick: function () { buzz(12); if (mineQ) { trying.look = null; trying.face = 0; me[k[1]] = i; TP.store.set('me', me); var d = { t: 'dress', avatar: p.avatar, wear: p.wear || 0, skin: p.skin || 0, cheer: p.cheer || 0 }; d[k[1]] = i; link.send(d); if (i === cur) tryOn(); } else { trying.look = i; tryOn(); } } }, dressed(k, i, 'still'), h('b', null, q.name), mineQ ? null : h('small', null, q.need ? thou(q.need) : 'Reto')); return e; })));
    box.scrollTop = at; if (k[0] === 'cheer') { ART.dance(box.querySelector('.model .who'), seen, true); Array.prototype.forEach.call(box.querySelectorAll('.rack .who'), function (e, i) { ART.dance(e, i, true); }); }
  }
  // ---------- el pase ----------
  var mypass = null, ticket = null, passBox = null;
  function shutId(id) { return !!room.shop && room.shop.shut.indexOf(id) >= 0; }
  function left(t) { var q = Math.max(0, t - Date.now()) / 36e5; return q >= 48 ? Math.round(q / 24) + ' días' : q >= 2 ? Math.round(q) + ' horas' : Math.max(1, Math.round(q * 60)) + ' minutos'; }
  /** Una línea en el vestíbulo: el pase sin estrenar, el que está en marcha o, para quien manda, cómo conseguirlo. */
  function passCard() {
    var s = room.shop; if (!s) return null; var ready = mypass && !mypass.until && !mypass.bad;
    if (s.pass) return [h('p.passon', null, ART.icon('crown'), (s.who ? 'Todo abierto con la cuenta de ' + s.who : s.pass + ' puesto') + (s.ever ? '' : '. Quedan ' + left(s.until))), s.pass === 'Pase Fiesta' ? upCard() : null];
    if (ready) return h('button.dressb.keep', { onclick: useIt }, ART.icon('crown'), h('span', null, h('b', null, 'Estrenar tu ' + mypass.name), h('small', null, 'Abre todos los juegos durante ' + mypass.time)));
    if (upCard()) return upCard();
    return boss() ? h('button.dressb', { onclick: function () { offer(null); } }, ART.icon('crown'), h('span', null, h('b', null, 'Abre los ' + games.length + ' juegos'), h('small', null, s.sell ? 'Con un pase, para todo el salón' : 'Con tu cuenta, para todo el salón'))) : h('button.alt.ownpass', { onclick: function () { offer(null); } }, 'Tengo un pase o una cuenta');
  }
  /** Solo a quien pagó la fiesta: el año, descontando lo que ya puso. */
  function upCard() { var u = mypass && mypass.up; return u && u.last > Date.now() ? h('button.dressb.keep', { onclick: goUp }, ART.icon('spark'), h('span', null, h('b', null, 'Todo el año por ' + u.price), h('small', null, 'Te descontamos los ' + u.off + ' de tu fiesta'))) : null; }
  function goUp() {
    var u = mypass.up; ticket = null; link.send({ t: 'ticket' });
    sheet('ident', [h('h2', null, 'Que no se acabe la fiesta'), h('p.lead', null, 'Sofarra Casa abre todos los juegos durante un año, con los de cada época. Cuesta ' + u.full + ' y ya has pagado ' + u.off + ': te queda en ' + u.price + '.'), h('p', null, 'Es un pago, no se renueva solo. Puedes decidirlo hasta el ' + new Date(u.last).toLocaleDateString('es', { day: 'numeric', month: 'long' }) + '.'),
      h('a.main.topay', { href: '/planes#m=' + mypass.code, 'data-up': mypass.code, target: '_blank', rel: 'noopener' }, 'Tener todo el año por ' + u.price), h('button.alt', { onclick: shut }, 'Ahora no')]);
  }
  function useIt() { sheet('ident', [h('h2', null, 'Estrenar ' + mypass.name), h('p', null, 'Desde ahora y durante ' + mypass.time + ', todos los juegos abiertos en esta tele para todo el mundo. El tiempo no se puede parar.'), h('button.main', { onclick: function () { link.send({ t: 'pass', code: mypass.code, go: true }); } }, 'Estrenarlo ahora'), h('button.alt', { onclick: shut }, 'Luego')]); }
  function offer(g) {
    var s = room.shop; if (!s) return; if (mypass && !mypass.until && !mypass.bad) return useIt(); ticket = null; link.send({ t: 'ticket' });
    var i = h('input.pcode', { placeholder: 'PASE-XXXX-XXXX-XXXX', maxLength: 24, autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, 'aria-label': 'La clave de tu pase o cuenta' }), err = h('p.near'), d = games.filter(function (x) { return x.id === s.daily; })[0];
    var have = h('form', { hidden: !!s.sell, onsubmit: function (e) { e.preventDefault(); if (i.value.trim()) { err.textContent = ''; link.send({ t: 'pass', code: i.value }); } else i.focus(); } }, i, err, h('button.main', { type: 'submit' }, s.sell ? 'Poner el pase' : 'Abrir todos los juegos'));
    sheet('ident', [g ? h('div.cover', { style: { '--c': g.color } }, ART.icon(g.id), h('div', null, h('small', null, 'Juego de pago'), h('h2', null, g.name))) : h('h2', null, 'Todos los juegos'), h('p.lead', null, s.sell ? 'Con un pase se abren los ' + s.shut.length + ' juegos que faltan. Paga una persona y juega todo el salón.' : 'Hay ' + s.shut.length + ' juegos que se abren con una cuenta de Sofarra. Pega aquí la clave de la tuya. La venta de pases llegará muy pronto.'),
      s.sell ? h('a.main.topay', { href: '/planes', target: '_blank', rel: 'noopener' }, 'Ver los planes') : null, !s.sell ? null : h('button.alt', { onclick: function () { have.hidden = false; this.style.display = 'none'; i.focus(); } }, 'Tengo un pase o una cuenta'), have, d ? h('button.alt', { onclick: function () { show1(d); } }, 'El juego gratis de hoy: ' + d.name) : null, h('button.alt', { onclick: shut }, 'Cerrar')]);
    passBox = { box: tray.firstChild, err: err };
  }
  function passed(m) {
    var open = passBox && tray && tray.contains(passBox.box); if (m.mine) { mypass = m.mine; TP.store.set('pass', m.mine.code); }
    if (m.gone) { TP.store.set('pass', null); mypass = null; return TP.toast(m.gone); }
    if (m.error) { if (open) passBox.err.textContent = m.error; else TP.toast(m.error); return; }
    if (m.fresh) { buzz([60, 50, 160]); TP.toast('Pago recibido. Ya tienes tu pase'); }
    if (mypass && mypass.kind !== 'cuenta' && !mypass.until && (open || m.fresh) && room.phase !== 'game') return useIt();
    if (tray && tray.querySelector('.ident') && mypass && mypass.until) { shut(); TP.toast('Todos los juegos abiertos'); buzz([60, 50, 160]); } if (room && room.phase === 'lobby') lobby();
  }

  // ---------- el perfil: guardarlo y llevárselo a otro móvil ----------
  var idBox = null;
  /** Hasta que lo abre una vez, se le recuerda; pero solo cuando ya hay algo que perder. */
  function keepCard() { if (me.safe || !closet || !closet.games) return null; return h('button.dressb.keep', { onclick: profile }, ART.icon('shield'), h('span', null, h('b', null, 'No pierdas tus premios'), h('small', null, 'Mira tu código y apúntalo'))); }
  function profile() { trying = null; sheet('ident', [h('h2', null, 'Tu perfil'), h('p', null, 'Un momento…')]); idBox = tray.firstChild; link.send({ t: 'me' }); }
  function identity(m) {
    if (m.key) { me.key = m.key; delete me.next; TP.store.set('me', me); }
    if (!idBox || !tray || !tray.contains(idBox)) return; if (m.error) return fill(idBox, h('h2', null, 'Tu perfil'), h('p', null, m.error), h('button.main', { onclick: shut }, 'Vale'));
    var warned = !me.safe; me.safe = true; TP.store.set('me', me); if (warned && room.phase === 'lobby' && !view) lobby(); // fuera el aviso
    var ok = false, copy = h('button.main', { onclick: function () { var t = 'Mi perfil de Sofarra: ' + m.code; if (navigator.share) navigator.share({ text: t }).catch(function () {}); else if (navigator.clipboard) navigator.clipboard.writeText(m.code).then(function () { TP.toast('Código copiado'); }, function () { TP.toast('Apúntalo a mano'); }); else TP.toast('Apúntalo a mano'); } }, navigator.share ? 'Enviármelo' : 'Copiar el código');
    var swap = h('button.alt', { onclick: function () {
      if (!ok) { ok = true; swap.textContent = 'Sí, cambiarlo. Los otros móviles lo perderán'; setTimeout(function () { ok = false; swap.textContent = 'Cambiar el código'; }, 5000); return; }
      me.next = Array.prototype.map.call(crypto.getRandomValues(new Uint8Array(16)), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); TP.store.set('me', me); link.send({ t: 'me', renew: me.next }); TP.toast('Código nuevo: el de antes ya no vale');
    } }, 'Cambiar el código');
    fill(idBox, h('h2', null, 'Tu perfil'), h('p', null, 'Con este código recuperas tus puntos y tus premios en cualquier móvil. Escanea el QR con el otro, o escríbelo allí en «Ya tengo perfil».'), h('div.qrme', null, TP.qr(m.qr, 'Código QR de tu perfil')), h('p.mycode', null, m.code), h('p.fine', null, 'Es como una llave: quien lo tenga se queda con tu perfil. No lo compartas.'), copy, swap, h('button.alt', { onclick: shut }, 'Cerrar')); idBox.scrollTop = 0;
  }
  /** «Ya tengo perfil»: se escribe el código (o llega del QR), se ve de quién es y se confirma. */
  var asking = null;
  function claim(c) {
    var i = h('input.pcode', { value: c || '', placeholder: 'GATO-7K4M-P2', maxLength: 24, autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, 'aria-label': 'Tu código personal' }), err = h('p.near'), go = h('button.main', { type: 'submit' }, 'Buscar');
    sheet('ident', [h('form', { onsubmit: function (e) { e.preventDefault(); if (!i.value.trim()) return i.focus(); asking.code = i.value; go.disabled = true; err.textContent = ''; if (!link.send({ t: 'claim', code: i.value, key: me.key })) { go.disabled = false; err.textContent = 'Sin conexión. Prueba otra vez.'; } } }, h('h2', null, 'Ya tengo perfil'), h('p', null, 'Escribe tu código. Está en el otro móvil: toca tu personaje y luego «Guardar mi perfil».'), i, err, go), h('button.alt', { onclick: shut }, 'Cerrar')]);
    asking = { box: tray.firstChild, code: c, err: err, go: go }; if (c) { go.disabled = true; link.send({ t: 'claim', code: c, key: me.key }); } else i.focus();
  }
  function claimed(m) {
    if (m.done) {
      var d = m.done; me = { name: d.name || me.name, avatar: d.avatar, wear: d.wear, skin: d.skin, cheer: d.cheer, key: d.key, safe: true }; TP.store.set('me', me); closet = { points: d.points, open: d.open }; TP.store.set('closet', closet); shut(); buzz([60, 50, 160]);
      TP.toast('Perfil recuperado' + (me.name ? '. Hola otra vez, ' + me.name : '')); if (joined) { link.send({ t: 'dress', avatar: me.avatar, wear: me.wear, skin: me.skin, cheer: me.cheer }); } else if (!session) home(); return;
    }
    if (!asking || !tray || !tray.contains(asking.box)) return;
    if (m.error) { asking.go.disabled = false; asking.err.textContent = m.error; return; }
    var a = m.ask, b = h('button.main', { onclick: function () { b.disabled = true; link.send({ t: 'claim', code: asking.code, key: me.key, go: true }); } }, 'Sí, soy yo');
    fill(asking.box, h('div.found', null, ART.who({ avatar: a.avatar, wear: a.wear, skin: a.skin, color: '#FFC91F' }, 'happy'), h('div', null, h('h2', null, a.name || 'Tu perfil'), h('p', null, thou(a.points) + ' puntos'))), h('p', null, a.mine ? 'Este móvil también tiene ' + thou(a.mine) + ' puntos. Se sumarán a este perfil, y no se pueden volver a separar.' : 'Este móvil pasará a usar este perfil.'), b, h('button.alt', { onclick: shut }, 'No, dejarlo como está'));
  }
  /** Premio nuevo: se enseña puesto y se estrena con un toque. */
  function unlocked(l) {
    buzz([60, 50, 60, 50, 200]); var one = l[l.length - 1], k = RACK.filter(function (r) { return r[2] === one.id[0]; })[0], i = +one.id.slice(1), off = function () { if (e.parentNode) e.parentNode.removeChild(e); };
    var p = Object.assign({}, window.ME(), { hat: null, id: null }); p[k[1]] = i;
    var e = h('div.unlock', null, h('small', null, l.length > 1 ? l.length + ' premios nuevos' : 'Premio nuevo'), h('div.halo', null, ART.rays(), ART.who(p, 'starry')), h('h2', null, l.map(function (x) { return x.name; }).join(', ')), h('button.main', { onclick: function () { me[k[1]] = i; TP.store.set('me', me); var d = { t: 'dress', avatar: window.ME().avatar, wear: window.ME().wear || 0, skin: window.ME().skin || 0, cheer: window.ME().cheer || 0 }; d[k[1]] = i; link.send(d); buzz(30); off(); } }, 'Estrenarlo'), h('button.alt', { onclick: off }, 'Luego'));
    Array.prototype.forEach.call(document.querySelectorAll('.unlock'), function (o) { o.parentNode.removeChild(o); }); document.body.appendChild(e); ART.dance(e.querySelector('.who'), p.cheer, true);
  }
  /** Tu personaje es un botón: baila aquí y en la tele. */
  function star(mood) {
    var w = ART.who(window.ME(), mood), b = h('button.star', { 'aria-label': 'Celebrar en la tele', onclick: function () { if (Date.now() - (star.at || 0) < 1900) return; star.at = Date.now(); buzz([20, 40, 20, 40, 60]); link.send({ t: 'cheer' }); ART.dance(b.firstChild); } }, w, h('small', null, 'Tócame para bailar en la tele')); return b;
  }

  // ---------- lanzar cosas ----------
  var ITEMS = [['tomato', 'Tomate'], ['pie', 'Tarta'], ['slipper', 'Zapatilla'], ['hen', 'Gallina'], ['sardine', 'Sardina'], ['bucket', 'Cubo de agua'], ['kiss', 'Beso'], ['rose', 'Rosa']], tray = null, thrown = 0;
  var SAY = { tomato: 'Tomatazo de ', pie: 'Tartazo de ', slipper: 'Zapatillazo de ', hen: 'Gallinazo de ', sardine: 'Sardinazo de ', bucket: 'Cubazo de agua de ', rose: 'Una rosa de ', kiss: 'Un beso de ' };
  /** Solo se puede enredar cuando no toca jugar. */
  function idle() { return joined && (!view || view.type === 'wait' || view.type === 'final'); }
  function strip() { if (!room || room.players.filter(function (p) { return !p.gone; }).length < 2) return null; return h('div.strip' + (bag.length ? '.full' : ''), null, loot(), h('p', null, '¿Quién se lo merece?'), h('div', null, ITEMS.map(function (x) { return h('button', { 'aria-label': 'Lanzar ' + x[1].toLowerCase(), onclick: function () { openTray(x[0]); } }, ART.icon(x[0])); }))); }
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
    return h('div.loot', null, h('p', null, bag.length ? 'Tu botín: gástalo cuando quieras' : 'Puntúa mucho y te caerá una jugarreta'), bag.length ? h('div', null, bag.map(function (x) { return h('button', { onclick: function () { aim(x); } }, ART.icon(x.k), h('b', null, x.name)); })) : null);
  }
  function aim(x) {
    closeTray(); if (!idle()) return; var go = function (to) { link.send({ t: 'use', k: x.k, to: to }); buzz(40); closeTray(); };
    tray = h('div.tray', { onclick: function (e) { if (e.target === tray) closeTray(); } }, h('div.box', null, h('div.power', null, ART.icon(x.k), h('div', null, h('h2', null, x.name), h('p', null, x.what))),
      x.to ? h('div.aim', null, room.players.filter(function (p) { return !p.gone && p.id !== session.id && room.playing.indexOf(p.id) >= 0; }).sort(function (a, b) { return b.score - a.score; }).map(function (p) { return h('button', { onclick: function () { go(p.id); } }, ART.who(p, 'wow', 'still'), h('b', null, p.name), h('small', null, p.score)); })) : h('button.main', { onclick: function () { go(); } }, 'Usar ahora'), h('button.alt', { onclick: closeTray }, 'Mejor luego')));
    document.body.appendChild(tray);
  }
  /** Te han echado hielo o tinta: el hielo se rompe a golpes; la tinta se frota o se espera. */
  function hexed(m) {
    thaw(); var hits = 0, need = 9, e = h('div.hex.' + m.k, null), off = function () { if (e.parentNode) document.body.removeChild(e); }; buzz([250, 80, 250, 80, 400]); ART.feel(session.id, m.k === 'ice' ? 'cold' : 'yuck', 5000); ART.mark(session.id, m.k); if (m.k === 'ink') news(m.by, 'ink', 'Tinta de ' + m.from + '. ¡Frota para limpiarla!', null, 'lost', 3400);
    if (m.k === 'ice') {
      var cracks = TP.svg('svg', { viewBox: '0 0 100 100', preserveAspectRatio: 'none' }), gauge = h('i.gauge', null, h('i')); e.appendChild(cracks); e.appendChild(ART.icon('ice')); e.appendChild(h('b', null, m.from + ' te ha congelado')); e.appendChild(h('p', null, '¡Rómpelo a golpes!')); e.appendChild(gauge);
      e.addEventListener('pointerdown', function (ev) {
        ev.preventDefault(); hits++; buzz(30); gauge.firstChild.style.transform = 'scaleX(' + hits / need + ')'; var x = ev.clientX / innerWidth * 100, y = ev.clientY / innerHeight * 100, d = '';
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
  // ---------- qué música suena ----------
  var songBox = null, DRAWERS = [['era', 'Época'], ['pais', 'País'], ['estilo', 'Estilo']];
  function openSongs() { songBox = h('div'); sheet('songs', [h('h2', null, '¿Qué música suena?'), h('p.lead', null, 'Vale para todos los juegos de Música. Puedes marcar varias cosas.'), songBox]); cmd('songs'); }
  function drawSongs(m) {
    if (!tray || !songBox || !tray.contains(songBox)) return; var on = m.tags.filter(function (t) { return t.on; }), few = on.length && m.n < 12;
    function set(l) { cmd('songs', { set: l }); buzz(15); }
    fill(songBox, DRAWERS.map(function (d) { return h('div', null, h('h3', null, d[1]), h('div.pills', { role: 'group', 'aria-label': d[1] }, m.tags.filter(function (t) { return t.g === d[0]; }).map(function (t) {
      return h('button' + (t.on ? '.on' : ''), { 'aria-pressed': t.on, disabled: !t.on && !t.n, onclick: function () { set(t.on ? on.filter(function (x) { return x !== t; }).map(function (x) { return x.id; }) : on.concat(t).map(function (x) { return x.id; })); } }, t.name, h('small', null, t.n)); }))); }),
      h('p.near' + (few ? '' : '.fine'), { role: 'status' }, few ? 'Solo hay ' + m.n + (m.n === 1 ? ' canción' : ' canciones') + ' así: con tan pocas sonará de todo. Quita alguna marca.' : on.length ? m.n + ' canciones' : 'Suena de todo: ' + m.n + ' canciones'),
      h('button.main', { onclick: shut }, 'Listo'), on.length ? h('button.alt', { onclick: function () { set([]); } }, 'Que suene de todo') : null);
  }
  function songCard() { return h('button.modeb', { onclick: openSongs }, ART.icon('song'), h('span', null, h('small', null, 'Qué música suena'), h('b', null, room.opts.tune || 'De todo')), h('i.go')); }

  // ---------- YouTube y SoundCloud ----------
  var clipBox = null;
  function openClips() {
    closeTray(); clipBox = h('div'); var err = h('p.near'), url = h('input', { type: 'url', placeholder: 'Pega el enlace', 'aria-label': 'Enlace de YouTube o SoundCloud', autocomplete: 'off' }), title = h('input', { placeholder: 'Título (si no, el original)', 'aria-label': 'Título', maxLength: 80, autocomplete: 'off' }), year = h('input', { placeholder: 'Año', 'aria-label': 'Año', inputMode: 'numeric', maxLength: 4, autocomplete: 'off' }), b = h('button.main', null, 'Añadir');
    var form = h('form.vform', { onsubmit: function (e) { e.preventDefault(); if (!url.value.trim()) return url.focus(); b.disabled = true; err.textContent = 'Buscando…'; link.send({ t: 'clips', op: 'add', url: url.value, title: title.value, year: year.value }); } }, url, title, year, err, b);
    clipBox.done = function (m) { var asked = b.disabled; b.disabled = false; err.textContent = m.error || (asked ? 'Añadido' : ''); if (asked && !m.error) { url.value = title.value = year.value = ''; } };
    tray = h('div.tray', { onclick: function (e) { if (e.target === tray) closeTray(); } }, h('div.box.tall', null, h('h2', null, 'YouTube y SoundCloud'), form, clipBox)); document.body.appendChild(tray); link.send({ t: 'clips' });
  }
  function drawClips(m) {
    if (!tray || !clipBox || !tray.contains(clipBox)) return; clipBox.done(m);
    fill(clipBox, m.list.length ? TP.sift(m.list, function (c) { return h('li', null, h('span', null, c.title, c.year ? h('small', null, c.year) : null), h('button', { 'aria-label': 'Quitar ' + c.title, onclick: function () { link.send({ t: 'clips', op: 'del', id: c.id }); } }, 'Quitar')); }, 'vids') : h('p.help', null, 'Aún no hay ninguno'));
  }
  function shake2() { pad.classList.remove('jolted'); void pad.offsetWidth; pad.classList.add('jolted'); }
  function show(e, ms) { document.body.appendChild(e); setTimeout(function () { if (e.parentNode) e.parentNode.removeChild(e); }, ms); return e; }
  var THUD = { tomato: [70, 30, 110], pie: [160], slipper: [40, 30, 40, 30, 180], hen: [30, 40, 30, 40, 30, 40, 90], sardine: [40, 20, 120], bucket: [260], kiss: [25, 60, 25], rose: [20, 50, 20, 50, 40] }, NICE = { kiss: 1, rose: 1 }, hurts = 0, hurtAt = 0;
  /** Quién te lo ha hecho: franja sobre la barra de arriba, que es lo único que se puede tapar sin estorbar. */
  function news(by, k, text, big, cls, ms) {
    var old = document.querySelector('.news'), p = by && room && room.players.filter(function (x) { return x.id === by; })[0]; if (old) old.parentNode.removeChild(old); document.getElementById('toast').className = '';
    show(h('div.news.' + (cls || 'plain'), { role: 'status' }, p ? ART.who(p, NICE[k] ? 'love' : 'laugh') : null, h('b', null, text), big ? h('strong', null, big) : null, ART.icon(k)), ms || 2800);
  }
  /** Te han dado: revienta en tu personaje, que está para eso, y le deja una mancha. Jugando, a un lado: ni tapa ni roba toques. */
  function splat(m) {
    var face = idle() && pad.querySelector('.wait > .who, .star .who'), box = face && face.getBoundingClientRect(), side = !box || box.bottom < 60 || box.top > innerHeight, left = Math.random() < 0.5, z = side ? 130 : 176, now = Date.now(), fly = ART.icon(m.k, 'incoming');
    var x = side ? (left ? -48 : innerWidth - 82) : box.left + box.width * (left ? 0.16 : 0.84) - z / 2, y = side ? innerHeight * (0.22 + Math.random() * 0.4) : box.top + box.height * (0.2 + Math.random() * 0.2) - z / 2;
    hurts = now - hurtAt < 5000 ? hurts + 1 : 1; hurtAt = now; fly.style.width = fly.style.height = z * 0.7 + 'px'; fly.style.left = x + z * 0.15 + 'px'; fly.style.top = y + z * 0.15 + 'px'; show(fly, 330);
    news(m.by, m.k, SAY[m.k] + m.from + (hurts > 2 ? '. ¡Y van ' + hurts + '!' : ''), null, NICE[m.k] ? 'nice' : 'plain');
    setTimeout(function () {
      var e = ART.blot(m.k, 'splat' + (side ? ' side' : '')); e.style.width = e.style.height = z + 'px'; e.style.left = x + 'px'; e.style.top = y + 'px'; show(e, side ? 1700 : 800);
      buzz(THUD[m.k] || [80]); if (!NICE[m.k] && !side) shake2(); if (NICE[m.k]) rain(m.k === 'kiss' ? 'heart' : 'petal', side ? 5 : 12); ART.react(session.id, m.k, hurts > 3);
    }, 300);
  }
  /** Lluvia de cosas por la pantalla del móvil: monedas, copos, tomates, corazones… */
  function rain(k, n) {
    var MAKE = { heart: ['#FF3D7F', '#FF9BC0'], petal: ['#FF3D6E', '#FF9BB4'], coin: ['#FFC91F', '#FFB000'], loss: ['#FFC91F', '#FFB000'], snow: ['#fff', '#BFE6FF'], ink: ['#1B1B2B', '#34344A'], tomato: ['#F0483E', '#FF6A5E'], spark: ['#fff', '#9CCBFF'] }[k];
    for (var i = 0; i < n; i++) { var s = 10 + Math.random() * 16; show(h('i.drop.d-' + k, { style: { left: Math.random() * 96 + '%', width: s + 'px', height: s + 'px', backgroundColor: MAKE[i % 2], animationDelay: Math.random() * 0.6 + 's' } }), 2300); }
  }
  var FX2 = { steal: { won: 'coin', lost: 'loss' }, robin: { won: 'coin', lost: 'loss' }, storm: { lost: 'tomato' }, ice: { lost: 'snow' }, ink: { lost: 'ink' }, double: { won: 'coin', mine: 'coin' }, shield: { mine: 'spark', won: 'spark' } };
  var BEAT = { won: [40, 50, 40, 50, 200], lost: [200, 80, 200, 80, 300], mine: [60, 40, 60], saved: [30, 30, 30, 30, 160] };
  var blow = null;
  /** Una jugarreta te toca, para bien o para mal: escena a pantalla completa si esperas y franja arriba si estás jugando. */
  function struck(m) {
    var busy = !idle(), role = m.role, k = m.k, mood = role === 'lost' ? { ice: 'cold', ink: 'yuck', storm: 'angry' }[k] || 'cry' : role === 'won' ? 'laugh' : role === 'saved' ? 'smug' : 'evil', old = document.querySelector('.struck'); if (old) old.parentNode.removeChild(old);
    closeTray(); buzz(BEAT[role]); ART.feel(session.id, mood, 4500); if (role === 'lost') { shake2(); ART.mark(session.id, { steal: 'robbed', robin: 'robbed', storm: 'tomato' }[k] || k); } else if (role === 'won' && k === 'steal') ART.mark(session.id, 'thief'); else if (k === 'storm' && role === 'mine') ART.mark(session.id, 'brolly'); var r = FX2[k] && FX2[k][role]; if (r) rain(r, busy ? 8 : 26);
    var art = role === 'saved' || m.blocked ? 'shield' : k, sum = m.n ? (m.n > 0 ? '+' : '−') + Math.abs(m.n) : null, by = room && room.players.filter(function (x) { return x.id === m.by; })[0]; if (busy) return news(m.by, art, m.text, sum, role, 3200);
    var e = h('div.struck.' + role, { onclick: function () { if (e.parentNode) document.body.removeChild(e); } }, h('div.card', null, h('div.duo', null, by ? h('span.side', null, ART.who(by, role === 'lost' ? 'evil' : role === 'saved' ? 'angry' : 'cry'), h('small', null, by.name)) : null, ART.icon(art), h('span.side', null, ART.who(window.ME(), mood), h('small', null, 'Tú'))), sum ? h('strong', null, sum) : null, h('b', null, m.text)));
    show(e, 3400); blow = { by: m.by, art: art, text: m.text, sum: sum, role: role, till: Date.now() + 2600 }; // si empieza la jugada, sigue contándose arriba
  }

  // ---------- mando de cada juego ----------
  // Quien machaca el móvil no debe votar ni lanzar nada sin querer cuando cambia la pantalla bajo su dedo.
  var touched = 0, cold = 0, muted = false, shown = null, MASH = /^(motion|tap|run|tiles|ship|stick|dpad|hold|beat|duo|react)$/;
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
    if (!idle()) { closeTray(); if (blow && blow.till > Date.now()) { news(blow.by, blow.art, blow.text, blow.sum, blow.role, 2600); blow = null; } document.getElementById('toast').className = ''; Array.prototype.forEach.call(document.querySelectorAll('.splat:not(.side), .struck'), function (e) { e.style.display = 'none'; }); }
    if (view.type === 'final') return final();
    var ask = view.ask, send = function (v) { return link.send({ t: 'in', v: v, a: ask }); };
    if (view.type === 'brief') { view.g = games.filter(function (g) { return g.id === view.game; })[0]; view.boss = boss() ? function () { cmd('skip'); } : null; }
    current = (PADS[view.type] || PADS.wait)(view, pad, send) || {};
    if (view.type === 'wait') TP.add(pad, [strip()]);
    clock();
  }
  /** Tres ideas para no parar: una parecida, una recién llegada y una sorpresa. */
  var ideas = null;
  function more() {
    var now = room.selected, n = crowd(), tag = (games.filter(function (g) { return g.id === now; })[0] || {}).tag, l = [], key = now + '|' + (room.played || []).length;
    if (!ideas || ideas.key !== key) {
      [function (g) { return g.tag === tag; }, function (g) { return g.fresh; }, function (g) { return g.tag !== tag; }].forEach(function (f) { var o = games.filter(function (g) { return g.id !== now && fits(g) && g.min <= n && (!room.opts.kids || g.kids) && l.indexOf(g) < 0 && f(g); }), p = o.filter(function (g) { return room.played.indexOf(g.id) < 0; }); o = p.length ? p : o; if (o.length) l.push(o[Math.floor(Math.random() * o.length)]); });
      ideas = { key: key, l: l };
    }
    return h('div.ideas', null, h('p', null, 'O seguid con'), h('div', null, ideas.l.map(function (g) { return h('button', { style: { '--c': g.color }, onclick: function () { cmd('again', { game: g.id }); } }, ART.icon(g.id), h('b', null, g.name)); })));
  }
  function final() {
    var v = view, next = v.next && room.marathon;
    var cw = v.crew, crewLine = cw && h('p.crewl' + (cw.win ? '.win' : ''), null, cw.tie ? 'Empate entre bandos' : cw.win ? 'Y gana tu ' + (room.opts.mode === 'pairs' ? 'pareja' : 'bando') : 'Esta vez no gana tu ' + (room.opts.mode === 'pairs' ? 'pareja' : 'bando'));
    fill(pad, h('div.wait', null, star(v.place === 1 ? 'happy' : 'smile'), h('h1', null, v.place ? (v.place === 1 ? (v.score ? 'Has ganado' : 'Empate a cero') : v.place + '.º puesto') : 'Partida terminada'), v.place ? h('p', null, v.score + ' puntos, +' + v.stars + (v.stars === 1 ? ' estrella' : ' estrellas')) : null, crewLine, v.night ? h('p.night', null, 'En la noche vas ' + v.night.place + '.º con ' + v.night.stars + (v.night.stars === 1 ? ' estrella' : ' estrellas')) : null,
      boss() ? h('div.after', null, h('button.main', { onclick: function () { cmd(next ? 'skip' : 'again'); } }, next ? 'Siguiente juego' : 'Otra, otra'), next ? null : more(), h('button.alt', { onclick: function () { cmd('lobby'); } }, next ? 'Dejar el maratón' : 'Ver todos los juegos')) : h('p', null, next ? 'El siguiente juego empieza enseguida.' : 'Esperando el siguiente juego')), v.photo ? h('button.dressb', { onclick: function () { snap(v.photo); }, style: { '--p': '#FFC91F', '--a': '#15151F' } }, ART.icon('champions'), h('span', null, h('b', null, 'La foto del podio'), h('small', null, 'Para mandarla a quien no vino'))) : null, closetCard(), strip());
  }

  // ---------- la foto del podio ----------
  function snap(photo, bare) {
    var pic = h('div.snap', null, h('p', null, 'Revelando…')), who = {}; photo.list.forEach(function (r) { who[r.id] = find(r.id); });
    var app = /TVPartyMando/.test(navigator.userAgent), row = h('div.snapb');
    sheet('photo', [h('h2', null, 'La foto del podio'), pic, h('button.opt' + (bare ? '' : '.on'), { role: 'switch', 'aria-checked': !bare, onclick: function () { snap(photo, !bare); } }, h('span', null, h('b', null, 'Con los nombres'), 'Quítalos si la vas a publicar'), h('i.sw')), row, h('button.alt', { onclick: shut }, 'Cerrar')]); var mineBox = tray;
    PHOTO.make(photo, who, { bare: bare, host: location.host }).then(function (blob) {
      if (tray !== mineBox) return; var url = URL.createObjectURL(blob), file = null; try { file = new File([blob], 'sofarra.png', { type: 'image/png' }); } catch (e) { /* navegador antiguo */ }
      var rd = new FileReader(); rd.onload = function () { fill(pic, h('img', { src: rd.result, alt: 'El podio de ' + photo.name })); }; rd.readAsDataURL(blob);
      var can = file && navigator.canShare && navigator.canShare({ files: [file] });
      fill(row, can ? h('button.main', { onclick: function () { navigator.share({ files: [file] }).catch(function () {}); } }, 'Compartir') : app ? h('p', null, 'Haz una captura de pantalla para guardarla.') : h('a.main', { href: url, download: 'sofarra.png' }, 'Guardar la foto'));
    }).catch(function () { if (tray === mineBox) fill(pic, h('p', null, 'No ha salido. Prueba otra vez.')); });
  }

  // ---------- vestíbulo ----------
  function lobby() {
    clear(); dress('lobby');
    var n = room.players.filter(function (p) { return p.on; }).length, v = find(room.vip);
    if (!boss()) { var was = opened === 'mate' ? pad.scrollTop : 0; opened = 'mate'; if (setup) shut(); fill(pad, h('div.wait', null, star('happy'), h('h1', null, 'Estás dentro'), h('p', null, (v ? v.name : 'Alguien') + ' elige el juego. Este móvil será tu mando.')), closetCard(), passCard(), keepCard(), moveAsk(), crewPick(), strip()); pad.scrollTop = was; return; }
    var typing = finder && document.activeElement === finder; if (typing && !cat) { if (setup) settings(); return shelf(); } // con el teclado abierto no se rehace nada
    var key = 'boss:' + (cat || ''), keep = opened === key ? pad.scrollTop : cat ? 0 : homeAt; opened = key;
    fill(pad, cat ? aisle(n) : front(n)); if (!cat) shelf(); pad.scrollTop = keep; if (setup) settings();
  }
  // El catálogo: primero la clase de juego, luego el juego, luego cómo se juega.
  var crowdBox = null, asked = null, cat = null, setup = null, finder = null, homeAt = 0, found = null, tiles = null;
  var CATS = [['easy', 'Para empezar', 'Se entienden en diez segundos', 'balloon', '#2FBF71'], ['new', 'Recién llegados', 'Rápidos y con mucho pique', 'spark', '#FF4F79'], ['Risas', 'Risas', 'Para partirse de risa', 'quip'], ['Acción', 'Acción', 'Empujar, correr y huir', 'sumo'], ['Reflejos', 'Reflejos', 'Un toque a tiempo', 'reflex'], ['Movimiento', 'Movimiento', 'El móvil se agita y se inclina', 'bottle'], ['Habilidad', 'Habilidad', 'Buen pulso y mejor puntería', 'crane'], ['Suerte', 'Suerte', 'Apostar, mentir y rezar', 'seven'], ['Adivinar', 'Adivinar', 'Pistas, dibujos y mentiras', 'draw'], ['Equipos', 'Equipos', 'Unos contra otros, o todos a una', 'tug'], ['Parejas', 'Parejas', 'De dos en dos', 'halves'], ['Palabras', 'Palabras', 'Letras, sopas y crucigramas', 'boggle'], ['Saber', 'Saber', 'Preguntas, datos y ojo', 'trivia'], ['Música', 'Música', 'Canciones y ritmo', 'song']];
  /** En iPhone el sensor de movimiento hay que permitirlo tocando un botón. Una vez y listo. */
  function moveAsk() { return MOTION.need() ? h('button.moveb', { onclick: function () { MOTION.ask().then(function (ok) { TP.toast(ok ? 'Movimiento activado' : 'Sin permiso: jugarás con el dedo'); setTimeout(function () { if (room && room.phase === 'lobby') lobby(); }, 600); }); } }, ART.icon('micro'), h('span', null, h('b', null, 'Activa el movimiento'), 'Para los juegos de mover el móvil')) : null; }
  // ---------- modalidades ----------
  var MODES = [['free', 'Cada cual por su cuenta', 'Todos contra todos. Los equipos se hacen al azar', 'crown'], ['sexes', 'Chicas contra chicos', 'Dos bandos fijos y un marcador para toda la noche', 'tug'], ['pairs', 'Parejas contra parejas', 'Desde cuatro personas. Elegid con quién vais', 'halves'], ['duo', 'En pareja', 'Solo dos: juegos para retaros, hablar y reíros', 'talk']];
  function mode() { return MODES.filter(function (m) { return m[0] === room.opts.mode; })[0]; }
  /** ¿Este juego pega con la modalidad? El número de personas se mira aparte. */
  function fits(g) { var m = room.opts.mode; return !(g.max && crowd() > g.max) && !(g.duo && m !== 'duo') && !(g.pair && m === 'sexes'); }
  function pickMode() {
    sheet('modes', [h('h2', null, '¿Cómo jugáis?')].concat(MODES.map(function (m) { var on = m[0] === room.opts.mode; return h('button.mode' + (on ? '.on' : ''), { 'aria-pressed': on, onclick: function () { cat = null; homeAt = 0; cmd('mode', { mode: m[0] }); buzz(20); shut(); } }, ART.icon(m[3]), h('span', null, h('b', null, m[1]), m[2])); })));
  }
  /** Tu bando o tu pareja: cada cual lo suyo, en su móvil. */
  function crewPick() {
    var m = room.opts.mode, my = find(session.id), c = room.crews; if (!my || m === 'free') return null;
    if (m === 'duo') { var n = crowd(); return n === 2 ? null : h('div.crewp', null, h('p', null, n < 2 ? 'Falta la otra mitad: que escanee el código de la tele.' : 'Este modo es para dos y sois ' + n + '. Probad «Parejas contra parejas».')); }
    if (m === 'sexes') return h('div.crewp', null, h('h2', null, '¿Con quién vas?'), h('div.sidesp', null, [['Chicas', 'sun', 0], ['Chicos', 'moon', 1], ['Donde haga falta', 'dice', null]].map(function (x) { var on = x[2] == null ? my.side == null : my.side === x[2]; return h('button' + (on ? '.on' : ''), { 'aria-pressed': on, onclick: function () { link.send({ t: 'side', v: x[2] }); buzz(20); } }, ART.icon(x[1]), h('b', null, x[0]), x[2] == null ? null : h('small', null, c.list[x[2]].ids.length)); })));
    var l = room.players.filter(function (p) { return !p.gone && p.id !== session.id; });
    return h('div.crewp', null, h('h2', null, my.mate && find(my.mate) ? 'Vas con ' + find(my.mate).name : l.length ? '¿Quién es tu pareja?' : 'Que entre tu pareja'), h('div.matesp', null, l.map(function (p) { var on = my.mate === p.id, q = !on && p.mate && find(p.mate); return h('button' + (on ? '.on' : q ? '.taken' : ''), { 'aria-pressed': on, onclick: function () { link.send({ t: 'mate', id: on ? null : p.id }); buzz(20); } }, ART.who(p, on ? 'love' : 'smile'), h('b', null, p.name), q ? h('small', null, 'con ' + q.name) : null); })),
      boss() && l.length > 2 ? h('button.alt', { onclick: function () { cmd('mix'); buzz(20); } }, 'Emparejar al azar') : null, c.loose.length && l.length > 2 ? h('p', null, 'A quien no elija le toca al azar.') : l.length < 3 ? h('p', null, 'Hacen falta cuatro personas. Sois ' + (l.length + 1) + '.') : null);
  }
  function within(c) { if (c === 'season') return room.season ? room.season.list.map(game1).filter(function (g) { return g && fits(g); }) : []; return games.filter(function (g) { return fits(g) && (c === 'new' ? g.fresh : c === 'easy' ? g.easy : g.tag === c); }); }
  function game1(id) { return games.filter(function (g) { return g.id === id; })[0]; }
  /** Lo que se juega en estas fechas, lo primero del catálogo. */
  function feastCard() { var s = room.season, l = within('season'); return l.length ? h('button.feast', { style: { '--c': s.color, '--a': '#fff', '--p': s.color }, onclick: function () { visit('season'); } }, ART.icon(s.art), h('span', null, h('small', null, 'De temporada'), h('b', null, s.name), s.say), h('em', null, l.length)) : null; }
  function crowd() { return room.players.filter(function (p) { return p.on; }).length; }
  function visit(c) { if (!cat) homeAt = pad.scrollTop; cat = c; if (finder) { finder.value = ''; finder.blur(); } cmd('browse', { tag: c }); lobby(); }
  function plain(s) { return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function entry(g, n) {
    var few = n < g.min, no = shutId(g.id); return h('button.entry' + (few ? '.few' : '') + (no ? '.shut' : ''), { style: { '--c': g.color }, onclick: function () { if (no && !room.shop.pass) offer(g); else if (no) TP.toast('Usa videoclips y no está en Sofarra Local'); else show1(g); } }, h('span.ic', null, ART.icon(g.id)), h('span.tx', null, h('b', null, g.name, no ? h('em.lock', null, room.shop.pass ? 'No disponible' : 'De pago') : room.shop && !room.shop.pass ? h('em.free', null, room.shop.daily === g.id ? 'Gratis hoy' : 'Gratis') : g.fresh && cat !== 'new' ? h('em', null, 'Nuevo') : null), h('small', null, g.pitch), few ? h('small.min', null, 'Hacen falta ' + g.min + ' jugadores') : null));
  }
  function front(n) {
    if (!finder) { finder = h('input.find', { type: 'search', placeholder: 'Busca un juego', 'aria-label': 'Buscar un juego', autocomplete: 'off', enterKeyHint: 'search' }); finder.addEventListener('input', shelf); }
    var easy = ['corta', 'normal', 'larga'][room.opts.len];
    found = h('div'); tiles = h('div', null, feastCard(), h('div.quick', null, h('button', { onclick: surprise }, ART.icon('dice'), h('span', null, h('b', null, 'Sorpréndeme'), 'Uno al azar')), h('button', { onclick: function () { cmd('marathon'); } }, ART.icon('crown'), h('span', null, h('b', null, 'Maratón'), 'Cinco seguidos'))),
      h('div.cats', null, (room.opts.mode === 'pairs' || room.opts.mode === 'duo' ? CATS.filter(function (c) { return c[0] === 'Parejas'; }).concat(CATS.filter(function (c) { return c[0] !== 'Parejas'; })) : room.opts.mode === 'sexes' ? CATS.filter(function (c) { return c[0] === 'Equipos'; }).concat(CATS.filter(function (c) { return c[0] !== 'Equipos'; })) : CATS).map(function (c) { var l = within(c[0]); return l.length ? h('button', { style: { '--c': c[4] || l[0].color }, onclick: function () { visit(c[0]); } }, ART.icon(c[3]), h('b', null, c[1]), h('small', null, c[2]), h('em', null, l.length)) : null; })));
    return h('div.boss', null, h('div.head', null, h('h1', null, '¿A qué jugamos?'), h('button.cog', { 'aria-label': 'Ajustes de la partida', onclick: settings }, ART.icon('gear'))), h('p.now', null, 'Partida ' + easy + (room.opts.kids ? ', modo peques' : '') + ' y ' + (n === 1 ? 'una persona' : n + ' personas')), h('button.modeb', { onclick: pickMode }, ART.icon(mode()[3]), h('span', null, h('small', null, 'Modalidad'), h('b', null, mode()[1])), h('i.go')), closetCard(), passCard(), keepCard(), moveAsk(), crewPick(), finder, found, tiles, strip());
  }
  /** Resultados de la búsqueda, mientras se escribe. */
  function shelf() {
    var q = finder ? plain(finder.value.trim()) : '', l = q ? games.filter(function (g) { return fits(g) && plain(g.name + ' ' + g.tag + ' ' + g.pitch).indexOf(q) >= 0; }) : [], n = crowd(); if (!found) return;
    l.sort(function (a, b) { return (plain(a.name).indexOf(q) < 0) - (plain(b.name).indexOf(q) < 0); }); tiles.style.display = q ? 'none' : '';
    fill(found, q ? l.length ? h('div.entries', null, l.map(function (g) { return entry(g, n); })) : h('p.none', null, 'No hay ninguno así. Prueba con «dibujar» o «palabras».') : null);
  }
  function aisle(n) {
    var c = cat === 'season' ? ['season', room.season ? room.season.name : 'De temporada', room.season ? room.season.say : ''] : CATS.filter(function (x) { return x[0] === cat; })[0], l = within(cat).slice().sort(function (a, b) { return (n < a.min) - (n < b.min); });
    return h('div.boss', null, h('div.head.in', null, h('button.cog', { 'aria-label': 'Volver', onclick: function () { visit(null); } }, ART.icon('left')), h('div', null, h('h1', null, c[1]), h('p', null, c[2]))), cat === 'Música' ? songCard() : null, h('div.entries', null, l.map(function (g) { return entry(g, n); })));
  }
  function sheet(cls, kids) { closeTray(); tray = h('div.tray', { onclick: function (e) { if (e.target === tray) shut(); } }, h('div.box.tall.' + cls, null, kids)); document.body.appendChild(tray); }
  function shut() { setup = null; crowdBox = asked = null; closeTray(); }
  // ---------- quién está en la sala ----------
  /** Para quien manda, también con el juego en marcha. Sacar a alguien se confirma. */
  function people() {
    var others = room.players.filter(function (p) { return p.id !== session.id && !p.gone; }), again = crowdBox && tray && tray.contains(crowdBox), at = again ? tray.firstChild.scrollTop : 0;
    if (!again) { asked = null; setup = null; crowdBox = h('div'); sheet('people', [h('h2', null, 'Participantes'), crowdBox]); }
    function ask(id) { asked = id; people(); }
    fill(crowdBox, others.length ? others.map(function (p) { return h('div', null, h('div.kick', null, ART.who(p, p.on ? 'idle' : 'sleep'), h('span', null, p.name + (p.on ? '' : ', sin conexión')), asked === p.id ? null : h('button', { 'aria-label': 'Sacar a ' + p.name, onclick: function () { ask(p.id); } }, 'Sacar')),
      asked === p.id ? h('div.outs', null, h('p', null, '¿Sacar a ' + p.name + '?' + (room.phase === 'game' ? ' El juego sigue sin contar con sus puntos.' : '')), h('button.alt', { onclick: function () { asked = null; cmd('kick', { id: p.id }); } }, 'Sacar, puede volver'), h('button.alt', { onclick: function () { asked = null; cmd('kick', { id: p.id, ban: 1 }); } }, 'Sacar y no dejar volver'), h('button.alt', { onclick: function () { ask(null); } }, 'Cancelar')) : null); }) : h('p.help', null, 'No hay nadie más en la sala.'),
      room.barred ? h('div', null, h('h3', null, 'No pueden volver'), room.barred.map(function (b) { return h('div.kick', null, h('span'), h('span', null, b.name), h('button', { onclick: function () { cmd('pardon', { id: b.id }); } }, 'Dejar volver')); })) : null, h('button.main', { onclick: shut }, 'Listo'));
    if (again) tray.firstChild.scrollTop = at;
  }
  /** La ficha: cómo se juega y un botón enorme. */
  function show1(g, luck) {
    cmd('select', { game: g.id }); var few = g.min - crowd(), done = (room.played || []).indexOf(g.id) >= 0; setup = null;
    sheet('info', [h('div.cover', { style: { '--c': g.color } }, ART.icon(g.id), h('div', null, h('small', null, g.tag + (g.max === 2 ? '. Solo para dos' : g.min > 1 ? '. Desde ' + g.min + ' personas' : '. Para cualquiera') + (done ? '. Ya jugado' : '')), h('h2', null, g.name))),
      h('p.lead', null, g.pitch), h('ol', null, g.how.map(function (t, i) { return h('li', null, h('b', null, i + 1), h('span', null, t)); })),
      g.tag === 'Música' && g.id !== 'pulse' && g.id !== 'hum' ? songCard() : null, h('button.main', { disabled: few > 0, onclick: function () { shut(); cmd('start'); } }, few > 0 ? (few === 1 ? 'Falta una persona' : 'Faltan ' + few + ' personas') : 'Jugar'), h('button.alt', { onclick: luck ? surprise : shut }, luck ? 'Otro' : 'Ver más juegos')]);
  }
  /** Uno al azar que se pueda jugar ya y, si es posible, que no haya salido. */
  function surprise() {
    var n = crowd(), ok = games.filter(function (g) { return g.min <= n && fits(g) && !shutId(g.id) && g.id !== room.selected && (!room.opts.kids || g.kids); }), l = ok.filter(function (g) { return room.played.indexOf(g.id) < 0; });
    l = l.length ? l : ok; if (l.length) show1(l[Math.floor(Math.random() * l.length)], true); buzz(20);
  }
  function settings() {
    var at = setup && tray ? tray.firstChild.scrollTop : 0, o = room.opts, others = room.players.filter(function (p) { return p.id !== session.id; });
    var seg = function (label, key, l) { return h('div', null, h('h3', null, label), h('div.seg', { role: 'group', 'aria-label': label }, l.map(function (t, i) { return h('button' + (o[key] === i ? '.on' : ''), { 'aria-pressed': o[key] === i, onclick: function () { var x = {}; x[key] = i; cmd('opts', x); } }, t); }))); };
    var sw = function (key, name, what) { return h('button.opt' + (o[key] ? '.on' : ''), { role: 'switch', 'aria-checked': !!o[key], onclick: function () { var x = {}; x[key] = !o[key]; cmd('opts', x); } }, h('span', null, h('b', null, name), what), h('i.sw')); };
    var again = !!(setup && tray); var kids = [h('h2', null, 'Ajustes de la partida'), seg('Duración', 'len', ['Corta', 'Normal', 'Larga']), seg('Sonido de la tele', 'sound', ['Nada', 'Sin música', 'Todo']),
      h('div', null, sw('kids', 'Modo peques', 'Más fácil y más tranquilo'), sw('host', 'Presentador', 'Comenta la partida y os pica por vuestro nombre'), sw('items', 'Jugarretas', 'Robos, hielo y tinta para quien puntúa mucho o va por detrás'), sw('extra', 'Rondas sorpresa', 'Entre juegos: regalar, robar o jugarse las estrellas'), sw('lite', 'Tele ligera', 'Menos adornos en la tele, por si va a tirones. Normalmente se ajusta sola'), h('button.opt' + (o.season === 'off' ? '' : '.on'), { role: 'switch', 'aria-checked': o.season !== 'off', onclick: function () { if (cat === 'season') { cat = null; homeAt = 0; } cmd('opts', { season: o.season === 'off' ? 'auto' : 'off' }); } }, h('span', null, h('b', null, 'Ambiente de temporada'), 'La tele se decora según la época del año'), h('i.sw')), h('button.opt', { onclick: function () { setup = null; openSongs(); } }, h('span', null, h('b', null, 'Qué música suena'), o.tune || 'De todo. Elige época, país o estilo'), h('i.go')), h('button.opt', { onclick: function () { setup = null; openClips(); } }, h('span', null, h('b', null, 'YouTube y SoundCloud'), 'Ya hay más de mil canciones. Añade las tuyas'), h('i.go'))),
      others.length ? h('div', null, h('h3', null, 'Jugadores'), h('button.alt', { onclick: people }, 'Ver y sacar participantes'), h('button.alt', { onclick: function () { cmd('reset'); } }, 'Poner las estrellas a cero')) : null, h('button.main', { onclick: shut }, 'Listo')];
    if (again) fill(tray.firstChild, kids); else sheet('setup', kids); setup = true; tray.firstChild.scrollTop = at;
  }
  if (location.hash === '#instalar') { history.replaceState(null, '', location.pathname); if (APPLE && !HOMED) setTimeout(install, 300); }
  if (!session) home(); // la entrada se ve aunque aún no haya conexión
})();
