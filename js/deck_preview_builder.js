/* ===== deck-preview-builder · vista de mazo para la Forja de mazos =====
   Misma idea que `deck-preview` en los tableros: lista agrupada (hechizos y
   tierras) con la carta grande al lado que cambia al pasar el ratón por cada
   fila, y zoom a pantalla completa con ⌕ (o Enter sobre la fila). Se engancha
   al mazo que se está editando (`S.deck.list` + `S.commander`) sin tocar
   `renderDeck()` ni ningún id del constructor. Botón «Cartas» junto a
   «Vista: lista» en el panel del mazo. */
(function () {
  'use strict';

  var TXT = {
    btn:    {es: 'Cartas', en: 'Cards', fr: 'Cartes'},
    view:   {es: 'Vista del mazo', en: 'Deck view', fr: 'Vue du deck'},
    cards:  {es: '{n} cartas', en: '{n} cards', fr: '{n} cartes'},
    spells: {es: 'Hechizos', en: 'Spells', fr: 'Sorts'},
    lands:  {es: 'Tierras', en: 'Lands', fr: 'Terrains'},
    cmd:    {es: 'Comandante', en: 'Commander', fr: 'Commandant'},
    cap:    {es: 'Capitán', en: 'Captain', fr: 'Capitaine'},
    hint:   {es: 'Pasa el ratón por una fila para verla; ⌕ la abre en grande.',
             en: 'Hover a row to preview it; ⌕ opens it large.',
             fr: 'Survolez une ligne pour l’apercevoir ; ⌕ l’ouvre en grand.'},
    empty:  {es: 'El mazo está vacío.', en: 'The deck is empty.', fr: 'Le deck est vide.'},
    zoom:   {es: 'Ver la carta en grande', en: 'Zoom the card', fr: 'Agrandir la carte'},
    close:  {es: 'Cerrar', en: 'Close', fr: 'Fermer'},
    noimg:  {es: 'Sin imagen', en: 'No image', fr: 'Sans image'}
  };

  function lang() {
    try { if (typeof LANG !== 'undefined' && LANG) return LANG; } catch (e) {}
    return 'es';
  }
  function tr(k, vars) {
    var l = lang();
    var s = (TXT[k] && (TXT[k][l] || TXT[k].es)) || k;
    if (vars) s = s.replace(/\{(\w+)\}/g, function (m, v) { return vars[v] == null ? m : vars[v]; });
    return s;
  }
  function escH(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c];
    });
  }
  function q(id) { return document.getElementById(id); }
  /* `S` es un `const` de nivel superior: vive en el ámbito léxico global, no en
     `window`, así que hay que resolverlo con `typeof`. */
  function stateObj() {
    try { if (typeof S !== 'undefined' && S) return S; } catch (e) {}
    return null;
  }

  /* ---------- datos del mazo que se está editando ---------- */
  function cardOf(name) {
    try { if (typeof cardFor === 'function') { var c = cardFor(name); if (c) return c; } } catch (e) {}
    return {name: name, stub: true};
  }
  function entries() {
    var out = [];
    var S = stateObj() || {};
    var f = null;
    try { f = typeof F === 'function' ? F() : null; } catch (e) {}
    var cmd = S.commander || null;
    if (cmd && cmd.name && f && f.cmd) {
      var cc = cardOf(cmd.name);
      var e0 = null;
      var lst = (S.deck && S.deck.list) || [];
      for (var k = 0; k < lst.length; k++) { if (lst[k] && lst[k].name === cmd.name) { e0 = lst[k]; break; } }
      out.push({name: cmd.name, qty: 1, card: cc, kind: 'cmd', type: String(cc.type || ''), mana: cc.mana || '', cmc: -1,
        img: (cmd.art || (e0 && e0.img) || cc.img || cc.big || cc.art || '')});
    }
    var list = (S.deck && S.deck.list) || [];
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      if (!e || !e.name) continue;
      if (cmd && cmd.name && e.name === cmd.name) continue;
      var c = cardOf(e.name);
      var type = String(c.type || '');
      var isLand = !c.stub && (/Land/i.test(type) || c.land || c.basic);
      out.push({
        name: e.name, qty: +e.qty || 1, card: c, kind: isLand ? 'land' : 'spell',
        img: e.img || c.img || c.big || c.art || '',
        type: type, mana: c.mana || '', cmc: +c.cmc || 0
      });
    }
    var byCmc = function (a, b) { return (a.cmc - b.cmc) || a.name.localeCompare(b.name); };
    var byName = function (a, b) { return a.name.localeCompare(b.name); };
    var spells = out.filter(function (x) { return x.kind !== 'land'; }).sort(byCmc);
    var lands = out.filter(function (x) { return x.kind === 'land'; }).sort(byName);
    return {all: out, spells: spells, lands: lands};
  }

  /* ---------- overlay ---------- */
  var rows = [], sel = -1, savedOverflow = '';

  function overlay() {
    var ov = q('dbvOver');
    if (ov) return ov;
    ov = document.createElement('div');
    ov.id = 'dbvOver';
    ov.className = 'dbv-over';
    ov.innerHTML =
      '<div class="dbv-panel" role="dialog" aria-modal="true" aria-labelledby="dbvTitle">' +
        '<header class="dbv-head">' +
          '<div><h3 id="dbvTitle">' + escH(tr('view')) + '</h3>' +
          '<p class="dbv-meta"><span id="dbvCount"></span> · <span class="dbv-hint">' + escH(tr('hint')) + '</span></p></div>' +
          '<button type="button" class="dbv-x" id="dbvClose" aria-label="' + escH(tr('close')) + '">✕</button>' +
        '</header>' +
        '<div class="dbv-body">' +
          '<div class="dbv-list" id="dbvList"></div>' +
          '<figure class="dbv-fig"><img id="dbvBig" alt=""><figcaption id="dbvCap"></figcaption></figure>' +
        '</div>' +
      '</div>';
    document.body.appendChild(ov);
    ov.addEventListener('click', function (e) {
      if (e.target === ov) close();
      var z = e.target.closest && e.target.closest('[data-zoom]');
      if (z) { e.stopPropagation(); zoomRow(z.getAttribute('data-zoom')); }
    });
    q('dbvClose').addEventListener('click', close);
    ov.querySelector('#dbvList').addEventListener('mouseover', function (e) {
      var r = e.target.closest && e.target.closest('.dbv-row');
      if (r) preview(r.getAttribute('data-i') | 0);
    });
    ov.querySelector('#dbvList').addEventListener('focusin', function (e) {
      var r = e.target.closest && e.target.closest('.dbv-row');
      if (r) preview(r.getAttribute('data-i') | 0);
    });
    ov.querySelector('#dbvList').addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        var r = e.target.closest && e.target.closest('.dbv-row');
        if (r) { e.preventDefault(); zoomRow(r.getAttribute('data-i')); }
      }
    });
    return ov;
  }

  function zoomOverlay() {
    var z = q('dbvZoom');
    if (z) return z;
    z = document.createElement('div');
    z.id = 'dbvZoom';
    z.className = 'dbv-zoom';
    z.innerHTML = '<img alt=""><span class="dbv-zcap"></span>';
    z.addEventListener('click', function () { closeZoom(); });
    document.body.appendChild(z);
    return z;
  }
  function zoomRow(i) {
    var r = rows[i | 0];
    if (!r || !r.img) return;
    var z = zoomOverlay();
    z.querySelector('img').src = r.img;
    z.querySelector('.dbv-zcap').textContent = r.name;
    z.classList.add('on');
  }
  function closeZoom() {
    var z = q('dbvZoom');
    if (z) { z.classList.remove('on'); z.querySelector('img').removeAttribute('src'); }
  }

  function preview(i) {
    if (i === sel || !rows[i]) return;
    sel = i;
    var r = rows[i];
    var img = q('dbvBig'), cap = q('dbvCap');
    if (img) {
      if (r.img) { img.src = r.img; img.style.display = ''; }
      else { img.removeAttribute('src'); img.style.display = 'none'; }
    }
    if (cap) {
      var bits = [];
      if (r.qty > 1) bits.push('×' + r.qty);
      bits.push(r.name);
      if (r.type) bits.push('· ' + r.type);
      if (r.mana) bits.push('· ' + r.mana);
      if (!r.img) bits.push('· ' + tr('noimg'));
      cap.textContent = bits.join(' ');
    }
    var list = q('dbvList');
    if (list) {
      var prev = list.querySelector('.dbv-row.sel');
      if (prev) prev.classList.remove('sel');
      var cur = list.querySelector('.dbv-row[data-i="' + i + '"]');
      if (cur) cur.classList.add('sel');
    }
  }

  function rowHTML(r, i) {
    var nm = escH(r.name);
    var type = escH(r.type || '');
    var card = r.card || (window.cardFor ? cardFor(r.name) : null);
    var colr = (card && window.colorRowAttr) ? colorRowAttr(card) : '';
    var cost = (card && window.cardManaHtml) ? cardManaHtml(card) : escH(r.mana || '');
    return '<div class="dbv-row' + (r.kind === 'cmd' ? ' cmd' : '') + '"' + colr + ' data-i="' + i + '" data-name="' + nm + '" tabindex="0">' +
      '<b class="q">' + (r.kind === 'cmd' ? (r.qty > 1 ? '×' + r.qty : '♛') : '×' + r.qty) + '</b>' +
      '<span class="nm">' + nm + '</span>' +
      '<span class="mn">' + cost + '</span>' +
      '<span class="zk" data-zoom="' + i + '" title="' + escH(tr('zoom')) + '" role="button" aria-label="' + escH(tr('zoom')) + '">⌕</span>' +
      (type ? '<span class="tp">' + type + '</span>' : '') +
    '</div>';
  }

  function groupHTML(title, arr) {
    if (!arr.length) return '';
    var sum = arr.reduce(function (a, x) { return a + x.qty; }, 0);
    return '<div class="dbv-g"><h4>' + escH(title) + '<span>' + sum + '</span></h4>' +
      arr.map(function (r) { return rowHTML(r, rows.push(r) - 1); }).join('') + '</div>';
  }

  function open() {
    var ov = overlay();
    var data = entries();
    rows = [];
    var total = data.all.reduce(function (a, x) { return a + x.qty; }, 0);
    var S = stateObj() || {};
    q('dbvTitle').textContent = (S.deck && S.deck.name) ? S.deck.name : tr('view');
    q('dbvCount').textContent = tr('cards', {n: total});
    var html = '';
    html += groupHTML(tr('spells'), data.spells);
    html += groupHTML(tr('lands'), data.lands);
    q('dbvList').innerHTML = html || '<p class="dbv-empty">' + escH(tr('empty')) + '</p>';
    sel = -1;
    var big = q('dbvBig'), cap = q('dbvCap');
    if (rows.length) preview(0);
    else {
      if (big) { big.removeAttribute('src'); big.style.display = 'none'; }
      if (cap) cap.textContent = tr('empty');
    }
    savedOverflow = document.body.style.overflow || '';
    document.body.style.overflow = 'hidden';
    ov.classList.add('on');
    var x = q('dbvClose');
    if (x) x.focus();
    var first = q('dbvList').querySelector('.dbv-row');
    if (first) first.setAttribute('data-first', '1');
  }

  function close() {
    closeZoom();
    var ov = q('dbvOver');
    if (!ov) return;
    ov.classList.remove('on');
    document.body.style.overflow = savedOverflow;
    var b = q('dbvOpen');
    if (b) b.focus();
  }

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (q('dbvZoom') && q('dbvZoom').classList.contains('on')) { closeZoom(); return; }
    if (q('dbvOver') && q('dbvOver').classList.contains('on')) close();
  });

  /* ---------- botón en el panel del mazo ---------- */
  function decorate() {
    var ref = q('deckView');
    if (!ref || q('dbvOpen')) return;
    var b = document.createElement('button');
    b.type = 'button';
    b.id = 'dbvOpen';
    b.className = 'btn sec sm';
    b.style.marginTop = '6px';
    b.textContent = tr('btn');
    b.title = tr('view');
    b.addEventListener('click', open);
    if (ref.parentNode) ref.parentNode.insertBefore(b, ref.nextSibling);
  }

  function start() {
    decorate();
    /* el panel del mazo es HTML fijo, pero por si se repinta */
    if (typeof MutationObserver === 'function') {
      var pane = q('deckPane');
      if (pane) new MutationObserver(decorate).observe(pane, {childList: true, subtree: true});
    }
    if (typeof onLangChange === 'function' || true) {
      var b = q('dbvOpen');
      if (b) { b.textContent = tr('btn'); b.title = tr('view'); }
    }
    window.__dbPreview = {open: open, close: close, decorate: decorate};
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
