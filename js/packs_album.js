/* Sobres y álbum (sobres.html).
   ------------------------------------------------------------------
   Minijuego aparte de la Forja: la página `sobres.html` pone el marco
   y este archivo pone el juego. Un sobre por partida jugada: los cuatro
   tableros incrementan `mtgb_games_v1` al empezar una partida, y aquí se
   cambia por sobres. Cada sobre se abre de una de las cinco colecciones
   que se ofrecen y sus cartas caen en el álbum de esa colección
   (`mtgb_albums_v1`) y en la colección de la app (`mtgb_coll_v1`), así
   que también sirven para montar mazos en «Mi colección» de la Forja.

   Fuente de cartas: `data/cartas_reglas.json` (la base local, 3.323
   cartas con rareza). Nada de red: los sobres son instantáneos.
*/
(function () {
  'use strict';

  var SETS = [
    { code: 'FDN', name: 'Foundations' },
    { code: 'M20', name: 'Core Set 2020' },
    { code: 'M21', name: 'Core Set 2021' },
    { code: 'GRN', name: 'Guilds of Ravnica' },
    { code: 'DOM', name: 'Dominaria' }
  ];
  var KEY_ALB = 'mtgb_albums_v1';
  var KEY_GAMES = 'mtgb_games_v1';
  var DATA_URL = 'data/cartas_reglas.json';

  var DB = null;             /* {code: {all:[], common:[], uncommon:[], rare:[], mythic:[], land:[]}} */
  var DB_ERR = '';
  var open = { set: 'FDN', last: null };
  /* estado de la descarga de la base (~1 MB): sirve para la barra y para que un
     clic con la base a medias espere en vez de decir que no hay cartas */
  var LOAD = { active: false, pct: 0, want: false };

  var $ = function (sel) { return document.querySelector(sel); };
  var escH = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var num = function (k) { return Math.max(0, Number(localStorage.getItem(k) || 0)) || 0; };
  var album = function () {
    try { return JSON.parse(localStorage.getItem(KEY_ALB) || '') || { opened: 0, bySet: {} }; }
    catch (e) { return { opened: 0, bySet: {} }; }
  };
  var saveAlbum = function (a) {
    try { localStorage.setItem(KEY_ALB, JSON.stringify(a)); } catch (e) {}
  };
  var games = function () { return num(KEY_GAMES); };
  var pending = function () { return Math.max(0, games() - album().opened); };

  function log(msg) {
    try { if (typeof toast === 'function') toast(msg); } catch (e) {}
  }

  /* ---------------- datos ---------------- */
  function loadDb() {
    if (DB) return Promise.resolve(DB);
    if (DB_ERR) return Promise.reject(new Error(DB_ERR));
    if (window.__pkLoading) return window.__pkLoading;
    LOAD.active = true; LOAD.pct = 0; paintLoad();
    window.__pkLoading = fetch(DATA_URL, { cache: 'force-cache' })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        var total = Number(r.headers.get('content-length')) || 0;
        if (!r.body || !total || !r.body.getReader) return r.json();
        /* se lee por trozos para poder enseñar el avance real de la descarga */
        var reader = r.body.getReader(), dec = new TextDecoder('utf-8'), txt = '', got = 0;
        function pump() {
          return reader.read().then(function (step) {
            if (step.done) return JSON.parse(txt + dec.decode());
            got += step.value.length;
            txt += dec.decode(step.value, { stream: true });
            var pct = Math.min(99, Math.round(got * 100 / total));
            if (pct !== LOAD.pct) { LOAD.pct = pct; paintLoad(); }
            return pump();
          });
        }
        return pump();
      })
      .then(function (list) {
        var by = {};
        SETS.forEach(function (s) { by[s.code] = { all: [], common: [], uncommon: [], rare: [], mythic: [], land: [] }; });
        (list || []).forEach(function (c) {
          var code = String(c.set || '').toUpperCase();
          var box = by[code];
          if (!box || !c.name) return;
          var card = {
            name: c.name, set: code, type: c.type || '', oracle: c.oracle || '',
            mana: c.mana || '', cmc: Number(c.cmc) || 0, colors: c.colors || [],
            rarity: String(c.rarity || 'common').toLowerCase(), keywords: c.keywords || []
          };
          box.all.push(card);
          if (/basic land/i.test(card.type)) { box.land.push(card); return; }
          if (box[card.rarity]) box[card.rarity].push(card);
          else box.common.push(card);
        });
        DB = by;
        LOAD.active = false; LOAD.pct = 100; paintLoad();
        return DB;
      })
      .catch(function (e) { LOAD.active = false; paintLoad(); DB_ERR = e.message || String(e); throw e; });
    return window.__pkLoading;
  }

  function pool(code) { return (DB && DB[code]) || null; }

  /* ---------------- generar un sobre ---------------- */
  function shuffled(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function take(arr, n) { return shuffled(arr || []).slice(0, n); }

  /* Sobre realista de 15 cartas: 10 comunes, 3 infrecuentes, 1 rara o mítica
     (una de cada ocho mitos) y una tierra básica del set. Sin repetidas. */
  function rollPack(code) {
    var p = pool(code);
    if (!p || !p.all.length) return [];
    var cards = take(p.common, 10)
      .concat(take(p.uncommon, 3))
      .concat(take(Math.random() < 0.125 && p.mythic.length ? p.mythic : p.rare, 1));
    var land = p.land.length ? take(p.land, 1) : take(p.common.filter(function (c) { return /\bland\b/i.test(c.type); }), 1);
    cards = cards.concat(land);
    return cards.filter(Boolean);
  }

  /* ---------------- pintar ---------------- */
  function setMeta(code) { for (var i = 0; i < SETS.length; i++) if (SETS[i].code === code) return SETS[i]; return SETS[0]; }

  function owned(alb, code, name) {
    var s = alb.bySet[code];
    return s && s[name] ? s[name] : 0;
  }

  function completion(alb, code) {
    var p = pool(code);
    if (!p || !p.all.length) return { have: 0, total: 0, pct: 0 };
    var have = 0;
    p.all.forEach(function (c) { if (owned(alb, code, c.name) > 0) have++; });
    return { have: have, total: p.all.length, pct: p.all.length ? Math.round(have * 100 / p.all.length) : 0 };
  }

  function paintHead() {
    var g = games(), a = album(), pend = Math.max(0, g - a.opened);
    if ($('#pkGames')) $('#pkGames').textContent = g + (g === 1 ? ' partida' : ' partidas');
    if ($('#pkOpened')) $('#pkOpened').textContent = a.opened + ' ' + (a.opened === 1 ? 'sobre abierto' : 'sobres abiertos');
    if ($('#pkPending')) {
      $('#pkPending').textContent = pend + ' por abrir';
      $('#pkPending').classList.toggle('on', pend > 0);
    }
    var btn = $('#pkOpen');
    if (btn) {
      var busy = !DB && (LOAD.active || LOAD.want);
      btn.disabled = busy || pend <= 0;
      btn.textContent = busy
        ? 'Cargando cartas… ' + LOAD.pct + '%'
        : (pend > 0
          ? 'Abrir sobre de ' + setMeta(open.set).name
          : (g ? 'Juega una partida para ganar otro' : 'Juega una partida para ganar el primero'));
    }
  }

  function paintLoad() {
    var box = $('#pkLoad');
    if (!box) return;
    var busy = !DB && (LOAD.active || LOAD.want);
    box.hidden = !busy;
    if (busy) {
      if ($('#pkLoadTxt')) $('#pkLoadTxt').textContent = LOAD.active
        ? 'Cargando la base de cartas… ' + LOAD.pct + '%'
        : 'Preparando la base de cartas…';
      if ($('#pkLoadBar')) $('#pkLoadBar').style.width = (LOAD.active ? LOAD.pct : 0) + '%';
    }
    paintHead();
  }

  function paintSets() {
    var box = $('#pkSets');
    if (!box) return;
    var a = album();
    box.innerHTML = SETS.map(function (s) {
      var c = completion(a, s.code);
      return '<button class="pkset' + (open.set === s.code ? ' on' : '') + '" data-set="' + s.code + '">' +
        '<b>' + escH(s.name) + '</b>' +
        '<span class="pkcode">' + escH(s.code) + ' · ' + c.total + ' cartas</span>' +
        '<span class="pkbar"><i style="width:' + c.pct + '%"></i></span>' +
        '<span class="pkpct">' + c.have + '/' + c.total + ' · ' + c.pct + '%</span>' +
        '</button>';
    }).join('');
    box.querySelectorAll('[data-set]').forEach(function (b) {
      b.onclick = function () { open.set = b.dataset.set; paintSets(); paintHead(); paintAlbum(); };
    });
  }

  function tile(card, isNew, count) {
    return '<div class="pkcard r-' + escH(card.rarity) + (isNew && isNew !== 'old' ? ' new' : '') + '">' +
      '<span class="pkmana">' + (window.manaPipsHtml ? manaPipsHtml(card.mana) : escH(card.mana || '')) + '</span>' +
      (isNew && isNew !== 'old' ? '<span class="pknew">nueva</span>' : '') +
      '<b>' + escH(card.name) + '</b>' +
      '<span class="pktype">' + escH(card.type) + '</span>' +
      (count ? '<span class="pkcount">×' + count + '</span>' : '') +
      '</div>';
  }

  function paintStage() {
    var box = $('#pkStage');
    if (!box) return;
    if (!open.last) {
      box.innerHTML = '<p class="hint" style="margin:0">Aún no has abierto ningún sobre. Elige una colección y pulsa «Abrir sobre».</p>';
      return;
    }
    var name = open.last.set;
    box.innerHTML = '<div class="pkstagehead"><b>Sobre de ' + escH(setMeta(name).name) + '</b>' +
      '<span class="xs muted">' + open.last.cards.length + ' cartas</span></div>' +
      '<div class="pkrow">' + open.last.cards.map(function (c) { return tile(c, c.__new, 0); }).join('') + '</div>';
  }

  function paintAlbum() {
    var box = $('#pkAlbum');
    if (!box) return;
    var p = pool(open.set);
    if (!p) { box.innerHTML = '<p class="hint">Cargando la base de cartas…</p>'; return; }
    var a = album(), c = completion(a, open.set);
    var cards = p.all.slice().sort(function (x, y) {
      var cx = (x.colors || []).join(''), cy = (y.colors || []).join('');
      if (cx !== cy) return cx < cy ? -1 : 1;
      if (x.cmc !== y.cmc) return x.cmc - y.cmc;
      return x.name < y.name ? -1 : 1;
    });
    box.innerHTML = '<div class="pkalbhead"><b>Álbum · ' + escH(setMeta(open.set).name) + '</b>' +
      '<span class="pkbar big"><i style="width:' + c.pct + '%"></i></span>' +
      '<span class="xs muted">' + c.have + ' de ' + c.total + ' · ' + c.pct + '%</span></div>' +
      '<div class="pkgrid">' + cards.map(function (card) {
        var n = owned(a, open.set, card.name);
        return '<div class="pkslot' + (n ? ' have' : '') + ' r-' + escH(card.rarity) + '" title="' +
          escH(card.name + ' · ' + card.type + (n ? ' · tienes ' + n : ' · no la tienes')) + '">' +
          '<span class="pkmana">' + (window.manaPipsHtml ? manaPipsHtml(card.mana) : escH(card.mana || '')) + '</span>' +
          '<b>' + (n ? escH(card.name) : '?') + '</b>' +
          (n ? '<span class="pkslotq">×' + n + '</span>' : '') +
          '</div>';
      }).join('') + '</div>';
  }

  function paintAll() { paintLoad(); paintHead(); paintSets(); paintStage(); paintAlbum(); }

  /* ---------------- abrir ---------------- */
  function addToCollection(cards) {
    try {
      if (typeof COLL === 'undefined' || !COLL) return;
      COLL.cards = COLL.cards || {};
      COLL.qty = COLL.qty || {};
      cards.forEach(function (c) {
        COLL.cards[c.name] = COLL.cards[c.name] || {
          name: c.name, type: c.type, oracle: c.oracle, mana: c.mana,
          cmc: c.cmc, colors: c.colors, rarity: c.rarity, set: c.set
        };
        COLL.qty[c.name] = Number(COLL.qty[c.name] || 0) + 1;
      });
      if (typeof saveColl === 'function') saveColl();
      else localStorage.setItem('mtgb_coll_v1', JSON.stringify(COLL));
    } catch (e) { /* la colección es un extra: si falla, el álbum ya está guardado */ }
  }

  function doOpen() {
    if (pending() <= 0) {
      log(games() ? 'No te quedan sobres: juega una partida y vuelve' : 'Juega una partida en un tablero para ganar tu primer sobre');
      return;
    }
    if (!DB) {
      /* la base todavía se está leyendo: se abre en cuanto llegue, en vez de
         decir que no hay cartas (el aviso asustaba con la barra a medias) */
      LOAD.want = true;
      paintLoad();
      loadDb().then(function () {
        if (!LOAD.want) return;
        LOAD.want = false;
        doOpen();
      }).catch(function () {
        LOAD.want = false;
        paintLoad();
        log('No se pudo leer la base de cartas' + (DB_ERR ? ' (' + DB_ERR + ')' : ''));
      });
      return;
    }
    var cards = rollPack(open.set);
    if (!cards.length) { log('No hay cartas de ' + setMeta(open.set).name + ' en la base local'); return; }
    var a = album();
    a.bySet[open.set] = a.bySet[open.set] || {};
    cards.forEach(function (c) {
      var had = a.bySet[open.set][c.name] || 0;
      c.__new = had ? 'old' : 'new';
      a.bySet[open.set][c.name] = had + 1;
    });
    a.opened += 1;
    saveAlbum(a);
    addToCollection(cards);
    open.last = { set: open.set, cards: cards };
    var nuevas = cards.filter(function (c) { return c.__new === 'new'; }).length;
    var mythic = cards.some(function (c) { return c.rarity === 'mythic'; });
    log('Sobre abierto: ' + cards.length + ' cartas · ' + nuevas + ' nuevas' + (mythic ? ' · ¡mítica!' : ''));
    paintAll();
  }

  /* ---------------- arranque ---------------- */
  function boot() {
    var panel = $('#panelPacks');
    if (!panel) return;
    var btn = $('#pkOpen');
    if (btn) btn.onclick = doOpen;
    paintLoad();
    paintSets();
    paintStage();
    paintAlbum();
    loadDb().then(function () { paintSets(); paintHead(); paintAlbum(); })
      .catch(function () {
        var box = $('#pkAlbum');
        if (box) box.innerHTML = '<p class="hint">No se pudo leer <code>' + DATA_URL + '</code> (' +
          escH(DB_ERR) + '). Sirve la carpeta con un servidor estático.</p>';
      });
    /* si se juega una partida en otra pestaña, el contador cambia al volver */
    window.addEventListener('focus', function () { if ($('#panelPacks') && !$('#panelPacks').hidden) paintAll(); });
    setInterval(function () { if ($('#panelPacks') && !$('#panelPacks').hidden) paintHead(); }, 4000);
  }

  window.__packsAlbum = {
    version: 'packs-album 2',
    reload: function () { paintAll(); },
    open: doOpen,
    loading: function () { return { active: LOAD.active, pct: LOAD.pct, want: LOAD.want, db: !!DB, err: DB_ERR }; },
    roll: function (code) { return loadDb().then(function () { return rollPack(code); }); },
    state: function () { return { games: games(), album: album(), set: open.set, pending: pending() }; },
    reset: function () { localStorage.removeItem(KEY_ALB); open.last = null; paintAll(); }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
