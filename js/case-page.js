/**
 * Cluster — сторінка розслідування (case.html?id=1..10)
 * ---------------------------------------------------------------
 *  • паспорт справи з фото-доказом;
 *  • інтерактивна хронологія (розгортання подій);
 *  • покрокова реконструкція атаки з автопрогравачем;
 *  • висновки слідства;
 *  • міні-квіз на 3 питання з результатом-штампом;
 *  • пов'язані справи та навігація ← →.
 */
(function () {
  'use strict';

  var DATA = window.CLUSTER_DATA;
  var root = document.getElementById('case-root');
  if (!DATA || !root) return;

  var SOLVED_KEY = 'cluster:solved';
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];

  /* ───────── утиліти ───────── */
  function esc(str) {
    return String(str).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pad(n) { return n < 10 ? '0' + n : String(n); }
  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
  function announce(text) {
    var s = document.getElementById('sr-status');
    if (!s) return;
    s.textContent = '';
    window.setTimeout(function () { s.textContent = text; }, 40);
  }
  function getSolved() {
    try { return JSON.parse(localStorage.getItem(SOLVED_KEY)) || {}; } catch (e) { return {}; }
  }
  function saveScore(id, score) {
    try {
      var s = getSolved();
      s[id] = Math.max(score, s[id] || 0);
      localStorage.setItem(SOLVED_KEY, JSON.stringify(s));
    } catch (e) { /* сховище недоступне — не критично */ }
  }

  function sheetTitle(i, id, text) {
    return '<h2 class="sheet__title" id="' + id + '"><span class="sheet__no" aria-hidden="true">' + ROMAN[i] + '</span>' + esc(text) + '</h2>';
  }

  /* ───────── визначаємо справу ───────── */
  var params = new URLSearchParams(window.location.search);
  var id = Number(params.get('id'));
  var c = DATA.getCase(id);

  if (!c) { renderNotFound(); return; }

  var idx = DATA.cases.indexOf(c);
  var prev = DATA.cases[(idx - 1 + DATA.cases.length) % DATA.cases.length];
  var next = DATA.cases[(idx + 1) % DATA.cases.length];
  var vector = DATA.vectors[c.vector] || { label: c.vector, color: '#b3261e' };

  document.title = 'Справа №' + pad(c.id) + ' · ' + c.codename + ' — Cluster';
  var crumb = document.getElementById('crumb-current');
  if (crumb) crumb.textContent = 'Справа №' + pad(c.id) + ' · ' + c.codename;
  var metaDesc = $('meta[name="description"]');
  if (metaDesc) metaDesc.setAttribute('content', c.summary);

  render();
  initTimeline();
  initReconstruction();
  initQuiz();
  initReveal();
  initKeys();

  /* ───────── рендер ───────── */
  function render() {
    root.innerHTML =
      '<article class="dossier__folder" aria-labelledby="case-title">' +
        heroHTML() +
        passportHTML() +
        timelineHTML() +
        reconHTML() +
        lessonsHTML() +
        quizHTML() +
        relatedHTML() +
        pagerHTML() +
      '</article>';
    root.setAttribute('aria-busy', 'false');
  }

  function heroHTML() {
    var sections = [
      ['passport', 'Паспорт'], ['timeline', 'Хронологія'], ['reconstruction', 'Реконструкція'],
      ['lessons', 'Висновки'], ['quiz', 'Тест']
    ];
    return (
      '<header class="case-hero">' +
        '<p class="case-hero__tab">Справа № ' + pad(c.id) + ' / ' + pad(DATA.cases.length) + '</p>' +
        '<div class="case-hero__stamps" aria-hidden="true">' +
          '<span class="stamp stamp--big">Закрито</span>' +
          '<span class="stamp stamp--blue">Цілком таємно</span>' +
        '</div>' +
        '<p class="case-hero__code" aria-hidden="true">' + esc(c.codename) + '</p>' +
        '<h1 class="case-hero__title" id="case-title"><span class="sr-only">Справа ' + esc(c.codename) + ': </span>' + esc(c.title) + '</h1>' +
        '<ul class="case-hero__meta" aria-label="Коротко">' +
          '<li>' + esc(c.date) + '</li>' +
          '<li>' + esc(c.country) + '</li>' +
          '<li><span class="vector-tag" style="--tag:' + vector.color + '">' + esc(vector.label) + '</span></li>' +
        '</ul>' +
        '<p class="case-hero__lead">' + esc(c.summary) + '</p>' +
        '<nav class="case-toc" aria-label="Розділи справи"><ol>' +
          sections.map(function (s, i) {
            return '<li><a href="#' + s[0] + '"><span aria-hidden="true">' + ROMAN[i] + '.</span> ' + s[1] + '</a></li>';
          }).join('') +
        '</ol></nav>' +
      '</header>'
    );
  }

  function passportHTML() {
    var rows = [
      ['Кодова назва', c.codename],
      ['Дата', c.date],
      ['Ціль', c.target],
      ['Країна', c.country],
      ['Вектор атаки', vector.label],
      ['Атрибуція', c.attribution],
      ['Масштаб', c.scale],
      ['Збитки', c.damage],
      ['Статус', c.status || 'Справу закрито · матеріали розсекречено']
    ];
    return (
      '<section class="sheet reveal" id="passport" aria-labelledby="h-passport">' +
        sheetTitle(0, 'h-passport', 'Паспорт справи') +
        '<div class="passport">' +
          '<figure class="passport__photo">' +
            '<span class="paperclip" aria-hidden="true"></span>' +
            '<div class="passport__img">' +
              '<img src="' + esc(c.image) + '" alt="' + esc(c.imageAlt) + '" width="800" height="600" decoding="async">' +
              '<span class="uv-ink" aria-hidden="true">' + esc(c.uvNote) + '</span>' +
            '</div>' +
            '<figcaption>Доказ №' + pad(c.id) + '</figcaption>' +
            '<p class="passport__sticky" aria-label="Нотатка слідчого">' + esc(c.sticky) + '</p>' +
          '</figure>' +
          '<dl class="passport__fields">' +
            rows.map(function (r) {
              return '<div class="passport__row"><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>';
            }).join('') +
          '</dl>' +
        '</div>' +
      '</section>'
    );
  }

  function timelineHTML() {
    return (
      '<section class="sheet reveal" id="timeline" aria-labelledby="h-timeline">' +
        '<div class="sheet__head">' +
          sheetTitle(1, 'h-timeline', 'Хронологія подій') +
          '<button type="button" class="btn btn--ghost" id="tl-toggle-all" aria-pressed="false">Розгорнути все</button>' +
        '</div>' +
        '<ol class="timeline" style="--count:' + c.timeline.length + '">' +
          c.timeline.map(function (t, i) {
            var pid = 'tl-panel-' + i;
            return (
              '<li class="timeline__item' + (i === 0 ? ' is-open' : '') + '" style="--i:' + i + '">' +
                '<span class="timeline__dot" aria-hidden="true"></span>' +
                '<h3 class="timeline__heading">' +
                  '<button type="button" class="timeline__toggle" aria-expanded="' + (i === 0) + '" aria-controls="' + pid + '">' +
                    '<span class="timeline__date">' + esc(t.date) + '</span>' +
                    '<span class="timeline__title">' + esc(t.title) + '</span>' +
                    '<span class="timeline__chev" aria-hidden="true"></span>' +
                  '</button>' +
                '</h3>' +
                '<div class="timeline__panel" id="' + pid + '"><div class="timeline__inner"><p>' + esc(t.text) + '</p></div></div>' +
              '</li>'
            );
          }).join('') +
        '</ol>' +
      '</section>'
    );
  }

  function reconHTML() {
    var n = c.reconstruction.length;
    return (
      '<section class="sheet sheet--dark reveal" id="reconstruction" aria-labelledby="h-recon">' +
        '<div class="sheet__head">' +
          sheetTitle(2, 'h-recon', 'Реконструкція атаки') +
          '<div class="recon__controls">' +
            '<button type="button" class="btn btn--icon" id="recon-prev" aria-label="Попередній крок">←</button>' +
            '<button type="button" class="btn btn--play" id="recon-play"><span aria-hidden="true">▶</span> <span class="recon__play-label">Відтворити атаку</span></button>' +
            '<button type="button" class="btn btn--icon" id="recon-next" aria-label="Наступний крок">→</button>' +
          '</div>' +
        '</div>' +
        '<p class="recon__counter" id="recon-counter" aria-live="polite">Ланцюжок із ' + n + ' кроків. Натисніть «Відтворити» або оберіть крок.</p>' +
        '<div class="recon__progress" aria-hidden="true"><span id="recon-bar"></span></div>' +
        '<ol class="recon" style="--n:' + n + '">' +
          c.reconstruction.map(function (s, i) {
            return (
              '<li class="recon__step" data-step="' + i + '">' +
                '<button type="button" class="recon__card" aria-describedby="recon-text-' + i + '">' +
                  '<span class="recon__num" aria-hidden="true">' + pad(i + 1) + '</span>' +
                  '<span class="recon__title"><span class="sr-only">Крок ' + (i + 1) + ': </span>' + esc(s.title) + '</span>' +
                  '<span class="recon__text" id="recon-text-' + i + '">' + esc(s.text) + '</span>' +
                '</button>' +
              '</li>'
            );
          }).join('') +
        '</ol>' +
      '</section>'
    );
  }

  function lessonsHTML() {
    var colors = ['yellow', 'pink', 'blue'];
    return (
      '<section class="sheet reveal" id="lessons" aria-labelledby="h-lessons">' +
        sheetTitle(3, 'h-lessons', 'Висновки слідства') +
        '<ul class="lessons">' +
          c.lessons.map(function (l, i) {
            return '<li class="lesson lesson--' + colors[i % 3] + '" style="--i:' + i + '"><span class="lesson__no" aria-hidden="true">#' + (i + 1) + '</span>' + esc(l) + '</li>';
          }).join('') +
        '</ul>' +
      '</section>'
    );
  }

  function quizHTML() {
    return (
      '<section class="sheet reveal" id="quiz" aria-labelledby="h-quiz">' +
        sheetTitle(4, 'h-quiz', 'Перевірка слідчого') +
        '<p class="quiz__intro">Три питання — і справу розкрито. Результат з’явиться на дошці.</p>' +
        '<div class="quiz" id="quiz-box">' +
          c.quiz.map(function (q, qi) {
            return (
              '<fieldset class="quiz__q" data-q="' + qi + '">' +
                '<legend class="quiz__legend"><span class="quiz__qno">Питання ' + (qi + 1) + ' з ' + c.quiz.length + '</span>' + esc(q.q) + '</legend>' +
                '<div class="quiz__options">' +
                  q.options.map(function (o, oi) {
                    return '<button type="button" class="quiz__opt" data-o="' + oi + '"><span class="quiz__letter" aria-hidden="true">' + 'АБВГ'.charAt(oi) + '</span><span class="quiz__text">' + esc(o) + '</span><span class="quiz__mark" aria-hidden="true"></span></button>';
                  }).join('') +
                '</div>' +
                '<p class="quiz__feedback" aria-live="polite"></p>' +
              '</fieldset>'
            );
          }).join('') +
        '</div>' +
        '<div class="quiz__result" id="quiz-result" hidden tabindex="-1"></div>' +
      '</section>'
    );
  }

  function relatedHTML() {
    var rel = [];
    DATA.connections.forEach(function (conn) {
      if (conn[0] === c.id) rel.push([conn[1], conn[2]]);
      else if (conn[1] === c.id) rel.push([conn[0], conn[2]]);
    });
    if (!rel.length) return '';
    return (
      '<section class="sheet sheet--plain reveal" id="related" aria-labelledby="h-related">' +
        '<h2 class="sheet__title" id="h-related"><span class="sheet__no" aria-hidden="true">↯</span>Пов’язані справи</h2>' +
        '<ul class="related">' +
          rel.map(function (r) {
            var o = DATA.getCase(r[0]);
            return (
              '<li><a class="related__card" href="case.html?id=' + o.id + '">' +
                '<span class="related__thread">' + esc(r[1]) + '</span>' +
                '<span class="related__code">' + esc(o.codename) + '</span>' +
                '<span class="related__title">' + esc(o.title) + ' · ' + o.year + '</span>' +
              '</a></li>'
            );
          }).join('') +
        '</ul>' +
      '</section>'
    );
  }

  function pagerHTML() {
    return (
      '<nav class="case-pager" aria-label="Інші справи">' +
        '<a class="case-pager__link" href="case.html?id=' + prev.id + '" rel="prev">' +
          '<span class="case-pager__dir">← Попередня</span><span class="case-pager__code">' + esc(prev.codename) + '</span></a>' +
        '<a class="case-pager__board" href="index.html">На дошку</a>' +
        '<a class="case-pager__link case-pager__link--next" href="case.html?id=' + next.id + '" rel="next">' +
          '<span class="case-pager__dir">Наступна →</span><span class="case-pager__code">' + esc(next.codename) + '</span></a>' +
      '</nav>'
    );
  }

  function renderNotFound() {
    document.title = 'Справу не знайдено — Cluster';
    root.innerHTML =
      '<article class="dossier__folder">' +
        '<header class="case-hero case-hero--empty">' +
          '<p class="case-hero__tab">Справа № ??</p>' +
          '<div class="case-hero__stamps" aria-hidden="true"><span class="stamp stamp--big">Не знайдено</span></div>' +
          '<h1 class="case-hero__title">Такої справи в архіві немає</h1>' +
          '<p class="case-hero__lead">Можливо, посилання пошкоджене. В архіві ' + DATA.cases.length + ' справ — оберіть будь-яку на дошці.</p>' +
          '<p><a class="btn btn--play" href="index.html">← Повернутися до дошки</a></p>' +
        '</header>' +
      '</article>';
    root.setAttribute('aria-busy', 'false');
  }

  /* ───────── хронологія ───────── */
  function initTimeline() {
    var items = $$('.timeline__item');
    var all = $('#tl-toggle-all');

    function setOpen(item, open) {
      item.classList.toggle('is-open', open);
      $('.timeline__toggle', item).setAttribute('aria-expanded', String(open));
    }
    function syncAll() {
      var allOpen = items.every(function (i) { return i.classList.contains('is-open'); });
      all.textContent = allOpen ? 'Згорнути все' : 'Розгорнути все';
      all.setAttribute('aria-pressed', String(allOpen));
    }

    items.forEach(function (item) {
      $('.timeline__toggle', item).addEventListener('click', function () {
        setOpen(item, !item.classList.contains('is-open'));
        syncAll();
      });
    });
    all.addEventListener('click', function () {
      var open = all.getAttribute('aria-pressed') !== 'true';
      items.forEach(function (i) { setOpen(i, open); });
      syncAll();
    });
  }

  /* ───────── реконструкція ───────── */
  function initReconstruction() {
    var steps = $$('.recon__step');
    var playBtn = $('#recon-play');
    var label = $('.recon__play-label', playBtn);
    var counter = $('#recon-counter');
    var bar = $('#recon-bar');
    var current = -1;
    var timer = 0;
    var STEP_MS = 1700;

    function go(i, opts) {
      opts = opts || {};
      current = Math.max(0, Math.min(steps.length - 1, i));
      steps.forEach(function (s, k) {
        s.classList.toggle('is-active', k === current);
        s.classList.toggle('is-done', k < current);
        $('.recon__card', s).setAttribute('aria-current', k === current ? 'step' : 'false');
      });
      bar.style.width = ((current + 1) / steps.length * 100) + '%';
      counter.textContent = 'Крок ' + (current + 1) + ' з ' + steps.length + ': ' + c.reconstruction[current].title;
      if (opts.scroll && !reduceMotion) {
        var r = steps[current].getBoundingClientRect();
        if (r.top < 80 || r.bottom > window.innerHeight - 40) {
          steps[current].scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }
    }

    function stop() {
      window.clearTimeout(timer);
      timer = 0;
      playBtn.classList.remove('is-playing');
      label.textContent = current >= steps.length - 1 ? 'Відтворити ще раз' : 'Продовжити';
      $('[aria-hidden]', playBtn).textContent = '▶';
    }

    function play() {
      if (current >= steps.length - 1) current = -1;
      playBtn.classList.add('is-playing');
      label.textContent = 'Пауза';
      $('[aria-hidden]', playBtn).textContent = '❚❚';
      (function stepLoop() {
        go(current + 1, { scroll: true });
        if (current >= steps.length - 1) {
          timer = window.setTimeout(function () {
            stop();
            announce('Реконструкцію завершено.');
          }, STEP_MS);
          return;
        }
        timer = window.setTimeout(stepLoop, reduceMotion ? STEP_MS * 1.4 : STEP_MS);
      })();
    }

    playBtn.addEventListener('click', function () { timer ? stop() : play(); });
    $('#recon-prev').addEventListener('click', function () { stop(); go(current <= 0 ? 0 : current - 1); });
    $('#recon-next').addEventListener('click', function () { stop(); go(current + 1); });
    steps.forEach(function (s, k) {
      $('.recon__card', s).addEventListener('click', function () { stop(); go(k); });
    });
  }

  /* ───────── квіз ───────── */
  function initQuiz() {
    var box = $('#quiz-box');
    var result = $('#quiz-result');
    var answers = {};

    box.addEventListener('click', function (e) {
      var opt = e.target.closest('.quiz__opt');
      if (!opt || opt.disabled) return;
      var fs = opt.closest('.quiz__q');
      var qi = Number(fs.getAttribute('data-q'));
      var oi = Number(opt.getAttribute('data-o'));
      var q = c.quiz[qi];
      var ok = oi === q.answer;
      answers[qi] = ok;

      $$('.quiz__opt', fs).forEach(function (b) {
        var bi = Number(b.getAttribute('data-o'));
        b.disabled = true;
        b.setAttribute('aria-disabled', 'true');
        if (bi === q.answer) { b.classList.add('is-correct'); $('.quiz__mark', b).textContent = '✓'; }
        if (bi === oi && !ok) { b.classList.add('is-wrong'); $('.quiz__mark', b).textContent = '✗'; }
        if (bi === oi) b.setAttribute('aria-pressed', 'true');
      });
      fs.classList.add(ok ? 'is-right' : 'is-miss');
      $('.quiz__feedback', fs).innerHTML =
        '<strong>' + (ok ? 'Влучно!' : 'Не зовсім.') + '</strong> ' + esc(q.explain);

      if (Object.keys(answers).length === c.quiz.length) finish();
    });

    function finish() {
      var score = 0;
      Object.keys(answers).forEach(function (k) { if (answers[k]) score++; });
      saveScore(c.id, score);

      var verdict = score === 3
        ? { stamp: 'Справу розкрито', rank: 'Старший слідчий', text: 'Бездоганно. Ви бачите почерк зловмисників.' , mod: 'win' }
        : score === 2
          ? { stamp: 'Майже розкрито', rank: 'Слідчий', text: 'Сильний результат — перечитайте одну деталь і спробуйте ще.', mod: 'ok' }
          : { stamp: 'Потрібне перенавчання', rank: 'Стажер', text: 'Поверніться до хронології та реконструкції — відповіді там.', mod: 'fail' };

      result.innerHTML =
        '<div class="quiz__result-inner quiz__result--' + verdict.mod + '">' +
          '<p class="quiz__score"><span class="quiz__score-num">' + score + '</span>/' + c.quiz.length + '</p>' +
          '<div>' +
            '<p class="stamp stamp--result">' + verdict.stamp + '</p>' +
            '<p class="quiz__rank">Звання: <strong>' + verdict.rank + '</strong></p>' +
            '<p class="quiz__verdict">' + verdict.text + '</p>' +
            '<div class="quiz__actions">' +
              '<button type="button" class="btn btn--ghost" id="quiz-retry">Пройти ще раз</button>' +
              '<a class="btn btn--play" href="case.html?id=' + next.id + '">Наступна справа: ' + esc(next.codename) + ' →</a>' +
            '</div>' +
          '</div>' +
        '</div>';
      result.hidden = false;
      window.requestAnimationFrame(function () { result.classList.add('is-shown'); });
      result.focus({ preventScroll: true });
      if (!reduceMotion) result.scrollIntoView({ behavior: 'smooth', block: 'center' });
      announce('Тест завершено. Результат: ' + score + ' з ' + c.quiz.length + '. ' + verdict.stamp + '.');

      $('#quiz-retry').addEventListener('click', reset);
    }

    function reset() {
      answers = {};
      $$('.quiz__q', box).forEach(function (fs) {
        fs.classList.remove('is-right', 'is-miss');
        $('.quiz__feedback', fs).textContent = '';
        $$('.quiz__opt', fs).forEach(function (b) {
          b.disabled = false;
          b.removeAttribute('aria-disabled');
          b.removeAttribute('aria-pressed');
          b.classList.remove('is-correct', 'is-wrong');
          $('.quiz__mark', b).textContent = '';
        });
      });
      result.hidden = true;
      result.classList.remove('is-shown');
      var first = $('.quiz__opt', box);
      if (first) first.focus();
    }
  }

  /* ───────── поява розділів ───────── */
  function initReveal() {
    var els = $$('.reveal');
    if (reduceMotion || !('IntersectionObserver' in window)) {
      els.forEach(function (e) { e.classList.add('is-visible'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          en.target.classList.add('is-visible');
          io.unobserve(en.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.06 });
    els.forEach(function (e) { io.observe(e); });
  }

  /* ───────── клавіші ← → ───────── */
  function initKeys() {
    document.addEventListener('keydown', function (e) {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      var t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      var dlg = document.getElementById('help-dialog');
      if (dlg && dlg.open) return;
      if (e.key === 'ArrowLeft') window.location.href = 'case.html?id=' + prev.id;
      if (e.key === 'ArrowRight') window.location.href = 'case.html?id=' + next.id;
    });
  }
})();
