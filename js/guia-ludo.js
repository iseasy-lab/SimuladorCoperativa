/* =====================================================================
   Ludo articulado (HU-G01, pantalla 01). Motor de animación de Rin, portado SIN cambios de diseño
   desde guia/pantalla-01-login/guia-login.js (spec v6, §3, §5 y §7):
   árbol de 18 capas WebP con pivotes, aleteo, saludo, señalar, patas de vuelo, cabeza de perfil,
   cejas, capa ondulante y vuelo de 8 s por «offset-path». Todo con Web Animations API.
   - Sin bucles infinitos (aleteoContinuo, que solo servía al laboratorio, no se porta).
   - Sin innerHTML. Sin dependencias.
   - Con prefers-reduced-motion no se crea ninguna animación y el vuelo no existe.
   API: window.GuiaLudo = { configurar, nodo, saludar, senalar, duracionSaludo, volar, reducido, vuelo, poses, ciclo }
   ===================================================================== */
(function (global) {
  'use strict';
  var document = global.document;
  var A_LUDO = 'assets/ludo/';
  var mqReducido = global.matchMedia ? global.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  function reducido() { return !!mqReducido.matches; }
  function el(tag, attrs, texto) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (texto != null) n.textContent = texto;
    return n;
  }

  /* ---------- Ludo articulado: 18 capas recortadas del PNG oficial + Web Animations API ---------- */
  /* Árbol (cada nodo ocupa el lienzo completo 640×552 y gira sobre su pivote de assets/ludo/pivotes.json):
     .ludo > .ludo__voltea (scaleX ±1: cambia de sentido) > .ludo__inclina (cabeceo según la trayectoria)
       > .ludo__bote (sube y baja con cada aleteo) >
         sombra · ala--atras [ mano--atras [mano], brazo ] · capa [ capa-punta [punta], capa ] ·
         pata--izq · pata--der · cuerpo · escudo · ala--frente [ mano--frente [mano], brazo ] · bufanda ·
         cabeza [ base · ojo-cerca · pico · ojo-lejos · ceja-cerca · ceja-lejos ]
     La mano va DEBAJO de su brazo: la junta (arco alrededor de la muñeca) se desliza sobre sí misma y no abre hueco.
     Las patas van DETRÁS del cuerpo y llevan un muslo oculto hasta la cadera: al girar no se despegan.
     De perfil (solo en vuelo): el ojo cercano se desliza y se apaga, el lejano queda como único ojo y el pico
     sale por delante de la cara. Las cejas acompañan el giro: la cercana (con su penacho) se desliza, se
     acorta y se apaga con su ojo; la lejana gira hacia atrás sobre su raíz y se estrecha. El volteo del vuelo hace que el perfil mire siempre hacia donde va. */
  function capaImg(n, cls) {
    return el('img', { 'class': 'ludo__img' + (cls ? ' ' + cls : ''), src: A_LUDO + 'ludo-' + n + '.webp', alt: '', draggable: 'false' });
  }
  function grupo(cls, hijos) { var s = el('span', { 'class': cls }); hijos.forEach(function (h) { s.appendChild(h); }); return s; }
  function alaNodo(lado) {
    return grupo('ludo__ala ludo__ala--' + lado, [grupo('ludo__mano ludo__mano--' + lado, [capaImg('ala-' + lado + '-mano')]),
      capaImg('ala-' + lado + '-brazo')]);
  }
  function ludoNodo() {
    var bote = grupo('ludo__bote', [
      alaNodo('atras'),
      grupo('ludo__capa', [grupo('ludo__capa-punta', [capaImg('capa-punta')]), capaImg('capa')]),
      capaImg('pata-izq', 'ludo__pata ludo__pata--izq'), capaImg('pata-der', 'ludo__pata ludo__pata--der'),
      capaImg('cuerpo'), capaImg('escudo', 'ludo__escudo'),
      alaNodo('frente'),
      capaImg('bufanda'),
      grupo('ludo__cabeza', [capaImg('cabeza'), capaImg('ojo-cerca', 'ludo__ojo-cerca'), capaImg('pico', 'ludo__pico'),
        capaImg('ojo-lejos', 'ludo__ojo-lejos'), capaImg('ceja-cerca', 'ludo__ceja-cerca'), capaImg('ceja-lejos', 'ludo__ceja-lejos')])]);
    bote.insertBefore(capaImg('sombra', 'ludo__sombra'), bote.firstChild);
    var wrap = el('span', { 'class': 'ludo', 'aria-hidden': 'true' });
    wrap.appendChild(grupo('ludo__voltea', [grupo('ludo__inclina', [bote])]));
    return wrap;
  }
  function partes(l) {
    var q = function (s) { return l.querySelector(s); };
    return { voltea: q('.ludo__voltea'), inclina: q('.ludo__inclina'), bote: q('.ludo__bote'),
      hf: q('.ludo__ala--frente'), mf: q('.ludo__mano--frente'), ha: q('.ludo__ala--atras'), ma: q('.ludo__mano--atras'),
      cb: q('.ludo__capa'), cp: q('.ludo__capa-punta'), cab: q('.ludo__cabeza'), esc: q('.ludo__escudo'),
      pi: q('.ludo__pata--izq'), pd: q('.ludo__pata--der'), so: q('.ludo__sombra'),
      oc: q('.ludo__ojo-cerca'), ol: q('.ludo__ojo-lejos'), pc: q('.ludo__pico'),
      cc: q('.ludo__ceja-cerca'), cl: q('.ludo__ceja-lejos') };
  }

  /* Poses (grados CSS, + = horario). h = hombro, m = muñeca, e = escala X de la mano (se pliega hacia la muñeca).
     Ala del frente (apunta a la izquierda): + sube la punta. Ala de atrás (apunta a la derecha): − sube la punta.
     b = bote del cuerpo (% de alto, + baja) · cb/cp = capa base/punta (+ levanta la punta). */
  var POSE = {
    reposo:  { hf: 0,   mf: 0,   ef: 1,    ha: 0,   ma: 0,   ea: 1,    b: 0,    cb: 0, cp: 0 },
    arriba:  { hf: 30,  mf: -16, ef: 0.9,  ha: -22, ma: 12,  ea: 0.92, b: 1.5,  cb: 2, cp: -4 },  /* arriba; la mano aún plegada */
    golpe:   { hf: 22,  mf: 12,  ef: 1.04, ha: -16, ma: -8,  ea: 1.03, b: 1,    cb: 2, cp: -2 },  /* empieza el golpe: la mano se abre */
    abajo:   { hf: -18, mf: 10,  ef: 1.04, ha: 12,  ma: -6,  ea: 1.03, b: -2.5, cb: 3, cp: 6 },   /* golpe completo, ala extendida; la punta va detrás */
    recobro: { hf: 0,   mf: -30, ef: 0.84, ha: 0,   ma: 22,  ea: 0.86, b: -1,   cb: 2, cp: 3 },   /* sube el brazo con la mano plegada hacia el cuerpo */
    subida:  { hf: 22,  mf: -26, ef: 0.86, ha: -16, ma: 20,  ea: 0.88, b: 1,    cb: 2, cp: -2 },
    planeo:  { hf: 8,   mf: 4,   ef: 1.03, ha: -6,  ma: -3,  ea: 1.02, b: 0,    cb: 1, cp: 0 },
    senala:  { hf: 0,   mf: 0,   ef: 1,    ha: -14, ma: -10, ea: 1.03, b: 0,    cb: 0, cp: 0 }
  };
  var EASE = {
    golpe: 'cubic-bezier(.3,0,.3,1)',      /* golpe hacia abajo: arranca con fuerza */
    recobro: 'cubic-bezier(.45,0,.55,1)',  /* recobro y transiciones suaves */
    abre: 'cubic-bezier(.4,0,.6,1)',       /* la mano se abre arriba */
    sale: 'cubic-bezier(.2,0,0,1)',        /* entrar en planeo / posarse */
    entra: 'cubic-bezier(.4,0,1,1)',       /* despegue del trayecto */
    frena: 'cubic-bezier(0,0,.3,1)',       /* llegada del trayecto */
    onda: 'cubic-bezier(.37,0,.63,1)'      /* capa al asentarse */
  };
  /* Un aleteo, desde «arriba»: [fracción del ciclo, pose, easing hacia la siguiente pose]. La mano llega a cada
     extremo ~0,1 ciclo después que el brazo (pliegue en el recobro, apertura en el golpe): la punta sigue al brazo. */
  var CICLO = [[0, 'arriba', EASE.abre], [0.12, 'golpe', EASE.golpe], [0.45, 'abajo', EASE.recobro],
               [0.62, 'recobro', EASE.recobro], [0.85, 'subida', EASE.recobro]];
  var DESFASE_ATRAS = 40;   /* ms: el ala de atrás va un poco detrás (no son un espejo rígido) */

  /* Pista de poses a partir de un plan de tramos: [{t, p (pose), e (easing)}] */
  function pistaPoses(plan) {
    var out = [], t = 0;
    plan.forEach(function (s) {
      if (s.tipo === 'despegue') out.push({ t: t, p: 'reposo', e: EASE.sale });
      else if (s.tipo === 'aleteo') {
        for (var i = 0; i < s.n; i++) CICLO.forEach(function (c) { out.push({ t: t + (i + c[0]) * s.ciclo, p: c[1], e: c[2] }); });
      } else if (s.tipo === 'planeo') {
        out.push({ t: t, p: 'arriba', e: EASE.sale });
        out.push({ t: t + 380, p: 'planeo', e: 'linear' });
        out.push({ t: t + s.ms - 320, p: 'planeo', e: EASE.recobro });
      } else if (s.tipo === 'posarse') {
        out.push({ t: t, p: 'arriba', e: EASE.golpe });
        out.push({ t: t + s.ms, p: 'reposo' });
      } else if (s.tipo === 'aterrizaje') {
        out.push({ t: t, p: 'arriba', e: EASE.golpe });
        out.push({ t: t + 220, p: 'golpe', e: EASE.sale });      /* freno: alas abiertas hacia delante */
        out.push({ t: t + 520, p: 'planeo', e: EASE.sale });
        out.push({ t: t + s.ms, p: 'reposo' });                  /* se pliegan */
      }
      t += s.ms;
    });
    return out;
  }
  function duracion(plan) { return plan.reduce(function (a, s) { return a + s.ms; }, 0); }
  /* Entradas {t, v, e} → keyframes WAAPI (offset 0..1). */
  function kf(entradas, T, fmt) {
    var k = entradas.map(function (x) {
      return { offset: Math.min(1, Math.max(0, x.t / T)), transform: fmt(x.v), easing: x.e || 'linear' };
    });
    if (k[0].offset > 0) k.unshift({ offset: 0, transform: k[0].transform, easing: 'linear' });
    if (k[k.length - 1].offset < 1) k.push({ offset: 1, transform: k[k.length - 1].transform });
    for (var i = 1; i < k.length; i++) if (k[i].offset < k[i - 1].offset) k[i].offset = k[i - 1].offset;
    return k;
  }
  var FMT = {
    hf: function (P) { return 'rotate(' + P.hf + 'deg)'; },
    mf: function (P) { return 'rotate(' + P.mf + 'deg) scaleX(' + P.ef + ')'; },
    ha: function (P) { return 'rotate(' + P.ha + 'deg)'; },
    ma: function (P) { return 'rotate(' + P.ma + 'deg) scaleX(' + P.ea + ')'; },
    b: function (v) { return 'translateY(' + v + '%)'; },
    rot: function (v) { return 'rotate(' + (+v).toFixed(2) + 'deg)'; },
    esc: function (v) { return 'scaleX(' + v + ')'; }
  };
  /* Anima alas, mano, cuerpo y (opcional) capa según una pista de poses. */
  function animarAlas(p, pista, T, op, conCapa) {
    var a = [], atras = pista.map(function (x) { return { t: Math.min(T, x.t + DESFASE_ATRAS), p: x.p, e: x.e }; });
    function canal(nodo, pi, f) {
      a.push(nodo.animate(kf(pi.map(function (x) { return { t: x.t, v: POSE[x.p], e: x.e }; }), T, f), op));
    }
    canal(p.hf, pista, FMT.hf); canal(p.mf, pista, FMT.mf);
    canal(p.ha, atras, FMT.ha); canal(p.ma, atras, FMT.ma);
    if (conCapa) {
      a.push(p.cb.animate(kf(pista.map(function (x) { return { t: x.t + 60, v: POSE[x.p].cb, e: x.e }; }), T, FMT.rot), op));
      a.push(p.cp.animate(kf(pista.map(function (x) { return { t: x.t + 140, v: POSE[x.p].cp, e: x.e }; }), T, FMT.rot), op));
    }
    return a;
  }
  /* Saludo: despega las alas (250 ms), n aleteos lentos de 750 ms y se posa (300 ms). Nunca en bucle. */
  var SALUDO = { despegue: 250, ciclo: 750, posarse: 300 };
  function saludar(l, ciclos, retraso) {
    if (reducido() || !l || !l.animate) return [];
    ciclos = ciclos || 2;
    var plan = [{ tipo: 'despegue', ms: SALUDO.despegue }, { tipo: 'aleteo', n: ciclos, ciclo: SALUDO.ciclo, ms: ciclos * SALUDO.ciclo },
                { tipo: 'posarse', ms: SALUDO.posarse }];
    var T = duracion(plan), pista = pistaPoses(plan), p = partes(l), op = { duration: T, delay: retraso || 0 };
    var a = animarAlas(p, pista, T, op, true);
    a.push(p.bote.animate(kf(pista.map(function (x) { return { t: x.t, v: POSE[x.p].b, e: x.e }; }), T, FMT.b), op));
    return a;
  }
  /* Solo laboratorio/video de cerca: n aleteos seguidos que empiezan y terminan en «arriba» (bucle sin salto),
     con la capa ondulando al ritmo del ala, como en vuelo. */
  var VUELO_POSE = {
    patas: { reposo: { pi: 0, pd: 0, e: 1 }, vuelo: { pi: 58, pd: 128, ei: 0.88, ed: 0.82 }, toque: { pi: -5, pd: -9 } },
    perfil: { ojoCerca: { dx: 6.09, sx: 0.5 }, ojoLejos: { dx: 0.55, dy: 0.77, sx: 1.064, sy: 1.12 }, pico: { dx: 10.52, dy: -0.64 },
      cejaCerca: { dx: 6.09, sx: 0.5 }, cejaLejos: { dy: 1.28, g: -18, sx: 0.85 } },
    recoger: 320,   /* ms: al despegar se recogen las patas y la cabeza gira a perfil */
    bajar: 420,     /* ms: antes de posarse bajan y se extienden las patas */
    girarFrente: 300 /* ms: la cabeza vuelve de frente antes de tocar la esquina */
  };
  var FMT_PATA = {
    pi: function (v) { return 'rotate(' + (+v.g).toFixed(2) + 'deg) scale(' + (+v.e).toFixed(3) + ')'; },
    pd: function (v) { return 'rotate(' + (+v.g).toFixed(2) + 'deg) scale(' + (+v.e).toFixed(3) + ')'; }
  };
  var FMT_PERFIL = {
    oc: function (f) { var P = VUELO_POSE.perfil.ojoCerca; return 'translateX(' + (P.dx * f).toFixed(2) + '%) scaleX(' + (1 + (P.sx - 1) * f).toFixed(3) + ')'; },
    ol: function (f) { var P = VUELO_POSE.perfil.ojoLejos; return 'translate(' + (P.dx * f).toFixed(2) + '%, ' + (P.dy * f).toFixed(2) + '%) scale(' + (1 + (P.sx - 1) * f).toFixed(3) + ', ' + (1 + (P.sy - 1) * f).toFixed(3) + ')'; },
    pc: function (f) { var P = VUELO_POSE.perfil.pico; return 'translate(' + (P.dx * f).toFixed(2) + '%, ' + (P.dy * f).toFixed(2) + '%)'; },
    cc: function (f) { var P = VUELO_POSE.perfil.cejaCerca; return 'translateX(' + (P.dx * f).toFixed(2) + '%) scaleX(' + (1 + (P.sx - 1) * f).toFixed(3) + ')'; },
    cl: function (f) { var P = VUELO_POSE.perfil.cejaLejos; return 'translateY(' + (P.dy * f).toFixed(2) + '%) rotate(' + (P.g * f).toFixed(2) + 'deg) scaleX(' + (1 + (P.sx - 1) * f).toFixed(3) + ')'; }
  };
  /* Anima patas, sombra y perfil de la cabeza. tramos: [{t, patas: 'reposo'|'vuelo'|'toque', f: 0..1, e: easing}] */
  function animarPoseVuelo(p, tramos, T, op) {
    var a = [], PT = VUELO_POSE.patas;
    function pata(k, g, e) {
      return kf(tramos.map(function (x) { var P = PT[x.patas]; return { t: x.t, v: { g: P[k], e: P[e] || 1 }, e: x.e }; }), T, FMT_PATA[k]);
    }
    a.push(p.pi.animate(pata('pi', 'pi', 'ei'), op), p.pd.animate(pata('pd', 'pd', 'ed'), op));
    ['oc', 'ol', 'pc', 'cc', 'cl'].forEach(function (k) {
      a.push(p[k].animate(kf(tramos.map(function (x) { return { t: x.t, v: x.f, e: x.e }; }), T, FMT_PERFIL[k]), op));
    });
    /* el ojo cercano (y su ceja) se apaga en la primera mitad del giro y vuelve en la segunda mitad del regreso */
    var oc = [], so = [];
    tramos.forEach(function (x, i) {
      var prev = tramos[i - 1], dur = prev ? x.t - prev.t : 0;
      if (prev && prev.f !== x.f) {
        if (x.f > prev.f) { oc.push({ t: prev.t + dur * 0.45, v: 0 }); } else { oc.push({ t: x.t - dur * 0.45, v: 0, e: x.e || 'linear' }); oc.push({ t: x.t, v: 1 }); }
      } else oc.push({ t: x.t, v: x.f > 0.5 ? 0 : 1, e: x.e });
      var enVuelo = x.patas === 'vuelo';
      if (prev && (prev.patas === 'vuelo') !== enVuelo) {
        if (enVuelo) so.push({ t: prev.t + dur * 0.6, v: 0 }); else { so.push({ t: prev.t + dur * 0.5, v: 0, e: 'linear' }); so.push({ t: x.t, v: 1 }); }
      } else so.push({ t: x.t, v: enVuelo ? 0 : 1, e: x.e });
    });
    function op_(lista) {
      var k = lista.map(function (x) { return { offset: Math.min(1, Math.max(0, x.t / T)), opacity: x.v, easing: x.e || 'linear' }; });
      if (k[0].offset > 0) k.unshift({ offset: 0, opacity: k[0].opacity });
      if (k[k.length - 1].offset < 1) k.push({ offset: 1, opacity: k[k.length - 1].opacity });
      for (var i = 1; i < k.length; i++) if (k[i].offset < k[i - 1].offset) k[i].offset = k[i - 1].offset;
      return k;
    }
    a.push(p.oc.animate(op_(oc), op), p.cc.animate(op_(oc), op), p.so.animate(op_(so), op));
    return a;
  }
  function duracionSaludo(ciclos) { return SALUDO.despegue + ciclos * SALUDO.ciclo + SALUDO.posarse; }
  /* Señalar: el ala de atrás (la que mira al globo) se levanta y abre la mano, y se queda así. */
  function senalar(l, retraso) {
    if (reducido() || !l || !l.animate) return;
    var p = partes(l), op = { duration: 420, delay: retraso || 0, easing: EASE.sale, fill: 'forwards' };
    p.ha.animate([{ transform: FMT.ha(POSE.reposo) }, { transform: FMT.ha(POSE.senala) }], op);
    p.ma.animate([{ transform: FMT.ma(POSE.reposo) }, { transform: FMT.ma(POSE.senala) }], op);
  }

  /* ---------- 5. Vuelo a la esquina: 8000 ms, aleteos lentos y planeos ---------- */
  var VUELO = {
    total: 8000, llegada: 7200, volteo: 280,
    plan: [
      { tipo: 'despegue', ms: 300 },
      { tipo: 'aleteo', n: 3, ciclo: 750, ms: 2250 },   /* sube hacia la derecha */
      { tipo: 'planeo', ms: 1500 },                     /* da la vuelta arriba planeando */
      { tipo: 'aleteo', n: 2, ciclo: 750, ms: 1500 },   /* cruza hacia la izquierda */
      { tipo: 'planeo', ms: 900 },                      /* baja planeando por la izquierda */
      { tipo: 'aleteo', n: 1, ciclo: 750, ms: 750 },    /* aleteo de frenado */
      { tipo: 'aterrizaje', ms: 800 }                   /* se posa, pliega las alas, la capa se asienta */
    ],
    /* [ms, % del recorrido, easing del tramo]: velocidad casi constante (~0,015 %/ms), arranque y llegada suaves */
    distancia: [[0, 0, 'cubic-bezier(.4,0,1,1)'], [300, 1.5], [2550, 34], [4050, 56], [5550, 78],
                [6450, 92, 'cubic-bezier(0,0,.3,1)'], [7200, 100], [8000, 100]],
    capa: { base: 8, ampBase: 3, punta: 6, ampPunta: 12, periodoPlaneo: 1100 },
    inclinacion: { factor: 0.35, max: 12, paso: 200 }
  };
  function interp(tabla, x, ix, iy) {
    for (var i = 1; i < tabla.length; i++) {
      var a = tabla[i - 1], b = tabla[i];
      if (x <= b[ix]) return b[ix] === a[ix] ? b[iy] : a[iy] + (b[iy] - a[iy]) * (x - a[ix]) / (b[ix] - a[ix]);
    }
    return tabla[tabla.length - 1][iy];
  }
  function geometria(ruta) {
    var ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'), path = document.createElementNS(ns, 'path');
    svg.setAttribute('aria-hidden', 'true'); svg.style.cssText = 'position:fixed;width:0;height:0;overflow:hidden';
    path.setAttribute('d', ruta); svg.appendChild(path); document.documentElement.appendChild(svg);
    var L = path.getTotalLength();
    return { punto: function (f) { return path.getPointAtLength(Math.max(0, Math.min(1, f)) * L); }, quitar: function () { svg.remove(); } };
  }
  /* Cambios de sentido horizontal a lo largo de la ruta (con histéresis: el sentido debe sostenerse 3 % del recorrido). */
  function cambiosDeSentido(g) {
    var N = 300, dirs = [], prev = null, cambios = [];
    for (var i = 0; i < N; i++) {
      var dx = g.punto((i + 1) / N).x - g.punto(i / N).x;
      var d = Math.abs(dx) > 0.4 ? (dx > 0 ? 1 : -1) : prev; dirs.push(d); if (d) prev = d;
    }
    var actual = 1, i0 = 0;   /* en reposo Ludo mira a la derecha */
    for (i = 0; i < N; i++) {
      var d2 = dirs[i]; if (!d2 || d2 === actual) continue;
      var sostiene = true;
      for (var j = i; j < Math.min(N, i + 9); j++) if (dirs[j] && dirs[j] !== d2) { sostiene = false; break; }
      if (sostiene) { cambios.push({ pct: i / N * 100, a: d2 }); actual = d2; }
    }
    return { cambios: cambios, final: actual };
  }


  /* Vuelo de 8000 ms hasta el Ludo de la esquina.
     o.desde: rectángulo (px de ventana) del Ludo de origen; o.destino: nodo .ludo ya colocado en la esquina (puede estar invisible).
     Devuelve { terminada: Promise, saltar(), info } o null si el navegador no puede (sin offset-path ni animate) o hay movimiento reducido:
     en ese caso quien llama aparece directo en la esquina. */
  function volar(o) {
    o = o || {};
    var desde = o.desde, destino = o.destino;
    var css = global.CSS && global.CSS.supports;
    if (reducido() || !destino || !document.documentElement.animate || !(css && css.call(global.CSS, 'offset-path', 'path("M0 0 L1 1")'))) return null;
    var dest = destino.getBoundingClientRect();
    var vw = global.innerWidth, vh = global.innerHeight, R = Math.round;
    var sx = desde ? desde.left + desde.width / 2 : vw * 0.6, sy = desde ? desde.top + desde.height / 2 : vh * 0.5;
    var ex = dest.left + dest.width / 2, ey = dest.top + dest.height / 2;
    var d;
    if (ex > vw / 2) {
      /* Esquina inferior DERECHA (17 dic 2026; ruta A45 de Rin, v11 §7): sube por el lado derecho, da la vuelta por arriba
         hacia la izquierda, baja por el hueco libre a la derecha de la tarjeta y vuelve a la esquina volando hacia la
         derecha, así llega mirando a la derecha (sin espejar). */
      var xd = vw * 0.925, xt = vw * 0.82, xi = Math.max(vw * 0.71, (o.cajaDerecha || 0) + 72), yt = Math.max(82, vh * 0.09);
      d = 'M ' + R(sx) + ' ' + R(sy) +
        ' C ' + R(sx + 40) + ' ' + R(sy - 200) + ', ' + R(xd + 10) + ' ' + R(vh * 0.45) + ', ' + R(xd) + ' ' + R(vh * 0.22) +
        ' S ' + R(xd - 35) + ' ' + R(yt) + ', ' + R(xt) + ' ' + R(yt) +
        ' S ' + R(xi) + ' ' + R(yt + 8) + ', ' + R(xi) + ' ' + R(vh * 0.26) +
        ' S ' + R(xi) + ' ' + R(vh * 0.58) + ', ' + R(xi + 28) + ' ' + R(vh * 0.71) +
        ' S ' + R(ex - 140) + ' ' + R(ey + 10) + ', ' + R(ex) + ' ' + R(ey);
    } else {
      /* Sube hacia la derecha, gira arriba, cruza a la izquierda, baja por el borde y entra a la esquina hacia la derecha. */
      d = 'M ' + R(sx) + ' ' + R(sy) +
        ' C ' + R(sx + 200) + ' ' + R(sy - 240) + ', ' + R(vw * 0.84) + ' 50, ' + R(vw * 0.62) + ' 74' +
        ' S ' + R(150) + ' ' + R(vh * 0.1) + ', ' + R(110) + ' ' + R(vh * 0.48) +
        ' S ' + R(ex - 90) + ' ' + R(ey - 30) + ', ' + R(ex) + ' ' + R(ey);
    }
    var F = VUELO, T = F.total, LL = F.llegada, g = geometria(d);
    var vueloEl = el('div', { 'class': 'guia-ludo-vuelo', 'aria-hidden': 'true', title: '' });
    vueloEl.style.setProperty('--ruta', 'path("' + d + '")');
    var l = ludoNodo(); vueloEl.appendChild(l); document.documentElement.appendChild(vueloEl);
    var anchoVuelo = vueloEl.getBoundingClientRect().width, p = partes(l), anims = [];
    var escalaIni = desde ? desde.width / anchoVuelo : 1, escalaFin = dest.width / anchoVuelo;
    var op = { duration: T, fill: 'forwards' };
    /* trayecto */
    anims.push(vueloEl.animate(F.distancia.map(function (r) {
      return { offset: r[0] / T, offsetDistance: r[1] + '%', easing: r[2] || 'linear' };
    }), op));
    var tDe = function (pct) { return interp(F.distancia, pct, 1, 0); }, pctDe = function (t) { return interp(F.distancia, t, 0, 1); };
    /* escala: crece un poco al despegar y se posa al tamaño del rincón */
    anims.push(l.animate(kf([{ t: 0, v: escalaIni, e: EASE.sale }, { t: 900, v: 1, e: 'linear' }, { t: LL - 600, v: 1, e: EASE.recobro }, { t: LL, v: escalaFin }], T,
      function (v) { return 'scale(' + (+v).toFixed(3) + ')'; }), op));
    /* volteo con transición corta en cada cambio de sentido; el escudo se contra-voltea a mitad (la P no se invierte) */
    var sentido = cambiosDeSentido(g), vol = [{ t: 0, v: 1 }], esc = [{ t: 0, v: 1 }], dir = 1, h = F.volteo / 2;
    sentido.cambios.forEach(function (c) {
      var tc = Math.max(h, Math.min(LL - h, tDe(c.pct)));
      vol.push({ t: tc - h, v: dir, e: EASE.recobro }); vol.push({ t: tc + h, v: c.a });
      esc.push({ t: tc, v: dir }); esc.push({ t: tc, v: c.a }); dir = c.a;
    });
    if (dir !== 1) { vol.push({ t: LL, v: dir, e: EASE.recobro }); vol.push({ t: LL + F.volteo, v: 1 });
      esc.push({ t: LL + h, v: dir }); esc.push({ t: LL + h, v: 1 }); }
    anims.push(p.voltea.animate(kf(vol, T, FMT.esc), op));
    anims.push(p.esc.animate(kf(esc, T, FMT.esc), op));
    /* cabeceo según la pendiente de la ruta; la cabeza lo compensa y va nivelada, de perfil hacia donde vuela */
    var inc = [], I = F.inclinacion;
    for (var t = 0; t <= LL; t += I.paso) {
      var f = pctDe(t) / 100, a = g.punto(f - 0.004), b = g.punto(f + 0.004);
      var ang = Math.atan2(b.y - a.y, Math.abs(b.x - a.x) || 0.001) * 180 / Math.PI;
      inc.push({ t: t, v: Math.max(-I.max, Math.min(I.max, ang * I.factor)) });
    }
    inc[0].v = 0; inc.push({ t: LL + 260, v: 0, e: EASE.sale });
    for (var k = 0; k < inc.length - 2; k++) inc[k].e = 'linear';
    inc[inc.length - 2].e = EASE.sale;
    anims.push(p.inclina.animate(kf(inc, T, FMT.rot), op));
    anims.push(p.cab.animate(kf(inc.map(function (x) { return { t: x.t, v: -x.v, e: x.e }; }), T, FMT.rot), op));
    /* patas de vuelo y cabeza de perfil: se recogen al despegar; bajan y la cabeza vuelve de frente antes de posarse */
    var VP = VUELO_POSE;
    anims = anims.concat(animarPoseVuelo(p, [
      { t: 0, patas: 'reposo', f: 0, e: EASE.frena },
      { t: VP.recoger, patas: 'vuelo', f: 1, e: 'linear' },
      { t: LL - VP.bajar, patas: 'vuelo', f: 1, e: EASE.frena },
      { t: LL - VP.bajar + VP.girarFrente, patas: 'reposo', f: 0, e: EASE.golpe },
      { t: LL, patas: 'toque', f: 0, e: EASE.sale },
      { t: LL + 260, patas: 'reposo', f: 0 }], T, op));
    /* alas (brazo + mano) y bote del cuerpo */
    var pista = pistaPoses(F.plan);
    anims = anims.concat(animarAlas(p, pista, T, op, false));
    var bote = pista.filter(function (x) { return x.t < LL; }).map(function (x) { return { t: x.t, v: POSE[x.p].b, e: x.e }; });
    bote.push({ t: LL, v: 0, e: EASE.golpe }, { t: LL + 240, v: 4, e: EASE.sale }, { t: LL + 520, v: -1, e: EASE.onda }, { t: T, v: 0 });
    anims.push(p.bote.animate(kf(bote, T, FMT.b), op));
    /* capa: ondula hacia atrás (sentido contrario al vuelo) con el ritmo de las alas; la punta va 1/4 de onda detrás */
    var C = F.capa, cb = [{ t: 0, v: 0, e: EASE.sale }], cp = [{ t: 0, v: 0, e: EASE.sale }], fase = 0, tt = 300, tramo = 0, acum = 0;
    var tramos = []; F.plan.forEach(function (s) { tramos.push({ desde: acum, hasta: acum + s.ms, s: s }); acum += s.ms; });
    while (tt <= LL) {
      cb.push({ t: tt, v: C.base + C.ampBase * Math.sin(fase) });
      cp.push({ t: tt, v: C.punta + C.ampPunta * Math.sin(fase - Math.PI / 2) });
      while (tramo < tramos.length - 1 && tt >= tramos[tramo].hasta) tramo++;
      var per = tramos[tramo].s.tipo === 'aleteo' ? tramos[tramo].s.ciclo : C.periodoPlaneo, dt = per / 8;
      tt += dt; fase += Math.PI / 4;
    }
    cb.push({ t: LL + 350, v: -3, e: EASE.onda }, { t: LL + 600, v: 1.5, e: EASE.onda }, { t: T, v: 0 });
    cp.push({ t: LL + 250, v: -10, e: EASE.onda }, { t: LL + 450, v: 6, e: EASE.onda }, { t: LL + 650, v: -2, e: EASE.onda }, { t: T, v: 0 });
    cb[cb.length - 4].e = cp[cp.length - 5].e = EASE.onda;
    anims.push(p.cb.animate(kf(cb, T, FMT.rot), op));
    anims.push(p.cp.animate(kf(cp, T, FMT.rot), op));
    g.quitar();
    window.__guiaVuelo = anims;   /* para congelar fotogramas en las herramientas */
    var info = { ruta: d, cambios: sentido.cambios.map(function (c) { return { pct: +c.pct.toFixed(1), ms: Math.round(tDe(c.pct)), a: c.a }; }) };
    var terminada = anims[0].finished.then(function () { vueloEl.remove(); return 'terminada'; }, function () { vueloEl.remove(); return 'cancelada'; });
    /* Saltar el vuelo (WCAG 2.2.2): todas las animaciones terminan en su estado final (patas en reposo, cabeza de frente, sombra visible). */
    function saltar() { anims.forEach(function (x) { try { x.finish(); } catch (e) { /* */ } }); }
    function cancelar() { anims.forEach(function (x) { try { x.cancel(); } catch (e) { /* */ } }); vueloEl.remove(); }
    vueloEl.addEventListener('click', saltar);
    global.__guiaVuelo = anims;   /* solo para las herramientas de verificación (congelar fotogramas) */
    global.__guiaVueloInfo = info;
    return { terminada: terminada, saltar: saltar, cancelar: cancelar, info: info, nodo: vueloEl, animaciones: anims };
  }

  global.GuiaLudo = {
    configurar: function (base) { if (typeof base === 'string' && base) { A_LUDO = base.charAt(base.length - 1) === '/' ? base : base + '/'; } },
    nodo: ludoNodo, partes: partes, saludar: saludar, senalar: senalar, duracionSaludo: duracionSaludo,
    volar: volar, reducido: reducido, vuelo: VUELO, poses: POSE, ciclo: CICLO, vueloPose: VUELO_POSE
  };
})(window);
