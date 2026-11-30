/**
 * Cluster — дошка розслідувань
 * ---------------------------------------------------------------
 *  • рендер 10 карток-доказів і стікерів;
 *  • динамічні SVG-нитки між картками (перераховуються при ресайзі);
 *  • підсвічування зв'язків при наведенні / фокусі;
 *  • фільтри за роками та векторами атак;
 *  • позначка «РОЗКРИТО» для справ, де пройдено тест.
 */
(function () {
  'use strict';

  var DATA = window.CLUSTER_DATA;
  if (!DATA) return;

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var SOLVED_KEY = 'cluster:solved';

  var grid = document.getElementById('board-grid');
  var surface = document.getElementById('board-surface');
  var svg = document.getElementById('threads');
  var yearsBox = document.getElementById('filter-years');
  var vectorsBox = document.getElementById('filter-vectors');
  var countEl = document.getElementById('filter-count');
  var resetBtn = document.getElementById('filter-reset');

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* «Живий» безлад: нахил і зсув кожної картки */
  var LAYOUT = [
    { rot: -3.2, dx: 4, dy: 6 },   { rot: 2.4, dx: -6, dy: 22 }, { rot: -1.4, dx: 8, dy: -4 },
    { rot: 3.6, dx: -4, dy: 14 },  { rot: -2.6, dx: 2, dy: -8 }, { rot: 1.2, dx: 6, dy: 18 },
    { rot: -3.8, dx: -8, dy: 4 },  { rot: 2.8, dx: 4, dy: -6 },  { rot: -1, dx: -2, dy: 16 },
    { rot: 3.1, dx: 6, dy: 2 },    { rot: -2.2, dx: 0, dy: 10 }, { rot: 1.8, dx: -6, dy: -2 }
  ];
  var PIN_COLORS = ['#d7362b', '#e8b923', '#2f7fd6', '#3c9a4a', '#d7362b', '#e07b24'];

  var filters = { period: 'all', vector: 'all' };

  /* ───────── утиліти ───────── */
  function esc(str) {
    return String(str).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pad(n) { return n < 10 ? '0' + n : String(n); }
  function getSolved() {
    try { return JSON.parse(localStorage.getItem(SOLVED_KEY)) || {}; } catch (e) { return {}; }
  }
  function styleVars(i) {
    var l = LAYOUT[i % LAYOUT.length];
    return '--rot:' + l.rot + 'deg;--dx:' + l.dx + 'px;--dy:' + l.dy + 'px;--i:' + i;
  }

  /* ───────── рендер ───────── */
  function cardHTML(c, i, solved) {
    var v = DATA.vectors[c.vector] || { label: c.vector, color: '#b3261e' };
    var score = solved[c.id];
    var solvedStamp = score != null
      ? '<span class="stamp stamp--solved" aria-hidden="true">Розкрито ' + score + '/3</span>'
      : '';
    var solvedSr = score != null ? ' Тест пройдено: ' + score + ' з 3.' : '';

    return (
      '<li class="evidence" data-id="' + c.id + '" data-year="' + c.year + '" data-vector="' + esc(c.vector) + '" style="' + styleVars(i) + '">' +
        '<span class="pin-anchor" data-pin="' + c.id + '"></span>' +
        '<a class="evidence__link" href="case.html?id=' + c.id + '" ' +
          'aria-label="Справа ' + pad(c.id) + ': ' + esc(c.codename) + ' — ' + esc(c.title) + '. ' + c.year + ', ' + esc(c.country) + '. Вектор: ' + esc(v.label) + '.' + solvedSr + '">' +
          '<figure class="evidence__photo">' +
            '<img src="' + esc(c.image) + '" alt="" width="400" height="300" loading="lazy" decoding="async">' +
            '<figcaption class="evidence__no" aria-hidden="true">Доказ №' + pad(c.id) + '</figcaption>' +
          '</figure>' +
          '<div class="evidence__body" aria-hidden="true">' +
            '<p class="evidence__meta"><span>' + c.year + '</span><span>' + esc(c.country) + '</span></p>' +
            '<h2 class="evidence__codename">' + esc(c.codename) + '</h2>' +
            '<p class="evidence__title">' + esc(c.title) + '</p>' +
            '<span class="evidence__tag" style="--tag:' + v.color + '">' + esc(v.label) + '</span>' +
          '</div>' +
          '<span class="stamp" aria-hidden="true">Закрито</span>' +
          solvedStamp +
          '<span class="uv-ink" aria-hidden="true">' + esc(c.uvNote) + '</span>' +
        '</a>' +
      '</li>'
    );
  }

  function introNoteHTML(i) {
    return (
      '<li class="note" style="' + styleVars(i) + '">' +
        '<span class="pin-anchor" data-pin="note-intro"></span>' +
        '<h2>Як читати дошку</h2>' +
        '<ul>' +
          '<li>10 справ — 10 реальних атак</li>' +
          '<li><span class="thread-sample" aria-hidden="true"></span> нитка = спільний почерк</li>' +
          '<li>наведи на доказ — побачиш зв’язки</li>' +
          '<li><kbd>Alt</kbd>+<kbd>U</kbd> — УФ-лампа покаже приховане</li>' +
        '</ul>' +
      '</li>'
    );
  }

  function outroNoteHTML(i) {
    return (
      '<li class="note note--pink note--extra" style="' + styleVars(i) + '">' +
        '<span class="pin-anchor" data-pin="note-outro"></span>' +
        '<h2>Спільне в усіх справах?</h2>' +
        '<p>Не «геніальні хакери», а дрібниці: незмінений пароль, невстановлена латка, відкритий макрос, довірливий дзвінок.</p>' +
      '</li>'
    );
  }

  function render() {
    var solved = getSolved();
    var html = introNoteHTML(0);
    DATA.cases.forEach(function (c, i) { html += cardHTML(c, i + 1, solved); });
    html += outroNoteHTML(DATA.cases.length + 1);
    grid.innerHTML = html;

    if (!reduceMotion) {
      grid.classList.add('is-entering');
      window.setTimeout(function () { grid.classList.remove('is-entering'); }, 1600);
    }
  }

  /* ───────── нитки ───────── */
  function el(name, attrs) {
    var node = document.createElementNS(SVG_NS, name);
    for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) node.setAttribute(k, attrs[k]);
    return node;
  }

  function defs() {
    var d = el('defs', {});
    var f = el('filter', { id: 'thread-blur', x: '-10%', y: '-10%', width: '120%', height: '120%' });
    f.appendChild(el('feGaussianBlur', { stdDeviation: '1.6' }));
    d.appendChild(f);

    PIN_COLORS.forEach(function (color, i) {
      var g = el('radialGradient', { id: 'pin-grad-' + i, cx: '35%', cy: '30%', r: '70%' });
      g.appendChild(el('stop', { offset: '0%', 'stop-color': '#ffffff', 'stop-opacity': '0.85' }));
      g.appendChild(el('stop', { offset: '28%', 'stop-color': color }));
      g.appendChild(el('stop', { offset: '100%', 'stop-color': shade(color, -0.45) }));
      d.appendChild(g);
    });
    return d;
  }

  function shade(hex, amt) {
    var n = parseInt(hex.slice(1), 16);
    var r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    function f(c) { return Math.max(0, Math.min(255, Math.round(c + c * amt))); }
    return '#' + ((1 << 24) + (f(r) << 16) + (f(g) << 8) + f(b)).toString(16).slice(1);
  }

  function anchors() {
    var base = surface.getBoundingClientRect();
    var map = {};
    var nodes = surface.querySelectorAll('[data-pin]');
    Array.prototype.forEach.call(nodes, function (n) {
      var r = n.getBoundingClientRect();
      map[n.getAttribute('data-pin')] = { x: r.left - base.left, y: r.top - base.top };
    });
    return map;
  }

  var firstDraw = true;

  function drawThreads() {
    var w = surface.clientWidth;
    var h = surface.clientHeight;
    svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    svg.setAttribute('width', w);
    svg.setAttribute('height', h);
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    svg.appendChild(defs());

    var pts = anchors();
    var threadsLayer = el('g', { class: 'threads__lines' });
    var pinsLayer = el('g', { class: 'threads__pins' });

    DATA.connections.forEach(function (conn, i) {
      var a = pts[conn[0]], b = pts[conn[1]];
      if (!a || !b) return;
      var dx = b.x - a.x, dy = b.y - a.y;
      var dist = Math.sqrt(dx * dx + dy * dy);
      // провисання нитки під власною вагою
      var sag = Math.min(90, 18 + dist * 0.12);
      var mx = (a.x + b.x) / 2;
      var my = (a.y + b.y) / 2 + sag;
      var d = 'M' + a.x.toFixed(1) + ' ' + a.y.toFixed(1) + ' Q' + mx.toFixed(1) + ' ' + my.toFixed(1) + ' ' + b.x.toFixed(1) + ' ' + b.y.toFixed(1);

      var g = el('g', { class: 'thread', 'data-from': conn[0], 'data-to': conn[1], style: '--i:' + i });
      var shadow = el('path', { class: 'thread__shadow', d: d, transform: 'translate(2 5)', pathLength: '1' });
      var line = el('path', { class: 'thread__line', d: d, pathLength: '1' });
      var hi = el('path', { class: 'thread__hi', d: d, pathLength: '1' });
      g.appendChild(shadow); g.appendChild(line); g.appendChild(hi);
      threadsLayer.appendChild(g);

      // підпис у найнижчій точці кривої (t = 0.5)
      var lx = 0.25 * a.x + 0.5 * mx + 0.25 * b.x;
      var ly = 0.25 * a.y + 0.5 * my + 0.25 * b.y;
      var label = el('g', { class: 'thread-label', 'data-for': i, transform: 'translate(' + lx.toFixed(1) + ' ' + ly.toFixed(1) + ')' });
      var text = el('text', { 'text-anchor': 'middle', 'dominant-baseline': 'central', y: '0' });
      text.textContent = conn[2];
      var rect = el('rect', { rx: '2' });
      label.appendChild(rect);
      label.appendChild(text);
      g.appendChild(label); // підпис належить нитці — підсвічується разом із нею
    });

    Object.keys(pts).forEach(function (key, i) {
      var p = pts[key];
      var colorIdx = isNaN(Number(key)) ? 1 : (Number(key) % PIN_COLORS.length);
      var pin = el('g', { class: 'pin-head', transform: 'translate(' + p.x.toFixed(1) + ' ' + p.y.toFixed(1) + ')' });
      pin.appendChild(el('ellipse', { cx: '3', cy: '6', rx: '6', ry: '3', fill: 'rgba(0,0,0,.35)' }));
      pin.appendChild(el('circle', { r: '8', fill: 'url(#pin-grad-' + colorIdx + ')' }));
      pin.appendChild(el('circle', { r: '2.4', cx: '-2.4', cy: '-2.6', fill: 'rgba(255,255,255,.75)' }));
      pinsLayer.appendChild(pin);
    });

    svg.appendChild(threadsLayer);
    svg.appendChild(pinsLayer);

    // розміри підкладок під підписи (після вставки в DOM)
    Array.prototype.forEach.call(svg.querySelectorAll('.thread-label'), function (lbl) {
      var t = lbl.querySelector('text');
      var bb;
      try { bb = t.getBBox(); } catch (e) { return; }
      var r = lbl.querySelector('rect');
      r.setAttribute('x', (bb.x - 7).toFixed(1));
      r.setAttribute('y', (bb.y - 4).toFixed(1));
      r.setAttribute('width', (bb.width + 14).toFixed(1));
      r.setAttribute('height', (bb.height + 8).toFixed(1));
    });

    if (firstDraw && !reduceMotion) {
      svg.classList.add('is-drawing');
      window.setTimeout(function () { svg.classList.remove('is-drawing'); }, 2600);
    }
    firstDraw = false;
    applyThreadDim();
    if (activeId != null) highlight(activeId);
  }

  var scheduled = 0;
  var ready = false;
  function scheduleDraw() {
    if (!ready || scheduled) return;
    scheduled = window.requestAnimationFrame(function () {
      scheduled = 0;
      drawThreads();
    });
  }

  /* ───────── підсвічування зв'язків ───────── */
  var activeId = null;

  function highlight(id) {
    activeId = id;
    surface.classList.add('has-focus');
    var linked = {};
    Array.prototype.forEach.call(svg.querySelectorAll('.thread'), function (t) {
      var from = t.getAttribute('data-from'), to = t.getAttribute('data-to');
      var on = from === String(id) || to === String(id);
      t.classList.toggle('is-active', on);
      if (on) { linked[from] = true; linked[to] = true; }
    });
    Array.prototype.forEach.call(grid.querySelectorAll('.evidence'), function (card) {
      var cid = card.getAttribute('data-id');
      card.classList.toggle('is-focus', cid === String(id));
      card.classList.toggle('is-linked', !!linked[cid] && cid !== String(id));
    });
  }

  function clearHighlight() {
    activeId = null;
    surface.classList.remove('has-focus');
    Array.prototype.forEach.call(svg.querySelectorAll('.thread.is-active'), function (t) { t.classList.remove('is-active'); });
    Array.prototype.forEach.call(grid.querySelectorAll('.is-focus, .is-linked'), function (c) {
      c.classList.remove('is-focus', 'is-linked');
    });
  }

  grid.addEventListener('pointerover', function (e) {
    var card = e.target.closest('.evidence');
    if (card && card.getAttribute('data-id') !== String(activeId)) highlight(card.getAttribute('data-id'));
  });
  grid.addEventListener('pointerleave', clearHighlight);
  grid.addEventListener('focusin', function (e) {
    var card = e.target.closest('.evidence');
    if (card) highlight(card.getAttribute('data-id'));
  });
  grid.addEventListener('focusout', function (e) {
    if (!grid.contains(e.relatedTarget)) clearHighlight();
  });

  /* ───────── фільтри ───────── */
  function chip(label, pressed, attrs, dot) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip';
    b.setAttribute('aria-pressed', String(pressed));
    for (var k in attrs) b.setAttribute(k, attrs[k]);
    if (dot) {
      var s = document.createElement('span');
      s.className = 'chip__dot';
      s.style.setProperty('--dot', dot);
      s.setAttribute('aria-hidden', 'true');
      b.appendChild(s);
    }
    b.appendChild(document.createTextNode(label));
    return b;
  }

  function renderFilters() {
    DATA.periods.forEach(function (p) {
      yearsBox.appendChild(chip(p.label, p.id === filters.period, { 'data-period': p.id }));
    });

    var used = {};
    DATA.cases.forEach(function (c) { used[c.vector] = true; });
    vectorsBox.appendChild(chip('Усі', true, { 'data-vector': 'all' }));
    Object.keys(DATA.vectors).forEach(function (key) {
      if (!used[key]) return;
      vectorsBox.appendChild(chip(DATA.vectors[key].label, false, { 'data-vector': key }, DATA.vectors[key].color));
    });

    yearsBox.addEventListener('click', function (e) {
      var b = e.target.closest('[data-period]');
      if (!b) return;
      filters.period = b.getAttribute('data-period');
      applyFilters();
    });
    vectorsBox.addEventListener('click', function (e) {
      var b = e.target.closest('[data-vector]');
      if (!b) return;
      var v = b.getAttribute('data-vector');
      filters.vector = filters.vector === v ? 'all' : v;
      applyFilters();
    });
    resetBtn.addEventListener('click', function () {
      filters.period = 'all';
      filters.vector = 'all';
      applyFilters();
    });
  }

  function matches(card) {
    var period = DATA.periods.filter(function (p) { return p.id === filters.period; })[0] || DATA.periods[0];
    var year = Number(card.getAttribute('data-year'));
    var okYear = year >= period.from && year <= period.to;
    var okVector = filters.vector === 'all' || card.getAttribute('data-vector') === filters.vector;
    return okYear && okVector;
  }

  function applyThreadDim() {
    var dimmed = {};
    Array.prototype.forEach.call(grid.querySelectorAll('.evidence.is-dimmed'), function (c) {
      dimmed[c.getAttribute('data-id')] = true;
    });
    Array.prototype.forEach.call(svg.querySelectorAll('.thread'), function (t) {
      t.classList.toggle('is-dim', !!(dimmed[t.getAttribute('data-from')] || dimmed[t.getAttribute('data-to')]));
    });
  }

  function applyFilters() {
    Array.prototype.forEach.call(yearsBox.querySelectorAll('[data-period]'), function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-period') === filters.period));
    });
    Array.prototype.forEach.call(vectorsBox.querySelectorAll('[data-vector]'), function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-vector') === filters.vector));
    });

    var shown = 0;
    var cards = grid.querySelectorAll('.evidence');
    Array.prototype.forEach.call(cards, function (card) {
      var ok = matches(card);
      card.classList.toggle('is-dimmed', !ok);
      if (ok) shown++;
    });
    applyThreadDim();

    var total = cards.length;
    countEl.textContent = shown === total
      ? 'Усі ' + total + ' справ на дошці'
      : 'Відповідає фільтру: ' + shown + ' з ' + total;
    resetBtn.disabled = filters.period === 'all' && filters.vector === 'all';
  }

  /* ───────── статистика під дошкою ───────── */
  function renderStats() {
    var box = document.getElementById('legend');
    if (!box) return;
    var solved = getSolved();
    var solvedCount = Object.keys(solved).length;
    var years = DATA.cases.map(function (c) { return c.year; });
    var items = [
      [DATA.cases.length, 'реальних кіберінцидентів з ' + Math.min.apply(null, years) + ' по ' + Math.max.apply(null, years) + ' рік'],
      [DATA.connections.length, 'червоних ниток — спільні інструменти, угруповання та помилки'],
      [solvedCount + '/' + DATA.cases.length, solvedCount ? 'справ розкрито вами — так тримати, слідчий' : 'справ розкрито вами. Відкрийте будь-яку і пройдіть тест']
    ];
    box.innerHTML = items.map(function (it) {
      return '<div class="legend__item"><p class="legend__num">' + it[0] + '</p><p class="legend__text">' + esc(it[1]) + '</p></div>';
    }).join('');
  }

  /* ───────── старт ───────── */
  render();
  renderFilters();
  applyFilters();
  renderStats();

  function start() {
    ready = true;
    drawThreads();
  }
  // Нитки натягуємо, коли картки «приземлилися» після анімації появи
  if (reduceMotion) start();
  else window.setTimeout(start, 1300);

  if ('ResizeObserver' in window) {
    new ResizeObserver(scheduleDraw).observe(surface);
  } else {
    window.addEventListener('resize', scheduleDraw);
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(scheduleDraw);
  window.addEventListener('load', scheduleDraw);
})();
