/* Análisis de mazo de la Forja (deckbuilder.html) — sección «Análisis».
   -------------------------------------------------------------------
   Teoría usada (29 nov 2026):
   · Test vainilla (MTG Wiki / Star City Games): puntos de F+R por coste; 2 puntos por maná
     hasta 3, y uno menos a partir de 4 (4 manás → 7 puntos, 5 → 9).
   · Reparto por arquetipo de los mazos de 60 (ManaBuilder, guías de Wizards):
     aggro 20-22 tierras / 26-30 criaturas / 8-12 hechizos, pico 1-2;
     midrange 24-25 / 22-26 / 10-14, pico 2-4; control 26-27 / 8-14 / 20-26, pico 3-5.
     Commander (100) usa su propia tabla: 36-38 tierras, 24-32 criaturas, 30-40 hechizos.
     Los rangos son del formato, no del mazo: con 30 cartas se compara contra 60.
   · La fuerza vale algo más que la resistencia, pero la resistencia decide qué removal
     te mata: 1 (ping), 2 (Shock), 3 (Lightning Bolt/Strike), 4+ (sobrevive a Rayo).
*/
(function () {
  'use strict';

  var $ = function (s) { return document.querySelector(s); };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var pct = function (a, b) { return b ? Math.round(a * 100 / b) : 0; };

  /* ---------- datos del mazo ---------- */
  function entries() {
    try { if (typeof deckAnalysisEntries === 'function') return deckAnalysisEntries(); } catch (e) {}
    try {
      return (S && S.deck && S.deck.list || []).map(function (e) {
        return { e: e, name: e.name, qty: e.qty || 1, card: (typeof cardFor === 'function' ? cardFor(e.name) : null) || {} };
      });
    } catch (e) { return []; }
  }
  function isLand(c) { return /\bland\b/i.test((c && c.type) || ''); }
  function isCreature(c) { return /\bcreature\b/i.test((c && c.type) || ''); }
  function fmt() { try { return typeof F === 'function' ? F() : null; } catch (e) { return null; } }
  function fmtLabel() { var f = fmt(); return (f && f.label) || 'Mazo'; }
  /* tamaño que pide el formato (60, 40, 100), no el que tiene el mazo ahora */
  function wanted() { var f = fmt(); return (f && Number(f.size)) || 60; }
  function have() { try { return typeof deckCount === 'function' ? (deckCount() || 0) : 0; } catch (e) { return 0; } }

  /* ---------- objetivos por arquetipo ---------- */
  var BASE = {
    aggro: { name: 'Aggro', lands: [20, 22], creatures: [26, 30], spells: [8, 12], peak: '1-2' },
    midrange: { name: 'Midrange', lands: [24, 25], creatures: [22, 26], spells: [10, 14], peak: '2-4' },
    control: { name: 'Control', lands: [26, 27], creatures: [8, 14], spells: [20, 26], peak: '3-5' }
  };
  /* Commander: los precons reales van 38-39 tierras (Virtue and Valor, 39) y 30-31 criaturas
     contando al comandante; la banda es ancha a propósito porque es singleton de 100. */
  var CMD = { name: 'Commander', lands: [36, 39], creatures: [24, 32], spells: [30, 40], peak: '2-5' };

  function targets(arch, size) {
    if (size >= 90) return { name: CMD.name, lands: CMD.lands, creatures: CMD.creatures, spells: CMD.spells, peak: CMD.peak };
    var t = BASE[arch], k = size / 60;
    var scale = function (r) { return [Math.max(1, Math.round(r[0] * k)), Math.max(2, Math.round(r[1] * k))]; };
    return { name: t.name, lands: scale(t.lands), creatures: scale(t.creatures), spells: scale(t.spells), peak: t.peak };
  }

  /* ---------- números ---------- */
  /* cartas del mazo que `cardFor()` todavía no conoce: ni Scryfall las dio ni están en la
     colección. Se cuentan aparte para que el reparto de tipos cuadre con el total. */
  function unresolved() {
    var out = [], list = (function () { try { return S.deck.list || []; } catch (e) { return []; } })();
    list.forEach(function (e) {
      if (typeof cardFor === 'function' && cardFor(e.name)) return;
      out.push({ name: e.name, qty: e.qty || 1 });
    });
    return out;
  }

  function stats() {
    var list = entries(), n = have(), fs = wanted();
    var land = 0, cre = 0, spells = 0;
    var powers = [], toughts = [], cmcs = [];
    var miss = unresolved(), missQty = miss.reduce(function (a, x) { return a + x.qty; }, 0);
    var types = { 'Criaturas': 0, 'Instantáneos': 0, 'Conjuros': 0, 'Encantamientos': 0, 'Artefactos': 0, 'Planeswalkers': 0, 'Tierras': 0, 'Otros': 0 };
    var creCards = [];
    list.forEach(function (x) {
      var c = x.card || {}, q = x.qty || 1, ty = String(c.type || '');
      if (isLand(c)) { land += q; types['Tierras'] += q; return; }
      if (isCreature(c)) {
        cre += q; types['Criaturas'] += q;
        var p = Number(c.pow), t = Number(c.tou), cmc = Number(c.cmc) || 0;
        if (isFinite(p) && isFinite(t)) {
          for (var i = 0; i < q; i++) { powers.push(p); toughts.push(t); cmcs.push(cmc); }
          creCards.push({ name: x.name || c.name, qty: q, pow: p, tou: t, cmc: cmc });
        }
        return;
      }
      spells += q;
      if (/instant/i.test(ty)) types['Instantáneos'] += q;
      else if (/sorcery/i.test(ty)) types['Conjuros'] += q;
      else if (/enchantment/i.test(ty)) types['Encantamientos'] += q;
      else if (/planeswalker/i.test(ty)) types['Planeswalkers'] += q;
      else if (/artifact/i.test(ty)) types['Artefactos'] += q;
      else types['Otros'] += q;
    });
    var avg = function (a) { return a.length ? a.reduce(function (x, y) { return x + y; }, 0) / a.length : 0; };
    var pts = 0, manas = 0;
    creCards.forEach(function (c) { pts += (c.pow + c.tou) * c.qty; manas += Math.max(1, c.cmc) * c.qty; });
    var withStats = 0, vanilla = 0;
    creCards.forEach(function (c) {
      if (c.cmc <= 0) return;
      withStats += c.qty;
      if (c.pow + c.tou >= (c.cmc <= 3 ? 2 * c.cmc : 2 * c.cmc - 1)) vanilla += c.qty;
    });
    var tough = { one: 0, two: 0, three: 0, four: 0 };
    toughts.forEach(function (t) {
      if (t <= 1) tough.one++; else if (t === 2) tough.two++; else if (t === 3) tough.three++; else tough.four++;
    });
    if (missQty) types['Sin resolver'] = missQty;
    return {
      have: n, size: fs, land: land, creatures: cre, spells: spells, types: types,
      missing: missQty, missingNames: miss,
      avgPow: avg(powers), avgTou: avg(toughts), avgCmc: avg(cmcs),
      efficiency: manas ? pts / manas : 0,
      vanilla: vanilla, vanillaTotal: withStats,
      noStats: creCards.length ? creaturesWithoutStats() : [],
      tough: tough, creCards: creCards, curve: curveOf(creCards)
    };
  }

  /* criaturas que el motor tiene en el mazo pero sin F/R (el objeto de la carta llegó
     incompleto): se quedan fuera de las medias y hay que decirlo, no esconderlo */
  function creaturesWithoutStats() {
    var out = [];
    var list = (function () { try { return S.deck.list || []; } catch (e) { return []; } })();
    var all = list.slice();
    try { if (S.commander) all.push({ name: S.commander.name, qty: 1 }); } catch (e) {}
    all.forEach(function (e) {
      var c = (typeof cardFor === 'function' && cardFor(e.name)) || null;
      if (!c || !isCreature(c)) return;
      if (!isFinite(Number(c.pow)) || !isFinite(Number(c.tou))) out.push(e.name);
    });
    return out;
  }

  function curveOf(creCards) {
    var out = [0, 0, 0, 0, 0, 0, 0];
    creCards.forEach(function (c) { out[Math.min(6, Math.max(0, Math.floor(c.cmc)))] += c.qty; });
    return out;
  }

  /* null mientras el mazo no llega a la mitad del formato: con 3 cartas no hay arquetipo */
  function archetype(s) {
    if (!s.have || s.have < s.size * 0.5) return null;
    var r = s.creatures / s.have;
    if (r >= 0.38) return 'aggro';
    if (r <= 0.2 && s.spells / s.have >= 0.3) return 'control';
    return 'midrange';
  }

  /* ---------- recomendaciones ---------- */
  function advice(s, arch) {
    var out = [], fs = s.size, t = targets(arch || 'midrange', fs);
    var range = function (r) { return r[0] + '-' + r[1]; };

    var big = fs >= 90;
    if (arch && big) {
      out.push({
        k: 'arch', t: 'Reparto de Commander',
        d: s.creatures + ' criaturas y ' + s.spells + ' hechizos en ' + s.have + ' cartas: un mazo de 100 suele llevar ' +
           range(t.creatures) + ' criaturas, ' + range(t.spells) + ' hechizos y ' + range(t.lands) + ' tierras, con pico de curva en ' + t.peak + '.'
      });
    } else if (arch) {
      out.push({
        k: 'arch', t: 'Arquetipo: ' + t.name,
        d: s.creatures + ' criaturas y ' + s.spells + ' hechizos en ' + s.have + ' cartas (' +
           pct(s.creatures, s.have) + ' % criaturas). Para ' + t.name.toLowerCase() +
           ' se esperan ' + range(t.creatures) + ' criaturas, ' + range(t.spells) + ' hechizos y ' +
           range(t.lands) + ' tierras, con pico de curva en ' + t.peak + '.'
      });
    } else {
      out.push({
        k: 'arch', t: 'Arquetipo sin definir',
        d: 'Con ' + s.have + ' de ' + fs + ' cartas no se puede fijar: la comparación de abajo usa los rangos de midrange, que son los neutros.'
      });
    }

    if (s.have < fs) out.push({ k: 'warn', t: 'Mazo incompleto', d: 'Tienes ' + s.have + ' de ' + fs + ' cartas: faltan ' + (fs - s.have) + '. Las recomendaciones comparan contra ' + fs + '.' });
    else if (s.have > fs) out.push({ k: 'warn', t: 'Cartas de más', d: 'Llevas ' + s.have + ' para un formato de ' + fs + ': cada carta extra baja la probabilidad de robar las buenas.' });

    if (s.creatures < t.creatures[0]) {
      out.push({ k: 'warn', t: 'Faltan cuerpos', d: 'Tienes ' + s.creatures + ' criaturas y ' + t.name.toLowerCase() + ' empieza en ' + t.creatures[0] + ': faltan ' + (t.creatures[0] - s.creatures) + ' para jugar a mesa.' });
    } else if (s.creatures > t.creatures[1]) {
      out.push({ k: 'warn', t: 'Demasiadas criaturas para ' + t.name.toLowerCase(), d: s.creatures + ' frente a un techo de ' + t.creatures[1] + ': cambia ' + (s.creatures - t.creatures[1]) + ' cuerpos por hechizos.' });
    }
    if (s.spells < t.spells[0]) {
      out.push({ k: 'warn', t: 'Pocos hechizos', d: s.spells + ' de ' + t.spells[0] + ' mínimos: sin removal ni robo, la primera criatura del rival te gana la carrera.' });
    }
    if (s.land < t.lands[0]) {
      out.push({ k: 'warn', t: 'Tierras cortas', d: s.land + ' tierras frente a ' + range(t.lands) + ' esperadas: vas a fallar drops.' });
    } else if (s.land > t.lands[1]) {
      out.push({ k: 'warn', t: 'Tierras de más', d: s.land + ' tierras frente a un techo de ' + t.lands[1] + ': cambia ' + (s.land - t.lands[1]) + ' por cartas que hagan algo.' });
    }

    var c = s.curve, k = fs / 60;
    if (!big && arch === 'aggro' && c[1] < 8 * k) {
      out.push({ k: 'warn', t: 'Faltan jugadas de 2', d: 'Solo ' + c[1] + ' criaturas de 2 manás. Un aggro suele llevar 8-12 de uno y 8-12 de dos para no perder el turno.' });
    }
    if (!big && arch === 'control' && c[3] + c[4] < 4 * k) {
      out.push({ k: 'warn', t: 'Pocos remates', d: 'Con ' + (c[3] + c[4]) + ' criaturas de 3-4 manás, un control se queda sin cerrar: añade 2-3 cuerpos grandes o un planeswalker.' });
    }
    if (s.efficiency && s.efficiency < 1.7) {
      out.push({
        k: big ? 'info' : 'warn', t: 'Cuerpos por debajo del test vainilla',
        d: 'Media ' + s.efficiency.toFixed(2) + ' puntos de F/R por maná; el test pide 2 (2/2 por 2, 3/3 por 3) y baja a ~1,8 en costes altos. ' +
           (big ? 'En Commander es normal (cuerpos de utilidad): solo importa si el mazo gana a base de combatir.' : 'Prioriza cuerpos más eficientes.')
      });
    }
    if (s.missing) {
      out.push({ k: 'info', t: s.missing + (s.missing === 1 ? ' carta sin resolver' : ' cartas sin resolver'), d: s.missingNames.slice(0, 4).map(function (x) { return x.name; }).join(', ') + (s.missingNames.length > 4 ? '…' : '') + '. No entran en los recuentos hasta que Scryfall devuelva su tipo (suele pasar con cartas de aventura, «A // B»).' });
    }
    if (s.vanillaTotal && s.vanilla / s.vanillaTotal < 0.5) {
      out.push({ k: 'info', t: 'Mitad de criaturas por debajo de la curva', d: s.vanilla + ' de ' + s.vanillaTotal + ' cumplen el corte de puntos para su coste. Si no tienen habilidad que lo compense, son carne de removal.' });
    }
    var frag = s.tough.one + s.tough.two;
    if (s.vanillaTotal && frag / s.vanillaTotal > 0.4) {
      out.push({
        k: big ? 'info' : 'warn', t: 'Cuerpos frágiles',
        d: frag + ' de ' + s.vanillaTotal + ' criaturas (' + pct(frag, s.vanillaTotal) + ' %) tienen resistencia 2 o menos: ' +
           (big ? 'en Commander aguantan poco el combate, aunque el removal de 1 daño es raro.' : 'mueren a un Shock o a cualquier bloqueo tonto. Busca resistencia 3-4 en los puestos clave.')
      });
    }
    if (s.avgPow && s.avgTou) {
      var ratio = s.avgPow / s.avgTou;
      if (ratio > 1.35) out.push({ k: 'info', t: 'Mazo de ataque', d: 'Fuerza media ' + s.avgPow.toFixed(1) + ' contra resistencia media ' + s.avgTou.toFixed(1) + ': atacas bien y bloqueas mal. Acompaña con removal para no perder la carrera.' });
      else if (ratio < 0.8) out.push({ k: 'info', t: 'Mazo de aguante', d: 'Resistencia media ' + s.avgTou.toFixed(1) + ' contra fuerza ' + s.avgPow.toFixed(1) + ': aguantas bien, pero tardas en cerrar. Necesitas un remate claro.' });
    }
    if (!big && arch === 'midrange' && s.spells && pct(s.spells, fs) < 12) {
      out.push({ k: 'info', t: 'Pocas respuestas para midrange', d: 'Con ' + pct(s.spells, fs) + ' % de hechizos, un midrange suele necesitar 6-8 de removal y 3-5 de robo.' });
    }
    if (!out.some(function (x) { return x.k === 'warn'; })) {
      out.push({ k: 'ok', t: 'Sin avisos gordos', d: 'Reparto de tipos y cuerpos dentro de lo esperado para ' + t.name.toLowerCase() + ' en ' + fs + ' cartas.' });
    }
    return out;
  }

  /* ---------- pintar ---------- */
  function bar(name, val, max, cls, share) {
    var w = max ? Math.round(val * 100 / max) : 0;
    return '<div class="anabar ' + (cls || '') + '" title="' + esc(name) + ': ' + val + (share ? ' (' + share + ' %)' : '') + '">' +
      '<span class="anabar-name">' + esc(name) + '</span>' +
      '<span class="anabar-track"><i style="width:' + w + '%"></i></span>' +
      '<b>' + val + '</b></div>';
  }

  function emptyHtml(pending) {
    var head = '<div class="anahead"><div><span class="lbl">Análisis del mazo</span>' +
      '<p class="hint" style="margin:6px 0 0">' + esc(fmtLabel()) + ' · ' + (pending || 0) + ' de ' + wanted() + ' cartas</p></div></div>';
    if (pending) {
      return head + '<div class="anaempty"><b>Resolviendo ' + pending + ' ' + (pending === 1 ? 'carta' : 'cartas') + '…</b>' +
        '<p>El mazo ya las tiene, pero todavía no están en la caché de Scryfall. Vuelve a entrar en un momento y saldrán analizadas.</p></div>';
    }
    return head + '<div class="anaempty"><b>El mazo está vacío.</b>' +
      '<p>Añade cartas desde el buscador o genera uno en «Generar» y aquí verás el reparto de tipos, las estadísticas de las criaturas y qué cambiar.</p></div>';
  }

  function render() {
    var box = $('#panelAnalysis');
    if (!box) return;
    var list = entries(), haveN = have();
    if (!list.length) { box.innerHTML = emptyHtml(haveN); return; }

    var s = stats(), arch = archetype(s), t = targets(arch || 'midrange', s.size), recs = advice(s, arch);
    var maxType = Math.max.apply(null, Object.keys(s.types).map(function (k) { return s.types[k]; })) || 1;
    var maxTough = Math.max(s.tough.one, s.tough.two, s.tough.three, s.tough.four) || 1;
    var range = function (r) { return r[0] + '-' + r[1]; };

    box.innerHTML =
      '<div class="anahead"><div><span class="lbl">Análisis del mazo</span>' +
      '<p class="hint" style="margin:6px 0 0">' + esc(fmtLabel()) + ' · ' + s.have + ' de ' + s.size + ' cartas · ' +
      s.creatures + ' criaturas · ' + s.spells + ' hechizos · ' + s.land + ' tierras' +
      (s.missing ? ' · ' + s.missing + ' sin resolver' : '') + '</p></div>' +
      '<span class="pkpill on">' + (arch ? t.name : 'Sin definir') + '</span></div>' +

      '<div class="anagrid">' +
        '<div class="anabox"><h4>Tipos de carta</h4>' +
          Object.keys(s.types).map(function (k) { return bar(k, s.types[k], maxType, '', pct(s.types[k], s.size)); }).join('') +
          '<p class="hint">Objetivo de ' + t.name.toLowerCase() + ': ' + range(t.creatures) +
          ' criaturas, ' + range(t.spells) + ' hechizos y ' + range(t.lands) +
          ' tierras para ' + s.size + ' cartas.</p>' +
        '</div>' +
        '<div class="anabox"><h4>Criaturas</h4>' +
          '<div class="anastats">' +
            '<div><b>' + s.creatures + '</b><span>cuerpos</span></div>' +
            '<div><b>' + s.avgPow.toFixed(1) + '/' + s.avgTou.toFixed(1) + '</b><span>F/R media</span></div>' +
            '<div><b>' + s.avgCmc.toFixed(1) + '</b><span>coste medio</span></div>' +
            '<div><b>' + s.efficiency.toFixed(2) + '</b><span>F+R por maná</span></div>' +
          '</div>' +
          '<p class="hint">El test vainilla pide 2 puntos de F+R por maná hasta 3 manás y uno menos a partir de 4 (4 manás → 7, 5 → 9). ' +
          s.vanilla + ' de ' + s.vanillaTotal + ' cuerpos (' + pct(s.vanilla, s.vanillaTotal) + ' %) llegan a ese corte.</p>' +
          (s.noStats && s.noStats.length
            ? '<p class="hint">' + s.noStats.length + (s.noStats.length === 1 ? ' criatura no entra' : ' criaturas no entran') + ' en las medias por falta de F/R: ' +
              esc(s.noStats.slice(0, 3).join(', ')) + (s.noStats.length > 3 ? '…' : '') + '.</p>'
            : '') +
          '<h4 style="margin-top:10px">Resistencia</h4>' +
          bar('1 · muere a un ping', s.tough.one, maxTough, 't1') +
          bar('2 · muere a Shock', s.tough.two, maxTough, 't2') +
          bar('3 · muere a Rayo', s.tough.three, maxTough, 't3') +
          bar('4+ · aguanta Rayo', s.tough.four, maxTough, 't4') +
          '<p class="hint">La fuerza gana partidas, la resistencia las evita perder: si casi todo es de 2 o menos, el removal barato del rival te limpia.</p>' +
        '</div>' +
        '<div class="anabox"><h4>Curva de criaturas</h4>' +
          '<div class="anacurve">' + s.curve.map(function (v, i) {
            var h = Math.round(v * 46 / (Math.max.apply(null, s.curve) || 1));
            return '<div class="anabar-col" title="' + (i === 6 ? '6+' : i) + ' maná: ' + v + '"><i style="height:' + h + 'px"></i><b>' + (i === 6 ? '6+' : i) + '</b></div>';
          }).join('') + '</div>' +
          '<p class="hint">Pico esperado para ' + t.name.toLowerCase() + ': ' + t.peak + ' manás.</p>' +
          '<h4 style="margin-top:10px">Cuerpos más grandes</h4>' +
          (s.creCards.slice().sort(function (x, y) { return (y.pow + y.tou) - (x.pow + x.tou); }).slice(0, 5)
            .map(function (c) { return '<div class="anarow"><b>' + esc(c.name) + '</b><span>' + c.pow + '/' + c.tou + ' · ' + c.cmc + ' maná</span></div>'; }).join('') ||
            '<p class="hint">Ninguna criatura con F/R en el mazo.</p>') +
        '</div>' +
      '</div>' +

      '<h4 class="ana-h">Recomendaciones</h4><ul class="anarecs">' +
        recs.map(function (r) {
          return '<li class="' + esc(r.k) + '"><b>' + esc(r.t) + '</b> ' + esc(r.d) + '</li>';
        }).join('') + '</ul>' +
      '<p class="hint" style="margin-top:10px">Teoría: test vainilla (MTG Wiki / Star City Games) y reparto por arquetipo de las guías de 60 cartas ' +
      '(ManaBuilder, Wizards of the Coast: aggro 26-30 criaturas, midrange 22-26, control 8-14). Commander usa la tabla de 100 (36-38 tierras).</p>';
  }

  window.__deckAnalysis = { version: 'deck-analysis 2', stats: stats, archetype: archetype, advice: advice, targets: targets, render: render };

  /* pintar al cambiar de modo y cuando el mazo cambia */
  var pendingPaint = null;
  function schedule() {
    if (pendingPaint) return;
    pendingPaint = setTimeout(function () {
      pendingPaint = null;
      var p = $('#panelAnalysis');
      if (p && !p.hidden) render();
    }, 120);
  }
  /* enganchar los dos repintados del constructor: renderAll (formato/ajustes) y renderDeck
     (añadir cartas, comandante, deshacer), que es el que se usa al tocar el mazo */
  ['renderAll', 'renderDeck'].forEach(function (name) {
    var base = window[name];
    if (typeof base !== 'function') return;
    window[name] = function () { var r = base.apply(this, arguments); schedule(); return r; };
  });
  /* en una pestaña en segundo plano los temporizadores van a ralentí: repintar al volver */
  document.addEventListener('visibilitychange', function () { if (!document.hidden) schedule(); });
  window.addEventListener('focus', schedule);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', schedule);
  else schedule();
})();
