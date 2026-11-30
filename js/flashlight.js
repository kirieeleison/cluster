/**
 * Cluster — ліхтарик, УФ-лампа та гарячі клавіші
 * ---------------------------------------------------------------
 *  L        — увімкнути / вимкнути ліхтарик (затемнення екрана)
 *  Alt + U  — УФ-лампа: проявляє приховані написи (.uv-ink)
 *  Esc      — увімкнути світло
 *  ?        — довідка з гарячими клавішами
 *
 * Доступність:
 *  • промінь «їде» за фокусом клавіатури (Tab) — нічого не губиться;
 *  • на сенсорних екранах ліхтарик вимкнено за замовчуванням,
 *    а коли увімкнено — промінь іде за пальцем;
 *  • prefers-reduced-motion — без мерехтіння і плавного «доганяння»;
 *  • стани озвучуються через aria-live (#sr-status).
 *
 * Сторінка може попросити автостарт атрибутом
 * <body data-flashlight="auto">. Вибір користувача зберігається.
 */
(function () {
  'use strict';

  var STORAGE_KEY = 'cluster:flashlight';
  var body = document.body;
  var mqCoarse = window.matchMedia('(hover: none), (pointer: coarse)');
  var mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  var layer = null;
  var hint = document.getElementById('fl-hint');
  var status = document.getElementById('sr-status');

  var state = {
    dark: false,
    uv: false,
    darkBeforeUV: false,
    x: window.innerWidth / 2,
    y: window.innerHeight * 0.45,
    tx: window.innerWidth / 2,
    ty: window.innerHeight * 0.45,
    raf: 0,
    lastInput: 'pointer'
  };

  /* ───────── сховище (може бути недоступне — тому try/catch) ───────── */
  function store(value) {
    try { localStorage.setItem(STORAGE_KEY, value); } catch (e) { /* приватний режим */ }
  }
  function load() {
    try { return localStorage.getItem(STORAGE_KEY); } catch (e) { return null; }
  }

  function announce(text) {
    if (!status) return;
    status.textContent = '';
    // невелика пауза, щоб скрінрідер зчитав повторне повідомлення
    window.setTimeout(function () { status.textContent = text; }, 40);
  }

  /* ───────── шар затемнення ───────── */
  function createLayer() {
    layer = document.createElement('div');
    layer.className = 'flashlight';
    layer.setAttribute('aria-hidden', 'true');
    layer.innerHTML =
      '<div class="flashlight__dark"></div>' +
      '<div class="flashlight__tint"></div>' +
      '<div class="flashlight__ring"></div>';
    body.appendChild(layer);
    layer.addEventListener('animationend', function () { layer.classList.remove('is-flicker'); });
    applyPosition();
  }

  function applyPosition() {
    layer.style.setProperty('--fl-x', state.x.toFixed(1) + 'px');
    layer.style.setProperty('--fl-y', state.y.toFixed(1) + 'px');
  }

  function tick() {
    // плавне «доганяння» курсора — промінь ніби має вагу
    state.x += (state.tx - state.x) * 0.24;
    state.y += (state.ty - state.y) * 0.24;
    applyPosition();
    if (Math.abs(state.tx - state.x) > 0.4 || Math.abs(state.ty - state.y) > 0.4) {
      state.raf = window.requestAnimationFrame(tick);
    } else {
      state.x = state.tx; state.y = state.ty;
      applyPosition();
      state.raf = 0;
    }
  }

  function moveTo(x, y, immediate) {
    state.tx = x;
    state.ty = y;
    if (!layer) return;
    if (immediate || mqReduce.matches) {
      if (state.raf) { window.cancelAnimationFrame(state.raf); state.raf = 0; }
      state.x = x; state.y = y;
      applyPosition();
    } else if (!state.raf) {
      state.raf = window.requestAnimationFrame(tick);
    }
  }

  /* ───────── кнопки ───────── */
  function syncButtons() {
    var fl = document.querySelectorAll('[data-action="flashlight"]');
    var uv = document.querySelectorAll('[data-action="uv"]');
    Array.prototype.forEach.call(fl, function (b) {
      b.setAttribute('aria-pressed', String(state.dark && !state.uv));
    });
    Array.prototype.forEach.call(uv, function (b) {
      b.setAttribute('aria-pressed', String(state.uv));
    });
    if (hint) hint.hidden = !state.dark;
  }

  /* ───────── публічні дії ───────── */
  function setDark(on, opts) {
    opts = opts || {};
    on = !!on;
    if (on === state.dark && !opts.force) return;
    state.dark = on;
    body.classList.toggle('is-dark', on);

    if (on && layer && !mqReduce.matches) {
      layer.classList.remove('is-flicker');
      void layer.offsetWidth; // перезапуск анімації
      layer.classList.add('is-flicker');
    }
    if (on && mqCoarse.matches) {
      // на телефоні починаємо з центру екрана
      moveTo(window.innerWidth / 2, window.innerHeight * 0.45, true);
    }
    if (!on && state.uv) setUV(false, { silent: true });

    syncButtons();
    if (opts.persist !== false) store(on ? 'on' : 'off');
    if (!opts.silent) {
      announce(on
        ? 'Світло вимкнено. Ліхтарик увімкнено — водіть мишею або натискайте Tab. Escape — увімкнути світло.'
        : 'Світло увімкнено.');
    }
  }

  function setUV(on, opts) {
    opts = opts || {};
    on = !!on;
    if (on === state.uv) return;
    if (on) {
      state.darkBeforeUV = state.dark;
      state.uv = true;
      body.classList.add('is-uv');
      if (!state.dark) setDark(true, { persist: false, silent: true });
    } else {
      state.uv = false;
      body.classList.remove('is-uv');
      if (!state.darkBeforeUV && state.dark && !opts.keepDark) setDark(false, { persist: false, silent: true });
    }
    syncButtons();
    if (!opts.silent) {
      announce(on
        ? 'УФ-лампу увімкнено. Приховані написи проявилися.'
        : 'УФ-лампу вимкнено.');
    }
  }

  /* ───────── довідка ───────── */
  var dialog = document.getElementById('help-dialog');
  function openHelp() {
    if (!dialog) return;
    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
  }
  if (dialog) {
    dialog.addEventListener('click', function (e) {
      // клік по фону закриває діалог
      if (e.target === dialog) dialog.close();
    });
    var closeBtn = dialog.querySelector('[data-close]');
    if (closeBtn) closeBtn.addEventListener('click', function () { dialog.close(); });
  }

  /* ───────── події ───────── */
  function isTyping(el) {
    if (!el) return false;
    var tag = el.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
  }

  document.addEventListener('keydown', function (e) {
    state.lastInput = 'keyboard';
    if (isTyping(e.target)) return;

    // Alt + U — працює за фізичною клавішею (e.code), тож і на укр. розкладці, і на Mac
    if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyU') {
      e.preventDefault();
      setUV(!state.uv);
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    if (e.code === 'KeyL') {
      e.preventDefault();
      if (state.uv) setUV(false, { keepDark: true, silent: true });
      setDark(!state.dark);
    } else if (e.key === 'Escape') {
      if (dialog && dialog.open) return; // діалог закриється сам
      if (state.dark) setDark(false);
    } else if (e.key === '?' || (e.shiftKey && e.code === 'Slash')) {
      e.preventDefault();
      openHelp();
    }
  });

  document.addEventListener('pointerdown', function () { state.lastInput = 'pointer'; }, { passive: true });

  window.addEventListener('pointermove', function (e) {
    if (!state.dark) return;
    moveTo(e.clientX, e.clientY, e.pointerType === 'touch');
  }, { passive: true });

  window.addEventListener('touchmove', function (e) {
    if (!state.dark || !e.touches[0]) return;
    moveTo(e.touches[0].clientX, e.touches[0].clientY, true);
  }, { passive: true });

  // промінь іде за фокусом клавіатури
  document.addEventListener('focusin', function (e) {
    if (!state.dark || state.lastInput !== 'keyboard') return;
    var el = e.target;
    if (!el || !el.getBoundingClientRect) return;
    window.requestAnimationFrame(function () {
      var r = el.getBoundingClientRect();
      moveTo(r.left + r.width / 2, r.top + Math.min(r.height / 2, 140));
    });
  });

  window.addEventListener('resize', function () {
    moveTo(
      Math.min(state.tx, window.innerWidth),
      Math.min(state.ty, window.innerHeight),
      true
    );
  });

  document.addEventListener('click', function (e) {
    var btn = e.target.closest && e.target.closest('[data-action]');
    if (!btn) return;
    var action = btn.getAttribute('data-action');
    if (btn.tagName === 'A') e.preventDefault();
    if (action === 'flashlight') {
      if (state.uv) setUV(false, { keepDark: true, silent: true });
      setDark(!state.dark);
    } else if (action === 'lights-on') {
      setDark(false);
    } else if (action === 'uv') {
      setUV(!state.uv);
    } else if (action === 'help') {
      openHelp();
    }
  });

  /* ───────── старт ───────── */
  createLayer();

  var saved = load();
  var wantsAuto = body.getAttribute('data-flashlight') === 'auto';
  var startDark =
    !mqCoarse.matches &&
    (saved === 'on' || (saved === null && wantsAuto));

  if (startDark) setDark(true, { persist: false, silent: true, force: true });
  syncButtons();

  window.Cluster = window.Cluster || {};
  window.Cluster.flashlight = {
    setDark: setDark,
    setUV: setUV,
    isDark: function () { return state.dark; },
    isUV: function () { return state.uv; }
  };
})();
