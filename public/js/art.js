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
    { d: C(50, 50, 43), y: 46, g: 13 },                                                     // disco
    { d: R(9, 9, 82, 82, 25), y: 45, g: 14 },                                               // cuadro
    { d: poly([[50, 2], [98, 92], [2, 92]], 26), y: 60, g: 12 },                            // pico
    { d: wavy(8, 40, 4.5), y: 47, g: 12 },                                                  // flor
    { d: 'M9 50a41 41 0 0 1 82 0v31a10 10 0 0 1-10 10H19a10 10 0 0 1-10-10z', y: 46, g: 14 }, // arco
    { d: poly(ngon(6, 49), 15), y: 47, g: 13 },                                             // hexágono
    { d: poly(ngon(5, 53, 0, 50, 53, 33), 13), y: 51, g: 10 },                              // estrella
    { d: 'M50 4C60 22 88 36 88 60a38 35 0 0 1-76 0C12 36 40 22 50 4z', y: 58, g: 13 },      // gota
    { d: poly([[50, -1], [101, 50], [50, 101], [-1, 50]], 20), y: 47, g: 12 },              // rombo
    { d: wavy(4, 37, 8), y: 47, g: 12 },                                                    // trébol
    { d: 'M50 92C20 72 7 54 7 34A22 22 0 0 1 50 24 22 22 0 0 1 93 34C93 54 80 72 50 92z', y: 42, g: 13 }, // corazón
    { d: R(18, 5, 64, 90, 32), y: 37, g: 12 },                                              // cápsula
  ];
  var line = function (d, w, f, o) { return { d: d, s: f || 'k', w: w, o: o }; }, fill = function (d, f, o) { return { d: d, f: f, o: o }; };
  /** Capas de la cara según el ánimo. look = [x, y] entre −1 y 1. */
  function faceLayers(b, mood, look, faceInk) {
    var x = 50 + (look ? look[0] * 6 : 0), y = b.y + (look ? look[1] * 5 : 0), l = x - b.g, r = x + b.g, ink = faceInk || INK;
    var arc = function (cx, dy) { return 'M' + n(cx - 6) + ' ' + n(y + 2) + 'q6 ' + dy + ' 12 0'; }, flat = function (cx) { return 'M' + n(cx - 5.5) + ' ' + n(y + 1) + 'h11'; };
    var eye = function (cx) { return fill(C(n(cx), n(y), 4.6, 7), ink); }, mouth = function (dy, w) { w = w || 8; return line('M' + n(x - w) + ' ' + n(y + 15) + 'q' + w + ' ' + dy + ' ' + 2 * w + ' 0', 4, ink); };
    var cross = function (cx) { return line('M' + n(cx - 5) + ' ' + n(y - 5) + 'l10 10m0-10l-10 10', 4, ink); };
    if (mood === 'happy') return [line(arc(l, -10), 4.6, ink), line(arc(r, -10), 4.6, ink), fill('M' + n(x - 9) + ' ' + n(y + 12) + 'h18a9 10 0 0 1-18 0z', ink)];
    if (mood === 'sleep') return [line(arc(l, 5), 4.2, ink), line(arc(r, 5), 4.2, ink)];
    if (mood === 'dizzy') return [cross(l), cross(r), fill(C(n(x), n(y + 17), 4), ink)];
    if (mood === 'wink') return [eye(l), line(flat(r), 4.6, ink), mouth(7)];
    if (mood === 'smile') return [eye(l), eye(r), mouth(8)];
    if (mood === 'sad') return [eye(l), eye(r), mouth(-7)];
    if (mood === 'wow') return [eye(l), eye(r), fill(C(n(x), n(y + 17), 4.6, 5.6), ink)];
    return [eye(l), eye(r)];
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
  function markup(layers) {
    return layers.map(function (l) {
      return '<path d="' + l.d + '" style="' + (l.f ? 'fill:' + (VAR[l.f] || l.f) : 'fill:none;stroke:' + (VAR[l.s] || l.s) + ';stroke-width:' + l.w + ';stroke-linecap:round;stroke-linejoin:round') + (l.o ? ';opacity:' + l.o : '') + '"/>';
    }).join('');
  }
  // innerHTML solo recibe dibujos de este archivo y colores de la paleta: nunca texto de los jugadores.
  function wrap(cls, inner) { var s = document.createElement('span'); s.className = cls; s.setAttribute('aria-hidden', 'true'); s.innerHTML = '<svg viewBox="-4 -4 108 108">' + inner + '</svg>'; return s; }
  var body = function (i) { return BODIES[i] || BODIES[0]; }, safe = function (c) { return /^#[0-9A-Fa-f]{6}$/.test(c) ? c : '#C4C6D0'; };
  function icon(name, cls) { return wrap('art ' + (cls || ''), markup(D[name] || [])); }
  /** Personaje de un jugador: { avatar, color }. */
  function who(p, mood, cls, look) { var b = body(p.avatar); return wrap('who ' + (mood || 'idle') + ' ' + (cls || ''), '<path class="bd" d="' + b.d + '" fill="' + safe(p.color) + '"/><g class="fc">' + markup(faceLayers(b, mood, look)) + '</g>'); }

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
  var FACES = {};
  function paintWho(c, p, x, y, size, o) {
    o = o || {}; var b = body(p.avatar);
    at(c, x, y, size, o.rot, o.squash, function () {
      if (o.ring) { c.strokeStyle = o.ring; c.lineWidth = 16; c.lineJoin = 'round'; c.stroke(path(b.d)); }
      c.fillStyle = p.color; c.fill(path(b.d));
      // La mirada se redondea para no crear infinitas rutas en caché.
      var lx = o.look ? Math.round(o.look[0] * 3) / 3 : 0, ly = o.look ? Math.round(o.look[1] * 3) / 3 : 0, k = p.avatar + (o.mood || '') + lx + ',' + ly;
      lay(c, FACES[k] || (FACES[k] = faceLayers(b, o.mood, [lx, ly])));
    });
  }
  window.ART = { INK: INK, SHAPES: BODIES.length, icon: icon, who: who, paint: paint, paintWho: paintWho, names: Object.keys(D), path: path, body: body };
})();
