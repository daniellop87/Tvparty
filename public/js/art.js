/*
 * Biblioteca de dibujo. Todo sale de las mismas piezas (círculo, barra, arco, polígono redondeado)
 * en una caja de 100 × 100, y cada dibujo sirve igual en SVG (interfaz) y en canvas (arenas).
 * Tintas: k = tinta, a = acento, p = papel (el fondo que haya debajo), g = gris; o un color literal.
 */
(function () {
  'use strict';
  var INK = '#15151F';
  // ---------- piezas ----------
  var n = function (x) { return Math.round(x * 100) / 100; };
  function C(x, y, r, ry) { ry = ry || r; return 'M' + n(x - r) + ' ' + n(y) + 'a' + r + ' ' + ry + ' 0 1 0 ' + 2 * r + ' 0a' + r + ' ' + ry + ' 0 1 0 ' + -2 * r + ' 0z'; }
  function R(x, y, w, h, r) { r = Math.min(r || 0, w / 2, h / 2); return 'M' + (x + r) + ' ' + y + 'h' + n(w - 2 * r) + 'a' + r + ' ' + r + ' 0 0 1 ' + r + ' ' + r + 'v' + n(h - 2 * r) + 'a' + r + ' ' + r + ' 0 0 1 ' + -r + ' ' + r + 'h' + n(2 * r - w) + 'a' + r + ' ' + r + ' 0 0 1 ' + -r + ' ' + -r + 'v' + n(2 * r - h) + 'a' + r + ' ' + r + ' 0 0 1 ' + r + ' ' + -r + 'z'; }
  /** Polígono con las esquinas redondeadas. */
  function poly(pts, r) {
    return pts.map(function (p, i) {
      var a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length];
      var cut = function (q) { var d = Math.hypot(q[0] - p[0], q[1] - p[1]), k = Math.min(0.5, r / d); return n(p[0] + (q[0] - p[0]) * k) + ' ' + n(p[1] + (q[1] - p[1]) * k); };
      return (i ? 'L' : 'M') + cut(a) + 'Q' + n(p[0]) + ' ' + n(p[1]) + ' ' + cut(b);
    }).join('') + 'z';
  }
  function ngon(k, r, turn, cx, cy, inner) { var l = [], m = inner ? k * 2 : k; for (var i = 0; i < m; i++) { var t = (turn || 0) + i / m * Math.PI * 2 - Math.PI / 2, q = inner && i % 2 ? inner : r; l.push([(cx == null ? 50 : cx) + Math.cos(t) * q, (cy == null ? 50 : cy) + Math.sin(t) * q]); } return l; }
  /** Contorno ondulado: flor, nube, lana. */
  function wavy(k, r, amp, cx, cy, sy) { var s = ''; for (var i = 0; i < 120; i++) { var t = i / 120 * Math.PI * 2, q = r + amp * Math.cos(k * t); s += (i ? 'L' : 'M') + n((cx || 50) + Math.cos(t) * q) + ' ' + n((cy || 50) + Math.sin(t) * q * (sy || 1)); } return s + 'z'; }

  // ---------- personajes: silueta, centro de los ojos y separación ----------
  var BODIES = [
    { d: C(50, 50, 43), y: 46, g: 13, t: 7 },                                                     // disco
    { d: R(9, 9, 82, 82, 25), y: 45, g: 14, t: 9 },                                               // cuadro
    { d: poly([[50, 2], [98, 92], [2, 92]], 26), y: 60, g: 12, t: 14 },                            // pico
    { d: wavy(8, 40, 4.5), y: 47, g: 12, t: 7 },                                                  // flor
    { d: 'M9 50a41 41 0 0 1 82 0v31a10 10 0 0 1-10 10H19a10 10 0 0 1-10-10z', y: 46, g: 14, t: 9 }, // arco
    { d: poly(ngon(6, 49), 15), y: 47, g: 13, t: 3 },                                             // hexágono
    { d: poly(ngon(5, 53, 0, 50, 53, 33), 13), y: 51, g: 10, t: 7 },                              // estrella
    { d: 'M50 4C60 22 88 36 88 60a38 35 0 0 1-76 0C12 36 40 22 50 4z', y: 58, g: 13, t: 14 },      // gota
    { d: poly([[50, -1], [101, 50], [50, 101], [-1, 50]], 20), y: 47, g: 12, t: 4 },              // rombo
    { d: wavy(4, 37, 8), y: 47, g: 12, t: 6 },                                                    // trébol
    { d: 'M50 92C20 72 7 54 7 34A22 22 0 0 1 50 24 22 22 0 0 1 93 34C93 54 80 72 50 92z', y: 42, g: 13, t: 20 }, // corazón
    { d: R(18, 5, 64, 90, 32), y: 37, g: 12, t: 5 },                                              // cápsula
  ];
  var line = function (d, w, f, o) { return { d: d, s: f || 'k', w: w, o: o }; }, fill = function (d, f, o) { return { d: d, f: f, o: o }; };
  /** Capas de la cara según el ánimo. look = [x, y] entre −1 y 1. */
  function faceLayers(b, mood, look, faceInk) {
    var x = 50 + (look ? look[0] * 6 : 0), y = b.y + (look ? look[1] * 5 : 0), l = x - b.g, r = x + b.g, ink = faceInk || b.ink || INK, low = b.lips || ink, W = '#FFFFFF', RED = '#FF5D6E';
    var arc = function (cx, dy) { return 'M' + n(cx - 6) + ' ' + n(y + 2) + 'q6 ' + dy + ' 12 0'; };
    var arcs = function (dy) { return line(arc(l, dy) + arc(r, dy), 4.4, ink); };
    // Ojo con brillo: es lo que le da vida a la mirada.
    var eye = function (cx, k) { k = k || 1; return [fill(C(n(cx), n(y), 5 * k, 7.4 * k), ink), fill(C(n(cx + 1.700), n(y - 3 * k), 1.8 * k), ink === INK ? W : '#1D2233')]; };
    var eyes = function (k) { return eye(l, k).concat(eye(r, k)); };
    var big = function (cx, q, dx, dy) { return [fill(C(n(cx), n(y - 1), 9, 10), ink), fill(C(n(cx), n(y - 1), 7.4, 8.4), ink === INK ? W : '#1D2233'), fill(C(n(cx + (dx || 0)), n(y - 1 + (dy || 0)), q), ink), fill(C(n(cx + (dx || 0) + q * 0.35), n(y - 1 + (dy || 0) - q * 0.4), n(q * 0.32)), ink === INK ? W : '#1D2233')]; };
    var mouth = function (dy, w, f) { w = w || 8; return line('M' + n(x - w) + ' ' + n(y + 15) + 'q' + w + ' ' + dy + ' ' + 2 * w + ' 0', 4, f || low); };
    var cross = function (cx) { return line('M' + n(cx - 5) + ' ' + n(y - 5) + 'l10 10m0-10l-10 10', 4, ink); };
    var brow = function (cx, a, c) { return line('M' + n(cx - 7) + ' ' + n(y - 12 + a) + 'L' + n(cx + 7) + ' ' + n(y - 12 + c), 4, ink); }, tear = function (cx, cy) { return fill('M' + n(cx) + ' ' + n(cy) + 'c3 5 5 7 5 10a5 5 0 0 1-10 0c0-3 2-5 5-10z', '#4DB5FF'); };
    // Boca abierta de par en par: dientes arriba y lengua abajo.
    var open = function (w, d) { var t = n(y + 11); return [fill('M' + n(x - w) + ' ' + t + 'h' + 2 * w + 'a' + w + ' ' + d + ' 0 0 1-' + 2 * w + ' 0z', low), fill('M' + n(x - w + 2.6) + ' ' + n(y + 11.6) + 'h' + n(2 * w - 5.2) + 'l-1 3.200h-' + n(2 * w - 7.2) + 'z', W), fill(C(n(x), n(y + 11 + d * 0.74), n(w * 0.5), n(d * 0.2)), RED)]; };
    var wave = line('M' + n(x - 9) + ' ' + n(y + 16) + 'q3-5 6 0t6 0t6 0', 3.6, low), heart = function (cx, cy, k) { return 'M' + n(cx) + ' ' + n(cy + 9 * k) + 'c' + [-7, -5, -9.5, -8, -9.5, -12].map(function (q) { return n(q * k); }).join(' ') + 'a' + n(5 * k) + ' ' + n(5 * k) + ' 0 0 1 ' + n(9.5 * k) + ' ' + n(-2 * k) + 'a' + n(5 * k) + ' ' + n(5 * k) + ' 0 0 1 ' + n(9.5 * k) + ' ' + n(2 * k) + 'c0 ' + n(4 * k) + ' ' + n(-2.5 * k) + ' ' + n(7 * k) + ' ' + n(-9.5 * k) + ' ' + n(12 * k) + 'z'; };
    var cheek = function (c, o) { return fill(C(n(l - 9), n(y + 11), 7.5, 5) + C(n(r + 9), n(y + 11), 7.5, 5), c, o); };
    var lids = function (k) { return [fill(C(n(l), n(y + 1.5), 5, 5) + C(n(r), n(y + 1.5), 5, 5), ink), line('M' + n(l - 7) + ' ' + n(y - 3.5) + 'h14M' + n(r - 7) + ' ' + n(y - 3.5) + 'h14', 4, ink), fill(C(n(l + (k || 1.7)), n(y + 0.5), 1.4) + C(n(r + (k || 1.7)), n(y + 0.5), 1.4), ink === INK ? W : '#1D2233')]; };
    var grit = function () { return [fill(R(n(x - 11), n(y + 10), 22, 11, 5), low), fill(R(n(x - 9), n(y + 12), 18, 7, 3), W), line('M' + n(x - 4) + ' ' + n(y + 12) + 'v7M' + n(x + 4) + ' ' + n(y + 12) + 'v7M' + n(x - 9) + ' ' + n(y + 15.5) + 'h18', 1.6, low)]; };
    var squeeze = line('M' + n(l - 5) + ' ' + n(y - 5) + 'l9 5l-9 5M' + n(r + 5) + ' ' + n(y - 5) + 'l-9 5l9 5', 4.2, ink), tongue = fill('M' + n(x + 1) + ' ' + n(y + 16) + 'h9v5a4.500 4.500 0 0 1-9 0z', '#FF6F91'), o = function (a, c, dx) { return fill(C(n(x + (dx || 0)), n(y + 17), a, c), low); };
    switch (mood) {
      case 'blink': return [arcs(3)];
      case 'think': return big(l, 4, 2.4, -3).concat(big(r, 4, 2.4, -3), [brow(l, -2, -3), brow(r, -7, -5), line('M' + n(x - 1) + ' ' + n(y + 17) + 'q4-3 9 0', 4, low)]);
      case 'smug': return lids().concat([line('M' + n(x - 7) + ' ' + n(y + 14) + 'q9 6 15-4', 4, low)]);
      case 'bored': return lids(-2).concat([line('M' + n(x - 6) + ' ' + n(y + 16) + 'h12', 4, low)]);
      case 'angry': return eyes().concat([brow(l, -3, 5), brow(r, 5, -3), mouth(-8)]);
      case 'pout': return [cheek('#FF2E63', 0.45)].concat(eyes(), [brow(l, 0, 4), brow(r, 4, 0), line('M' + n(x - 4) + ' ' + n(y + 16) + 'q4-6 8 0', 4, low)]);
      case 'rage': return [cheek('#E01E2B', 0.55), squeeze, brow(l, -2, 5), brow(r, 5, -2)].concat(grit());
      case 'ouch': return [squeeze].concat(grit());
      case 'evil': return eyes(0.9).concat([brow(l, -3, 5), brow(r, 5, -3)], open(11, 11));
      case 'focus': return eyes().concat([brow(l, 1, 4), brow(r, 4, 1), line('M' + n(x - 7) + ' ' + n(y + 15) + 'h13', 4, low), fill(C(n(x + 7), n(y + 17), 3.6, 4), '#FF6F91')]);
      case 'cry': return eyes(0.95).concat([brow(l, 1, -4), brow(r, -4, 1), mouth(-9), tear(l - 3, y + 7), tear(r + 3, y + 9)]);
      case 'sob': return [arcs(6), brow(l, 3, -1), brow(r, -1, 3), fill('M' + n(x - 11) + ' ' + n(y + 23) + 'c0-16 22-16 22 0q-11-5-22 0z', low), fill(C(n(x), n(y + 20), 5, 2.4), RED)];
      case 'love': return [fill(heart(l, y, 1.05) + heart(r, y, 1.05), '#F0255E'), fill(C(n(l - 4), n(y - 4), 1.8) + C(n(r - 4), n(y - 4), 1.8), W)].concat(open(9, 9));
      case 'starry': return [fill(poly(ngon(5, 11, 0, l, y, 5), 2) + poly(ngon(5, 11, 0, r, y, 5), 2), ink), fill(poly(ngon(5, 8, 0, l, y, 3.6), 1.500) + poly(ngon(5, 8, 0, r, y, 3.6), 1.500), '#FFD43B')].concat(open(11, 12));
      case 'nervous': return eyes(0.9).concat([brow(l, 2, -3), brow(r, -3, 2), wave]);
      case 'scared': return big(l, 2.6).concat(big(r, 2.6), [brow(l, -1, -5), brow(r, -5, -1), wave]);
      case 'gasp': return big(l, 4.6).concat(big(r, 4.6), [o(6.5, 8), fill(C(n(x), n(y + 21), 3.8, 2.6), RED)]);
      case 'cold': return eyes().concat([fill(C(n(l - 9), n(y + 11), 5.5, 3.6) + C(n(r + 9), n(y + 11), 5.5, 3.6), '#5CC4FF')], grit());
      case 'shy': return [cheek('#FF2E63', 0.75), arcs(-8), line('M' + n(x - 4) + ' ' + n(y + 14) + 'q4 5 8 0', 4, low)];
      case 'yum': return [line(arc(l, -10), 4.6, ink)].concat(eye(r), open(11, 10), [tongue]);
      case 'cheeky': return eye(l).concat([line('M' + n(r + 5) + ' ' + n(y - 5) + 'l-9 5l9 5', 4.4, ink), mouth(7, 9), tongue]);
      case 'sick': return [cheek('#5DBB4A', 0.8)].concat(lids(), [wave]);
      case 'stun': return [cross(l)].concat(eye(r), [o(5, 6)]);
      case 'yawn': return [arcs(5), o(7.5, 9), fill(C(n(x), n(y + 22), 4.4, 2.8), RED)];
      case 'phew': return [arcs(5), o(3.6, 3, 2)];
      case 'whistle': return big(l, 4, 0, -3.4).concat(big(r, 4, 0, -3.4), [o(3.2, 3.6, 5)]);
      case 'yuck': return [squeeze, wave, tongue];
      case 'laugh': return [arcs(-11)].concat(open(12, 13));
      case 'lol': return [squeeze].concat(open(12, 14), [tear(l - 9, y + 1), tear(r + 9, y + 1)]);
      case 'party': return [line(arc(l, -11), 4.6, ink)].concat(eye(r, 1.1), open(11, 12));
      case 'happy': return [arcs(-11)].concat(open(9.5, 10));
      case 'proud': return [arcs(5), brow(l, -4, -5), brow(r, -5, -4), mouth(9, 10)];
      case 'cool': return [fill('M' + n(l - 11) + ' ' + n(y - 8) + 'H' + n(r + 11) + 'v5c0 9-3 13-10 13-8 0-11-5-' + n(b.g + 0.5) + '-13C' + n(x - 1) + ' ' + n(y + 5) + ' ' + n(l + 8) + ' ' + n(y + 10) + ' ' + n(l) + ' ' + n(y + 10) + 'c-8 0-11-4-11-13z', '#15151F'), line('M' + n(l - 5) + ' ' + n(y - 3) + 'l7 0M' + n(r - 4) + ' ' + n(y - 3) + 'l7 0', 2.6, W, 0.75), line('M' + n(x - 7) + ' ' + n(y + 16) + 'q9 6 15-4', 4, low)];
      case 'sleep': return [arcs(5), o(3, 2.4)];
      case 'dizzy': return [cross(l), cross(r), wave];
      case 'wink': return eye(l).concat([line(arc(r, -8), 4.6, ink), mouth(8, 9)]);
      case 'smile': return eyes().concat([mouth(9)]);
      case 'sad': return eyes().concat([brow(l, 2, -3), brow(r, -3, 2), mouth(-7)]);
      case 'wow': return eyes(1.18).concat([o(4.8, 6)]);
    }
    return eyes().concat([mouth(4, 4.5)]);
  }

  // ---------- ilustraciones de los juegos ----------
  var dot = function (x, y, r, f) { return fill(C(x, y, r), f); }, eyes = function (x, y, f) { return fill(C(x - 5, y, 2.4, 3.8) + C(x + 5, y, 2.4, 3.8), f || 'p'); };
  var STAR = poly(ngon(5, 46, 0, 50, 53, 24), 7);
  var D = {
    sumo: [fill(C(50, 80, 42, 9), 'g'), dot(30, 52, 22, 'a'), dot(71, 54, 19, 'k'), eyes(36, 48, 'k'), eyes(64, 50), line('M50 26v-10M61 28l6-8M39 28l-6-8', 4.5)],
    soccer: [dot(50, 50, 38, 'k'), fill(poly(ngon(5, 15), 3), 'p'), line('M50 35V21M64 45.500l14-4.500M59 62l9 12M41 62l-9 12M36 45.500l-14-4.500', 4.5, 'p'), dot(84, 84, 9, 'a')],
    tag: [fill('M20 62C14 44 28 26 48 28c10 1 14-4 24 0 16 7 20 30 8 46S26 82 20 62z', 'a'), eyes(48, 52, 'k'), dot(70, 62, 2.6, 'k'), dot(62, 74, 2, 'k'), line('M62 27c0-10 5-14 13-14', 4.5), fill(poly(ngon(4, 11, 0, 82, 13, 4), 1), 'k')],
    tron: [line('M8 76h34V46h28', 9, 'a'), dot(74, 46, 10, 'a'), line('M92 90V68', 9, 'k', 1), line('M92 90V22H36', 9), dot(32, 22, 10, 'k')],
    paint: [fill(R(10, 14, 66, 28, 9), 'a'), line('M76 28h12v22H50v12', 5.5), fill(R(43, 60, 14, 30, 7), 'k'), fill(R(18, 36, 9, 22, 4.5) + R(31, 36, 8, 13, 4), 'a')],
    stars: [fill(poly(ngon(5, 25, 0, 40, 33, 13), 4), 'a'), fill(poly(ngon(4, 12, 0, 76, 24, 5), 1.500), 'k'), fill('M18 68h64a32 24 0 0 1-64 0z', 'k'), eyes(50, 77)],
    jump: [line('M12 64C22 22 66 14 82 52', 4, 'g'), dot(44, 27, 17, 'a'), eyes(50, 24, 'k'), fill(R(40, 58, 18, 26, 5), 'k'), line('M8 86h84', 5)],
    race: [line('M22 10v82', 6), fill(R(22, 14, 60, 44, 5), 'a'), fill('M37 14h15v14.700H37zM67 14h10a5 5 0 0 1 5 5v9.700H67zM22 28.700h15v14.600H22zM52 28.700h15v14.600H52zM37 43.300h15V58H37zM67 43.300h15V53a5 5 0 0 1-5 5H67z', 'k')],
    tug: [line('M6 54h88', 6), dot(22, 54, 15, 'a'), dot(78, 54, 15, 'k'), eyes(17, 51, 'k'), eyes(83, 51), fill(poly([[42, 24], [58, 24], [50, 40]], 4), 'a'), fill(R(46, 45, 8, 18, 4), 'k')],
    reflex: [fill(R(29, 6, 42, 88, 21), 'k'), dot(50, 26, 11, 'p'), dot(50, 50, 11, 'p'), dot(50, 74, 11, 'a')],
    stop: [fill(R(42, 5, 16, 12, 4), 'k'), dot(50, 56, 36, 'k'), dot(50, 56, 27, 'p'), fill('M50 56V29a27 27 0 0 1 23.400 13.500z', 'a'), line('M50 56l16-9.500', 5), dot(50, 56, 5, 'k')],
    balloon: [fill('M50 6c19 0 31 14 31 31S62 74 50 74 19 54 19 37 31 6 50 6z', 'a'), fill(poly([[50, 70], [58, 82], [42, 82]], 3), 'a'), line('M50 82c0 6-6 7-3 14', 4), line('M33 36c0-9 5-14 12-16', 5, 'p')],
    memory: [fill('M47 47H12a35 35 0 0 1 35-35z', 'k'), fill('M53 47h35a35 35 0 0 0-35-35z', 'a'), fill('M47 53H12a35 35 0 0 0 35 35z', 'g'), fill('M53 53h35a35 35 0 0 1-35 35z', 'k')],
    odd: [fill([22, 50, 78].map(function (y) { return [22, 50, 78].map(function (x) { return x === 78 && y === 50 ? '' : C(x, y, 10); }).join(''); }).join(''), 'k'), fill(R(66, 38, 24, 24, 5), 'a')],
    count: [fill(R(34, 66, 7, 24, 3.500) + R(58, 66, 7, 24, 3.500), 'k'), fill(wavy(9, 30, 4, 48, 46, 0.86), 'a'), fill(C(79, 40, 12, 15), 'k'), dot(76, 36, 2.4, 'p'), dot(83, 36, 2.4, 'p')],
    math: [line('M27 14v26M14 27h26', 8), line('M61 27h26', 8, 'a'), line('M18 64l18 18M36 64L18 82', 8, 'a'), line('M61 73h26', 8), dot(74, 60, 5, 'k'), dot(74, 86, 5, 'k')],
    trivia: [line('M30 34a20 20 0 1 1 30 17c-7 4-10 8-10 15', 13, 'a'), dot(50, 86, 8.500, 'k')],
    estimate: [fill(poly([[70, 6], [94, 30], [30, 94], [6, 70]], 6), 'a'), line('M60 16l9 9M49 27l14 14M38 38l9 9M27 49l14 14M16 60l9 9', 4.5)],
    draw: [line('M10 80c16-26 24 12 38-6s-6-26 6-34', 7, 'a'), fill(poly([[79, 8], [94, 23], [62, 55], [47, 40]], 5), 'k'), fill(poly([[46, 42], [60, 56], [40, 62]], 2), 'k')],
    bomb: [dot(45, 59, 34, 'k'), fill(poly([[62, 22], [80, 40], [72, 48], [54, 30]], 3), 'k'), line('M72 30c5-8 9-8 13-14', 4.5), fill(poly(ngon(4, 12, 0, 87, 14, 4.500), 1), 'a'), line('M35 71l10-26 10 26M39 62h12', 5, 'p')],
    bluff: [dot(38, 50, 30, 'a'), eyes(41, 42, 'k'), fill(R(48, 49, 46, 11, 5.500), 'k'), line('M30 67q7 4 14 0', 4)],
    quip: [fill('M26 14h48a18 18 0 0 1 18 18v20a18 18 0 0 1-18 18H50L32 88V70h-6A18 18 0 0 1 8 52V32a18 18 0 0 1 18-18z', 'a'), line('M27 38q6-9 12 0M61 38q6-9 12 0', 5), fill('M37 47h26a13 12 0 0 1-26 0z', 'k')],
    cards: [fill('M14 28l34-12a7 7 0 0 1 9 4l18 50a7 7 0 0 1-4 9L37 91a7 7 0 0 1-9-4L10 37a7 7 0 0 1 4-9z', 'k'), fill(R(44, 14, 46, 64, 9), 'a'), eyes(67, 38, 'k'), fill('M55 50h24a12 12 0 0 1-24 0z', 'k')],
    comic: [fill('M20 8h34a14 14 0 0 1 14 14v10a14 14 0 0 1-14 14H36L24 57V45A14 14 0 0 1 8 32V22A14 14 0 0 1 20 8z', 'k'), line('M24 27h26', 5, 'p'), fill('M50 50h28a14 14 0 0 1 14 14v8a14 14 0 0 1-12 14v10L68 86H50a14 14 0 0 1-14-14v-8a14 14 0 0 1 14-14z', 'a'), dot(52, 68, 3.6, 'k'), dot(64, 68, 3.6, 'k'), dot(76, 68, 3.6, 'k')],
    clash: [fill('M8 14h40v44H28L16 70V58H8z', 'a'), fill('M92 30H52v44h20l12 12V74h8z', 'k'), eyes(28, 34, 'k'), eyes(72, 50), fill('M20 43h16a8 7 0 0 1-16 0z', 'k'), line('M65 64q7-7 14 0', 4, 'p')],
    saga: [fill(R(14, 8, 72, 58, 8), 'k'), fill('M50 48C36 38 30 31 30 24a10 10 0 0 1 20-3 10 10 0 0 1 20 3c0 7-6 14-20 24z', 'a'), line('M24 78h52M34 90h32', 6, 'a')],
    tone: [dot(38, 40, 32, 'a'), eyes(34, 34, 'k'), fill(C(38, 53, 9, 11), 'k'), line('M76 26q10 14 0 28M88 16q16 24 0 48', 6), line('M20 88h60', 6)],
    r_ja: [dot(50, 50, 46, '#FFC91F'), line('M22 42l14-8M22 42l14 5M78 42l-14-8M78 42l-14 5', 5, INK), fill('M26 56h48a24 25 0 0 1-48 0z', INK), fill('M36 74a16 10 0 0 1 28 0a24 24 0 0 1-28 0z', '#FF5D5D')],
    halves: [fill('M46 14C24 14 8 30 8 51s16 37 38 37z', 'a'), line('M46 51L22 32M46 51H14M46 51L22 70', 4, 'p'), fill('M56 14c22 0 38 16 38 37S78 88 56 88z', 'k'), line('M56 51l24-19M56 51h32M56 51l24 19', 4, 'p')],
    meyou: [dot(26, 32, 17, 'a'), dot(74, 32, 17, 'k'), fill('M4 90c0-22 9-33 22-33s22 11 22 33z', 'a'), fill('M52 90c0-22 9-33 22-33s22 11 22 33z', 'k'), line('M36 76h28M56 68l9 8-9 8', 5, 'p')],
    meld: [fill(R(4, 12, 54, 40, 12), 'a'), fill(R(42, 48, 54, 40, 12), 'k'), line('M16 26h30M16 38h18', 5, 'p'), line('M54 62h30M54 74h18', 5, 'p')],
    blind: [fill(C(50, 50, 42), 'a'), fill(R(4, 34, 92, 22, 8), 'k'), line('M92 44l8 16M92 46l12 2', 5), line('M36 74q14 10 28 0', 5)],
    sync: [line(C(34, 50, 26), 9, 'a'), line(C(66, 50, 26), 9), dot(50, 50, 7)],
    legs: [line('M34 8v46l-14 34h16', 12, 'a'), line('M66 8v46l14 34H64', 12), fill(R(24, 34, 52, 15, 6), 'g'), line('M44 34v15M56 34v15', 4)],
    talk: [fill('M8 16h58a8 8 0 0 1 8 8v28a8 8 0 0 1-8 8H34L18 74V60H8a8 8 0 0 1-8-8V24a8 8 0 0 1 8-8z', 'a'), fill('M50 40h42a8 8 0 0 1 8 8v26a8 8 0 0 1-8 8h-4v14L74 82H50a8 8 0 0 1-8-8V48a8 8 0 0 1 8-8z', 'k'), fill('M71 74c-9-6-13-11-13-16a6 6 0 0 1 13-3 6 6 0 0 1 13 3c0 5-4 10-13 16z', 'p')],
    dares: [fill(R(12, 6, 76, 88, 14), 'k'), fill('M50 74C32 62 24 52 24 41a13 13 0 0 1 26-5 13 13 0 0 1 26 5c0 11-8 21-26 33z', 'a')],
    stakes: [fill(C(44, 52, 40), 'g'), line(C(44, 52, 24), 5, 'p'), fill(R(66, 6, 26, 40, 8), 'a'), line('M66 20h26', 5), line('M20 84l8 10M44 92v10M68 84l-6 12', 5, 'a')],
    mirror: [fill(C(40, 38, 32), 'k'), fill(C(40, 38, 23), 'a'), line('M63 63l26 28', 14), line('M31 32q0-8 9-8 9 0 9 7 0 6-9 9v5', 6, 'p'), dot(40, 52, 4, 'p')],
    champions: [fill('M24 10h52v26c0 18-11 30-26 30S24 54 24 36z', 'a'), line('M24 18H8c0 18 6 26 18 28M76 18h16c0 18-6 26-18 28', 7), fill(R(44, 62, 12, 16, 2), 'k'), fill(R(28, 76, 44, 16, 6), 'k')],
    dare: [fill('M8 40l52-26v64L8 58z', 'a'), fill(R(2, 38, 18, 22, 6), 'k'), line('M24 62l6 24h12l-6-20', 8), line('M72 30l16-10M76 46h20M72 62l16 10', 7)],
    nitro: [fill(R(22, 26, 56, 66, 18), 'a'), fill(R(36, 8, 28, 22, 6), 'k'), fill(R(22, 48, 56, 22, 0), 'k'), line('M36 59h28', 5, 'p'), line('M8 40l-6-6M8 60H0M92 40l6-6M92 60h8', 6)],
    waiter: [fill('M30 6h40c2 26-6 38-20 38S28 32 30 6z', 'a'), line('M50 42v22', 7), line('M36 66h28', 7), fill(R(4, 76, 92, 13, 6), 'k')],
    western: [fill('M30 10h40l4 30H26z', 'k'), fill('M2 38c30 12 66 12 96 0 0 14-20 22-48 22S2 52 2 38z', 'k'), line('M28 36c14 5 30 5 44 0', 7, 'a'), fill('M34 66h32c2 16-6 26-16 26s-18-10-16-26z', 'a'), line('M38 78q6-5 12 0 6-5 12 0', 5)],
    cowboy: [fill('M30 34h40l4 30H26z', 'k'), fill('M2 62c30 12 66 12 96 0 0 14-20 22-48 22S2 76 2 62z', 'k'), line('M28 60c14 5 30 5 44 0', 7, 'a')],
    freeze: [fill(R(16, 76, 68, 17, 5), 'k'), dot(50, 20, 15, 'a'), fill('M30 38h40v20l-8 16H38l-8-16z', 'a'), line('M32 42L14 54l10 14M68 42l16-14-8-14', 9, 'a')],
    bottle: [fill('M38 30h24c0 12 14 14 14 30v24a8 8 0 0 1-8 8H32a8 8 0 0 1-8-8V60c0-16 14-18 14-30z', 'a'), fill(R(37, 20, 26, 14, 4), 'k'), fill(R(24, 60, 52, 18, 0), 'k'), dot(50, 8, 5, 'a'), dot(33, 11, 3.6, 'k'), dot(67, 10, 4, 'k')],
    safe: [fill(R(6, 10, 88, 76, 12), 'k'), fill(C(50, 48, 27), 'a'), line('M50 48V28M50 48l17 10M50 48L33 58', 6), dot(50, 48, 7), fill(R(16, 86, 14, 9, 2), 'k'), fill(R(70, 86, 14, 9, 2), 'k')],
    duet: [dot(28, 20, 12, 'a'), line('M28 34v28l-10 28M28 62l12 26M28 42l-20-10M28 42l18-14', 9, 'a'), dot(72, 20, 12), line('M72 34v28l-12 26M72 62l10 28M72 42L54 28M72 42l20-10', 9)],
    tremor: [fill(R(2, 14, 96, 72, 14), 'k'), line('M12 50h18l7-20 11 40 9-28 7 8h24', 7, 'a')],
    wire: [line('M4 72C20 10 40 10 50 50s28 38 46-22', 8), line(C(50, 50, 17), 8, 'a'), line('M50 67v27', 9, 'a')],
    angle: [line('M12 84h80', 9), line('M12 84L70 22', 9, 'a'), line('M54 84A42 42 0 0 0 41 53', 6)],
    micro: [fill(R(30, 14, 40, 72, 9), 'k'), fill(R(36, 24, 28, 46, 3), 'a'), line('M18 26C6 40 6 60 18 74M82 26c12 14 12 34 0 48', 7, 'a'), dot(50, 78, 3.4, 'p')],
    bowl: [fill('M66 8c9 0 10 10 7 18-2 7 9 18 9 34 0 14-5 30-16 30S50 74 50 60c0-16 11-27 9-34-3-8-2-18 7-18z', 'a'), line('M58 34h16', 6), fill(C(28, 66, 25), 'k'), dot(22, 56, 3.4, 'p'), dot(32, 54, 3.4, 'p'), dot(28, 65, 3.4, 'p')],
    katana: [line('M90 8C70 40 52 56 32 70', 10, 'a'), line('M24 58l18 22', 8), line('M30 72L10 90', 11)],
    tennis: [line('M42 4a28 34 0 1 0 .1 0z', 8), line('M42 6v64M18 28h48M16 46h52', 3), line('M42 72v24', 11, 'a'), dot(82, 74, 14, 'a')],
    fishing: [line('M10 94L64 10', 8), line('M64 10v44', 3.5), line('M64 54v10a8 8 0 1 0 12 0', 5), fill('M24 62c14-12 28-12 40 2-12 14-26 14-40 2l-12 10V52z', 'a'), dot(54, 62, 3)],
    marbles: [fill(R(4, 24, 92, 60, 14), 'k'), dot(28, 60, 13, 'a'), dot(57, 62, 11, 'p'), dot(78, 60, 9, 'a'), line('M22 56c2-4 5-6 8-6', 4, 'p')],
    wheel: [line(C(50, 50, 40), 12), line('M50 52v36M50 50H12M50 50h38', 9), dot(50, 50, 13, 'a'), line('M22 22a40 40 0 0 1 56 0', 12, 'a')],
    // ---------- las temporadas ----------
    santa: [fill('M16 66C18 34 34 14 58 12c20-1 32 12 34 30l-10 2c-3-8-8-12-14-12 8 10 12 22 12 34z', '#E23B3B'), line('M58 12c-6 14-4 34 4 54', 5, '#B92B2B'), dot(88, 48, 9, '#fff'), fill(R(8, 62, 78, 22, 11), '#fff'), dot(38, 73, 3.5, 'a'), dot(56, 73, 3.5, 'a')],
    vineleaf: [fill('M50 6C58 20 70 14 88 20c-4 14 8 22 6 38-14 0-16 10-26 22-8-2-12 2-18 14-6-12-10-16-18-14C22 68 20 58 6 58c-2-16 10-24 6-38 18-6 30 0 38-14z', '#3FB56A'), line('M50 22v64M50 52L26 34M50 52l24-18M50 72L32 62M50 72l18-10', 4, '#2E8B4E')],
    grapes: [line('M52 26C52 16 58 10 68 8', 6, '#2E8B4E'), fill('M52 22C38 10 26 14 20 22c12 8 24 8 32 0z', '#3FB56A'), fill(C(30, 38, 12.5) + C(53, 36, 12.5) + C(75, 40, 12.5) + C(41, 56, 12.5) + C(64, 57, 12.5) + C(52, 75, 12.5), '#A6D84B'), fill(C(26, 34, 3.4) + C(49, 32, 3.4) + C(71, 36, 3.4) + C(37, 52, 3.4) + C(60, 53, 3.4) + C(48, 71, 3.4), '#EAF7C0')],
    roscon: [{ d: C(50, 53, 43, 37) + C(50, 51, 16, 12), f: '#E09B45', o: 1 }, line('M50 28c22 0 32 10 32 23S72 74 50 74 18 64 18 51s10-23 32-23z', 8, '#F6C878'), fill(R(44, 20, 14, 9, 4), '#E2483F'), fill(R(76, 44, 9, 14, 4), '#2FBF71'), fill(R(40, 74, 14, 9, 4), '#FF9330'), fill(R(15, 46, 9, 14, 4), '#E2483F'), dot(68, 31, 3.4, '#fff'), dot(31, 32, 3.4, '#fff'), dot(70, 70, 3.4, '#fff'), dot(28, 68, 3.4, '#fff')],
    battle: [line('M12 82L40 58M8 60l18-12M34 90l12-14', 5.5, 'k', 0.3), dot(62, 38, 30, '#B7D3F1'), dot(59, 34, 24, '#EDF5FD'), line(C(62, 38, 30), 5), dot(54, 30, 4, '#D5E5F8'), dot(70, 26, 3, '#D5E5F8')],
    masks: [fill('M6 34c14-8 30-6 44 4 14-10 30-12 44-4 0 26-10 40-24 40-10 0-14-8-20-14-6 6-10 14-20 14C16 74 6 60 6 34z', 'a'), fill('M18 44c8-5 18-3 23 6-8 6-18 5-23-6zM82 44c-8-5-18-3-23 6 8 6 18 5 23-6z', 'k'), line('M50 38C46 24 48 14 54 6M50 38c-10-8-14-16-14-26M50 38c8-8 16-14 28-16', 5.5, '#FFC91F'), dot(50, 34, 6, '#FF5D5D')],
    eggs: [fill('M34 14c15 0 26 24 26 42S50 88 34 88 8 74 8 56s11-42 26-42z', 'a'), line('M10 48l8 6 8-6 8 6 8-6 8 6 8-6', 5, '#fff'), dot(24, 68, 4, '#fff'), dot(38, 72, 4, '#fff'), dot(34, 32, 4, '#fff'), fill('M72 40c12 0 20 16 20 30S84 92 72 92 52 84 52 70s8-30 20-30z', '#FFC91F'), line('M55 62q17 8 34 0M54 76q18 8 36 0', 5, '#FF5D5D')],
    cheat: [fill(R(16, 8, 58, 78, 7), '#fff'), line(R(16, 8, 58, 78, 7), 5), line('M28 28h34M28 42h34M28 56h20', 5, 'a'), fill(poly([[52, 78], [84, 40], [95, 50], [64, 88], [49, 92]], 4), '#FFC91F'), fill(poly([[52, 78], [64, 88], [49, 92]], 2), 'k')],
    doors: [fill('M20 94V34a30 28 0 0 1 60 0v60z', 'k'), fill('M28 94V36a22 20 0 0 1 44 0v58z', 'a'), line('M50 18v76', 3, 'k', 0.35), dot(43, 60, 3.6, 'k'), dot(57, 60, 3.6, 'k'), fill('M36 34q6-6 11 1-5 6-11-1zM64 34q-6-6-11 1 5 6 11-1z', '#FFE58A'), fill(R(12, 90, 76, 7, 3), 'k')],
    chestnut: [fill('M50 10c4 10 40 18 40 46 0 22-18 34-40 34S10 78 10 56C10 28 46 20 50 10z', '#8A4B2A'), fill('M14 66q36 18 72 0c-5 15-19 24-36 24S19 81 14 66z', '#E3BE92'), line('M28 40c4-7 9-10 15-12', 5.5, '#C58A60')],
    cupid: [fill('M54 82C26 64 16 50 16 34a19 19 0 0 1 38-8 19 19 0 0 1 38 8c0 16-10 30-38 48z', '#FF4F79'), line('M30 32q2-7 9-8', 5, '#FFB3C6'), line('M6 88L84 16', 6), fill(poly([[96, 5], [90, 28], [74, 11]], 4), 'k'), line('M6 88l2-16M6 88l16-2M16 79l2-16M16 79l16-2', 5, '#FFC91F')],
    dictate: [fill(R(10, 10, 24, 24, 5) + R(66, 10, 24, 24, 5) + R(38, 38, 24, 24, 5), 'a'), fill(R(38, 10, 24, 24, 5) + R(10, 66, 24, 24, 5), 'k'), fill(R(10, 38, 24, 24, 5) + R(66, 38, 24, 24, 5) + R(38, 66, 24, 24, 5) + R(66, 66, 24, 24, 5), 'g')],
    topfour: [fill(R(36, 12, 56, 13, 6.5), 'a'), fill(R(36, 33, 44, 13, 6.5), 'k'), fill(R(36, 54, 32, 13, 6.5), 'g'), fill(R(36, 75, 20, 13, 6.5), 'g'), dot(18, 18.5, 9, 'a'), dot(18, 39.5, 7.5, 'k'), dot(18, 60.5, 7.5, 'g'), dot(18, 81.5, 7.5, 'g')],
    // Piezas y ambiente.
    snowball: [dot(50, 50, 40, '#B7D3F1'), dot(46, 45, 32, '#EDF5FD'), line(C(50, 50, 40), 5)],
    balloonw: [fill('M50 10c22 0 34 16 34 34S68 82 50 84C32 82 16 62 16 44S28 10 50 10z', '#4C9BFF'), fill(poly([[50, 82], [58, 94], [42, 94]], 3), '#2B6CC4'), line('M30 40c1-9 6-15 14-17', 6, '#D8EBFF')],
    kingfig: [fill('M22 92c0-24 12-34 28-34s28 10 28 34z', '#7A4FD6'), dot(50, 46, 20, '#F2C79E'), fill('M34 52q16 26 32 0-6 26-16 26T34 52z', '#6B4A36'), dot(43, 44, 3, 'k'), dot(57, 44, 3, 'k'), fill(poly([[30, 34], [27, 10], [40, 20], [50, 6], [60, 20], [73, 10], [70, 34]], 3), '#FFC91F')],
    bean: [fill('M30 14c24-8 42 6 36 24-4 12 4 16 4 28 0 18-20 28-36 16C10 64 4 24 30 14z', '#7E5A34'), line('M30 30c-7 12-4 28 6 38', 6, '#B58B58')],
    burr: [fill(poly(ngon(18, 47, 0, 50, 50, 33), 1), '#6E8B3D'), dot(50, 50, 27, '#8FAF4F'), dot(42, 47, 3.6, 'k'), dot(58, 47, 3.6, 'k'), line('M42 60q8-6 16 0', 4)],
    goldnut: [fill('M50 10c4 10 40 18 40 46 0 22-18 34-40 34S10 78 10 56C10 28 46 20 50 10z', '#FFC91F'), fill('M14 66q36 18 72 0c-5 15-19 24-36 24S19 81 14 66z', '#FFF0B8'), line('M28 40c4-7 9-10 15-12', 5.5, '#fff')],
    broken2: [fill('M48 86C18 66 8 52 8 34a21 21 0 0 1 40-9l-8 17 14 10-12 14z', '#8A8FA3'), fill('M56 84c28-19 36-33 36-50a21 21 0 0 0-37-10l-6 16 15 10-12 16z', '#6A6F85')],
    goldheart: [fill('M50 90C18 68 6 52 6 34a22 22 0 0 1 44-9 22 22 0 0 1 44 9c0 18-12 34-44 56z', '#FFC91F'), line('M20 32q2-10 12-11', 6, '#FFF0B8')],
    loveheart: [fill('M50 90C18 68 6 52 6 34a22 22 0 0 1 44-9 22 22 0 0 1 44 9c0 18-12 34-44 56z', '#FF4F79'), line('M20 32q2-10 12-11', 6, '#FFB3C6')],
    shovel: [line('M50 8v44', 9, '#B5793F'), line('M34 8h32', 9, '#B5793F'), fill('M28 50h44v18c0 14-12 24-22 28-10-4-22-14-22-28z', '#8E95AB')],
    candy: [fill(poly([[2, 28], [32, 50], [2, 72]], 6) + poly([[98, 28], [68, 50], [98, 72]], 6), '#FF9330'), dot(50, 50, 27, '#FF5DA2'), line('M36 32c12 8 14 24 6 40M56 27c14 12 14 34 4 48', 6, '#fff')],
    ghost: [fill('M14 92V46a36 38 0 0 1 72 0v46L74 82 62 92 50 82 38 92 26 82z', '#fff'), line('M14 92V46a36 38 0 0 1 72 0v46L74 82 62 92 50 82 38 92 26 82z', 5), dot(38, 42, 5.5, 'k'), dot(62, 42, 5.5, 'k'), fill(C(50, 60, 7, 9), 'k')],
    tree: [fill(R(43, 80, 14, 14, 3), '#8A5A3C'), fill(poly([[50, 6], [78, 40], [22, 40]], 5) + poly([[50, 24], [86, 64], [14, 64]], 5) + poly([[50, 42], [94, 86], [6, 86]], 5), '#1F9D57'), line('M28 52q22 10 40-2M20 74q32 10 58-4', 4, '#FFE58A'), dot(40, 42, 5, '#FF5D5D'), dot(62, 60, 5, '#FFC91F'), dot(36, 74, 5, '#4C9BFF'), dot(70, 78, 5, '#FF5D5D'), fill(poly(ngon(5, 12, 0, 50, 8, 5), 2), '#FFC91F')],
    flake: [line('M50 6v88M12 28l76 44M88 28L12 72M50 24l-11-11M50 24l11-11M50 76l-11 11M50 76l11 11M28 37l-15 3M28 37l-4-15M72 63l15-3M72 63l4 15M72 37l15 3M72 37l4-15M28 63l-15-3M28 63l-4 15', 6, 'a')],
    daisy: [fill([0, 1, 2, 3, 4, 5, 6, 7].map(function (i) { var t = i * Math.PI / 4; return C(50 + Math.cos(t) * 29, 50 + Math.sin(t) * 29, 15); }).join(''), '#fff'), dot(50, 50, 18, '#FFC91F')],
    shades: [fill('M4 32h92l-4 12c-4 22-14 28-24 28-12 0-16-12-18-22-2 10-6 22-18 22C22 72 12 66 8 44z', 'k'), line('M18 42l12 18M62 42l12 18', 5, '#8C93AD'), line('M4 34C10 30 16 30 22 32M96 34c-6-4-12-4-18-2', 6)],
    pumpkin: [line('M50 24c0-8 4-14 12-16', 8, '#2E8B4E'), fill(C(28, 56, 23, 31) + C(72, 56, 23, 31), '#E56A14'), fill(C(50, 56, 25, 34), '#FF8A2A'), fill('M28 44l14 10H22zM72 44l6 10H58zM22 64q28 14 56 0-8 20-28 20T22 64z', 'k'), fill(R(42, 68, 8, 7, 1), '#FF8A2A')],
    bat: [fill('M50 34l6-10 4 10c10-8 22-8 36-4-10 6-10 14-12 22-8-4-14-2-18 6-4-4-10-2-16 10-6-12-12-14-16-10-4-8-10-10-18-6-2-8-2-16-12-22 14-4 26-4 36 4l4-10z', 'k')],
    leaf: [fill('M50 4c30 20 38 46 0 80C12 50 20 24 50 4z', 'a'), line('M50 24v72M50 44l14-10M50 58L34 46', 4.5, 'k', 0.35)],
    shell: [fill('M50 90C20 88 6 66 10 40 22 16 78 16 90 40c4 26-10 48-40 50z', 'a'), line('M50 86V24M44 86L26 30M56 86L74 30', 4, 'k', 0.25)],
    petal: [fill('M50 6c26 22 30 58 0 88C20 64 24 28 50 6z', '#FF9BC0')],
    omelet: [fill(C(40, 64, 36, 15), 'k'), line('M70 60l26-14', 9), fill(C(42, 28, 27, 12), 'a'), fill(C(36, 25, 7, 3), 'p'), line('M14 46c-4-6-4-12 0-18M72 40c4-5 5-10 3-16', 4, 'a')],
    golf: [line('M34 90V8', 7), fill('M37 8l40 15-40 16z', 'a'), fill(C(40, 90, 30, 6), 'k', 0.25), dot(74, 80, 11, 'p'), line(C(74, 80, 11), 3)],
    moles: [fill('M22 76V46a28 28 0 0 1 56 0v30z', 'a'), dot(39, 44, 4.5, 'k'), dot(61, 44, 4.5, 'k'), fill(C(50, 55, 9, 6), 'k'), fill(R(44, 61, 12, 9, 2), 'p'), fill(C(50, 80, 44, 13), 'k'), fill(C(50, 76, 30, 5), 'g', 0.4)],
    spike: [fill(poly(ngon(13, 46, 0, 50, 56, 32), 2), 'k'), fill(C(50, 62, 25, 20), 'a'), dot(41, 58, 4, 'k'), dot(59, 58, 4, 'k'), dot(50, 67, 5, 'k')],
    snap: [fill(R(6, 44, 46, 50, 8), 'p'), line(R(6, 44, 46, 50, 8), 4), fill(C(29, 69, 11), 'a'), fill(R(48, 34, 46, 46, 16), 'a'), line('M54 38V16M66 34V8M78 34V10M89 40V20', 10, 'a'), line('M50 58L36 44', 11, 'a'), line('M14 32L6 20M30 28l-2-14', 5)],
    stroop: [fill('M50 8c-26 0-44 18-44 42s18 42 42 42c8 0 10-6 6-12-5-8 0-15 9-15h12c12 0 19-8 19-20C94 22 74 8 50 8z', 'k'), dot(28, 46, 8, 'a'), dot(44, 27, 8, 'p'), dot(66, 28, 8, 'a'), dot(79, 45, 7, 'g')],
    upto: [fill(R(4, 4, 42, 42, 10), 'a'), fill(R(54, 4, 42, 42, 10), 'k'), fill(R(4, 54, 42, 42, 10), 'k'), fill(R(54, 54, 42, 42, 10), 'a'), line('M20 19l6-5v23', 6), line('M67 18c2-7 16-6 15 2 0 6-9 9-15 16h16', 5.5, 'p'), line('M17 65h14l-7 8c9-1 11 13-1 13-4 0-6-1-8-4', 5.5, 'p'), line('M80 88V64L67 80h19', 5.5)],
    slice: [fill('M46 14A38 38 0 0 0 46 90z', 'a'), fill('M56 10a38 38 0 0 1 0 76z', 'a'), dot(32, 40, 5, 'p'), dot(34, 66, 5, 'p'), dot(70, 34, 5, 'p'), dot(74, 60, 5, 'p'), line('M51 2v96', 5)],
    circle: [line('M56 12A38 38 0 1 1 33 18', 9, 'a'), fill('M50 22L42 2l22 6z', 'k'), dot(50, 51, 5, 'k')],
    crane: [line('M50 2v26', 7), fill(R(34, 24, 32, 13, 5), 'k'), line('M38 36L22 52l8 16M62 36l16 16-8 16', 7), dot(38, 64, 9, 'a'), dot(62, 64, 9, 'a'), dot(50, 76, 20, 'a'), dot(43, 73, 3, 'k'), dot(57, 73, 3, 'k'), line('M45 82q5 4 10 0', 3)],
    plush: [dot(24, 24, 14, 'a'), dot(76, 24, 14, 'a'), dot(24, 24, 6, 'p'), dot(76, 24, 6, 'p'), dot(50, 54, 40, 'a'), dot(35, 48, 5, 'k'), dot(65, 48, 5, 'k'), fill(C(50, 65, 14, 10), 'p'), dot(50, 61, 4, 'k')],
    pod: [fill('M50 4c18 8 24 24 24 40v14H26V44C26 28 32 12 50 4z', 'a'), line('M28 56L12 78M72 56l16 22M6 80h14M80 80h14', 7), fill(R(36, 58, 28, 8, 3), 'k'), fill('M42 66h16l4 10H38z', 'k')],
    mole: [fill('M10 96V46a40 40 0 0 1 80 0v50z', 'a'), dot(33, 42, 6, 'k'), dot(67, 42, 6, 'k'), fill(C(50, 58, 13, 9), 'k'), fill(R(41, 66, 18, 14, 3), 'p'), line('M50 67v12', 2.5), line('M8 56l14 4M8 70l14-2M92 56l-14 4M92 70l-14-2', 3)],
    lander: [fill('M50 4c18 8 24 24 24 40v14H26V44C26 28 32 12 50 4z', 'a'), dot(50, 34, 11, 'p'), line(C(50, 34, 11), 4), line('M28 56L12 78M72 56l16 22M6 80h14M80 80h14', 7), fill(R(36, 58, 28, 8, 3), 'k'), fill('M40 70h20L50 96z', 'p')],
    broken: [fill('M50 92C20 72 7 54 7 34A22 22 0 0 1 46 20L38 40l16 14-10 18z', '#8E90A0'), fill('M56 90C80 72 93 54 93 34A22 22 0 0 0 54 22L48 38l16 14-10 20z', '#B4B6C4')],
    r_love: [fill('M50 92C20 72 7 54 7 34A22 22 0 0 1 50 24 22 22 0 0 1 93 34C93 54 80 72 50 92z', '#FF5D7A'), line('M22 36c0-7 4-11 10-12', 6, '#fff')],
    r_wow: [dot(50, 50, 46, '#A583FF'), fill(C(34, 38, 8, 11) + C(66, 38, 8, 11), '#fff'), dot(34, 40, 4.5, INK), dot(66, 40, 4.5, INK), fill(C(50, 72, 11, 14), INK)],
    r_zz: [dot(50, 50, 46, '#9FB4C9'), line('M24 46q8 7 16 0M60 46q8 7 16 0M40 72h20', 5, INK), line('M62 12h14L62 28h14', 5, INK)],
    likely: [dot(18, 74, 14, 'k'), dot(82, 74, 14, 'k'), dot(50, 70, 18, 'a'), eyes(50, 67, 'k'), fill(poly([[34, 26], [66, 26], [50, 44]], 5), 'k'), fill(R(44, 6, 12, 24, 4), 'k')],
    impostor: [dot(50, 58, 34, 'a'), fill('M30 34l5-20a7 7 0 0 1 9-4l6 2 6-2a7 7 0 0 1 9 4l5 20z', 'k'), fill(R(8, 31, 84, 9, 4.500), 'k'), fill(R(24, 48, 23, 15, 7) + R(53, 48, 23, 15, 7) + R(44, 52, 12, 4, 0), 'k'), line('M42 76h16', 4)],

    crossword: [fill([6, 29, 52, 75].map(function (x) { return R(x, 40, 20, 20, 5); }).join(''), 'a'), fill(R(52, 17, 20, 20, 5) + R(52, 63, 20, 20, 5) + R(6, 63, 20, 20, 5), 'k')],
    search: [line('M22 22l56 56', 27, 'a'), fill([22, 50, 78].map(function (y) { return [22, 50, 78].map(function (x) { return C(x, y, 7); }).join(''); }).join(''), 'k')],
    hidden: [fill(R(10, 10, 24, 24, 6) + R(38, 38, 24, 24, 6), 'g'), fill(R(38, 10, 24, 24, 6) + R(66, 10, 24, 24, 6) + R(10, 38, 24, 24, 6), 'k'), fill(R(66, 38, 24, 24, 6) + R(10, 66, 24, 24, 6) + R(38, 66, 24, 24, 6) + R(66, 66, 24, 24, 6), 'a')],
    panel: [fill(R(6, 28, 26, 44, 7) + R(68, 28, 26, 44, 7), 'k'), fill(R(37, 22, 26, 56, 7), 'a'), line('M43.500 62l6.500-24 6.500 24M46 54h8', 4.5)],
    letters: [fill(poly([[34, 6], [92, 20], [78, 78], [20, 64]], 11), 'k'), fill(R(8, 30, 60, 60, 13), 'a'), line('M26 76V50l24 26V50M29 40q5-5 9-1t9-1', 6)],
    taboo: [dot(50, 50, 40, 'a'), fill(C(37, 42, 4.6, 7) + C(63, 42, 4.6, 7), 'k'), fill(poly([[26, 58], [74, 58], [74, 76], [26, 76]], 5), 'k'), line('M40 62l10 10m0-10L40 72M56 62l10 10m0-10L56 72', 3.5, 'p')],
    mime: [fill(R(28, 40, 46, 42, 16) + R(28, 14, 10, 46, 5) + R(40, 6, 10, 50, 5) + R(52, 8, 10, 50, 5) + R(64, 18, 10, 44, 5), 'a'), line('M33 66L15 50', 11, 'a'), fill(R(26, 84, 50, 12, 6), 'k')],
    duel: [fill('M46 12a38 38 0 0 0 0 76z', 'a'), fill('M54 12a38 38 0 0 1 0 76z', 'k'), fill(C(27, 46, 3.600, 5.600) + C(38, 46, 3.600, 5.600), 'k'), fill(C(62, 46, 3.600, 5.600) + C(73, 46, 3.600, 5.600), 'p')],
    sun: [dot(50, 50, 24, 'a'), line('M50 6v10M50 84v10M6 50h10M84 50h10M19 19l7 7M74 74l7 7M81 19l-7 7M26 74l-7 7', 8, 'a')],
    moon: [fill('M62 8a43 43 0 1 0 30 58A36 36 0 0 1 62 8z', 'k')],
    foot: [fill(C(50, 34, 20, 28) + C(50, 80, 14, 14), 'k')],
    fist: [fill(R(16, 32, 68, 46, 18), 'k'), line('M34 34v18M50 34v18M66 34v18', 4, 'p')],

    // ---------- juegos y objetos de la tercera tanda ----------
    boggle: [line('M24 26L50 50 24 76', 15, 'a'), fill(R(8, 8, 32, 32, 9) + R(8, 60, 32, 32, 9) + R(34, 34, 32, 32, 9), 'k'), fill(R(62, 62, 30, 30, 9) + R(62, 8, 30, 30, 9), 'g'), line('M18 32l6-15 6 15M20.500 27h7M45 43h10M45 50h8M45 57h10M45 43v14M30 68q-10-3-10 3t5 5 4 7-10 2', 3.6, 'p')],
    codes: [fill(R(8, 14, 38, 24, 7) + R(54, 62, 38, 24, 7), 'k'), fill(R(54, 14, 38, 24, 7) + R(8, 62, 38, 24, 7), 'a'), line('M50 38v24M27 38v24M73 38v24', 5), dot(27, 26, 4, 'p'), dot(73, 74, 4, 'p')],
    survey: [fill(R(8, 12, 84, 21, 8), 'a'), fill(R(8, 40, 84, 21, 8) + R(8, 68, 84, 21, 8), 'k'), line('M20 22.500h34M20 50.500h22M20 78.500h28', 5, 'p'), dot(78, 22.500, 6, 'k'), dot(78, 50.500, 6, 'a'), dot(78, 78.500, 6, 'a')],
    wave: [fill('M6 74a44 44 0 0 1 88 0z', 'k'), fill('M50 74L62 32a44 44 0 0 1 24 17z', 'a'), line('M50 74L36 40', 6, 'p'), dot(50, 74, 10, 'a')],
    sketch: [fill(R(6, 34, 40, 52, 8) , 'k'), fill(R(54, 34, 40, 52, 8), 'a'), line('M15 70q6-22 11-8t10-12', 5, 'p'), line('M63 70q6-22 11-8t10-12', 5, 'k'), line('M30 24L40 8', 9, 'a'), line('M70 24L60 8', 9)],
    splat: [fill('M50 8c10 12 26 4 32 16s10 12 8 24 4 18-6 24-10 18-24 16-20 6-30-2-22-6-22-20 4-18 2-28 10-18 20-18S42 18 50 8z', 'a'), fill('M50 12c10 12 26 0 32 12s10 12 8 24 4 18-6 24-10 18-24 16l-10 1z', 'k'), dot(16, 16, 6, 'a'), dot(90, 90, 6, 'k')],
    boats: [fill('M6 52h88c-3 18-14 26-26 26H32C20 78 9 70 6 52z', 'a'), dot(34, 38, 12, 'k'), dot(62, 38, 12, 'k'), eyes(37, 36), eyes(65, 36), line('M46 46L30 90M74 46L58 90', 5.5), line('M4 92q8-6 16 0t16 0 16 0 16 0 16 0 12-2', 4, 'g')],
    oar: [line('M74 12L42 58', 7), fill(poly([[44, 46], [58, 58], [32, 94], [14, 80]], 12), 'k')],
    thieves: [dot(50, 48, 36, 'a'), fill('M14 40q36-12 72 0l-3 17q-33 10-66 0z', 'k'), fill(C(36, 48, 6) + C(64, 48, 6), 'p'), fill(C(38, 48, 2.6) + C(66, 48, 2.6), 'k'), line('M42 70q8 5 16 0', 4.5), fill('M66 74c12-6 30 2 28 14s-32 10-34 0 2-12 6-14z', 'k')],
    work: [fill(R(8, 34, 84, 52, 12), 'k'), line('M36 32v-8a8 8 0 0 1 8-8h12a8 8 0 0 1 8 8v8', 7), fill(R(8, 54, 84, 7, 0), 'a'), fill(R(42, 48, 16, 18, 5), 'a')],
    eye: [fill('M4 50Q26 18 50 18T96 50Q74 82 50 82T4 50z', 'k'), dot(50, 50, 21, 'a'), dot(50, 50, 10, 'k'), dot(56, 44, 4, '#fff')],
    rocket: [fill('M50 4c18 14 22 36 18 60H32C28 40 32 18 50 4z', 'a'), fill('M31 44L14 68l18 2zM69 44l17 24-18 2z', 'k'), dot(50, 36, 9, 'k'), fill('M38 70h24L50 96z', '#FFC91F')],
    lantern: [line('M38 14a12 12 0 0 1 24 0', 5), fill(R(28, 18, 44, 10, 5) + R(26, 76, 48, 12, 6), 'k'), fill(R(32, 30, 36, 44, 10), '#FF5D5D'), fill('M50 38c9 11 11 15 11 20a11 11 0 0 1-22 0c0-5 2-9 11-20z', '#FFC91F')],
    ice: [fill(R(12, 12, 76, 76, 18), '#8FD6FF'), line('M50 26v48M29 38l42 24M71 38L29 62M43 28l7 6 7-6M43 72l7-6 7 6', 6, '#fff')],
    ink: [fill('M50 6C64 28 82 42 82 62a32 32 0 0 1-64 0C18 42 36 28 50 6z', '#6A5BE8'), line('M32 62a18 18 0 0 0 12 17', 6, '#fff')],
    spin: [line('M80 50a30 30 0 1 1-9-21', 11, '#A583FF'), fill(poly([[60, 34], [88, 36], [84, 8]], 5), '#A583FF')],
    steal: [fill('M38 24h24l8-14H30zM36 30C14 44 8 62 12 76s70 18 76 0S86 44 64 30z', '#D9A441'), line('M36 27h28', 6), line('M63 53a13 14 0 1 0 0 23M37 61h18M37 69h16', 5)],
    mirror: [line('M50 66v28', 11, '#C98F4B'), dot(50, 38, 33, '#C98F4B'), dot(50, 38, 25, '#D6F1FF'), line('M38 42l16-18M48 50l14-15', 5, '#fff')],
    turbo: [fill(poly([[58, 2], [18, 56], [46, 56], [38, 98], [82, 40], [54, 40]], 5), '#FFC91F')],
    gift: [fill(R(12, 40, 76, 48, 9), '#FF83C0'), fill(R(7, 28, 86, 18, 7), '#FF5DA2'), fill(R(43, 28, 14, 60, 0), '#fff'), line('M50 28C30 28 28 8 40 10s10 18 10 18 0-16 10-18 10 18-10 18z', 6, '#FF5DA2')],
    tomato: [fill('M50 26c30-10 44 8 44 28S74 94 50 94 6 74 6 54s14-38 44-28z', '#F0483E'), fill(poly(ngon(5, 25, 0, 50, 27, 8), 3), '#2FBF71'), line('M50 26l4-14', 5, '#2FBF71'), line('M20 54q0-10 8-14', 6, '#fff', 0.6)],
    pie: [fill('M10 56h80L78 86a8 8 0 0 1-7 5H29a8 8 0 0 1-7-5z', '#D98E4A'), line('M34 62l4 24M50 62v24M66 62l-4 24', 4, '#A8622A'), fill('M8 56c-4-14 8-18 14-18 0-14 16-18 28-24 0 12 16 8 18 20 14 0 26 8 24 22z', '#FFF6E8'), dot(52, 14, 9, '#F0483E')],
    slipper: [fill('M6 66C4 50 16 30 40 34c22 4 28 14 46 16 10 2 12 20 2 24-20 8-80 10-82-8z', '#4C9BFF'), fill('M6 66C2 46 18 28 42 34c10 3 6 26-4 32-10 5-28 4-32 0z', '#2B6CC4'), dot(26, 44, 9, '#fff')],
    hen: [fill('M18 48c0-6 6-8 10-4 8 10 14 10 20 0 4-22 12-32 26-32 12 0 16 12 14 24-2 34-12 48-38 48C28 84 18 68 18 48z', '#fff'), line('M18 48c0-6 6-8 10-4 8 10 14 10 20 0 4-22 12-32 26-32 12 0 16 12 14 24-2 34-12 48-38 48C28 84 18 68 18 48z', 3), fill('M62 13c-4-10 6-12 8-6 4-6 12-2 8 6z', '#F0483E'), fill(poly([[87, 22], [100, 29], [87, 34]], 3), '#FF9330'), dot(77, 24, 3.6, INK), line('M44 84v12M56 84v12', 4.5, '#FF9330')],
    kiss: [fill('M50 34C58 18 72 22 94 46 80 66 66 80 50 80S20 66 6 46C28 22 42 18 50 34z', '#FF3D7F'), line('M12 47q19 4 38 0t38 0', 5, '#A3124A')],
    sardine: [fill('M8 50C24 26 54 24 72 44l20-16c4 14 4 30 0 44L72 56C54 76 24 74 8 50z', '#8FB4D6'), fill('M8 50c16 24 46 26 64 6-20 6-44 4-64-6z', '#E6F0F8'), line('M40 34q8 16 0 32M54 36q7 14 0 28', 3.5, '#5F8BB3'), dot(24, 46, 6, '#fff'), dot(24, 46, 3, INK)],
    bucket: [line('M20 36C20 4 80 4 80 36', 5, '#5B5D6C'), fill('M12 34h76l-10 54a8 8 0 0 1-8 6H30a8 8 0 0 1-8-6z', '#FF5D5D'), fill(C(50, 34, 39, 11), '#4C9BFF'), line('M30 33q10-6 20 0t20 0', 4, '#CFE6FF'), line('M22 54h56', 5, '#fff', 0.5)],
    rose: [line('M50 52v44M50 80q-18-2-20-16M50 72q16-2 18-14', 6, '#2FBF71'), fill('M50 58C28 58 22 40 26 20c8 2 12 6 14 10 2-10 6-16 10-20 4 4 8 10 10 20 2-4 6-8 14-10 4 20-2 38-24 38z', '#FF3D6E'), line('M40 30q10 14 20 0', 4, '#B81648')],
    double: [dot(50, 52, 44, '#D99A00'), dot(50, 48, 44, '#FFC91F'), line('M22 36l20 26M42 36L22 62', 8, INK), line('M54 42a11 10 0 1 1 20 6c-4 6-14 10-20 16h23', 8, INK)],
    shield: [fill('M50 4l40 13v28c0 27-18 42-40 51C28 87 10 72 10 45V17z', '#2B6CC4'), fill('M50 14l31 10v21c0 21-13 33-31 41z', '#8CC0FF'), fill('M50 14L19 24v21c0 21 13 33 31 41z', '#4C9BFF'), line('M34 48l12 12 22-24', 8, '#fff')],
    robin: [fill('M4 66C26 60 44 28 62 24c14-3 22 18 34 38-30 10-62 14-92 4z', '#2FBF71'), fill('M4 66c30 10 62 6 92-4-4 14-76 24-92 4z', '#1C8A4F'), fill('M58 42C62 20 76 6 92 4c0 18-10 34-28 42z', '#FF5D5D'), line('M62 44L86 12', 3.5, '#A61F1F')],
    storm: [fill('M26 52a18 18 0 0 1 2-36 22 22 0 0 1 42 2 17 17 0 0 1 4 34z', '#9AA3BC'), dot(26, 74, 10, '#F0483E'), dot(52, 86, 10, '#F0483E'), dot(76, 72, 10, '#F0483E'), line('M26 64l2-5M52 76l2-5M76 62l2-5', 4, '#2FBF71')],
    crown: [fill(poly([[8, 84], [2, 26], [28, 50], [50, 10], [72, 50], [98, 26], [92, 84]], 7), '#FFC91F'), line(poly([[8, 84], [2, 26], [28, 50], [50, 10], [72, 50], [98, 26], [92, 84]], 7), 5, INK), dot(50, 62, 7, '#FF5D5D')],
    mess_tomato: [fill('M50 8c8 12 20-2 28 8s0 18 12 24 4 18 0 26-14 4-20 14-16 0-24 8-18-6-26-8-4-16-12-22 2-18 0-28 14-6 20-12S44 0 50 8z', '#F0483E'), dot(38, 40, 5, '#FFC0A8'), dot(60, 54, 5, '#FFC0A8'), line('M30 84v12M66 82v16', 9, '#F0483E')],
    mess_pie: [fill(wavy(8, 40, 6), '#FFF6E8'), fill(wavy(6, 20, 4, 46, 44), '#FFE2B8'), dot(64, 30, 7, '#F0483E'), line('M34 84v12M62 86v10', 10, '#FFF6E8')],
    mess_slipper: [fill(poly(ngon(9, 48, 0, 50, 50, 28), 4), '#FFC91F'), line('M32 38l36 24M68 38L32 62', 9, INK)],
    mess_sardine: [fill(poly(ngon(9, 48, 0, 50, 50, 28), 4), '#8FD6FF'), line('M34 36q16-10 32 0M34 52q16-10 32 0M38 66q12-8 24 0', 7, INK)],
    mess_rose: [fill('M50 78C28 62 20 50 20 38a15 15 0 0 1 30-6 15 15 0 0 1 30 6c0 12-8 24-30 40z', '#FF3D6E', 0.9), line('M32 38q1-6 7-7', 5, '#fff')],
    mess_hen: [fill('M20 20q18-6 22 14-18 6-22-14zM80 26q-20 0-20 18 18 2 20-18zM24 74q4-20 24-14-4 20-24 14zM74 82q-20-2-18-20 18 2 18 20z', '#fff'), line('M20 20q18-6 22 14-18 6-22-14zM80 26q-20 0-20 18 18 2 20-18zM24 74q4-20 24-14-4 20-24 14zM74 82q-20-2-18-20 18 2 18 20z', 3)],
    mess_kiss: [fill('M50 34C58 18 72 22 94 46 80 66 66 80 50 80S20 66 6 46C28 22 42 18 50 34z', '#FF3D7F', 0.85), line('M12 47q19 4 38 0t38 0', 6, '#fff')],

    // ---------- cuarta tanda ----------
    tutti: [fill(R(8, 10, 84, 80, 12), 'k'), line('M24 34h30M24 52h30M24 70h30', 7, 'p'), dot(74, 34, 8, 'a'), dot(74, 52, 8, 'a'), line('M68 70l5 5 9-11', 6, 'a')],
    order: [fill(R(6, 62, 20, 28, 6) + R(54, 28, 20, 62, 6), 'k'), fill(R(30, 46, 20, 44, 6), 'a'), fill(R(78, 10, 18, 80, 6), 'a'), line('M12 40L46 10M30 9h17v17', 6)],
    zoom: [dot(42, 42, 36, 'k'), dot(42, 42, 25, 'p'), fill(poly(ngon(5, 17, 0, 42, 43, 9), 3), 'a'), line('M70 70l20 20', 14)],
    penalty: [line('M10 82V20a6 6 0 0 1 6-6h68a6 6 0 0 1 6 6v62', 8), line('M30 18v44M50 18v44M70 18v44M14 34h72M14 52h72', 2.4, 'g'), dot(50, 76, 17, 'a'), fill(poly(ngon(5, 7, 0, 50, 76), 1.5), 'k')],
    whosaid: [fill('M24 10h52a16 16 0 0 1 16 16v26a16 16 0 0 1-16 16H52L36 86V68H24A16 16 0 0 1 8 52V26a16 16 0 0 1 16-16z', 'k'), line('M40 32a10 10 0 1 1 15 9c-4 2-5 4-5 7', 6.5, 'a'), dot(50, 58, 4.4, 'a')],
    knowme: [dot(34, 44, 26, 'k'), eyes(38, 40), dot(68, 58, 26, 'a'), eyes(64, 54, 'k'), line('M60 68q8 5 16 0', 4), fill('M80 6c5-7 16-1 12 7-2 5-7 8-12 12-5-4-10-7-12-12-4-8 7-14 12-7z', 'a')],
    floor: [fill(R(6, 58, 26, 26, 6) + R(66, 58, 28, 26, 6), 'k'), fill(poly([[40, 66], [58, 62], [62, 84], [44, 92]], 5), 'g'), dot(50, 30, 20, 'a'), eyes(50, 27, 'k'), dot(50, 39, 3.4, 'k'), line('M22 26v-12M78 26v-12', 5)],
    statues: [dot(28, 46, 22, 'a'), eyes(33, 42, 'k'), line('M10 84h36', 5), fill(R(62, 8, 30, 78, 15), 'k'), dot(77, 26, 8, '#FF5D5D'), dot(77, 48, 8, 'g'), dot(77, 69, 8, 'g')],
    tower: [fill(R(22, 74, 56, 16, 5) + R(32, 38, 46, 16, 5), 'k'), fill(R(26, 56, 50, 16, 5), 'a'), fill(R(12, 10, 44, 16, 5), 'a'), line('M66 18h18M76 10l8 8-8 8', 5)],
    pairs: [fill(poly([[14, 20], [50, 12], [62, 66], [26, 74]], 9), 'k'), fill(poly([[50, 26], [86, 34], [74, 88], [38, 80]], 9), 'a'), dot(62, 57, 10, 'k')],
    pizza: [fill('M50 96L8 24Q50 2 92 24z', '#E9A24B'), fill('M50 88L17 31Q50 15 83 31z', '#FFD84D'), dot(40, 38, 8, '#F0483E'), dot(62, 42, 8, '#F0483E'), dot(50, 64, 7, '#F0483E')],
    icecream: [fill(poly([[26, 46], [74, 46], [50, 98]], 5), '#E9A24B'), line('M36 50l22 28M64 50L42 78', 3, '#B9712B'), fill(C(36, 36, 17) + C(64, 36, 17), '#FF9BCB'), dot(50, 22, 18, '#FFF1D6'), dot(50, 6, 6, '#F0483E')],
    cactus: [fill(R(36, 8, 28, 72, 14), '#2FBF71'), line('M40 56H26a8 8 0 0 1-8-8V36M60 46h14a8 8 0 0 0 8-8V28', 13, '#2FBF71'), line('M46 22v8M54 36v8M46 50v8', 3, '#fff'), fill(poly([[24, 74], [76, 74], [68, 98], [32, 98]], 5), '#D97B4A')],
    cat: [fill(poly([[12, 6], [44, 26], [14, 52]], 6) + poly([[88, 6], [56, 26], [86, 52]], 6) + C(50, 56, 40, 36), '#FF9330'), fill(C(34, 50, 5, 8) + C(66, 50, 5, 8), INK), fill(poly([[44, 62], [56, 62], [50, 69]], 2), '#FF5D7A'), line('M50 69q-6 8-12 3M50 69q6 8 12 3M14 60l-12-3M14 68l-12 3M86 60l12-3M86 68l12 3', 3, INK)],
    umbrella: [line('M50 46v36a9 9 0 0 1-18 0', 6), fill('M4 52a46 44 0 0 1 92 0q-12-10-23 0-11-10-23 0-11-10-23 0-11-10-23 0z', '#4C9BFF'), fill('M27 52q4-34 23-44 19 10 23 44-11-10-23 0-11-10-23 0z', '#FFC91F')],
    key: [line('M46 54L88 12M74 26l12 12M62 38l9 9', 10, '#FFB400'), dot(30, 70, 25, '#FFB400'), dot(28, 72, 10, '#fff')],
    egg: [fill(wavy(5, 41, 6, 50, 50, 0.92), '#fff'), line(wavy(5, 41, 6, 50, 50, 0.92), 3), dot(52, 48, 17, '#FFB400'), line('M42 44a11 11 0 0 1 9-7', 4, '#fff')],
    melon: [fill('M4 30h92a46 52 0 0 1-92 0z', '#1F9D57'), fill('M11 30h78a39 45 0 0 1-78 0z', '#fff'), fill('M16 30h68a34 39 0 0 1-68 0z', '#F0483E'), fill(C(34, 42, 2.6, 4) + C(50, 40, 2.6, 4) + C(66, 42, 2.6, 4) + C(42, 54, 2.6, 4) + C(58, 54, 2.6, 4), INK)],
    teapot: [line('M78 42c20-6 20 30-4 28', 8, '#22C3C3'), fill('M24 56C10 52 14 34 2 34l8-8c14 2 14 18 20 20z', '#22C3C3'), fill('M20 58c0-22 14-32 32-32s32 10 32 32c0 18-10 28-18 30H38c-8-2-18-12-18-30z', '#22C3C3'), fill(R(32, 22, 40, 8, 4), INK), dot(52, 14, 7, INK), dot(42, 56, 5, '#fff'), dot(62, 56, 5, '#fff')],
    lock: [line('M28 48V32a22 22 0 0 1 44 0v16', 11, '#8E93A6'), fill(R(14, 44, 72, 50, 12), '#FFC91F'), dot(50, 64, 8, INK), fill(R(46, 66, 8, 16, 4), INK)],
    bee: [fill(C(36, 26, 14, 20) + C(60, 24, 14, 20), '#CFE9FF'), fill(C(48, 60, 38, 26), '#FFC91F'), line('M40 36v48M58 36v48', 9, INK), dot(20, 56, 4, INK), fill(poly([[84, 52], [100, 60], [84, 68]], 3), INK), line('M20 38l-8-12M28 34l-2-14', 4, INK)],
    penguin: [fill(C(50, 52, 34, 44), INK), fill(C(50, 62, 23, 32), '#fff'), fill(C(39, 38, 11, 12) + C(61, 38, 11, 12), '#fff'), dot(42, 38, 4, INK), dot(58, 38, 4, INK), fill(poly([[42, 46], [58, 46], [50, 58]], 3), '#FF9330'), fill(C(36, 95, 11, 5) + C(64, 95, 11, 5), '#FF9330')],
    tv: [line('M34 6l16 18L66 6', 5), fill(R(6, 22, 88, 62, 12), INK), fill(R(14, 30, 58, 46, 8), '#5CE1E6'), dot(83, 42, 5, '#FFC91F'), dot(83, 58, 5, '#FF5D5D'), line('M24 88v6M76 88v6', 7), line('M24 46l12-9', 5, '#fff')],
    sock: [fill('M30 6h36v46c0 6 4 8 10 12 18 10 14 32-6 32-10 0-18-6-28-14C32 74 30 68 30 58z', '#A583FF'), fill(R(26, 4, 44, 14, 6), '#fff'), line(R(26, 4, 44, 14, 6), 3), line('M32 32h32M32 44h32', 6, '#FFC91F')],
    song: [line('M34 74V22l46-10v52', 8), dot(24, 76, 16, 'k'), dot(70, 66, 16, 'a'), line('M34 36l46-10', 8)],
    opening: [dot(44, 54, 38, 'k'), fill('M44 54V22a32 32 0 0 1 28 16z', 'a'), dot(44, 54, 7, 'p'), line('M80 40V12l14-4', 6), dot(74, 42, 8, 'a')],
    remix: [dot(50, 50, 44, 'k'), line('M22 50a28 28 0 0 1 28-28M78 50a28 28 0 0 1-28 28', 3, 'g'), dot(50, 50, 16, 'a'), dot(50, 50, 4, 'k'), line('M88 6L68 30l12 4-16 22', 6, 'a')],
    hum: [dot(42, 52, 36, 'a'), eyes(38, 44, 'k'), dot(44, 66, 7, 'k'), line('M80 46V16l14-4', 6), dot(74, 48, 8, 'k')],
    karaoke: [dot(62, 32, 24, 'k'), line('M48 22l28 22M44 34l22 18M58 12l22 20', 3, 'g'), line('M44 50L16 84', 15, 'a'), line('M80 72v18M80 72l12-3v16', 5), dot(76, 91, 6, 'k'), dot(88, 86, 6, 'k')],
    hits: [fill(R(6, 16, 88, 60, 12), 'k'), fill(poly([[40, 32], [40, 60], [66, 46]], 4), 'a'), line('M14 90h72', 6, 'g'), line('M14 90h38', 6), dot(52, 90, 7, 'a')],
    pulse: [fill(poly([[34, 8], [66, 8], [86, 92], [14, 92]], 8), 'k'), line('M50 74L76 14', 6, 'a'), dot(66, 36, 9, 'a'), line('M28 76h44', 5, 'p')],
    balls: [dot(34, 62, 28, 'a'), dot(68, 36, 25), dot(34, 62, 14, 'p'), dot(68, 36, 13, 'p'), line('M34 55v14', 5), line('M68 30v12', 5), dot(74, 78, 13, 'a')],
    bingo: [fill(R(8, 6, 84, 88, 14), 'k'), fill(R(18, 30, 18, 17, 5) + R(41, 52, 18, 17, 5) + R(64, 74, 18, 13, 5), 'a'), fill(R(41, 30, 18, 17, 5) + R(64, 30, 18, 17, 5) + R(18, 52, 18, 17, 5) + R(64, 52, 18, 17, 5) + R(18, 74, 18, 13, 5) + R(41, 74, 18, 13, 5), 'p'), line('M28 18h44', 6, 'p')],
    chair: [line('M24 94V8M76 94V62', 9), fill(R(18, 52, 64, 13, 6), 'a'), fill(R(20, 8, 13, 36, 6), 'a'), line('M28 80h46', 6, 'g')],
    chairs: [line('M22 94V30M70 94V66', 9), fill(R(16, 56, 60, 13, 6), 'a'), fill(R(18, 26, 13, 24, 6), 'a'), line('M54 40V12l26-7v26', 7), dot(47, 40, 9), dot(73, 32, 9)],
    djs: [dot(42, 56, 36, 'k'), dot(42, 56, 13, 'a'), dot(42, 56, 4, 'p'), line('M20 56a22 22 0 0 1 22-22', 4, 'g'), line('M84 34c0-9 12-9 12 0 0 6-6 6-6 13', 7, 'a'), dot(90, 60, 4.500, 'a'), line('M80 72L62 82', 7)],
    timeline: [line('M6 72h88', 8), dot(20, 72, 9), dot(80, 72, 9), fill(R(32, 10, 36, 34, 9), 'a'), line('M50 44v24', 7, 'a'), dot(50, 72, 9, 'a'), line('M44 34V20l12-3v14', 4), dot(41, 35, 4), dot(53, 31, 4)],
    blackout: [dot(38, 34, 24, 'a'), line('M50 52L74 84', 14), line('M26 26l22 18M34 18l20 18', 3, 'p'), line('M12 90L92 8', 13, 'p'), line('M12 90L92 8', 7)],
    lipsync: [fill('M6 44C20 20 38 18 50 28c12-10 30-8 44 16-12 32-28 40-44 40S18 76 6 44z', 'a'), fill('M18 46c18-6 46-6 64 0-10 20-20 24-32 24S28 66 18 46z', 'k'), fill('M28 45c14-3 30-3 44 0l-4 9H32z', 'p')],
    throne: [fill(poly([[18, 6], [34, 20], [50, 4], [66, 20], [82, 6], [78, 40], [22, 40]], 4), 'a'), fill(R(22, 38, 56, 34, 6), 'k'), fill(R(10, 56, 16, 34, 6) + R(74, 56, 16, 34, 6) + R(10, 72, 80, 18, 6), 'k'), fill(R(32, 60, 36, 13, 6), 'a')],
    // El presentador: un micrófono con pajarita.
    host: [fill(R(38, 66, 24, 26, 6), INK), dot(50, 40, 36, '#FF5D5D'), line('M20 28q30 12 60 0M16 46q34 12 68 0', 3, '#D9403F'), fill(C(38, 36, 8, 10) + C(62, 36, 8, 10), '#fff'), dot(40, 37, 4.4, INK), dot(64, 37, 4.4, INK), fill('M34 54h32a16 13 0 0 1-32 0z', INK), fill(poly([[50, 82], [28, 72], [28, 94]], 4) + poly([[50, 82], [72, 72], [72, 94]], 4), '#FFC91F'), dot(50, 83, 5, '#FF9330')],
    hostT: [fill(R(38, 66, 24, 26, 6), INK), dot(50, 40, 36, '#FF5D5D'), line('M20 28q30 12 60 0M16 46q34 12 68 0', 3, '#D9403F'), fill(C(38, 34, 8, 10) + C(62, 34, 8, 10), '#fff'), dot(40, 35, 4.4, INK), dot(64, 35, 4.4, INK), fill(C(50, 59, 13, 11), INK), fill(C(50, 65, 8, 4), '#FF9BCB'), fill(poly([[50, 82], [28, 72], [28, 94]], 4) + poly([[50, 82], [72, 72], [72, 94]], 4), '#FFC91F'), dot(50, 83, 5, '#FF9330')],
    hostB: [fill(R(38, 66, 24, 26, 6), INK), dot(50, 40, 36, '#FF5D5D'), line('M16 28q34 14 68 0M14 46q36 14 72 0M50 6v68', 3, '#D9403F'), fill(R(30, 78, 40, 8, 4), '#FFC91F')],

    // Juegos de «una más»
    seven: [fill(poly([[8, 34], [40, 22], [58, 70], [26, 82]], 8), 'g'), fill(R(38, 14, 48, 70, 10), 'k'), line('M50 32h24L60 66', 9, 'a')],
    poker: [fill(R(10, 40, 36, 52, 8), 'k'), fill(poly([[28, 52], [38, 66], [28, 80], [18, 66]], 2), 'a'), dot(62, 42, 34, 'a'), fill(R(26, 30, 72, 17, 8), 'k'), dot(50, 38, 4, 'p'), dot(76, 38, 4, 'p'), line('M54 60h18', 5)],
    minds: [dot(27, 64, 25, 'a'), dot(73, 64, 25, 'k'), eyes(29, 61, 'k'), eyes(71, 61), line('M22 30q6-10 12 0t12 0 12 0 12 0 8-4', 5), dot(50, 12, 5, 'a')],
    ship: [fill(C(50, 60, 47, 22), 'k'), fill('M24 50a26 34 0 0 1 52 0q-26 14-52 0z', 'a'), eyes(50, 36, 'k'), dot(22, 64, 5, 'a'), dot(50, 70, 5, 'a'), dot(78, 64, 5, 'a'), line('M30 84l-6 12M70 84l6 12', 6)],
    flappy: [fill(R(74, 2, 20, 30, 5) + R(74, 70, 20, 28, 5), 'k'), fill(C(38, 52, 29, 25), 'a'), dot(48, 45, 4, 'k'), fill(poly([[62, 46], [80, 53], [62, 60]], 4), 'k'), fill(C(24, 56, 16, 10), 'p'), line('M30 27q2-10 9-9t9 8', 6), line('M4 30h10M2 44h6', 5, 'g')],
    holes: [fill(C(48, 64, 46, 28), 'g'), fill(C(48, 66, 38, 21), 'k'), eyes(48, 66), fill(poly([[58, 6], [82, 12], [76, 36], [52, 30]], 5), 'a'), dot(28, 24, 10, 'a'), line('M66 44v6M30 38v8', 5)],
    bridge: [fill(poly([[16, 66], [46, 66], [40, 92], [4, 92]], 5) + poly([[56, 38], [80, 38], [82, 60], [56, 60]], 5), 'a'), fill(poly([[56, 66], [84, 66], [96, 92], [62, 92]], 5) + poly([[22, 38], [46, 38], [46, 60], [18, 60]], 5), 'g'), line('M70 70l6 8-6 5 6 7', 4), dot(68, 22, 14, 'k'), eyes(68, 20)],
    higher: [fill(poly([[28, 10], [52, 44], [4, 44]], 7), 'a'), fill(R(20, 40, 16, 46, 5), 'a'), fill(poly([[72, 90], [48, 56], [96, 56]], 7), 'k'), fill(R(64, 14, 16, 46, 5), 'k')],
    ducks: [fill('M12 54q8 4 18 0 4-14 18-10c14 5 26 6 42-2 2 26-10 40-34 40S12 74 12 54z', 'a'), dot(32, 34, 20, 'a'), dot(28, 30, 4, 'k'), fill(poly([[16, 34], [0, 42], [18, 46]], 4), 'k'), line('M46 60q14 10 28 0', 5), line('M4 92q8-7 16 0t16 0 16 0 16 0 16 0 12-2', 5)],
    tiles: [fill(R(8, 8, 84, 84, 10), 'g'), fill(R(12, 12, 24, 24, 5) + R(64, 38, 24, 24, 5), 'k'), fill(R(38, 64, 24, 24, 5), 'a'), line('M50 100V78', 0.1)],
    duck: [fill('M14 56q8 4 18 0 4-14 18-10c14 5 26 6 42-2 2 26-10 42-34 42S14 78 14 56z', 'a'), dot(34, 34, 21, 'a'), dot(28, 30, 4.4, INK), fill(poly([[16, 34], [-2, 42], [18, 47]], 4), '#FF7A1A'), line('M48 62q14 11 28 0', 5, INK)],
    lemon: [fill(C(50, 52, 38, 30), '#FFD84D'), fill(C(12, 52, 8, 7) + C(88, 52, 8, 7), '#FFD84D'), line('M32 40q8-8 18-8', 5, '#fff'), fill('M50 22q8-18 28-16-6 18-28 16z', '#2FBF71')],
    up: [fill(poly([[50, 6], [92, 56], [8, 56]], 9), '#2FBF71'), fill(R(34, 48, 32, 44, 8), '#2FBF71')],
    down: [fill(poly([[50, 94], [92, 44], [8, 44]], 9), '#FF5D5D'), fill(R(34, 8, 32, 44, 8), '#FF5D5D')],
    left: [fill(poly([[6, 50], [56, 8], [56, 92]], 9), 'k'), fill(R(48, 34, 44, 32, 8), 'k')],
    gear: [fill(wavy(8, 38, 7), 'k'), dot(50, 50, 15, 'a')],
    dice: [fill(poly([[50, 4], [92, 26], [50, 48], [8, 26]], 7), 'a'), fill(poly([[6, 34], [46, 55], [46, 98], [6, 76]], 6), 'k'), fill(poly([[94, 34], [54, 55], [54, 98], [94, 76]], 6), 'k'), dot(50, 26, 6, 'k'), dot(18, 52, 5, 'p'), dot(34, 78, 5, 'p'), dot(74, 66, 6, 'p')],

    // ---------- objetos de las partidas ----------
    potato: [fill('M12 58C8 36 26 14 50 18c12 2 20-2 30 6 18 14 14 46-4 58S16 82 12 58z', '#D98E4A'), fill(C(38, 38, 4, 3) + C(66, 34, 3) + C(72, 60, 4, 3) + C(34, 68, 3), '#A8622A'), line('M62 20c0-10 6-14 14-15', 6)],
    spark: [fill(poly(ngon(8, 48, 0, 50, 50, 24), 3), '#FFC02E'), fill(poly(ngon(8, 27, 0.39, 50, 50, 14), 2), '#fff')],
    star: [fill(STAR, '#FFC91F')],
    gem: [fill(poly([[26, 14], [74, 14], [96, 40], [50, 94], [4, 40]], 6), '#5CE1E6'), fill('M34 40h32L50 84z', '#fff', 0.55), fill('M12 38h76', '#fff')],
    mine: [dot(48, 58, 34, '#FF5D5D'), fill(poly([[60, 20], [78, 38], [70, 46], [52, 28]], 3), '#FF5D5D'), line('M70 28c5-8 9-8 13-14', 5, '#fff'), line('M36 50l16 16M52 50L36 66', 6, INK)],
    ball: [dot(50, 50, 48, INK), dot(50, 50, 43, '#fff'), fill(poly(ngon(5, 17), 3), INK), line('M50 33V14M66 45l17-6M60 64l11 15M40 64L29 79M34 45l-17-6', 5, INK)],
    pail: [dot(50, 50, 46, INK), fill('M50 18C56 32 72 42 72 58a22 22 0 0 1-44 0C28 42 44 32 50 18z', '#fff')],
    bang: [fill(poly(ngon(12, 50, 0, 50, 50, 30), 4), '#FF6B4A'), fill(poly(ngon(12, 34, 0.26, 50, 50, 20), 3), '#FFC02E'), dot(50, 50, 11, '#fff')],
    splash: [fill('M50 6C54 20 62 26 62 36a12 12 0 0 1-24 0C38 26 46 20 50 6zM18 34c8 8 16 10 18 20a10 10 0 0 1-18 6C12 52 18 44 18 34zM82 34c-8 8-16 10-18 20a10 10 0 0 0 18 6c6-8 0-16 0-26z', '#fff')],
  };
  // ---------- rebaños: tres parecidos por familia ----------
  function sheep(w, f) { return [fill(R(34, 66, 7, 24, 3.5) + R(58, 66, 7, 24, 3.5), f), fill(wavy(9, 30, 4, 48, 46, 0.86), w), fill(C(79, 40, 12, 15), f), fill(C(76, 36, 2.4) + C(83, 36, 2.4), w)]; }
  function fish(c, deco) { return [fill('M66 50L94 26c4 14 4 34 0 48z', c), fill(C(44, 50, 36, 26), c)].concat(deco, [dot(24, 44, 4.5, INK)]); }
  function shroom(c, h, spots) { return [fill(R(38, 48, 24, h, 10), '#fff'), line(R(38, 48, 24, h, 10), 3), fill('M10 54a40 40 0 0 1 80 0 6 6 0 0 1-6 6H16a6 6 0 0 1-6-6z', c), fill(spots, '#fff')]; }
  function bloom(c, body) { return [line('M50 50v46M50 82q-14 0-18-14', 6, '#2FBF71')].concat(body(c)); }
  function balloonOf(c) { return [fill('M50 4c19 0 31 14 31 31S62 72 50 72 19 52 19 35 31 4 50 4z', c), fill(poly([[50, 68], [58, 80], [42, 80]], 3), c), line('M50 80c0 6-6 7-3 14', 4), line('M33 34c0-9 5-14 12-16', 5, '#fff')]; }
  function car(c, top) { return [fill(top, INK), fill(R(6, 44, 88, 30, 11), c), dot(28, 74, 11, INK), dot(72, 74, 11, INK), dot(28, 74, 4, '#fff'), dot(72, 74, 4, '#fff')]; }
  Object.assign(D, {
    sheepA: sheep('#fff', INK), sheepB: sheep(INK, '#A9ABB6'), sheepC: sheep('#FF83C0', INK),
    fishA: fish('#FF9330', []), fishB: fish('#FF9330', [line('M40 26v48M56 28v44', 7, '#fff')]), fishC: fish('#4C9BFF', []),
    shroomA: shroom('#FF5D5D', 40, C(34, 40, 6) + C(56, 30, 7) + C(72, 46, 5)), shroomB: shroom('#C9A27A', 40, ''), shroomC: shroom('#A583FF', 40, C(34, 40, 6) + C(56, 30, 7) + C(72, 46, 5)),
    balloonA: balloonOf('#FF5D5D'), balloonB: balloonOf('#FFC91F'), balloonC: balloonOf('#4C9BFF'),
    carA: car('#FF5D5D', 'M24 46l8-18a8 8 0 0 1 7-5h22a8 8 0 0 1 7 5l8 18z'), carB: car('#22C3C3', R(8, 20, 70, 40, 9)), carC: car('#FFC91F', 'M24 46l8-18a8 8 0 0 1 7-5h22a8 8 0 0 1 7 5l8 18z'),
    bloomA: bloom('#FF83C0', function (c) { return [fill(wavy(6, 24, 7, 50, 32), c), dot(50, 32, 9, '#FFC91F')]; }), bloomB: bloom('#FF5D5D', function (c) { return [fill('M26 10l12 12 12-14 12 14 12-12v22a24 24 0 0 1-48 0z', c)]; }), bloomC: bloom('#A583FF', function (c) { return [fill(wavy(6, 24, 7, 50, 32), c), dot(50, 32, 9, '#FFC91F')]; }),
  });
  ['smile', 'sleep', 'wink'].forEach(function (m, i) { D['ghost' + 'ABC'[i]] = [fill(BODIES[4].d, '#22C3C3')].concat(faceLayers(BODIES[4], m)); });

  // ---------- salida SVG ----------
  var VAR = { k: 'var(--k)', a: 'var(--a)', p: 'var(--p)', g: 'var(--g)' };
  function markup(layers, tone) {
    return layers.map(function (l) {
      var c = l.f || l.s; c = tone && tone[c] || VAR[c] || c;
      return '<path d="' + l.d + '"' + (tone && l.f && (l.f === 'b' || l.f === 'd') ? ' class="b' + (l.f === 'b' ? 'd' : 's') + '" fill="' + c + '"' : ' style="' + (l.f ? 'fill:' + c : 'fill:none;stroke:' + c + ';stroke-width:' + l.w + ';stroke-linecap:round;stroke-linejoin:round') + (l.o ? ';opacity:' + l.o : '') + '"') + '/>';
    }).join('');
  }
  // innerHTML solo recibe dibujos de este archivo y colores de la paleta: nunca texto de los jugadores.
  function wrap(cls, inner) { var s = document.createElement('span'); s.className = cls; s.setAttribute('aria-hidden', 'true'); s.innerHTML = '<svg viewBox="-4 -4 108 108">' + inner + '</svg>'; return s; }
  var body = function (i) { return BODIES[i] || BODIES[0]; }, safe = function (c) { return /^#[0-9A-Fa-f]{6}$/.test(c) ? c : '#C4C6D0'; };
  function icon(name, cls) { return wrap('art ' + (cls || ''), markup(D[name] || [])); }
  /** Personaje de un jugador: { avatar, color }. */
  /** El mismo color, más hondo: es el canto que da volumen a cada personaje. */
  var deeps = {};
  function deep(c) { if (!deeps[c]) { var v = parseInt(safe(c).slice(1), 16), f = function (s) { return Math.round(((v >> s) & 255) * 0.76); }; deeps[c] = 'rgb(' + f(16) + ',' + f(8) + ',' + f(0) + ')'; } return deeps[c]; }
  /** Y más claro: el brillo que le entra por arriba. */
  var lites = {};
  function lite(c, k) { var id = c + (k || 0.38); if (!lites[id]) { var v = parseInt(safe(c).slice(1), 16), f = function (s) { var q = (v >> s) & 255; return Math.round(q + (255 - q) * (k || 0.38)); }; lites[id] = 'rgb(' + f(16) + ',' + f(8) + ',' + f(0) + ')'; } return lites[id]; }
  function tones(c) { return { b: safe(c), d: deep(c), l: lite(c), ll: lite(c, 0.72) }; }
  // Volumen sin degradados: canto oscuro, brillo y cuerpo, tres copias de la misma silueta.
  var LID = 'translate(3.5 0) scale(.93)', RIM = 'translate(6.6 3) scale(.89)';
  function blush(b) { return fill(C(n(50 - b.g - 10), n(b.y + 11), 5.500, 3.600) + C(n(50 + b.g + 10), n(b.y + 11), 5.500, 3.600), '#FF5D7A', 0.32); }

  // ---------- personajes vivos: respiran, miran, gesticulan y cambian de humor ----------
  var WEAR = [null], SKIN = [null], uid = 0;
  var feels = {}, ROSY = { happy: 1, smile: 1, wow: 1, laugh: 1, love: 1, party: 1, proud: 1, starry: 1, wink: 1, cheeky: 1, lol: 1 }, FIXED = { sleep: 1, dizzy: 1 };
  function face(b, mood, look) { return markup((ROSY[mood] ? [blush(b)] : []).concat(faceLayers(b, mood, look))); }
  var some = function (l) { return l[Math.floor(Math.random() * l.length)]; };
  /** Dónde van las manos con cada humor: arriba, a la cara, en jarras, a la barbilla… */
  var POSE = {
    happy: 'up', laugh: 'up', starry: 'up', party: 'up', lol: 'belly', love: 'cheeks', shy: 'cheeks', gasp: 'cheeks', scared: 'cheeks', sob: 'cheeks', angry: 'fists', rage: 'fists', evil: 'rub', focus: 'fists', smug: 'hips', proud: 'hips', cool: 'hips', pout: 'hips',
    yuck: 'mouth', sick: 'mouth', yawn: 'mouth', think: 'chin', wink: 'wave', cheeky: 'wave', cold: 'hug', nervous: 'rub', wow: 'half', ouch: 'head', stun: 'head', dizzy: 'half', phew: 'brow', yum: 'belly',
  };
  function pose(b, mood) {
    var w = b.w || 42, k = POSE[mood], y = b.h || 74, f = b.g + 13, my = b.y + 19, rest = [50 - w, y, 50 + w, y];
    switch (k) {
      case 'up': return [46 - w, y - 42, 54 + w, y - 42]; case 'half': return [46 - w, y - 20, 54 + w, y - 20]; case 'wave': return [50 - w, y, 53 + w, y - 44];
      case 'cheeks': return [50 - f, my, 50 + f, my]; case 'fists': return [47 - w, y - 8, 53 + w, y - 8]; case 'hips': return [54 - w, y + 4, 46 + w, y + 4];
      case 'mouth': return [50 - w, y, 53, b.y + 21]; case 'chin': return [50 - w, y, 60, b.y + 27]; case 'rub': return [43, b.y + 30, 57, b.y + 32]; case 'belly': return [38, b.y + 32, 62, b.y + 32];
      case 'hug': return [35, b.y + 28, 65, b.y + 28]; case 'head': return [50 - f, b.y - 14, 50 + w, y]; case 'brow': return [50 - w, y, 50 + b.g, b.y - 13];
    }
    return rest;
  }
  function hands(p, b, mood) {
    var q = pose(b, mood), one = function (x, y, s) { return '<g class="w-hd w-h' + s + '" style="transform:translate(' + n(x) + 'px,' + n(y) + 'px)"><g><path class="bs" d="' + C(0, 0, 8.8) + '" fill="' + deep(p.color) + '"/><path class="bd" d="' + C(0.3, -0.5, 7) + '" fill="' + safe(p.color) + '"/></g></g>'; };
    return one(q[0], q[1], 'l') + one(q[2], q[3], 'r');
  }
  /** Lo que flota alrededor: corazones, humo, lágrimas, zetas… Se anima desde css/who.css. */
  var HEART = 'M0 9c-7-5-9.500-8-9.500-12a5 5 0 0 1 9.500-2 5 5 0 0 1 9.500 2c0 4-2.500 7-9.500 12z', DROP = 'M0-7c3 5 5 7 5 10a5 5 0 0 1-10 0c0-3 2-5 5-10z', TWINK = 'M0-9Q1.500-1.500 9 0Q1.500 1.500 0 9Q-1.500 1.500-9 0Q-1.500-1.500 0-9z', NOTE = 'M-3 6V-8l9-2v13', CLOUD = C(-9, 1, 7) + C(0, -4, 9) + C(9, 1, 7) + R(-13, 0, 26, 8, 4);
  function bit(x, y, k, cls, l, i) { return '<g transform="translate(' + n(x) + ' ' + n(y) + ') scale(' + k + ')"><g class="w-' + cls + '"' + (i ? ' style="animation-delay:-' + i + 's"' : '') + '>' + markup(l) + '</g></g>'; }
  function aura(b, mood) {
    var y = b.y, l = 50 - b.g, r = 50 + b.g, t = b.t, star = function (c) { return [fill(poly(ngon(5, 8, 0, 0.001, 0.001, 3.6), 1.500), c)]; }, h = [fill(HEART, '#FF2E63')], s = [fill(TWINK, '#FFD43B')], w = [fill(DROP, '#4DB5FF')];
    switch (mood) {
      case 'love': return bit(92, 14, 1, 'fl', h) + bit(6, 24, 0.75, 'fl', h, 0.7) + bit(74, -4, 0.6, 'fl', h, 1.2);
      case 'shy': return bit(88, 12, 0.85, 'fl', h);
      case 'sob': return bit(l - 2, y + 20, 1, 'st', [fill(R(-3.4, -14, 6.8, 40, 3.4), '#4DB5FF'), fill(R(-1, -10, 2, 30, 1), '#CBEAFF')]) + bit(r + 2, y + 20, 1, 'st', [fill(R(-3.4, -14, 6.8, 40, 3.4), '#4DB5FF'), fill(R(-1, -10, 2, 30, 1), '#CBEAFF')], 0.3);
      case 'cry': return bit(l - 3, y + 22, 0.7, 'fa', w) + bit(r + 3, y + 24, 0.7, 'fa', w, 0.6);
      case 'sad': return bit(50, t - 14, 1.3, 'bo', [fill(CLOUD, '#7F8AA3')]) + bit(42, t + 2, 0.45, 'fa', w) + bit(56, t + 2, 0.45, 'fa', w, 0.5);
      case 'rage': return bit(4, 20, 1, 'pu', [fill(CLOUD, '#FFFFFF')]) + bit(96, 20, 1, 'pu', [fill(CLOUD, '#FFFFFF')], 0.4) + bit(r + 12, y - 22, 1, 'be', [line('M-7-2Q-2-2-2-7M2-7Q2-2 7-2M7 2Q2 2 2 7M-2 7Q-2 2-7 2', 2.8, '#E01E2B')]);
      case 'angry': return bit(r + 13, y - 22, 0.9, 'be', [line('M-7-2Q-2-2-2-7M2-7Q2-2 7-2M7 2Q2 2 2 7M-2 7Q-2 2-7 2', 2.8, '#E01E2B')]);
      case 'nervous': case 'phew': return bit(r + 15, y - 14, 0.8, 'fa', w);
      case 'scared': return bit(l - 15, y - 14, 0.7, 'fa', w) + bit(r + 15, y - 14, 0.7, 'fa', w, 0.5);
      case 'dizzy': case 'stun': return '<g transform="translate(50 ' + n(t - 2) + ') scale(1 .34)"><g class="w-or"><g transform="translate(0 -34)">' + markup(star('#FFC91F')) + '</g><g transform="translate(30 17)">' + markup(star('#FFC91F')) + '</g><g transform="translate(-30 17)">' + markup(star('#FFC91F')) + '</g></g></g>';
      case 'starry': case 'proud': return bit(90, 10, 1.1, 'tw', s) + bit(8, 20, 0.8, 'tw', s, 0.5) + bit(97, 40, 0.6, 'tw', s, 0.9);
      case 'party': return [['#FF5D5D', 2, 8], ['#4C9BFF', 22, -8], ['#2FBF71', 78, -8], ['#A583FF', 98, 8], ['#FF83C0', 104, 36]].map(function (q, i) { return bit(q[1], q[2], 1, 'co', [fill(i % 2 ? R(-4, -2, 8, 4, 1) : C(0, 0, 3), q[0])], i * 0.23); }).join('');
      case 'sleep': case 'yawn': return bit(84, 14, 1, 'fl', [line('M-5-5h10l-10 10h10', 3.4, 'k')]) + bit(96, -2, 0.65, 'fl', [line('M-5-5h10l-10 10h10', 3.8, 'k')], 1);
      case 'think': return bit(80, 6, 0.5, 'be', [fill(C(0, 0, 6), '#FFFFFF')]) + bit(92, -8, 1, 'be', [fill(C(0, 0, 12), '#FFFFFF'), fill(C(-5, 0, 1.900) + C(0, 0, 1.900) + C(5, 0, 1.900), INK)], 0.3);
      case 'whistle': return bit(88, 22, 1, 'fl', [line(NOTE, 3, 'k'), fill(C(-6, 6, 3.6, 3) + C(3, 3, 3.6, 3), 'k')]) + bit(100, 4, 0.7, 'fl', [line(NOTE, 3, 'k'), fill(C(-6, 6, 3.6, 3) + C(3, 3, 3.6, 3), 'k')], 0.8);
      case 'cold': return bit(92, 14, 0.9, 'fa', [line('M0-8V8M-7-4L7 4M-7 4L7-4', 2.6, '#9ADBFF')]) + bit(6, 10, 0.7, 'fa', [line('M0-8V8M-7-4L7 4M-7 4L7-4', 2.6, '#9ADBFF')], 0.6);
      case 'sick': return bit(88, 18, 0.7, 'fl', [fill(CLOUD, '#8CCB5E')]) + bit(10, 14, 0.5, 'fl', [fill(CLOUD, '#8CCB5E')], 0.8);
      case 'cool': return bit(r + 9, y - 8, 0.8, 'tw', [fill(TWINK, '#FFFFFF')]);
      case 'gasp': return bit(90, 4, 1, 'be', [line('M0-9V1M0 7V7.100', 4.6, '#FF2E63')]);
    }
    return '';
  }
  /** Lo que siente ahora alguien por algo que le acaba de pasar; caduca solo. */
  function felt(id) { var f = id && feels[id]; return f && f.till > Date.now() ? f : null; }
  function wear(e, mood) {
    var w = e.who, q; if (w.on === mood) return; e.classList.remove('m-' + w.on, 'p-' + (POSE[w.on] || 'rest')); e.classList.add('m-' + mood, 'p-' + (POSE[mood] || 'rest')); w.on = mood; w.ey.innerHTML = face(w.b, mood, w.look); w.au.innerHTML = aura(w.b, mood);
    q = pose(w.b, mood); w.hl.style.transform = 'translate(' + n(q[0]) + 'px,' + n(q[1]) + 'px)'; w.hr.style.transform = 'translate(' + n(q[2]) + 'px,' + n(q[3]) + 'px)';
    if (w.ey.animate) w.ey.animate([{ transform: 'scaleY(.1)' }, { transform: 'scaleY(1.12)' }, { transform: 'none' }], { duration: 240, easing: 'ease-out' });
  }
  // La misma alegría no se vive siempre igual: cada humor tiene parientes.
  var VARY = { happy: ['happy', 'party', 'starry', 'laugh'], cry: ['cry', 'sob', 'sad'], laugh: ['laugh', 'lol', 'cheeky'], wow: ['wow', 'gasp'], smug: ['smug', 'cool', 'proud'], angry: ['angry', 'rage', 'pout'], nervous: ['nervous', 'scared'], love: ['love', 'starry'] };
  function feel(id, mood, ms) {
    mood = VARY[mood] ? some(VARY[mood]) : mood; feels[id] = { mood: mood, till: Date.now() + (ms || 2600) };
    alive(function (e) { if (e.who.p.id === id && !FIXED[e.who.mood]) { e.who.till = feels[id].till; wear(e, mood); } });
  }
  function alive(fn) { Array.prototype.forEach.call(document.querySelectorAll('.who'), function (e) { if (e.who && !e.who.still) fn(e); }); }
  var QUIRKS = { idle: ['smile', 'wink', 'think', 'yawn', 'wow', 'whistle', 'bored', 'cheeky'], smile: ['laugh', 'wink', 'wow', 'happy', 'cheeky', 'proud'], happy: ['laugh', 'wink', 'party', 'starry', 'cheeky', 'lol'], smug: ['wink', 'laugh', 'evil', 'cool', 'proud'], sad: ['cry', 'angry', 'think', 'pout', 'sob', 'bored'], think: ['nervous', 'wow', 'focus', 'whistle'], wow: ['nervous', 'smile', 'gasp'] };
  var MOVES = [[{ transform: 'none' }, { transform: 'rotate(-9deg)' }, { transform: 'rotate(7deg)' }, { transform: 'none' }], [{ transform: 'none' }, { transform: 'scale(1.1,.86)' }, { transform: 'translateY(-13%) scale(.94,1.08)' }, { transform: 'scale(1.06,.94)' }, { transform: 'none' }], [{ transform: 'none' }, { transform: 'translateX(-5%) rotate(-5deg)' }, { transform: 'translateX(5%) rotate(5deg)' }, { transform: 'none' }], [{ transform: 'none' }, { transform: 'scale(1.06,.9)' }, { transform: 'translateY(-7%)' }, { transform: 'scale(1.06,.9)' }, { transform: 'translateY(-7%)' }, { transform: 'none' }]];
  setInterval(function () {
    if (document.hidden) return; var now = Date.now(), rnd = Math.random, gear = window.GEAR ? GEAR.n : 0;
    alive(function (e) {
      var w = e.who, r, q = QUIRKS[w.mood], m = w.sig && marks(w.p); if (m) { if (m.filter(function (x) { return !x.stay; }).length < w.dirt) { daub(e); if (!m.length && !w.till) { w.till = now + 1400; wear(e, 'phew'); } } } w.dirt = m ? m.filter(function (x) { return !x.stay; }).length : 0; if (w.till && now > w.till) { w.till = 0; wear(e, w.mood); }
      if (now < w.next) return; w.next = now + (900 + rnd() * 2600) * (1 + gear * 1.5); if (FIXED[w.on]) return; r = rnd();
      if (r < 0.45 && !w.look && !e.closest('.knob')) w.fc.style.transform = rnd() < 0.3 ? 'none' : 'translate(' + (rnd() * 14 - 7) + 'px,' + (rnd() * 8 - 4) + 'px)';
      // Cada personaje tiene su carácter: la mitad de las veces tira a lo suyo.
      else if (r < 0.75 && q && !w.till) { w.till = now + 1100 + rnd() * 1100; wear(e, w.dirt && rnd() < 0.8 ? some(GRIME[m[Math.floor(rnd() * w.dirt)].k].moods) : w.b.m && w.mood !== 'sad' && rnd() < 0.5 ? some(w.b.m) : some(q)); }
      else if (r < 0.92 && gear < 2 && w.svg.animate && !e.classList.contains('w-ice') && !(w.moves && w.moves[0].playState === 'running')) w.svg.animate(some(MOVES), { duration: 620, easing: 'ease-in-out' });
    });
  }, 220);
  function who(p, mood, cls, look) {
    mood = mood || 'idle'; var still = /still/.test(cls || ''), f = !still && !FIXED[mood] && felt(p.id), b = body(p.avatar), on = f ? f.mood : mood, e = figure(p, b, on, cls, look);
    e.who = { p: p, b: b, mood: mood, on: on, look: look, still: still, till: f ? f.till : 0, next: Date.now() + Math.random() * 2400, svg: e.firstChild, fc: e.querySelector('.fc'), ey: e.querySelector('.ey'), au: e.querySelector('.w-au'), hl: e.querySelector('.w-hl'), hr: e.querySelector('.w-hr'), sk: e.querySelector('.w-sk'), ov: e.querySelector('.w-ov'), pr: e.querySelector('.w-pr'), sig: '' }; if (p.id) daub(e);
    // Aunque la pantalla se rehaga, la respiración sigue por donde iba.
    if (!still) { e.who.svg.style.animationDelay = -((Date.now() + p.avatar * 370) % 2600) + 'ms'; e.who.ey.style.animationDelay = -((Date.now() + p.avatar * 1130) % 4700) + 'ms'; }
    return e;
  }
  /** Sitio y tamaño de lo que se lleva puesto: en la cabeza, en los ojos o al cuello. */
  function place(b, a) { return a.on === 'eyes' ? [50, b.y, b.g / 13] : a.on === 'neck' ? [50, Math.min(92, b.y + 38), 1] : a.on === 'ears' ? [50, b.y, (b.w || 42) / 42] : [50, b.t + 3, b.hat || 1]; }
  function garb(p, b, front) {
    if (p.hat === 'crown') return front ? '<g class="hat" transform="translate(27 ' + (b.t - 33) + ') scale(.46)">' + markup(D.crown) + '</g>' : '';
    var a = WEAR[p.wear]; if (!a || !!a.back === front) return ''; var q = place(b, a); return '<g class="hat" transform="translate(' + q[0] + ' ' + n(q[1]) + ') scale(' + n(q[2]) + ')">' + markup(a.l, tones(p.color)) + '</g>';
  }
  // ---------- lo que les ha caído encima: se les queda puesto y se va pasando ----------
  var GRIME = {}, grime = {}, NICE = { kiss: 1, rose: 1, thief: 1, brolly: 1 };
  /** Un golpe nuevo. Si repite, se acumula; el mismo golpe se dibuja siempre igual gracias a su semilla. */
  function mark(id, k) {
    var g = GRIME[k], now = Date.now(); if (!g || !id) return; var l = grime[id] = (grime[id] || []).filter(function (m) { return m.till > now; }), m = l.filter(function (x) { return x.k === k; })[0];
    if (m) { m.n = Math.min(5, m.n + 1); m.till = now + g.ms; m.at = now; } else l.push({ k: k, n: 1, at: now, till: now + g.ms, seed: 1 + Math.floor(Math.random() * 1e6) });
    if (l.length > 3) l.shift(); soil(id);
  }
  function marks(p) { var now = Date.now(); return (p.id && grime[p.id] || []).filter(function (m) { return m.till > now; }).concat((p.fx || []).filter(function (k) { return GRIME[k]; }).map(function (k) { return { k: k, n: 1, seed: 7, stay: 1 }; })); }
  function dice(seed) { return function () { seed = (seed * 16807) % 2147483647; return (seed % 10007) / 10007; }; }
  /** Las dos capas de cada golpe. En la cabeza se apilan: tarta, encima sardina, y encima el huevo. */
  function layersOf(p, b, l) {
    var a = p.hat === 'crown' ? 20 : WEAR[p.wear] && WEAR[p.wear].on === 'top' ? 11 : 0, t = b.t - a;
    return l.map(function (m) { var g = GRIME[m.k], r = dice(m.seed), o = { m: m, skin: g.skin(b, r, m.n, t), over: g.over(b, r, m.n, t) }; t -= g.lift || 0; return o; });
  }
  function pieces(l, tone) {
    return l.map(function (q) {
      if (!q.l) return markup([q], tone); var a = q.at, s = markup(q.l, tone); if (a && a[4]) s = '<g transform="translate(-50 -50)">' + s + '</g>';
      if (q.cls) s = '<g class="' + q.cls + '"' + (q.delay ? ' style="animation-delay:-' + q.delay + 's"' : '') + '>' + s + '</g>'; return a ? '<g transform="translate(' + n(a[0]) + ' ' + n(a[1]) + ') rotate(' + n(a[3]) + ') scale(' + a[2] + ')">' + s + '</g>' : s;
    }).join('');
  }
  function daub(e) {
    var w = e.who, l = marks(w.p), sig = l.map(function (m) { return m.k + m.n + (m.at || ''); }).join(); if (sig === w.sig) return; w.sig = sig;
    var c = tones(w.p.color), id = 'mk' + (++uid), now = Date.now(), cold = l.some(function (m) { return GRIME[m.k].freeze; }), wrapit = function (m, s) { return m.stay ? '<g>' + s + '</g>' : '<g class="w-mark" style="animation-duration:' + (m.till - m.at) + 'ms;animation-delay:' + (m.at - now) + 'ms">' + s + '</g>'; }, d = layersOf(w.p, w.b, l);
    w.sk.innerHTML = d.length ? '<clipPath id="' + id + '"><path d="' + w.b.d + '" transform="' + LID + '"/></clipPath><g clip-path="url(#' + id + ')">' + d.map(function (o) { return wrapit(o.m, pieces(o.skin, c)); }).join('') + '</g>' : '';
    w.ov.innerHTML = d.map(function (o) { return wrapit(o.m, pieces(o.over, c)); }).join(''); e.classList[cold ? 'add' : 'remove']('w-ice');
  }
  function soil(id) { Array.prototype.forEach.call(document.querySelectorAll('.who'), function (e) { if (e.who && (!id || e.who.p.id === id)) daub(e); }); }

  // ---------- celebraciones ----------
  var DANCES = [];
  /** Hace su baile. `loop` lo repite hasta que el personaje desaparece de la pantalla. */
  function dance(e, i, loop) {
    var w = e && e.who, s = w && (DANCES[i == null ? w.p.cheer || 0 : i] || DANCES[0]); if (!w || !s || !w.svg.animate || window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (w.moves) w.moves.forEach(function (a) { a.cancel(); }); var o = { duration: s.ms, easing: s.ease || 'ease-in-out', iterations: 1 }, b = w.b, hs = typeof s.hands === 'function' ? s.hands(b) : s.hands, x = b.w || 42, y = b.h || 74, at = function (px, py) { return { transform: 'translate(' + n(px) + 'px,' + n(py) + 'px)' }; }, ease = function (f) { f.easing = s.ease || 'ease-in-out'; return f; };
    w.till = Date.now() + s.ms + (loop ? 700 : 300); wear(e, s.mood); if (s.prop) w.pr.innerHTML = pieces([s.prop(b)], tones(w.p.color));
    w.moves = [w.svg.animate(s.body.map(function (t) { var f = { transform: t }; if (s.c) f.transformOrigin = '50% 50%'; return ease(f); }), { duration: s.ms }), w.hl.animate(hs.map(function (h) { return ease(at(50 - x + h[0], y + h[1])); }), { duration: s.ms }), w.hr.animate(hs.map(function (h) { return ease(at(50 + x + h[2], y + h[3])); }), { duration: s.ms })];
    clearTimeout(w.again); w.again = setTimeout(function () { w.pr.innerHTML = ''; if (loop && document.body.contains(e)) dance(e, i, loop); }, s.ms + (loop ? 380 : 0)); return o.duration;
  }
  function figure(p, b, mood, cls, look) {
    var c = tones(p.color), skin = SKIN[p.skin], inner = (b.in || []).concat(skin ? skin.l : []), id = 'av' + (++uid), rim = skin && skin.rim;
    return wrap('who m-' + (mood || 'idle') + ' p-' + (POSE[mood] || 'rest') + ' ' + (cls || ''),
      '<path class="bs w-ft" d="' + C(50 - (b.f || 15), b.b || 94, 9, 5.500) + C(50 + (b.f || 15), b.b || 94, 9, 5.500) + '" fill="' + c.d + '"/>' + garb(p, b, false) + (b.back ? '<g class="w-bk">' + markup(b.back, c) + '</g>' : '') +
      '<path class="bs" d="' + b.d + '" fill="' + (rim || c.d) + '"/><path d="' + b.d + '" transform="' + LID + '" fill="' + c.l + '"/><path class="bd" d="' + b.d + '" transform="' + RIM + '" fill="' + c.b + '"/>' +
      (inner.length ? '<clipPath id="' + id + '"><path d="' + b.d + '" transform="' + LID + '"/></clipPath><g clip-path="url(#' + id + ')">' + markup(inner, c) + '</g>' : '') + (b.front ? markup(b.front, c) : '') + '<g class="w-sk"></g>' +
      '<g class="fc"><g class="ey">' + face(b, mood, look) + '</g></g>' + garb(p, b, true) + '<g class="w-ov"></g><g class="w-pr"></g>' + hands(p, b, mood) + '<g class="w-au">' + aura(b, mood) + '</g>');
  }

  /** Rayos de fiesta para las pantallas a todo color. */
  function rays() { var d = ''; for (var i = 0; i < 14; i++) { var a = i / 14 * Math.PI * 2, b = a + Math.PI / 14; d += 'M50 50L' + n(50 + Math.cos(a) * 75) + ' ' + n(50 + Math.sin(a) * 75) + 'L' + n(50 + Math.cos(b) * 75) + ' ' + n(50 + Math.sin(b) * 75) + 'z'; } return wrap('rays', '<path d="' + d + '" fill="#fff"/>'); }
  /** Silueta suelta de un personaje, para los fondos. */
  function shape(i, cls) { return wrap('shape ' + cls, '<path d="' + body(i).d + '"/>'); }

  // ---------- salida canvas ----------
  var cache = {}, path = function (d) { return cache[d] || (cache[d] = new Path2D(d)); };
  function lay(c, layers, tone) {
    layers.forEach(function (l) {
      if (l.o) c.globalAlpha *= l.o;
      if (l.f) { c.fillStyle = (tone && tone[l.f]) || (l.f === 'k' ? INK : l.f); c.fill(path(l.d)); } else { c.strokeStyle = (tone && tone[l.s]) || (l.s === 'k' ? INK : l.s); c.lineWidth = l.w; c.lineCap = c.lineJoin = 'round'; c.stroke(path(l.d)); }
      if (l.o) c.globalAlpha /= l.o;
    });
  }
  function at(c, x, y, size, rot, sx, fn) { c.save(); c.translate(x, y); if (rot) c.rotate(rot); c.scale(size / 100 * (sx || 1), size / 100 / (sx || 1)); c.translate(-50, -50); fn(); c.restore(); }
  function paint(c, name, x, y, size, rot, tone) { at(c, x, y, size, rot, 1, function () { lay(c, D[name], tone); }); }
  var TONES = {}, STAMPS = {}, stamped = 0, X0 = -40, Y0 = -75, SW = 180, SH = 195; // lo que asoma: orejas, alas, sombreros
  /** El cuerpo se pinta una vez y se estampa: con diez personajes vestidos, una tele modesta no llega a repintarlos en cada fotograma. */
  function stampOf(key, size, draw) {
    var k = Math.max(2, Math.ceil(size / 20)) / 5, px = SW * SH * k * k, id = key + '|' + k, e = STAMPS[id]; if (e) return e;
    if ((stamped += px) > 9e6) { STAMPS = {}; stamped = px; } // tope de memoria: unos 36 MB
    e = document.createElement('canvas'); e.width = Math.ceil(SW * k); e.height = Math.ceil(SH * k); var x = e.getContext('2d'); x.scale(k, k); x.translate(-X0, -Y0); draw(x); return (STAMPS[id] = e);
  }
  function put(c, x, y, k, fn) { c.save(); c.translate(x, y); c.scale(k, k); fn(); c.restore(); }
  function stick(c, l, tone) { l.forEach(function (q) { if (!q.l) return lay(c, [q], tone); c.save(); var a = q.at; if (a) { c.translate(a[0], a[1]); c.rotate(a[3] * Math.PI / 180); c.scale(a[2], a[2]); if (a[4]) c.translate(-50, -50); } lay(c, q.l, tone); c.restore(); }); }
  function hull(c, p, b, tone, skin, a, q) {
    var d = path(b.d); if (a && a.back) put(c, q[0], q[1], q[2], function () { lay(c, a.l, tone); }); if (b.back) lay(c, b.back, tone);
    c.fillStyle = skin && skin.rim || tone.d; c.fill(d);
    put(c, 3.5, 0, 0.93, function () { c.fillStyle = tone.l; c.fill(d); }); put(c, 6.6, 3, 0.89, function () { c.fillStyle = tone.b; c.fill(d); });
    if (b.in || skin) { c.save(); c.translate(3.5, 0); c.scale(0.93, 0.93); c.clip(d); c.scale(1 / 0.93, 1 / 0.93); c.translate(-3.5, 0); if (b.in) lay(c, b.in, tone); if (skin) lay(c, skin.l, tone); c.restore(); }
    if (b.front) lay(c, b.front, tone);
  }
  function paintWho(c, p, x, y, size, o) {
    o = o || {}; var b = body(p.avatar), t = Date.now() + p.avatar * 1370, f = felt(p.id), mood = FIXED[o.mood] ? o.mood : f ? f.mood : o.mood || '', turn = Math.floor(t / 1700), tone = TONES[p.color] || (TONES[p.color] = tones(p.color)), skin = SKIN[p.skin], m = c.getTransform ? c.getTransform() : null, real = Math.min(700, size * (m ? Math.hypot(m.a, m.b) : 2)), crown = p.hat === 'crown', a = !crown && WEAR[p.wear], q = a && place(b, a);
    var dirt = marks(p), soak = dirt.map(function (z) { return z.k + z.n + z.seed + (z.stay || window.GEAR && GEAR.n ? '' : Math.min(4, Math.ceil((z.till - Date.now()) / 500))); }).join('+'); if (!mood && dirt[0] && !dirt[0].stay) mood = GRIME[dirt[0].k].moods[turn % GRIME[dirt[0].k].moods.length]; if (!mood && turn * 7 % 5 === 1) mood = (b.m || QUIRKS.idle)[turn % 3]; if ((!mood || mood === 'wow') && t % 3900 < 130) mood = 'blink';
    at(c, x, y, size, o.rot, (o.squash || 1) * (1 + Math.sin(t / 330) * 0.022), function () {
      if (o.ring) { c.strokeStyle = o.ring; c.lineWidth = 16; c.lineJoin = 'round'; c.stroke(path(b.d)); }
      // La mirada se redondea: así una misma cara se estampa muchas veces.
      var lx = o.look ? Math.round(o.look[0] * 2) / 2 : 0, ly = o.look ? Math.round(o.look[1] * 2) / 2 : 0;
      c.drawImage(stampOf([p.avatar, p.color, p.skin || 0, crown ? 'c' : p.wear || 0, mood, lx, ly, soak].join(), real, function (w) {
        var d = path(b.d), on = layersOf(p, b, dirt), thin = function (z) { w.globalAlpha = z.stay || window.GEAR && GEAR.n ? 1 : Math.min(1, Math.ceil((z.till - Date.now()) / 500) / 4); };
        hull(w, p, b, tone, skin, a, q); if (on.length) { w.save(); w.translate(3.5, 0); w.scale(0.93, 0.93); w.clip(d); w.scale(1 / 0.93, 1 / 0.93); w.translate(-3.5, 0); on.forEach(function (z) { thin(z.m); stick(w, z.skin, tone); }); w.restore(); w.globalAlpha = 1; } lay(w, faceLayers(b, mood, [lx, ly]));
        if (crown) put(w, 27, b.t - 33, 0.46, function () { lay(w, D.crown); }); else if (a && !a.back) put(w, q[0], q[1], q[2], function () { lay(w, a.l, tone); });
        on.forEach(function (z) { thin(z.m); stick(w, z.over, tone); }); w.globalAlpha = 1;
      }), X0, Y0, SW, SH);
    });
  }
  /** Mancha irrepetible: cada golpe deja una distinta, con canto oscuro, brillo, goterones y salpicaduras. */
  var STAIN = { tomato: ['#F0483E', '#B92B23', '#FF8F7D'], pie: ['#FFF6E8', '#E8CFA6', '#FFFFFF'], hen: ['#FFFFFF', '#D9DEE8', '#FFFFFF'], bucket: ['#58B4FF', '#2B7FCB', '#CFE9FF'], ink: ['#1B1B2B', '#000000', '#5A5A78'] };
  /** Contorno curvo que pasa por los puntos medios: lóbulos redondos, sin picos. */
  function ooze(p) {
    var m = function (a, b) { return n((a[0] + b[0]) / 2) + ' ' + n((a[1] + b[1]) / 2); }, l = p.length, d = 'M' + m(p[l - 1], p[0]);
    for (var i = 0; i < l; i++) d += 'Q' + n(p[i][0]) + ' ' + n(p[i][1]) + ' ' + m(p[i], p[(i + 1) % l]); return d + 'z';
  }
  function blot(kind, cls) {
    var c = STAIN[kind]; if (!c && D[kind] && (kind === 'slipper' || kind === 'sardine')) return wrap('art ' + (cls || ''), markup([D['mess_' + kind][0]]) + '<g transform="rotate(-24 50 50) translate(14 14) scale(.72)">' + markup(D[kind]) + '</g>'); if (!c) return icon('mess_' + kind, cls);
    var k = 7 + Math.floor(Math.random() * 3), pts = [], i, t, r, turn = Math.random() * 6, out, w = function (a, b) { return a + Math.random() * (b - a); }, drops = '', drips = '';
    for (i = 0; i < k * 2; i++) { t = turn + i / (k * 2) * Math.PI * 2; r = i % 2 ? w(22, 27) : w(33, 45); if (i % 2) pts.push([50 + Math.cos(t) * r, 50 + Math.sin(t) * r]); else [-1, 1].forEach(function (q) { var g = t + q * 5.5 / r; pts.push([50 + Math.cos(g) * r, 50 + Math.sin(g) * r]); }); if (!(i % 2) && Math.random() < 0.75) drops += C(n(50 + Math.cos(t) * (r + w(5, 14))), n(50 + Math.sin(t) * (r + w(5, 14))), n(w(1.6, 4.4))); }
    for (i = 0; i < 3; i++) { var x = n(w(28, 40) + i * 12), l = n(w(20, 38)); drips += R(x, 62, 6, l, 3) + C(x + 3, 62 + l, 4.4); }
    out = ooze(pts);
    var svg = markup([fill(drips, c[0])]).replace('<path', '<path class="drip"') + markup([fill(out, c[1])]) + '<g transform="translate(2.5 1) scale(.95)">' + markup([fill(out, c[0]), fill(drops, c[0])]) + '</g>';
    var top = kind === 'hen' ? [dot(50, 50, 15, '#E89A00'), dot(49, 48, 14, '#FFC91F'), line('M41 45q2-6 8-7', 3.5, '#fff')] : kind === 'tomato' ? [fill(C(44, 52, 1.7, 2.5) + C(57, 45, 1.5, 2.3) + C(58, 60, 1.8, 2.6), '#FFC58A'), line('M34 40q3-10 13-12', 4, c[2])] : kind === 'pie' ? [dot(60, 40, 7, '#F0483E'), line('M57 37q2-3 5-2', 2, '#fff'), fill(R(34, 56, 12, 5, 2) + R(48, 64, 9, 5, 2), '#D98E4A')] : [line('M34 40q3-10 13-12', 4.5, c[2]), dot(36, 48, 2.6, c[2])];
    return wrap('art stain ' + (cls || ''), svg + markup(top));
  }
  /** Qué cara se le queda a quien le cae cada cosa. Con varias opciones, cada vez reacciona de una manera. */
  var REACT = { tomato: ['angry', 'rage', 'ouch', 'pout'], pie: ['yum', 'cheeky', 'yuck'], slipper: ['stun', 'ouch', 'dizzy'], hen: ['wow', 'scared', 'gasp'], sardine: ['sick', 'yuck'], bucket: ['cold', 'gasp'], kiss: ['shy', 'love'], rose: ['love', 'starry', 'shy'] };
  window.ART = { react: function (id, k, many) { mark(id, k); feel(id, many && k !== 'kiss' && k !== 'rose' ? some(['cry', 'sob', 'rage']) : some(REACT[k] || ['yuck']), 3400); }, feel: feel, blot: blot, INK: INK, get SHAPES() { return BODIES.length; }, mark: mark, dance: dance, GRIME: GRIME, DANCES: DANCES, BODIES: BODIES, WEAR: WEAR, SKIN: SKIN, kit: { n: n, C: C, R: R, poly: poly, ngon: ngon, wavy: wavy, line: line, fill: fill, ooze: ooze, D: D }, icon: icon, who: who, paint: paint, paintWho: paintWho, deep: deep, rays: rays, shape: shape, names: Object.keys(D), path: path, body: body };
})();
