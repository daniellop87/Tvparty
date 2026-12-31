/* Pantallas de los juegos con videoclips. El reproductor siempre se ve entero: nada se le pone encima. */
(function () {
  'use strict';
  var h = TP.h, fill = TP.fill, S = window.SCENES, K = window.KIT, who = K.who, P = function (id) { return TV.P(id); };
  /** Un disco que gira, para las melodías sin vídeo. */
  function vinyl(song) {
    var eq = h('div.eq'), bars = [], i; for (i = 0; i < 13; i++) { bars.push(h('i')); eq.appendChild(bars[i]); }
    var el = h('div.vinyl', null, h('div.disc', null, h('i')), eq), t = setInterval(function () { bars.forEach(function (b, k) { b.style.transform = 'scaleY(' + (0.15 + Math.random() * (1 - Math.abs(k - 6) / 9)).toFixed(2) + ')'; }); }, 140), off = false;
    function go(on) { off = !on; el.className = 'vinyl' + (off ? ' still' : ''); if (on) SFX.sing(song); else SFX.stopSong(); } go(true);
    return { el: el, pause: function () { go(false); }, play: function () { go(true); }, mute: function (m) { go(!m); }, stop: function () { clearInterval(t); SFX.stopSong(); } };
  }
  var none = function () {}, still = { el: null, pause: none, play: none, mute: none, stop: none };
  function deck(t) { if (!t) return still; if (t.id) { var f = K.tube(t); f.film = true; return f; } return t.song ? vinyl(t.song) : still; }
  function split(t) { var i = /\)$/.test(t) ? -1 : t.lastIndexOf(', de '), j = t.indexOf(' - '); return i > 0 ? [t.slice(0, i), t.slice(i + 5)] : j > 0 ? [t.slice(j + 3), t.slice(0, j)] : [t, '']; }
  function named(t, tag) { var s = split(t); return [h(tag || 'h1', { className: s[0].length > 22 ? 'long' : '' }, s[0]), s[1] ? h('p.by', null, s[1]) : null]; }
  function pop(e, c) { e.classList.remove(c); void e.offsetWidth; e.classList.add(c); }
  function float(root, e, x) { if (root.children.length > 24) return; e.style.left = x + '%'; root.appendChild(e); setTimeout(function () { if (e.parentNode) root.removeChild(e); }, 1500); }

  // ---------- probando YouTube ----------
  S.tuning = function (v, root) { var d = deck(Object.assign({ blind: true }, v.track)); fill(root, h('div.onair.film', null, d.el, h('div.side3', null, h('p.kicker', null, 'Preparando la música'), h('h1', null, 'Que suene YouTube'), h('p.by', null, 'Enseguida empezamos')))); return d; };

  // ---------- Bingo de bolas ----------
  var TINT = ['#FF5A5F', '#FFC91F', '#4FC3A1', '#4D96FF', '#FF8FC7', '#9B6BFF', '#FF9F45', '#8FD14F', '#35C2D6', '#FF5A5F'];
  function ball(n, c) { return h('span.bnum' + (c || ''), { style: { backgroundColor: TINT[Math.floor(n / 10)] } }, h('b', null, n)); }
  S.balls = function (v, root) {
    var ids = Object.keys(v.cards), minis = {};
    function mini(id) {
      var c = v.cards[id], cells = c.split('').map(function (x) { return h('i' + (x === '1' ? '.on' : ''), { style: { backgroundColor: x === '1' ? P(id).color : '' } }); }), tag = h('small'), q = { cells: cells, left: c.split('0').length - 1 };
      q.el = h('div.bcard' + (v.win === id ? '.win' : ''), null, who(id, v.win === id ? 'love' : v.over ? 'sad' : ''), h('div.bdots', null, cells), h('b', null, P(id).name), tag);
      q.note = function () { var n = q.left; tag.textContent = v.win === id ? '¡Bingo!' : n === 0 ? 'Que cante…' : n === 1 ? '¡Le falta una!' : v.line === id && n > 2 ? 'Línea' : 9 - n + ' de 9'; q.el.classList.toggle('near', n < 2 && v.win !== id); }; q.note(); minis[id] = q; return q.el;
    }
    var big = v.n ? h('div.bola' + (v.gold ? '.gold' : ''), null, h('i.shade'), ball(v.n)) : ART.icon('balls'), luck = v.luck && v.luck.length ? h('div.luck', null, v.luck.slice(0, 8).map(function (id) { return who(id, 'party'); }), h('span', null, 'lo han acertado')) : null;
    var info = h('div.binfo', null, v.over ? [h('h1', null, v.win ? '¡Bingo de ' + P(v.win).name + '!' : 'Nadie canta bingo'), h('p.by', null, v.i + ' bolas')] : v.last ? [h('h1', null, 'No quedan bolas'), h('p.by', null, 'Última oportunidad: tachad y cantad')] : [h('p.kicker', null, v.gold ? '¡Bola de oro! Vale 150' : 'Bola ' + v.i), h('h1' + (v.nick.length > 24 ? '.long' : ''), null, FX.words(v.nick)), luck],
      v.past.length ? h('div.bnums', null, v.past.map(function (n) { return ball(n, '.sm'); })) : null);
    fill(root, h('div.bingo.bombo', null, h('div.btop', null, v.over && v.win ? who(v.win, 'love', 'star') : big, info), h('div.bcards', null, ids.map(mini))));
    if (v.win) { SFX.play('win'); setTimeout(function () { if (minis[v.win]) FX.burst(minis[v.win].el, { n: 70, colors: [P(v.win).color, '#fff', '#FFC91F'], v: 60 }); ART.dance(root.querySelector('.btop .who'), null, true); }, 300); } else if (v.n) { SFX.play(v.gold ? 'good' : 'pop'); if (v.gold) setTimeout(function () { if (big.parentNode) FX.burst(big, { n: 30, colors: ['#FFC91F', '#fff'], v: 50 }); }, 500); }
    return { rt: function (m) {
      var q = minis[m.id]; if (!q) return;
      if (m.k === 'mark') { q.cells[m.i].className = 'on'; q.cells[m.i].style.backgroundColor = P(m.id).color; q.left--; q.note(); pop(q.el, 'hop'); SFX.play('pop'); ART.feel(m.id, q.left < 2 ? 'nervous' : 'happy', 1600); }
      if (m.k === 'line' || m.k === 'bingo') { if (m.k === 'line') v.line = m.id; q.note(); SFX.play(m.k === 'line' ? 'goal' : 'win'); FX.burst(q.el, { n: 34, colors: [P(m.id).color, '#fff', '#FFC91F'], v: 50 }); ART.feel(m.id, 'party', 3000); shout(P(m.id).name, m.k === 'line' ? '¡Línea!' : '¡Bingo!', ''); }
      if (m.k === 'lie') { SFX.play('bad'); pop(q.el, 'lie'); ART.feel(m.id, 'shy', 3000); shout(P(m.id).name, '¡Mentira!', '.no'); }
    } };
    function shout(name, t, c) { var e = h('div.grito' + c, null, h('b', null, t), h('span', null, name)); root.appendChild(e); setTimeout(function () { if (e.parentNode) e.parentNode.removeChild(e); }, 2200); }
  };

  // ---------- Bingo musical ----------
  S.bingo = function (v, root) {
    var d = deck(v.track && v.track.id && !v.open && !v.era ? Object.assign({ blind: true }, v.track) : v.track), ids = Object.keys(v.cards), minis = {}, solo = !d.el;
    function mini(id) {
      var c = v.cards[id], left = c.split('0').length - 1, cells = c.split('').map(function (x) { return h('i' + (x === '1' ? '.on' : ''), { style: { backgroundColor: x === '1' ? P(id).color : '' } }); }), tag = h('small'), e = h('div.bcard' + (v.win === id ? '.win' : '') + (v.who && v.who.indexOf(id) >= 0 ? '.has' : ''), null, who(id, v.win === id ? 'love' : ''), h('div.bdots', null, cells), h('b', null, P(id).name), tag);
      function note(n) { tag.textContent = v.win === id ? '¡Bingo!' : v.line === id && n > 2 ? 'Línea' : n === 1 ? '¡Le falta una!' : 9 - n + ' de 9'; e.classList.toggle('near', n === 1); } note(left);
      minis[id] = { el: e, cells: cells, left: left, note: note }; return e;
    }
    var info = h('div.binfo', null, v.over ? [h('h1', null, v.win ? '¡Bingo de ' + P(v.win).name + '!' : 'Nadie canta bingo'), h('p.by', null, v.n + (v.n === 1 ? ' canción' : ' canciones'))]
      : v.era ? [h('p.kicker', null, 'Era…')].concat(named(v.era)) : [h('p.kicker', null, 'Canción ' + v.n + ' de ' + v.of)].concat(v.open || solo ? named(v.track.title) : [h('h1', null, '¿La tienes?'), h('p.by', null, 'Si está en tu cartón, táchala')]),
      v.past && v.past.length ? h('div.bpast', null, h('small', null, 'Ya han sonado'), v.past.slice(v.era ? -3 : -4).reverse().map(function (t) { return h('span', null, split(t)[0]); })) : null);
    fill(root, h('div.bingo' + (d.film ? '.film' : ''), null, h('div.btop', null, d.el || h('div.bicon', null, ART.icon('bingo')), info), h('div.bcards.n' + (ids.length > 5 ? 2 : 1), null, ids.map(mini)))); if (v.win) { SFX.play('win'); setTimeout(function () { if (minis[v.win]) FX.burst(minis[v.win].el, { n: 60, colors: [P(v.win).color, '#fff', '#FFC91F'], v: 60 }); }, 300); }
    return { stop: d.stop, rt: function (m) { var q = minis[m.id]; if (m.k !== 'mark' || !q) return; var i = q.cells[m.i]; i.className = 'on'; i.style.backgroundColor = P(m.id).color; q.note(--q.left); pop(q.el, 'hop'); SFX.play(m.bingo ? 'win' : m.line ? 'goal' : 'pop'); if (m.line) { v.line = m.id; q.note(q.left); FX.burst(q.el, { n: 26, colors: [P(m.id).color, '#fff'], v: 44 }); } ART.feel(m.id, m.line || m.bingo ? 'party' : 'happy', 1600); } };
  };

  // ---------- Sillas musicales ----------
  S.chairs = function (v, root) {
    var d = deck(v.track), faces = {}, row = h('div.chrow'), sign = h('h1'), sub = h('p'), crowd = h('div.claps'), state = v.state, spin, a = 0, timers = [];
    function say(t, s, c) { sign.textContent = t; sub.textContent = s; box.className = 'chairs s-' + c + (d.film ? ' film' : ''); }
    function put(id, x, y) { var f = faces[id]; f.style.transform = 'translate(' + x + 'rem,' + y + 'rem)'; }
    var W = d.el ? 40 : 84, ring = h('div.ring', { style: { width: W + 'rem' } }), alive = v.alive, chairs = [];
    v.ids.forEach(function (id) { faces[id] = h('div.chp', null, who(id), h('b', null, P(id).name)); faces[id].style.setProperty('--c', P(id).color); });
    function seats(n) { chairs.forEach(function (c) { ring.removeChild(c); }); chairs = []; for (var i = 0; i < n; i++) { var c = h('span.chair', null, ART.icon('chair')); c.style.left = spot(i, n)[0] + 'rem'; c.style.top = spot(i, n)[1] + 'rem'; ring.appendChild(c); chairs.push(c); } }
    function spot(i, n) { var per = d.el ? 5 : 9, r = Math.floor(i / per), k = Math.min(per, n - r * per); return [W / 2 - 3 + (i % per - (k - 1) / 2) * 7.4, (d.el ? 9.5 : 6.5) + r * 11.5]; }
    function walk() { a += 0.011; alive.forEach(function (id, i) { var t = a + i / alive.length * 6.283; put(id, W / 2 - 3 + Math.cos(t) * (W / 2 - 3.5), 13 + Math.sin(t) * 12.6); }); if (state === 'play') spin = requestAnimationFrame(walk); }
    function play(n) { state = 'play'; alive.forEach(function (id) { faces[id].className = 'chp'; ART.feel(id, 'party', 20000); }); seats(n); say('Que no pare…', n + (n === 1 ? ' silla' : ' sillas') + ' para ' + alive.length, 'play'); cancelAnimationFrame(spin); walk(); }
    var box = h('div.chairs', null, h('div.chside', null, d.el, sign, sub), ring, crowd); v.ids.forEach(function (id) { if (alive.indexOf(id) >= 0) ring.appendChild(faces[id]); });
    fill(root, box);
    if (v.over) { seats(1); if (v.win) { put(v.win, spot(0, 1)[0], spot(0, 1)[1] - 4.4); say('¡' + P(v.win).name + '!', 'La última silla ya está ocupada', 'end'); ART.feel(v.win, 'party', 6000); SFX.play('win'); setTimeout(function () { ART.dance(faces[v.win].querySelector('.who'), null, true); FX.burst(faces[v.win], { n: 50, v: 56, colors: [P(v.win).color, '#fff', '#FFC91F'] }); }, 400); } else say('Nadie se sienta', '', 'end'); }
    else if (state === 'play') play(v.seats); else { seats(v.seats); walk(); say(state === 'stop' ? '¡A sentarse!' : 'Sentados', '', 'stop'); d.pause(); }
    return {
      stop: function () { cancelAnimationFrame(spin); timers.forEach(clearTimeout); d.stop(); },
      rt: function (m) {
        if (m.k === 'yell') float(crowd, h('span.yell', null, ART.icon('r_' + m.v)), 4 + Math.random() * 88);
        if (m.k === 'early' && faces[m.id]) { faces[m.id].classList.add('floor'); ART.feel(m.id, 'gasp', 3000); SFX.play('hit'); }
        if (m.k === 'tap' && faces[m.id]) { pop(faces[m.id], 'go'); SFX.play('pop'); }
        if (m.k === 'state') { if (m.s === 'stop') { state = 'stop'; d.pause(); SFX.play('hit'); say('¡A sentarse!', 'Tocad el móvil', 'stop'); } else { d.play(); play(m.seats); } }
        if (m.k === 'seat') {
          state = 'seat'; m.order.forEach(function (id, i) { faces[id].className = 'chp sit'; var s = spot(i, chairs.length); put(id, s[0], s[1] - 4.4); ART.feel(id, 'happy', 2600); });
          m.out.forEach(function (id) { faces[id].className = 'chp out'; ART.feel(id, 'sob', 3400); timers.push(setTimeout(function () { if (faces[id].parentNode) ring.removeChild(faces[id]); }, 2600)); }); alive = m.order; SFX.play('bad'); say(m.out.length > 1 ? m.out.map(function (id) { return P(id).name; }).join(' y ') : P(m.out[0]).name, m.out.length > 1 ? 'se quedan sin silla' : 'se queda sin silla', 'seat');
        }
      },
    };
  };

  // ---------- ¿Quién la ha pinchado? ----------
  S.djs = function (v, root) {
    var r = v.reveal, d = deck(v.track);
    if (r) {
      var p = r.picks; SFX.play(p[v.dj] ? 'good' : 'bad');
      return fill(root, h('div.djend', null, h('div.djface', null, who(v.dj, p[v.dj] ? 'gasp' : 'smug'), h('p.kicker', null, 'La ha pinchado'), h('h1', null, P(v.dj).name), h('p.by', null, v.name)), h('div.djvotes', null, Object.keys(p).sort(function (a) { return a === v.dj ? -1 : 1; }).map(function (o) { return h('div.opt' + (o === v.dj ? '.ok' : ''), null, who(o), h('span.lab', null, P(o).name), h('span.faces', null, p[o].map(function (id) { return who(id, o === v.dj ? 'happy' : 'sad'); }))); }))));
    }
    var s = split(v.name); fill(root, h('div.onair' + (d.film ? '.film' : ''), null, d.el || h('div.bicon', null, ART.icon('djs')), h('div.side3', null, h('p.kicker', null, '¿De quién es…?'), h('h1.ask', null, v.text), h('p.by', null, s[0]), h('div.crowd3', null, v.options.map(function (o) { return who(o.id, 'smug'); }))))); return d;
  };

  // ---------- ¿Antes o después? ----------
  S.timeline = function (v, root) {
    var r = v.reveal, d = deck(v.track), o = v.options, bits = [], n = v.line.length;
    function gap(i) { var x = o[i]; return h('span.gap', null, h('em', { style: { backgroundColor: TP.MARKS[x.mark] } }, x.id)); }
    v.line.forEach(function (x, i) { if (!r) bits.push(gap(i)); bits.push(h('div.year' + (r && i === v.put ? '.new' : ''), null, h('b', null, x.year), h('small', null, split(x.title)[0]))); }); if (!r) bits.push(gap(n));
    var top = r ? h('div.tlend', null, h('h1.big', null, v.year), h('p.kicker', null, v.name), h('div.faces', null, (r.picks[r.correct[0]] || []).map(function (id) { return who(id, 'happy'); }))) : h('div.onair' + (d.film ? '.film' : ''), null, d.el || h('div.bicon', null, ART.icon('timeline')), h('div.side3', null, h('p.kicker', null, '¿Dónde va?'), named(v.name)));
    fill(root, h('div.tl' + (n > 5 ? '.many' : '') + (r ? '.done' : ''), null, top, h('div.tline', null, bits))); if (r) SFX.play((r.picks[r.correct[0]] || []).length ? 'good' : 'bad'); return d;
  };

  // ---------- Se fue la música ----------
  S.solo = function (v, root) {
    var last = 0, d = deck(v.track && Object.assign({ onpos: function (at, dur) { if (Date.now() - last > 1900) { last = Date.now(); TV.pos(v.track.id, at, dur); } } }, v.track)), star = who(v.star, 'wow'), lamp = h('div.lamp'), claps = h('div.claps'), n = h('strong', null, v.claps), pips = h('div.pips3', null, [1, 2, 3].map(function () { return h('i'); })), box = h('div.onair.solo' + (d.film ? '.film' : ''), null, d.el || h('div.bicon', null, ART.icon('blackout')), h('div.side3', null, star, lamp, named(v.title, 'h2'), pips, h('p.by', null, n, ' aplausos')), claps);
    function cut(on, k, quiet) { d.mute(on); box.classList.toggle('dark', on); lamp.textContent = on ? '¡Sin red! Sigue tú' : k ? '¡Ha vuelto! ¿Ibas bien?' : 'Suena la música'; for (var i = 0; i < 3; i++) pips.children[i].className = i < k ? (on && i === k - 1 ? 'now' : 'on') : ''; ART.feel(v.star, on ? 'nervous' : 'wow', 9000); if (!quiet) SFX.play(on ? 'hit' : 'go'); }
    fill(root, box); cut(v.cut, v.n, true);
    return { stop: d.stop, rt: function (m) { if (m.k === 'cut') cut(m.on, m.n); if (m.k === 'clap') { n.textContent = ++v.claps; float(claps, who(m.id, 'happy'), 4 + Math.random() * 88); } } };
  };

  // ---------- Playback total ----------
  S.lipsync = function (v, root) {
    if (v.over) { SFX.play('win'); return fill(root, h('div.lipend', null, v.ids.map(function (id) { var l = v.picks[id] || [], w = v.win === id, e = who(id, w ? 'party' : v.win ? 'sad' : 'proud'); if (w) setTimeout(function () { ART.dance(e, null, true); }, 500); return h('div' + (w ? '.won' : ''), null, e, h('h2', null, P(id).name), h('b', null, l.length), h('small', null, l.length === 1 ? 'voto' : 'votos'), h('div.faces', null, l.map(function (x) { return who(x, 'happy'); }))); }))); }
    var d = deck(v.track), n = h('strong', null, v.claps), claps = h('div.claps');
    fill(root, h('div.onair' + (d.film ? '.film' : ''), null, d.el || h('div.bicon', null, ART.icon('lipsync')), h('div.side3', null, h('div.duo3', null, v.ids.map(function (id, i) { return [i ? h('em', null, 'contra') : null, h('span', null, who(id, 'starry'), h('b', null, P(id).name))]; })), h('p.kicker', null, 'Con estilo:'), h('h2', null, v.style), h('p.by', null, n, ' aplausos')), claps));
    return { stop: d.stop, rt: function (m) { if (m.k === 'clap') { n.textContent = ++v.claps; float(claps, who(m.id, 'happy'), 4 + Math.random() * 88); } } };
  };

  // ---------- El trono ----------
  S.throne = function (v, root) {
    var r = v.reveal, d = deck(v.track);
    if (r) {
      var side = function (k, t, sub) { var l = v.votes[k] || [], ok = r.correct[0] === k; return h('div.thr' + (ok ? '.ok' : '.off'), null, ok ? ART.icon('throne') : null, h('h2', null, split(t)[0]), h('small', null, sub), h('b', null, l.length), h('div.faces', null, l.map(function (id) { return who(id, v.tie ? 'smile' : ok ? 'happy' : 'sad'); }))); }; SFX.play(r.correct[0] === 'B' ? 'win' : 'good');
      return fill(root, h('div.thrs', null, side('A', v.king, v.days ? 'Lleva ' + v.days + (v.days === 1 ? ' defensa' : ' defensas') : 'Recién llegada al trono'), h('p.kicker', null, v.tie ? 'Empate' : 'contra'), side('B', v.rival, 'Aspirante')));
    }
    fill(root, h('div.onair' + (d.film ? '.film' : ''), null, d.el || h('div.bicon', null, ART.icon('throne')), h('div.side3', null, v.first ? [h('p.kicker', null, 'Primera en el trono'), named(v.king)] : v.last ? [h('p.kicker', null, 'El temazo de la noche'), named(v.king)] : [h('p.kicker', null, 'Aspira al trono'), named(v.rival), h('div.kingis', null, ART.icon('throne'), h('span', null, h('small', null, 'Ahora manda'), split(v.king)[0]))]))); if (v.last && !d.film) setTimeout(function () { FX.burst(root, { n: 80, v: 70, colors: ['#FFC91F', '#fff', '#FF83C0'] }); }, 500); return d;
  };
})();
