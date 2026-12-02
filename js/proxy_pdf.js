/* PDF de proxies a tamaño real (js/proxy_pdf.js), sin dependencias.
 *
 * Es el mismo planteamiento que usan los impresores de proxies de MTG (MTG Print, MTGPress,
 * mtgproxy): no se manda al navegador una página HTML a «imprimir», se compone un PDF con la
 * hoja A4 exacta (595,28 × 841,89 pt) y cada carta dibujada en coordenadas milimétricas
 * (63 × 88 mm), de modo que al imprimir al 100 % la carta mide lo que una real. El HTML de
 * antes dependía de que el diálogo de impresión no escalara y redondeaba la rejilla.
 *
 *   window.proxyPdf.build(opts) -> Promise<Uint8Array>
 *   window.proxyPdf.save(bytes, file)
 *
 * opts:
 *   pages   [[url, url…], …]   hasta 9 anversos por hoja, en orden de lectura
 *   back    url del reverso (opcional: si está, detrás de cada hoja va una de reversos)
 *   foot    function(info) -> texto del pie; info = {kind:'anverso'|'reverso', page, total, cards}
 *   marks   líneas de corte (por defecto sí)
 *   big     intenta la imagen `large` (672×936, 272 ppp) en vez de `normal` (488×680)
 *   onProgress(done, total)
 *
 * Los JPEG de Scryfall se incrustan tal cual (filtro DCTDecode, sin recomprimir). Lo que no
 * sea JPEG baseline —el dorso WebP, el SVG de recambio— se reescala con un canvas a JPEG.
 */
