/* Una función por tipo de pantalla: recibe la vista y el contenedor; devuelve { rt, stop }. */
(function () {
  'use strict';
  var h = TP.h, fill = TP.fill, INK = ART.INK, GOLD = TP.TEAM[0];
  var S = window.SCENES = {};
  var P = function (id) { return TV.P(id); };
  var who = function (id, mood, cls) { var e = ART.who(P(id), mood, cls); e.setAttribute('data-p', id); return e; };
  var keys = function (o) { return Object.keys(o); };
  /** Jugador en línea: personaje, nombre y un dato. */
  var chip = function (id, note, mood) { return h('span.chip', null, who(id, mood), P(id).name, note != null ? h('b', null, note) : null); };
  var teamName = function (t) { return h('span.tname', { style: { '--a': GOLD } }, ART.icon(t ? 'moon' : 'sun'), TP.TEAMS[t]); };
  function versus(score, lit) { return h('div.versus', null, [0, 1].map(function (t) { return h('span' + (lit === t ? '.lit' : ''), null, teamName(t), h('b', null, score[t])); })); }

  // ---------- canvas ----------
  /** Lienzo de W×H unidades lógicas con bucle de animación. */
  function board(root, W, H, paint, cls) {
    var box = h('div.canvas' + (cls || '')), cv = h('canvas'), c = cv.getContext('2d'), raf, k = 1, last = performance.now();
    box.appendChild(cv); root.appendChild(box);
    function size() { var s = Math.min(box.clientWidth / W, box.clientHeight / H), d = Math.min(1.5, window.devicePixelRatio || 1) * GEAR.res; if (!s) return; cv.style.width = W * s + 'px'; cv.style.height = H * s + 'px'; cv.width = Math.round(W * s * d); cv.height = Math.round(H * s * d); k = s * d; }
    size(); addEventListener('resize', size); var gear = GEAR.n;
    (function loop(t) { raf = requestAnimationFrame(loop); if (gear !== GEAR.n) { gear = GEAR.n; size(); } var dt = Math.min(0.1, Math.max(0, ((t || last) - last) / 1000)); last = t || last; c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, W, H); paint(c, dt, (t || last) / 1000); })();
    return { stop: function () { cancelAnimationFrame(raf); removeEventListener('resize', size); } };
  }
  function text(c, s, x, y, size, color, weight, halo) { c.font = (weight || 700) + ' ' + size + 'px Gabarito, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; if (halo) { c.lineWidth = size * 0.28; c.lineJoin = 'round'; c.strokeStyle = halo; c.strokeText(s, x, y); } c.fillStyle = color || INK; c.fillText(s, x, y); }
  function disc(c, x, y, r, color) { c.beginPath(); c.arc(x, y, Math.max(0, r), 0, Math.PI * 2); c.fillStyle = color; c.fill(); }
  function oval(c, x, y, rx, ry, color) { c.beginPath(); c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), 0, 0, Math.PI * 2); c.fillStyle = color; c.fill(); }
  function box(c, x, y, w, h2, r) { r = Math.min(r, w / 2, h2 / 2); if (w <= 0 || h2 <= 0) return; c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h2, r); c.arcTo(x + w, y + h2, x, y + h2, r); c.arcTo(x, y + h2, x, y, r); c.arcTo(x, y, x + w, y, r); c.fill(); }
  function ring(c, x, y, r, w, color) { if (r <= 0) return; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.lineWidth = w; c.strokeStyle = color; c.stroke(); }
  /** Ondas y rótulos que se desvanecen. */
  function sparks() {
    var l = [];
    return {
      add: function (x, y, o) { l.push(Object.assign({ x: x, y: y, t: 0, d: 0.45, r: 6, c: INK }, o)); },
      draw: function (c, dt) {
        l = l.filter(function (s) {
          s.t += dt; var f = s.t / s.d, e = 1 - Math.pow(1 - f, 3); if (f >= 1) return false;
          c.globalAlpha = 1 - f;
          if (s.s) text(c, s.s, s.x, s.y - e * 7, s.z || 5, s.c, 800); else if (s.art) ART.paint(c, s.art, s.x, s.y, s.z * (0.5 + e * 0.6), 0); else ring(c, s.x, s.y, s.r * (0.3 + e), 1.1 * (1 - f) + 0.1, s.c);
          c.globalAlpha = 1; return true;
        });
      },
    };
  }
  function countOver(root, v) { if (v.count) { SFX.play('count'); root.appendChild(h('div.count', null, h('b', null, v.count))); } else if (v.go) { SFX.play('go'); root.appendChild(h('div.count.go', null, h('b', null, 'Ya'))); } }

  // ---------- pantallas de texto ----------
  // La explicación: el objetivo, los pasos y los puntos. Si ya se ha visto esta noche, solo el resumen.
  S.intro = function (v, root) {
    var g = TV.game(v.game), page = v.page || 0, late, body, foot = h('p.bfoot'), say = function (t) { foot.textContent = t; }; TV.flood(g.color);
    var steps = function (slow) { var at = 0.25; return h('ol' + (slow ? '.slow' : ''), null, g.how.map(function (t, i) { var d = at; at += slow ? 0.9 + t.length * 0.07 : 0.14; return h('li', { style: { animationDelay: d + 's' } }, h('b', null, i + 1), h('span', null, t)); })); };
    var card = function (icon, name, t, i) { return h('section', { style: { animationDelay: 0.15 + i * 0.18 + 's' } }, ART.icon(icon), h('div', null, h('b', null, name), h('p', null, t))); };
    if (v.short) body = h('div', null, h('h1', null, FX.words(g.name, 0.25)), steps());
    else if (page === 0) body = h('div', null, h('h1', null, FX.words(g.name, 0.25)), h('p.aim', null, v.goal));
    else if (page === 1) body = h('div', null, h('h2', null, 'Cómo se juega'), steps(true));
    else body = h('div.cards3', null, card('micro', 'En tu móvil', v.hand, 0), card('crown', 'Los puntos', v.pts, 1), card('star', 'Un consejo', v.tip, 2));
    fill(root, ART.rays(), h('div.intro.p' + page, null, page === 2 ? null : ART.icon(g.id), body), h('div.bfbar', null, v.short ? null : h('span.bdots', null, [0, 1, 2].map(function (i) { return h('i' + (i === page ? '.now' : i < page ? '.past' : '')); })), foot));
    say('Para empezar antes: «Entendido» en los móviles, u OK en el mando de la tele');
    if (!page) late = setTimeout(function () { var i = root.querySelector('.intro .art'); if (!i) return; FX.ring(i, '#fff', 24); FX.burst(i, { n: 34, colors: ['#fff', INK, g.color], v: 62 }); }, 330); else SFX.play('move');
    return { stop: function () { clearTimeout(late); }, rt: function (m) { if (m.k === 'last') say('¿Todo claro? Empezamos enseguida'); } };
  };
  S.big = function (v, root) { fill(root, h('div.big', null, v.art ? ART.icon(v.art) : v.ids ? h('div.trio', null, v.ids.slice(0, 5).map(function (i) { return who(i, 'happy'); })) : null, h('h1', null, FX.words(v.title)), v.sub ? h('p', null, v.sub) : null)); };
  S.order = function (v, root) { fill(root, h('div.big', null, h('h1', null, v.title), h('p', null, v.sub), h('ol.turns', null, v.ids.map(function (i, k) { return h('li', null, h('em', null, k + 1), who(i), P(i).name); })))); };

  S.quiz = function (v, root) {
    var r = v.reveal, n = v.options ? v.options.length : 0;
    if (r) { if (r.correct.length) SFX.play('good'); else if (r.out && r.out.length) SFX.play('bad'); }
    fill(root, v.score ? versus(v.score) : null, h('div.quiz' + (n ? n > 6 ? '.many' : '' : '.solo') + (v.score ? '.team' : ''), null, h('p.kicker', null, v.kicker),
      h('div.ask', null, v.star ? who(v.star, r ? 'happy' : 'wow', 'star') : v.art ? ART.icon(v.art) : null, h('h1' + (v.big ? '.huge' : v.text.length > 90 ? '.long' : ''), null, r ? blanks(v.text) : blanks(v.text, true))),
      n ? h('div.opts.n' + (n <= 4 ? 4 : n <= 6 ? 6 : 10), null, v.options.map(function (o, i) {
        var ok = r && r.correct.indexOf(o.id) >= 0, off = r && (r.correct.length ? !ok : r.out && r.out.indexOf(o.id) < 0), picks = r && r.picks[o.id], by = r && r.authors && r.authors[o.id];
        return h('div.opt' + (r ? '' : '.in') + (ok ? '.ok' : '') + (off ? '.off' : ''), { style: { animationDelay: i * 0.05 + 's' } },
          o.mark != null ? h('em', { style: { backgroundColor: TP.MARKS[o.mark] } }, o.id) : o.color ? ART.who(o, ok ? 'happy' : 'idle') : null,
          h('span.lab', null, o.label, by ? h('small', null, by.map(function (i) { return P(i).name; }).join(', ')) : null),
          r && r.team ? h('span.marks', { style: { '--a': GOLD } }, [0, 1].map(function (t) { return r.team[t] === o.id ? ART.icon(t ? 'moon' : 'sun') : null; })) : null,
          picks && picks.length ? h('span.faces', null, picks.map(function (i) { return who(i, r.correct.length ? (ok ? 'happy' : 'sad') : 'wow'); })) : null);
      })) : null));
    if (r && r.correct.length) return cheer(root, r, v.options);
  };
  /** Al destaparse la buena: destello en la respuesta y un cometa hasta cada persona que ha acertado. */
  function cheer(root, r, options) {
    var tm = setTimeout(function () {
      var ok = root.querySelector('.opt.ok'), hit = []; r.correct.forEach(function (o) { (r.picks[o] || []).forEach(function (id) { hit.push(id); }); });
      if (ok) { FX.ring(ok, TV.accent(), 20); FX.burst(ok, { n: hit.length || r.team ? 30 : 8, wide: true, v: 40 }); }
      if (!hit.length && !r.team) FX.quake();
      hit.slice(0, 10).forEach(function (id, i) { var to = TV.seat(id); FX.fly(root.querySelector('.opt.ok [data-p="' + id + '"]') || ok, to, P(id).color, function () { FX.burst(to, { n: 9, v: 24, colors: [P(id).color, '#fff', INK], s: 0.7 }); FX.restart(to, 'hopp'); }, i * 0.07); });
    }, 260);
    return { stop: function () { clearTimeout(tm); } };
  }
  /** El hueco de «___» se dibuja como una raya limpia. */
  function blanks(t, kinetic, put) { var out = [], n = 0; t.split('___').forEach(function (s, i) { if (i) out.push(put ? h('mark.put', null, put) : h('i.blank')); if (kinetic) { FX.words(s, n * 0.045).forEach(function (w) { out.push(w); }); n += s.split(' ').length; } else out.push(s); }); return out; }

  // ---------- frases para reírse ----------
  /** Risómetro: sube con cada persona que se ríe, y las caras de la gente salen volando. */
  function meter(root, v, box) {
    var fillEl = h('i'), face = h('span.mface', null, ART.icon('r_zz')), best = 0, el = h('div.meter', null, h('div.tube', null, fillEl), face), flying = 0; root.appendChild(el);
    function set(n) { var f = v.of ? n / v.of : 0; fillEl.style.transform = 'scaleY(' + f + ')'; var k = f >= 0.6 ? 2 : f > 0 ? 1 : 0; if (k > best) { best = k; fill(face, ART.icon(k === 2 ? 'r_ja' : 'r_love')); FX.restart(face, 'pop'); } }
    return function (m) {
      if (m.k === 'react') {
        set(m.n); SFX.play(m.e === 'zz' ? 'move' : 'pop2'); FX.restart(box, 'jolt'); var seat = TV.seat(m.id); FX.restart(seat, 'hopp');
        if (flying > 16) return true; var a = FX.at(seat), e = ART.icon('r_' + m.e, 'float'); if (!a) return true; flying++;
        e.style.left = a.x + 'px'; e.style.top = a.y - a.h + 'px'; e.style.setProperty('--dx', (Math.random() * 14 - 7) + 'rem'); e.style.setProperty('--r', (Math.random() * 50 - 25) + 'deg'); document.body.appendChild(e); setTimeout(function () { document.body.removeChild(e); flying--; }, 1700); return true;
      }
      if (m.k === 'laughs') { var f = m.of ? m.n / m.of : 0; if (f >= 0.6) { SFX.play('goal'); FX.burst(box, { n: 60, wide: true, v: 70 }); FX.quake(); } else if (!m.n) { SFX.play('bad'); box.classList.add('sink'); } else FX.burst(box, { n: 18, wide: true }); return true; }
    };
  }
  var steps = function (s) { return s ? h('p.kicker', null, s[0] + ' de ' + s[1]) : null; };
  /** Una ocurrencia a solas en el escenario, en una carta o dentro del hueco de la frase. */
  S.higher = function (v, root) {
    var half = function (x, cls, mark) { return h('div.hl.' + cls, null, h('h2' + (x.name.length > 24 ? '.long' : ''), null, x.name), x.text ? h('strong' + (x.text.length > 14 ? '.long' : ''), null, x.text) : h('strong.q', null, '?'), mark); }, run = function (id) { return h('span', null, who(id, v.runs[id] ? 'happy' : 'sad'), v.runs[id] > 1 ? h('b', null, v.runs[id]) : null); };
    fill(root, h('div.higher', null, h('p.kicker', null, v.q), h('div.hls', null, half(v.a, 'x', null), h('i.or', null, v.over ? ART.icon(v.more ? 'up' : 'down') : h('b', null, 'o')), half(v.b, v.over ? 'y.open' : 'y', null)), h('div.hr', null, v.over ? [h('div.good', null, v.yes.map(run)), h('div.bad', null, v.no.map(run))] : h('p', null, '¿Más o menos?'))));
    if (v.over) { SFX.play(v.yes.length ? 'good' : 'bad'); var e = root.querySelector('.open'); setTimeout(function () { if (e.parentNode) FX.burst(e, { n: v.yes.length ? 34 : 0, v: 60 }); }, 120); }
  };
  S.minds = function (v, root) {
    if (!v.over) return void fill(root, h('div.big.mind', null, ART.icon('minds'), h('h1', null, FX.words(v.text)), h('p', null, 'Escribid lo mismo que alguien. Solo con una persona vale el triple.')));
    SFX.play('good'); fill(root, h('div.mindr', null, h('h2', null, v.text), h('div.mg' + (v.groups.length > 6 ? '.many' : ''), null, v.groups.map(function (g, i) { return h('div' + (g.ids.length === 2 ? '.duo' : g.ids.length === 1 ? '.solo' : ''), { style: { animationDelay: 0.25 + i * 0.3 + 's' } }, h('b' + (g.word.length > 13 ? '.long' : ''), null, g.word), h('span', null, g.ids.map(function (id) { return who(id, g.ids.length > 1 ? 'love' : 'sad'); })), h('em', null, g.pts ? '+' + g.pts : 'Sin eco')); })), v.groups.length ? null : h('p', null, 'Nadie ha dicho ni pío')));
    var tm = setTimeout(function () { [].forEach.call(root.querySelectorAll('.duo'), function (e) { FX.burst(e, { n: 26, colors: ['#FF3D7F', '#FF9BC0', '#fff'], v: 55 }); }); }, 700); return { stop: function () { clearTimeout(tm); } };
  };
  /** Cara de póker: la carta en el centro, lo que se jura arriba y la verdad al final. */
  S.farol = function (v, root) {
    var flip = v.state === 'flip', side = function (ids, t, good) { return h('div.jr' + (good ? '.good' : ''), null, h('small', null, t), h('div', null, ids.map(function (id) { return who(id, good ? 'laugh' : 'sad'); }))); };
    fill(root, h('div.farol', null, h('div.teller', null, who(v.id, flip ? v.gain ? 'evil' : 'cry' : 'smug'), h('b', null, P(v.id).name)), h('div.mid', null, h('p.says', null, v.state === 'pick' ? 'Elige una carta…' : '«Es ' + v.one + '. Te lo juro»'), h('div.pc' + (flip ? '.open' : v.state === 'pick' ? '.wait' : ''), null, h('i.bk', null, ART.icon('poker')), h('i.ft', null, ART.icon(flip ? v.card : v.want))), flip ? h('span.stamp.' + (v.lie ? 'lie' : 'true'), null, v.lie ? '¡Farol!' : 'Era verdad') : null),
      flip ? h('div.jury2', null, side(v.yes, 'Se lo creyeron', !v.lie), side(v.no, 'Olían la mentira', v.lie)) : h('div.jury2', null, h('div.want', null, h('small', null, 'Toca jurar'), ART.icon(v.want), h('b', null, v.one[0].toUpperCase() + v.one.slice(1))))));
    if (!flip) return void SFX.play(v.state === 'vote' ? 'flip' : 'drum'); SFX.play('drum'); var tm = setTimeout(function () { SFX.play('smack'); FX.quake(v.lie); FX.burst(root.querySelector('.pc'), { n: 40, wide: true, v: 62 }); }, 650); return { stop: function () { clearTimeout(tm); } };
  };
  /** Una más: la mano de cada cual a la vista de todos. */
  var HUES = ['#FF9BB4', '#FFB26B', '#FFD84D', '#C9E265', '#7FD99A', '#5CD6C4', '#6CC5F5', '#8DA8FF', '#B79CFF', '#E49BF0', '#FF8FD0', '#FF7A7A'];
  S.flip = function (v, root) {
    var card = function (n, fresh, cls) { return h('i.fc2' + (fresh ? '.in' : '') + (cls || ''), { style: { backgroundColor: HUES[n - 1] || '' } }, n); }, dealt = v.dealt || [];
    fill(root, h('div.flip7' + (v.rows.length > 5 ? '.two' : ''), null, v.rows.map(function (r) {
      var fresh = dealt.indexOf(r.id) >= 0, bust = r.state === 'bust', l = r.cards.map(function (n, i) { return card(n, fresh && i === r.cards.length - 1 && r.last === n); });
      if (bust) l.push(card(r.bad, fresh, '.dup')); if (r.x2) l.push(h('i.fc2.x2' + (fresh && r.last === 'x2' ? '.in' : ''), null, '×2')); if (r.life) l.push(h('i.fc2.life' + (fresh && r.last === 'life' ? '.in' : ''), null, ART.icon('shield')));
      return h('div.fhand.' + r.state + (bust && fresh ? '.now' : ''), null, who(r.id, bust ? 'cry' : r.state === 'seven' ? 'laugh' : r.state === 'stay' ? 'smug' : r.cards.length > 4 ? 'nervous' : 'smile'), h('div', null, h('b', null, P(r.id).name, r.state === 'stay' ? h('small', null, 'Se planta') : r.state === 'seven' ? h('small', null, '¡Siete!') : bust ? h('small', null, 'Repetida') : null), h('div.cs', null, l)), h('strong', null, r.pts));
    })));
    if (dealt.length) { SFX.play('flip'); var tm = setTimeout(function () { var b = root.querySelectorAll('.now'), s = root.querySelector('.fhand.seven'); if (b.length) { SFX.play('bad'); FX.quake(b.length > 1); } if (s) { SFX.play('win'); FX.burst(s, { n: 90, wide: true, v: 70 }); } }, 420); return { stop: function () { clearTimeout(tm); } }; }
  };
  S.punch = function (v, root) {
    var b = v.fill ? h('div.slam', null, h('h1' + (v.text.length + v.fill.length > 80 ? '.long' : ''), null, blanks(v.text, false, v.fill))) : h('div.slam', null, h('h1' + (v.card.length > 44 ? '.long' : ''), null, v.card));
    var tilt = v.step && v.step[0] % 2 ? -1.6 : 1.4; b.style.setProperty('--t', tilt + 'deg');
    fill(root, h('div.punch' + (v.fill ? '.filled' : ''), null, steps(v.step), v.fill ? null : h('h2', null, blanks(v.text)), b)); SFX.play('smack');
    var tm = setTimeout(function () { FX.ring(b, TV.accent(), 26); }, 180), rt = meter(root, v, b); return { rt: rt, stop: function () { clearTimeout(tm); } };
  };
  /** Viñeta con dos personas de la sala: una ya ha hablado y la otra contesta. */
  S.comic = function (v, root) {
    var reply = v.card ? h('p.bub.b2.slam2', null, v.card) : h('p.bub.b2.dots', null, h('i'), h('i'), h('i'));
    var act = function (id, cls, mood) { return h('div.actor.' + cls, null, who(id, mood), h('b', null, P(id).name)); }, b;
    fill(root, h('div.comic', null, h('div.cell', null, h('span.where', null, v.at), h('i.ground'), ART.icon(v.art, 'prop'), act(v.a, 'a1', v.card ? 'wow' : 'smile'), act(v.b, 'a2', v.card ? 'happy' : 'idle'), h('p.bub.b1', null, v.line), b = reply), v.card ? steps(v.step) : h('p.kicker', null, '¿Qué contesta ' + P(v.b).name + '? Escríbelo en el móvil')));
    if (!v.card) return; SFX.play('smack'); return { rt: meter(root, v, b) };
  };
  /** Cara a cara: dos respuestas enfrentadas y los votos cayendo a cada lado. */
  S.faceoff = function (v, root) {
    var r = v.reveal, total = r ? keys(r.picks).reduce(function (n, k) { return n + r.picks[k].length; }, 0) : 0;
    var side = function (o, i) {
      var win = r && r.correct.length === 1 && r.correct[0] === o.id, n = r ? (r.picks[o.id] || []).length : 0;
      return h('div.side2.v' + i + (r ? '.still' : '') + (win ? '.win' : r && r.correct.length === 1 ? '.lose' : ''), null, h('div.shot', null, h('h1' + (o.label.length > 34 ? '.long' : ''), null, o.label)),
        r ? h('div.votes', null, h('b', null, total ? Math.round(n / total * 100) + ' %' : '0 %'), h('span.faces', null, (r.picks[o.id] || []).map(function (id, k) { var e = who(id, 'happy'); e.style.animationDelay = 0.25 + k * 0.12 + 's'; return e; }))) : null,
        r ? h('p.auth', null, who(r.authors[o.id][0], win ? 'happy' : 'sad'), P(r.authors[o.id][0]).name) : null);
    };
    var kids = []; v.options.forEach(function (o, i) { if (i) kids.push(h('span.vs', null, ART.icon('spark'), h('b', null, 'vs'))); kids.push(side(o, i)); });
    fill(root, h('div.faceoff.x' + v.options.length, null, h('p.kicker', null, 'Duelo ' + v.step[0] + ' de ' + v.step[1] + (v.vote ? '. ¡Votad!' : '')), h('h2', null, r || v.vote ? v.text : FX.words(v.text)), h('div.ring2' + (v.vote ? '.set' : ''), null, kids), v.sweep ? h('span.stamp', null, 'Paliza') : null));
    var tm; if (!r && !v.vote) { SFX.play('whoosh'); tm = setTimeout(function () { SFX.play('hit'); FX.burst(root.querySelector('.vs'), { n: 30, colors: ['#FFC02E', '#fff', INK], v: 60 }); FX.quake(); }, 720); }
    else if (r) { SFX.play(v.sweep ? 'win' : 'good'); tm = setTimeout(function () { var w = root.querySelector('.win .shot'); if (w) { FX.ring(w, TV.accent(), 22); FX.burst(w, { n: v.sweep ? 80 : 36, wide: true, v: 62 }); } if (v.sweep) FX.quake(true); }, 650); }
    return { stop: function () { clearTimeout(tm); } };
  };
  /** El culebrón: la historia sale trozo a trozo mientras alguien la lee. */
  S.saga = function (v, root) {
    var size = v.lines.reduce(function (n, l) { return n + Math.ceil((l.pre.length + l.text.length) / 38); }, 0), list = h('ol.tale' + (size > 9 ? '.tight' : '')), put = function (l, i) { list.appendChild(h('li' + (i === v.lines.length - 1 ? '.end' : ''), null, h('span', null, l.pre), h('b', null, FX.words(l.text, 0.15)))); }, n = v.upto;
    if (!n) { fill(root, h('div.big', null, who(v.reader, 'wow'), h('h1', null, FX.words('Lee ' + P(v.reader).name)), h('p', null, 'En voz alta y ' + v.voice))); SFX.play('drum'); return; }
    v.lines.slice(0, n).forEach(put); var box = h('div.book', null, list);
    fill(root, h('div.saga', null, h('div.reader', null, who(v.reader, 'wow'), h('b', null, P(v.reader).name), h('small', null, v.voice)), box)); var rt = meter(root, v, box);
    return { rt: function (m) { if (m.k === 'line') { while (n < m.n) put(v.lines[n], n++); SFX.play('flip'); return; } rt(m); } };
  };
  /** Veredicto: foco, sello y las caras de quienes han señalado. */
  S.verdict = function (v, root) {
    var n = 0, stamp, mine = v.ids.slice(0, 3); mine.forEach(function (id) { n += (v.picks[id] || []).length; });
    fill(root, h('div.verdict' + (mine.length > 1 ? '.tie' : ''), null, h('i.beam'), h('h2', null, v.text), h('div.trio.w' + mine.length, null, mine.map(function (id) { return h('div', null, who(id, v.stamp === 'Y lo reconoce' ? 'happy' : 'wow'), h('b', null, P(id).name)); })), stamp = h('span.stamp', null, v.stamp),
      h('div.jury', null, keys(v.picks).filter(function (k) { return mine.indexOf(k) >= 0; }).reduce(function (l, k) { return l.concat(v.picks[k]); }, []).map(function (id, i) { var e = who(id, 'happy'); e.style.animationDelay = 1 + i * 0.09 + 's'; return e; }), h('b', null, n + (n === 1 ? ' voto' : ' votos')))));
    SFX.play('drum'); var tm = setTimeout(function () { SFX.play('smack'); FX.quake(true); FX.burst(stamp, { n: 44, wide: true, v: 64 }); }, 780); return { stop: function () { clearTimeout(tm); } };
  };

  S.numbers = function (v, root) {
    SFX.play('good');
    fill(root, h('div.numbers', null, h('div.lead', null, v.art ? ART.icon(v.art) : null, h('div', null, h('p.kicker', null, v.text), h('h1', null, v.value, v.unit ? h('small', null, v.unit) : null))),
      h('ol' + (v.answers.length > 5 ? '.two' : ''), null, v.answers.map(function (a, i) { return h('li' + (a.good ? '.good' : ''), { style: { animationDelay: i * 0.06 + 's' } }, who(a.id, i === 0 || a.good ? 'happy' : 'idle'), h('span', null, P(a.id).name), h('b', null, a.text), h('small', null, '+' + a.gain)); }))));
  };
  S.herd = function (v, root) {
    var f = h('div.herd'); fill(root, f);
    v.items.forEach(function (i) { var a = ART.icon(i.e); a.style.left = i.x + '%'; a.style.top = i.y + '%'; a.style.width = a.style.height = 6.4 * i.s + 'rem'; a.style.transitionDuration = v.ms + 'ms'; f.appendChild(a); });
    var t = setTimeout(function () { Array.prototype.forEach.call(f.children, function (el, k) { var i = v.items[k]; el.style.transform = 'translate(' + i.dx + 'rem,' + i.dy + 'rem)'; }); }, 60);
    return { stop: function () { clearTimeout(t); } };
  };

  /** Marcador: arranca con el orden anterior y las filas se recolocan a la vista. */
  S.board = function (v, root) {
    var n = v.rows.length, hgt = Math.min(5.2, (v.say ? 33 : 37) / n), max = Math.max.apply(null, [1].concat(v.rows.map(function (r) { return r.score; })));
    var old = v.rows.slice().sort(function (a, b) { return (b.score - b.gain) - (a.score - a.gain); }), els = [], raf, t0, tm;
    var list = h('div.rows', { style: { height: n * hgt + 'rem' } }, v.rows.map(function (r, i) {
      var before = r.score - r.gain, fillEl = h('i', { style: { backgroundColor: P(r.id).color, transform: 'scaleX(' + before / max + ')' } }), num = h('b', null, before);
      var el = h('div.row', { style: { height: hgt - 0.7 + 'rem', transform: 'translateY(' + old.indexOf(r) * hgt + 'rem)' } }, h('em', null, i + 1), who(r.id, i ? 'idle' : 'happy'), h('span.nm', null, P(r.id).name), h('span.track', null, fillEl), num, h('small', null, r.gain ? '+' + r.gain : ''));
      els.push({ el: el, bar: fillEl, num: num, a: before, b: r.score, y: i * hgt }); return el;
    }));
    fill(root, h('div.board', null, v.say ? h('p.say', null, v.say) : null, list));
    tm = setTimeout(function () {
      SFX.play('board'); var top = els[0], up = old[0] !== v.rows[0]; if (up) setTimeout(function () { if (!top.el.parentNode || !top.el.isConnected) return; var w = top.el.querySelector('.who'); FX.ring(w, P(v.rows[0].id).color, 12); FX.burst(w, { n: 40, v: 55 }); }, 900);
      els.forEach(function (e) { e.el.style.transform = 'translateY(' + e.y + 'rem)'; e.bar.style.transform = 'scaleX(' + e.b / max + ')'; });
      (function f(t) { raf = requestAnimationFrame(f); if (!t) return; t0 = t0 || t; var k = Math.min(1, (t - t0) / 900), q = 1 - Math.pow(1 - k, 3); els.forEach(function (e) { e.num.textContent = Math.round(e.a + (e.b - e.a) * q); }); if (k === 1) cancelAnimationFrame(raf); })();
    }, 500);
    /** Un robo a mitad de marcador: cifras, barras y puestos cambian a la vista. */
    function live() {
      clearTimeout(tm); cancelAnimationFrame(raf); els.forEach(function (e, i) { e.b = P(v.rows[i].id).score; }); max = Math.max.apply(null, [1].concat(els.map(function (e) { return e.b; })));
      els.slice().sort(function (a, b) { return b.b - a.b; }).forEach(function (e, i) { e.num.textContent = e.b; e.bar.style.transform = 'scaleX(' + e.b / max + ')'; e.el.style.transform = 'translateY(' + i * hgt + 'rem)'; e.el.firstChild.textContent = i + 1; });
    }
    return { live: live, stop: function () { clearTimeout(tm); cancelAnimationFrame(raf); } };
  };

  S.final = function (v, root) {
    SFX.play('win');
    var champ = v.champions, list = v.ranking;
    if (champ) list = champ.map(function (c, i) { c.place = i && c.stars === champ[i - 1].stars ? champ[i - 1].place : i + 1; return c; });
    var win = list.filter(function (x) { return x.place === 1; }), rest = list.filter(function (x) { return x.place !== 1; }), names = win.slice(0, 3).map(function (x) { return P(x.id).name; });
    TV.flood(win.length === 1 ? P(win[0].id).color : '#FFC91F');
    var note = function (r) { return champ ? r.stars + ' estrellas' : r.score + ' puntos'; };
    if (win.length && win[0].score !== 0 && list.length > 2) {
      var top3 = list.slice(0, 3), rest3 = list.slice(3), step = function (r, k) { return h('div.step.s' + Math.min(3, r.place) + '.o' + k, null, (function () { var p = P(r.id), one = win.length === 1 && r.place === 1, e = ART.who(Object.assign({}, p, { hat: r.place === 1 ? 'crown' : p.hat === 'crown' ? null : p.hat, color: one ? '#FFFFFF' : p.color }), r.place === 1 ? 'happy' : r.place === 2 ? 'smile' : 'wink'); e.setAttribute('data-p', r.id); return e; })(), h('b', null, P(r.id).name), h('div.block', null, h('strong', null, r.place), h('span', null, champ ? r.stars : r.score), h('small', null, champ ? 'estrellas' : 'puntos'), champ || !r.stars ? null : h('em', null, '+' + r.stars, ART.icon('star')))); };
      fill(root, ART.rays(), h('div.podium' + (rest3.length ? '' : '.alone'), null, h('div.steps', null, step(top3[1], 2), step(top3[0], 1), step(top3[2], 3)),
        h('div.tail', null, champ ? h('h1', null, 'Gana el maratón') : null, rest3.length ? h('ol', null, rest3.map(function (r, i) { return h('li', { style: { animationDelay: 1.6 + i * 0.08 + 's' } }, h('em', null, r.place), who(r.id, 'smile'), h('span', null, P(r.id).name), h('b', null, champ ? r.stars : r.score)); })) : null)));
    } else fill(root, ART.rays(), h('div.final' + (rest.length ? '' : '.alone'), null,
      h('div.hero', null, h('div.trio.w' + Math.min(3, win.length), null, win.slice(0, 3).map(function (x) { var e = ART.who(Object.assign({}, P(x.id), { hat: 'crown', color: win.length === 1 ? '#FFFFFF' : P(x.id).color }), 'happy'); e.setAttribute('data-p', x.id); return e; })),
        h('small', null, champ ? 'Gana el maratón' : win[0] && !win[0].score ? 'Nadie ha puntuado' : win.length > 1 ? 'Ganan' : 'Gana'), h('h1' + (win.length > 1 ? '.long' : ''), null, (!champ && win[0] && !win[0].score ? 'Empate a cero' : names.join(', ')) || 'Nadie'), win[0] ? h('p', null, note(win[0]) + (champ ? '' : '  ·  +' + win[0].stars + ' estrellas')) : null),
      rest.length ? h('ol', null, rest.map(function (r, i) { return h('li', { style: { animationDelay: 0.5 + i * 0.07 + 's' } }, h('em', null, r.place), who(r.id, 'smile'), h('span', null, P(r.id).name), h('b', null, champ ? r.stars : r.score)); })) : null));
    root.appendChild(h('p.after', null, v.marathon && v.marathon.left ? 'Maratón: ' + (v.marathon.left === 1 ? 'queda un juego' : 'quedan ' + v.marathon.left + ' juegos') + '. El siguiente empieza enseguida' : 'Repetid o cambiad de juego desde el móvil'));
    // Quien gana baila sin parar; el resto del podio, una vez y a mirar.
    var party = setTimeout(function () { Array.prototype.forEach.call(root.querySelectorAll('.step .who, .hero .who'), function (e) { var id = e.getAttribute('data-p'), won = win.some(function (x) { return x.id === id; }); if (won) { if (list[0] && (champ || list[0].score)) ART.dance(e, null, true); } else setTimeout(function () { ART.dance(e); }, 900); }); }, 2100);
    var shots = 0, iv, tm = setTimeout(function bang() { FX.cannons(); shots++; }, 900); iv = setInterval(function () { if (shots++ < 5) FX.cannons(); else clearInterval(iv); }, 3200);
    return { stop: function () { clearTimeout(party); clearTimeout(tm); clearInterval(iv); } };
  };

  /** Cómo va la noche entera: se parte de la tabla anterior y cada cual sube o baja a su sitio con lo que acaba de ganar. */
  S.session = function (v, root) {
    var n = v.rows.length, gap = Math.min(7.4, 35.5 / n), max = Math.max.apply(null, [1].concat(v.rows.map(function (r) { return r.stars; }))), list = h('div.sess'), late = [], after = function (ms, f) { late.push(setTimeout(f, ms)); };
    TV.flood(INK);
    v.rows.forEach(function (r, i) {
      var p = P(r.id), old = r.stars - r.gain, num = h('strong', null, old), fillr = h('i', { style: { backgroundColor: p.color, transform: 'scaleX(' + old / max + ')' } }), moved = r.place === 1 ? Math.max(0, r.was - i) : r.was - i, pos = h('em', null, r.was + 1), e = who(r.id, i ? moved < 0 ? 'sad' : 'idle' : 'smug');
      var mv = h('span.mv' + (moved > 0 ? '.up' : moved < 0 ? '.down' : ''), null, moved ? (moved > 0 ? '\u25B2 ' : '\u25BC ') + Math.abs(moved) : '');
      var row = h('div', { style: { height: gap - 0.6 + 'rem', transform: 'translateY(' + r.was * gap + 'rem)' } }, pos, e, h('span.nm', null, p.name), mv, h('span.bar', null, fillr), h('small', null, (r.wins === 1 ? '1 victoria' : r.wins + ' victorias')), num, ART.icon('star'));
      if (gap < 5) e.style.width = e.style.height = gap - 1.1 + 'rem'; list.appendChild(row);
      after(1300 + i * 130, function () { if (!r.gain) return; num.textContent = r.stars; num.classList.add('bump'); fillr.style.transform = 'scaleX(' + r.stars / max + ')'; FX.burst(num, { n: 10, colors: ['#FFC91F', '#fff'], v: 26 }); SFX.play('done'); });
      after(2700, function () { row.style.transform = 'translateY(' + i * gap + 'rem)'; pos.textContent = r.place; mv.classList.add('see'); if (r.place === 1 && r.stars) row.classList.add('top1'); if (moved) ART.feel(r.id, moved > 0 ? 'laugh' : 'cry', 5000); });
    });
    after(2700, function () { SFX.play('board'); }); after(3700, function () { var a = list.querySelector('.top1 .who'); if (a) { ART.dance(a); FX.ring(a, '#fff', 12); FX.burst(a, { n: 40, v: 50 }); } });
    fill(root, h('div.session', null, h('h1', null, 'La noche, de momento', h('small', null, v.n === 1 ? 'Tras el primer juego' : 'Tras ' + v.n + ' juegos')), list));
    return { stop: function () { late.forEach(clearTimeout); } };
  };

  // ---------- equipos ----------
  /** Rondas sorpresa: todo el mundo en fichas, con sus estrellas, y lo que pasa entre ellas. */
  S.between = function (v, root) {
    var late = [], after = function (ms, f) { late.push(setTimeout(f, ms)); }, end = v.state === 'end', tiles = {}, nums = {}, marks = {}, stage = h('div.bw-mid'), rows = v.rows.slice(), rt = null; TV.flood(v.teams ? '#0E7C86' : '#5A3BE0');
    if (v.teams) rows.sort(function (a, b) { return v.teams[a.id] - v.teams[b.id]; });
    function tile(r) {
      var n = h('b', null, r.stars), mark = h('i.mk'), bet = v.bets && v.bets[r.id];
      if (bet) { mark.appendChild(ART.icon({ cara: 'sun', cruz: 'moon', _: 'lock' }[bet])); mark.className = 'mk on'; } if (v.picks && v.picks[r.id]) { mark.textContent = v.picks[r.id]; mark.className = 'mk on'; }
      if (v.eyes && v.eyes.indexOf(r.id) >= 0) { mark.appendChild(ART.icon('eye')); mark.className = 'mk on'; } if (v.rats && v.rats.indexOf(r.id) >= 0) { mark.appendChild(ART.icon('steal')); mark.className = 'mk on'; }
      nums[r.id] = n; marks[r.id] = mark; return tiles[r.id] = h('div.bw-t' + (v.star === r.id ? '.lit' : ''), null, who(r.id, 'idle'), h('div', null, h('span', null, P(r.id).name), h('p', null, ART.icon('star'), n)), mark);
    }
    var grid = v.teams ? h('div.bw-teams', null, [0, 1].map(function (t) { return h('section' + (v.win === t ? '.win' : ''), null, h('h2', null, ART.icon(t ? 'moon' : 'sun'), TP.TEAMS[t]), h('div.bw-g', null, rows.filter(function (r) { return v.teams[r.id] === t; }).map(tile))); })) : h('div.bw-g' + (rows.length > 6 ? '.many' : ''), null, rows.map(tile));
    if (v.state === 'spin' && v.side) { // la moneda
      var coin = h('div.bw-coin.' + v.side, null, h('i', null, ART.icon('sun')), h('i', null, ART.icon('moon'))); stage.appendChild(coin); SFX.play('whoosh'); after(2700, function () { FX.ring(coin, '#fff', 16); FX.quake(); SFX.play('hit'); });
    } else if (v.state === 'spin') { // la ruleta va de ficha en ficha y frena
      var ids = rows.map(function (r) { return r.id; }), goal = ids.indexOf(v.pick), hops = ids.length * Math.max(2, Math.round(20 / ids.length)) + goal, at = 0, step = function (k) { after(at, function () { ids.forEach(function (id, i) { tiles[id].classList.toggle('lit', i === k % ids.length); }); SFX.play('tick'); if (k === hops) { FX.ring(tiles[v.pick], '#fff', 18); FX.burst(tiles[v.pick], { n: 40, v: 50 }); SFX.play('star'); ART.feel(v.pick, 'wow', 3000); } }); };
      var sum = 0, k, w = []; for (k = 0; k <= hops; k++) { w[k] = 1 + 9 * Math.pow(k / hops, 5); sum += w[k]; } for (k = 0; k <= hops; k++) { at += w[k] / sum * 4300; step(k); }
    } else if (end && v.side) stage.appendChild(h('div.bw-coin.still.' + v.side, null, h('i', null, ART.icon('sun')), h('i', null, ART.icon('moon'))));
    if (v.id === 'chest') stage.appendChild(h('div.bw-ch', null, ['A', 'B', 'C', 'D'].map(function (c, i) { var n = v.open && v.open[c]; return h('div.chest' + (v.open ? n > 0 ? '.open.good' : n < 0 ? '.open.evil' : '.open' : ''), { style: { '--c': TP.MARKS[i], animationDelay: i * 0.12 + 's' } }, h('u', null), h('s', null, v.open ? n > 0 ? '+' + n : n < 0 ? '−' + -n : '0' : c)); })));
    if (v.id === 'grab' && v.state === 'play') {
      var sig = h('div.bw-sig'); stage.appendChild(sig); rt = function (m) {
        if (m.k === 'sig') { fill(sig, m.s ? ART.icon(m.s) : null); sig.className = 'bw-sig ' + m.s; if (m.s) { SFX.play(m.s === 'star' ? 'star' : 'hit'); FX.ring(sig, m.s === 'star' ? GOLD : '#FF4D5E', 22); } }
        if (m.k === 'grab') { fill(marks[m.id], ART.icon(m.ok ? 'star' : 'mine')); marks[m.id].className = 'mk on'; tiles[m.id].classList.add(m.ok ? 'up' : 'down'); ART.feel(m.id, m.ok ? 'laugh' : 'stun', 3000); SFX.play(m.ok ? 'good' : 'bad'); }
      };
    }
    if (v.id === 'pull' && v.state === 'play') { var knot = h('div.bw-knot', null, ART.icon('star')), rope = h('div.bw-rope', null, knot); stage.appendChild(rope); SFX.play('go'); rt = function (m) { if (m.k === 'pull') knot.style.transform = 'translateX(' + -Math.max(-1, Math.min(1, m.x * 1.6)) * 38 + 'rem)'; }; }
    if (end) {
      rows.forEach(function (r) {
        var n = v.moves[r.id] || 0; after(500, function () { if (!tiles[r.id]) return; if (n) { tiles[r.id].classList.add(n > 0 ? 'up' : 'down'); tiles[r.id].appendChild(h('em', null, (n > 0 ? '+' : '−') + Math.abs(n))); } if (n) ART.feel(r.id, n > 0 ? n > 2 ? 'love' : 'laugh' : 'cry', 5000); });
        after(1300, function () { nums[r.id].textContent = r.stars + n; if (n > 0) { FX.burst(tiles[r.id], { n: 16, v: 34, colors: [GOLD, '#fff'] }); FX.restart(nums[r.id], 'bump'); } });
      });
      after(450, function () { v.links.forEach(function (l, i) { if (l[2] && tiles[l[0]] && tiles[l[1]]) FX.fly(tiles[l[0]], tiles[l[1]], GOLD, null, i * 0.06); }); SFX.play(rows.some(function (r) { return v.moves[r.id] > 0; }) ? 'win' : 'bad'); });
    }
    fill(root, h('div.bw' + (stage.firstChild ? '.bwm' : '') + '.s-' + v.state + '.e-' + v.id, null, h('div.bw-h', null, ART.icon(v.art), h('div', null, h('small', null, end ? v.title : 'Ronda sorpresa'), h('h1', null, end ? v.text : FX.words(v.title)), end ? null : h('p.sub', null, v.sub))), stage.firstChild ? stage : null, grid));
    if (v.state === 'ask') { SFX.play('star'); after(260, function () { var i = root.querySelector('.bw-h .art'); FX.ring(i, '#fff', 14); FX.burst(i, { n: 30, v: 50 }); }); }
    return { stop: function () { late.forEach(clearTimeout); }, rt: rt, done: function (l) { l.forEach(function (id) { if (marks[id] && !marks[id].firstChild) { marks[id].appendChild(TP.h('span.ok')); marks[id].className = 'mk on'; } }); } };
  };
  S.teams = function (v, root) {
    if (v.win >= 0) SFX.play('win');
    fill(root, h('div.teams' + (keys(v.teams).length > 8 ? '.many' : ''), { style: { '--a': GOLD } }, [0, 1].map(function (t) {
      return h('section.t' + t + (v.win === t ? '.win' : v.win >= 0 ? '.lose' : ''), null, ART.icon(t ? 'moon' : 'sun'), h('h1', null, TP.TEAMS[t]), v.score ? h('strong', null, v.score[t]) : null,
        h('div.crew', null, keys(v.teams).filter(function (id) { return v.teams[id] === t; }).map(function (id) { return h('span', null, who(id, v.win === t ? 'happy' : v.win >= 0 ? 'sad' : 'smile'), P(id).name); })));
    })));
  };
  S.turn = function (v, root) { fill(root, v.score ? versus(v.score, v.team) : null, h('div.big', null, who(v.id, 'smile'), h('h1', null, 'Turno de ' + P(v.id).name), h('p', null, v.sub))); };
  S.guessing = function (v, root) {
    var score = h('div'), log = h('ul.log'), n = h('strong', null, '0'), good = 0;
    function put(e) { if (e.kind === 'ok') { good++; n.textContent = good; } log.insertBefore(h('li.' + e.kind, null, h('span', null, e.w), h('small', null, { ok: 'acertada', pass: 'pasada', foul: 'falta' }[e.kind])), log.firstChild); }
    var draw = function (s) { fill(score, versus(s, v.team)); }; draw(v.score); v.log.forEach(put);
    fill(root, score, h('div.guessing' + (v.log.length || !v.over ? '' : '.none'), null, h('div.act', null, who(v.id, v.over ? 'happy' : 'wow'), n, h('p', null, v.over ? (good === 1 ? 'palabra acertada' : 'palabras acertadas') : P(v.id).name + ' ' + v.sub)), log));
    if (v.over) SFX.play('goal');
    return { rt: function (m) { if (m.k === 'log') { put(m.e); draw(m.score); SFX.play(m.e.kind === 'ok' ? 'good' : m.e.kind === 'foul' ? 'bad' : 'move'); } } };
  };

  // ---------- parejas ----------
  var duoFaces = function (ids, mood) { return h('span.pairf', null, ids.map(function (i, k) { return who(i, typeof mood === 'string' ? mood : mood ? mood[k] : 'smile'); })); };
  var duoName = function (ids) { return ids.map(function (i) { return P(i).name; }).join(' y '); };
  S.duos = function (v, root) {
    SFX.play('star');
    fill(root, h('div.panel', null, h('p.kicker', null, 'Estas son las parejas'), h('div.pduos.n' + v.list.length, null, v.list.map(function (ids, i) { return h('div', { style: { animationDelay: 0.15 + i * 0.35 + 's' } }, duoFaces(ids, 'love'), h('b', null, duoName(ids))); }))));
  };
  /** Todas las parejas a la vez: qué dice cada cual y si coinciden. */
  S.match = function (v, root) {
    var late, n = v.rows.length;
    fill(root, h('div.match.m' + Math.min(n, 5) + (v.over ? '.over' : ''), null, h('p.kicker', null, v.kicker), h('h1' + (v.text.length > 38 ? '.long' : ''), null, FX.words(v.text)),
      v.options ? h('div.mopts', null, v.options.map(function (o) { return h('span', null, h('i', { style: { backgroundColor: TP.MARKS[o.mark] } }), o.label); })) : null,
      h('div.mrows', null, v.rows.map(function (r, i) {
        var mood = v.over ? r.ok ? 'love' : ['sad', 'angry'] : r.ok ? 'happy' : 'think';
        var mid = r.big ? h('strong', null, r.big) : r.says ? h('div.mans', null, h('b', null, r.says[0]), ART.icon(r.ok ? 'r_love' : 'broken'), h('b', null, r.says[1])) : r.base ? h('div.mans.base', null, h('b', null, r.base[0]), h('i', null, '+'), h('b', null, r.base[1])) : h('div.mans.base', null, r.note ? h('small', null, P(r.ids[0]).name + ' ' + r.note[0] + ', ' + P(r.ids[1]).name + ' ' + r.note[1]) : ART.icon('sync'));
        return h('div.mrow' + (r.ok ? '.ok' : v.over ? '.no' : ''), { style: { animationDelay: i * 0.12 + 's' } }, who(r.ids[0], typeof mood === 'string' ? mood : mood[0]), h('div.mid', null, mid, h('small.nm', null, duoName(r.ids), r.tag ? h('em', null, r.tag) : null)), who(r.ids[1], typeof mood === 'string' ? mood : mood[1]));
      }))));
    if (v.over) { SFX.play(v.good ? 'good' : 'bad'); late = setTimeout(function () { Array.prototype.forEach.call(root.querySelectorAll('.mrow.ok .mid'), function (e) { FX.burst(e, { n: 16, v: 34, colors: ['#FF5D7A', '#FFC91F', '#fff'] }); }); }, 420); }
    return { rt: function (m) { if (m.k === 'hit') { var e = root.querySelector('[data-p="' + m.id + '"]'); if (e) { e.classList.add('hitp'); SFX.play('move'); } } }, stop: function () { clearTimeout(late); } };
  };
  S.mazes = function (v, root) {
    var S1 = v.S, U = 20, W = S1 * U, box = v.rows.map(function (r, i) {
      var svg = TP.svg('svg', { viewBox: '-3 -3 ' + (W + 6) + ' ' + (W + 6) }), cells = TP.svg('g', { class: 'mcells' }), dot = TP.svg('circle', { cx: U / 2, cy: U / 2, r: 6.5, fill: P(r.ids[1]).color, stroke: INK, 'stroke-width': 1.6 }), seen = {}, x = {};
      svg.appendChild(TP.svg('rect', { x: 0, y: 0, width: W, height: W, rx: 6, class: 'mfog' })); svg.appendChild(cells); svg.appendChild(TP.svg('rect', { x: W - U + 3, y: W - U + 3, width: U - 6, height: U - 6, rx: 4, class: 'mgoal' }));
      if (v.walls) { var d = '', g = v.walls[i]; for (var c = 0; c < S1 * S1; c++) { var cx = c % S1 * U, cy = Math.floor(c / S1) * U; if (g[c].indexOf('R') < 0) d += 'M' + (cx + U) + ' ' + cy + 'v' + U; if (g[c].indexOf('D') < 0) d += 'M' + cx + ' ' + (cy + U) + 'h' + U; } svg.appendChild(TP.svg('path', { d: 'M0 0h' + W + 'v' + W + 'H0z' + d, class: 'mwall' })); }
      svg.appendChild(dot); x.go = function (n) { if (!seen[n]) { seen[n] = 1; cells.appendChild(TP.svg('rect', { x: n % S1 * U + 1, y: Math.floor(n / S1) * U + 1, width: U - 2, height: U - 2, rx: 3 })); } dot.style.transform = 'translate(' + n % S1 * U + 'px,' + Math.floor(n / S1) * U + 'px)'; }; r.seen.forEach(x.go); x.go(r.at);
      x.note = h('b', null, r.done ? r.done + '.º' : ''); x.el = h('div.mz' + (r.done ? '.ok' : ''), null, svg, h('div.mzn', null, duoFaces(r.ids, r.done ? 'happy' : 'wow'), h('span', null, duoName(r.ids)), x.note)); return x;
    });
    fill(root, h('div.mazes.m' + v.rows.length + (v.walls ? '.shown' : ''), null, h('h1', null, v.count != null && v.count !== '' ? v.count : v.over ? 'Así era el camino' : '¡Gritad por dónde!'), h('div', null, box.map(function (x) { return x.el; }))));
    return { rt: function (m) { var x = box[m.i]; if (!x) return; if (m.k === 'bump') { FX.restart(x.el, 'ouch'); SFX.play('hit'); } if (m.k === 'at') { x.go(m.n); if (m.done) { x.note.textContent = m.done + '.º'; x.el.classList.add('ok'); SFX.play('goal'); FX.burst(x.el, { n: 40 }); } else SFX.play('move'); } } };
  };
  S.legs = function (v, root) {
    var lanes = v.rows.map(function (r) { var f = duoFaces(r.ids, r.done ? 'happy' : 'smile'), run = h('div.lrun', { style: { left: r.x * 0.86 + '%' } }, h('i.band'), f), note = h('b', null, r.done ? r.done + '.º' : ''); return { el: h('div.lane2', null, h('small', null, duoName(r.ids)), run, note), run: run, note: note, down: 0 }; });
    fill(root, h('div.legs2', null, h('h1', null, v.count ? v.count : v.over ? 'A la pata coja' : 'Tú, yo, tú, yo'), h('div.track2', null, lanes.map(function (l) { return l.el; }))));
    return { rt: function (m) {
      if (m.k === 'x') m.xs.forEach(function (x, i) { var l = lanes[i]; if (l) { l.run.style.left = x[0] * 0.86 + '%'; if (l.down !== x[1]) { l.down = x[1]; l.run.classList.toggle('down', !!x[1]); } } });
      if (m.k === 'fall') { SFX.play('bad'); v.rows[m.i].ids.forEach(function (id) { ART.feel(id, 'dizzy', 1100); }); }
      if (m.k === 'home') { lanes[m.i].note.textContent = m.n + '.º'; SFX.play(m.n === 1 ? 'win' : 'good'); FX.burst(lanes[m.i].run, { n: 34 }); }
    } };
  };
  /** Una carta grande para dos: conversación, verdad, reto o beso. */
  S.paper2 = function (v, root) {
    fill(root, h('div.pp' + (v.kind ? '.k-' + v.kind : ''), null, who(v.ids[0], v.stamp ? v.hit ? 'love' : 'nervous' : 'smile', 'ppf'), h('div.ppc', null, v.art ? ART.icon(v.art) : null, h('p.kicker', null, v.kicker), h('h1' + (v.text.length > 60 ? '.long' : ''), null, FX.words(v.text)),
      v.got ? h('div.ppg', null, v.ids.map(function (i) { return v.got[i] ? ART.icon('r_' + v.got[i]) : null; })) : null, v.stamp ? h('b.stamp2' + (v.hit ? '' : '.no'), null, v.stamp) : null, v.hearts ? h('div.pph', null, Array.apply(null, Array(Math.min(12, v.hearts))).map(function () { return ART.icon('r_love'); })) : null), who(v.ids[1], v.hit ? 'love' : 'smile', 'ppf')));
    if (v.stamp || v.got) { SFX.play(v.hit ? 'win' : 'bad'); if (v.hit) FX.burst(root.querySelector('.ppc'), { n: 40, wide: true, colors: ['#FF5D7A', '#FF9BC0', '#fff'] }); }
  };
  /** Duelo relámpago de uno contra uno. */
  S.champ = function (v, root) {
    var end = v.state === 'end', nums = [], halves = [0, 1].map(function (i) {
      var id = v.ids && v.ids[i], win = end && v.winner === i, num = nums[i] = h('strong', null, end ? v.res[i] : ''), t = v.teams ? h('p.tm', null, teamName(i)) : null;
      return h('section.ch' + i + (win ? '.win' : end && v.winner >= 0 ? '.lose' : ''), { style: id ? { '--c': P(id).color } : null }, t, v.state === 'pick' ? h('div.cpick', null, v.can[i].map(function (p) { return who(p, 'wow'); })) : who(id, end ? win ? 'laugh' : v.winner < 0 ? 'idle' : 'cry' : 'angry', 'cbig'), id ? h('h2', null, P(id).name) : null, num);
    }), lamp = h('div.clamp' + (v.kind === 'green' && v.state === 'play' ? '.on' : ''), null, v.state === 'play' && v.text ? h('b', null, v.text) : ART.icon(v.kind === 'green' && v.state === 'play' ? 'lock' : 'champions'));
    fill(root, v.wins ? h('div.cwins', null, h('b', null, v.wins[0]), h('span', null, v.stake || 'Duelo'), h('b', null, v.wins[1])) : null, h('div.champ', null, halves[0], h('div.cmid', null, h('h1', null, v.name), lamp, h('p', null, v.state === 'pick' ? '¿A quién mandáis?' : v.what)), halves[1]));
    if (v.state === 'intro') SFX.play('go'); if (end) { SFX.play(v.winner < 0 ? 'bad' : 'win'); if (v.winner >= 0) FX.burst(root.querySelector('.win .cbig'), { n: 50 }); }
    return { rt: function (m) {
      if (m.k === 'green') { lamp.className = 'clamp on go'; fill(lamp, h('b', null, '¡YA!')); SFX.play('go'); }
      if (m.k === 'n') m.n.forEach(function (x, i) { nums[i].textContent = x; }); if (m.k === 'hit') { var i = v.ids.indexOf(m.id); nums[i].textContent = 'Tocado'; SFX.play('move'); }
    } };
  };
  S.dare = function (v, root) {
    var end = v.state === 'end', n = h('strong', null, v.state === 'play' || end ? v.n : ''), pips = [], i; if (v.goal && v.state !== 'who') for (i = 0; i < v.goal; i++) pips.push(h('i' + (i < v.n ? '.on' : '')));
    fill(root, versus(v.score, v.team), h('div.big.dare', null, h('p.kicker', null, v.state === 'bid' ? '¿Cuántas sois capaces de decir?' : v.state === 'who' ? 'La apuesta más alta' : end ? v.ok ? 'Lo han clavado' : 'No han llegado' : 'Sin repetir y en voz alta'), h('h1', null, v.text.charAt(0).toUpperCase() + v.text.slice(1)),
      v.state === 'who' ? h('div.bids', null, [0, 1].map(function (t) { return h('span' + (v.team === t ? '.on' : ''), null, teamName(t), h('b', null, v.bid[t])); })) : v.goal ? h('div.dcount', null, n, h('em', null, 'de ' + v.goal)) : null, pips.length ? h('div.pips', null, pips) : null, v.ref && !end ? h('p', null, 'Cuenta ' + P(v.ref).name) : null));
    if (end) SFX.play(v.ok ? 'win' : 'bad');
    return { rt: function (m) { if (m.k === 'n') { n.textContent = m.n; FX.restart(n, 'bump'); if (pips[m.n - 1]) pips[m.n - 1].className = 'on'; SFX.play('good'); } } };
  };
  /** Bando contra bando o pareja contra pareja: resultado del juego y puntos de la noche. */
  S.sides = function (v, root) {
    var tie = !v.rows.some(function (r) { return r.win; }), late = [], two = v.rows.length === 2; TV.flood(INK);
    var rows = two ? v.rows : v.rows.slice().sort(function (a, b) { return b.score - a.score; });
    fill(root, h('div.sidesv' + (two ? '.two' : ''), null, h('h1', null, tie ? 'Empate' : v.mode === 'sexes' ? (rows[0].win ? 'Ganan las chicas' : 'Ganan los chicos') : v.mode === 'duo' ? 'Gana ' + rows.filter(function (r) { return r.win; })[0].name : 'Ganan ' + rows.filter(function (r) { return r.win; })[0].name),
      h('div.sv', null, rows.map(function (r, i) {
        var pts = h('strong', null, r.wins - (r.win ? 1 : 0)); if (r.win) late.push(setTimeout(function () { pts.textContent = r.wins; pts.classList.add('bump'); FX.ring(pts, GOLD, 16); FX.burst(pts, { n: 46, v: 54 }); SFX.play('star'); }, 1500));
        return h('section' + (r.win ? '.win' : ''), { style: { animationDelay: i * 0.14 + 's' } }, h('div.svf', null, r.ids.map(function (id) { return who(id, r.win ? 'laugh' : tie ? 'smile' : 'sad'); })), h('h2', null, v.mode === 'sexes' ? ART.icon(i ? 'moon' : 'sun') : null, r.name), h('p', null, v.mode === 'duo' ? r.score + ' puntos' : r.score + ' de media'), h('div.svn', null, pts, h('small', null, r.wins === 1 ? 'juego ganado' : 'juegos ganados')));
      }))));
    SFX.play(tie ? 'board' : 'win'); return { stop: function () { late.forEach(clearTimeout); } };
  };

  // ---------- palabras ----------
  S.cross = function (v, root) {
    var u = Math.min(56 / v.W, 40 / v.H, 5), els = {}, filled = {}, clues = [];
    var grid = h('div.xgrid', { style: { width: v.W * u + 'rem', height: v.H * u + 'rem', fontSize: u * 0.56 + 'rem' } });
    function put(c, i) {
      var e = els[c.k], xy = c.k.split(','), first = !e;
      if (first) { e = els[c.k] = { b: h('b'), el: null }; e.el = h('div.xc', { style: { left: xy[0] * u + 'rem', top: xy[1] * u + 'rem', width: u - 0.2 + 'rem', height: u - 0.2 + 'rem' } }, c.n ? h('small', null, c.n) : null, e.b); grid.appendChild(e.el); }
      e.b.textContent = c.c.toUpperCase(); filled[c.k] = !!c.c; if (c.by) e.el.style.backgroundColor = P(c.by).color;
      e.el.className = 'xc' + (c.late ? ' late' : ''); if (!first) { void e.el.offsetWidth; e.el.style.animationDelay = (i || 0) * 0.05 + 's'; e.el.className += ' flip'; }
    }
    v.cells.forEach(function (c) { put(c); });
    var list = function (dir) { return h('div', null, h('h2', null, dir ? 'Verticales' : 'Horizontales'), v.clues.filter(function (c) { return c.dir === dir; }).map(function (c) { var el = h('p', null, h('b', null, c.n), c.clue); clues.push({ el: el, ks: c.ks }); return el; })); };
    fill(root, h('div.cross', null, h('div.xwrap', null, grid), h('div.xclues', null, list(0), list(1)))); strike();
    function strike() { clues.forEach(function (c) { c.el.className = c.ks.every(function (k) { return filled[k]; }) ? 'done' : ''; }); }
    if (v.over) SFX.play('goal');
    return { rt: function (m) { if (m.k === 'cells') { m.set.forEach(put); strike(); SFX.play(m.last ? 'good' : 'flip'); } } };
  };
  S.soup = function (v, root) {
    var s = TP.soup(v, function (id) { return P(id).color; }), list = h('ul'), words = v.words;
    function draw() { fill(list, words.map(function (w) { return h('li' + (w.by ? '.done' : ''), null, w.by ? who(w.by, 'happy') : h('i'), w.label); })); }
    draw(); fill(root, h('div.soupy', null, s.el, h('div', null, h('p.kicker', null, 'Tema'), h('h1', null, v.title), list)));
    return { rt: function (m) { if (m.k === 'mark') { s.mark(m.m); words[m.i].by = m.m.by; draw(); SFX.play('good'); } } };
  };
  S.hidden = function (v, root) {
    var box = {}, ids = keys(v.rows), wrap = h('div.minis' + (ids.length > 5 ? '.two' : ''));
    function put(id, i, m) { m.forEach(function (x, k) { var c = box[id].cells[i * 5 + k]; c.className = 'm' + x; c.style.transitionDelay = k * 0.09 + 's'; }); }
    function face(id, mood) { fill(box[id].face, who(id, mood)); }
    ids.forEach(function (id) { var cells = []; for (var i = 0; i < 30; i++) cells.push(h('i')); box[id] = { cells: cells, face: h('span') }; wrap.appendChild(h('div.mini5', null, h('div.g5', null, cells), h('div.nm', null, box[id].face, h('b', null, P(id).name)))); face(id, v.won[id] ? 'happy' : v.over ? 'sad' : 'idle'); v.rows[id].forEach(function (m, i) { put(id, i, m); }); });
    fill(root, h('div.hidden5', null, v.word ? h('div.tiles', null, v.word.split('').map(function (c) { return h('b', null, c.toUpperCase()); })) : null, wrap));
    if (v.over) SFX.play('good');
    var n = {}; ids.forEach(function (id) { n[id] = v.rows[id].length; });
    return { rt: function (m) { if (m.k === 'row') { put(m.id, n[m.id]++, m.m); if (m.win || n[m.id] >= 6) face(m.id, m.win ? 'happy' : 'dizzy'); SFX.play(m.win ? 'good' : 'flip'); } } };
  };
  S.panel = function (v, root) {
    var els = [], word = h('div'), wrap = h('div.phrase'), hits = h('div.chips', null, v.hit.map(function (i) { return chip(i, null, 'happy'); }));
    v.letters.forEach(function (c) { if (c === ' ') { wrap.appendChild(word); word = h('div'); els.push(null); return; } var e = h('b' + (c ? '.on' : ''), null, c); els.push(e); word.appendChild(e); }); wrap.appendChild(word);
    fill(root, h('div.panel', null, h('p.kicker', null, v.hint), wrap, hits)); if (v.over) SFX.play(v.hit.length ? 'good' : 'bad');
    return { rt: function (m) { if (m.k === 'letter') { els[m.i].textContent = m.c; els[m.i].className = 'on flip'; SFX.play('flip'); } if (m.k === 'hit') { hits.appendChild(chip(m.id, null, 'happy')); SFX.play('good'); } } };
  };
  S.letters = function (v, root) {
    var row = h('div.chips'), len = v.len;
    function draw() { fill(row, keys(len).sort(function (a, b) { return len[b] - len[a]; }).map(function (id, i) { return chip(id, len[id] + ' letras', i ? 'idle' : 'happy'); })); }
    draw(); fill(root, h('div.panel', null, h('p.kicker', null, 'La palabra más larga'), h('div.tiles.nine', null, v.tiles.map(function (c, i) { return h('b', { style: { animationDelay: i * 0.06 + 's' } }, c.toUpperCase()); })), row));
    return { rt: function (m) { if (m.k === 'len') { len[m.id] = m.n; draw(); SFX.play('done'); } } };
  };
  /** Papel que repite los trazos que llegan de un móvil. */
  function paper(strokes) {
    var cv = h('canvas', { width: 1000, height: 1000 }), c = cv.getContext('2d');
    function line(s, from) { var p = s.p; c.strokeStyle = c.fillStyle = s.c; c.lineWidth = s.w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); if (p.length === 2) { c.arc(p[0], p[1], s.w / 2, 0, 7); c.fill(); return; } c.moveTo(p[from], p[from + 1]); for (var i = from + 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); }
    function all() { c.fillStyle = '#fff'; c.fillRect(0, 0, 1000, 1000); strokes.forEach(function (s) { line(s, 0); }); }
    all();
    return { el: h('div.paper', null, cv), rt: function (m) {
      if (m.k === 'stroke') { strokes.push(m.s); line(m.s, 0); }
      else if (m.k === 'more') { var s = strokes[strokes.length - 1]; if (!s) return; var f = Math.max(0, s.p.length - 2); s.p = s.p.concat(m.p); line(s, f); }
      else if (m.k === 'undo') { strokes.pop(); all(); } else if (m.k === 'clear') { strokes = []; all(); }
    } };
  }
  S.draw = function (v, root) {
    var sheet = paper(v.strokes), feed = h('div.feed'), mask = h('div.mask');
    function say(m) { feed.insertBefore(h('div.msg' + (m.ok ? '.ok' : ''), null, who(m.id, m.ok ? 'happy' : 'idle'), h('span', null, m.ok ? P(m.id).name + ' lo ha acertado' : m.text)), feed.firstChild); }
    function word(l) { fill(mask, l.map(function (x) { return x === ' ' ? h('i.sp') : h('i' + (x === '_' ? '' : '.on'), null, x === '_' ? '' : x); })); }
    v.feed.forEach(say); word(v.mask);
    fill(root, h('div.draw', null, sheet.el, h('div.side', null, h('div.artist', null, who(v.artist, v.over && v.hit.length ? 'happy' : 'smile'), h('span', null, v.over ? 'La palabra era' : P(v.artist).name + ' dibuja')), mask, feed)));
    if (v.over) SFX.play(v.hit.length ? 'good' : 'bad');
    return { rt: function (m) {
      if (/^(stroke|more|undo|clear)$/.test(m.k)) sheet.rt(m);
      else if (m.k === 'feed') { say(m.m); SFX.play(m.m.ok ? 'good' : 'move'); } else if (m.k === 'mask') word(m.mask);
    } };
  };
  S.bomb = function (v, root) {
    var typed = h('div.typed', null, v.typing.toUpperCase()), iv; if (v.boom) { SFX.play('boom'); TV.flood('#FF5D5D', true); } else iv = setInterval(function () { SFX.play('tick'); }, 600);
    fill(root, h('div.bomb' + (v.boom ? '.boom' : ''), null,
      h('div.shell', null, v.boom ? ART.icon('bang') : [h('i.fuse', null, h('u')), h('b', null, v.syl.toUpperCase())]),
      h('div.right', null, h('div.turn', null, who(v.turn, v.boom ? 'dizzy' : 'wow'), h('h1', null, P(v.turn).name)), v.boom ? h('p.kicker', null, 'Le ha explotado con «' + v.syl.toUpperCase() + '»') : typed,
        h('div.lives', null, v.order.map(function (id) { var n = v.lives[id], d = []; for (var i = 0; i < n; i++) d.push(h('i')); return h('span' + (n ? '' : '.dead') + (id === v.turn ? '.now' : ''), null, who(id, n ? 'idle' : 'sleep'), h('em', null, d)); })))));
    return { stop: function () { clearInterval(iv); }, rt: function (m) {
      if (m.k === 'typing') typed.textContent = m.s.toUpperCase();
      if (m.k === 'no') { typed.className = 'typed'; void typed.offsetWidth; typed.className = 'typed shake'; SFX.play('bad'); }
      if (m.k === 'pass') { typed.textContent = m.word.toUpperCase(); typed.className = 'typed ok'; SFX.play('good'); }
    } };
  };

  // ---------- reflejos ----------
  S.light = function (v, root) {
    var list = h('div.chips'); TV.flood(v.bg, true);
    fill(root, h('div.light', null, h('h1', null, v.label), list)); v.early.forEach(function (i) { list.appendChild(chip(i, 'fuera', 'dizzy')); });
    if (v.label === '¡Ya!') SFX.play('go'); else if (v.label !== 'Espera…') SFX.play('move');
    return { rt: function (m) { if (m.k === 'early') { list.appendChild(chip(m.id, 'fuera', 'dizzy')); SFX.play('bad'); } if (m.k === 'hit') { list.appendChild(chip(m.id, m.ms + ' ms', 'happy')); SFX.play('done'); } } };
  };
  S.clock = function (v, root) {
    var marks = []; for (var i = 0; i < 60; i++) marks.push('M100 ' + (i % 5 ? 11 : 11) + 'V' + (i % 5 ? 16 : 22)); // cada raya se gira en su propio grupo
    var svg = TP.svg('svg', { viewBox: '0 0 200 200' }), arc = TP.svg('circle', { cx: 100, cy: 100, r: 84, class: 'arc', transform: 'rotate(-90 100 100)' }), hand = TP.svg('g'), raf, t0 = performance.now() - (v.elapsed || 0) * 1000, L = 2 * Math.PI * 84;
    svg.appendChild(TP.svg('circle', { cx: 100, cy: 100, r: 97, fill: '#fff' }));
    marks.forEach(function (d, i) { svg.appendChild(TP.svg('path', { d: d, transform: 'rotate(' + i * 6 + ' 100 100)', class: i % 5 ? 'tk' : 'tk m' })); });
    svg.appendChild(arc); hand.appendChild(TP.svg('path', { d: 'M100 112V34', class: 'hand' })); hand.appendChild(TP.svg('circle', { cx: 100, cy: 100, r: 6 })); svg.appendChild(hand);
    var dial = h('div.dial', null, svg), msg = h('p', null, v.state === 'run' ? 'Contad por dentro' : 'El reloj arranca enseguida'); arc.setAttribute('stroke-dasharray', '0 ' + L);
    fill(root, h('div.clocky', null, dial, h('div', null, h('p.kicker', null, 'Parad el reloj en'), h('h1', null, v.goal, h('small', null, 'segundos')), msg)));
    if (v.state !== 'run') return {};
    SFX.play('go');
    (function f() { var s = (performance.now() - t0) / 1000; if (s > v.hide) { dial.className = 'dial hid'; msg.textContent = 'Ahora, a ciegas'; return; } hand.setAttribute('transform', 'rotate(' + s * 6 + ' 100 100)'); arc.setAttribute('stroke-dasharray', L * s / 60 + ' ' + L); raf = requestAnimationFrame(f); })();
    return { stop: function () { cancelAnimationFrame(raf); } };
  };
  S.simon = function (v, root) {
    var r = TP.ring(), timers = [];
    fill(root, h('div.simon', null, v.all ? h('div.seq', null, v.seq.map(function (i, k) { return h('i', { style: { backgroundColor: TP.MARKS[i], animationDelay: k * 0.07 + 's' } }); })) : r.el, h('h1', null, v.play ? 'Memorizad' : v.all ? 'Era esta' : 'Repetid los ' + v.len),
      v.all ? h('div.chips', null, v.good.map(function (i) { return chip(i, null, 'happy'); }), v.bad.map(function (i) { return chip(i, v.out.indexOf(i) >= 0 ? 'fuera' : 'fallo', 'dizzy'); })) : null));
    if (v.all) SFX.play(v.good.length ? 'good' : 'bad');
    if (v.play) v.seq.forEach(function (i, n) { timers.push(setTimeout(function () { SFX.play('simon', i); r.lit(i, true); timers.push(setTimeout(function () { r.lit(i, false); }, v.step * 0.62)); }, 700 + n * v.step)); });
    return { stop: function () { timers.forEach(clearTimeout); } };
  };
  S.find = function (v, root) {
    var list = h('div.chips'), f = function (x) { var e = ART.who({ avatar: x.a, color: x.c }, x.m || 'idle', 'still', x.l ? [x.l, 0] : null); e.style.transform = 'rotate(' + (x.r || 0) + 'deg)'; return e; };
    fill(root, h('div.big', null, h('div.trio.five', null, [0, 1, 2, 3, 4].map(function () { return f(v.common); })), h('h1', null, 'Uno no es como los demás'), h('p', null, 'Buscadlo en vuestro móvil'), list));
    var put = function (x) { list.appendChild(chip(x.id, String(x.t).replace('.', ',') + ' s', 'happy')); }; v.found.forEach(put);
    return { rt: function (m) { if (m.k === 'found') { put(m.f); SFX.play('good'); } } };
  };
  S.balloons = function (v, root) {
    var row = h('div.balloons'), el = {}; fill(root, row);
    keys(v.b).forEach(function (id) {
      var p = P(id), svg = TP.svg('svg', { viewBox: '0 0 100 150' }); svg.appendChild(TP.svg('path', { d: 'M50 106c0 12-8 14-4 44', class: 'string' })); svg.appendChild(TP.svg('path', { d: 'M50 4c25 0 42 19 42 43S68 98 50 98 8 71 8 47 25 4 50 4zM42 106l8-12 8 12z', fill: p.color })); svg.appendChild(TP.svg('path', { d: 'M24 42c1-10 7-17 15-20', class: 'shine' }));
      var e = el[id] = { ball: h('div.ball', null, svg), val: h('b') }; e.box = h('div.bl', null, h('div.air', null, e.ball), e.val, h('small', null, p.name)); row.appendChild(e.box); put(id, v.b[id]);
    });
    function put(id, b) { var e = el[id]; if (!e) return; e.ball.style.transform = 'scale(' + (0.42 + Math.min(b.n, 34) * 0.019) + ')'; e.val.textContent = b.s === 'pop' ? 0 : b.v; e.box.className = 'bl ' + b.s; if (b.s === 'pop') fill(e.ball, ART.icon('bang')); }
    return { rt: function (m) { if (m.k === 'balloon') { put(m.id, m.b); SFX.play(m.b.s === 'pop' ? 'pop' : m.b.s === 'safe' ? 'good' : 'move'); } } };
  };

  // ---------- carreras ----------
  S.race = function (v, root) {
    var lanes = h('div.lanes'), el = {}; fill(root, lanes);
    keys(v.pos).forEach(function (id) { var e = el[id] = { bar: h('i', { style: { backgroundColor: P(id).color } }), run: h('div.runner', null, who(id)), end: h('em') }; lanes.appendChild(h('div.lane', null, h('span', null, P(id).name), h('div.tr', null, e.bar, e.run), e.end)); });
    function put(pos, fin) { keys(pos).forEach(function (id) { var e = el[id]; if (!e) return; var f = Math.min(1, pos[id] / v.goal); e.bar.style.transform = 'scaleX(' + f + ')'; e.run.style.left = f * 100 + '%'; e.run.style.marginTop = pos[id] % 2 ? '-.35rem' : 0; var k = fin.indexOf(id); if (k >= 0 && !e.done) { e.done = 1; e.end.textContent = k + 1; fill(e.run, who(id, 'happy')); SFX.play('good'); } }); }
    put(v.pos, v.fin); countOver(root, v);
    return { rt: function (m) { if (m.k === 'pos') { put(m.pos, m.fin); SFX.play('hit'); } } };
  };
  S.tug = function (v, root) {
    var side = function (t, mood) { return h('div.crew.c' + t, null, keys(v.teams).filter(function (id) { return v.teams[id] === t; }).map(function (id) { return h('span', null, who(id, mood), h('small', null, P(id).name)); })); };
    var mood = function (t) { return v.win == null || v.win < 0 ? 'idle' : v.win === t ? 'happy' : 'dizzy'; }, rope = h('div.rope', null, side(0, mood(0)), h('i.knot'), side(1, mood(1)));
    fill(root, h('div.tug', null, h('div.sides', null, teamName(0), teamName(1)), h('div.pit', null, h('i.goal.l'), h('i.goal.r'), h('i.mid'), rope), h('h1', null, v.win == null ? 'Tirad todos a la vez' : v.win < 0 ? 'Empate' : TV.wins(v.win))));
    var put = function (x) { rope.style.transform = 'translateX(' + x * 0.13 + 'rem)'; }; put(v.x); countOver(root, v); if (v.win >= 0) SFX.play('win');
    return { rt: function (m) { if (m.k === 'x') put(m.x); } };
  };
  S.runner = function (v, root) {
    var f = null, at = 0, shift = 0, fx = sparks(), prev = null, acc = TV.game('jump').color;
    var b = board(root, 160, 74, function (c, dt, now) {
      if (f) shift += f.v * dt;
      c.fillStyle = '#fff'; c.fillRect(0, 0, 160, 74);
      disc(c, 128, 20, 9, '#FFE3A1');
      [[0.12, 46, 26, '#F1F2F6'], [0.28, 52, 18, '#E4E6EE']].forEach(function (l) { for (var i = 0; i < 6; i++) { var x = ((i * 42 - shift * l[0]) % 252 + 252) % 252 - 46; disc(c, x, 60, l[2] + i % 3 * 4, l[3]); } });
      c.fillStyle = INK; c.fillRect(0, 60, 160, 0.9); c.fillStyle = '#ECEEF2'; c.fillRect(0, 60.9, 160, 14);
      c.fillStyle = '#C4C8D4'; for (var i = -1; i < 10; i++) c.fillRect(i * 20 - shift % 20, 64.5, 9, 0.8);
      if (f) { var ex = Math.min(0.08, (performance.now() - at) / 1000) * f.v; f.ob.forEach(function (o) { var x = o[0] - ex - o[1] / 2, y = 60 - o[2], r = 1.4; c.fillStyle = acc; c.beginPath(); c.moveTo(x, 60); c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.lineTo(x + o[1] - r, y); c.quadraticCurveTo(x + o[1], y, x + o[1], y + r); c.lineTo(x + o[1], 60); c.fill(); }); }
      v.ids.forEach(function (id, i) {
        var s = f ? f.p[i] : [0, 2, 0], p = P(id), x = v.xs[i]; if (!s[1]) return; var hop = s[0] ? 0 : Math.abs(Math.sin(shift / 5 + i)) * 0.9, y = 55.6 - s[0] - hop;
        oval(c, x, 60.4, 3.6 - s[0] * 0.12, 0.7, 'rgba(21,21,31,.16)'); c.globalAlpha = s[2] && Math.floor(now * 11) % 2 ? 0.3 : 1;
        ART.paintWho(c, p, x, y, 9, { mood: s[2] ? 'dizzy' : s[0] ? 'wow' : '', look: [1, 0], rot: s[0] ? 0.12 : 0, squash: s[0] ? 0.95 : 1 }); text(c, p.name, x, y - 7, 2.7, INK, 700, '#fff'); c.globalAlpha = 1;
        for (var k = 0; k < s[1]; k++) disc(c, x + (k - (s[1] - 1) / 2) * 2.6, 70, 0.8, INK);
      });
      fx.draw(c, dt);
    });
    countOver(root, v);
    return { stop: b.stop, rt: function (m) { if (m.k !== 'f') return; if (prev) m.p.forEach(function (s, i) { if (s[1] < prev[i][1]) { fx.add(v.xs[i], 55, { r: 9, c: acc }); SFX.play(s[1] ? 'hit' : 'bad'); } }); prev = m.p; f = m; at = performance.now(); } };
  };

  // ---------- arenas ----------
  S.arena = function (v, root) {
    var pos = v.ents.map(function (e) { return { x: e.x, y: e.y, vx: 0, vy: 0, on: 1, hot: 0, a: 1, tail: [] }; }), tgt = null, R = v.r, r = v.r, fx = sparks(), ball = v.ball && v.ball.slice(), bt = ball, spin = 0, items = [], fuse = null, pts = null, score = v.score, shout = null, night = v.field === 'sky', tiles = (v.tiles || []).map(function (s) { return { s: s, f: s === 2 ? 1 : 0 }; });
    var head = v.field === 'pitch' ? h('div') : null, stars = []; for (var i = 0; i < 40; i++) stars.push([Math.random() * 160, Math.random() * 74, 0.15 + Math.random() * 0.35]);
    var seeScore = function () { if (head) fill(head, versus(score)); }; if (head) { root.appendChild(head); seeScore(); }
    function ground(c, now) {
      if (v.field === 'island') {
        c.fillStyle = '#CFE0FF'; c.fillRect(0, 0, 160, 90);
        for (var i = 1; i < 6; i++) ring(c, 80, 45, R + i * 11 + Math.sin(now * 1.2 + i) * 0.8, 0.5, 'rgba(255,255,255,' + (0.95 - i * 0.15) + ')');
        disc(c, 80, 45.6, R + 2.4 + Math.sin(now * 1.6) * 0.5, 'rgba(255,255,255,.75)'); oval(c, 80, 47.4, R, R, '#E0BE86'); disc(c, 80, 45, R, '#FFEFCB'); ring(c, 80, 45, R - 1.6, 0.6, '#F3DCA8'); ring(c, 80, 45, Math.min(12, R * 0.5), 0.6, '#F3DCA8'); [[30, 0.7], [140, 0.55], [250, 0.8], [320, 0.45]].forEach(function (q) { disc(c, 80 + Math.cos(q[0]) * R * q[1], 45 + Math.sin(q[0]) * R * q[1], 0.7, '#EFD49A'); });
      } else if (v.field === 'floor') {
        c.fillStyle = '#1B1B2B'; c.fillRect(0, 0, 160, 90);
        for (var ti = 0; ti < tiles.length; ti++) { var t = tiles[ti], tx = ti % 16 * 10, ty = Math.floor(ti / 16) * 10; if (t.s === 2) { t.f = Math.min(1, t.f + 0.06); if (t.f >= 1) continue; }
          var sh = t.s === 1 ? Math.sin(now * 60 + ti) * 0.28 : 0, z = 9.3 * (1 - t.f), o = (10 - z) / 2; c.globalAlpha = 1 - t.f; if (!t.f) { c.fillStyle = t.s ? '#C2552F' : '#8E93B8'; box(c, tx + o + sh, ty + o + 1.1, z, z, 1.8); } c.fillStyle = t.s ? '#FF9330' : (ti + Math.floor(ti / 16)) % 2 ? '#F4F5FA' : '#DFE2EE'; box(c, tx + o + sh, ty + o, z, z, 1.8);
          if (t.s === 1) { c.strokeStyle = '#A33F1E'; c.lineWidth = 0.5; c.beginPath(); c.moveTo(tx + 2, ty + 3); c.lineTo(tx + 5, ty + 5); c.lineTo(tx + 4, ty + 8); c.moveTo(tx + 5, ty + 5); c.lineTo(tx + 8, ty + 4); c.stroke(); } c.globalAlpha = 1; }
      } else if (v.field === 'yard') { c.fillStyle = '#fff'; c.fillRect(0, 0, 160, 90); c.fillStyle = '#DDE0E9'; for (var x = 5; x < 160; x += 10) for (var y = 5; y < 90; y += 10) { c.beginPath(); c.arc(x, y, 0.45, 0, 7); c.fill(); } }
      else if (v.field === 'pitch') {
        c.fillStyle = '#CDEED9'; c.fillRect(0, 0, 160, 90); c.fillStyle = '#C1E8CF'; for (var s = 0; s < 8; s += 2) c.fillRect(s * 20, 0, 20, 90);
        c.strokeStyle = '#fff'; c.lineWidth = 0.8; c.strokeRect(2, 2, 156, 86); c.beginPath(); c.moveTo(80, 2); c.lineTo(80, 88); c.moveTo(93, 45); c.arc(80, 45, 13, 0, 7); c.stroke(); c.strokeRect(2, 23, 18, 44); c.strokeRect(140, 23, 18, 44); disc(c, 80, 45, 1, '#fff');
        c.lineCap = 'round'; c.lineWidth = 2; [0, 1].forEach(function (t) { c.strokeStyle = TP.TEAM[t]; c.beginPath(); c.moveTo(t ? 158 : 2, 31); c.lineTo(t ? 158 : 2, 59); c.stroke(); }); c.lineCap = 'butt';
      } else { c.fillStyle = INK; c.fillRect(0, 0, 160, 90); stars.forEach(function (q, i) { c.globalAlpha = 0.35 + 0.3 * Math.sin(now * 1.5 + i); disc(c, q[0], q[1], q[2], '#fff'); }); c.globalAlpha = 1; disc(c, 132, 18, 10, '#F4EFD9'); disc(c, 128, 15, 9.4, INK); oval(c, 30, 92, 46, 13, '#20202E'); oval(c, 122, 94, 58, 17, '#20202E'); c.fillStyle = '#2E2E42'; c.fillRect(0, 86.4, 160, 4); }
    }
    var b = board(root, 160, 90, function (c, dt, now) {
      var k = Math.min(1, dt * 22); if (v.field === 'island') R += (r - R) * k; ground(c, now);
      items.forEach(function (it) { ART.paint(c, ['star', 'gem', 'mine'][it[2]], it[0], it[1], [7, 7.5, 8][it[2]], it[2] === 2 ? 0 : Math.sin(now * 3 + it[0]) * 0.25); });
      pos.forEach(function (p, i) { // estelas y sombras, siempre por debajo de todos
        var q = tgt && tgt[i], ox = p.x, oy = p.y; if (q) { p.x += (q[0] - p.x) * k; p.y += (q[1] - p.y) * k; p.on = q[2]; p.hot = q[3]; }
        if (dt) { p.vx += ((p.x - ox) / dt - p.vx) * 0.25; p.vy += ((p.y - oy) / dt - p.vy) * 0.25; } p.a = p.on ? 1 : Math.max(0, p.a - dt * 2.5); if (!p.a) return;
        var e = v.ents[i], speed = Math.hypot(p.vx, p.vy); p.tail.unshift([p.x, p.y]); if (p.tail.length > 9) p.tail.pop();
        if (speed > 16 && p.on) p.tail.forEach(function (t, j) { if (j % 2) return; c.globalAlpha = 0.16 * (1 - j / 10); disc(c, t[0], t[1], e.r * (1 - j * 0.07), P(e.id).color); }); c.globalAlpha = 1;
        oval(c, p.x, p.y + e.r * 1.02, e.r * 0.86 * p.a, e.r * 0.26 * p.a, night ? 'rgba(0,0,0,.5)' : 'rgba(21,21,31,.14)');
      });
      pos.forEach(function (p, i) {
        if (!p.a) return; var e = v.ents[i], pl = P(e.id), hot = p.hot && v.field === 'yard';
        if (hot) { var beat = (now * (fuse < 4 ? 5 : 2)) % 1; ring(c, p.x, p.y, e.r + 1.5 + beat * 6, 1.4 * (1 - beat), '#FF5D5D'); disc(c, p.x, p.y, e.r + 1.3, '#FF5D5D'); }
        c.globalAlpha = p.hot && night ? 0.5 : 1;
        ART.paintWho(c, pl, p.x, p.y, e.r * 2.15 * p.a, { ring: e.team != null ? TP.TEAM[e.team] : null, look: [Math.max(-1, Math.min(1, p.vx / 26)), Math.max(-1, Math.min(1, p.vy / 26))], mood: !p.on || (p.hot && night) ? 'dizzy' : hot ? 'wow' : '', rot: p.on ? p.vx * 0.003 : (1 - p.a) * 5 });
        if (hot) ART.paint(c, 'potato', p.x + 3.4, p.y - 4, 6.4, Math.sin(now * 14) * 0.15); c.globalAlpha = 1;
        if (p.on) text(c, pl.name, p.x, p.y < e.r + 9 ? p.y + e.r + 4 : p.y - e.r - (hot ? 6.5 : 3), 2.8, night ? '#fff' : INK, 700, night ? INK : '#fff');
        if (pts && night) text(c, pts[i], p.x, 88.4, 3, '#fff', 800);
      });
      if (ball) { var bx = ball[0]; ball[0] += (bt[0] - ball[0]) * k; ball[1] += (bt[1] - ball[1]) * k; spin += (ball[0] - bx) * 0.25; oval(c, ball[0], ball[1] + 3, 2.6, 0.8, 'rgba(21,21,31,.16)'); ART.paint(c, 'ball', ball[0], ball[1], 6.6, spin); }
      fx.draw(c, dt);
      if (shout) { shout.t -= dt; var z = Math.min(1, (1.8 - shout.t) * 5); c.globalAlpha = Math.min(1, shout.t * 3); text(c, 'Gol', 80, 41, 26 * z, INK, 800); text(c, shout.sub, 80, 60, 6.5, INK); c.globalAlpha = 1; if (shout.t <= 0) shout = null; }
    });
    countOver(root, v); var was = null;
    return { stop: b.stop, rt: function (m) {
      if (m.k !== 'f') return;
      tgt = m.p; if (m.r != null) r = m.r; if (m.ball) bt = m.ball; if (m.items) items = m.items; if (m.pts) pts = m.pts; if ('fuse' in m) fuse = m.fuse;
      (m.ch || []).forEach(function (x) { tiles[x[0]].s = x[1]; });
      (m.fx || []).forEach(function (f) { if (night) { fx.add(f[0], f[1], { s: (f[2] > 0 ? '+' : '−') + Math.abs(f[2]), c: f[2] > 0 ? '#FFC91F' : '#FF5D5D' }); SFX.play(f[2] > 0 ? 'star' : 'pop'); } else { fx.add(f[0], f[1], { r: v.field === 'yard' ? 10 : 5 }); SFX.play('hit'); } });
      if (m.boom) { m.boom.forEach(function (x) { fx.add(x[0], x[1], { art: 'bang', z: 30, d: 0.9 }); }); SFX.play('boom'); }
      if (v.field === 'floor' && was) m.p.forEach(function (p, i) { if (!p[2] && was[i][2]) SFX.play('whoosh'); });
      if (v.field === 'island' && was) m.p.forEach(function (p, i) { if (!p[2] && was[i][2]) { fx.add(p[0], p[1], { r: 11, d: 0.9, c: '#fff' }); fx.add(p[0], p[1], { r: 6, d: 0.7, c: '#fff' }); SFX.play('pop'); } });
      if (m.goal != null) { score = m.score; seeScore(); shout = { sub: m.by ? 'de ' + P(m.by).name : 'para ' + TP.TEAMS[m.goal], t: 1.8 }; SFX.play('goal'); }
      was = m.p;
    } };
  };
  S.grid = function (v, root) {
    var cells = v.cells.slice(), heads = v.heads, drops = v.drops || [], W = v.W, H = v.H, tron = v.mode === 'tron', fx = sparks(), off = document.createElement('canvas'), q = tron ? 14 : 28, share = tron ? null : h('div.share');
    var soft = heads.map(function (p) { return [p[0], p[1], 0, 0]; });
    off.width = W * q; off.height = H * q; var o = off.getContext('2d'), color = v.teams ? TP.TEAM : v.ids.map(function (i) { return P(i).color; }), tot = color.map(function () { return 0; });
    /** El suelo va en el mismo lienzo que las casillas: se pinta una vez y no en cada fotograma. */
    function ground(x, y, val) { o.fillStyle = tron ? INK : '#fff'; o.fillRect(x, y, q, q); if (!tron && !val) { o.fillStyle = '#E1E4EC'; o.beginPath(); o.arc(x + q / 2, y + q / 2, q * 0.07, 0, 7); o.fill(); } }
    for (var n0 = 0; n0 < W * H; n0++) ground(n0 % W * q, Math.floor(n0 / W) * q, 0);
    if (tron) { o.fillStyle = '#30303F'; for (var gx = 4; gx < W; gx += 4) for (var gy = 4; gy < H; gy += 4) o.fillRect((gx - 0.1) * q, (gy - 0.1) * q, 0.2 * q, 0.2 * q); }
    // En «Pinta el suelo» cada casilla es una tesela con su junta; en las motos el trazo es continuo.
    function cell(i, val) { if (!tron) { if (cells[i]) tot[cells[i] - 1]--; if (val) tot[val - 1]++; } cells[i] = val; var x = i % W * q, y = Math.floor(i / W) * q; ground(x, y, val); if (!val) return; o.fillStyle = color[val - 1]; if (tron) o.fillRect(x, y, q, q); else { var g = 1.5, r = 6, s = q - g * 2; x += g; y += g; o.beginPath(); o.moveTo(x + r, y); o.arcTo(x + s, y, x + s, y + s, r); o.arcTo(x + s, y + s, x, y + s, r); o.arcTo(x, y + s, x, y, r); o.arcTo(x, y, x + s, y, r); o.fill(); } }
    var init = cells.slice(); cells = cells.map(function () { return 0; }); init.forEach(function (c, i) { if (c) cell(i, c); });
    var shares = color.map(function (id, i) { return h('i', { style: { backgroundColor: color[i] } }); }); if (share) root.appendChild(fill(share, shares));
    function bar() { if (share) shares.forEach(function (e, i) { e.style.width = tot[i] / (W * H) * 100 + '%'; }); }
    bar();
    var b = board(root, W, H, function (c, dt, now) {
      c.drawImage(off, 0, 0, W, H);
      drops.forEach(function (d) { ART.paint(c, 'pail', d[0] + 0.5, d[1] + 0.5, 1.7 + Math.sin(now * 4) * 0.12); });
      heads.forEach(function (p, i) {
        var s = soft[i], k = Math.min(1, dt * (tron ? 34 : 24)); if (Math.abs(p[0] - s[0]) + Math.abs(p[1] - s[1]) > 5) { s[0] = p[0]; s[1] = p[1]; } s[2] += ((p[0] - s[0]) * 2 - s[2]) * 0.3; s[3] += ((p[1] - s[1]) * 2 - s[3]) * 0.3; s[0] += (p[0] - s[0]) * k; s[1] += (p[1] - s[1]) * k; if (!p[2]) return;
        var pl = P(v.ids[i]), X = s[0] + 0.5, Y = s[1] + 0.5, look = [Math.max(-1, Math.min(1, s[2])), Math.max(-1, Math.min(1, s[3]))];
        if (tron) { c.globalAlpha = 0.22; disc(c, X, Y, 2.6, pl.color); c.globalAlpha = 1; } else oval(c, X, Y + 0.85, 0.7, 0.22, 'rgba(21,21,31,.25)');
        ART.paintWho(c, pl, X, Y, tron ? 3.2 : 2.1, { look: look, ring: tron ? INK : v.teams ? TP.TEAM[v.teams[v.ids[i]]] : '#fff' }); if (v.count) text(c, pl.name, X, Y - (tron ? 3 : 1.9), tron ? 2 : 1, tron ? '#fff' : INK, 700, tron ? INK : '#fff');
      });
      fx.draw(c, dt);
    });
    countOver(root, v);
    return { stop: b.stop, rt: function (m) {
      if (m.k !== 'g') return;
      m.set.forEach(function (s) { cell(s[0], s[1]); });
      m.heads.forEach(function (p, i) { if (!p[2] && heads[i][2]) { fx.add(heads[i][0], heads[i][1], { art: 'bang', z: 9, d: 0.8 }); SFX.play('boom'); } });
      heads = m.heads; if (m.drops) drops = m.drops; bar();
    } };
  };

  // ---------- letras en guerra ----------
  function tileGrid(cells, S, special) { var els = []; return { els: els, el: h('div.bgrid.s' + S, null, cells.map(function (c, i) { var e = h('b', { style: { animationDelay: i * 0.025 + 's' } }, h('i', null, c.toUpperCase())); els.push(e); return e; })), mark: function (sp) { els.forEach(function (e, i) { e.className = sp[i] || ''; }); } }; }
  function track(cells, S, path, color) { var u = 100 / S, svg = TP.svg('svg', { viewBox: '0 0 100 100', class: 'trail' }); svg.appendChild(TP.svg('polyline', { points: path.map(function (i) { return (i % S + 0.5) * u + ',' + (Math.floor(i / S) + 0.5) * u; }).join(' '), stroke: color, pathLength: 1 })); return svg; }
  S.boggle = function (v, root) {
    var t = tileGrid(v.cells, v.S), rows = {}, list = h('div.wars'), feed = h('div.bfeed'), n = v.rank.length, hgt = Math.min(5.4, 41 / n);
    t.mark(v.special || {});
    v.rank.forEach(function (r) { var e = rows[r[0]] = { pts: h('b', null, 0), fx: h('span.fx'), nw: h('small') }; e.el = h('div.war', { style: { height: hgt - 0.6 + 'rem' } }, who(r[0]), h('span.nm', null, P(r[0]).name, e.nw), e.fx, e.pts); list.appendChild(e.el); });
    function rank(l) { l.forEach(function (r, i) { var e = rows[r[0]]; if (!e) return; e.el.style.transform = 'translateY(' + i * hgt + 'rem)'; e.pts.textContent = r[1]; e.nw.textContent = r[2] + (r[2] === 1 ? ' palabra' : ' palabras'); e.el.className = 'war' + (i === 0 && r[1] ? '.top'.replace('.', ' ') : '') + r[3].map(function (k) { return ' x-' + k; }).join(''); var key = r[3].join(); if (e.key !== key) { e.key = key; fill(e.fx, r[3].map(function (k) { return ART.icon(k); })); } }); }
    function ev(x, live) {
      var word = x.p === 'word', el = h('div.ev' + (word ? '.w' : '.jab'), null, who(x.a, word ? 'happy' : 'wink'), h('span', null, word ? h('b', null, '+' + x.pts) : null, x.text), word ? null : ART.icon(x.p)); feed.insertBefore(el, feed.firstChild); while (feed.children.length > 6) feed.removeChild(feed.lastChild);
      if (live) SFX.play(word ? 'done' : { ice: 'freeze', ink: 'splat', steal: 'evil', mirror: 'star', turbo: 'go', spin: 'evil' }[x.p]);
    }
    rank(v.rank); v.feed.slice().reverse().forEach(function (x) { ev(x); });
    var box = h('div.bmid' + (v.rush ? '.rush' : ''), null, t.el); fill(root, h('div.bog', null, list, box, h('div.bside', null, h('p.kicker', null, 'En directo'), feed))); countOver(root, v);
    return { rt: function (m) { if (m.k === 'rank') rank(m.rank); if (m.k === 'spec') { t.mark(m.special); } if (m.k === 'ev') ev(m.e, true); if (m.k === 'rush') { box.className = 'bmid rush'; root.appendChild(h('div.shout', null, h('b', null, 'Hora loca'), h('span', null, 'Todo vale doble'))); SFX.play('go'); SFX.hurry(1.15); } } };
  };
  S.boggled = function (v, root) {
    var t = tileGrid(v.cells, v.S); v.path.forEach(function (i) { t.els[i].className = 'on'; }); if (v.path.length) t.el.appendChild(track(v.cells, v.S, v.path, '#2CC98B')); SFX.play('goal');
    fill(root, h('div.bog.end', null, h('div.bmid', null, t.el), h('div.found', null, h('p.kicker', null, 'Había ' + v.count + ' palabras. Nadie vio…'), h('h1', null, v.word.toUpperCase() || 'Ninguna: las visteis todas'),
      h('ol', null, v.tops.map(function (x, i) { return h('li', { style: { animationDelay: 0.2 + i * 0.07 + 's' } }, who(x.id, i ? 'smile' : 'happy'), h('span', null, P(x.id).name), h('em', null, x.word), h('small', null, x.n), h('b', null, x.score)); })))));
  };

  // ---------- equipos, segunda tanda ----------
  S.codes = function (v, root) {
    var votes = [], who2 = h('div.cl', null, who(v.id || keys({})[0], v.boom ? 'dizzy' : 'smile'), v.clue ? [h('b', null, v.clue.w), h('em', null, v.clue.n)] : h('span', null, P(v.id).name + ' ' + (v.say || '')));
    var tiles = v.words.map(function (w, i) { var s = w.s != null ? w.s : v.key ? 'k' + v.key[i] : 'u', box = h('span.vt'); votes.push(box); return h('div.cd.c' + s + (v.last === i ? '.flip' : ''), null, w.s === 'x' ? ART.icon('bang') : null, h('b' + (w.w.length > 9 ? '.long' : ''), null, w.w), box); });
    var side = function (t) { return h('div.cside' + (v.team === t && !v.over ? '.lit' : ''), null, ART.icon(t ? 'moon' : 'sun'), h('strong', null, v.left[t]), h('small', null, 'por encontrar')); };
    function put(o) { votes.forEach(function (b, i) { fill(b, keys(o).filter(function (id) { return o[id] === i; }).map(function (id) { return who(id, 'smile'); })); }); }
    if (v.votes) put(v.votes); if (v.last != null) SFX.play(v.boom ? 'boom' : v.words[v.last].s === String(v.team) ? 'good' : 'bad'); if (v.boom) TV.flood('#FF5D5D', true);
    fill(root, v.over ? h('p.kicker.mid', null, 'Esto era lo que sabían los capitanes') : who2, h('div.codes', { style: { '--a': GOLD } }, side(0), h('div.cgrid', null, tiles), side(1)));
    return { rt: function (m) { if (m.k === 'votes') { put(m.votes); SFX.play('move'); } } };
  };
  S.survey = function (v, root) {
    var pot = h('b', null, v.pot), slabs = [], strikes = h('div.xs'), top = versus(v.score, v.team);
    function slab(i, x, live) { var e = slabs[i]; e.className = 'slab' + (x ? ' on' + (x.by ? '' : ' late') : '') + (live ? ' flip' : ''); fill(e, x ? [x.by ? who(x.by, 'happy') : null, h('span', null, x.label), h('b', null, x.pts)] : h('i', null, i + 1)); }
    function xs(n) { fill(strikes, [1, 2, 3].map(function (k) { return h('i' + (k <= n ? '.on' : '')); })); }
    v.rows.forEach(function (x, i) { slabs.push(h('div')); slab(i, x); }); xs(v.strikes);
    fill(root, top, h('div.survey', null, h('h1' + (v.q.length > 34 ? '.long' : ''), null, v.q), h('div.slabs', null, slabs), h('div.pot', null, v.steal && !v.over ? h('span.st', null, '¡A robar! Un solo intento') : v.steal ? null : strikes, h('span', null, 'Bote'), pot))); if (v.over) SFX.play('goal'); if (v.steal && !v.over) SFX.play('evil');
    return { rt: function (m) {
      if (m.k === 'open') { slab(m.i, m.row, true); pot.textContent = m.pot; SFX.play('good'); }
      if (m.k === 'strike') { xs(m.n); SFX.play('bad'); var x = [], i; for (i = 0; i < m.n; i++) x.push(h('i')); var o = h('div.nope', null, h('div', null, x), h('span', null, who(m.by, 'sad'), '«' + m.text + '»')); root.appendChild(o); setTimeout(function () { if (o.parentNode) root.removeChild(o); }, 1500); }
    } };
  };
  S.wave = function (v, root) {
    var d = TP.dial(v.over ? v.target : null); d.needle(v.x); if (!v.clue) d.hide(); if (v.over) SFX.play(v.pts === 4 ? 'win' : v.pts ? 'good' : 'bad');
    fill(root, versus(v.score, v.team), h('div.wave' + (v.over ? '.over' : ''), null, h('div.wq', null, who(v.id, v.over ? (v.pts > 2 ? 'happy' : v.pts ? 'smile' : 'dizzy') : 'smile'), v.clue ? h('h1', null, v.clue) : h('h1.dim', null, P(v.id).name + ' busca una pista')), d.el, h('div.ends', null, h('b', null, v.a), v.over ? h('em', null, v.pts ? '+' + v.pts : 'Nada', v.steal ? h('small', null, '+1 para el rival') : null) : v.bet ? h('span', null, '¿Más a la izquierda o a la derecha?') : null, h('b', null, v.b))));
    return { rt: function (m) { if (m.k === 'needle') d.needle(m.x); } };
  };
  S.sketch = function (v, root) {
    var sheets = v.strokes.map(paper), feed = h('div.feed'); function say(m) { feed.insertBefore(h('div.msg', null, who(m.id), h('span', null, m.text)), feed.firstChild); while (feed.children.length > 12) feed.removeChild(feed.lastChild); }
    v.feed.forEach(say); if (v.over) SFX.play(v.win >= 0 ? 'win' : 'bad');
    var side = function (t) { return h('div.sk' + (v.win === t ? '.won' : v.over ? '.lost' : ''), null, h('div.artist', null, ART.icon(t ? 'moon' : 'sun'), who(v.artists[t], v.win === t ? 'happy' : 'smile'), h('span', null, P(v.artists[t]).name), h('b', null, v.score[t])), sheets[t].el); };
    fill(root, h('div.sketch', { style: { '--a': GOLD } }, side(0), h('div.side', null, h('p.kicker', null, v.over ? (v.by ? 'Lo adivinó ' + P(v.by).name : 'Nadie lo vio') : v.size + ' letras'), v.over ? h('h1', null, v.word) : null, feed), side(1)));
    return { rt: function (m) { if (m.b != null) sheets[m.b].rt(m); else if (m.k === 'feed') { say(m.m); SFX.play('move'); } } };
  };
  S.boats = function (v, root) {
    var crew = [0, 1].map(function (t) { return keys(v.teams).filter(function (id) { return v.teams[id] === t; }); }), pos = v.x.slice(), at = v.x.slice(), swing = [0, 0], who1 = [[], []], fx = sparks(), wake = [];
    var b = board(root, 160, 74, function (c, dt, now) {
      c.fillStyle = '#BFE3FF'; c.fillRect(0, 0, 160, 74); c.fillStyle = '#CFEBFF'; c.fillRect(0, 0, 160, 37); c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 0.7; c.lineCap = 'round';
      for (var i = 0; i < 26; i++) { var wx = (i * 37 + Math.sin(now + i) * 2) % 160, wy = 5 + i * 17 % 68; c.beginPath(); c.moveTo(wx, wy); c.quadraticCurveTo(wx + 2, wy - 1.2, wx + 4, wy); c.quadraticCurveTo(wx + 6, wy + 1.2, wx + 8, wy); c.stroke(); }
      c.setLineDash([2, 2]); c.beginPath(); c.moveTo(0, 37); c.lineTo(160, 37); c.stroke(); c.setLineDash([]);
      for (i = 0; i < 24; i++) for (var j = 0; j < 2; j++) { c.fillStyle = (i + j) % 2 ? INK : '#fff'; c.fillRect(148 + j * 3, i * 3.1, 3, 3.1); }
      wake = wake.filter(function (w) { w.t += dt; if (w.t > 1.2) return false; c.globalAlpha = 0.6 * (1 - w.t / 1.2); disc(c, w.x, w.y, 1 + w.t * 2.6, '#fff'); c.globalAlpha = 1; return true; });
      [0, 1].forEach(function (t) {
        at[t] += (pos[t] - at[t]) * Math.min(1, dt * 7); swing[t] = Math.max(0, swing[t] - dt * 3); var n = crew[t].length, len = Math.max(20, n * 8 + 8), nose = 57 + at[t] / v.goal * 91, y = (t ? 56 : 20) + Math.sin(now * 2 + t * 2) * 0.6, x0 = nose - len, col = TP.TEAM[t];
        oval(c, nose - len / 2, y + 9, len / 2, 2.4, 'rgba(21,60,110,.16)');
        crew[t].forEach(function (id, k) { var x = x0 + 7 + k * 8, up = who1[t].indexOf(id) >= 0 ? swing[t] : 0; ART.paintWho(c, P(id), x - up * 1.6, y - 2.4, 9.4, { look: [1, 0], mood: v.win === t ? 'happy' : v.win >= 0 && v.win !== t ? 'dizzy' : up > 0.5 ? 'wow' : '', rot: -up * 0.3 }); });
        c.fillStyle = col; c.beginPath(); c.moveTo(x0 - 1, y + 1); c.lineTo(nose + 1, y + 1); c.quadraticCurveTo(nose - 3, y + 9.4, nose - 10, y + 9.4); c.lineTo(x0 + 6, y + 9.4); c.quadraticCurveTo(x0, y + 8, x0 - 1, y + 1); c.fill(); c.fillStyle = t ? '#fff' : INK; c.globalAlpha = 0.85; c.fillRect(x0 + 1, y + 3, len - 4, 0.8); c.globalAlpha = 1;
        crew[t].forEach(function (id, k) { var x = x0 + 9 + k * 8, up = who1[t].indexOf(id) >= 0 ? swing[t] : 0, a = 0.5 - up * 1.1; c.strokeStyle = '#8D5A34'; c.lineWidth = 1; c.beginPath(); c.moveTo(x, y + 2); c.lineTo(x - Math.sin(a) * 12, y + 2 + Math.cos(a) * 11); c.stroke(); disc(c, x - Math.sin(a) * 12, y + 2 + Math.cos(a) * 11, 1.5, '#8D5A34'); });
        ART.paint(c, t ? 'moon' : 'sun', x0 - 7, y + 3, 7, 0, t ? null : { a: '#F0A800' });
      });
      fx.draw(c, dt);
    });
    countOver(root, v); if (v.win >= 0) { SFX.play('win'); root.appendChild(h('div.shout', null, h('b', null, 'Gana ' + TP.TEAMS[v.win]))); }
    return { stop: b.stop, rt: function (m) { if (m.k !== 'row') return; pos[m.b] = m.x; swing[m.b] = 1; who1[m.b] = m.ids; var n = 57 + m.x / v.goal * 91, y = m.b ? 56 : 20; for (var i = 0; i < 4; i++) wake.push({ x: n - 14 - i * 7, y: y + 10 + Math.random() * 3, t: 0 }); if (crew[m.b].length > 1) fx.add(n + 14, y + 3, { s: m.q === 1 ? '¡A la vez!' : Math.round(m.q * 100) + ' %', z: m.q === 1 ? 5 : 3.4, d: 0.8, c: m.q === 1 ? INK : '#E03E3E' }); SFX.play(m.q === 1 ? 'hit' : 'move'); } };
  };

  // ---------- manos largas ----------
  S.heist = function (v, root) {
    var el = {}, timers = [], cap = h('h1', null, v.title), wrap = h('div.houses' + (v.ids.length > 5 ? '.two' : ''));
    v.ids.forEach(function (id) { var e = el[id] = { face: h('span'), cash: h('b', null, (v.was || v.money)[id]) }; fill(e.face, who(id, v.over ? 'idle' : 'smile')); e.el = h('div.house', null, h('div.home', null, e.face), h('span.nm', null, P(id).name), e.cash); wrap.appendChild(e.el); });
    var half = Math.ceil(v.ids.length / 2), rows = v.ids.length > 5 ? [v.ids.slice(0, half), v.ids.slice(half)] : [v.ids, []], pack = function (l) { return h('div.hrow', null, l.map(function (id) { return el[id].el; })); };
    fill(root, h('div.heist', null, pack(rows[0]), h('div.cap', null, cap), pack(rows[1])));
    var mood = function (id, m) { if (el[id]) { fill(el[id].face, who(id, m)); el[id].el.className = 'house act'; } }, calm = function () { v.ids.forEach(function (id) { el[id].el.className = 'house'; }); };
    if (v.over) {
      (v.plays || []).forEach(function (p, i) { timers.push(setTimeout(function () {
        calm(); cap.textContent = p.text; cap.className = ''; void cap.offsetWidth; cap.className = 'pop' + (p.text.length > 46 ? ' long' : '');
        if (p.kind === 'steal') { mood(p.a, 'happy'); mood(p.b, 'sad'); SFX.play('evil'); hop(p.b, p.a, 'steal'); } else if (p.kind === 'trap') { mood(p.a, 'dizzy'); mood(p.b, 'happy'); SFX.play('smack'); hop(p.b, p.a, 'slipper'); } else { mood(p.a, p.kind === 'asleep' ? 'sleep' : 'sad'); SFX.play('move'); }
      }, 700 + i * 1300)); });
      timers.push(setTimeout(function () { calm(); v.ids.forEach(function (id) { var d = v.money[id] - v.was[id]; el[id].cash.textContent = v.money[id]; el[id].el.className = 'house ' + (d > 0 ? 'up' : d < 0 ? 'down' : ''); if (d) el[id].el.appendChild(h('small.delta', null, (d > 0 ? '+' : '−') + Math.abs(d))); }); cap.textContent = 'Amanece y salen las cuentas'; cap.className = 'pop'; SFX.play('board'); }, 900 + (v.plays || []).length * 1300));
    } else SFX.play('evil');
    function hop(a, b, art) { var x = el[a].el.getBoundingClientRect(), y = el[b].el.getBoundingClientRect(), e = ART.icon(art, 'hop'); e.style.left = x.left + x.width / 2 + 'px'; e.style.top = x.top + x.height / 3 + 'px'; root.appendChild(e); void e.offsetWidth; e.style.transform = 'translate(' + (y.left + y.width / 2 - x.left - x.width / 2) + 'px,' + (y.top + y.height / 3 - x.top - x.height / 3) + 'px) rotate(360deg)'; timers.push(setTimeout(function () { if (e.parentNode) root.removeChild(e); }, 800)); }
    return { stop: function () { timers.forEach(clearTimeout); }, done: function (ids) { ids.forEach(function (id) { if (el[id]) el[id].el.className = 'house ready'; }); } };
  };

  // ---------- gala de premios ----------
  S.awards = function (v, root) {
    TV.flood('#FFC91F'); var timers = [];
    fill(root, ART.rays(), h('h1.gala', null, 'Gala de premios'), h('div.awards', null, v.list.map(function (m, i) { timers.push(setTimeout(function () { SFX.play('goal'); }, 500 + i * 1500)); return h('div.aw', { style: { animationDelay: 0.5 + i * 1.5 + 's' } }, h('div.medal', null, ART.icon(m.art)), h('h2', null, m.title), who(m.id, 'happy'), h('b', null, P(m.id).name), h('p', null, m.why), h('small', null, '+1 estrella')); })));
    SFX.play('drum'); return { stop: function () { timers.forEach(clearTimeout); } };
  };

  // ---------- cuarta tanda ----------
  S.tutti = function (v, root) {
    var rows = {}, big = h('div.letter', null, h('b', null, v.letter)), note = h('p');
    var list = h('div.racers' + (keys(v.prog).length > 5 ? '.two' : ''), null, keys(v.prog).map(function (id) { var e = rows[id] = h('span.pips'); set(id, v.prog[id]); return h('div.racer', null, who(id), h('span.nm', null, P(id).name), e); }));
    function set(id, n) { fill(rows[id], [1, 2, 3, 4].map(function (k) { return h('i' + (k <= n ? '.on' : '')); })); }
    function stop(id) { note.textContent = '¡Stop de ' + P(id).name + '!'; note.className = 'stopped'; big.className = 'letter shakes'; }
    fill(root, h('div.tutti', null, h('div.lside', null, big, note), h('div.rside', null, h('ol.cats', null, v.cats.map(function (c, i) { return h('li', { style: { animationDelay: i * 0.1 + 's' } }, h('em', null, v.letter), c); })), list))); if (v.stop) stop(v.stop);
    return { rt: function (m) { if (m.k === 'prog') { set(m.id, m.n); SFX.play('move'); } if (m.k === 'stop') { stop(m.id); SFX.play('go'); SFX.hurry(1.15); } } };
  };
  S.tuttir = function (v, root) {
    if (v.over) SFX.play(v.rows.length ? 'good' : 'bad');
    fill(root, h('div.tuttir', null, h('div.thead', null, h('b', null, v.letter), h('h1', null, v.cat)), v.rows.length ? h('div.answers' + (v.rows.length > 5 ? '.two' : ''), null, v.rows.map(function (x, i) {
      return h('div.answer' + (v.over ? x.bad ? '.bad' : '.ok' : ''), { style: { animationDelay: i * 0.08 + 's' } }, h('span', null, x.w), h('div.faces', null, x.ids.map(function (id) { return who(id, v.over ? x.bad ? 'sad' : 'happy' : 'smile'); })), v.over ? h('b', null, x.bad ? 'No cuela' : '+' + x.pts) : null);
    })) : h('p.none', null, 'Nadie ha escrito nada que valga')));
  };
  S.order4 = function (v, root) {
    if (v.over) SFX.play('good');
    fill(root, h('div.order4', null, h('h1', null, v.q), h('div.steps4' + (v.over ? '.done' : ''), null, v.items.map(function (x, i) { return h('div', { style: { animationDelay: i * (v.over ? 0.35 : 0.08) + 's' } }, v.over ? h('em', null, i + 1) : null, h('b', null, x.label), v.over ? h('small', null, x.shown) : null); })),
      v.over ? h('div.chips', null, v.res.map(function (r) { return chip(r.id, r.n === 6 ? 'clavado' : r.n + ' de 6', r.n === 6 ? 'happy' : r.n < 3 ? 'dizzy' : 'smile'); })) : h('p.kicker.mid', null, 'Tocadlas en orden en vuestro móvil')));
  };
  S.zoom = function (v, root) {
    var a = ART.icon(v.icon), svg = a.firstChild, raf, end = v.timer && Date.now() + v.timer.left, tot = v.timer && v.timer.total, r = v.reveal, from = 9, t0 = performance.now();
    function frame(k) { var s = 108 / k, f = (k - 1) / (from - 1), x = (v.x - s / 2) * f + (-4) * (1 - f), y = (v.y - s / 2) * f + (-4) * (1 - f); svg.setAttribute('viewBox', x.toFixed(2) + ' ' + y.toFixed(2) + ' ' + s.toFixed(2) + ' ' + s.toFixed(2)); }
    // Al principio se aleja rápido y luego con calma: el tamaño aparente cambia a ritmo constante.
    (function loop() { raf = requestAnimationFrame(loop); var f = r ? Math.min(1, (performance.now() - t0) / 500) : Math.max(0, Math.min(1, 1 - (end - Date.now()) / tot)); frame(r ? 1.6 - 0.6 * f : Math.pow(from, 1 - f * 0.92)); if (r && f === 1) cancelAnimationFrame(raf); })();
    if (r) SFX.play('good');
    fill(root, h('div.zoom', null, h('div.lens', null, a, h('i')), h('div.zopts', null, h('p.kicker', null, r ? 'Era…' : '¿Qué es?'), v.options.map(function (o) { var ok = r && r.correct[0] === o.id, p = r && r.picks[o.id]; return h('div.opt' + (r ? ok ? '.ok' : '.off' : '.in'), null, h('em', { style: { backgroundColor: TP.MARKS[o.mark] } }, o.id), h('span.lab', null, o.label), p ? h('span.faces', null, p.map(function (id) { return who(id, ok ? 'happy' : 'sad'); })) : null); }))));
    return { stop: function () { cancelAnimationFrame(raf); } };
  };
  S.penalty = function (v, root) {
    var o = v.over, X = [44, 80, 116], Y = [19, 40], ball = [80, 78], keep = [80, 36], t = 0, played = false, fx = sparks(), other = 1 - v.team, spin = 0;
    var target = o ? o.miss === 'fuera' ? [X[o.k % 3] * 1.12 - 9, -9] : o.k == null ? ball : [X[o.k % 3], Y[o.k > 2 ? 1 : 0]] : null, dive = o ? o.s == null ? keep : [X[o.s % 3], Y[o.s > 2 ? 1 : 0] + 2] : null; if (o && !o.goal && !o.miss) dive = target.slice();
    var row = function (m) { var l = [], n = Math.max(v.round[1], m.length); for (var i = 0; i < n; i++) l.push(h('i' + (m[i] === 1 ? '.in' : m[i] === 0 ? '.no' : ''))); return h('span.shots', null, l); };
    root.appendChild(h('div.pens', null, row(v.marks[0]), versus(v.score, v.team), row(v.marks[1])));
    var b = board(root, 160, 90, function (c, dt, now) {
      t += dt; c.fillStyle = '#9EDBFF'; c.fillRect(0, 0, 160, 58); c.fillStyle = '#C9ECFF'; c.fillRect(0, 0, 160, 10);
      for (var i = 0; i < 46; i++) disc(c, 3 + i % 23 * 7 + (i > 22 ? 3.5 : 0), (i > 22 ? 9 : 4) + Math.sin(now * 5 + i * 1.7) * (o && o.goal && t > 0.5 ? 1.2 : 0.3), 2.8, ['#FF5D5D', '#FFC91F', '#4C9BFF', '#fff', '#A583FF'][i * 7 % 5]);
      c.fillStyle = INK; c.fillRect(0, 13, 160, 3); c.fillStyle = '#6FCF8E'; c.fillRect(0, 50, 160, 40); c.fillStyle = '#63C584'; for (i = 0; i < 160; i += 40) c.fillRect(i, 50, 20, 40); c.strokeStyle = '#fff'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, 52); c.lineTo(160, 52); c.moveTo(14, 52); c.lineTo(4, 90); c.moveTo(146, 52); c.lineTo(156, 90); c.stroke(); disc(c, 80, 80.5, 1.4, '#fff');
      c.fillStyle = 'rgba(21,21,31,.18)'; c.fillRect(28, 9, 104, 43); c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 0.35; c.beginPath(); for (i = 32; i < 132; i += 5) { c.moveTo(i, 9); c.lineTo(i, 52); } for (i = 13; i < 52; i += 5) { c.moveTo(28, i); c.lineTo(132, i); } c.stroke();
      c.strokeStyle = '#fff'; c.lineWidth = 2.6; c.lineJoin = 'round'; c.beginPath(); c.moveTo(28, 53); c.lineTo(28, 8.5); c.lineTo(132, 8.5); c.lineTo(132, 53); c.stroke();
      var f = o ? Math.max(0, Math.min(1, (t - 0.55) / 0.42)) : 0, e = 1 - Math.pow(1 - f, 2), kx = 80 + (o ? 0 : Math.sin(now * 2.2) * 9), ky = 36, sway = o ? 0 : Math.sin(now * 4.4) * 0.12;
      if (o) { kx = keep[0] + (dive[0] - keep[0]) * e; ky = keep[1] + (dive[1] - keep[1]) * e - Math.sin(e * Math.PI) * 5; sway = (dive[0] - 80) / 36 * 1.1 * e; }
      oval(c, kx, 52.5, 8, 1.8, 'rgba(21,21,31,.2)'); ART.paintWho(c, P(v.keeper), kx, ky, 20, { ring: TP.TEAM[other], rot: sway, look: [o ? (dive[0] - 80) / 36 : Math.sin(now * 2.2), 0.3], mood: o && f === 1 ? (o.goal ? 'sad' : 'happy') : 'wow' });
      var px = 62, py = 80 - (o && t < 0.55 ? 0 : 0), run = o ? Math.min(1, t / 0.55) : 0; px += run * 9; ART.paintWho(c, P(v.kicker), px, py - Math.abs(Math.sin(run * 9)) * 3, 19, { ring: TP.TEAM[v.team], look: [1, -1], rot: run === 1 && f < 1 ? 0.25 : 0, mood: o && f === 1 ? (o.goal ? 'happy' : 'dizzy') : '' });
      var bx = ball[0], by = ball[1], size = 9; if (o && target) { bx += (target[0] - ball[0]) * e; by += (target[1] - ball[1]) * e - Math.sin(e * Math.PI) * (o.k < 3 ? 6 : 2); size = 9 - 3 * e; spin += dt * (f > 0 && f < 1 ? 16 : 0); if (o.goal && f === 1) by = Math.min(47, target[1] + Math.pow(Math.max(0, t - 0.97), 2) * 60); }
      oval(c, bx, o && f > 0 ? 53 + 27 * (1 - e) : 82, 3.4, 0.9, 'rgba(21,21,31,.2)'); ART.paint(c, 'ball', bx, by, size, spin);
      if (o && f === 1 && !played) { played = true; if (o.goal) { SFX.play('goal'); fx.add(target[0], target[1], { r: 18, d: 0.8, c: '#fff' }); } else SFX.play(o.miss ? 'bad' : 'smack'); if (!o.goal && !o.miss) fx.add(target[0], target[1], { art: 'spark', z: 22, d: 0.7 }); root.appendChild(h('div.shout.low', null, h('b', null, o.goal ? '¡Gol!' : o.miss === 'fuera' ? '¡A las nubes!' : o.miss ? 'Ni ha tirado' : '¡Parada!'), h('span', null, (o.goal ? P(v.kicker) : o.miss ? P(v.kicker) : P(v.keeper)).name))); }
      fx.draw(c, dt); text(c, P(v.keeper).name, kx, Math.max(6, ky - 13), 3.6, INK, 800, '#fff'); text(c, P(v.kicker).name, px, 66.5, 3.6, INK, 800, '#fff');
    });
    return { stop: b.stop };
  };
  S.statues = function (v, root) {
    var pos = v.x.slice(), tgt = v.x.slice(), run = v.x.map(function () { return 0; }), state = v.state, n = v.ids.length, hgt = 72 / n, home = {}, flash = 0, hit = {}, fx = sparks(), size = Math.min(13, hgt * 0.92); v.done.forEach(function (id) { home[id] = 1; });
    var tune = function () { if (v.count) return; if (state === 'look') TV.air([], null); else TV.air(['g:statues', 'games'], 'statues'); };
    var b = board(root, 160, 80, function (c, dt, now) {
      var look = state === 'look'; flash = Math.max(0, flash - dt * 2); c.fillStyle = look ? '#FFD9D6' : state === 'turn' ? '#FFF0C2' : '#D6F3E0'; c.fillRect(0, 0, 160, 80);
      for (var i = 0; i < n; i++) { if (i % 2) { c.fillStyle = 'rgba(255,255,255,.45)'; c.fillRect(0, 4 + i * hgt, 136, hgt); } }
      c.fillStyle = '#fff'; c.fillRect(131, 4, 2, 72); for (i = 0; i < 18; i++) { c.fillStyle = i % 2 ? INK : '#fff'; c.fillRect(133, 4 + i * 4, 2, 4); }
      if (look) { c.fillStyle = 'rgba(255,93,93,.16)'; c.beginPath(); c.moveTo(148, 34); c.lineTo(0, -8); c.lineTo(0, 88); c.fill(); }
      v.ids.forEach(function (id, k) {
        var px = pos[k]; pos[k] += (tgt[k] - pos[k]) * Math.min(1, dt * (tgt[k] < px ? 7 : 14)); var x = 9 + pos[k] * 1.18, y = 4 + hgt * (k + 0.5), go = run[k] && !home[id]; hit[id] = Math.max(0, (hit[id] || 0) - dt);
        c.strokeStyle = 'rgba(21,21,31,.12)'; c.lineWidth = 0.5; c.setLineDash([1.5, 1.5]); c.beginPath(); c.moveTo(4, y + size * 0.5); c.lineTo(x - size / 2, y + size * 0.5); c.stroke(); c.setLineDash([]);
        oval(c, x, y + size * 0.5, size * 0.42, size * 0.1, 'rgba(21,21,31,.16)'); ART.paintWho(c, P(id), x, y - (go ? Math.abs(Math.sin(now * 14 + k)) * size * 0.16 : 0), size, { look: [1, 0], rot: go ? Math.sin(now * 14 + k) * 0.13 : hit[id] ? Math.sin(now * 40) * 0.25 : 0, mood: home[id] ? 'happy' : hit[id] ? 'dizzy' : look ? 'wow' : '' });
        if (pos[k] < 84) text(c, P(id).name, x + size * 0.62 + P(id).name.length * 0.9, y, Math.min(3.2, hgt * 0.4), INK, 700, 'rgba(255,255,255,.8)');
      });
      var s = 24 + flash * 5; oval(c, 148, 53, 9, 2, 'rgba(21,21,31,.18)'); ART.paint(c, look ? 'hostT' : state === 'turn' ? 'host' : 'hostB', 148, 38 + (state === 'go' ? Math.sin(now * 5) : 0), s, state === 'turn' ? Math.sin(now * 30) * 0.08 : 0); text(c, look ? '¡Quietos!' : state === 'turn' ? '¡Tres!' : 'Un, dos…', 147, 62, 4.4, INK, 800);
      fx.draw(c, dt);
    });
    countOver(root, v); tune();
    return { stop: b.stop, rt: function (m) {
      if (m.k === 's') { tgt = m.x; run = m.h; } if (m.k === 'state') { state = m.s; flash = 1; tune(); SFX.play(state === 'look' ? 'freeze' : state === 'turn' ? 'tick' : 'go'); }
      if (m.k === 'caught') { m.ids.forEach(function (id) { var seen = hit[id] > 0; hit[id] = 0.9; if (seen) return; var k = v.ids.indexOf(id); fx.add(9 + pos[k] * 1.18, 4 + hgt * (k + 0.5), { s: '¡Pillado!', z: 4, c: '#D32F2F', d: 0.9 }); }); SFX.play('bad'); } if (m.k === 'home') { home[m.id] = 1; SFX.play('goal'); }
    } };
  };
  S.tower = function (v, root) {
    var n = v.ids.length, W = 160, col = W / n, zoom = Math.min(1, col / 26), bh = 4.6 * Math.max(0.62, zoom), cam = v.ids.map(function () { return 0; }), xs = v.ids.map(function () { return 0; }), tgt = xs.slice(), towers = v.towers.map(function (t) { return t.slice(); }), alive = v.alive.slice(), junk = [], fx = sparks(), thud = v.ids.map(function () { return 0; });
    var tone = function (id, k) { var c = P(id).color; return k % 2 ? c : ART.deep(c); };
    var b = board(root, W, 74, function (c, dt, now) {
      var g = c.createLinearGradient(0, 0, 0, 74); g.addColorStop(0, '#BFE0FF'); g.addColorStop(1, '#F3F8FF'); c.fillStyle = g; c.fillRect(0, 0, W, 74); for (var q = 0; q < 5; q++) { var cx = (q * 41 + now * 1.2) % 190 - 15, cy = 9 + q * 13 % 34; c.globalAlpha = 0.8; disc(c, cx, cy, 4, '#fff'); disc(c, cx + 5, cy + 1, 3.2, '#fff'); disc(c, cx - 5, cy + 1.2, 2.8, '#fff'); c.globalAlpha = 1; }
      v.ids.forEach(function (id, i) {
        var t = towers[i], mid = col * (i + 0.5), z = zoom, floors = t.length - 1, want = Math.max(0, floors - 7) * bh; cam[i] += (want - cam[i]) * Math.min(1, dt * 5); thud[i] = Math.max(0, thud[i] - dt * 5); xs[i] += ((tgt[i] == null ? xs[i] : tgt[i]) - xs[i]) * Math.min(1, dt * 26);
        c.save(); c.beginPath(); c.rect(col * i, 0, col, 74); c.clip(); if (i % 2) { c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(col * i, 0, col, 74); }
        c.fillStyle = '#7FCB95'; c.fillRect(col * i, 62 + cam[i], col, 12);
        t.forEach(function (k, j) { var y = 62 - (j + 1) * bh + cam[i] + (j === t.length - 1 ? thud[i] * 0.8 : 0); if (y > 74) return; c.fillStyle = j ? tone(id, j) : INK; box(c, mid + (k[0] - k[1] / 2) * z, y, k[1] * z, bh - 0.35, 0.9); if (j && k[1] * z > 4) { c.fillStyle = 'rgba(255,255,255,.55)'; for (var w = -1; w < 2; w++) if (Math.abs(w) * 2.6 * z + 1 < k[1] * z / 2) c.fillRect(mid + (k[0] + w * 2.6) * z - 0.5, y + bh * 0.28, 1, bh * 0.36); } });
        var topY = 62 - t.length * bh + cam[i], last = t[t.length - 1];
        if (alive[i]) { var y2 = topY - bh * 1.7, x2 = mid + xs[i] * z; c.strokeStyle = INK; c.lineWidth = 0.5; c.beginPath(); c.moveTo(mid, -2); c.lineTo(x2, y2); c.stroke(); c.fillStyle = tone(id, t.length); box(c, x2 - last[1] / 2 * z, y2, last[1] * z, bh - 0.35, 0.9); }
        ART.paintWho(c, P(id), mid, 6, Math.min(9, col * 0.52), { mood: alive[i] ? thud[i] > 0.1 ? 'happy' : '' : 'dizzy', look: [xs[i] / 8, 1] }); c.restore();
        text(c, String(floors), mid, 66.4, Math.min(6, col * 0.32), INK, 800, '#fff'); text(c, P(id).name, mid, 71.5, Math.min(3, col / Math.max(5, P(id).name.length) * 1.5), INK, 700, '#fff');
      });
      junk = junk.filter(function (k) { k.vy += 90 * dt; k.y += k.vy * dt; k.x += k.vx * dt; k.r += k.vr * dt; if (k.y > 90) return false; c.save(); c.translate(k.x, k.y); c.rotate(k.r); c.fillStyle = k.c; box(c, -k.w / 2, -bh / 2, k.w, bh - 0.35, 0.9); c.restore(); return true; }); fx.draw(c, dt);
    });
    var at = function (i) { return [col * (i + 0.5), 62 - (towers[i].length - 0.5) * bh + cam[i]]; };
    countOver(root, v);
    return { stop: b.stop, rt: function (m) {
      if (m.k === 's') tgt = m.x;
      if (m.k === 'drop') { var prev = towers[m.i][towers[m.i].length - 1]; towers[m.i].push(m.b); thud[m.i] = 1; var p = at(m.i), gone = m.cut - m.b[1], side = m.x > prev[0] ? 1 : -1; if (!m.sharp && gone > 0.3) junk.push({ x: p[0] + (m.b[0] + side * (m.b[1] + gone) / 2) * zoom, y: p[1], w: gone * zoom, vx: side * 9, vy: -6, r: 0, vr: side * 3, c: tone(v.ids[m.i], towers[m.i].length - 1) }); if (m.sharp) fx.add(p[0], p[1], { s: '¡Clavado!', z: Math.min(4.4, col * 0.24), d: 0.8 }); SFX.play(m.sharp ? 'star' : 'hit'); }
      if (m.k === 'fall') { alive[m.i] = 0; var q = at(m.i); junk.push({ x: q[0] + m.x * zoom, y: q[1] - bh * 2, w: m.w * zoom, vx: m.x * 1.5, vy: 0, r: 0, vr: m.x > 0 ? 3 : -3, c: P(v.ids[m.i]).color }); SFX.play('bad'); }
    } };
  };
  /** Gallinas al vuelo: el cielo corre hacia atrás y ellas solo suben y bajan. */
  S.flappy = function (v, root) {
    var hens = v.ids.map(function (id, i) { return { y: 34, ty: 34, l: 2, s: 0, vy: 0, a: 1, flap: 0 }; }), pipes = [], fx = sparks(), sp = 30, d = 0, run = 0, z = v.ids.length > 6 ? 9.5 : 12;
    var b = board(root, 160, 80, function (c, dt, now) {
      if (!v.count) run += sp * dt; var g = c.createLinearGradient(0, 0, 0, 80); g.addColorStop(0, '#8FD0FF'); g.addColorStop(1, '#EAF7FF'); c.fillStyle = g; c.fillRect(0, 0, 160, 80); disc(c, 136, 14, 7, '#FFE27A');
      for (var i = 0; i < 5; i++) { var cx = 190 - (run * 0.12 + i * 47) % 215, cy = 8 + i * 17 % 26; c.globalAlpha = 0.9; disc(c, cx, cy, 4, '#fff'); disc(c, cx + 5, cy + 1, 3.2, '#fff'); disc(c, cx - 5, cy + 1.2, 2.8, '#fff'); c.globalAlpha = 1; }
      for (i = 0; i < 5; i++) oval(c, 210 - (run * 0.3 + i * 58) % 260, 74, 34, 15 + i % 2 * 6, i % 2 ? '#A9DDB4' : '#BCE7C2');
      pipes.forEach(function (o) { o[0] -= sp * dt; [[-6, o[1] - o[2] / 2], [o[1] + o[2] / 2, 76]].forEach(function (y, k) { c.fillStyle = '#A8683A'; box(c, o[0] - 4.4, y[0], 8.8, y[1] - y[0], 2); c.fillStyle = '#C98A52'; box(c, o[0] - 4.4, y[0], 5.6, y[1] - y[0], 2); c.fillStyle = '#7E4A25'; box(c, o[0] - 5.6, k ? y[0] : y[1] - 3.4, 11.2, 3.4, 1.4); }); });
      c.fillStyle = '#7FCB95'; c.fillRect(0, 72, 160, 8); c.fillStyle = '#6AB881'; for (i = 0; i < 22; i++) box(c, 165 - (run + i * 8) % 176, 72, 4, 1.6, 0.8);
      hens.forEach(function (p, i) {
        if (!p.l) { p.a = Math.max(0, p.a - dt * 0.8); if (!p.a) return; p.y += 50 * dt; } else p.y += (p.ty - p.y) * Math.min(1, dt * 20); p.flap = Math.max(0, p.flap - dt * 5); var x = v.xs[i], pl = P(v.ids[i]), up = Math.sin(now * (p.vy < 0 ? 30 : 9) + i); if (p.s && Math.floor(now * 9) % 2) c.globalAlpha = 0.45;
        c.fillStyle = '#fff'; c.save(); c.translate(x - z * 0.42, p.y); c.rotate(-0.5 + up * 0.7); oval(c, -z * 0.2, 0, z * 0.36, z * 0.17, '#fff'); c.restore();
        ART.paintWho(c, pl, x, p.y, z, { rot: Math.max(-0.4, Math.min(0.9, p.vy * 0.012)) * (p.l ? 1 : 4), look: [1, p.vy > 10 ? 1 : 0], mood: !p.l ? 'dizzy' : p.s && p.l < 2 ? 'cry' : p.vy > 40 ? 'wow' : '' });
        c.fillStyle = '#FF9330'; c.beginPath(); c.moveTo(x + z * 0.46, p.y - z * 0.07); c.lineTo(x + z * 0.72, p.y + z * 0.04); c.lineTo(x + z * 0.46, p.y + z * 0.14); c.fill(); c.save(); c.translate(x - z * 0.1, p.y + z * 0.16); c.rotate(0.3 - up * 0.8); oval(c, -z * 0.12, 0, z * 0.3, z * 0.15, 'rgba(255,255,255,.95)'); c.restore();
        c.globalAlpha = 1; if (p.l) { text(c, pl.name, x, p.y - z * 0.78, 2.5, INK, 700, '#fff'); if (p.l > 1) disc(c, x, p.y + z * 0.72, 0.9, '#FF3D7F'); }
      });
      if (!v.count) { text(c, d + ' m', 80, 8, 8, '#fff', 800, INK); if (v.best) text(c, (d > v.best.v ? '¡Récord superado!' : 'Récord: ' + v.best.v + ' m, ' + v.best.name), 80, 14.5, 3, INK, 700, '#fff'); } fx.draw(c, dt);
    });
    countOver(root, v);
    return { stop: b.stop, rt: function (m) {
      if (m.k === 'f') { sp = m.v; d = m.d; pipes = m.o; m.p.forEach(function (q, i) { var p = hens[i]; if (q[3] < -20 && p.vy > q[3] + 8) p.flap = 1; p.ty = q[0]; p.l = q[1]; p.s = q[2]; p.vy = q[3]; }); }
      if (m.k === 'hit' || m.k === 'out') { var i = v.ids.indexOf(m.id); fx.add(v.xs[i], hens[i].y, { r: 9, c: '#fff' }); fx.add(v.xs[i], hens[i].y - 4, { s: m.k === 'out' ? m.far + ' m' : '¡Ay!', z: 5, d: 0.9, c: '#D32F2F' }); SFX.play(m.k === 'out' ? 'bad' : 'hit'); }
    } };
  };
  /** Agujeros glotones: las cosas grandes tapan, los agujeros se las tragan. */
  S.holes = function (v, root) {
    var items = {}, falling = [], at = v.at.map(function (a) { return { x: a[0], y: a[1], r: a[2], on: a[3] }; }), tgt = v.at, fx = sparks(), big = 0; v.items.forEach(function (i) { items[i[0]] = i; });
    var b = board(root, 160, 90, function (c, dt, now) {
      c.fillStyle = '#D8EFD9'; c.fillRect(0, 0, 160, 90); c.fillStyle = '#CBE7CD'; for (var x = 0; x < 16; x++) for (var y = x % 2; y < 9; y += 2) c.fillRect(x * 10, y * 10, 10, 10); var k = Math.min(1, dt * 26), lead = 0;
      at.forEach(function (p, i) { var q = tgt[i]; if (!p.on && q[3]) { p.x = q[0]; p.y = q[1]; } p.on = q[3]; p.x += (q[0] - p.x) * k; p.y += (q[1] - p.y) * k; p.r += ((q[3] ? q[2] : 0) - p.r) * Math.min(1, dt * 9); if (q[3] && q[2] > at[lead].r) lead = i; });
      at.forEach(function (p, i) { if (p.r < 0.3) return; var col = P(v.ids[i]).color; if (p.on === 2) ring(c, p.x, p.y, p.r + 1.6 + Math.sin(now * 10) * 0.5, 0.6, 'rgba(255,255,255,.9)'); disc(c, p.x, p.y, p.r + 0.9, col); disc(c, p.x, p.y, p.r, '#15151F'); disc(c, p.x, p.y + p.r * 0.12, p.r * 0.86, '#23233A'); });
      falling = falling.filter(function (f) { f.t += dt * 2.6; if (f.t > 1) return false; var h2 = at[f.h], e = f.t * f.t; ART.paint(c, f.a, f.x + (h2.x - f.x) * e, f.y + (h2.y - f.y) * e, f.z * (1 - e), f.t * 5); return true; });
      at.forEach(function (p, i) { if (p.r < 1.4) return; var id = v.ids[i], q = tgt[i]; ART.paintWho(c, P(id), p.x, p.y + p.r * 0.1, p.r * 1.25, { look: [Math.max(-1, Math.min(1, (q[0] - p.x) * 2)), Math.max(-1, Math.min(1, (q[1] - p.y) * 2))], mood: i === big ? 'yum' : '' }); });
      keys(items).forEach(function (id) { var t = items[id], z = v.loot[t[3]][1]; oval(c, t[1], t[2] + z * 0.46, z * 0.42, z * 0.12, 'rgba(21,21,31,.16)'); ART.paint(c, v.loot[t[3]][0], t[1], t[2], z, 0); });
      at.forEach(function (p, i) { if (p.on) text(c, P(v.ids[i]).name, p.x, p.y < p.r + 8 ? p.y + p.r + 3.4 : p.y - p.r - 3, 2.8, INK, 700, '#fff'); if (p.on && i === lead) ART.paint(c, 'crown', p.x, p.y - p.r - 7, 5, 0); }); fx.draw(c, dt);
    });
    countOver(root, v);
    return { stop: b.stop, rt: function (m) { if (m.k !== 'f') return; tgt = m.p; var got = 0; m.gone.forEach(function (g) { var t = items[g[0]]; if (!t) return; delete items[g[0]]; got = Math.max(got, t[3]); big = g[1]; falling.push({ x: t[1], y: t[2], z: v.loot[t[3]][1], a: v.loot[t[3]][0], h: g[1], t: 0 }); if (t[3] > 8) fx.add(at[g[1]].x, at[g[1]].y, { r: at[g[1]].r + 5, c: '#fff' }); }); m.add.forEach(function (t) { items[t[0]] = t; }); if (m.gone.length) SFX.play(got > 6 ? 'star' : 'pop');
      m.fx.forEach(function (f) { var p = at[f[1]]; fx.add(p.x, p.y, { s: '¡Ñam!', z: 7, d: 1, c: '#D32F2F' }); fx.add(p.x, p.y, { r: 14, d: 0.7 }); big = f[0]; ART.feel(v.ids[f[1]], 'cry', 2500); SFX.play('smack'); }); } };
  };
  /** Puente de cristal, visto de lado: el fallo de uno es la pista de los demás… mientras se acuerden. */
  S.bridge = function (v, root) {
    var N = v.n, step = 128 / (N + 1), pos = {}, cracks = [], home = v.home.slice(), fx = sparks(), z = Math.min(11, step * 0.78); v.ids.forEach(function (id, i) { pos[id] = { x: 0, y: 0, row: v.at[id][0], side: v.at[id][1], fall: 0, hop: 1, i: i }; var p = pos[id], t = spot(p); p.x = t[0]; p.y = t[1]; });
    function spot(p) { var j = p.i, n = v.ids.length; if (!p.row) return [4 + j % 2 * 6, 14 + (n > 1 ? j / (n - 1) : 0.5) * 50]; if (p.row > N || home.indexOf(v.ids[j]) >= 0) return [147 + j % 2 * 7, 14 + (n > 1 ? j / (n - 1) : 0.5) * 50]; return [16 + (p.row - 0.5) * step + (j % 3 - 1) * step * 0.16, (p.side === 'L' ? 25 : 55) + (j % 4 - 1.5) * 3.4]; }
    var b = board(root, 160, 80, function (c, dt, now) {
      var g = c.createLinearGradient(0, 0, 0, 80); g.addColorStop(0, '#2B2352'); g.addColorStop(1, '#5A3E86'); c.fillStyle = g; c.fillRect(0, 0, 160, 80); for (var i = 0; i < 30; i++) { c.globalAlpha = 0.3 + 0.3 * Math.sin(now * 2 + i); disc(c, i * 53 % 160, i * 29 % 80, 0.4, '#fff'); } c.globalAlpha = 1;
      c.fillStyle = '#FF7FA8'; c.fillRect(0, 4, 15, 72); c.fillStyle = '#7FE0B0'; c.fillRect(16 + N * step + 1, 4, 160, 72); c.fillStyle = '#C9B8F0'; [[9, 1], [40, 1], [70, 1]].forEach(function (q) { c.fillRect(15, q[0], N * step + 2, q[1]); });
      for (i = 0; i < N; i++) ['L', 'R'].forEach(function (s, k) { var x = 16 + i * step + 0.8, y = k ? 43 : 12, good = v.path && v.path[i] === s, bad = v.path && !good; c.globalAlpha = bad ? 0.22 : 0.85; c.fillStyle = good ? '#7FE0B0' : '#BFE8FF'; box(c, x, y, step - 1.6, 26, 2); c.globalAlpha = bad ? 0.1 : 0.5; c.fillStyle = '#fff'; c.beginPath(); c.moveTo(x + step * 0.2, y + 26); c.lineTo(x + step * 0.5, y); c.lineTo(x + step * 0.64, y); c.lineTo(x + step * 0.34, y + 26); c.fill(); c.globalAlpha = 1; if (i === 0) text(c, k ? 'Der.' : 'Izq.', x + step / 2, y + 23, 2.8, '#2B2352', 800); });
      cracks = cracks.filter(function (q) { q.t += dt; if (q.t > 1.3) return false; c.globalAlpha = 1 - q.t / 1.3; c.fillStyle = '#2B2352'; box(c, 16 + q.i * step + 0.8, q.s === 'R' ? 43 : 12, step - 1.6, 26, 2); q.p.forEach(function (w) { c.fillStyle = '#DDF4FF'; c.save(); c.translate(w[0] + w[2] * q.t, w[1] + w[3] * q.t + 60 * q.t * q.t); c.rotate(q.t * w[4]); c.beginPath(); c.moveTo(-1.6, -1); c.lineTo(1.8, -0.6); c.lineTo(0, 1.8); c.fill(); c.restore(); }); c.globalAlpha = 1; return true; });
      v.ids.forEach(function (id) { var p = pos[id], t = spot(p); if (p.fall > 0) { p.fall -= dt; var f = 1 - p.fall / 0.9; ART.paintWho(c, P(id), p.fx, p.fy + f * 8, z * (1 - f), { mood: 'wow', rot: f * 7 }); if (p.fall <= 0) { p.x = t[0]; p.y = t[1]; } return; } p.x += (t[0] - p.x) * Math.min(1, dt * 13); p.y += (t[1] - p.y) * Math.min(1, dt * 13); p.hop = Math.max(0, p.hop - dt * 4); var up = Math.sin(p.hop * Math.PI) * 4, won = home.indexOf(id) >= 0; oval(c, p.x, p.y + z * 0.5, z * 0.35, z * 0.09, 'rgba(21,21,31,.3)'); ART.paintWho(c, P(id), p.x, p.y - up, z, { look: [1, 0], mood: won ? 'laugh' : p.row > N * 0.6 ? 'nervous' : '' }); if (p.row && !won) text(c, P(id).name, p.x, p.y - z * 0.7 - up, 2.4, '#fff', 700, '#2B2352'); }); fx.draw(c, dt);
    });
    countOver(root, v);
    return { stop: b.stop, rt: function (m) { var p = pos[m.id]; if (m.k === 'home') { home.push(m.id); SFX.play('goal'); fx.add(147, p.y, { r: 14, c: '#fff', d: 0.8 }); } if (m.k !== 'step') return; if (m.ok) { p.row = m.row; p.side = m.side; p.hop = 1; SFX.play('pop'); return; }
      p.fx = 16 + (m.row - 0.5) * step; p.fy = m.side === 'L' ? 25 : 56; p.fall = 0.9; p.row = 0; p.side = ''; var l = []; for (var i = 0; i < 16; i++) l.push([p.fx + (Math.random() - 0.5) * step, p.fy + (Math.random() - 0.5) * 22, (Math.random() - 0.5) * 26, -10 - Math.random() * 14, Math.random() * 12 - 6]); cracks.push({ i: m.row - 1, s: m.side, t: 0, p: l }); fx.add(p.fx, p.fy - 6, { s: '¡Crac!', z: 6, c: '#fff', d: 0.8 }); ART.feel(m.id, 'cry', 2200); SFX.play('bad'); } };
  };
  S.ducks = function (v, root) {
    var x = v.x.slice(), tgt = v.x, mood = [], bets = v.bets, w = 1000, fin = v.fin || [], shut = !!v.over, fx = sparks(), H = 61 / v.ducks.length;
    var b = board(root, 160, 80, function (c, dt, now) {
      c.fillStyle = '#7CCBF2'; c.fillRect(0, 0, 160, 80); c.fillStyle = '#8FD48F'; c.fillRect(0, 0, 160, 9); c.fillRect(0, 75, 160, 5); for (var i = 0; i < 18; i++) { oval(c, i * 9.4 + 3, 9, 3.4, 2, '#7BC47B'); oval(c, i * 9.4, 75, 3.4, 1.8, '#7BC47B'); }
      if (!shut) { c.fillStyle = 'rgba(255,255,255,.2)'; c.fillRect(24 + v.close * 1.18, 9, 1, 66); } for (i = 0; i < 13; i++) for (var j = 0; j < 2; j++) { c.fillStyle = (i + j) % 2 ? INK : '#fff'; c.fillRect(145 + j * 2.6, 9 + i * 5.08, 2.6, 5.08); }
      v.ducks.forEach(function (d, k) {
        x[k] += (tgt[k] - x[k]) * Math.min(1, dt * 9); var y = 14.6 + H * (k + 0.5), px = 26 + x[k] * 1.18, m = mood[k], z = Math.min(11, H * 0.9), zz = m === 'nap', tb = m === 'turbo'; c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 0.6; for (var q = 0; q < 7; q++) { var ax = (q * 25 + k * 9 + 160 - now * 5 % 160) % 160; c.beginPath(); c.moveTo(ax, y + 4.6); c.quadraticCurveTo(ax + 2.5, y + 3.4, ax + 5, y + 4.6); c.stroke(); }
        var fans = keys(bets).filter(function (id) { return bets[id][0] === k; }); fans.forEach(function (id, n) { ART.paintWho(c, P(id), 5 + n * Math.min(6.4, 17 / fans.length), y + 1, 6.6, { mood: x[k] >= Math.max.apply(null, x) - 1 ? 'laugh' : zz ? 'angry' : 'nervous', look: [1, 0] }); });
        if (tb) for (q = 1; q < 4; q++) { c.globalAlpha = 0.5 - q * 0.13; oval(c, px - z * 0.4 - q * 3, y + 3, 3, 1.2, '#fff'); } c.globalAlpha = 1; oval(c, px, y + z * 0.38, z * 0.5, z * 0.13, 'rgba(255,255,255,.6)');
        c.save(); c.translate(px, y + Math.sin(now * (tb ? 22 : 5) + k) * (zz ? 0.2 : 0.7)); c.scale(-1, 1); ART.paint(c, 'duck', 0, 0, z, (tb ? 0.18 : 0) + Math.sin(now * (tb ? 20 : 4) + k) * 0.06, { a: d.tint }); c.restore();
        if (zz) text(c, 'Zzz', px + 5, y - z * 0.5 - Math.sin(now * 3), 4, '#fff', 800, INK); text(c, d.name, Math.min(132, Math.max(36, px)), y - z * 0.58, 2.9, INK, 800, '#fff'); var at = fin.indexOf(k); if (at >= 0 && at < 3) text(c, at + 1 + '.º', 154, y, 5, INK, 800, '#fff');
      });
      fx.draw(c, dt); text(c, v.over ? 'Gana ' + v.ducks[fin[0]].name : shut ? '¡Apuestas cerradas!' : v.count ? 'Id eligiendo pato' : 'Apostar ahora vale ' + w, 80, 4.6, 5, INK, 800);
    });
    countOver(root, v); if (v.over) SFX.play('win');
    return { stop: b.stop, rt: function (m) { if (m.k === 'f') { tgt = m.x; mood = m.mood; if (m.w) w = m.w; if (m.fin.length > fin.length) SFX.play(m.fin.length === 1 ? 'goal' : 'good'); fin = m.fin; m.ev.forEach(function (e) { if (e[1] === 'turbo') { fx.add(26 + x[e[0]] * 1.18, 14 + H * (e[0] + 0.5) - 5, { s: '¡Turbo!', z: 4.4, c: '#D32F2F', d: 0.9 }); SFX.play('whoosh'); } }); } if (m.k === 'bet') { bets[m.id] = [m.i, m.w]; SFX.play('pop'); } if (m.k === 'shut') { shut = true; SFX.play('drum'); } } };
  };
  /** Nave en apuros: el casco arriba, el camino recorrido abajo y toda la tripulación asomada. */
  S.ship = function (v, root) {
    var hull = v.hull, got = v.got, hush = v.hush, jolt = 0, glow = 0, fx = sparks(), fly = 0, n = v.crew.length, stars = [], seen = 0; for (var i = 0; i < 60; i++) stars.push([Math.random() * 160, Math.random() * 80, 0.2 + Math.random() * 0.6]);
    var spot = function (i) { return [80 + (i - (n - 1) / 2) * Math.min(13, 92 / n), 41 + Math.pow((i - (n - 1) / 2) / Math.max(1, n / 2), 2) * -2.4]; };
    var b = board(root, 160, 80, function (c, dt, now) {
      jolt = Math.max(0, jolt - dt * 2); glow = Math.max(0, glow - dt * 2.5); seen += (got / v.goal - seen) * Math.min(1, dt * 6); c.fillStyle = hush ? '#4A1024' : '#14142B'; c.fillRect(0, 0, 160, 80); var sp = v.over === 'bad' ? 4 : hush ? 8 : 34; stars.forEach(function (s) { s[0] -= sp * s[2] * dt; if (s[0] < -4) s[0] = 164; c.fillStyle = 'rgba(255,255,255,' + s[2] + ')'; c.fillRect(s[0], s[1], v.over === 'ok' ? 14 * s[2] : 0.5 + sp * s[2] * 0.05, 0.4); });
      var hurt = 1 - hull / v.max, sh = jolt * 2.4; if (v.over === 'bad') fly += dt; if (v.over === 'ok') fly += dt; c.save(); c.translate((Math.random() - 0.5) * sh + (v.over === 'ok' ? fly * fly * 26 : 0), Math.sin(now * 1.7) * 1.4 + (Math.random() - 0.5) * sh + (v.over === 'bad' ? fly * fly * 9 : 0)); c.translate(80, 42); c.rotate(Math.sin(now * 1.1) * 0.02 + hurt * Math.sin(now * 5) * 0.03 + (v.over === 'bad' ? fly * 0.25 : 0)); c.translate(-80, -42);
      for (var f = 0; f < 3; f++) { var fl = 7 + Math.sin(now * 30 + f * 2) * 3; oval(c, 20 - fl * 0.5, 40 + f * 5, fl, 1.8, ['#FFC91F', '#FF7A1A', '#FFC91F'][f]); }
      c.fillStyle = 'rgba(160,225,255,.32)'; c.beginPath(); c.ellipse(80, 42, 54, 24, 0, Math.PI, 0); c.fill(); c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 0.8; c.stroke();
      v.crew.forEach(function (id, i) { var s = spot(i); ART.paintWho(c, P(id), s[0], s[1] - 5 - Math.abs(Math.sin(now * 3 + i)) * 1.2, Math.min(14, 104 / n), { mood: v.over === 'ok' ? 'laugh' : v.over === 'bad' ? 'cry' : hush ? 'wow' : hurt > 0.6 ? 'nervous' : '' }); });
      oval(c, 80, 49, 66, 13, '#8E93B8'); oval(c, 80, 47, 66, 11.5, glow ? '#B9F0CF' : '#DDE1F2'); oval(c, 80, 45.6, 55, 6.4, '#B8BDD8'); for (i = 0; i < 9; i++) disc(c, 28 + i * 13, 51.5 + (4 - Math.abs(i - 4)) * 0.8, 1.7, (Math.floor(now * 4) + i) % 3 ? '#FFC91F' : '#FF5D5D');
      if (hurt > 0.3) { c.strokeStyle = INK; c.lineWidth = 0.7; c.beginPath(); c.moveTo(108, 41); c.lineTo(112, 46); c.lineTo(109, 50); c.lineTo(114, 56); c.stroke(); } for (i = 0; i < Math.floor(hurt * 7); i++) { var sm = (now * 0.7 + i * 0.37) % 1; c.globalAlpha = 0.5 * (1 - sm); disc(c, 50 + i * 11 - sm * 12, 44 - sm * 22, 2 + sm * 4, '#C8C8D8'); } c.globalAlpha = 1; c.restore();
      for (i = 0; i < v.max; i++) { c.fillStyle = i < hull ? hull <= 3 ? '#FF5D5D' : '#2FBF71' : 'rgba(255,255,255,.16)'; box(c, 80 - v.max * 2.9 + i * 5.8, 4, 4.8, 3.4, 1.2); } text(c, 'Casco', 80 - v.max * 2.9 - 8, 5.9, 3.4, '#fff', 700);
      c.fillStyle = 'rgba(255,255,255,.16)'; box(c, 20, 71, 120, 4, 2); c.fillStyle = '#FFC91F'; box(c, 20, 71, Math.max(4, 120 * Math.min(1, seen)), 4, 2); ART.paint(c, 'ship', 20 + 120 * Math.min(1, seen), 72, 9, 0, { k: '#fff', a: '#FF5D5D' }); text(c, 'Nivel ' + v.level, 9, 73, 4, '#fff', 800); disc(c, 149, 73, 4.6, '#6CC5F5'); disc(c, 147.6, 71.8, 1.6, '#7FD99A');
      if (hush) { text(c, '¡Silencio de radio!', 80, 18, 9, '#fff', 800, '#D32F2F'); text(c, 'Que nadie toque nada', 80, 64, 5, '#fff', 700); } else if (v.over) text(c, v.over === 'ok' ? (v.last ? '¡Aterrizaje perfecto!' : '¡Nivel superado!') : 'La nave ha hecho ¡puf!', 80, 17, 9, '#fff', 800, v.over === 'ok' ? '#1F9D57' : '#D32F2F'); fx.draw(c, dt);
    });
    countOver(root, v); if (v.over) SFX.play(v.over === 'ok' ? 'win' : 'boom'); if (v.over === 'bad') FX.quake(true);
    return { stop: b.stop, rt: function (m) { if (m.hull != null) { hull = m.hull; got = m.got; } var i = v.crew.indexOf(m.id), s = i >= 0 ? spot(i) : [80, 40]; if (m.k === 'ok') { glow = 1; fx.add(Math.max(34, Math.min(126, s[0])), s[1] - 11 - (i % 3) * 5, { s: m.what, z: 4, c: '#FFE27A', d: 1.1 }); SFX.play('good'); } if (m.k === 'late' || m.k === 'oops') { jolt = 1; fx.add(s[0], s[1] - 14, { s: m.why || '¡Tarde!', z: 5.4, c: '#FF8F7D', d: 1 }); SFX.play('hit'); FX.quake(); } if (m.k === 'hush') { hush = m.on; SFX.play(m.on ? 'freeze' : 'go'); } } };
  };
  S.pairs = function (v, root) {
    var rows = {}, ids = keys(v.got), wrap = h('div.pairs.n' + (ids.length > 5 ? 2 : 1), null, ids.map(function (id) { var e = rows[id] = { cards: h('div.minis'), face: h('span') }; e.el = h('div.pl2', null, e.face, h('span.nm', null, P(id).name), e.cards); set(id, v.got[id]); return e.el; }));
    function set(id, n) { var e = rows[id], l = []; for (var i = 0; i < v.total; i++) l.push(h('i' + (i < n ? '.on' : ''), { style: { backgroundColor: i < n ? P(id).color : '' } })); fill(e.cards, l); fill(e.face, who(id, n >= v.total ? 'happy' : n ? 'smile' : 'idle')); e.el.className = 'pl2' + (n >= v.total ? ' fin' : ''); }
    fill(root, wrap); countOver(root, v);
    return { rt: function (m) { if (m.k === 'got') { set(m.id, m.n); SFX.play('flip'); } if (m.k === 'home') SFX.play('goal'); } };
  };

  // ---------- música ----------
  var MODES = { rev: 'Al revés', fast: 'A toda pastilla', slow: 'A cámara lenta', beat: 'Solo con palmas', deep: 'Con voz de ogro' };
  S.listen = function (v, root) {
    var r = v.reveal, bars = [], eq = h('div.eq'), i; for (i = 0; i < 13; i++) { bars.push(h('i')); eq.appendChild(bars[i]); }
    // Las barras bailan solas: enseñar la altura de las notas sería dar pistas.
    var t = setInterval(function () { bars.forEach(function (b, k) { b.style.transform = 'scaleY(' + (0.15 + Math.random() * (1 - Math.abs(k - 6) / 9)).toFixed(2) + ')'; }); }, 140);
    var steps = v.steps, k = 0, wait = null, pips = steps && h('div.lens3', null, steps.map(function (x) { return h('span', null, x + ' s'); }));
    // La intro: suena un poco, calla y vuelve a empezar algo más larga.
    function go() { var on = k++; Array.prototype.forEach.call(pips.children, function (e, i) { e.className = i === on ? 'on' : i < on ? 'past' : ''; }); if (film) { if (on) film.play(v.track.at); wait = setTimeout(function () { film.pause(); if (k < steps.length) wait = setTimeout(go, 1500); }, steps[on] * 1000); return true; } disc.className = 'vinyl'; return SFX.sing(v.song, null, null, steps[on], function () { disc.className = 'vinyl still'; if (k < steps.length) wait = setTimeout(go, 1500); }); }
    var disc = h('div.vinyl' + (v.mode ? '.m-' + v.mode : ''), null, h('div.disc', null, h('i')), h('b', null, r ? '' : '?'), eq), film = v.track && tube(Object.assign({ onplay: steps ? go : null, blind: !r }, v.track)), loud = film ? true : v.song ? steps ? go() : SFX.sing(v.song, v.mode) : true;
    function side(v) {
      var r = v.reveal, fast = r && v.fast && v.fast.length ? h('div.fast', null, v.fast.map(function (f, i) { return h('span', { style: { animationDelay: 0.3 + i * 0.25 + 's' } }, h('em', null, i + 1), who(f.id, 'happy'), h('b', null, '+' + f.bonus)); })) : null;
      return h('div.zopts', null, h('p.kicker', null, r ? 'Era…' : v.mode ? MODES[v.mode] : '¿Qué canción es?', v.theme ? h('span.theme', null, v.theme) : null), v.options.map(function (o) { var ok = r && r.correct[0] === o.id, p = r && r.picks[o.id]; return h('div.opt' + (r ? ok ? '.ok' : '.off' : '.in'), null, h('em', { style: { backgroundColor: TP.MARKS[o.mark] } }, o.id), h('span.lab', null, o.label), p ? h('span.faces', null, p.map(function (id) { return who(id, ok ? 'happy' : 'sad'); })) : null); }), pips, fast, loud ? null : h('p.kicker', null, 'No hay sonido: pulsad OK en el mando de la tele'));
    }
    if (film) disc = film.el; else if (!v.song) disc.className = 'vinyl still';
    var col = side(v); fill(root, h('div.zoom' + (v.options.length > 4 ? '.six' : '') + (film ? '.reel' : ''), null, disc, col));
    return { stop: function () { clearInterval(t); clearTimeout(wait); SFX.stopSong(); if (film) film.stop(); },
      /** La respuesta sale al lado y el videoclip sigue: volver a cargarlo sería cortarlo. */
      stay: film && function (n) { if (!n.reveal || !n.track || n.track.id !== v.track.id) return false; clearTimeout(wait); pips = null; if (film.unveil) film.unveil(); film.el.classList.remove('blind'); var c = side(n); col.parentNode.replaceChild(c, col); col = c; if (steps) film.play(v.track.at); return true; } };
  };
  // El reproductor de YouTube se maneja con mensajes, sin cargar su código en la página.
  // Hay uno para toda la noche: así, si una vez arranca (o alguien le da al play), ya no hay que volver a convencerlo.
  var HOSTS = ['https://www.youtube.com', 'https://www.youtube-nocookie.com'], FAIL = { 2: 'Ese enlace no vale', 5: 'Este navegador no puede con ese vídeo', 100: 'Ese vídeo ya no existe', 101: 'Ese vídeo no se deja ver fuera de YouTube', 150: 'Ese vídeo no se deja ver fuera de YouTube', 153: 'YouTube no reconoce esta página' }, reel = null;
  function player() {
    if (reel) return reel;
    var host = 0; try { host = Number(localStorage.getItem('tv.yt')) || 0; } catch (e) { /* modo privado */ }
    var R = reel = { host: HOSTS[host] || HOSTS[0], up: false, state: null, id: null, on: null, slot: null, log: [] }, note = h('p.tubeno'), box = h('div.film0', null, note), f = null, knock = null, t0 = Date.now(), raf = 0;
    document.body.appendChild(box);
    R.note = function (t) { note.textContent = t; note.className = 'tubeno' + (t ? ' on' : ''); };
    R.jot = function (t) { R.log.push(((Date.now() - t0) / 1000).toFixed(1) + ' ' + t); if (R.log.length > 40) R.log.shift(); };
    R.post = function (m) { m.id = 'tv'; m.channel = 'widget'; if (f && f.contentWindow) try { f.contentWindow.postMessage(JSON.stringify(m), R.host); } catch (e) { /* aún no ha cargado */ } };
    R.cmd = function (fn, args) { R.post({ event: 'command', func: fn, args: args || [] }); };
    R.load = function (v, sound) {
      R.at = v.at || 0; R.id = null; R.state = null; R.want = v.id; R.fresh = !R.up; if (R.up) { R.jot('carga ' + v.id); return R.cmd('loadVideoById', [{ videoId: v.id, startSeconds: v.at || 0 }]); }
      t0 = Date.now(); R.log = []; R.jot('abre ' + R.host.replace('https://www.', '') + ' ' + v.id); if (f) box.removeChild(f); clearInterval(knock);
      f = h('iframe', { src: R.host + '/embed/' + v.id + '?enablejsapi=1&origin=' + encodeURIComponent(location.origin) + '&widget_referrer=' + encodeURIComponent(location.origin) + '&autoplay=1&playsinline=1&rel=0&controls=0&disablekb=1&fs=0&iv_load_policy=3&start=' + (v.at || 0) + (sound ? '' : '&mute=1'), allow: 'autoplay; encrypted-media; fullscreen', referrerPolicy: 'strict-origin-when-cross-origin', title: 'YouTube' }); f.onload = function () { R.jot('página cargada'); };
      box.insertBefore(f, note); knock = setInterval(function () { if (R.up) clearInterval(knock); else R.post({ event: 'listening' }); }, 300);
    };
    /** Fuera subtítulos. No hay un ajuste para apagarlos, y su módulo puede cargarse tarde: se pide varias veces. */
    R.bare = function () { [0, 700, 2000, 5000].forEach(function (ms) { setTimeout(function () { R.cmd('setOption', ['captions', 'track', {}]); R.cmd('unloadModule', ['captions']); R.cmd('unloadModule', ['cc']); }, ms); }); };
    /** La otra puerta de YouTube: hay redes y teles en las que solo funciona una de las dos. */
    R.swap = function () { R.host = HOSTS[HOSTS.indexOf(R.host) ? 0 : 1]; R.up = false; };
    R.keep = function () { try { localStorage.setItem('tv.yt', HOSTS.indexOf(R.host)); } catch (e) { /* modo privado */ } };
    /** Se queda encima del hueco que le deja cada pantalla: moverlo de sitio en la página lo haría recargar. */
    function follow() { raf = 0; if (!R.slot) return; var r = R.slot.getBoundingClientRect(); if (r.width > 40) { box.style.left = r.left + 'px'; box.style.top = r.top + 'px'; box.style.width = r.width + 'px'; box.style.height = r.height + 'px'; box.className = 'film0 on'; } raf = requestAnimationFrame(follow); }
    R.place = function (slot) { R.slot = slot; if (!raf) follow(); };
    /** Mientras se adivina, el vídeo sale difuminado: en la imagen están quien canta y, a veces, el título. */
    R.haze = function (on) { if (on) box.setAttribute('data-haze', ''); else box.removeAttribute('data-haze'); };
    R.leave = function (slot) { if (R.slot !== slot) return; R.slot = null; R.on = null; R.note(''); setTimeout(function () { if (!R.slot) { box.className = 'film0'; R.cmd('pauseVideo'); } }, 60); };
    /** Al cambiar de vídeo siguen llegando avisos del anterior. */
    function stale() { return R.id ? R.id !== R.want : !R.fresh; }
    function oops(n) { R.jot('error ' + n); if (R.on) R.on('error', n); }
    addEventListener('message', function (e) {
      if (!f || e.source !== f.contentWindow || HOSTS.indexOf(e.origin) < 0) return; var m; try { m = JSON.parse(e.data); } catch (x) { return; }
      if (!R.up) { R.up = true; R.jot('contesta'); R.cmd('addEventListener', ['onError']); R.cmd('addEventListener', ['onStateChange']); if (R.on) R.on('up'); }
      if (m.event === 'onError') { if (!stale()) oops(m.info); return; } // no dice de qué vídeo es: solo cuenta si ya ha anunciado el nuestro
      var i = m.event === 'infoDelivery' || m.event === 'initialDelivery' ? m.info : m.event === 'onStateChange' && typeof m.info === 'number' ? { playerState: m.info } : null; if (!i) return;
      if (i.videoData && i.videoData.video_id) R.id = i.videoData.video_id; if (stale()) return;
      // De cada rechazo llegan dos avisos: el número y, detrás, una palabra («auth»). Es el mismo fallo, no otro.
      if (i.videoData && i.videoData.errorCode) return oops(Number(i.videoData.errorCode) || 150);
      if (typeof i.playerState === 'number' && i.playerState !== R.state) { R.state = i.playerState; R.jot('estado ' + R.state); if (R.state === 1) R.bare(); } if (R.on) R.on('info', i);
    });
    return R;
  }
  function tube(v) {
    if (v.id.indexOf('sc:') === 0) return cloud(v);
    var R = player(), slot = h('div.slot'), el = h('div.tube', null, slot), ask = SFX.loud(), going = false, over = false, tries = 0, swaps = 0, want = true, mute = false, low = false, slow = [], born = Date.now();
    /** YouTube recuerda el silencio y el volumen de la última vez: hay que pedirle sonido siempre. */
    function sound() { if (!ask || !SFX.ready() || mute) return; R.cmd('unMute'); R.cmd('setVolume', [low ? 25 : 100]); if (want) R.cmd('playVideo'); }
    /** No va a sonar: se avisa a la sala, con el motivo, para que ponga otra cosa cuanto antes. */
    function dead(why, code) { if (over || going) return; over = true; quiet(); TV.dud(v.id, code, R.log); R.note((why || 'YouTube no quiere poner este vídeo') + '. Seguimos con otra cosa.'); }
    function quiet() { slow.forEach(clearTimeout); slow = []; }
    function wait() {
      quiet(); slow = [
        setTimeout(function () { if (!going && !R.up && !swaps++) { R.swap(); start(); } }, 7000),
        setTimeout(function () { if (!going && R.up) { R.cmd('playVideo'); R.note('Si no arranca, pulsad OK en el mando de la tele o el play del vídeo'); } }, 5000),
        setTimeout(function () { if (!going && !R.up) dead('YouTube no responde', 'mudo'); }, 15000)];
    }
    function start() {
      // Ya está sonando esta misma, de la pantalla anterior: sigue, sin volver a cargarla.
      if (R.up && R.state === 1 && R.id === v.id && R.at === (v.at || 0) && !v.onplay) { R.on = hear; wait(); setTimeout(function () { if (!over && R.on === hear) hear('info', { playerState: 1 }); }, 0); return; }
      R.on = hear; R.load(v, SFX.ready() && ask && !mute); wait(); }
    var dur = 0;
    function hear(k, i) {
      if (over) return;
      if (k === 'up') { sound(); return; }
      if (k === 'error') { if (going) return; if ([2, 100, 101, 150].indexOf(i) < 0 && !R.proved && !swaps++) { R.swap(); return start(); } return dead(FAIL[i], i); } // si se queja de la página y no del vídeo, se prueba por la otra puerta
      if (i.playerState === 1 && !going) { going = true; quiet(); R.proved = true; R.keep(); R.note(''); TV.roll(v.id, R.log); sound(); R.cmd('setPlaybackRate', [v.rate || 1]); if (!want) R.cmd('pauseVideo'); if (v.onplay) v.onplay(); }
      if (i.duration > 0) dur = i.duration;
      if (going && v.onpos && typeof i.currentTime === 'number') v.onpos(i.currentTime, dur);
      if (going && i.muted === false) R.note('');
      if (i.muted && going && ask && !mute) { if (SFX.ready() && tries++ < 3) sound(); else R.note('El vídeo está sin sonido: pulsad OK en el mando de la tele'); }
    }
    function ok(e) { if (e.type === 'keydown' && e.keyCode !== 13) return; setTimeout(function () { if (!over) { tries = 0; sound(); if (want) R.cmd('playVideo'); } }, 150); }
    var duck = setInterval(function () { var t = SFX.talking(); if (t !== low) { low = t; if (ask && !mute) R.cmd('setVolume', [low ? 25 : 100]); } }, 200);
    R.haze(v.blind); R.place(slot); R.note(''); start(); addEventListener('keydown', ok); addEventListener('click', ok);
    return { el: el, unveil: function () { R.haze(false); }, going: function () { return going; }, over: function () { return over; }, log: function () { return R.log; }, pause: function () { want = false; R.cmd('pauseVideo'); }, play: function (at) { want = true; if (at != null) R.cmd('seekTo', [at, true]); R.cmd('playVideo'); }, mute: function (m) { mute = m; if (m) R.cmd('mute'); else { tries = 0; sound(); } }, stop: function () { if (!going && !over && Date.now() - born > 8000) TV.stuck(v.id, R.log); over = true; quiet(); clearInterval(duck); R.leave(slot); removeEventListener('keydown', ok); removeEventListener('click', ok); } };
  }
  /** El reproductor de SoundCloud, con su autoría, como piden. Lleva el título dentro: si es lo que hay que adivinar, se destapa con la respuesta. */
  function cloud(v) {
    var SC = 'https://w.soundcloud.com', going = false, over = false, sought = !v.at, note = h('p.tubeno'), want = true, mute = false;
    var f = h('iframe', { src: SC + '/player/?url=' + encodeURIComponent('https://soundcloud.com/' + v.id.slice(3)) + '&auto_play=' + !!(SFX.loud() && SFX.ready()) + '&visual=true&show_comments=false&hide_related=true', allow: 'autoplay; encrypted-media', title: v.title });
    function cmd(m, x) { if (f.contentWindow) f.contentWindow.postMessage(JSON.stringify({ method: m, value: x === undefined ? null : x }), SC); }
    function say(t) { note.textContent = t; note.className = 'tubeno' + (t ? ' on' : ''); }
    function play() { if (!over && want && SFX.loud() && SFX.ready()) { cmd('setVolume', mute ? 0 : 100); cmd('play'); } }
    function hear(e) {
      if (e.source !== f.contentWindow || e.origin !== SC) return; var m = e.data; if (typeof m === 'string') try { m = JSON.parse(m); } catch (x) { return; }
      if (m.method === 'ready') { cmd('addEventListener', 'play'); cmd('addEventListener', 'playProgress'); cmd('addEventListener', 'error'); play(); }
      if (m.method === 'play' || m.method === 'playProgress') { if (!going) { going = true; TV.roll(v.id); if (v.onplay) setTimeout(v.onplay, 0); } if (!over) say(''); if (!sought) { sought = true; cmd('seekTo', v.at * 1000); } }
      if (m.method === 'error') { over = true; TV.dud(v.id, 'sc'); say('SoundCloud no deja poner esta canción. Seguid sin ella.'); }
    }
    function ok(e) { if (e.type === 'keydown' && e.keyCode !== 13) return; setTimeout(play, 150); }
    var slow = setTimeout(function () { if (!going && !over) say('No arranca sola: pulsad OK en el mando de la tele'); }, 8000);
    addEventListener('message', hear); addEventListener('keydown', ok); addEventListener('click', ok);
    return { el: h('div.tube' + (v.blind ? '.blind' : ''), null, f, v.blind ? h('div.blinds', null, ART.icon('hits')) : null, note), pause: function () { want = false; cmd('pause'); }, play: function (at) { want = true; if (at != null) cmd('seekTo', at * 1000); play(); }, mute: function (m) { mute = m; cmd('setVolume', m || !SFX.loud() ? 0 : 100); }, stop: function () { clearTimeout(slow); removeEventListener('message', hear); removeEventListener('keydown', ok); removeEventListener('click', ok); } };
  }
  S.karaoke = function (v, root) {
    var n = h('strong', null, v.claps), clap = h('div.claps' + (v.id ? '.side' : '')), star = who(v.star, 'wow'), film = v.id && tube(v);
    fill(root, h('div.kara' + (v.id ? '' : '.bare'), null, film ? film.el : null, h('div.sing', null, star, h('h1' + (v.title.length > 24 ? '.long' : ''), null, v.title), h('p', null, 'Aplausos: ', n)), clap));
    return { stop: film ? film.stop : null, rt: function (m) { if (m.k !== 'clap') return; n.textContent = ++v.claps; if (clap.children.length > 24) return; var e = who(m.id, 'happy'); e.style.left = 4 + Math.random() * 88 + '%'; clap.appendChild(e); setTimeout(function () { if (e.parentNode) clap.removeChild(e); }, 1500); if (!v.id) SFX.play('smack'); } };
  };
  S.clip = function (v, root) {
    var q = h('div.cap2', null, h('p.kicker', null, v.kicker || '¿De qué año es?'), h('h1', null, v.title), v.artist ? h('p', null, v.artist) : null);
    if (!v.id) { fill(root, h('div.clip.bare', null, ART.icon('hits'), q)); return v.song && SFX.sing(v.song) ? { stop: function () { SFX.stopSong(); } } : null; }
    var film = tube(v); fill(root, h('div.clip', null, film.el, q)); return film;
  };
  S.pulse = function (v, root) {
    if (v.state === 'end') {
      SFX.play('good');
      return fill(root, h('div.pulsed', null, h('div.scale', null, h('span', null, 'deprisa'), h('span', null, 'clavado'), h('span', null, 'lento')), v.res.length ? v.res.map(function (x, i) { return h('div.pr', { style: { animationDelay: i * 0.07 + 's' } }, h('span.nm', null, P(x.id).name), h('div.trk', null, h('i'), h('span.pin', { style: { left: 50 + x.drift * 160 + '%' } }, who(x.id, i === 0 ? 'happy' : 'smile'))), h('b', null, x.text), h('small', null, '+' + x.pts)); }) : h('p.none', null, 'Nadie ha seguido tocando')));
    }
    var core = h('div.core', null, ART.icon('pulse')), txt = h('h1', null, 'Seguid el ritmo'), sub = h('p', null, 'Tocad el móvil con cada golpe'), faces = {}, row = h('div.taps', null, ids().map(function (id) { return faces[id] = who(id); }));
    function ids() { return Array.prototype.map.call(document.querySelectorAll('#bars [data-p]'), function (e) { return e.getAttribute('data-p'); }); }
    function hit(e, c) { e.classList.remove(c); void e.offsetWidth; e.classList.add(c); }
    SFX.beats(v.bpm, 12, function () { hit(core, 'hit'); }); fill(root, h('div.pulse', null, core, txt, sub, row));
    return { stop: function () { SFX.stopSong(); }, rt: function (m) { if (m.k === 'mute') { SFX.stopSong(); core.className = 'core mute'; txt.textContent = '¡Silencio!'; sub.textContent = 'Seguid tocando al mismo ritmo'; } if (m.k === 'tap' && faces[m.id]) hit(faces[m.id], 'hop'); } };
  };
  // Lo que comparten las pantallas de movimiento (moves.js)
  window.KIT = { board: board, text: text, disc: disc, oval: oval, box: box, ring: ring, sparks: sparks, countOver: countOver, versus: versus, who: who, tube: tube };
})();
