/* La foto del podio: se dibuja en el propio móvil y no sale de él hasta que alguien la comparte. */
(function () {
  'use strict';
  var W = 1080, H = 1350, INK = '#15151F', MOOD = { 1: 'party', 2: 'cheeky', 3: 'cool' }, logo = null;
  function load(svg, w, h) { return new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = no; i.width = w; i.height = h; i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); }); }
  /** Un personaje del juego, tal como acabó: con su ropa y con lo que le cayó encima. */
  function hero(p, mood, mud, size) {
    var e = ART.who({ id: 'foto', avatar: p.avatar, wear: p.wear, skin: p.skin, color: p.color, hat: mood === 'party' ? 'crown' : null, fx: mud }, mood, 'still'), s = e.firstChild.cloneNode(true);
    s.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); s.setAttribute('viewBox', '-40 -75 180 195'); s.setAttribute('width', Math.round(size * 1.8)); s.setAttribute('height', Math.round(size * 1.95));
    return load(new XMLSerializer().serializeToString(s), size * 1.8, size * 1.95);
  }
  function mark() { return logo || (logo = fetch('/logo.svg').then(function (r) { return r.text(); }).then(function (t) { return load(t.replace('<svg ', '<svg width="747" height="152" '), 747, 152); }).catch(function (e) { logo = null; throw e; })); }
  function round(c, x, y, w, h, r, fill) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); c.fillStyle = fill; c.fill(); }
  /** Escribe en una línea y encoge la letra hasta que quepa. */
  function text(c, t, x, y, size, max, color, weight, align) { do { c.font = (weight || 700) + ' ' + size + 'px Gabarito, sans-serif'; } while (c.measureText(t).width > max && (size -= 2) > 14); c.fillStyle = color || INK; c.textAlign = align || 'center'; c.textBaseline = 'alphabetic'; c.fillText(t, x, y); }
  function make(photo, who, o) {
    var l = photo.list.filter(function (r) { return who[r.id]; }), top = l.slice(0, 3), rest = l.slice(3), bare = o.bare, name = function (r) { return bare ? '' : who[r.id].name; }, zero = !l.length || !l[0].score, tie = !zero && l[1] && l[1].place === 1;
    if (!l.length) return Promise.reject(new Error('vacía'));
    return Promise.all([mark(), Promise.all(top.map(function (r, i) { return hero(who[r.id], zero ? 'cheeky' : r.place === 1 ? 'party' : MOOD[i + 1], r.mud, i ? 235 : 262); })), Promise.all(rest.map(function (r, i) { return hero(who[r.id], ['pout', 'sad', 'cry', 'think'][i % 4], r.mud, 130); })), document.fonts ? Promise.all([document.fonts.load('800 80px Gabarito'), document.fonts.load('600 40px Gabarito')]) : null]).then(function (g) {
      var cv = document.createElement('canvas'), c = cv.getContext('2d'); cv.width = W; cv.height = H;
      // Fondo a rayos desde el podio.
      c.fillStyle = '#FF5D5D'; c.fillRect(0, 0, W, H); c.fillStyle = 'rgba(255,255,255,.11)'; for (var a = 0; a < 14; a++) { var t = a / 14 * Math.PI * 2; c.beginPath(); c.moveTo(W / 2, 760); c.arc(W / 2, 760, 1400, t, t + Math.PI / 14); c.closePath(); c.fill(); }
      round(c, 60, 56, 306, 84, 26, '#fff'); c.drawImage(g[0], 82, 73, 260, 53);
      var game = photo.name; c.font = '700 34px Gabarito, sans-serif'; var gw = Math.min(520, c.measureText(game).width) + 116; round(c, W - 60 - gw, 56, gw, 84, 26, '#fff'); ART.paint(c, photo.game, W - gw - 10, 98, 60, 0, { a: INK, p: '#fff', g: '#D3D6E0' }); text(c, game, W - 88, 110, 34, 520, INK, 700, 'right');
      text(c, zero ? 'Empate a cero' : tie ? '¡Empate arriba!' : bare ? '¡Tenemos campeonato!' : '¡Gana ' + name(l[0]) + '!', W / 2, 248, 104, W - 120, '#fff', 800);
      // El podio.
      var X = [W / 2, 220, W - 220], HT = [300, 245, 212], TONE = ['#FFC91F', '#fff', '#FFE3DE'], floor = rest.length ? 950 : 1020, order = [1, 2, 0];
      order.forEach(function (i) { var r = top[i]; if (!r) return; var y = floor - HT[i], z = i ? 235 : 262; round(c, X[i] - 155, y, 310, HT[i] + 40, 30, TONE[i]);
        c.drawImage(g[1][i], X[i] - z * 0.9, y - z * 1.68, z * 1.8, z * 1.95); text(c, String(r.place), X[i], y + (bare ? 96 : 84), i ? 78 : 96, 200, INK, 800); if (!bare) text(c, name(r), X[i], y + 134, 40, 280, INK, 700); text(c, r.score + ' puntos', X[i], y + (bare ? 148 : 172), 29, 280, INK, 600); });
      c.fillStyle = INK; c.fillRect(0, floor, W, H - floor);
      // Quien no ha subido.
      var step = Math.min(150, (W - 100) / Math.max(1, rest.length)), x0 = W / 2 - step * (rest.length - 1) / 2; rest.forEach(function (r, i) { var x = x0 + i * step, z = Math.min(100, step * 0.82); c.drawImage(g[2][i], x - z * 0.9, floor + 14 - z * 0.45, z * 1.8, z * 1.95); if (!bare) text(c, name(r), x, floor + 172, 24, step - 8, '#fff', 600); });
      // Lo que se recordará mañana.
      var y1 = floor + (rest.length ? 188 : 44), m = photo.medals.filter(function (q) { return who[q.id]; }).slice(0, 2);
      m.forEach(function (q, i) { var y = y1 + i * 66; ART.paint(c, q.art, 100, y + 32, 52, 0, { a: '#FFC91F', p: '#fff', g: '#D3D6E0' }); text(c, (bare ? q.title : who[q.id].name + ', ' + q.title.toLowerCase()) + ': ' + q.why.charAt(0).toLowerCase() + q.why.slice(1), 156, y + 44, 34, W - 216, '#fff', 600, 'left'); });
      if (!m.length) text(c, 'Y todavía queda noche.', W / 2, y1 + 50, 40, W - 120, '#fff', 600);
      text(c, 'Tú también puedes jugar: ' + o.host, W / 2, H - 34, 32, W - 120, '#FFC91F', 700);
      return new Promise(function (ok, no) { cv.toBlob(function (b) { if (b) ok(b); else no(new Error('sin imagen')); }, 'image/png'); });
    });
  }
  window.PHOTO = { make: make };
})();
