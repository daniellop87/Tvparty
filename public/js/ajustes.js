(function () {
  'use strict';
  var h = TP.h, fill = TP.fill, page = document.getElementById('page'), nav = document.getElementById('nav'), S = null, voices = null, poll = null, turn = 0, player = new Audio(), at = '';

  function api(method, path, body, raw) {
    var o = { method: method, headers: { 'x-tvparty': '1' }, credentials: 'same-origin' }; if (body !== undefined) o.body = raw ? body : JSON.stringify(body);
    return fetch('/api/ajustes' + path, o).then(function (r) { return r.json().then(function (m) { if (r.ok) return m; if (r.status === 401) { S = null; enter(m.first); } var e = new Error(m.error); e.status = r.status; throw e; }, function () { throw new Error(r.status === 413 ? 'El proxy no deja pasar archivos tan grandes.' : 'El servidor no contesta bien (' + r.status + ').'); }); }, function () { throw new Error('Sin conexión con el servidor.'); });
  }
  /** Hace algo con un botón apagado mientras tanto, y cuenta cómo ha ido. */
  function run(btn, job, ok) {
    if (btn) btn.disabled = true;
    return job().then(function (m) { if (m && m.voice) { S = m; draw(); } if (ok) TP.toast(ok); return m; }).catch(function (e) { if (e.status !== 401) TP.toast(e.message); }).then(function (m) { if (btn) btn.disabled = false; return m; });
  }
  function save(btn, patch, ok) { return run(btn, function () { return api('POST', '', patch); }, ok || 'Guardado'); }
  function form(go) { return { onsubmit: function (e) { e.preventDefault(); go(e.target.querySelector('button.main')); } }; }
  function field(o) { return h('input', Object.assign({ autocomplete: 'off', autocapitalize: 'none', spellcheck: false }, o)); }

  // ---------- entrar ----------
  function enter(first) {
    clearTimeout(poll); document.body.className = 'fuera'; fill(nav, h('a', { href: '/' }, 'Ver la web'));
    var code = field({ id: 'code', placeholder: 'ABCDE23456', autocapitalize: 'characters' }), pass = field({ id: 'pass', type: 'password', autocomplete: first ? 'new-password' : 'current-password' });
    fill(page, h('section.enter', null, h('h2', null, first ? 'Prepara la administración' : 'Administración'), h('p', null, first ? 'Es la primera vez. Escribe el código que hay en el registro del servidor y elige una contraseña.' : 'Escribe tu contraseña.'),
      h('form', form(function (b) { run(b, function () { return api('POST', '/entrar', { code: code.value, pass: pass.value }); }); }),
        first ? [h('label', { htmlFor: 'code' }, 'Código del servidor'), code] : null, h('label', { htmlFor: 'pass' }, first ? 'Contraseña nueva' : 'Contraseña'), pass, first ? h('p.help', null, 'Ocho caracteres como mínimo.') : null,
        h('p', { style: { marginTop: '20px' } }, h('button.main', { type: 'submit' }, 'Entrar')))));
    (first ? code : pass).focus();
  }

  // ---------- voz ----------
  var VOICES = [['hombre', 'Hombre', 'Gratis. Acento de España, la más expresiva.'], ['mujer', 'Mujer', 'Gratis. Acento de España.'], ['elevenlabs', 'ElevenLabs', 'La más natural. Necesita tu clave y gasta de tu cuenta.'], ['no', 'Sin voz grabada', 'Habla la tele si tiene voz en español. Si no, solo texto.']];
  function hear(which) {
    return h('button.hear', { type: 'button', 'aria-label': 'Escuchar ' + which, onclick: function (e) {
      e.preventDefault(); e.stopPropagation(); player.src = ''; run(e.currentTarget, function () { return api('POST', '/probar', { voice: which, n: turn++ }).then(function (m) { player.src = m.url; return player.play().then(function () { return null; }); }); });
    } }, 'Escuchar');
  }
  function state() {
    var s = S.status, t = { off: ['off', 'No hay ninguna voz puesta.'], key: ['bad', 'Falta la clave de ElevenLabs. Escríbela aquí debajo.'], ready: ['', 'Lista para hablar.'], start: ['wait', 'Preparando la voz…'], download: ['wait', 'Descargando la voz, solo esta vez: ' + (s.percent || 0) + ' %'], error: ['bad', s.error || 'No funciona.'] }[s.state];
    return h('p.state' + (t[0] ? '.' + t[0] : ''), { id: 'state', role: 'status' }, h('i'), h('span', null, t[1] + (S.voice === 'elevenlabs' && s.spent ? ' Hoy: ' + s.spent.toLocaleString('es') + ' de ' + S.limit.toLocaleString('es') + ' caracteres.' : '')));
  }
  function speaker() { return [voice(), eleven(), S.hasKey && S.usage ? spending() : null, S.hasKey && S.voice === 'elevenlabs' ? studio() : null]; }
  /** Los caracteres que se han mandado, y lo que dice la propia cuenta. */
  function spending() {
    var U = S.usage, sum = function (x) { return x[0] + x[1]; }, part = function (x) { return x[1] ? num(x[0]) + ' en partidas y ' + num(x[1]) + ' grabando' : ''; };
    return h('section', { id: 'spending' }, h('h2', null, 'Consumo'), h('div.stats', null, stat(num(sum(U.today)), 'caracteres hoy', num(U.today[0]) + ' de ' + num(S.limit) + ' del tope'), stat(num(sum(U.month)), 'en 30 días', part(U.month)), stat(num(sum(U.all)), 'desde siempre', part(U.all))),
      credit ? [h('h3', null, 'Tu cuenta de ElevenLabs'), h('div.up', { style: { marginTop: '6px' } }, h('i', { style: { background: credit.used / credit.limit > 0.9 ? '#FF5D5D' : '#2F7DE1', width: Math.min(100, credit.used / credit.limit * 100) + '%' } })), h('p.gapt', null, 'Gastados ' + num(credit.used) + ' de ' + num(credit.limit) + ' créditos. Quedan ' + num(Math.max(0, credit.limit - credit.used)) + (credit.reset ? ', y se renuevan el ' + date(credit.reset) : '') + '.')] : h('p.help', null, 'Para ver aquí el saldo de la cuenta, la clave necesita permiso de lectura del usuario.'),
      U.days.length ? h('details', null, h('summary', null, 'Ver por días'), h('div.scroll', null, h('table', null, h('thead', null, h('tr', null, ['Día', 'En partidas', 'Grabando', 'Total'].map(function (t) { return h('th', { scope: 'col' }, t); }))), h('tbody', null, U.days.map(function (d) { return h('tr', null, [date(d[0] + 'T12:00:00'), num(d[1][0]), num(d[1][1]), num(sum(d[1]))].map(function (t) { return h('td', null, t); })); }))))) : null,
      h('p.help', null, 'Se cuenta lo que manda este servidor, desde esta versión. Un carácter no siempre es un crédito: depende del modelo.'));
  }
  function voice() {
    var free = S.voice === 'hombre' || S.voice === 'mujer';
    return h('section', null, h('h2', null, 'Voz del presentador'), h('p', null, 'El cambio vale desde la próxima frase, aunque estéis jugando.'),
      VOICES.map(function (v) {
        var on = S.voice === v[0], can = S.status.state === 'ready' && (v[0] === 'elevenlabs' ? on : v[0] !== 'no' && free);
        return h('label.pick' + (on ? '.on' : ''), null, h('input', { type: 'radio', name: 'voz', checked: on, onchange: function () { save(null, { voice: v[0] }, 'Voz cambiada'); } }), h('span', null, h('b', null, v[1]), v[2]), can ? hear(v[0]) : null);
      }), state());
  }
  function eleven() {
    var key = field({ id: 'key', type: 'password', placeholder: S.hasKey ? 'Guardada. Escribe otra para cambiarla' : 'sk_…' }), limit = field({ id: 'limit', type: 'number', min: 100, max: 1000000, value: S.limit }), sel = h('select', { id: 'who', onchange: function () { save(sel, { elevenVoice: sel.value }, 'Voz cambiada'); } }, h('option', { value: '' }, 'La primera en español'));
    if (S.hasKey && !voices) { voices = []; api('GET', '/voces').then(function (m) { voices = m.voices; credit = m.account; if (at === 'presentador') draw(); }).catch(function (e) { if (e.status !== 401) TP.toast(e.message); }); }
    var l = (voices || []).slice(); if (S.elevenVoice && !l.some(function (v) { return v.id === S.elevenVoice; })) l.push({ id: S.elevenVoice, name: S.elevenVoice, lang: '' });
    l.sort(function (a, b) { return (b.lang === 'es') - (a.lang === 'es') || a.name.localeCompare(b.name); }).forEach(function (v) { sel.appendChild(h('option', { value: v.id }, v.name + (v.lang ? ' (' + v.lang + ')' : ''))); }); sel.value = S.elevenVoice;
    var using = S.voice === 'elevenlabs', model = h('select', { id: 'em', onchange: function () { save(model, { elevenModel: model.value }, 'Modelo cambiado'); } }), known = MODELS.some(function (m) { return m[0] === S.elevenModel; }), say = field({ id: 'say', maxLength: 250, autocapitalize: 'sentences', spellcheck: true, placeholder: '¡Lucía remonta! Martín, vete haciendo el café.' });
    MODELS.concat(known ? [] : [[S.elevenModel, S.elevenModel]]).forEach(function (m) { model.appendChild(h('option', { value: m[0] }, m[1])); }); model.value = S.elevenModel;
    function slide(id, text, k, low, high) { var el = h('input', { id: id, type: 'range', min: 0, max: 1, step: 0.05, value: S.tone[k], onchange: function () { var t = Object.assign({}, S.tone); t[k] = Number(el.value); save(el, { tone: t }); } }); return [h('label', { htmlFor: id }, text), el, h('p.ends', { 'aria-hidden': 'true' }, h('span', null, low), h('span', null, high))]; }
    return h('section', null, h('h2', null, 'ElevenLabs'), h('p', null, 'La voz más natural. Sustituye a la gratuita y gasta de tu cuenta.'),
      !S.hasKey ? light('off', 'Pon tu clave y el presentador pasa a hablar con ElevenLabs.') : !using ? light('off', 'La clave está guardada, pero ahora habla otra voz.', h('button.main', { type: 'button', onclick: function (e) { save(e.currentTarget, { voice: 'elevenlabs' }, 'Ahora habla ElevenLabs'); } }, 'Usar ElevenLabs')) : light(S.status.state === 'error' ? 'bad' : '', (S.status.state === 'error' ? S.status.error : 'En uso.')),
      h('form', form(function (b) { if (key.value.trim()) { voices = null; save(b, { key: key.value }, 'Clave comprobada y guardada'); } }), h('label', { htmlFor: 'key' }, 'Clave'), h('div.row', null, key, h('button' + (S.hasKey ? '' : '.main'), { type: 'submit' }, 'Guardar')), h('p.help', null, 'Se queda en tu servidor y no se vuelve a mostrar. Los nombres que os pongáis se envían a ElevenLabs.'), S.hasKey && !S.keyFromEnv ? sure('Borrar la clave', function (b) { voices = null; save(b, { key: '' }, 'Clave borrada'); }, '.plain') : null),
      S.hasKey ? [h('div.two', null, h('div', null, h('label', { htmlFor: 'who' }, 'Voz'), sel), h('div', null, h('label', { htmlFor: 'em' }, 'Modelo'), model)), h('div.two', null, h('div', null, slide('ea', 'Estabilidad', 'stability', 'Más viva', 'Más seria')), /v3/.test(S.elevenModel) ? null : h('div', null, slide('es', 'Expresividad', 'style', 'Natural', 'Teatrera'))),
        using ? h('form', form(function (b) { player.src = ''; run(b, function () { return api('POST', '/probar', { voice: 'elevenlabs', text: say.value || say.placeholder }).then(function (m) { player.src = m.url; return player.play().then(function () { return null; }); }); }); }), h('label', { htmlFor: 'say' }, 'Escúchala diciendo lo que quieras'), h('div.row', null, say, h('button.main', { type: 'submit' }, 'Escuchar'))) : null,
        h('form', form(function (b) { save(b, { limit: limit.value }); }), h('label', { htmlFor: 'limit' }, 'Tope diario de caracteres nuevos en las partidas'), h('div.row', null, limit, h('button', { type: 'submit' }, 'Guardar'))),
        h('label.check', { style: { marginTop: '18px' } }, h('input', { type: 'checkbox', checked: S.whole, onchange: function (e) { save(e.target, { whole: e.target.checked }); } }), h('span', null, 'Grabar cada frase entera. Suena más natural, pero gasta más: con cada nombre se graba todo otra vez.'))] : null);
  }
  var MODELS = [['eleven_flash_v2_5', 'Flash 2.5: rápido, para hablar en directo'], ['eleven_multilingual_v2', 'Multilingüe 2: más calidad, tarda más'], ['eleven_v3', 'V3: la más expresiva, la que más tarda']], credit = null, plan = null;
  /** Grabarlo todo antes, para que en la partida no haya esperas. */
  function studio() {
    var box = h('div'), amount = {}, seen = {}, NAMES = { juegos: ['Presentación de los juegos', 'Su nombre y de qué van.'], comentarios: ['Comentarios', 'Lo que suelta durante la partida.'], nombres: ['Comentarios con nombre', 'La parte fija de las frases en las que os nombra.'], reglas: ['Explicaciones', 'Cómo se juega a cada cosa.'], preguntas: ['Preguntas', 'Las que lee en voz alta.'], soluciones: ['Soluciones', 'La respuesta buena, al acabar.'], otras: ['Otras frases', ''] };
    function load(job) { job.then(function (m) { plan = m.plan; paint(); if (m.usage) { S.usage = m.usage; var old = document.getElementById('spending'); if (old && !old.querySelector('details[open]')) old.parentNode.replaceChild(spending(), old); } }).catch(function (e) { if (e.status !== 401) fill(box, light('bad', e.message)); }); }
    function send(m) { return function (b) { b.disabled = true; load(api('POST', '/grabar', m)); }; }
    function paint() {
      if (!plan) return fill(box, h('p.help', null, 'Contando las frases…')); var J = plan.job, on = J && J.on, add = function (k) { return plan.groups.reduce(function (n, g) { return n + g[k]; }, 0); };
      fill(box, on ? [h('div.up', null, h('i', { style: { width: J.done / Math.max(1, J.total) * 100 + '%' } })), h('div.row.wrap.gapt', null, h('span', { role: 'status' }, 'Grabando «' + NAMES[J.id][0].toLowerCase() + '»: ' + num(J.done) + ' de ' + num(J.total) + '.'), h('button', { type: 'button', onclick: function (e) { send({ stop: true })(e.currentTarget); } }, 'Parar'))] : J && J.error ? light('bad', 'Se ha parado: ' + J.error) : null,
        h('p.gapt', null, h('b', null, 'En total: ' + num(add('total') - add('left')) + ' de ' + num(add('total')) + ' frases grabadas.'), add('left') ? ' Faltan ' + num(add('left')) + ', que son ' + num(add('chars')) + ' caracteres.' : ''),
        plan.groups.map(function (g) {
          var opts = g.steps.concat([[0, g.chars]]), at = opts.filter(function (x) { return x[0] === amount[g.id]; })[0] || opts[0], sel = h('select', { 'aria-label': 'Cuántas frases de ' + NAMES[g.id][0], onchange: function () { amount[g.id] = Number(sel.value); paint(); } }, opts.map(function (x) { return h('option', { value: x[0] }, x[0] ? 'Las ' + x[0] + ' siguientes' : g.left === 1 ? 'La que falta' : 'Las ' + num(g.left) + ' que faltan'); })); sel.value = String(at[0]);
          return h('div.rowb.bloc', null, h('div', null, h('b', null, NAMES[g.id][0]), h('p', null, NAMES[g.id][1]), h('div.up', { style: { marginTop: '8px' } }, h('i', { style: { width: (g.total - g.left) / g.total * 100 + '%' } })), h('p.help', null, num(g.total - g.left) + ' de ' + num(g.total) + ' grabadas.' + (g.left ? ' Faltan ' + num(g.chars) + ' caracteres.' : '')),
              h('button.plain', { type: 'button', 'aria-expanded': String(!!seen[g.id]), onclick: function () { if (seen[g.id]) { delete seen[g.id]; return paint(); } api('GET', '/grabar?ver=' + g.id).then(function (m) { seen[g.id] = m.texts; paint(); }).catch(function (e) { TP.toast(e.message); }); } }, seen[g.id] ? 'Ocultar las frases' : 'Ver las frases')),
            g.left && !on ? h('div.act', null, sel, sure('Grabar', send({ group: g.id, n: at[0] }), '.main', '¿Gastar ' + num(at[1]) + '?'), h('small', null, num(at[1]) + ' caracteres')) : null,
            seen[g.id] ? h('ul.list.said', null, seen[g.id].map(function (x) { return h('li', null, h('span.sale', null, x[0]), h('small', null, x[1] ? 'Grabada' : num(x[0].length))); })) : null);
        }));
      clearTimeout(poll); if (on && at === 'presentador') poll = setTimeout(function () { if (S && at === 'presentador') load(api('GET', '/grabar')); }, 2500);
    }
    paint(); load(api('GET', '/grabar')); return h('section', null, h('h2', null, 'Grabarlo todo'), h('p', null, 'Deja listas las frases con la voz, el modelo y el tono de arriba. Lo grabado no se vuelve a pagar. Si cambias la voz o el tono, hay que grabar otra vez, así que elígelos antes.'), box, h('p.help', null, 'No cuenta para el tope diario. Puedes cerrar esta página: sigue en el servidor. Los nombres se graban solos cuando entra cada persona.'));
  }

  // ---------- partidas ----------
  function rooms() {
    var pin = field({ id: 'pin', inputMode: 'numeric', maxLength: 8, value: S.pin, placeholder: 'Sin PIN' }), url = field({ id: 'url', type: 'url', value: S.url, placeholder: 'La misma que abre la tele' });
    return h('section', null, h('h2', null, 'Acceso'), h('p', null, 'Quién puede abrir una sala y adónde lleva el QR.'),
      h('form', form(function (b) { save(b, { pin: pin.value.trim() }, pin.value.trim() ? 'PIN puesto' : 'PIN quitado'); }), h('label', { htmlFor: 'pin' }, 'PIN para abrir salas'), h('div.row', null, pin, h('button.main', { type: 'submit' }, 'Guardar')), h('p.help', null, 'De 4 a 8 cifras. Se escribe una vez en cada tele. Los móviles no lo necesitan: entran con el QR.')),
      h('form', form(function (b) { save(b, { url: url.value }); }), h('label', { htmlFor: 'url' }, 'Dirección del QR'), h('div.row', null, url, h('button.main', { type: 'submit' }, 'Guardar')), h('p.help', null, 'Déjala vacía salvo que el QR no lleve al sitio correcto.')));
  }

  // ---------- canciones ----------
  function send(files, bar, btn, where) {
    var list = Array.prototype.slice.call(files), total = list.reduce(function (n, f) { return n + f.size; }, 0), done = 0, bad = [], last = null, SIZE = 512 * 1024;
    if (!list.length) return; btn.disabled = true; bar.style.width = '0'; bar.parentNode.hidden = false;
    function piece(f, at, id) {
      var end = Math.min(f.size, at + SIZE), fin = end === f.size;
      return api('PUT', '/cancion?nombre=' + encodeURIComponent(f.name) + '&id=' + id + '&desde=' + at + (fin ? '&fin=1' : '') + (where ? '&en=' + where : ''), f.slice(at, end), true).then(function (m) { done += end - at; bar.style.width = done / total * 100 + '%'; if (fin) last = m; else return piece(f, end, id); });
    }
    list.reduce(function (p, f) { return p.then(function () { return piece(f, 0, Math.random().toString(36).slice(2, 12) + Date.now().toString(36)).catch(function (e) { bad.push(f.name + ': ' + e.message); }); }); }, Promise.resolve()).then(function () { btn.disabled = false; if (last) { S = last; } if (S) draw(); TP.toast(bad.length ? bad[0] : list.length === 1 ? 'Canción subida' : list.length + ' canciones subidas'); });
  }
  var peek = false, stock = null;
  function music() {
    var bar = h('i'), pick = h('input', { type: 'file', accept: '.mp3,.m4a,.ogg,.wav', multiple: true, hidden: true, onchange: function () { send(pick.files, bar, add); } }), add = h('button.main', { type: 'button', onclick: function () { pick.click(); } }, 'Subir canciones');
    var link = field({ id: 'yt', placeholder: 'Enlace de YouTube o SoundCloud' }), year = field({ id: 'yy', inputMode: 'numeric', maxLength: 4, placeholder: 'Año', style: { maxWidth: '110px' } }), n = S.songs.length, many = h('textarea', { id: 'many', rows: 4, spellcheck: false, placeholder: 'https://youtu.be/… | Título | 1985' });
    var file = h('input', { type: 'file', accept: '.txt,text/plain', hidden: true, onchange: function () { var f = file.files[0]; if (!f) return; if (f.size > 4e5) return TP.toast('Ese archivo es demasiado grande para ser una lista.'); var rd = new FileReader(); rd.onload = function () { many.value = rd.result; TP.toast('Lista cargada: pulsa «Añadir la lista»'); }; rd.readAsText(f); } });
    function drop(what, path) { return h('button', { type: 'button', 'aria-label': 'Quitar ' + what, onclick: function (e) { var b = e.currentTarget; if (b.textContent !== '¿Seguro?') { b.textContent = '¿Seguro?'; setTimeout(function () { b.textContent = 'Quitar'; }, 3000); return; } run(b, function () { return api('DELETE', path); }, 'Quitada'); } }, 'Quitar'); }
    return h('section', null, h('h2', null, 'Canciones para adivinar'), h('p', null, 'El nombre del archivo es la respuesta, por ejemplo «Queen - Bohemian Rhapsody.mp3». Con cuatro o más, los juegos de adivinar usan las vuestras.'), pick, add, h('div.up', { hidden: true }, bar),
      n ? h('ul.list', null, S.songs.map(function (s) { return h('li', null, h('span', { title: s }, s), drop(s, '/cancion?nombre=' + encodeURIComponent(s))); })) : h('p.help', null, 'Todavía no hay ninguna: suenan melodías populares.'),
      h('p.help', null, 'Mientras suenan en una partida, quien esté en ella podría descargarlas. Sube solo música que puedas usar.'),
      h('h3', null, 'YouTube y SoundCloud'), h('p', null, 'Los juegos de Música sacan de aquí los videoclips, al azar y sin repetir. Si YouTube no contesta, suenan melodías populares.'),
      h('p.state' + (S.stock.on ? '' : '.off'), { role: 'status' }, h('i'), h('span', null, S.stock.on ? 'La lista de Sofarra está puesta: ' + (S.stock.total - S.stock.gone).toLocaleString('es') + ' canciones, de los sesenta a hoy.' : 'La lista de Sofarra está quitada: solo suena lo que añadas tú.')),
      h('div.row.stack', { style: { marginTop: '14px' } }, h('button' + (S.stock.on ? '' : '.main'), { type: 'button', onclick: function (e) { run(e.currentTarget, function () { return api('POST', '/lista', { on: !S.stock.on }); }, S.stock.on ? 'Lista quitada' : 'Lista puesta'); } }, S.stock.on ? 'Quitar esta lista' : 'Poner la lista de Sofarra'),
        S.stock.on ? h('button', { type: 'button', onclick: function (e) { peek = !peek; if (!peek) return draw(); var b = e.currentTarget; b.disabled = true; api('GET', '/lista').then(function (m) { stock = m.list; draw(); }).catch(function (x) { peek = false; b.disabled = false; TP.toast(x.message); }); } }, peek ? 'Ocultar las canciones' : 'Ver las canciones') : null,
        S.stock.gone ? h('button', { type: 'button', onclick: function (e) { run(e.currentTarget, function () { return api('POST', '/lista', { back: true }); }, 'Recuperadas'); } }, S.stock.gone === 1 ? 'Recuperar la que quitaste' : 'Recuperar las ' + S.stock.gone + ' que quitaste') : null),
      S.stock.on && peek && stock ? TP.sift(stock, function (c) { return h('li', null, h('span', { title: c.title }, c.title + (c.year ? ' (' + c.year + ')' : '')), h('button', { type: 'button', 'aria-label': 'Quitar ' + c.title, onclick: function (e) { stock = stock.filter(function (x) { return x !== c; }); run(e.currentTarget, function () { return api('DELETE', '/video?id=' + encodeURIComponent(c.id)); }, 'Quitada'); } }, 'Quitar')); }, 'list') : null,
      h('h3', null, 'Las que añades tú'),
      h('form', form(function (b) { run(b, function () { return api('POST', '/video', { url: link.value, year: year.value }); }, 'Añadido'); }), h('div.row.stack', null, link, year, h('button.main', { type: 'submit' }, 'Añadir'))),
      h('form', form(function (b) { run(b, function () { return api('POST', '/videos', { text: many.value }); }, 'Lista añadida'); }), h('label', { htmlFor: 'many' }, 'O pega una lista entera, o elige su archivo'), many, file, h('div.row', null, h('button', { type: 'button', onclick: function () { file.click(); } }, 'Elegir archivo'), h('button.main', { type: 'submit' }, 'Añadir la lista')), h('p.help', null, 'Una canción por línea: enlace | título | año.')),
      S.clips.length ? TP.sift(S.clips, function (c) { return h('li', null, h('span', { title: c.title }, c.title + (c.year ? ' (' + c.year + ')' : '')), drop(c.title, '/video?id=' + encodeURIComponent(c.id))); }, 'list') : null);
  }

  // ---------- YouTube en la tele ----------
  var WHY = { 2: 'El enlace no vale', 5: 'El navegador de la tele no puede con el vídeo', 100: 'Ese vídeo ya no existe', 101: 'El vídeo no se deja poner fuera de YouTube', 150: 'El vídeo no se deja poner fuera de YouTube', 153: 'YouTube no reconoce la página', mudo: 'YouTube no contesta: la tele no llega a él, o su navegador es demasiado antiguo', parado: 'YouTube contesta, pero el vídeo no arranca: suele ser el bloqueo del sonido automático o un anuncio', sc: 'SoundCloud no deja poner esa canción' };
  function device(ua) { return /Web0S|webOS/i.test(ua) ? 'Tele LG' : /Tizen/i.test(ua) ? 'Tele Samsung' : /TVPartyTele/.test(ua) ? 'App de Android TV' : /CrKey/.test(ua) ? 'Chromecast' : /AFT/.test(ua) ? 'Fire TV' : /Android/.test(ua) ? 'Android' : /iPad|iPhone/.test(ua) ? 'iPhone o iPad' : /Macintosh/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : 'Navegador'; }
  function reels() {
    var l = S.films, x = l[0], src = h('select', { id: 'src', onchange: function () { run(src, function () { return api('POST', '/fuente', { source: src.value }); }, 'Guardado'); } }, [['yt', 'YouTube, y si no va, SoundCloud'], ['sc', 'SoundCloud, y si no hay, YouTube'], ['no', 'Solo nuestras melodías']].map(function (o) { return h('option', { value: o[0] }, o[1]); })); src.value = S.source;
    clearTimeout(poll); if (testing && Date.now() < testing) poll = setTimeout(function () { if (S && at === 'musica') api('GET', '').then(function (m) { if (m.films[0] && m.films[0].at > started) testing = 0; S = m; draw(); }).catch(function () {}); }, 2500);
    return h('section', null, h('h2', null, 'Vídeos en la tele'), labelled('src', 'De dónde sale la música de los juegos', src),
      testing && Date.now() < testing ? light('off', 'Mira la tele: está probando un vídeo. Tarda hasta medio minuto.') : x ? light(x.ok ? '' : 'bad', (x.ok ? 'YouTube funcionó ' : 'YouTube falló ') + ago(x.at) + ' en ' + device(x.ua) + (x.ok ? '.' : '. ' + (WHY[x.code] || 'Error ' + x.code) + '.')) : light('off', 'Aún no se ha puesto ningún vídeo desde que arrancó el servidor.'),
      h('button.main', { type: 'button', onclick: function (e) { started = Date.now() - 500; run(e.currentTarget, function () { return api('POST', '/probartele').then(function (m) { testing = Date.now() + 50000; return m; }); }); } }, 'Probar YouTube en la tele'), h('p.help', null, 'Con Sofarra abierto en la tele, en la sala de espera, y el sonido activado con OK. No hace falta ninguna clave de YouTube.'),
      l.length ? h('details', null, h('summary', null, 'Ver los detalles'), l.map(function (f) { return h('div.rowb', null, h('div', null, h('b', null, (f.ok ? 'Bien' : 'Mal') + ', ' + ago(f.at) + ', sala ' + f.room), h('p', null, device(f.ua) + (f.ok ? '' : ': ' + (WHY[f.code] || f.code))), h('p.help', null, f.log.join(' · ')), h('p.help', null, f.ua))); })) : null);
  }
  var testing = 0, started = 0;
  function nube() {
    var C = S.cloud, id = field({ id: 'cid', placeholder: 'client_id' }), sec = h('input', { id: 'csec', type: 'password', autocomplete: 'off', placeholder: 'client_secret' }), go = function (m, ok) { return function (b) { run(b, function () { return api('POST', '/nube', m); }, ok); }; };
    if (C.on) { clearTimeout(poll); poll = setTimeout(function () { if (S && at === 'musica' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) run(null, function () { return api('GET', ''); }); }, 4000); }
    return h('section', null, h('h2', null, 'SoundCloud'), h('p', null, 'Busca allí las canciones de la lista de Sofarra y las guarda como repuesto de YouTube. Suenan en el reproductor de SoundCloud. De muchas de las famosas solo hay un adelanto de medio minuto, que para adivinar sobra.'),
      C.key ? [h('div.up', null, h('i', { style: { width: C.done / C.total * 100 + '%' } })), h('p.gapt', { role: 'status' }, (C.on ? 'Buscando: ' : '') + num(C.done) + ' de ' + num(C.total) + ' miradas, ' + num(C.found) + ' encontradas.'), C.error ? light('bad', C.error) : null, h('div.row.wrap', null, C.on ? h('button', { type: 'button', onclick: function (e) { go({ stop: true })(e.currentTarget); } }, 'Parar') : C.done < C.total ? h('button.main', { type: 'button', onclick: function (e) { go({}, 'Buscando')(e.currentTarget); } }, C.done ? 'Seguir buscando' : 'Buscar las canciones') : null, sure('Quitar SoundCloud', go({ drop: true }, 'Quitado'), '.plain'))]
        : h('form', form(function (b) { go({ id: id.value, secret: sec.value }, 'Claves comprobadas: buscando')(b); }), h('label', { htmlFor: 'cid' }, 'Claves de tu aplicación de SoundCloud'), h('div.row.stack', null, id, sec, h('button.main', { type: 'submit' }, 'Guardar y buscar')), h('p.help', null, 'Se sacan en soundcloud.com/you/apps, creando una aplicación. Puede que SoundCloud te pida una cuenta de pago para darlas. Se quedan en tu servidor.')));
  }

  // ---------- canciones de fondo ----------
  var hearing = null, sample = new Audio(), openAt = null; sample.onended = function () { hearing = null; if (at === 'ambiente') draw(); };
  function listen(x) { var same = hearing === x; hearing = same ? null : x; sample.pause(); SFX.unlock(); SFX.music(null); if (!same) { if (x[0] === 't') SFX.music(x.slice(2)); else { var f = S.ambient.filter(function (a) { return 'f:' + a.name === x; })[0]; sample.src = f.url; sample.volume = 0.6; sample.play().catch(function () { hearing = null; TP.toast('Ese archivo no se puede escuchar aquí'); draw(); }); } } draw(); }
  function hush() { if (hearing) { hearing = null; sample.pause(); SFX.music(null); } }
  function ambiente() {
    var bar = h('i'), pick = h('input', { type: 'file', accept: '.mp3,.m4a,.ogg,.wav', multiple: true, hidden: true, onchange: function () { send(pick.files, bar, add, 'ambiente'); } }), add = h('button.main', { type: 'button', onclick: function () { pick.click(); } }, 'Subir canciones');
    function label(x) { return x[0] === 't' ? S.house[x.slice(2)] || x : x.slice(2).replace(/\.\w+$/, ''); }
    function ear(x) { return h('button', { type: 'button', 'aria-label': (hearing === x ? 'Parar ' : 'Escuchar ') + label(x), onclick: function () { listen(x); } }, hearing === x ? 'Parar' : 'Escuchar'); }
    function put(place, m, b, ok) { run(b, function () { return api('POST', '/ambiente', Object.assign({ place: place }, m)); }, ok); }
    /** Un momento: qué suena ahora y, abierto, la lista para marcar una o varias. */
    function row(place, name, help) {
      var c = S.score[place], l = c && c.list || [], v = c && c.vol || 1, open = openAt === place, now = !c ? 'La de siempre' : c.off ? 'En silencio' : l.map(label).join(', ');
      var all = Object.keys(S.house).map(function (k) { return 't:' + k; }), mine = S.ambient.map(function (f) { return 'f:' + f.name; }), tick = function (x) { return h('li', null, h('label.check', null, h('input', { type: 'checkbox', checked: l.indexOf(x) >= 0, onchange: function (e) { var n = l.filter(function (y) { return y !== x; }); if (e.target.checked) n.push(x); put(place, { list: n, vol: v }, e.target); } }), h('span', null, label(x))), ear(x)); };
      return h('div.amb' + (open ? '.open' : ''), null, h('div.rowb', null, h('div', null, h('b', null, name), help ? h('p', null, help) : null, h('p.help', null, now)), h('button', { type: 'button', 'aria-expanded': String(open), onclick: function () { openAt = open ? null : place; draw(); } }, open ? 'Cerrar' : 'Cambiar')),
        open ? h('div.ambx', null, h('div.row.wrap', null, h('button' + (!c ? '.main' : ''), { type: 'button', onclick: function (e) { put(place, {}, e.currentTarget, 'Vuelve la de siempre'); } }, 'La de siempre'), h('button' + (c && c.off ? '.main' : ''), { type: 'button', onclick: function (e) { put(place, { off: true }, e.currentTarget, 'Sin música'); } }, 'En silencio')),
          h('h3', null, 'Tus canciones'), mine.length ? h('ul.list', null, mine.map(tick)) : h('p.help', null, 'Sube alguna arriba y aparecerá aquí.'), h('h3', null, 'De la casa'), h('ul.list', null, all.map(tick)), h('p.help', null, 'Si marcas varias, se van turnando.'),
          l.some(function (x) { return x[0] === 'f'; }) ? [h('label', { htmlFor: 'vol' }, 'Volumen de las tuyas'), h('input', { id: 'vol', type: 'range', min: 0.2, max: 1.5, step: 0.1, value: v, onchange: function (e) { put(place, { list: l, vol: Number(e.target.value) }, e.target, 'Guardado'); } })] : null) : null);
    }
    var games = S.games.filter(function (g) { return S.deaf.indexOf(g.id) < 0; }).map(function (g) { return { title: g.name, id: g.id, on: S.score['g:' + g.id] ? 0 : 1 }; }).sort(function (a, b) { return a.on - b.on || a.title.localeCompare(b.title, 'es'); });
    return [h('section', null, h('h2', null, 'Tus canciones'), h('p', null, 'Súbelas una vez y úsalas donde quieras. En MP3, M4A, OGG o WAV.'), pick, add, h('div.up', { hidden: true }, bar),
      S.ambient.length ? h('ul.list', null, S.ambient.map(function (f) { return h('li', null, h('span', null, f.name), h('div.row', null, ear('f:' + f.name), sure('Quitar', function (b) { hush(); run(b, function () { return api('DELETE', '/ambiente?nombre=' + encodeURIComponent(f.name)); }, 'Quitada'); }))); })) : h('p.help', null, 'Todavía no hay ninguna.'), h('p.help', null, 'Sofarra es un negocio: sube solo música que tengas permiso para usar.')),
      h('section', null, h('h2', null, 'Qué suena en cada momento'), h('p', null, 'El cambio llega a las teles al instante.'), Object.keys(S.places).map(function (k) { return row(k, S.places[k][0], S.places[k][1]); })),
      h('section', null, h('h2', null, 'Juego por juego'), h('p', null, 'Cada uno trae su canción. La que pongas aquí manda sobre la de «Todos los juegos».'), TP.sift(games, function (g) { return h('li.ambg', null, row('g:' + g.id, g.title)); }, 'list wide'), h('p.help', null, 'Faltan los de Música, «Las doce uvas» y los que van de contar o recordar: en esos hay que oír otra cosa.'))];
  }

  // ---------- piezas ----------
  var money = function (c) { return (c / 100).toLocaleString('es', { minimumFractionDigits: c % 100 ? 2 : 0 }) + ' €'; }, writing = null, metric = 'visit', faq = null, mine = null;
  function num(n) { return n.toLocaleString('es', { useGrouping: 'always' }); }
  function date(t) { return new Date(t).toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' }); }
  function ago(t) { var m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'ahora' : m < 60 ? 'hace ' + m + ' min' : m < 1440 ? 'hace ' + Math.round(m / 60) + ' h' : m < 2880 ? 'ayer' : 'hace ' + Math.round(m / 1440) + ' días'; }
  function size(b) { return b > 1e9 ? (b / 1e9).toFixed(1).replace('.', ',') + ' GB' : Math.round(b / 1e6) + ' MB'; }
  /** Un botón que pide un segundo toque antes de hacer algo que no tiene vuelta. */
  function sure(label, go, cls, ask) { var t; return h('button' + (cls || ''), { type: 'button', onclick: function (e) { var b = e.currentTarget; if (!t) { b.textContent = ask || '¿Seguro?'; b.classList.add('ask'); t = setTimeout(function () { t = null; b.textContent = label; b.classList.remove('ask'); }, 4000); return; } clearTimeout(t); t = null; b.textContent = label; b.classList.remove('ask'); go(b); } }, label); }
  function light(kind, text, more) { return h('p.state' + (kind ? '.' + kind : ''), null, h('i'), h('span', null, text), more || null); }
  function stat(n, t, sub) { return h('div', null, h('b', null, n), h('span', null, t), sub ? h('small', null, sub) : null); }
  function go(id) { return function () { location.hash = id; }; }
  function sw(on, label, turn, off) { return h('button.sw' + (on ? '.on' : ''), { type: 'button', role: 'switch', 'aria-checked': String(!!on), 'aria-label': label, disabled: !!off, onclick: function (e) { var b = e.currentTarget, v = b.getAttribute('aria-checked') !== 'true'; b.setAttribute('aria-checked', String(v)); b.classList.toggle('on', v); turn(v); } }, h('i')); }
  function labelled(id, text, el, help) { return [h('label', { htmlFor: id }, text), el, help ? h('p.help', null, help) : null]; }

  // ---------- resumen ----------
  var METRICS = { visit: ['Páginas vistas', 'visit', num], game: ['Partidas', 'game', num], cents: ['Cobrado', 'cents', money] };
  /** Treinta días en columnas, de una sola medida cada vez. Al pasar o al llegar con el teclado, el dato. */
  function chart() {
    var M = METRICS[metric], l = S.shop.days, small = innerWidth < 640, W = small ? 360 : 720, H = 220, L = small ? 44 : 52, B = 26, top = 10, max = Math.max.apply(null, l.map(function (d) { return d[M[1]]; }).concat([metric === 'cents' ? 400 : 4])), pow = Math.pow(10, Math.floor(Math.log(max / 4) / Math.LN10)), step = [1, 2, 2.5, 5, 10].map(function (x) { return x * pow; }).filter(function (x) { return x * 4 >= max && (metric !== 'cents' ? x % 1 === 0 : true); })[0] || pow * 10, high = step * 4, w = (W - L) / l.length, bar = Math.min(18, w - 4), Y = function (v) { return top + (H - B - top) * (1 - v / high); };
    var g = TP.svg('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': M[0] + ' por día en los últimos 30 días' }), tip = h('div.tip', { hidden: true }), box = h('div.plot', null, g, tip);
    [0, 1, 2, 3, 4].forEach(function (i) { g.appendChild(TP.svg('line', { x1: L, x2: W, y1: Y(i * step), y2: Y(i * step), 'class': i ? 'gl' : 'gl base' })); var t = TP.svg('text', { x: L - 8, y: Y(i * step) + 4, 'text-anchor': 'end' }); t.textContent = M[2](i * step); g.appendChild(t); });
    l.forEach(function (d, i) {
      var v = d[M[1]], x = L + i * w + (w - bar) / 2, y = Y(v), hgt = H - B - y, r = Math.min(4, hgt), when = new Date(d.day + 'T12:00:00').toLocaleDateString('es', { day: 'numeric', month: 'short' });
      var mark = TP.svg('path', { d: v ? 'M' + x + ' ' + (H - B) + 'V' + (y + r) + 'q0 ' + -r + ' ' + r + ' ' + -r + 'h' + (bar - 2 * r) + 'q' + r + ' 0 ' + r + ' ' + r + 'V' + (H - B) + 'z' : '', 'class': 'col' }), hit = TP.svg('rect', { x: L + i * w, y: top, width: w, height: H - B - top, fill: 'transparent', tabindex: 0, 'aria-label': when + ': ' + M[2](v) });
      function show() { fill(tip, h('b', null, M[2](v)), h('span', null, when)); tip.hidden = false; tip.style.left = Math.max(8, Math.min(92, (L + i * w + w / 2) / W * 100)) + '%'; tip.style.top = y / H * 100 + '%'; mark.setAttribute('class', 'col hot'); } function hide() { tip.hidden = true; mark.setAttribute('class', 'col'); }
      ['pointerenter', 'focus'].forEach(function (e) { hit.addEventListener(e, show); }); ['pointerleave', 'blur'].forEach(function (e) { hit.addEventListener(e, hide); }); g.appendChild(mark); g.appendChild(hit);
      if ((l.length - 1 - i) % (small ? 14 : 7) === 0) { var t = TP.svg('text', { x: L + i * w + w / 2, y: H - 6, 'text-anchor': i === l.length - 1 ? 'end' : 'middle' }); t.textContent = when; g.appendChild(t); }
    });
    return h('section', null, h('div.head', null, h('h2', null, 'Últimos 30 días'), h('div.seg', { role: 'group', 'aria-label': 'Qué se ve' }, Object.keys(METRICS).map(function (k) { return h('button' + (k === metric ? '.on' : ''), { type: 'button', 'aria-pressed': String(k === metric), onclick: function () { metric = k; draw(); } }, METRICS[k][0]); }))), box,
      h('details', null, h('summary', null, 'Ver los números'), h('div.scroll', null, h('table', null, h('thead', null, h('tr', null, ['Día', 'Páginas', 'Teles', 'Partidas', 'Ventas', 'Cobrado'].map(function (t) { return h('th', { scope: 'col' }, t); }))), h('tbody', null, l.slice().reverse().map(function (d) { return h('tr', null, [new Date(d.day + 'T12:00:00').toLocaleDateString('es', { day: 'numeric', month: 'short' }), num(d.visit), num(d.room), num(d.game), num(d.sale), money(d.cents)].map(function (t) { return h('td', null, t); })); }))))), h('p.help', null, 'Sin cookies y sin saber de quién.'));
  }
  function alerts() {
    var B = S.shop, l = [], n = S.news, d = S.box.disk;
    if (B.all.owed) l.push(['bad', B.all.owed === 1 ? 'Hay una devolución que Stripe no hizo.' : 'Hay ' + B.all.owed + ' devoluciones que Stripe no hizo.', 'ventas']);
    if (B.on && B.pin) l.push(['bad', 'Hay un PIN para abrir salas: quien compre no podrá jugar.', 'salas']);
    if (n.state === 'error') l.push(['bad', 'La actualización ha fallado: ' + n.error, 'sistema']); if (n.state === 'wait') l.push(['wait', 'Hay una versión nueva esperando a que nadie juegue.', 'sistema']);
    if (S.status.state === 'error' || S.status.state === 'key') l.push(['bad', 'El presentador no tiene voz: ' + (S.status.error || 'falta la clave de ElevenLabs') + '.', 'presentador']);
    if (d && d.free < 5e8) l.push(['bad', 'Queda poco disco: ' + size(d.free) + '.', 'sistema']);
    if (!B.want) l.push(['off', B.missing.length ? 'La venta está cerrada. Falta ' + B.missing.join(', ') + '.' : 'La venta está cerrada, pero ya está todo listo para abrirla.', 'planes']); else if (!B.on) l.push(['bad', 'La venta no funciona: falta ' + B.missing.join(', ') + '.', 'planes']); else if (B.test) l.push(['wait', 'La venta está en pruebas: Stripe no cobra de verdad.', 'planes']);
    return h('section', null, h('h2', null, 'Pendiente'), l.length ? l.map(function (x) { return light(x[0], x[1], h('button', { type: 'button', onclick: go(x[2]) }, 'Ver')); }) : light('', 'Todo en orden.'));
  }
  function resumen() {
    var B = S.shop, people = S.rooms.reduce(function (n, r) { return n + r.players.filter(function (p) { return p.on; }).length; }, 0), top = Object.keys(B.plays).map(function (k) { return [S.games.filter(function (g) { return g.id === k; })[0], B.plays[k]]; }).filter(function (x) { return x[0]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 8), max = top[0] ? top[0][1] : 1;
    return [h('div.tiles', null, h('button', { type: 'button', onclick: go('salas') }, h('span', null, 'Jugando ahora'), h('b', null, num(people)), h('small', null, S.rooms.length === 1 ? 'en 1 sala' : 'en ' + S.rooms.length + ' salas')), h('button', { type: 'button', onclick: go('ventas') }, h('span', null, 'Cobrado'), h('b', null, money(B.month.cents)), h('small', null, B.month.n === 1 ? '1 venta en 30 días' : num(B.month.n) + ' ventas en 30 días')), h('button', { type: 'button', onclick: go('juegos') }, h('span', null, 'Partidas'), h('b', null, num(B.sum.game || 0)), h('small', null, 'en 30 días')), h('button', { type: 'button', onclick: go('web') }, h('span', null, 'Páginas vistas'), h('b', null, num(B.sum.visit || 0)), h('small', null, 'en 30 días'))),
      alerts(), chart(),
      h('section', null, h('h2', null, 'Lo más jugado'), top.length ? h('ol.rank', null, top.map(function (x) { return h('li', null, h('span', null, x[0].name), h('i', null, h('u', { style: { width: Math.max(2, x[1] / max * 100) + '%' } })), h('b', null, num(x[1]))); })) : h('p.help', null, 'Se empieza a contar desde esta versión.')),
      h('section', null, h('h2', null, 'Lo último que se ha tocado'), S.box.acts.length ? h('ul.list', null, S.box.acts.slice(0, 12).map(function (a) { return h('li', null, h('span', { title: a.what }, a.what), h('small', null, ago(a.at))); })) : h('p.help', null, 'Aquí se apunta cada cambio que hagas.'))];
  }

  // ---------- salas ----------
  function salas() {
    var all = field({ id: 'ta', maxLength: 140, autocapitalize: 'sentences', placeholder: 'En diez minutos actualizamos. Acabad esa partida.' });
    function send(code, text, b) { run(b, function () { return api('POST', '/sala', { do: 'aviso', code: code, text: text }); }, 'Mensaje enviado'); }
    return [h('section', null, h('div.head', null, h('h2', null, S.rooms.length ? S.rooms.length === 1 ? 'Una sala abierta' : S.rooms.length + ' salas abiertas' : 'No hay salas abiertas'), h('button', { type: 'button', onclick: function (e) { run(e.currentTarget, function () { return api('GET', ''); }); } }, 'Actualizar')),
      S.rooms.map(function (r) { var on = r.players.filter(function (p) { return p.on; }).length; return h('div.rowb', null, h('b.code', null, r.code), h('div', null, h('b', null, r.game ? 'Jugando a ' + r.game : 'Eligiendo juego'), h('p', null, (on === 1 ? '1 persona' : on + ' personas') + (r.tv ? '' : ', sin tele') + ', abierta ' + ago(r.since) + (r.games ? ', ' + (r.games === 1 ? '1 partida' : r.games + ' partidas') : '') + (r.pass ? ', con ' + r.pass : '')), h('p.help', null, r.players.map(function (p) { return p.name; }).join(', '))), sure('Cerrar la sala', function (b) { run(b, function () { return api('POST', '/sala', { do: 'cerrar', code: r.code }); }, 'Sala cerrada'); })); }),
      S.rooms.length ? h('form', form(function (b) { send('', all.value, b); }), labelled('ta', 'Mensaje para todas las teles y móviles', h('div.row', null, all, h('button.main', { type: 'submit' }, 'Enviar')))) : h('p.help', null, 'Cuando alguien abra Sofarra en una tele, aparecerá aquí.')), rooms()];
  }

  // ---------- ventas ----------
  var shown = '', state2 = 'Todos';
  function ventas() {
    var B = S.shop, note = field({ id: 'gn', placeholder: 'Para quién es', maxLength: 80, autocapitalize: 'sentences' }), kind = h('select', { id: 'gk', 'aria-label': 'Tipo de pase' }, B.plans.map(function (p) { return h('option', { value: p.id }, p.name); })), full = B.sum.checkout ? Math.round((B.sum.sale || 0) / B.sum.checkout * 100) + ' %' : '–';
    var st = h('select', { 'aria-label': 'Estado', onchange: function () { state2 = st.value; draw(); } }, ['Todos', 'En uso', 'Sin estrenar', 'Terminado', 'Devuelto', 'Anulado'].map(function (x) { return h('option', { value: x }, x); })); st.value = state2;
    var l = B.sales.filter(function (x) { return state2 === 'Todos' || x.state === state2; }).map(function (x) { return Object.assign({ title: [x.code, x.email, x.note, x.name].join(' ') }, x); });
    function act(m, ok) { return function (b) { run(b, function () { return api('POST', '/pase', m); }, ok); }; }
    function one(x) {
      var open = shown === x.code, days = field({ id: 'dd', inputMode: 'numeric', value: '7', maxLength: 3, style: { maxWidth: '90px' } }), back = field({ id: 'db', inputMode: 'decimal', value: String(x.can / 100).replace('.', ','), style: { maxWidth: '110px' } });
      return h('li.sold', null, h('button.line', { type: 'button', 'aria-expanded': String(open), onclick: function () { shown = open ? '' : x.code; draw(); } }, h('span.sale', null, h('b', null, x.code), x.name + ', ' + (x.gift ? 'regalo' + (x.note ? ' para ' + x.note : '') : money(x.cents) + ', ' + x.email)), h('span.end', null, h('em.' + x.state.split(' ')[0].toLowerCase(), null, x.state), h('small', null, date(x.paid)))),
        open ? h('div.deal', null, h('p', null, (x.from ? 'Estrenado el ' + date(x.from) + '. ' + (x.state === 'En uso' ? 'Vale hasta el ' : 'Valía hasta el ') + date(x.until) + '.' : 'Sin estrenar: el tiempo empieza a contar cuando se use.') + (x.back ? ' Devueltos ' + money(x.back) + '.' : '')),
          x.owed ? h('button.main', { type: 'button', onclick: function (e) { run(e.currentTarget, function () { return api('POST', '/devolver', { code: x.code }); }, 'Dinero devuelto'); } }, 'Reintentar la devolución') : null,
          x.state === 'Devuelto' ? null : h('div.row.wrap', null, h('label', { htmlFor: 'dd' }, 'Alargar días'), days, h('button', { type: 'button', onclick: function (e) { act({ code: x.code, do: 'alargar', days: Number(days.value) }, 'Pase alargado')(e.currentTarget); } }, 'Alargar')),
          x.can ? h('div.row.wrap', null, h('label', { htmlFor: 'db' }, 'Devolver €'), back, sure('Devolver el dinero', function (b) { act({ code: x.code, do: 'devolver', cents: Math.round(Number(back.value.replace(',', '.')) * 100) }, 'Dinero devuelto')(b); }, '', '¿Devolverlo?')) : null,
          x.state === 'Anulado' ? h('button', { type: 'button', onclick: function (e) { act({ code: x.code, do: 'recuperar' }, 'El pase vuelve a valer')(e.currentTarget); } }, 'Recuperar el pase') : x.state === 'Devuelto' ? null : sure('Anular el pase', act({ code: x.code, do: 'anular' }, 'Pase anulado'), '', '¿Anularlo sin devolver nada?')) : null);
    }
    return [h('section', null, h('h2', null, 'Cómo va'), h('div.stats', null, stat(num(B.month.n), 'ventas en 30 días'), stat(money(B.month.cents), 'cobrado en 30 días'), stat(money(B.all.cents), 'cobrado en total'), stat(num(B.all.live), 'pases en uso'), stat(full, 'acaba de pagar'), stat(num(B.sum.up || 0), 'pasan de Fiesta a Casa')), h('p.help', null, 'Lo cobrado descuenta las devoluciones, pero no las comisiones de Stripe.')),
      h('section', null, h('div.head', null, h('h2', null, 'Pases'), h('a.btn', { href: '/api/ajustes/ventas', download: '' }, 'Descargar para la gestoría')), h('div.row', null, st), l.length ? TP.sift(l, one, 'list.tall') : h('p.help', null, B.sales.length ? 'Ninguno con ese estado.' : 'Todavía no hay ninguno.')),
      h('section', null, h('h2', null, 'Regalar un pase'), h('p', null, 'Para sorteos, prensa o quien haya tenido un problema.'), h('form', form(function (b) { run(b, function () { return api('POST', '/regalo', { kind: kind.value, note: note.value }).then(function (m) { shown = m.shop.sales[0].code; state2 = 'Todos'; return m; }); }, 'Pase creado: es el primero de la lista'); }), h('div.row.stack', null, note, kind, h('button.main', { type: 'submit' }, 'Crear'))))];
  }

  // ---------- planes ----------
  function planes() {
    var B = S.shop, o = B.owner, own = {}, price = {}, key = field({ id: 'sk', type: 'password', placeholder: B.hasKey ? 'Guardada. Escribe otra para cambiarla' : 'sk_live_… o rk_live_…' }), pu = field({ id: 'pu', value: B.pina.url || '', placeholder: 'https://…', maxLength: 200 }), pn = field({ id: 'pn', value: B.pina.note || '', placeholder: 'Con el código SOFARRA, un 10 % menos', maxLength: 140 });
    return [h('section', null, h('h2', null, 'Venta'), h('p', null, B.on ? 'La venta está abierta.' : 'Con la venta cerrada, todos los juegos son gratis.'),
      light(B.on ? B.test ? 'wait' : '' : 'off', B.on ? B.test ? 'Abierta en pruebas: Stripe no cobra de verdad.' : 'Abierta. El juego gratis de hoy es ' + B.daily + '.' : B.missing.length ? 'Falta ' + B.missing.join(', ') + '.' : 'Todo listo para abrir.'),
      B.on && !B.hook ? light('wait', 'Stripe no avisa al momento. Se comprueba cada cinco minutos y al volver de pagar.') : null,
      h('p.gapt', null, B.want ? sure('Cerrar la venta', function (b) { run(b, function () { return api('POST', '/tienda', { on: false }); }, 'Venta cerrada'); }) : h('button.main', { type: 'button', disabled: B.missing.length > 0, onclick: function (e) { run(e.currentTarget, function () { return api('POST', '/tienda', { on: true }); }, 'Venta abierta'); } }, 'Abrir la venta'))),
      h('section', null, h('h2', null, 'Precios'), h('form', form(function (b) { var v = {}; Object.keys(price).forEach(function (k) { v[k] = price[k].value; }); run(b, function () { return api('POST', '/tienda', { prices: v }); }, 'Precios cambiados'); }), B.plans.map(function (p) { price[p.id] = field({ id: 'p' + p.id, inputMode: 'decimal', value: String(p.cents / 100).replace('.', ','), style: { maxWidth: '130px' } }); return h('div.row.cash', null, h('label', { htmlFor: 'p' + p.id }, p.name), price[p.id], '€'); }), h('p.help', null, 'Con IVA incluido. Quien ya compró conserva lo suyo.'), h('p.gapt', null, h('button.main', { type: 'submit' }, 'Guardar los precios')))),
      h('section', null, h('h2', null, 'Stripe'), h('form', form(function (b) { if (key.value.trim()) run(b, function () { return api('POST', '/tienda', { key: key.value }); }, 'Clave comprobada y guardada'); }), h('label', { htmlFor: 'sk' }, 'Clave secreta'), h('div.row', null, key, h('button.main', { type: 'submit' }, 'Guardar')), h('p.help', null, 'Está en Stripe, en Desarrolladores → Claves de API. Empieza con la de pruebas (sk_test_). Antes, escribe en «Salas» la dirección pública: el aviso de pagos se configura solo.'))),
      h('section', null, h('h2', null, 'Quién vende'), h('p', null, 'Sale en el aviso legal y en las condiciones. La ley obliga a ponerlo.'),
        h('form', form(function (b) { var v = {}; Object.keys(own).forEach(function (k) { v[k] = own[k].value; }); run(b, function () { return api('POST', '/tienda', { owner: v }); }, 'Guardado'); }), [['name', 'Nombre o razón social'], ['nif', 'NIF'], ['address', 'Dirección completa'], ['email', 'Correo de contacto']].map(function (x) { own[x[0]] = field({ id: 'o' + x[0], value: o[x[0]] || '', maxLength: 200 }); return labelled('o' + x[0], x[1], own[x[0]]); }), h('p.gapt', null, h('button.main', { type: 'submit' }, 'Guardar')))),
      h('section', null, h('h2', null, 'Haz Piña'), h('p', null, B.pina.url ? 'Se anuncia en la web, en Locales y a quien se queda fuera de una sala llena.' : 'Escribe su dirección y Sofarra la recomendará a quien traiga un grupo grande.'), B.pina.url ? h('div.stats', null, stat(B.sum.pina || 0, 'se han ido a Haz Piña'), stat(B.sum.depina || 0, 'han venido de allí')) : null,
        h('form', form(function (b) { run(b, function () { return api('POST', '/tienda', { pina: { url: pu.value, note: pn.value } }); }, pu.value.trim() ? 'Guardado: ya se anuncia' : 'Guardado: no se anuncia'); }), labelled('pu', 'Dirección de la web', pu), labelled('pn', 'Oferta para quien va desde aquí (opcional)', pn, 'La oferta solo es un texto: el descuento créalo antes en Haz Piña. Sin dirección, no sale en ningún sitio.'), h('p.gapt', null, h('button.main', { type: 'submit' }, 'Guardar'))))];
  }

  // ---------- web ----------
  function web() {
    var els = {}, groups = [['Aviso', ['note', 'noteUrl']], ['Portada', ['h1', 'lead', 'cta', 'endT', 'endL']], ['Planes', ['plansT', 'plansL']], ['Locales', ['barsT', 'barsL']], ['Google', ['seoT', 'seoD']], ['Redes', ['insta', 'tiktok']]], list = faq || S.site.faq || null;
    function values() { var v = {}; Object.keys(els).forEach(function (k) { v[k] = els[k].value; }); if (list) v.faq = list; return v; }
    function save2(b) { run(b, function () { return api('POST', '/textos', values()).then(function (m) { faq = null; return m; }); }, 'Publicado en la web'); }
    /** Se guarda lo escrito antes de repintar, para no perderlo. */
    function redo(l) { S.site = Object.assign({}, values(), { faq: S.site.faq }); faq = l; draw(); }
    function button() { return h('p.gapt', null, h('button.main', { type: 'submit' }, 'Publicar los cambios')); }
    return h('form', form(save2), h('p.links', null, [['/', 'Portada'], ['/planes', 'Planes'], ['/locales', 'Locales'], ['/ayuda', 'Ayuda'], ['/temporada', 'Temporada'], ['/legal/aviso', 'Aviso legal']].map(function (x) { return h('a', { href: x[0], target: '_blank' }, x[1]); })),
      groups.map(function (g) { return h('section', null, h('h2', null, g[0]), g[1].map(function (k) { var t = S.texts[k], el = els[k] = t[2] > 120 && !/Url|insta|tiktok/.test(k) ? h('textarea', { id: 'w' + k, rows: 3, maxLength: t[2] }) : field({ id: 'w' + k, maxLength: t[2], autocapitalize: 'sentences', spellcheck: true }); el.value = S.site[k] || t[1]; return labelled('w' + k, t[0], el, t[3]); }), button()); }),
      h('section', null, h('h2', null, 'Preguntas frecuentes'), list ? [list.map(function (x, i) { var q = field({ value: x[0], maxLength: 200, 'aria-label': 'Pregunta ' + (i + 1), autocapitalize: 'sentences', oninput: function () { x[0] = q.value; } }), a = h('textarea', { rows: 3, maxLength: 1200, 'aria-label': 'Respuesta ' + (i + 1), oninput: function () { x[1] = a.value; } }); a.value = x[1]; return h('div.qa', null, h('div.row', null, q, h('button', { type: 'button', onclick: function () { redo(list.filter(function (y) { return y !== x; })); } }, 'Quitar')), a); }), h('div.row.wrap', null, h('button', { type: 'button', onclick: function () { redo(list.concat([['', '']])); } }, 'Añadir una pregunta'), sure('Volver a las de serie', function (b) { list = []; save2(b); })), button()]
        : [h('p', null, 'Ahora salen las de serie, que se ponen al día solas con los precios y los plazos.'), h('button', { type: 'button', onclick: function (e) { var b = e.currentTarget; b.disabled = true; fetch('/ayuda').then(function (r) { return r.text(); }).then(function (t) { var d = new DOMParser().parseFromString(t, 'text/html'); redo(Array.prototype.map.call(d.querySelectorAll('.faq details'), function (x) { return [x.querySelector('summary').textContent, x.querySelector('p').textContent]; }).slice(0, 10)); }).catch(function () { b.disabled = false; TP.toast('No se han podido leer.'); }); } }, 'Escribir las mías')]));
  }

  // ---------- blog ----------
  function press() {
    var w = writing, list = h('section', null, h('div.head', null, h('h2', null, 'Artículos'), h('button.main', { type: 'button', onclick: function () { writing = {}; draw(); window.scrollTo(0, 0); } }, 'Escribir uno')), h('ul.list.tall', null, S.posts.map(function (p) { return h('li', null, h('span', { title: p.title }, p.title), h('small', null, p.draft ? 'Borrador' : date(p.date + 'T12:00:00')), p.draft ? null : h('a.btn', { href: '/blog/' + p.slug, target: '_blank' }, 'Ver'), h('button', { type: 'button', onclick: function () { writing = p; draw(); window.scrollTo(0, 0); } }, 'Editar'), sure('Quitar', function (b) { run(b, function () { return api('DELETE', '/articulo?slug=' + p.slug); }, 'Quitado'); })); })));
    if (!w) return list;
    var t = field({ id: 'bt', value: w.title || '', maxLength: 120, autocapitalize: 'sentences', spellcheck: true }), s = field({ id: 'bs', value: w.sum || '', maxLength: 200, autocapitalize: 'sentences', spellcheck: true }), x = h('textarea', { id: 'bx', rows: 18, spellcheck: true }), d = field({ id: 'bd', type: 'date', value: w.date || new Date().toLocaleDateString('sv') }), ic = h('select', { id: 'bi' }, S.games.map(function (g) { return h('option', { value: g.id }, g.name); })), see = h('div.see', { hidden: true }); x.value = (w.text || '').trim(); ic.value = S.games.some(function (g) { return g.id === w.icon; }) ? w.icon : 'boggle';
    function put(draft) { return function (b) { run(b, function () { return api('POST', '/articulo', { slug: w.slug, title: t.value, sum: s.value, text: x.value, date: d.value, icon: ic.value, draft: draft }).then(function (m) { writing = null; return m; }); }, draft ? 'Borrador guardado' : 'Publicado'); }; }
    return [h('section', null, h('div.head', null, h('h2', null, w.slug ? 'Editar el artículo' : 'Artículo nuevo'), h('button', { type: 'button', onclick: function () { writing = null; draw(); } }, 'Volver')),
      h('form', form(put(false)), labelled('bt', 'Título', t), labelled('bs', 'Resumen', s, 'Sale en la lista y en Google.'), labelled('bx', 'Texto', x, 'Deja una línea en blanco entre párrafos. «## » para un título, «- » para una lista, **negrita** y [enlace](/juegos/sumo).'), h('div.two', null, h('div', null, labelled('bd', 'Fecha', d)), h('div', null, labelled('bi', 'Dibujo', ic))),
        h('div.row.wrap.gapt', null, h('button.main', { type: 'submit' }, w.slug && !w.draft ? 'Guardar los cambios' : 'Publicar'), h('button', { type: 'button', onclick: function (e) { put(true)(e.currentTarget); } }, w.slug && !w.draft ? 'Retirar a borrador' : 'Guardar como borrador'), h('button', { type: 'button', onclick: function (e) { run(e.currentTarget, function () { return api('POST', '/vista', { text: x.value }).then(function (m) { see.innerHTML = m.html; see.insertBefore(h('h1', null, t.value || 'Sin título'), see.firstChild); see.hidden = false; }); }); } }, 'Vista previa')), see)), list];
  }

  // ---------- juegos ----------
  var tag = '';
  function juegos() {
    var P = S.shop.plays, tags = S.games.reduce(function (l, g) { if (l.indexOf(g.tag) < 0) l.push(g.tag); return l; }, []), off = S.games.filter(function (g) { return g.off; }).length, free = S.games.filter(function (g) { return g.free && !g.off; }).length, wait;
    function put() { clearTimeout(wait); wait = setTimeout(function () { api('POST', '/juegos', { off: S.games.filter(function (g) { return g.off; }).map(function (g) { return g.id; }), free: S.games.filter(function (g) { return g.free; }).map(function (g) { return g.id; }) }).then(function (m) { S = m; TP.toast('Guardado'); if (at === 'juegos') draw(); }).catch(function (e) { if (e.status === 401) return; TP.toast(e.message); api('GET', '').then(function (m) { S = m; draw(); }); }); }, 700); }
    var sel = h('select', { 'aria-label': 'Categoría', onchange: function () { tag = sel.value; draw(); } }, h('option', { value: '' }, 'Todas las categorías'), tags.map(function (t) { return h('option', { value: t }, t); })); sel.value = tag;
    var l = S.games.filter(function (g) { return !tag || g.tag === tag; }).map(function (g) { return Object.assign({ title: g.name + ' ' + g.tag, of: g }, g); });
    return h('section', null, h('h2', null, 'Juegos'), h('p', null, 'Hay ' + (S.games.length - off) + ' puestos y ' + free + ' son gratis. Lo que retires desaparece de la web, de la tele y de los móviles al momento.'), h('div.row', null, sel),
      TP.sift(l, function (g) { return h('li.gm', null, h('span', null, h('b', null, g.name), h('small', null, g.tag + (g.season ? ', de temporada' : '') + (g.clip ? ', con videoclips' : ''))), h('b.n', null, num(P[g.id] || 0)), sw(g.free, g.name + ' es gratis', function (v) { g.of.free = v; put(); }, g.clip || g.season), sw(!g.off, g.name + ' está puesto', function (v) { g.of.off = !v; put(); })); }, 'list.tall', 200, h('div.gh', { 'aria-hidden': 'true' }, h('span', null, 'Juego'), h('b', null, 'Partidas'), h('b', null, 'Gratis'), h('b', null, 'Puesto'))),
      h('p.help', null, 'Los de videoclips son gratis siempre: por los vídeos de YouTube no se puede cobrar. Los de temporada entran en los pases.'));
  }

  // ---------- contenido ----------
  function contenido() {
    return Object.keys(S.words).map(function (k) {
      var w = S.words[k], t = h('textarea', { id: 'c' + k, rows: 8, spellcheck: true, placeholder: w.sample }), only = h('input', { type: 'checkbox', checked: w.only }); t.value = mine && mine[k] !== undefined ? mine[k] : w.text; t.oninput = function () { (mine = mine || {})[k] = t.value; };
      return h('section', null, h('h2', null, w.name), h('p', null, w.help + ' ' + (w.n ? 'Tienes ' + w.n + ' propias.' : 'Todavía no tienes ninguna propia.')),
        h('form', form(function (b) { run(b, function () { return api('POST', '/cartas', { key: k, text: t.value, only: only.checked }).then(function (m) { if (mine) delete mine[k]; return m; }); }, 'Guardado: ya salen en las partidas'); }), labelled('c' + k, 'Una por línea', t, 'Por ejemplo: ' + w.sample + '. Añade «| peques» si vale para niños.'), h('label.check', null, only, h('span', null, 'Usar solo las mías, si hay bastantes para la partida')), h('p.gapt', null, h('button.main', { type: 'submit' }, 'Guardar'))));
    });
  }

  // ---------- sistema ----------
  /** Tras reiniciar, espera a que vuelva y recarga. */
  function again(text) {
    clearTimeout(poll); document.body.className = 'fuera'; fill(page, h('section.enter', null, h('h2', null, text), h('p', null, 'Tarda menos de un minuto. Esta página vuelve sola.'))); var n = 0, down = false;
    (function look() { poll = setTimeout(function () { fetch('/salud', { cache: 'no-store' }).then(function (r) { if (!r.ok) throw 0; if (down || n > 8) location.reload(); else throw 1; }).catch(function (e) { if (e !== 1) down = true; n++; look(); }); }, 1500); })();
  }
  function reboot(b, where, text) { run(b, function () { return api('POST', where, {}).then(function (m) { if (m.again) again(text); }); }); }
  function sistema() {
    var n = S.news, x = S.box, t = { off: ['off', 'Aquí no se actualiza sola.'], ok: ['', 'Al día.'], wait: ['wait', 'Hay una versión nueva. Se pondrá cuando nadie esté jugando.'], get: ['wait', 'Bajando y probando la versión nueva. En un par de minutos, recarga esta página.'], error: ['bad', n.error] }[n.state], hours = Math.floor(x.up / 3600);
    var file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: function () { var f = file.files[0]; if (!f) return; f.text().then(function (s) { try { JSON.parse(s); } catch (e) { return TP.toast('Ese archivo no es una copia.'); } run(pick, function () { return api('POST', '/restaurar', s, true); }, 'Copia restaurada'); }); } }), pick = sure('Restaurar una copia', function () { file.click(); }, '', '¿Cambiar lo de ahora?');
    return [h('section', null, h('h2', null, 'Actualizaciones'), h('p', null, 'La aplicación mira GitHub cada cinco minutos y se pone al día sola, sin cortar ninguna partida.'), light(t[0], t[1] + (n.sha ? ' Tienes puesta la ' + n.sha + '.' : '') + (n.at ? ' Mirado ' + ago(n.at) + '.' : '')),
      n.state === 'off' ? null : [h('div.row.wrap.gapt', null, h('button.main', { type: 'button', onclick: function (e) { run(e.currentTarget, function () { return api('POST', '/actualizar', {}); }); } }, 'Buscar ahora'), sure('Forzar la actualización', function (b) { run(b, function () { return api('POST', '/forzar', {}).then(function (m) { if (m.news.state === 'get') again('Actualizando'); else return m; }); }); }, '', '¿Cortar las partidas?'), n.prev !== null && n.prev !== undefined ? sure('Volver a la anterior', function (b) { reboot(b, '/volver', 'Volviendo a la versión anterior'); }) : null, sure('Reiniciar', function (b) { reboot(b, '/reiniciar', 'Reiniciando'); }, '', '¿Cortar las partidas?')), h('p.help', null, 'Forzar no espera a que acaben de jugar. Si una versión sale mal, vuelve a la anterior: no se pondrá otra vez hasta que haya una más nueva.')]),
      h('section', null, h('h2', null, 'Servidor'), h('div.stats', null, stat(hours > 48 ? Math.floor(hours / 24) + ' días' : hours ? hours + ' h' : Math.floor(x.up / 60) + ' min', 'en marcha'), stat(size(x.memory), 'de memoria', 'de ' + size(x.ram)), x.disk ? stat(size(x.disk.free), 'libres en el disco', 'de ' + size(x.disk.total)) : null),
        h('h3', null, 'Últimos fallos'), x.faults.length ? h('ul.list', null, x.faults.map(function (f) { return h('li', null, h('span.sale', null, f.text), h('small', null, ago(f.at))); })) : h('p.help', null, 'Ninguno desde que arrancó.')),
      h('section', null, h('h2', null, 'Copia de seguridad'), h('p', null, 'Ventas, precios, textos, juegos, contenido y blog. No lleva la contraseña, ni las claves, ni los archivos de música. Tiene correos de clientes: guárdala en un sitio seguro.'), h('div.row.wrap', null, h('a.btn.main', { href: '/api/ajustes/copia', download: '' }, 'Descargar la copia'), pick, file), h('p.help', null, 'Al restaurar se cambian los textos, juegos y precios. De los pases, solo se añaden los que falten.')),
      secret(), h('section', null, h('h2', null, 'Actividad'), h('ul.list', null, x.acts.map(function (a) { return h('li', null, h('span', { title: a.what }, a.what), h('small', null, ago(a.at))); })))];
  }

  // ---------- contraseña ----------
  function secret() {
    var old = field({ id: 'old', type: 'password', autocomplete: 'current-password' }), pass = field({ id: 'new', type: 'password', autocomplete: 'new-password' });
    return h('section', null, h('h2', null, 'Contraseña'), h('p', null, 'Al cambiarla se cierra la sesión en los demás aparatos.'),
      h('form', form(function (b) { run(b, function () { return api('POST', '/clave', { old: old.value, pass: pass.value }).then(function () { old.value = pass.value = ''; }); }, 'Contraseña cambiada'); }), h('label', { htmlFor: 'old' }, 'La de ahora'), old, h('label', { htmlFor: 'new' }, 'La nueva'), pass, h('p.help', null, 'Ocho caracteres como mínimo.'), h('p', { style: { marginTop: '18px' } }, h('button.main', { type: 'submit' }, 'Cambiar contraseña'))));
  }

  var PAGES = [['resumen', 'Resumen', resumen], ['salas', 'Salas', salas], ['ventas', 'Ventas', ventas], ['planes', 'Planes y precios', planes], ['web', 'Página web', web], ['blog', 'Blog', press], ['juegos', 'Juegos', juegos], ['contenido', 'Contenido', contenido], ['musica', 'Música', function () { return [reels(), music(), nube()]; }], ['ambiente', 'Canciones de fondo', ambiente], ['presentador', 'Presentador', speaker], ['sistema', 'Sistema', sistema]];
  function draw() {
    if (!S) return; clearTimeout(poll); var id = location.hash.slice(1), P = PAGES.filter(function (x) { return x[0] === id; })[0] || PAGES[0], same = at === P[0], y = same ? window.scrollY : 0, box = document.querySelector('.list.tall'), inner = same && box ? box.scrollTop : 0; at = P[0]; document.title = P[1] + ' · Sofarra'; document.body.className = 'dentro';
    fill(nav, h('a', { href: '/', target: '_blank' }, 'Ver la web'), h('a', { href: '/tv', target: '_blank' }, 'Abrir la tele'), h('a', { href: '#', onclick: function (e) { e.preventDefault(); api('POST', '/salir', {}).then(function () { S = null; enter(false); }); } }, 'Salir'));
    fill(page, h('nav.side', { 'aria-label': 'Secciones' }, PAGES.map(function (x) { return h('a' + (x === P ? '.on' : ''), { href: '#' + x[0], 'aria-current': x === P ? 'page' : null }, x[1], x[0] === 'salas' && S.rooms.length ? h('em', null, S.rooms.length) : x[0] === 'ventas' && S.shop.all.owed ? h('em', null, S.shop.all.owed) : null); })), h('div.desk', null, h('h1', null, P[1]), P[2]()));
    var on = page.querySelector('.side .on'); if (on && on.scrollIntoView && innerWidth < 900) on.parentNode.scrollLeft = on.offsetLeft - 20; window.scrollTo(0, y); box = document.querySelector('.list.tall'); if (box && inner) box.scrollTop = inner; if (at === 'presentador') watch();
  }
  addEventListener('hashchange', function () { TP.sought(''); draw(); if (at === 'resumen' || at === 'salas') api('GET', '').then(function (m) { S = m; draw(); }).catch(function () {}); });
  /** Las salas y el resumen se ponen al día solos si nadie está escribiendo ni leyendo un dato. */
  setInterval(function () { if (!S || document.hidden || at !== 'resumen' && at !== 'salas' || document.querySelector('.ask, details[open], .tip:not([hidden])')) return; var a = document.activeElement; if (a && a !== document.body) return; api('GET', '').then(function (m) { S = m; draw(); }).catch(function () {}); }, 15000);
  /** Mientras la voz se prepara, solo se repinta su línea: nadie pierde lo que está escribiendo. */
  function watch() {
    if (S.status.state !== 'start' && S.status.state !== 'download') return;
    poll = setTimeout(function () { api('GET', '').then(function (m) { S.status = m.status; var e = document.getElementById('state'); if (m.status.state === 'ready' || m.status.state === 'error') { var a = document.activeElement; if (a && a.tagName === 'INPUT' && a.type !== 'radio') { e.parentNode.replaceChild(state(), e); return; } return draw(); } e.parentNode.replaceChild(state(), e); watch(); }).catch(function () { if (S) watch(); }); }, 1500);
  }
  api('GET', '').then(function (m) { S = m; draw(); }).catch(function (e) { if (e.status !== 401) fill(page, h('section.enter', null, h('h2', null, 'Administración'), h('p', null, e.message))); });
})();
