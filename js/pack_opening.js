/* =========================================================
   Abrir sobres · la sensación (sobres.html)
   ---------------------------------------------------------
   Un sobre que se abre de verdad y cartas que se voltean una a
   una. Todo en un archivo, sin dependencias ni imágenes: el sobre
   y las cartas se dibujan con CSS, y el sonido es Web Audio.

   Se usa así (desde js/packs_album.js):

     PackOpening.play({cards, set, setName}, function(){ … })

   Si el navegador pide menos movimiento, se salta la animación y
   se revela todo de golpe.
   ========================================================= */
(function () {
  'use strict';

  var REDUCE = false;
  try { REDUCE = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}

  /* ---------------- sonido ---------------- */
  var MUTE_KEY = 'sfx_muted';           /* la misma clave que js/sfx.js de los tableros */
  var AC = null, MASTER = null;

  function muted() { try { return localStorage.getItem(MUTE_KEY) === '1'; } catch (e) { return false; } }

  function ctx() {
    if (AC) return AC;
    try {
      var C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      AC = new C();
      MASTER = AC.createGain();
      MASTER.gain.value = muted() ? 0 : 0.32;
      MASTER.connect(AC.destination);
    } catch (e) { AC = null; }
    return AC;
  }
  function resume() {
    var c = ctx();
    if (c && c.state === 'suspended') { try { c.resume(); } catch (e) {} }
  }
  function tone(freq, dur, type, gain, delay, slideTo) {
    var c = ctx(); if (!c || muted()) return;
    var t0 = c.currentTime + (delay || 0);
    var o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain || 0.18, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(MASTER);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }
  function noise(dur, f0, f1, gain, delay) {
    var c = ctx(); if (!c || muted()) return;
    var t0 = c.currentTime + (delay || 0);
    var len = Math.floor(c.sampleRate * dur);
    var buf = c.createBuffer(1, len, c.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = c.createBufferSource(); src.buffer = buf;
    var bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.1;
    bp.frequency.setValueAtTime(f0, t0);
    bp.frequency.exponentialRampToValueAtTime(Math.max(80, f1), t0 + dur);
    var g = c.createGain();
    g.gain.setValueAtTime(gain || 0.2, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(bp); bp.connect(g); g.connect(MASTER);
    src.start(t0); src.stop(t0 + dur + 0.02);
  }

  var SFX = {
    tear: function () {
      noise(0.42, 1600, 320, 0.3);
      noise(0.16, 2400, 900, 0.16, 0.03);
      tone(120, 0.18, 'sine', 0.12, 0.02, 70);
    },
    flip: function (rarity) {
      noise(0.05, 2600, 1200, 0.12);
      if (rarity === 'rare') { tone(880, 0.5, 'sine', 0.16); tone(1320, 0.55, 'sine', 0.1, 0.06); }
      else if (rarity === 'mythic') {
        tone(660, 0.7, 'sine', 0.16); tone(990, 0.7, 'sine', 0.12, 0.05);
        tone(1320, 0.8, 'triangle', 0.1, 0.1); noise(0.6, 6000, 2400, 0.09, 0.05);
      } else if (rarity === 'uncommon') { tone(520, 0.22, 'triangle', 0.1); }
      else { tone(300, 0.14, 'triangle', 0.08); }
    },
    done: function () { tone(660, 0.3, 'sine', 0.12); tone(880, 0.4, 'sine', 0.1, 0.08); }
  };

  function haptic(pattern) { try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (e) {} }

  /* ---------------- utilidades ---------------- */
  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  var COLORS = { W: '#f5efd8', U: '#7fb7ff', B: '#7a6b86', R: '#ef7d63', G: '#7fbd8a' };

  function artGradient(card) {
    var cs = (card.colors || []).filter(function (c) { return COLORS[c]; });
    if (!cs.length) return 'linear-gradient(160deg,#33465a,#101a22)';
    if (cs.length === 1) {
      var c = COLORS[cs[0]];
      return 'linear-gradient(160deg,' + c + '55,#101a22 72%)';
    }
    var stops = cs.map(function (c, i) {
      var pct = Math.round(i * 100 / Math.max(1, cs.length - 1));
      return COLORS[c] + '66 ' + pct + '%';
    }).join(',');
    return 'linear-gradient(135deg,' + stops + ')';
  }

  function pips(mana) {
    try {
      if (typeof window.manaPipsHtml === 'function') return window.manaPipsHtml(mana || '');
    } catch (e) {}
    return esc(mana || '');
  }

  /* cara real de la carta (Scryfall); si la imagen falla, la ficha dibujada */
  function cardEl(card, withNew) {
    if (!card.img) return fakeCard(card, withNew);
    var real = el('div', 'po-card real r-' + (card.rarity || 'common'));
    if (withNew && card.__new === 'new') real.appendChild(el('span', 'po-new', 'nueva'));
    var img = document.createElement('img');
    img.className = 'po-img';
    img.alt = card.name;
    img.decoding = 'async';
    img.src = card.img;
    img.onerror = function () {
      if (!real.parentNode) return;
      real.parentNode.replaceChild(fakeCard(card, withNew), real);
    };
    real.appendChild(img);
    real.appendChild(el('span', 'po-shine'));
    return real;
  }

  function fakeCard(card, withNew) {
    var wrap = el('div', 'po-card r-' + (card.rarity || 'common'));
    var inner = el('div', 'po-card-inner');
    if (withNew && card.__new === 'new') inner.appendChild(el('span', 'po-new', 'nueva'));
    inner.appendChild(el('span', 'po-name', esc(card.name)));
    inner.appendChild(el('span', 'po-mana', pips(card.mana)));
    var art = el('div', 'po-art');
    art.style.background = artGradient(card);
    var cs = (card.colors || []).filter(function (c) { return COLORS[c]; });
    art.appendChild(el('i', 'po-mark', esc(cs.length ? cs[0] : '✦')));
    art.appendChild(el('b', null, esc(card.set || '')));
    inner.appendChild(art);
    inner.appendChild(el('div', 'po-type', esc(card.type || '')));
    inner.appendChild(el('div', 'po-oracle', esc(String(card.oracle || '').split('\n').slice(0, 3).join(' · '))));
    var foot = el('div', 'po-foot');
    foot.appendChild(el('span', null, esc(String(card.rarity || '').toUpperCase())));
    foot.appendChild(el('span', 'po-gem'));
    inner.appendChild(foot);
    wrap.appendChild(inner);
    wrap.appendChild(el('span', 'po-shine'));
    return wrap;
  }

  function miniEl(card) {
    var m = el('div', 'po-mini r-' + (card.rarity || 'common'));
    m.style.background = (card.small ? 'url("' + card.small + '") center/cover no-repeat, ' : '') + artGradient(card);
    if (card.__new === 'new') m.appendChild(el('i'));
    m.appendChild(el('span', 'po-mini-name', esc(card.name)));
    return m;
  }

  /* ---------------- estado ---------------- */
  var S = null;

  function phase(p) {
    if (!S) return;
    S.root.dataset.phase = p;
    S.phase = p;
  }

  function announce(msg) {
    if (!S || !S.live) return;
    S.live.textContent = msg;
  }

  /* ---------------- abrir ---------------- */
  function play(opts, onDone) {
    if (S) return;
    resume();
    var cards = (opts && opts.cards) || [];
    if (!cards.length) { if (onDone) onDone(); return; }

    var root = el('div', 'po-overlay');
    root.dataset.phase = 'pack';
    root.tabIndex = -1;
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', 'Abrir sobre de ' + (opts.setName || ''));

    var glow = el('div', 'po-glow');
    var stage = el('div', 'po-stage');
    var pack = el('div', 'po-pack');
    pack.setAttribute('role', 'button');
    pack.setAttribute('tabindex', '0');
    pack.setAttribute('aria-label', 'Sobre de ' + (opts.setName || '') + '. Pulsa para abrirlo');
    pack.innerHTML =
      '<div class="po-pack-body">' +
        '<div class="po-pack-art"></div>' +
        '<div class="po-pack-name">' + esc(opts.setName || '') + '</div>' +
        '<div class="po-pack-sub">' + cards.length + ' cartas</div>' +
        '<div class="po-pack-sheen"></div>' +
      '</div>' +
      '<div class="po-strip" aria-hidden="true"><span>tirar</span></div>';
    var hint = el('p', 'po-hint', 'Arrastra la pestaña hacia arriba o pulsa para abrir');
    stage.appendChild(pack); stage.appendChild(hint);

    var flash = el('div', 'po-flash');
    var burst = el('div', 'po-burst');
    var spot = el('div', 'po-spot');
    var tray = el('div', 'po-tray');
    var confetti = el('div', 'po-confetti');

    var bar = el('div', 'po-bar');
    var count = el('span', 'po-count', '0 / ' + cards.length);
    var btnAll = el('button', 'po-btn', 'Revelar todo');
    var btnSkip = el('button', 'po-btn ghost', 'Saltar');
    var summary = el('div', 'po-summary');
    bar.appendChild(summary); bar.appendChild(count); bar.appendChild(btnAll); bar.appendChild(btnSkip);
    var live = el('div', 'po-live');
    live.setAttribute('aria-live', 'polite');

    root.appendChild(glow); root.appendChild(stage); root.appendChild(spot);
    root.appendChild(tray); root.appendChild(bar);
    root.appendChild(flash); root.appendChild(burst); root.appendChild(confetti); root.appendChild(live);
    document.body.appendChild(root);
    root.classList.add('on');

    S = {
      root: root, cards: cards, setName: opts.setName || '', setCode: opts.set || '',
      i: 0, flipped: false, canAdvance: false, phase: 'pack', onDone: onDone || null,
      tray: tray, spot: spot, count: count, summary: summary, live: live,
      flash: flash, burst: burst, confetti: confetti, btnAll: btnAll, btnSkip: btnSkip,
      pack: pack, locked: false
    };

    var prevOverflow = document.body.style.overflow;
    S.prevOverflow = prevOverflow;
    document.body.style.overflow = 'hidden';

    /* el sobre se inclina siguiendo el puntero */
    if (!REDUCE) {
      pack.addEventListener('pointermove', function (e) {
        if (S.phase !== 'pack') return;
        var r = pack.getBoundingClientRect();
        var dx = (e.clientX - (r.left + r.width / 2)) / r.width;
        var dy = (e.clientY - (r.top + r.height / 2)) / r.height;
        pack.style.transform = 'rotateY(' + (dx * 16).toFixed(2) + 'deg) rotateX(' + (-dy * 16).toFixed(2) + 'deg)';
      });
      pack.addEventListener('pointerleave', function () {
        if (S.phase === 'pack') pack.style.transform = '';
      });
    }

    /* arrastrar la pestaña (o un clic) abre */
    var drag = null;
    pack.addEventListener('pointerdown', function (e) {
      if (S.phase !== 'pack') return;
      drag = { y: e.clientY, moved: 0 };
      try { pack.setPointerCapture(e.pointerId); } catch (err) {}
    });
    pack.addEventListener('pointermove', function (e) {
      if (!drag) return;
      drag.moved = drag.y - e.clientY;
      if (drag.moved > 0 && !REDUCE) {
        var k = Math.min(1, drag.moved / 120);
        pack.style.transform = 'translateY(' + (-k * 14).toFixed(1) + 'px) rotateX(' + (k * 6).toFixed(2) + 'deg)';
      }
    });
    pack.addEventListener('pointerup', function () {
      if (!drag) return;
      var pulled = drag.moved;
      drag = null;
      pack.style.transform = '';
      if (pulled > 42) tear();
    });
    pack.addEventListener('click', function () {
      if (S && S.phase === 'pack') tear();
    });
    pack.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tear(); }
    });

    btnAll.onclick = revealAll;
    btnSkip.onclick = close;

    root.addEventListener('keydown', onKey);
    root.addEventListener('pointerup', onSwipe);
    var downX = null;
    root.addEventListener('pointerdown', function (e) { downX = e.clientX; });
    function onSwipe(e) {
      if (!S || S.phase !== 'reveal' || downX == null) return;
      var dx = e.clientX - downX; downX = null;
      if (Math.abs(dx) > 45) advanceOrFlip();
    }

    root.focus();
    if (REDUCE) { phase('reveal'); showCard(); }
  }

  function onKey(e) {
    if (!S) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (S.phase === 'pack' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); tear(); return; }
    if (S.phase !== 'reveal') return;
    if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault(); advanceOrFlip();
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); advanceOrFlip(); }
    else if (e.key === 'a' || e.key === 'A') { e.preventDefault(); revealAll(); }
  }

  /* ---------------- rotura ---------------- */
  function tear() {
    if (!S || S.phase !== 'pack') return;
    resume();
    phase('tear');
    if (S.pack) S.pack.style.transform = '';
    SFX.tear(); haptic(18);
    if (!REDUCE) {
      S.flash.classList.remove('go');
      void S.flash.offsetWidth;
      S.flash.classList.add('go');
      sparks(S.burst, 18);
    }
    announce('Abriendo el sobre');
    setTimeout(startReveal, REDUCE ? 0 : 720);
  }

  function sparks(host, n) {
    host.innerHTML = '';
    for (var i = 0; i < n; i++) {
      var p = el('i');
      var a = Math.random() * Math.PI * 2;
      var d = 90 + Math.random() * 190;
      p.style.setProperty('--dx', (Math.cos(a) * d).toFixed(1) + 'px');
      p.style.setProperty('--dy', (Math.sin(a) * d - 40).toFixed(1) + 'px');
      p.style.animationDelay = (Math.random() * 90).toFixed(0) + 'ms';
      host.appendChild(p);
    }
  }

  /* ---------------- revelar ---------------- */
  function startReveal() {
    if (!S) return;
    phase('reveal');
    showCard();
  }

  function showCard() {
    if (!S) return;
    if (S.i >= S.cards.length) { finish(); return; }
    var card = S.cards[S.i];
    S.flipped = false;
    S.canAdvance = false;
    S.spot.innerHTML = '';
    var flip = el('div', 'po-flip');
    var back = el('div', 'po-face po-back');
    var front = el('div', 'po-face');
    front.appendChild(cardEl(card, true));
    flip.appendChild(back); flip.appendChild(front);
    S.spot.appendChild(flip);
    S.flip = flip;
    S.count.textContent = (S.i + 1) + ' / ' + S.cards.length;
    announce('Carta ' + (S.i + 1) + ' de ' + S.cards.length + ', boca abajo. Pulsa para darle la vuelta.');

    /* la carta se voltea sola en cuanto se posa, y el clic la adelanta */
    clearTimeout(S.autoT);
    S.autoT = setTimeout(flipCard, REDUCE ? 0 : 420);

    S.spot.onclick = advanceOrFlip;
  }

  function flipCard() {
    if (!S || S.flipped || S.i >= S.cards.length) return;
    S.flipped = true;
    if (S.flip) S.flip.classList.add('front');
    var card = S.cards[S.i];
    var r = card.rarity || 'common';
    SFX.flip(r);
    if (r === 'mythic') { haptic([18, 40, 26]); if (!REDUCE) { mythicBurst(); } }
    else if (r === 'rare') { haptic(26); if (!REDUCE) sparks(S.burst, 10); }
    else haptic(10);
    announce(card.name + ', ' + (r === 'mythic' ? 'mítica' : r === 'rare' ? 'rara' : r === 'uncommon' ? 'infrecuente' : 'común'));
    setTimeout(function () { if (S) S.canAdvance = true; }, REDUCE ? 0 : 620);
  }

  function advanceOrFlip() {
    if (!S || S.phase !== 'reveal') return;
    if (!S.flipped) { clearTimeout(S.autoT); flipCard(); return; }
    if (!S.canAdvance) return;
    toTray();
    S.i++;
    showCard();
  }

  function toTray() {
    if (!S) return;
    var card = S.cards[S.i];
    if (!card) return;
    var m = miniEl(card);
    S.tray.appendChild(m);
    S.tray.scrollLeft = S.tray.scrollWidth;
    S.count.textContent = (S.i + 1) + ' / ' + S.cards.length;
  }

  function revealAll() {
    if (!S || S.phase === 'done') return;
    if (S.phase === 'pack' || S.phase === 'tear') { startReveal(); }
    clearTimeout(S.autoT);
    /* las que quedan, de golpe y sin sonido de una en una */
    while (S.i < S.cards.length) {
      toTray();
      S.i++;
    }
    if (S.spot) S.spot.innerHTML = '';
    finish();
  }

  function mythicBurst() {
    if (!S) return;
    SFX.flip('mythic');
    var host = S.confetti;
    var cols = ['#e8c574', '#ff9b6b', '#f6e7bb', '#9fe0b0', '#7fb7ff'];
    for (var i = 0; i < 34; i++) {
      var c = el('i');
      c.style.left = (Math.random() * 100).toFixed(1) + '%';
      c.style.background = cols[Math.floor(Math.random() * cols.length)];
      c.style.animationDelay = (Math.random() * 380).toFixed(0) + 'ms';
      c.style.animationDuration = (1.3 + Math.random() * 0.8).toFixed(2) + 's';
      host.appendChild(c);
    }
    setTimeout(function () { if (host) host.innerHTML = ''; }, 2600);
  }

  /* ---------------- final ---------------- */
  function finish() {
    if (!S) return;
    phase('done');
    if (S.spot) S.spot.innerHTML = '';
    var nNew = 0, nRare = 0, nMythic = 0;
    S.cards.forEach(function (c) {
      if (c.__new === 'new') nNew++;
      if (c.rarity === 'rare') nRare++;
      if (c.rarity === 'mythic') nMythic++;
    });
    S.summary.innerHTML =
      '<b>' + S.cards.length + ' cartas</b>' +
      '<span>' + nNew + (nNew === 1 ? ' nueva' : ' nuevas') + '</span>' +
      (nRare ? '<span>' + nRare + (nRare === 1 ? ' rara' : ' raras') + '</span>' : '') +
      (nMythic ? '<span>¡mítica!</span>' : '');
    S.btnAll.textContent = 'Listo';
    S.btnAll.onclick = close;
    S.btnSkip.hidden = true;
    S.count.hidden = true;
    S.btnAll.focus();
    SFX.done();
    if (nMythic && !REDUCE) mythicBurst();
    announce('Sobre abierto: ' + S.cards.length + ' cartas, ' + nNew + ' nuevas.');
  }

  function close() {
    if (!S) return;
    var s = S;
    S = null;
    clearTimeout(s.autoT);
    s.root.classList.remove('on');
    document.body.style.overflow = s.prevOverflow || '';
    setTimeout(function () { if (s.root.parentNode) s.root.parentNode.removeChild(s.root); }, 120);
    if (s.onDone) s.onDone();
  }

  window.PackOpening = {
    play: play,
    isOpen: function () { return !!S; },
    close: close,
    soundOn: function (v) {
      try { localStorage.setItem(MUTE_KEY, v ? '0' : '1'); } catch (e) {}
      if (MASTER) MASTER.gain.value = v ? 0.32 : 0;
    }
  };
})();
