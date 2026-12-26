/* Vestuario: viste la marca segun la fecha de Lima, sin tocar el logo.
   Uso:  <script src="/vestuario/vestuario.js" data-marca="sol" defer></script>     (scp.pe)
         <script src="/vestuario/vestuario.js" data-marca="luna" defer></script>    (mercadomedialuna.com)
   Las piezas, ventanas y saludos viven en calendario.json; el arte, en trajes/<pieza>/<marca>-<parte>.svg.
   Si algo falla (red, JSON, un SVG), la pagina se queda como estaba: vestirse nunca es requisito.
   Vista previa: ?traje=navidad  o  ?fecha=2027-07-28   (?traje=ninguno la apaga). En los dominios publicos solo
   se ven las piezas aprobadas; los borradores se ven en local y en las direcciones de vista previa. */
(function () {
  'use strict';

  /* ---------- fechas: funciones puras, probadas en vestuario-taller/probar.mjs ---------- */
  var DIA = 86400000;
  function dia(a, m, d) { return Math.round(Date.UTC(a, m - 1, d) / DIA); }
  function leer(iso) { var p = String(iso).split('-').map(Number); return dia(p[0], p[1], p[2]); }
  function escribir(n) { return new Date(n * DIA).toISOString().slice(0, 10); }
  /* domingo de Pascua, calendario gregoriano (Meeus/Jones/Butcher) */
  function pascua(a) {
    var g = a % 19, c = Math.floor(a / 100), h = (c - Math.floor(c / 4) - Math.floor((8 * c + 13) / 25) + 19 * g + 15) % 30;
    var i = h - Math.floor(h / 28) * (1 - Math.floor(29 / (h + 1)) * Math.floor((21 - g) / 11));
    var j = (a + Math.floor(a / 4) + i + 2 - c + Math.floor(c / 4)) % 7, l = i - j;
    var m = 3 + Math.floor((l + 40) / 44);
    return dia(a, m, l + 28 - 31 * Math.floor(m / 4));
  }
  /* ancla: {fija:"12-25"} | {semana:[mes, n, diaSemana]} (n=-1: el ultimo; domingo=0) | {pascua:dias} | {lista:["2027-02-14"]} */
  function ancla(regla, a) {
    if (regla.fija) { var f = regla.fija.split('-').map(Number); return dia(a, f[0], f[1]); }
    if (regla.semana) {
      var mes = regla.semana[0], n = regla.semana[1], ds = regla.semana[2];
      if (n > 0) { var p = dia(a, mes, 1); return p + (ds - new Date(p * DIA).getUTCDay() + 7) % 7 + (n - 1) * 7; }
      var u = dia(a, mes + 1, 1) - 1; return u - (new Date(u * DIA).getUTCDay() - ds + 7) % 7;
    }
    if (typeof regla.pascua === 'number') return pascua(a) + regla.pascua;
    if (regla.lista) { for (var i = 0; i < regla.lista.length; i++) if (regla.lista[i].slice(0, 4) === String(a)) return leer(regla.lista[i]); }
    return null;
  }
  function ventana(pieza, a) {
    var x = ancla(pieza.ancla, a);
    return x === null ? null : { ancla: x, desde: x - (pieza.antes || 0), hasta: x + (pieza.despues || 0) };
  }
  /* de las piezas que tocan hoy gana la mas corta (lo puntual pasa por encima de la temporada); la que dice "cede" se aparta si toca la otra */
  function piezaDe(cal, hoy, marca, conBorradores) {
    var a = +escribir(hoy).slice(0, 4), tocan = [];
    (cal.piezas || []).forEach(function (p) {
      if (!p[marca] || (!p.aprobada && !conBorradores)) return;
      [a - 1, a, a + 1].forEach(function (y) {
        var v = ventana(p, y);
        if (v && hoy >= v.desde && hoy <= v.hasta) tocan.push({ p: p, largo: v.hasta - v.desde });
      });
    });
    tocan = tocan.filter(function (x) { return !tocan.some(function (y) { return y.p.id === x.p.cede; }); });
    var gana = tocan.reduce(function (m, x) { return !m || x.largo < m.largo ? x : m; }, null);
    return gana && gana.p;
  }
  var fechas = { dia: dia, leer: leer, escribir: escribir, pascua: pascua, ancla: ancla, ventana: ventana, piezaDe: piezaDe };
  if (typeof module !== 'undefined' && module.exports) module.exports = fechas;
  if (typeof document === 'undefined') return;

  /* ---------- perchas: donde se cuelga cada parte en cada web ---------- */
  var PERCHAS = {
    luna: {
      logos: '.nav .brand-mark, .pie .brand-mark', hero: '.hero', pie: '.pie',
      icono: ['-150 -196 300 300', '#0F2A44',
        '<path transform="rotate(-45)" d="M 50.176 -86.5 A 100 100 0 1 0 50.176 86.5 A 88 88 0 1 1 50.176 -86.5 Z" fill="#F2A93B"/>']
    },
    sol: {
      logos: '.nav .logo, .pie .logo', vista: '-13.96 -117.96 376.96 143.92', hero: '.hero', pie: '.pie', suelo: '.pie .horizonte',
      icono: ['-7 -164 194 194', '',
        '<path fill="#C9663F" d="M89.2 -61.2L119.2 -61.2L119.2 -32.01C136.67 -31.62 151.9 -43.84 155.31 -60.98C158.72 -78.12 149.32 -95.24 133.02 -101.56C116.73 -107.88 98.25 -101.59 89.2 -86.64Z"/><path fill="#2B2B2B" d="M0 0L0 -30L30 -30L30 -62L60 -62L60 -94L90 -94L90 -62L120 -62L120 -30L150 -30L150 -46L180 -46L180 0Z"/><path fill="#8F3F22" d="M0 0L180 0L180 12L0 12Z"/>']
    }
  };
  var guion = document.currentScript, marca = guion && guion.getAttribute('data-marca'), percha = PERCHAS[marca];
  if (!percha || !window.fetch || !window.DOMParser) return;
  var base = new URL('.', guion.src).href, NS = 'http://www.w3.org/2000/svg';
  var $ = function (s) { return document.querySelector(s); };

  function hoyEnLima() {
    try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); }
    catch (e) { return new Date(Date.now() - 5 * 3600000).toISOString().slice(0, 10); }
  }
  function pedir(ruta) {
    return fetch(base + ruta).then(function (r) { if (!r.ok) throw new Error(ruta + ' ' + r.status); return r; });
  }
  function svg(ruta) {
    return pedir(ruta).then(function (r) { return r.text(); }).then(function (t) {
      var raiz = new DOMParser().parseFromString(t, 'image/svg+xml').documentElement;
      if (raiz.nodeName !== 'svg' || raiz.getElementsByTagName('parsererror').length) throw new Error('SVG invalido: ' + ruta);
      return raiz;
    });
  }
  function estilos() {
    return new Promise(function (ok, mal) {
      var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = base + 'vestuario.css'; l.onload = ok; l.onerror = mal; document.head.appendChild(l);
    });
  }

  /* el accesorio se dibuja en las coordenadas del propio logo: una capa detras y otra delante, el logo intacto en medio */
  function vestirLogo(caja, arte, estrena) {
    var original = caja.querySelector('svg'), vista = percha.vista || (original && original.getAttribute('viewBox'));
    if (!vista) return;
    /* si el logo tiene su propia entrada (la luna que sube), se espera a que termine: primero sale la luna, despues se viste */
    var propias = original && original.getAnimations ? original.getAnimations().map(function (a) { return a.finished; }) : [];
    return Promise.all(propias).catch(function () {}).then(function () { colgar(caja, arte, vista, estrena); });
  }
  function colgar(caja, arte, vista, estrena) {
    caja.classList.add('v-percha');
    ['atras', 'delante'].forEach(function (capa) {
      var g = arte.querySelector('[data-capa="' + capa + '"]');
      if (!g) return;
      var s = document.createElementNS(NS, 'svg');
      s.setAttribute('viewBox', vista); s.setAttribute('aria-hidden', 'true'); s.setAttribute('focusable', 'false');
      s.setAttribute('class', 'v-capa v-' + capa + (estrena ? ' v-estrena' : ''));
      [].forEach.call(arte.querySelectorAll('svg > defs, svg > style'), function (d) { s.appendChild(document.importNode(d, true)); });
      s.appendChild(document.importNode(g, true));
      if (capa === 'atras') caja.insertBefore(s, caja.firstChild); else caja.appendChild(s);
    });
  }
  function vestirIcono(arte) {
    var capa = function (n) { var g = arte.querySelector('[data-capa="' + n + '"]'); return g ? new XMLSerializer().serializeToString(g) : ''; };
    var i = percha.icono, defs = [].map.call(arte.querySelectorAll('svg > defs'), function (d) { return new XMLSerializer().serializeToString(d); }).join('');
    /* un traje que no usa el espacio de arriba puede pedir su propio encuadre con data-icono: a 16 px cada punto cuenta */
    var vista = arte.getAttribute('data-icono') || i[0], c = vista.split(' ');
    var fondo = i[1] && '<rect x="' + c[0] + '" y="' + c[1] + '" width="' + c[2] + '" height="' + c[3] + '" fill="' + i[1] + '"/>';
    var txt = '<svg xmlns="' + NS + '" viewBox="' + vista + '" color="' + (marca === 'luna' ? '#F6F2EA' : '#2B2B2B') + '">' + defs + fondo + capa('atras') + i[2] + capa('delante') + '</svg>';
    /* solo se viste cuando alguien usa la pagina: Google pide un icono estable y puede tardar semanas en volver a leerlo,
       asi el buscador siempre ve el de siempre */
    var gestos = ['pointermove', 'pointerdown', 'keydown', 'scroll'], puesto = false;
    function poner() {
      if (puesto) return; puesto = true;
      gestos.forEach(function (g) { removeEventListener(g, poner); });
      [].forEach.call(document.querySelectorAll('link[rel="icon"]'), function (l) { l.parentNode.removeChild(l); });
      var n = document.createElement('link'); n.rel = 'icon'; n.type = 'image/svg+xml'; n.href = 'data:image/svg+xml,' + encodeURIComponent(txt); document.head.appendChild(n);
    }
    gestos.forEach(function (g) { addEventListener(g, poner, { passive: true }); });
  }
  function lienzo(clase, arte) {
    var d = document.createElement('div'); d.className = clase; d.setAttribute('aria-hidden', 'true'); d.appendChild(document.importNode(arte, true)); return d;
  }

  function vestir(pieza) {
    var t = pieza[marca], partes = t.partes || ['logo'], hero = $(percha.hero), pie = $(percha.pie), ruta = 'trajes/' + pieza.id + '/' + marca + '-';
    var pide = function (p) { return partes.indexOf(p) < 0 ? null : svg(ruta + p + '.svg'); };
    return Promise.all([pide('logo'), hero && pide('cenefa'), pie && pide('pie'), estilos()]).then(function (a) {
      var llave = 'v:' + pieza.id, estrena = true;
      try { estrena = !sessionStorage.getItem(llave); sessionStorage.setItem(llave, '1'); } catch (e) {}
      var r = document.documentElement, logos = []; r.setAttribute('data-vestuario', marca);
      if (a[0]) { logos = [].map.call(document.querySelectorAll(percha.logos), function (c) { return vestirLogo(c, a[0], estrena); }); vestirIcono(a[0]); }
      if (a[1]) hero.insertBefore(lienzo('v-cenefa', a[1]), hero.firstChild);
      if (a[2]) {
        var suelo = percha.suelo && $(percha.suelo), escena = lienzo('v-pie', a[2]);
        if (suelo) { suelo.parentNode.insertBefore(escena, suelo); suelo.hidden = true; suelo.style.display = 'none'; } else pie.insertBefore(escena, pie.firstChild);
      }
      if (t.saludo && hero) {
        var s = document.createElement('p'); s.className = 'v-saludo'; s.textContent = t.saludo; hero.insertBefore(s, hero.firstChild);
        /* la cenefa arranca donde termina la etiqueta: nunca pasa por detras del texto; si no le queda sitio, no sale */
        var cordel = $('.v-cenefa'), acomodar = function () {
          r.style.setProperty('--v-etiqueta', Math.ceil(s.offsetWidth) + 'px');
          if (cordel) cordel.classList.toggle('v-sin-lugar', hero.clientWidth - s.offsetLeft - s.offsetWidth < 100);
        };
        acomodar(); addEventListener('resize', acomodar, { passive: true });
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(acomodar);
      }
      return Promise.all(logos).then(function () { r.setAttribute('data-traje', pieza.id); });
    });
  }

  var q = new URLSearchParams(location.search), publica = /^(www\.)?(scp\.pe|mercadomedialuna\.com)$/.test(location.hostname);
  pedir('calendario.json').then(function (r) { return r.json(); }).then(function (cal) {
    var pedido = q.get('traje'), fecha = q.get('fecha'), pieza = null;
    if (pedido) pieza = (cal.piezas || []).filter(function (p) { return p.id === pedido && p[marca] && (p.aprobada || !publica); })[0];
    else if (cal.encendido || !publica) pieza = piezaDe(cal, leer(/^\d{4}-\d\d-\d\d$/.test(fecha || '') ? fecha : hoyEnLima()), marca, !publica && !!fecha);
    return pieza && vestir(pieza);
  }).catch(function (e) { if (!publica && window.console) console.warn('vestuario:', e.message); });
})();