(function () {
  'use strict';
  var MM = 72 / 25.4;                       /* 2,8346 pt por mm */
  var PAGE_W = 210 * MM, PAGE_H = 297 * MM;
  var CARD_W = 63 * MM, CARD_H = 88 * MM;
  /* coordenadas de la rejilla en mm: 3×63 = 189 y 3×88 = 264 quedan centrados en A4
     (10,5 mm a los lados y 16,5 mm arriba y abajo) */
  var COL_X = [0, 1, 2].map(function (i) { return (210 - 189) / 2 + i * 63; });
  var ROW_Y = [0, 1, 2].map(function (i) { return (297 - 264) / 2 + i * 88; });
  var PER_SHEET = 9;
  var MAX_PAR = 6;
  var WIN = { '\u00b7': 0xB7, '\u2013': 0x96, '\u2014': 0x97, '\u2018': 0x91, '\u2019': 0x92,
    '\u201c': 0x93, '\u201d': 0x94, '\u2026': 0x85, '\u20ac': 0x80, '\u2022': 0x95 };

  function n2(v) { return (Math.round(v * 100) / 100).toString(); }

  /* código fuente del PDF → bytes Latin-1/WinAnsi, byte a byte y sin tocar nada: los flujos
     de contenido son sintaxis, no texto, y escapar sus paréntesis los rompe */
  function rawBytes(s) {
    var out = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      out[i] = c < 256 ? c : (WIN[s.charAt(i)] || 63);
    }
    return out;
  }

  /* interior de un string literal de PDF: solo hay que escapar la barra y los paréntesis */
  function litInner(s) {
    return String(s).replace(/[\\()]/g, function (c) { return '\\' + c; });
  }

  /* dimensiones y componentes de un JPEG, para /Width /Height y /ColorSpace; null si no es
     baseline legible por un visor de PDF (progresivo o CMYK — esos se recomprimen) */
  function jpegInfo(b) {
    if (!b || b.length < 4 || b[0] !== 0xFF || b[1] !== 0xD8) return null;
    var i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xFF) { i++; continue; }
      var m = b[i + 1];
      if (m === 0xD8 || m === 0x01 || (m >= 0xD0 && m <= 0xD7)) { i += 2; continue; }
      if (m === 0xD9 || m === 0xDA) return null;
      var len = (b[i + 2] << 8) | b[i + 3];
      if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) {
        var comps = b[i + 9];
        if (m !== 0xC0 || comps !== 3 && comps !== 1) return null;   /* solo baseline 1/3 canales */
        return { h: (b[i + 5] << 8) | b[i + 6], w: (b[i + 7] << 8) | b[i + 8], comps: comps };
      }
      i += 2 + len;
    }
    return null;
  }

  function reencode(blob) {
    return new Promise(function (res, rej) {
      var img = new Image(), url = URL.createObjectURL(blob);
      img.onload = function () {
        var c = document.createElement('canvas');
        c.width = img.naturalWidth || 480;
        c.height = img.naturalHeight || 680;
        var g = c.getContext('2d');
        g.fillStyle = '#111'; g.fillRect(0, 0, c.width, c.height);
        g.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(function (bb) {
          if (!bb) { rej(new Error('no se pudo codificar la imagen')); return; }
          bb.arrayBuffer().then(function (ab) { res(new Uint8Array(ab)); });
        }, 'image/jpeg', 0.92);
      };
      img.onerror = function () { URL.revokeObjectURL(url); rej(new Error('no se pudo leer la imagen')); };
      img.src = url;
    });
  }

  /* descarga una imagen y devuelve {bytes, w, h, comps} lista para un XObject */
  function grab(url) {
    return fetch(url, { mode: 'cors', credentials: 'omit' })
      .then(function (r) {
        if (!r.ok) throw new Error(r.status + ' ' + url);
        return r.blob();
      })
      .then(function (blob) {
        return blob.arrayBuffer().then(function (ab) {
          var u8 = new Uint8Array(ab), info = jpegInfo(u8);
          if (info) return { bytes: u8, w: info.w, h: info.h, comps: info.comps };
          return reencode(blob).then(function (re) {
            var i2 = jpegInfo(re);
            if (!i2) throw new Error('imagen no convertible: ' + url);
            return { bytes: re, w: i2.w, h: i2.h, comps: i2.comps };
          });
        });
      });
  }

  /* descargas en paralelo con tope, avisando del progreso */
  function pool(urls, limit, fn, onProgress) {
    var out = new Array(urls.length), next = 0, done = 0;
    return new Promise(function (res, rej) {
      var failed = false;
      function step() {
        if (failed) return;
        if (next >= urls.length) { if (done === urls.length) res(out); return; }
        var k = next++;
        fn(urls[k]).then(function (v) {
          out[k] = v; done++;
          if (onProgress) onProgress(done, urls.length);
          if (done === urls.length) res(out); else step();
        }, function (e) { failed = true; rej(e); });
      }
      for (var i = 0; i < Math.min(limit, urls.length); i++) step();
      if (!urls.length) res(out);
    });
  }

  /* ---------- escritor de PDF ---------- */
  function Doc() { this.slots = []; }
  Doc.prototype.reserve = function () { this.slots.push(null); return this.slots.length; };
  Doc.prototype.put = function (id, dict, stream) {
    this.slots[id - 1] = { dict: dict, stream: stream || null };
  };
  Doc.prototype.render = function (root) {
    var chunks = [], len = 0, offs = [], i;
    function add(x) {
      var b = typeof x === 'string' ? rawBytes(x) : x;
      chunks.push(b); len += b.length;
    }
    add('%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n');
    for (i = 0; i < this.slots.length; i++) {
      var s = this.slots[i];
      offs[i] = len;
      add((i + 1) + ' 0 obj\n');
      add(s.dict);
      if (s.stream) {
        add('\nstream\n');
        add(s.stream);
        add('\nendstream');
      }
      add('\nendobj\n');
    }
    var xref = len, count = this.slots.length + 1;
    add('xref\n0 ' + count + '\n0000000000 65535 f \n');
    for (i = 0; i < this.slots.length; i++) {
      add(('0000000000' + offs[i]).slice(-10) + ' 00000 n \n');
    }
    add('trailer\n<< /Size ' + count + ' /Root ' + root + ' 0 R >>\nstartxref\n' + xref + '\n%%EOF\n');
    var total = 0;
    chunks.forEach(function (c) { total += c.length; });
    var out = new Uint8Array(total), at = 0;
    chunks.forEach(function (c) { out.set(c, at); at += c.length; });
    return out;
  };

  function cardOps(xMm, topMm, name) {
    /* x en mm desde la izquierda; top en mm desde arriba hasta el borde superior de la carta;
       el PDF cuenta desde abajo, de ahí el PAGE_H - … */
    var y = PAGE_H - topMm * MM - CARD_H;
    return 'q\n' + n2(CARD_W) + ' 0 0 ' + n2(CARD_H) + ' ' + n2(xMm * MM) + ' ' + n2(y) + ' cm\n/' + name + ' Do\nQ\n';
  }

  function markOps() {
    /* líneas de corte por los bordes de cada carta, 4 mm más allá de la rejilla por la margen */
    var x0 = COL_X[0], y0 = ROW_Y[0], x1 = COL_X[2] + 63, y1 = ROW_Y[2] + 88;
    var over = 4, s = 'q\n0.3 w\n0.72 G\n';
    COL_X.concat([x1]).forEach(function (x) {
      s += n2(x * MM) + ' ' + n2(PAGE_H - (y0 - over) * MM) + ' m ' + n2(x * MM) + ' ' +
        n2(PAGE_H - (y1 + over) * MM) + ' l S\n';
    });
    ROW_Y.concat([y1]).forEach(function (y) {
      s += n2((x0 - over) * MM) + ' ' + n2(PAGE_H - y * MM) + ' m ' + n2((x1 + over) * MM) + ' ' +
        n2(PAGE_H - y * MM) + ' l S\n';
    });
    return s + 'Q\n';
  }

  function footOps(text) {
    return 'BT\n/F1 7 Tf\n0.5 g\n' + n2(COL_X[0] * MM) + ' ' + n2(4 * MM) + ' Td\n(' +
      litInner(text) + ') Tj\nET\n';
  }

  function build(opts) {
    var pages = (opts.pages || []).map(function (p) { return (p || []).slice(0, PER_SHEET); });
    var withBack = !!opts.back;
    var marks = opts.marks !== false;
    var foot = opts.foot || null;
    var total = 0;
    pages.forEach(function (p) { total += p.length; });

    /* 1. URLs únicas; con `big` se pide la versión de 672×936 y se cae a la normal si falla */
    var urls = [], index = {};
    function want(u) {
      if (!u) return -1;
      var big = opts.big !== false && u.indexOf('/normal/') > 0 ? u.replace('/normal/', '/large/') : u;
      if (!(big in index)) { index[big] = urls.length; urls.push(big); }
      return index[big];
    }
    var grid = pages.map(function (p) { return p.map(want); });
    var backId = withBack ? want(opts.back) : -1;

    return pool(urls, MAX_PAR, function (u) {
      return grab(u).catch(function (e) {
        /* si la versión grande no existe, vale la que venía en el cubo */
        var alt = u.replace('/large/', '/normal/');
        if (alt !== u) return grab(alt);
        throw e;
      });
    }, opts.onProgress).then(function (imgs) {
      var doc = new Doc();
      var cat = doc.reserve();          /* 1 catálogo */
      var pagesId = doc.reserve();      /* 2 árbol de páginas */
      var fontId = doc.reserve();       /* 3 Helvetica */
      var imgRef = imgs.map(function (im) {
        var id = doc.reserve();
        doc.put(id, '<< /Type /XObject /Subtype /Image /Width ' + im.w + ' /Height ' + im.h +
          ' /ColorSpace ' + (im.comps === 1 ? '/DeviceGray' : '/DeviceRGB') +
          ' /BitsPerComponent 8 /Filter /DCTDecode /Length ' + im.bytes.length + ' >>', im.bytes);
        return { id: id, name: 'Im' + id };
      });

      var kids = [], out = 0;
      function sheet(ids, kind, no) {
        out++;
        var content = '', used = [];
        ids.forEach(function (k, i) {
          if (k < 0) return;
          var ref = imgRef[k];
          content += cardOps(COL_X[i % 3], ROW_Y[Math.floor(i / 3)], ref.name);
          if (used.indexOf(ref) < 0) used.push(ref);
        });
        if (marks) content += markOps();
        if (foot) {
          content += footOps(foot({ kind: kind, sheet: no, total: pages.length, cards: total }));
        }
        var res = '<< /Font << /F1 ' + fontId + ' 0 R >>';
        if (used.length) {
          res += ' /XObject << ' + used.map(function (r) {
            return '/' + r.name + ' ' + r.id + ' 0 R';
          }).join(' ') + ' >>';
        }
        res += ' >>';
        var cId = doc.reserve();
        var cBytes = rawBytes(content);
        doc.put(cId, '<< /Length ' + cBytes.length + ' >>', cBytes);
        var pId = doc.reserve();
        doc.put(pId, '<< /Type /Page /Parent ' + pagesId + ' 0 R /MediaBox [0 0 ' +
          n2(PAGE_W) + ' ' + n2(PAGE_H) + '] /Resources ' + res + ' /Contents ' + cId + ' 0 R >>');
        kids.push(pId);
      }
      for (var i = 0; i < grid.length; i++) {
        sheet(grid[i], 'anverso', i + 1);
        if (withBack) {
          /* mismo número de huecos que el anverso, para que el corte coincida al girar */
          sheet(grid[i].map(function () { return backId; }), 'reverso', i + 1);
        }
      }

      doc.put(cat, '<< /Type /Catalog /Pages ' + pagesId + ' 0 R >>');
      doc.put(pagesId, '<< /Type /Pages /Kids [' + kids.map(function (k) { return k + ' 0 R'; })
        .join(' ') + '] /Count ' + kids.length + ' >>');
      doc.put(fontId, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
      return doc.render(cat);
    });
  }

  function save(bytes, file) {
    var blob = new Blob([bytes], { type: 'application/pdf' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = file || 'proxies.pdf';
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
    return bytes.length;
  }

  window.proxyPdf = {
    build: build,
    save: save,
    card: [63, 88],
    sheet: [210, 297]
  };
})();
