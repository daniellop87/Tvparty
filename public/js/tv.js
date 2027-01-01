(function () {
  'use strict';
  var briefed = false; // lo último fue la explicación: si se salta, el presentador se calla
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
      else if (m.t === 'games') { if (info) info.games = m.games; }
      else if (m.t === 'hello') { info = m; score = m.score || {}; pin = null; told = false; TP.store.set('tv', m.token); tell(); }
      else if (m.t === 'room') { var was = room; room = m; TP.TEAMS = m.names || ['Sol', 'Luna']; onRoom(was); }
      else if (m.t === 'view') show(m.v);
      else if (m.t === 'rt') { if (m.k === 'done') { done = m.ids; SFX.play('done'); drawBars(); if (current && current.done) current.done(done); } else if (m.k === 'timer') { if (view && top.querySelector('.clock')) { view.timer = m.timer; tick(view, top.querySelector('.clock'), top.querySelector('.line i')); } } else if (current && current.rt) current.rt(m); }
      else if (m.t === 'throw') toss(m);
      else if (m.t === 'item') item(m);
      else if (m.t === 'score') { score = m.score; var a = airing !== null || last ? last : null; airing = null; if (a) air(a[0], a[1]); }
      else if (m.t === 'reel') trial(m);
      else if (m.t === 'cheer') showoff(m.id);
      else if (m.t === 'unlock') catwalk(m.news);
      else if (m.t === 'say') hostSays(m);
      else if (m.t === 'shut') { var sg = game(m.game); SFX.play('bad'); drop(h('div.paywall', null, h('div', null, ART.icon(sg.id), ART.icon('lock'), h('h2', null, sg.name + ' es de pago'), h('p', null, m.sell ? 'Con un pase se abre para todo el salón.' : 'Se abre con una cuenta de Sofarra.'), m.who ? h('p.whom', null, m.who + ', mira tu móvil') : null)), 5200); }
      else if (m.t === 'toast' || m.t === 'err') TP.toast(m.m, m.ms);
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
  /** Las figuras del fondo van a la deriva, cada una a su aire. Sus vaivenes tardan tiempos que nunca encajan entre sí: ni se paran, ni dan la vuelta, ni se repiten. */
  (function () {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var W = [0.0731, 0.0457, 0.0283], last = 0, l = Array.prototype.map.call(deco.children, function (e, i) { var f = [], k; for (k = 0; k < 9; k++) f.push([W[k % 3] * (0.75 + Math.random() * 0.5) * (1 + i * 0.07), Math.random() * 6.283]); return { e: e, f: f, far: e.offsetWidth ? Math.max(3, 9 - i % 3 * 2) : 6, spin: (i % 2 ? -1 : 1) * (0.5 + Math.random() * 0.5) }; });
    function sum(f, at, t) { return Math.sin(f[at][0] * 6.283 * t + f[at][1]) * 0.5 + Math.sin(f[at + 1][0] * 6.283 * t + f[at + 1][1]) * 0.3 + Math.sin(f[at + 2][0] * 6.283 * t + f[at + 2][1]) * 0.2; }
    function go(now) { if (GEAR.n) return; requestAnimationFrame(go); if (now - last < 30) return; last = now; var t = now / 1000; l.forEach(function (s) { s.e.style.transform = 'translate(' + (sum(s.f, 0, t) * s.far).toFixed(3) + 'rem,' + (sum(s.f, 3, t) * s.far * 0.8).toFixed(3) + 'rem) rotate(' + (t * s.spin + sum(s.f, 6, t) * 14).toFixed(2) + 'deg)'; }); }
    GEAR.on(function (g) { if (!g) requestAnimationFrame(go); });
  })();

  // ---------- el presentador ----------
  var hostEl = $('host'), shout = h('p'); fill(hostEl, HOST.el, shout);
  function hostSays(m) {
    SFX.speak(m, function (loud) {
      // Al pasar lista, cada cual da un salto cuando le nombran.
      if (m.ids) m.ids.forEach(function (id, i) { setTimeout(function () { var e = TV.seat(id); if (!e) return; ART.feel(id, 'wow', 1600); FX.restart(e, 'hopp'); FX.burst(e, { n: 16, colors: [P(id).color, '#fff', ART.INK], v: 42 }); }, 1700 + i * 950); });
      shout.className = m.text.length > 62 ? 'long' : ''; shout.textContent = m.quiet ? '' : m.text; HOST.feel(m.mood); HOST.talk(m.text);
      // A quien nombra lo mira, y esa persona se da por aludida.
      var seat = m.to && TV.seat(m.to); if (seat) { HOST.glance(seat.getBoundingClientRect()); ART.feel(m.to, { laugh: 'nervous', sad: 'sad', clap: 'happy', joy: 'happy', shock: 'wow' }[m.mood] || 'wow', 2000); } else HOST.roam();
      hostEl.className = 'on' + (m.quiet ? ' quiet' : ''); if (m.quiet && !loud) hostEl.className = ''; hostEl.classList.toggle('hatted', !!room.season);
    }, function () { HOST.hush(); hostEl.className = ''; });
  }

  // ---------- lanzamientos entre jugadores ----------
  var quick = {}, flying = 0, HIT = { tomato: 'splat', pie: 'splat', slipper: 'smack', hen: 'cluck', kiss: 'kiss', sardine: 'smack', bucket: 'splash', rose: 'star' };
  var JUICE = { tomato: ['#F0483E', '#B92B23', '#FF8F7D', '#FFD98A'], pie: ['#FFF6E8', '#E8CFA6', '#D98E4A', '#F0483E'], hen: ['#fff', '#FFC91F', '#fff', '#D9DEE8'], bucket: ['#58B4FF', '#2B7FCB', '#CFE9FF'], slipper: ['#FFC91F', '#fff', '#15151F'], sardine: ['#8FB4D6', '#E6F0F8', '#fff'], kiss: ['#FF3D7F', '#FF9BC0', '#fff'], rose: ['#FF3D6E', '#FF9BB4', '#2FBF71'] };
  var NICE = { kiss: 1, rose: 1 }, combo = {};
  /** El dibujo más grande y visible de ese jugador en la pantalla. */
  function spot(id) {
    var best = null, area = 0;
    Array.prototype.forEach.call(document.querySelectorAll('[data-p="' + id + '"]'), function (e) { var b = e.getBoundingClientRect(), a = b.width * b.height; if (a > area && b.right > 0 && b.left < innerWidth && b.top < innerHeight && b.bottom > 0) { best = e; area = a; } });
    return best;
  }
  /** Si esa persona no está a la vista (hay pantallas sin fila de jugadores), asoma por abajo para recibir lo suyo. */
  function peek(id) {
    var e = id && spot(id); if (e || !id || !room.players.some(function (p) { return p.id === id; })) return e;
    var box = document.getElementById('peek') || document.body.appendChild(h('div', { id: 'peek' })), w = ART.who(P(id), 'wow'), d = h('div', null, tag(id, w), h('b', null, P(id).name)); box.appendChild(d); setTimeout(function () { if (d.parentNode) box.removeChild(d); }, 4200); return w;
  }
  function drop(e, ms) { document.body.appendChild(e); setTimeout(function () { if (e.parentNode) document.body.removeChild(e); }, ms); }
  /** Vuela, crece al acercarse a la pantalla, gira y deja estela; al llegar aplasta, salpica y mancha. */
  function toss(m) {
    // Con muchas a la vez solo vuelan unas pocas: el resto da en el blanco sin viaje.
    if (flying >= [8, 4, 2][GEAR.n]) { var hit = Date.now(); if (hit - (quick[m.to] || 0) > 350) { quick[m.to] = hit; if (m.to) ART.react(m.to, m.k, false); } return; }
    var a = m.sky ? null : peek(m.from), b = peek(m.to), ar = a && a.getBoundingClientRect(), br = b && b.getBoundingClientRect(), rem = parseFloat(document.documentElement.style.fontSize), z = 6.5 * rem, k = m.k;
    var x0 = ar ? ar.left + ar.width / 2 : innerWidth * Math.random(), y0 = ar ? ar.top + ar.height / 2 : -z, x1 = br ? br.left + br.width / 2 : innerWidth / 2, y1 = br ? br.top + br.height / 2 : innerHeight * 0.4;
    var e = ART.icon(k, 'toss'), t0 = null, up = m.sky ? 0 : 13 * rem + Math.abs(x1 - x0) * 0.2, lap = m.sky ? 420 + Math.random() * 260 : 720, spin = (x1 > x0 ? 1 : -1) * (k === 'rose' || k === 'kiss' ? 90 : 620), puff = 0; e.style.width = e.style.height = z + 'px'; document.body.appendChild(e); flying++; if (!m.sky) SFX.play('whoosh'); if (!m.sky && m.from) ART.feel(m.from, NICE[k] ? 'wink' : 'evil', 1700);
    if (a && !m.sky) { a.classList.remove('hurl'); void a.offsetWidth; a.classList.add('hurl'); }
    requestAnimationFrame(function step(t) {
      t0 = t0 || t; var f = Math.min(1, (t - t0) / lap), x = x0 + (x1 - x0) * f, y = y0 + (y1 - y0) * (m.sky ? f * f : f) - Math.sin(f * Math.PI) * up, s = 0.75 + Math.sin(f * Math.PI) * (m.sky ? 0.2 : 0.95);
      e.style.transform = 'translate(' + (x - z / 2) + 'px,' + (y - z / 2) + 'px) rotate(' + f * spin + 'deg) scale(' + s + ')';
      if (!GEAR.n && t - puff > 45 && f < 0.95) { puff = t; FX.burst({ x: x, y: y }, { n: 2, v: 6, colors: JUICE[k], s: 0.7, d: 0.5, g: 30 }); }
      if (f < 1) return requestAnimationFrame(step);
      document.body.removeChild(e); flying--; land(k, m.to, x1, y1, br, x1 - x0, rem, m.sky);
    });
  }
  function land(k, id, x, y, br, dir, rem, sky) {
    var b = spot(id), now = Date.now(), c = combo[id] = combo[id] && now - combo[id].at < 3500 ? { at: now, n: combo[id].n + 1 } : { at: now, n: 1 }, nice = NICE[k], big = Math.min(1.7, 1 + (c.n - 1) * 0.14);
    SFX.play(HIT[k]); FX.burst({ x: x, y: y }, { n: nice ? 16 : 30, v: nice ? 26 : 54, colors: JUICE[k], g: nice ? 12 : 90, s: 1.05 }); if (!nice) { FX.burst({ x: x, y: y }, { n: 12, a: dir > 0 ? 0 : Math.PI, spread: 0.7, v: 80, colors: JUICE[k] }); FX.ring({ x: x, y: y }, JUICE[k][0], 9 * big); }
    var w = Math.min(13 * rem, Math.max(6 * rem, br ? br.width * 1.35 : 0) * big), s = ART.blot(k, 'mess ' + k); s.style.width = s.style.height = w + 'px'; s.style.left = x - w / 2 + (Math.random() - 0.5) * rem * 1.6 + 'px'; s.style.top = y - w / 2 + (Math.random() - 0.5) * rem * 1.4 + 'px'; s.style.setProperty('--r', Math.random() * 50 - 25 + 'deg'); if (GEAR.n < 2) drop(s, nice ? 1100 : 750); // el golpe es un instante: la mancha se la queda puesta el personaje
    if (b) { var cls = nice ? 'blushy' : 'ouch'; b.classList.remove('ouch', 'blushy'); b.style.setProperty('--k1', (dir > 0 ? 1 : -1)); void b.offsetWidth; b.classList.add(cls); }
    if (c.n > 1 && !nice && !sky) { var h1 = h('b.combo', { style: { left: x + 'px', top: y - w / 2 + 'px' } }, 'x' + c.n); drop(h1, 900); }
    ART.react(id, k, c.n > 3);
    if (c.n >= 3 && !nice) FX.quake(c.n >= 6);
    if (!nice && ART_GLASS[k] && !sky && (c.n % 4 === 0 || Math.random() < 0.12)) glass(k);
  }
  var ART_GLASS = { tomato: 1, pie: 1, hen: 1, bucket: 1 };
  /** De vez en cuando uno se escapa y da en el cristal de la tele. */
  function glass(k) { if (GEAR.n > 1 || document.querySelector('.glass')) return; if (view && view.timer && need.length) return; /* nunca encima de una pregunta abierta */ var g = ART.blot(k, 'glass'); g.style.left = 12 + Math.random() * 55 + '%'; g.style.top = 8 + Math.random() * 35 + '%'; drop(g, 2600); SFX.play('splat'); FX.quake(true); }

  // ---------- botín ----------
  /** Un paquete que cae en paracaídas hasta quien lo recibe, y se abre. */
  function gift(id, k, late) {
    setTimeout(function () {
      var to = TV.seat(id) || spot(id), p = FX.at(to), rem = parseFloat(document.documentElement.style.fontSize); if (!p) return;
      var e = h('div.crate', { style: { left: p.x + 'px', top: p.y - 2.6 * rem + 'px' } }, ART.icon('gift')); drop(e, 3000); SFX.play('whoosh');
      setTimeout(function () { SFX.play('star'); fill(e, ART.icon(k, 'loot')); FX.burst(e, { n: 30, v: 48 }); FX.ring(e, '#FFC91F', 10); FX.restart(to, 'hopp'); }, 1150);
    }, late);
  }
  var queue = [], telling = false;
  /** El aviso va en la cabecera, sin tapar la pregunta, y si llegan varios esperan su turno. */
  function tell2(m) {
    if (m) { if (queue.length < 3) queue.push(m); if (telling) return; } m = queue.shift(); if (!m) { telling = false; return; } telling = true; var from = m.blocked ? m.to : m.from;
    drop(h('div.heist2' + (m.blocked ? '.no' : ''), null, ART.who(P(from), m.blocked ? 'smug' : 'evil'), ART.icon(m.blocked ? 'shield' : m.k === 'doubled' ? 'double' : m.k), h('b', null, m.text), m.n ? h('strong', null, m.n) : null), 2900); setTimeout(function () { tell2(); }, 2950);
  }
  /** Alguien celebra desde su móvil: baila donde se le vea, o asoma por abajo. */
  function showoff(id) { var e = peek(id); if (!e) return; e = e.who ? e : e.querySelector('.who'); if (!e) return; ART.dance(e); FX.burst(e, { n: 16, colors: [P(id).color, '#fff', '#FFC91F'], v: 34 }); SFX.play('pop'); }
  /** Desfile: cada cual enseña lo que acaba de ganar, ya puesto. */
  function catwalk(news) {
    if (!news || !news.length) return; SFX.play('win');
    var KEY = { a: 'avatar', w: 'wear', s: 'skin', c: 'cheer' }, e = h('div.catwalk' + (news.length > 5 ? '.many' : ''), null, h('small', null, 'Vestuario nuevo'), h('div', null, news.map(function (n, i) { var x = n.list[n.list.length - 1], p = Object.assign({}, P(n.id), { hat: null, id: null }); p[KEY[x.id[0]]] = +x.id.slice(1); return h('div', { style: { animationDelay: 0.25 + i * 0.16 + 's', '--c': p.color } }, ART.who(p, ['starry', 'proud', 'party', 'cool'][i % 4]), h('b', null, P(n.id).name), h('span', null, x.name)); })));
    drop(e, 5600); setTimeout(function () { Array.prototype.forEach.call(e.querySelectorAll('.who'), function (w, i) { ART.dance(w, w.who.p.cheer, true); }); }, 1100);
  }
  function item(m) {
    if (current && current.live) setTimeout(function () { if (current && current.live) current.live(); }, 900);
    var a = peek(m.from), b = peek(m.to), rem = parseFloat(document.documentElement.style.fontSize), i, coins = m.k === 'steal' || m.k === 'robin';
    tell2(m);
    if (m.blocked) { SFX.play('freeze'); if (b) { var s = ART.icon('shield', 'guard'), q = b.getBoundingClientRect(); s.style.left = q.left + q.width / 2 + 'px'; s.style.top = q.top + q.height / 2 + 'px'; drop(s, 1500); FX.ring(b, '#4C9BFF', 16); } FX.quake(); }
    var src = m.blocked ? a : b, dst = m.blocked ? b : a, sad = m.blocked ? m.from : m.to, glad = m.blocked ? m.to : m.from, own = { shield: 'smug', double: 'happy', doubled: 'laugh', storm: 'evil' }[m.k];
    if (own) ART.feel(m.from, own, 3000); else { if (sad) ART.feel(sad, { ice: 'cold', ink: 'yuck' }[m.k] || 'cry', 4500); if (glad) ART.feel(glad, m.blocked ? 'smug' : 'evil', 3500); if (m.k === 'robin') m.hits.forEach(function (id) { ART.feel(id, 'happy', 3000); }); }
    if ((m.k === 'steal' || m.k === 'robin') && m.n) { ART.mark(sad, 'robbed'); ART.mark(glad, 'thief'); } else if (m.k === 'ice' || m.k === 'ink') ART.mark(sad, m.k); else if (m.k === 'storm') ART.mark(m.from, 'brolly');
    if (m.k === 'steal' && m.n) { SFX.play('evil'); for (i = 0; i < 9; i++) FX.fly(src, dst, i % 2 ? '#FFC91F' : '#FFB000', i === 8 ? function () { FX.burst(dst, { n: 20, colors: ['#FFC91F', '#fff'] }); SFX.play('star'); } : null, 0.25 + i * 0.07); FX.restart(src, 'ouch'); }
    if (coins && m.hits.length) { SFX.play('evil'); m.hits.forEach(function (id, j) { for (var c = 0; c < 3; c++) FX.fly(b, spot(id), '#FFC91F', null, 0.25 + j * 0.08 + c * 0.06); }); FX.restart(b, 'ouch'); }
    if (m.k === 'storm') { SFX.play('drum'); m.hits.forEach(function (id, j) { for (var c = 0; c < (GEAR.n ? 1 : 3); c++) setTimeout(function () { toss({ sky: 1, to: id, k: 'tomato' }); }, 350 + j * 90 + c * 420 + Math.random() * 160); }); setTimeout(function () { glass('tomato'); }, 1500); }
    if ((m.k === 'ice' || m.k === 'ink') && dst) { SFX.play(m.k === 'ice' ? 'freeze' : 'splat'); FX.fly(m.blocked ? b : a, src, m.k === 'ice' ? '#8FD6FF' : '#1B1B2B', function () { FX.burst(src, { n: 30, colors: m.k === 'ice' ? ['#8FD6FF', '#fff', '#CDEBFF'] : ['#1B1B2B', '#5A5A78'], v: 44 }); FX.restart(src, 'ouch'); }); }
    if (m.k === 'shield' || m.k === 'double' || m.k === 'doubled') { SFX.play(m.k === 'doubled' ? 'goal' : 'star'); FX.ring(a, m.k === 'shield' ? '#4C9BFF' : '#FFC91F', 14); FX.burst(a, { n: m.k === 'doubled' ? 60 : 22, colors: m.k === 'shield' ? ['#4C9BFF', '#CFE6FF', '#fff'] : ['#FFC91F', '#fff', '#FFB000'], v: 50 }); }
  }
  /** «Gana el equipo Sol», «Ganan las chicas» o «Ganan Ana y Leo». */
  function wins(t) { var n = TP.TEAMS[t]; return n === ['Sol', 'Luna'][t] ? 'Gana el equipo ' + n : 'Ganan ' + (n === 'Chicas' ? 'las chicas' : n === 'Chicos' ? 'los chicos' : n); }
  // ---------- la música elegida en Administración ----------
  var score = {}, turns = {}, airing = null, last = null;
  /** Pone lo elegido para el primer momento que tenga algo; si no hay nada, la canción de siempre. Con varias, van por turnos. */
  function air(places, usual, skip) {
    last = [places, usual];
    var k = places.filter(function (p) { return score[p]; })[0], s = k && score[k]; if (!s) { airing = null; return SFX.music(usual); } if (s.off) { airing = k; return SFX.music(null); }
    if (airing === k && !skip) return; if (skip > s.l.length) { airing = null; return SFX.music(usual); }
    airing = k; var i = turns[k] = turns[k] == null ? 0 : (turns[k] + 1) % s.l.length, x = s.l[i], again = function () { air(places, usual, 1); }; if (x.t) return SFX.music(x.t);
    SFX.music(k + ':' + i + ':' + (turns.n = (turns.n || 0) + 1), { u: x.u, v: s.v, next: s.l.length > 1 ? again : null, fail: function () { air(places, usual, (skip || 1) + 1); } });
  }
  /** Prueba de YouTube pedida desde Administración: un vídeo a la vista y, al lado, lo que va contestando. */
  function trial(m) {
    var d = KIT.tube({ id: m.id, at: 40, title: m.title }), log = h('p.by'), head = h('h1', null, 'Probando YouTube'), box = h('div.trial', null, h('div.onair', null, d.el, h('div.side3', null, h('p.kicker', null, 'Prueba de vídeo'), head, log))), t0 = Date.now(), seen = 0; SFX.music(null); document.body.appendChild(box);
    var iv = setInterval(function () { var l = d.log(); log.textContent = l.slice(-3).join(' · '); if (d.going() && !seen) { seen = Date.now(); head.textContent = '¡Funciona!'; } if (seen ? Date.now() - seen > 12000 : Date.now() - t0 > 36000 || d.over()) { if (!seen && !d.over()) TV.dud(m.id, 'parado', l); clearInterval(iv); head.textContent = seen ? head.textContent : 'No ha podido ser'; setTimeout(function () { d.stop(); document.body.removeChild(box); if (last) { airing = null; air(last[0], last[1]); } }, seen ? 0 : 4000); } }, 300);
  }
  window.TV = { air: air, pos: function (id, at, dur) { link.send({ t: 'pos', id: id, at: at, dur: dur }); }, wins: wins, dud: function (id, code, log) { link.send({ t: 'dud', id: id, code: code, log: log, ua: navigator.userAgent }); }, stuck: function (id, log) { link.send({ t: 'stuck', id: id, code: 'parado', log: log, ua: navigator.userAgent }); }, roll: function (id, log) { link.send({ t: 'roll', id: id, log: log, ua: navigator.userAgent }); }, P: P, game: game, flood: flood,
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
    setTimeout(mood); if (room.phase === 'lobby') { view = null; if (!was || was.phase !== 'lobby') waits++; TV.air(['lobby'], ['lobby3', 'lobby', 'lobby2'][waits % 3]); SFX.hurry(1); if (was && was.phase !== 'lobby') SFX.hush(); drawLobby(); } else if (was && was.phase === 'lobby') SFX.play('start');
    GEAR.force(room.opts.lite === true); drawBars();
    fresh.forEach(function (p) { var e = TV.seat(p.id); FX.ring(e, p.color, 12); FX.burst(e, { n: 34, colors: [p.color, '#fff', ART.INK], v: 52 }); });
    if (was && was.phase === 'game' && room.phase === 'game') room.players.forEach(function (p) { var o = was.players.filter(function (x) { return x.id === p.id; })[0], n = o && Number(p.score) - Number(o.score), e = n >= 50 && bars.querySelector('[data-p="' + p.id + '"]'); if (e) { FX.gain(e, n); ART.feel(p.id, n >= 500 ? 'laugh' : 'happy', 2600); } });
  }
  function clear() { if (current && current.stop) current.stop(); current = null; if (stopTimer) stopTimer(); stopTimer = null; }

  /** El reloj: con vídeo no arranca hasta que suena. */
  function tick(v, clock, bar) {
    if (stopTimer) stopTimer(); stopTimer = TP.countdown(v.timer, function (f, s, changed) {
      bar.style.transform = 'scaleX(' + f + ')'; clock.textContent = s;
      top.className = s <= 5 ? 'hurry' : ''; app.classList.toggle('alarm', s <= 5 && s > 0);
      if (changed && s === 10 && v.timer) SFX.hurry(1.12);
      if (changed && s <= 5 && s > 0) SFX.play('tick');
    });
  }
  var shownType = '';
  /** Entre juego y juego, la época: cae nieve, confeti o lo que toque. Jugando, nada que distraiga. */
  function mood() { if (!room) return; SEASON.dress(room.season, room.phase === 'lobby' || view && (view.type in MOMENT || view.type === 'board'), true); hostEl.classList.toggle('hatted', !!room.season); }
  function show(v) {
    var same = view && current && current.stay && v.type === view.type && current.stay(v), kept = current; if (same) { if (stopTimer) stopTimer(); stopTimer = null; } else clear(); view = v; need = v.need || []; done = v.done || []; risen = {};
    var g = game(v.game), clock = null, bar = null;
    app.className = 'play t-' + v.type + (v.type === 'intro' && v.page === 2 ? ' points' + (room.opts.host && room.opts.sound ? ' told' : '') : ''); app.style.setProperty('--a', g.color); app.style.setProperty('--p', '#ECEEF2');
    flood(null);
    bar = v.timer || v.track || v.type === 'clip' || v.type === 'karaoke' ? h('i') : null; if (bar) clock = h('b.clock');
    fill(top, h('div.line', null, bar), v.type === 'between' ? h('b.gname.next', null, 'Después: ' + g.name) : ART.icon(g.id), v.type === 'between' ? null : h('b.gname', null, g.name), v.round ? rounds(v.round) : null, h('span.space'), clock, h('span.mini', null, info.code));
    if (!same) fill(scene);
    if (v.type !== shownType) { scene.classList.remove('enter'); void scene.offsetWidth; scene.classList.add('enter'); shownType = v.type; }
    current = same ? kept : (SCENES[v.type] || SCENES.big)(v, scene) || {}; mood();
    top.className = ''; if (v.timer) tick(v, clock, bar);
    drawBars(); sound(v);
    // Quien acierta lo celebra y quien falla pone cara larga.
    if (v.reveal && v.reveal.picks && v.reveal.correct && v.reveal.correct.length) Object.keys(v.reveal.picks).forEach(function (o) { v.reveal.picks[o].forEach(function (id) { ART.feel(id, v.reveal.correct.indexOf(isNaN(o) ? o : v.reveal.correct.indexOf(+o) >= 0 ? +o : o) >= 0 ? 'happy' : 'sad', 3200); }); });
    if (v.gifts) v.gifts.forEach(function (g, i) { gift(g.id, g.k, 1500 + i * 700); });
  }
  // ---------- banda sonora ----------
  // Cada juego trae su canción (tunes.js) y cada momento la suya. Donde hay que escuchar o contar por dentro, silencio.
  var SILENT = { stop: 1, memory: 1, grapes: 1 }, MOMENT = { between: 'market', heist: 'market', session: 'ranking', awards: 'gala', final: 'final' }, waits = 0;
  function sound(v) {
    var g = game(v.game), key = MOMENT[v.type] || (v.type !== 'intro' && (g.id in SILENT || g.tag === 'Música') ? null : g.id);
    if (v.type in MOMENT) TV.air([v.type === 'between' || v.type === 'heist' ? 'market' : v.type === 'session' ? 'ranking' : v.type === 'awards' ? 'gala' : 'final'], key); else TV.air((v.type === 'intro' ? ['intro'] : v.type === 'board' ? ['board'] : []).concat(g.id in SILENT || g.tag === 'Música' ? [] : ['g:' + g.id, 'games']), key); SFX.hurry(1); SFX.calm(!MOMENT[v.type] && (v.reveal || v.type === 'board')); // al dar la respuesta baja, y vuelve con la siguiente
    if (v.type === 'intro' || briefed || v.type === 'pulse' && v.state === 'play' || v.type === 'listen' && !v.reveal || v.hush && v.track && v.type !== 'bingo') SFX.hush(); briefed = v.type === 'intro'; // cuando hay que escuchar, nadie habla
    if (v.type === 'awards' || v.type === 'final') SFX.flush(); // lo que quedaba por decir ya es viejo
  }
  function rounds(r) { var l = []; for (var i = 1; i <= r[1]; i++) l.push(h('i' + (i < r[0] ? '.past' : i === r[0] ? '.now' : ''))); return h('span.rounds', { 'aria-label': 'Ronda ' + r[0] + ' de ' + r[1] }, l); }

  function tag(id, e) { e.setAttribute('data-p', id); return e; }
  // ---------- la fila de jugadores ----------
  /** Quien manda va de sobrado; quien va detrás, mohíno. */
  function temper(p, list) {
    var all = list.map(function (x) { return Number(x.score) || 0; }), hi = Math.max.apply(null, all), lo = Math.min.apply(null, all), mine = Number(p.score) || 0;
    return hi === lo ? 'idle' : mine === hi ? (room.phase === 'final' ? 'happy' : 'smug') : mine === lo && list.length > 2 ? 'sad' : 'idle';
  }
  /** Lo que ha tardado quien ha acertado; en dorado, quien lo hizo antes. */
  function swift(id) { var l = room.phase === 'game' && view && view.swift || [], x = l.filter(function (q) { return q.id === id; })[0]; return x ? h('span.swf' + (l[0] === x && l.length > 1 ? '.one' : ''), null, x.s + ' s') : null; }
  /** Solo se rehace quien ha cambiado: dibujar a diez personajes por cada punto que suma alguien dejaba sin aire a la tele. */
  var seats = {};
  function drawBars() {
    if (!room || !info) return;
    var lobby = room.phase === 'lobby', list = lobby ? room.players : room.players.filter(function (p) { return !p.gone && (!room.playing || room.playing.indexOf(p.id) >= 0); });
    var crews = lobby && room.crews, group = {}; if (crews) { crews.list.forEach(function (c, i) { c.ids.forEach(function (id) { group[id] = i; }); }); list = list.slice().sort(function (a, b) { return (a.id in group ? group[a.id] : 99) - (b.id in group ? group[b.id] : 99); }); }
    var out = list.map(function (p, i) {
      var asked = need.length && view, up = asked && done.indexOf(p.id) >= 0, wait = asked && need.indexOf(p.id) >= 0 && !up, fresh = up && !risen[p.id];
      if (up) risen[p.id] = 1;
      var note = !p.on ? 'sin conexión' : lobby || room.phase === 'final' ? (p.stars ? p.stars + (p.stars === 1 ? ' estrella' : ' estrellas') : p.id === room.vip ? 'elige el juego' : 'dentro') : String(p.score), g1 = group[p.id], mate = crews && room.opts.mode === 'pairs' && p.mate && P(p.mate);
      if (crews && p.on) note = room.opts.mode === 'sexes' ? ['Chicas', 'Chicos'][g1] || 'elige bando' : mate ? 'con ' + mate.name : 'busca pareja';
      var cls = 'pl' + (up ? ' up' : '') + (fresh ? ' fresh' : '') + (wait ? ' wait' : '') + (p.on ? '' : ' off') + (lobby && p.id === room.vip ? ' vip' : '') + (crews ? (g1 == null ? ' loose' : ' g' + g1 % 5) + (i && g1 !== group[list[i - 1].id] ? ' cut' : '') : '');
      var mood = !p.on ? 'sleep' : up ? 'happy' : lobby ? 'smile' : wait ? 'think' : temper(p, list), key = [p.avatar, p.color, p.wear, p.skin, p.cheer, p.hat, p.fx, mood, !!wait].join('|'), old = seats[p.id], face;
      if (old && old.key === key && old.el.parentNode === bars) { face = old.face; face.who.p = p; } else face = tag(p.id, ART.who(p, mood, '', wait ? [0, -1] : null));
      var sw = swift(p.id), rest = [p.bag && !lobby ? p.bag : 0, sw ? sw.className + sw.textContent : 0, p.name, note].join('|');
      if (old && face === old.face) { if (old.rest !== rest) { old.rest = rest; fill(old.el, face, p.bag && !lobby ? h('span.sack', null, p.bag) : null, sw, h('b', null, p.name), h('small', null, note)); } if (old.el.className !== cls) old.el.className = cls; return old.el; }
      var el = h('div', { className: cls }, face, p.bag && !lobby ? h('span.sack', null, p.bag) : null, sw, h('b', null, p.name), h('small', null, note)); seats[p.id] = { key: key, rest: rest, face: face, el: el }; return el;
    });
    if (lobby) for (var i = list.length; i < info.max; i++) out.push(h('div.pl.free', null, h('i')));
    // Cada uno a su sitio sin tocar a quien ya está donde debe.
    out.forEach(function (e, i) { if (bars.children[i] !== e) bars.insertBefore(e, bars.children[i] || null); }); while (bars.children.length > out.length) bars.removeChild(bars.lastChild);
  }

  // ---------- vestíbulo ----------
  /** La modalidad y cómo va la noche, en una línea. */
  function mode(n) {
    var c = room.crews && room.crews.list, m = room.opts.mode; if (m === 'sexes') return c[0].wins + c[1].wins ? 'Chicas ' + c[0].wins + ' – ' + c[1].wins + ' Chicos' : 'Chicas contra chicos';
    if (m === 'pairs') { var top = c.slice().sort(function (a, b) { return b.wins - a.wins; })[0]; return top && top.wins ? 'En cabeza, ' + top.name + ' (' + top.wins + ')' : 'Parejas contra parejas'; }
    var l = room.players.filter(function (p) { return p.on; }); return n === 2 && room.duo && room.duo[l[0].id] + room.duo[l[1].id] ? l[0].name + ' ' + room.duo[l[0].id] + ' – ' + room.duo[l[1].id] + ' ' + l[1].name : 'En pareja';
  }
  function fits(g, n) { var m = room.opts.mode; return g.min <= n && !(g.max && n > g.max) && !(g.duo && m !== 'duo') && !(g.pair && m === 'sexes'); }
  var lastSel = null;
  /** Lo que se está mirando en el móvil de quien manda. */
  function within(x) { var b = room.browse; return !b || (b === 'season' ? room.season && room.season.list.indexOf(x.id) >= 0 : b === 'new' ? x.fresh : b === 'easy' ? x.easy : x.tag === b); }
  var LABEL = { easy: ['Para empezar', 'balloon', '#2FBF71'], 'new': ['Recién llegados', 'spark', '#FF4F79'] }, browsed = null, cols = 19;
  function pick(x) { return function () { if (x.id === room.selected) cmd('start'); else cmd('select', { game: x.id }); }; }
  /** Una categoría abierta: sus juegos en grande, para que también elija quien está en el sofá. */
  function aisle(g, n) {
    var l = info.games.filter(within), c = l.length, s = room.browse === 'season' && room.season, lab = s ? [s.name, s.art, s.color] : LABEL[room.browse] || [room.browse, null, l[0] ? l[0].color : g.color];
    if (s) l.sort(function (a, b) { return s.list.indexOf(a.id) - s.list.indexOf(b.id); }); cols = c <= 6 ? 2 : c <= 15 ? 3 : 4; var rows = Math.max(3, Math.ceil(c / cols));
    return h('section.shelf.aisle.r' + Math.min(9, rows), { style: { '--c': lab[2] } },
      h('div.ahead', { style: { '--a': '#fff', '--p': lab[2] } }, lab[1] ? ART.icon(lab[1]) : null, h('div', null, h('h2', null, lab[0], h('small', null, c + (c === 1 ? ' juego' : ' juegos'))), h('p', null, h('b', null, g.name), g.pitch))),
      h('div.big2', { style: { gridTemplateColumns: 'repeat(' + cols + ', minmax(0, 1fr))', gridTemplateRows: 'repeat(' + rows + ', minmax(0, 1fr))' } }, l.map(function (x) {
        var on = x.id === g.id, no = shutOf(x.id);
        return h('button.card.wide' + (on ? '.sel' : '') + (n && !fits(x, n) ? '.few' : ''), { 'data-g': x.id, style: { '--a': on ? '#fff' : x.color, '--p': on ? x.color : '#fff', backgroundColor: on ? x.color : '' }, tabIndex: -1, onclick: pick(x) }, ART.icon(x.id), no ? ART.icon('lock', 'plock') : null, h('span', null, h('b', null, x.name), h('small', null, no ? 'De pago' : room.shop && !room.shop.pass ? room.shop.daily === x.id ? 'Gratis hoy' : 'Gratis' : x.min > 1 ? x.min + ' o más' : 'Para cualquiera')));
      })));
  }
  function shutOf(id) { return !!room.shop && room.shop.shut.indexOf(id) >= 0; }
  function spots() { var o = {}; Array.prototype.forEach.call(scene.querySelectorAll('.card[data-g]'), function (e) { o[e.getAttribute('data-g')] = e.getBoundingClientRect(); }); return o; }
  /** Al abrir o cerrar una categoría, cada juego vuela desde donde estaba hasta su sitio nuevo. */
  function fly(was) {
    if (!scene.animate || window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return; var i = 0;
    Array.prototype.forEach.call(scene.querySelectorAll('.card[data-g]'), function (e) {
      var a = was[e.getAttribute('data-g')], b = e.getBoundingClientRect(), wide = e.classList.contains('wide'), o = { duration: wide ? 620 : 420, delay: wide ? i++ * 26 : 0, easing: 'cubic-bezier(.2,1.25,.35,1)', fill: 'backwards' };
      if (a && a.width && b.width) e.animate([{ transform: 'translate(' + (a.left - b.left + (a.width - b.width) / 2) + 'px,' + (a.top - b.top + (a.height - b.height) / 2) + 'px) scale(' + a.width / b.width + ',' + a.height / b.height + ')', opacity: wide ? 0.4 : 1 }, { transform: 'none', opacity: 1 }], o);
      else e.animate([{ transform: 'translateY(2rem) scale(.7)', opacity: 0 }, { transform: 'none', opacity: 1 }], o);
    });
    var head = scene.querySelector('.ahead'); if (head) { head.animate([{ transform: 'translateX(-4rem)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: 'ease-out' }); SFX.play('flip'); }
  }
  function drawLobby() {
    var open = room.browse || null, was = open !== browsed ? spots() : null; browsed = open; clear(); need = []; done = []; flood(null);
    var g = game(room.selected), n = room.players.filter(function (p) { return p.on; }).length, moved = lastSel !== g.id; lastSel = g.id;
    app.className = 'lobby'; app.style.setProperty('--a', g.color); app.style.setProperty('--p', '#fff');
    fill(top);
    var facts = [g.min === 1 ? 'Para cualquiera' : 'Desde ' + g.min + ' jugadores', 'Partida ' + ['corta', 'normal', 'larga'][room.opts.len]].concat(room.opts.kids ? ['Modo peques'] : [], room.opts.mode === 'free' ? [] : [mode(n)], room.season && room.season.own.indexOf(g.id) >= 0 ? ['De temporada'] : []);
    fill(scene, room.season ? SEASON.garland(room.season.id) : null,
      h('section.join', null, h('h1.marca', null, h('img', { src: '/logo.svg', alt: 'Sofarra' })), room.season ? h('p.when', { style: { '--c': room.season.color, '--a': '#fff', '--p': room.season.color } }, ART.icon(room.season.art), room.season.name) : null, h('div.qr', null, TP.qr(info.qr)), h('p', null, 'Escanea para jugar, o entra en'), h('p.url', null, info.base),
        h('div.code', { 'aria-label': 'Código ' + info.code }, info.code.split('').map(function (c) { return h('b', null, c); }))),
      open ? aisle(g, n) : h('section.shelf', null,
        h('div.hero' + (moved ? '.moved' : ''), { style: { backgroundColor: g.color, '--p': g.color, '--a': '#fff' } }, h('div.what', null, h('small', null, g.tag, !room.shop || room.shop.pass ? null : shutOf(g.id) ? h('b.tagp', null, ART.icon('lock'), 'De pago') : h('b.tagf', null, room.shop.daily === g.id ? 'Gratis hoy' : 'Gratis')), h('h2', null, g.name), h('p', null, g.pitch), h('div.facts', null, facts.map(function (f) { return h('span', null, f); }))), ART.icon(g.id)),
        h('div.tabs', null, info.games.reduce(function (l, x) { if (l.indexOf(x.tag) < 0) l.push(x.tag); return l; }, []).map(function (t) { var on = g.tag === t; return h('span' + (on ? '.on' : ''), { style: { '--c': info.games.filter(function (x) { return x.tag === t; })[0].color } }, h('i'), t); })),
        h('div.grid', null, info.games.map(function (x) {
          return h('button.card' + (x.id === g.id ? '.sel' : '') + (n && !fits(x, n) ? '.few' : '') + (shutOf(x.id) ? '.shut' : ''), {
            style: { '--a': x.id === g.id ? '#fff' : x.color, backgroundColor: x.id === g.id ? x.color : '' }, tabIndex: -1, 'data-g': x.id, 'aria-label': x.name, onclick: pick(x),
          }, ART.icon(x.id), shutOf(x.id) ? ART.icon('lock', 'plock') : null);
        })),
        h('p.hint', null, !room.shop ? null : room.shop.pass ? h('span.leg', null, ART.icon('crown'), room.shop.who ? 'Todo abierto con la cuenta de ' + room.shop.who : room.shop.pass + ': todo abierto') : h('span.leg', null, ART.icon('lock'), 'De pago. Los otros ' + (info.games.length - room.shop.shut.length) + ' son gratis'), SFX.ready() ? (n ? 'Elige desde el móvil, o con las flechas y OK' : 'Esperando al primer jugador') : 'Pulsa OK para activar el sonido')));
    if (!open) cols = 19; if (was) fly(was);
  }

  // ---------- mando de la tele o teclado ----------
  addEventListener('click', function () { wake(); setTimeout(function () { shutGate(); }, 700); });
  /** El navegador solo deja sonar tras un toque: al conseguirlo se avisa al servidor para que grabe voces. */
  // El servidor solo pone música y voz si sabe que aquí suena. Hay teles que tardan segundos en activar el sonido: se mira hasta que lo esté.
  function tell() { if (!told && info && SFX.ready() && link.send({ t: 'audio' })) { told = true; refresh(); } }
  function wake() { var r = SFX.ready(); SFX.unlock(); if (!r) setTimeout(tell, 100); return r; }
  setInterval(tell, 500);
  wake(); // la app puede sonar sin que nadie toque nada, y algunos navegadores también; el resto pide un toque, y se dice bien grande
  var gate = null, asked = false;
  function shutGate() { if (gate) document.body.removeChild(gate); gate = null; }
  setInterval(function () {
    if (gate ? SFX.ready() : asked || !info || pin !== null || SFX.ready()) return shutGate();
    if (gate) return; asked = true; gate = h('div.gate', { role: 'alert' }, h('div', null, h('div.halo2', null, h('b', null, 'OK')), h('h1', null, '¡Dadle al sonido!'), h('p', null, 'Pulsa OK en el mando de la tele o haz clic en la pantalla'), h('small', null, 'El navegador no deja sonar nada hasta entonces. Con la app para la tele no hace falta.'))); document.body.appendChild(gate);
  }, 700);
  function refresh() { if (room && room.phase === 'lobby') drawLobby(); }
  addEventListener('keydown', function (e) {
    var k = e.key, code = e.keyCode, was = wake(); if (gate) { e.preventDefault(); setTimeout(function () { shutGate(); }, 700); return; }
    if (pin !== null) return pinMove(e);
    if (!room) return;
    if (k === 'm' || k === 'M') return cmd('opts', { sound: (room.opts.sound + 2) % 3 });
    var ok = k === 'Enter' || code === 13;
    if (room.phase === 'lobby') {
      if (ok) { e.preventDefault(); if (!was) return; return cmd('start'); }
      var step = { 37: -1, 38: -cols, 39: 1, 40: cols }[code]; if (!step) return;
      e.preventDefault();
      var l = Array.prototype.map.call(scene.querySelectorAll('.card[data-g]'), function (e) { return e.getAttribute('data-g'); }), i = l.indexOf(room.selected) + step;
      if (i >= 0 && i < l.length) { SFX.play('move'); cmd('select', { game: l[i] }); }
    } else if (room.phase === 'game' && ok && view && view.type === 'intro') { e.preventDefault(); if (was) cmd('skip'); }
    else if (room.phase === 'final' && ok) cmd(room.marathon ? 'skip' : 'lobby');
  });
  if (navigator.wakeLock) { var keep = function () { if (!document.hidden) navigator.wakeLock.request('screen').catch(function () {}); }; keep(); document.addEventListener('visibilitychange', keep); }
})();
