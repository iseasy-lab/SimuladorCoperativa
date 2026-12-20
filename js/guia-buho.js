/**
 * GuiaBuho: guía de bienvenida con el búho de LudoLab (Ludo).
 *
 * JS vanilla (script clásico, sin dependencias ni CDN). Expone window.GuiaBuho.
 *
 * Dos modos de guía:
 *   modo: 'modal' (por defecto)  Superposición oscura con recorte, foco atrapado, fondo inerte.
 *                                Es el modo de la pantalla principal (Posición consolidada).
 *   modo: 'no-bloqueante'        Sin máscara, sin superposición, sin bloquear clics y sin atrapar el
 *                                foco: solo un anillo alrededor del elemento y un globo junto a él.
 *                                Se puede escribir en los campos mientras la guía está abierta.
 *                                Es el modo de la pantalla de inicio de sesión.
 *
 * Además del recorrido ofrece, para el modo no bloqueante:
 *   mostrarIndicador()     botón pequeño «¿Primera vez? Le ayudo» (no abre el aviso solo)
 *   preguntarSiEsNuevo()   aviso «¿Es usted nuevo?» (Promise: 'si' | 'no' | 'cerrado');
 *                          se abre solo al pulsar el indicador (clic, Entrar o Espacio)
 *   asistente              botón fijo de Ludo (esquina inferior DERECHA, a 16 px del engranaje) que repite
 *                          la guía; vuelo de aterrizaje solo en el login (sin vuelo si prefers-reduced-motion)
 *
 * Esquina inferior derecha (Daniel, 17 dic 2026; reglas v11/v12 de Rin): Ludo, el indicador y «Ver la guía» van
 * fijos con right: 88px y bottom: 16px (16 px a la izquierda de .config-btn), sin espejar. Con el aviso del código
 * (.email-notification) a la vista se corren a su izquierda con 16 px de aire. Se reserva espacio abajo en
 * .main-content (y en .login-body solo si el botón se cruzaría con la tarjeta). Si un globo tapa el campo
 * explicado o el aviso, pasa abajo a la izquierda con un conector hacia el campo.
 *   mostrarAyuda()         ayuda de Ludo junto a un campo
 *   GuiaBuho.contadorErrores()  contador de errores por campo (solo números, en sessionStorage)
 *
 * Seguridad y privacidad:
 *   - Todo el contenido se construye con createElement/textContent. Nunca se usa innerHTML.
 *   - El componente nunca lee el valor de un campo (ni siquiera el de la contraseña).
 *   - localStorage guarda solo {estado, fecha} bajo la clave guiaBuho:v1:<id>[:<resumen>].
 *     El usuario no se guarda en claro: la clave lleva 16 hex de SHA-256 (hallazgo B-02).
 *   - GuiaBuho.limpiarStorageConservandoGuia() solo conserva claves y valores con esa forma (hallazgo B-01).
 */
(function (global) {
    'use strict';

    var PREFIJO = 'guiaBuho:';
    var VERSION = 'v1';
    var ESTADOS = ['completada', 'saltada', 'declinada'];
    var MARGEN = 12;      // px mínimos entre el globo y el borde de la pantalla
    var SEPARACION = 16;  // px entre el elemento resaltado y el globo
    var RELLENO = 8;      // px de aire alrededor del elemento resaltado
    var ANCHO_MOVIL = 600;
    var contador = 0;

    var TEXTOS = {
        paso: 'Paso {n} de {total}',
        atras: 'Atrás',
        siguiente: 'Siguiente',
        terminar: 'Terminar',
        saltar: 'Saltar guía',
        irAlCampo: 'Ir al campo',
        confirmarTitulo: '¿Desea salir de la guía?',
        confirmarTexto: 'Podrá verla otra vez cuando desee con el botón «Ver la guía otra vez».',
        confirmarSalir: 'Sí, salir',
        confirmarSeguir: 'Seguir con la guía',
        reabrir: 'Ver la guía otra vez',
        anuncioFin: 'Guía terminada. Puede verla otra vez con el botón «Ver la guía otra vez».',
        anuncioSalto: 'Guía cerrada. Puede verla otra vez con el botón «Ver la guía otra vez».',
        asistenteEtiqueta: 'Ludo, asistente: ver la guía',
        asistenteNombre: 'Ver la guía',
        asistenteMensaje: 'Aquí estaré por si tiene dudas.',
        avisoTitulo: '¿Es nuevo en el simulador?',
        avisoTexto: 'Si quiere, Ludo le explica paso a paso para qué sirve cada parte de esta pantalla. Al terminar la guía, podrá escribir sus datos con tranquilidad.',
        avisoSi: 'Sí, acompáñeme',
        avisoNo: 'No, ya lo conozco',
        indicadorTexto: '¿Primera vez? Le ayudo',
        ayudaCerrar: 'Entendido',
        ayudaProgreso: 'Ayuda de Ludo',
        introTitulo: 'Le damos la bienvenida',
        introTexto: 'Aquí puede practicar sin riesgo: no se mueve dinero real.',
        introSaltar: 'Saltar intro'
    };

    /* ---------- Almacenamiento tolerante a fallos ---------- */
    // Si el almacenamiento no está disponible (modo privado, política del navegador),
    // se usa el otro y, si tampoco, memoria: la guía sigue funcionando.
    var memoria = {};

    function leer(clave) {
        try { return global.localStorage.getItem(clave); } catch (e) { /* sin localStorage */ }
        try { return global.sessionStorage.getItem(clave); } catch (e2) { /* sin sessionStorage */ }
        return Object.prototype.hasOwnProperty.call(memoria, clave) ? memoria[clave] : null;
    }

    function escribir(clave, valor) {
        try { global.localStorage.setItem(clave, valor); return; } catch (e) { /* sin localStorage */ }
        try { global.sessionStorage.setItem(clave, valor); return; } catch (e2) { /* sin sessionStorage */ }
        memoria[clave] = valor;
    }

    function borrar(clave) {
        try { global.localStorage.removeItem(clave); } catch (e) { /* ignorar */ }
        try { global.sessionStorage.removeItem(clave); } catch (e2) { /* ignorar */ }
        delete memoria[clave];
    }

    /* ---------- B-01: limpieza que solo conserva claves y valores válidos de la guía ---------- */
    var RE_CLAVE_GUIA = /^guiaBuho:v1:[a-z0-9-]{1,30}(?::[0-9a-f]{16})?$/;
    var RE_FECHA = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/;

    function valorGuiaValido(valor) {
        if (typeof valor !== 'string' || valor.length > 100) { return false; }
        var dato;
        try { dato = JSON.parse(valor); } catch (e) { return false; }
        if (!dato || typeof dato !== 'object' || Array.isArray(dato)) { return false; }
        var llaves = Object.keys(dato);
        return llaves.length === 2 && llaves.indexOf('estado') >= 0 && llaves.indexOf('fecha') >= 0 &&
            ESTADOS.indexOf(dato.estado) >= 0 &&
            typeof dato.fecha === 'string' && RE_FECHA.test(dato.fecha);
    }

    function limpiarStorageConservandoGuia() {
        var conservar = {};
        try {
            Object.keys(global.localStorage).forEach(function (k) {
                if (!RE_CLAVE_GUIA.test(k)) { return; }
                var v = global.localStorage.getItem(k);
                if (valorGuiaValido(v)) { conservar[k] = v; }
            });
        } catch (e) { /* sin localStorage */ }
        global.localStorage.clear();
        Object.keys(conservar).forEach(function (k) { global.localStorage.setItem(k, conservar[k]); });
    }

    /* ---------- B-02: resumen SHA-256 del usuario (no se guarda el nombre en claro) ---------- */
    // SHA-256 puro en JS. Es el respaldo cuando crypto.subtle no existe: crypto.subtle solo está en
    // contextos seguros (https o http://localhost / 127.0.0.1); en http://192.168.x.x (probar desde el
    // celular en la red local) no está. Da exactamente el mismo resumen, así que la clave no cambia.
    function utf8(texto) {
        if (global.TextEncoder) { return Array.prototype.slice.call(new global.TextEncoder().encode(texto)); }
        var binario = unescape(encodeURIComponent(texto));
        var bytes = [];
        for (var i = 0; i < binario.length; i++) { bytes.push(binario.charCodeAt(i)); }
        return bytes;
    }

    function sha256Respaldo(texto) {
        var bytes = utf8(String(texto));
        var tam = Math.pow(2, 32);
        var k = [];
        var h = [];
        var i;
        for (var candidato = 2; k.length < 64; candidato++) {
            var compuesto = false;
            for (var d = 2; d * d <= candidato; d++) {
                if (candidato % d === 0) { compuesto = true; break; }
            }
            if (!compuesto) {
                if (h.length < 8) { h.push((Math.pow(candidato, 0.5) * tam) | 0); }
                k.push((Math.pow(candidato, 1 / 3) * tam) | 0);
            }
        }
        function rotar(x, n) { return (x >>> n) | (x << (32 - n)); }
        var bits = bytes.length * 8;
        bytes.push(0x80);
        while (bytes.length % 64 !== 56) { bytes.push(0); }
        var alto = Math.floor(bits / tam);
        [alto >>> 24, alto >>> 16, alto >>> 8, alto, bits >>> 24, bits >>> 16, bits >>> 8, bits].forEach(function (b) {
            bytes.push(b & 255);
        });
        for (var inicio = 0; inicio < bytes.length; inicio += 64) {
            var w = [];
            for (i = 0; i < 16; i++) {
                var p = inicio + i * 4;
                w[i] = (bytes[p] << 24) | (bytes[p + 1] << 16) | (bytes[p + 2] << 8) | bytes[p + 3];
            }
            for (i = 16; i < 64; i++) {
                var s0 = rotar(w[i - 15], 7) ^ rotar(w[i - 15], 18) ^ (w[i - 15] >>> 3);
                var s1 = rotar(w[i - 2], 17) ^ rotar(w[i - 2], 19) ^ (w[i - 2] >>> 10);
                w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
            }
            var a = h[0], b = h[1], c = h[2], dd = h[3], e = h[4], f = h[5], g = h[6], hh = h[7];
            for (i = 0; i < 64; i++) {
                var S1 = rotar(e, 6) ^ rotar(e, 11) ^ rotar(e, 25);
                var ch = (e & f) ^ (~e & g);
                var t1 = (hh + S1 + ch + k[i] + w[i]) | 0;
                var S0 = rotar(a, 2) ^ rotar(a, 13) ^ rotar(a, 22);
                var maj = (a & b) ^ (a & c) ^ (b & c);
                var t2 = (S0 + maj) | 0;
                hh = g; g = f; f = e; e = (dd + t1) | 0; dd = c; c = b; b = a; a = (t1 + t2) | 0;
            }
            h = [(h[0] + a) | 0, (h[1] + b) | 0, (h[2] + c) | 0, (h[3] + dd) | 0,
                (h[4] + e) | 0, (h[5] + f) | 0, (h[6] + g) | 0, (h[7] + hh) | 0];
        }
        return h.map(function (x) { return ('00000000' + (x >>> 0).toString(16)).slice(-8); }).join('');
    }

    function sha256(texto) {
        var subtle = global.crypto && global.crypto.subtle;
        if (subtle && typeof subtle.digest === 'function' && global.TextEncoder) {
            return subtle.digest('SHA-256', new global.TextEncoder().encode(String(texto))).then(function (buf) {
                return Array.prototype.map.call(new Uint8Array(buf), function (b) {
                    return ('0' + b.toString(16)).slice(-2);
                }).join('');
            }).catch(function () { return sha256Respaldo(texto); });
        }
        return Promise.resolve(sha256Respaldo(texto));
    }

    // 16 hex (64 bits) del SHA-256 de «guiaBuho|usuario normalizado». No es anonimato fuerte
    // (un nombre corto se podría adivinar probando), solo evita dejar el nombre a la vista.
    function resumenUsuario(usuario) {
        var normal = String(usuario).trim().toLowerCase();
        if (normal.normalize) { normal = normal.normalize('NFC'); }
        return sha256('guiaBuho|' + normal).then(function (hex) { return hex.slice(0, 16); });
    }

    /* ---------- Contador de errores por campo (sessionStorage, solo números) ---------- */
    var RE_ID_CAMPO = /^[A-Za-z][A-Za-z0-9_-]{0,39}$/;

    function contadorErrores(opciones) {
        opciones = opciones || {};
        var clave = opciones.clave || (PREFIJO + VERSION + ':errores');
        var umbral = Number(opciones.umbral) > 0 ? Math.floor(Number(opciones.umbral)) : 3;
        var respaldo = '{}';

        function cargar() {
            var crudo;
            try { crudo = global.sessionStorage.getItem(clave); } catch (e) { crudo = respaldo; }
            var limpio = {};
            try {
                var dato = JSON.parse(crudo || '{}');
                if (dato && typeof dato === 'object' && !Array.isArray(dato)) {
                    Object.keys(dato).forEach(function (campo) {
                        var n = dato[campo];
                        if (RE_ID_CAMPO.test(campo) && typeof n === 'number' && n % 1 === 0 && n > 0 && n < 1000) {
                            limpio[campo] = n;
                        }
                    });
                }
            } catch (e) { /* valor corrupto: se descarta */ }
            return limpio;
        }

        function guardar(datos) {
            var texto = JSON.stringify(datos);
            respaldo = texto;
            try { global.sessionStorage.setItem(clave, texto); } catch (e) { /* sin sessionStorage: queda en memoria */ }
        }

        return {
            clave: clave,
            umbral: umbral,
            leer: cargar,
            // Suma un error al campo. Devuelve {cuenta, alcanzado}. Al alcanzar el umbral el contador
            // de ese campo vuelve a 0 (la ayuda sale una vez cada «umbral» errores seguidos).
            registrar: function (idCampo) {
                if (!RE_ID_CAMPO.test(String(idCampo))) { return { cuenta: 0, alcanzado: false }; }
                var datos = cargar();
                var cuenta = (datos[idCampo] || 0) + 1;
                var alcanzado = cuenta >= umbral;
                if (alcanzado) { delete datos[idCampo]; } else { datos[idCampo] = cuenta; }
                guardar(datos);
                return { cuenta: cuenta, alcanzado: alcanzado };
            },
            // El campo pasó la validación: se acabó la racha de ese campo.
            reiniciarCampo: function (idCampo) {
                var datos = cargar();
                if (datos[idCampo]) { delete datos[idCampo]; guardar(datos); }
            },
            reiniciar: function () {
                respaldo = '{}';
                try { global.sessionStorage.removeItem(clave); } catch (e) { /* ignorar */ }
            }
        };
    }

    /* ---------- Utilidades de DOM ---------- */
    function el(etiqueta, clase, texto) {
        var nodo = document.createElement(etiqueta);
        if (clase) { nodo.className = clase; }
        if (texto != null) { nodo.textContent = texto; }
        return nodo;
    }

    function buscar(selector) {
        if (!selector) { return null; }
        try { return document.querySelector(selector); } catch (e) { return null; }
    }

    // Visible = tiene caja y no está fuera de la pantalla en horizontal (menús móviles ocultos).
    function esVisible(nodo) {
        if (!nodo || !nodo.getClientRects().length) { return false; }
        var estilo = global.getComputedStyle(nodo);
        if (estilo.visibility === 'hidden' || estilo.display === 'none') { return false; }
        var r = nodo.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0) { return false; }
        return !(r.right <= 0 || r.left >= document.documentElement.clientWidth);
    }

    function esFijo(nodo) {
        for (var actual = nodo; actual && actual !== document.body; actual = actual.parentElement) {
            var pos = global.getComputedStyle(actual).position;
            if (pos === 'fixed' || pos === 'sticky') { return true; }
        }
        return false;
    }

    function esEnfocable(nodo) {
        return !!nodo && !nodo.disabled && typeof nodo.focus === 'function' &&
            nodo.matches('input, select, textarea, button, a[href], [tabindex]');
    }

    function contenedorDeScroll(nodo) {
        for (var actual = nodo.parentElement; actual && actual !== document.body; actual = actual.parentElement) {
            var oy = global.getComputedStyle(actual).overflowY;
            if ((oy === 'auto' || oy === 'scroll') && actual.scrollHeight > actual.clientHeight) { return actual; }
        }
        return global;
    }

    function reducirMovimiento() {
        return !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }

    /* Zip #2: clamp estricto al viewport. Devuelve la posición corregida (px de viewport) para que el
       elemento quede siempre en [12, vw - ancho - 12] x [12, vh - alto - 12]. */
    function encajarEnVentana(nodo) {
        if (!nodo) { return false; }
        var g = nodo.getBoundingClientRect();
        if (g.width <= 0 || g.height <= 0) { return false; }
        var vw = document.documentElement.clientWidth || global.innerWidth, vh = global.innerHeight;
        var top = limitar(g.top, 12, Math.max(12, vh - g.height - 12));
        var left = limitar(g.left, 12, Math.max(12, vw - g.width - 12));
        var dy = top - g.top, dx = left - g.left;
        if (Math.abs(dy) < 0.5 && Math.abs(dx) < 0.5) { return false; }
        // Las coordenadas de estilo pueden diferir de las del viewport si algún ancestro tiene zoom.
        var escala = nodo.offsetHeight > 0 ? g.height / nodo.offsetHeight : 1;
        if (!(escala > 0)) { escala = 1; }
        var cs = global.getComputedStyle(nodo);
        var baseTop = parseFloat(cs.top), baseLeft = parseFloat(cs.left);
        if (isNaN(baseTop)) { baseTop = g.top / escala; }
        if (isNaN(baseLeft)) { baseLeft = g.left / escala; }
        nodo.style.right = 'auto';
        nodo.style.bottom = 'auto';
        nodo.style.top = Math.round(baseTop + dy / escala) + 'px';
        nodo.style.left = Math.round(baseLeft + dx / escala) + 'px';
        return true;
    }

    function limitar(valor, min, max) {
        return Math.max(min, Math.min(valor, Math.max(min, max)));
    }

    function plantilla(texto, datos) {
        return String(texto).replace(/\{(\w+)\}/g, function (m, k) {
            return datos[k] != null ? String(datos[k]) : m;
        });
    }

    function copiarTextos(extra) {
        var salida = {};
        Object.keys(TEXTOS).forEach(function (k) { salida[k] = TEXTOS[k]; });
        if (extra) { Object.keys(extra).forEach(function (k) { salida[k] = extra[k]; }); }
        return salida;
    }

    function imagenBuho(src, clase) {
        var img = el('img', clase);
        img.src = src;
        img.alt = '';
        img.setAttribute('aria-hidden', 'true');
        return img;
    }

    // Sprite de Ludo. Con js/guia-ludo.js se monta el árbol articulado de 18 capas WebP de Rin
    // (data-ludo-sprite="articulado"); sin él, queda el PNG estático (data-ludo-sprite="base").
    function spriteLudo(src, claseExtra) {
        var caja = el('span', 'guia-buho-ludo-sprite' + (claseExtra ? ' ' + claseExtra : ''));
        if (global.GuiaLudo && typeof global.GuiaLudo.nodo === 'function') {
            caja.setAttribute('data-ludo-sprite', 'articulado');
            caja.appendChild(global.GuiaLudo.nodo());
            return caja;
        }
        caja.setAttribute('data-ludo-sprite', 'base');
        if (src) {
            caja.appendChild(imagenBuho(src, 'guia-buho-ludo-sprite__capa guia-buho-ludo-sprite__capa--base'));
        }
        return caja;
    }

    function ludoDe(caja) {
        return caja && caja.querySelector ? caja.querySelector('.ludo') : null;
    }

    function icono(d) {
        var ns = 'http://www.w3.org/2000/svg';
        var svg = document.createElementNS(ns, 'svg');
        var path = document.createElementNS(ns, 'path');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('aria-hidden', 'true');
        path.setAttribute('d', d);
        path.setAttribute('fill', 'none');
        path.setAttribute('stroke', 'currentColor');
        path.setAttribute('stroke-width', '2.6');
        path.setAttribute('stroke-linecap', 'round');
        path.setAttribute('stroke-linejoin', 'round');
        svg.appendChild(path);
        return svg;
    }

    var ICONO = {
        sig: 'M5 12h13M13 6l6 6-6 6',
        atras: 'M19 12H6M11 6l-6 6 6 6',
        cerrar: 'M6 6l12 12M18 6L6 18',
        ok: 'M5 12.5l4.5 4.5L19 7.5'
    };

    /* Calcula dónde poner un globo junto a un rectángulo sin salirse de la pantalla.
       Devuelve {x, y}. En modo libre se prefieren los lados (derecha/izquierda) para no tapar
       los campos de arriba y de abajo. */
    function chocan(a, b, m) {
        return !(a.x + a.w + m <= b.x || b.x + b.w + m <= a.x || a.y + a.h + m <= b.y || b.y + b.h + m <= a.y);
    }

    /* Colocación de Rin para el panel Ludo + globo (guia-login.js, recolocar()): a la derecha de la tarjeta del login
       (o a la izquierda, o junto al campo), con el pie del panel cerca del pie del campo, sin tapar el campo ni la tarjeta. */
    function ubicarComoRin(globo, r, rel, caja) {
        var vw = global.innerWidth;
        var vh = global.innerHeight;
        var pw = globo.offsetWidth;
        var ph = globo.offsetHeight;
        var rr = { x: r.left - rel, y: r.top - rel, w: r.width + rel * 2, h: r.height + rel * 2 };
        var ancla = Math.min(Math.max(56, rr.y + rr.h - ph + 40), vh - ph - 24);
        var cands = [];
        if (caja) { cands.push({ x: caja.x + caja.w + 24, y: ancla }, { x: caja.x - pw - 24, y: ancla }); }
        cands.push({ x: rr.x + rr.w + 16, y: ancla });
        for (var i = 0; i < cands.length; i++) {
            var c = { x: cands[i].x, y: cands[i].y, w: pw, h: ph };
            if (c.x < 8 || c.y < 48 || c.x + pw > vw - 8 || c.y + ph > vh - 24) { continue; }
            if (chocan(c, rr, 12) || (caja && chocan(c, caja, 12))) { continue; }
            return cands[i];
        }
        return null;
    }

    function ubicar(globo, r, pos, libre, rel, caja) {
        rel = rel == null ? RELLENO : rel;
        if (libre && r && pos !== 'centro' && globo.classList.contains('guia-buho__globo') && !globo.classList.contains('guia-buho-aviso')) {
            var rin = ubicarComoRin(globo, r, rel, caja);
            if (rin) { return rin; }
        }
        var vw = document.documentElement.clientWidth;
        var vh = global.innerHeight;
        var w = globo.offsetWidth;
        var h = globo.offsetHeight;
        if (!r || pos === 'centro') { return { x: (vw - w) / 2, y: (vh - h) / 2 }; }
        var cajaX = r.left - rel;
        var cajaY = r.top - rel;
        var cajaW = r.width + rel * 2;
        var cajaH = r.height + rel * 2;
        var lados = {
            abajo: vh - (cajaY + cajaH) - SEPARACION - MARGEN - h,
            arriba: cajaY - SEPARACION - MARGEN - h,
            derecha: vw - (cajaX + cajaW) - SEPARACION - MARGEN - w,
            izquierda: cajaX - SEPARACION - MARGEN - w
        };
        var base = libre ? ['derecha', 'izquierda', 'abajo', 'arriba'] : ['abajo', 'arriba', 'derecha', 'izquierda'];
        var orden;
        if (lados[pos] != null) {
            orden = [pos].concat(base.filter(function (l) { return l !== pos; }));
        } else if (libre) {
            orden = base;
        } else {
            orden = Object.keys(lados).sort(function (a, b) { return lados[b] - lados[a]; });
        }
        var elegido = null;
        for (var i = 0; i < orden.length; i++) {
            if (lados[orden[i]] >= 0) { elegido = orden[i]; break; }
        }
        if (elegido === 'abajo' || elegido === 'arriba') {
            return {
                x: limitar(cajaX + cajaW / 2 - w / 2, MARGEN, vw - w - MARGEN),
                y: elegido === 'abajo' ? cajaY + cajaH + SEPARACION : cajaY - SEPARACION - h
            };
        }
        if (elegido === 'derecha' || elegido === 'izquierda') {
            return {
                x: elegido === 'derecha' ? cajaX + cajaW + SEPARACION : cajaX - SEPARACION - w,
                y: limitar(cajaY + cajaH / 2 - h / 2, MARGEN, vh - h - MARGEN)
            };
        }
        // no cabe a ningún lado: se acomoda abajo al centro
        return { x: (vw - w) / 2, y: vh - h - MARGEN };
    }

    function ponerAnillo(anillo, r, rel) {
        rel = rel == null ? RELLENO : rel;
        anillo.hidden = false;
        anillo.style.left = (r.left - rel) + 'px';
        anillo.style.top = (r.top - rel) + 'px';
        anillo.style.width = (r.width + rel * 2) + 'px';
        anillo.style.height = (r.height + rel * 2) + 'px';
    }

    /* ---------- Esquina inferior derecha y conector (Zip #2, 17 dic 2026) ---------- */
    var ESQUINA_DERECHA = 88;     // px de pantalla: 16 (borde) + 56 (.config-btn) + 16 de aire
    var ESQUINA_ABAJO = 16;
    var AIRE_AVISO = 16;          // px entre Ludo (y su globo) y el aviso del código
    var SVGNS = 'http://www.w3.org/2000/svg';

    function rectDe(n) {
        if (!n || n.hidden) { return null; }
        var cs = global.getComputedStyle(n);
        if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) { return null; }
        var b = n.getBoundingClientRect();
        if (b.width < 1 || b.height < 1) { return null; }
        return { x: b.left, y: b.top, w: b.width, h: b.height };
    }

    // Aviso del código del simulador (.email-notification) a la vista, en px de pantalla.
    function rectAviso() {
        var lista = document.querySelectorAll('.email-notification');
        for (var i = 0; i < lista.length; i++) {
            var r = rectDe(lista[i]);
            if (r && r.x < global.innerWidth && r.y < global.innerHeight) { return r; }
        }
        return null;
    }

    function crecer(r, m) { return r ? { x: r.x - m, y: r.y - m, w: r.w + m * 2, h: r.h + m * 2 } : null; }

    // Conector ortogonal en L (amarillo con contorno oscuro y punto), nunca en diagonal.
    function crearConector(padre) {
        var svg = document.createElementNS(SVGNS, 'svg');
        svg.setAttribute('class', 'guia-buho-conector');
        svg.setAttribute('aria-hidden', 'true');
        svg.setAttribute('focusable', 'false');
        var halo = document.createElementNS(SVGNS, 'path');
        halo.setAttribute('class', 'guia-buho-conector__halo');
        var linea = document.createElementNS(SVGNS, 'path');
        linea.setAttribute('class', 'guia-buho-conector__linea');
        var punto = document.createElementNS(SVGNS, 'circle');
        punto.setAttribute('class', 'guia-buho-conector__punto');
        punto.setAttribute('r', '5.5');
        svg.appendChild(halo); svg.appendChild(linea); svg.appendChild(punto);
        svg.style.display = 'none';
        padre.appendChild(svg);
        return { svg: svg, halo: halo, linea: linea, punto: punto };
    }

    function dibujarConector(c, g, t) {
        var tx = t.x + t.w / 2, ty = t.y + t.h / 2;
        var gx = g.x + g.w / 2, gy = g.y + g.h / 2;
        var sx, sy, ex, ey, d = null;
        var solapaX = !(g.x + g.w < t.x || g.x > t.x + t.w);
        var solapaY = !(g.y + g.h < t.y || g.y > t.y + t.h);
        var gapX = gx <= tx ? (t.x - (g.x + g.w)) : (g.x - (t.x + t.w));
        var gapY = gy <= ty ? (t.y - (g.y + g.h)) : (g.y - (t.y + t.h));
        var ocultar = function () { c.svg.style.display = 'none'; };

        if (solapaX && solapaY) { ocultar(); return; }

        if (solapaX) {
            if (gapY < 16) { ocultar(); return; }
            var xMin = Math.max(g.x + 16, t.x + 8), xMax = Math.min(g.x + g.w - 16, t.x + t.w - 8);
            if (xMin > xMax) { ocultar(); return; }
            sx = ex = limitar(tx, xMin, xMax);
            if (gy >= ty) { sy = g.y; ey = t.y + t.h; } else { sy = g.y + g.h; ey = t.y; }
            d = 'M ' + Math.round(sx) + ' ' + Math.round(sy) + ' L ' + Math.round(ex) + ' ' + Math.round(ey);
        } else if (solapaY) {
            // Regla: si el hueco horizontal es menor a 28px y se solapan en vertical, omitir el conector.
            if (gapX < 28) { ocultar(); return; }
            var yMin = Math.max(g.y + 16, t.y + 8), yMax = Math.min(g.y + g.h - 16, t.y + t.h - 8);
            if (yMin <= yMax) {
                sy = ey = limitar(ty, yMin, yMax);
                if (gx <= tx) { sx = g.x + g.w; ex = t.x; } else { sx = g.x; ex = t.x + t.w; }
                d = 'M ' + Math.round(sx) + ' ' + Math.round(sy) + ' L ' + Math.round(ex) + ' ' + Math.round(ey);
            } else {
                // Salida horizontal desde el borde lateral (gapX >= 28 garantiza que el tramo vertical nunca roce la tarjeta).
                sx = tx >= gx ? (g.x + g.w) : g.x;
                sy = limitar(ty, g.y + 24, g.y + g.h - 24);
                ex = limitar(tx, t.x + 12, t.x + t.w - 12);
                ey = sy >= ty ? (t.y + t.h) : t.y;
                if (Math.abs(ex - sx) < 28 || sy < g.y + 16 || sy > g.y + g.h - 16) { ocultar(); return; }
                var r1 = Math.min(14, Math.abs(ex - sx) / 2, Math.abs(ey - sy) / 2);
                if (r1 >= 2) {
                    var dx1 = ex > sx ? 1 : -1, dy1 = ey > sy ? 1 : -1;
                    d = 'M ' + Math.round(sx) + ' ' + Math.round(sy) +
                        ' L ' + Math.round(ex - dx1 * r1) + ' ' + Math.round(sy) +
                        ' Q ' + Math.round(ex) + ' ' + Math.round(sy) + ' ' + Math.round(ex) + ' ' + Math.round(sy + dy1 * r1) +
                        ' L ' + Math.round(ex) + ' ' + Math.round(ey);
                } else {
                    d = 'M ' + Math.round(sx) + ' ' + Math.round(sy) + ' L ' + Math.round(ex) + ' ' + Math.round(sy) + ' L ' + Math.round(ex) + ' ' + Math.round(ey);
                }
            }
        } else {
            // Cuadrante diagonal (gapX > 0 y gapY > 0): L ortogonal que nunca roza ningún borde de la tarjeta.
            var sxA = tx >= gx ? (g.x + g.w) : g.x;
            var syA = limitar(ty, g.y + 24, g.y + g.h - 24);
            var exA = limitar(tx, t.x + 12, t.x + t.w - 12);
            var eyA = syA >= ty ? (t.y + t.h) : t.y;
            var okA = gapX >= 28 && Math.abs(exA - sxA) >= 28 && syA >= g.y + 16 && syA <= g.y + g.h - 16;

            var sxB = limitar(tx, g.x + 24, g.x + g.w - 24);
            var syB = gy >= ty ? g.y : (g.y + g.h);
            var exB = sxB <= tx ? t.x : (t.x + t.w);
            var eyB = limitar(ty, t.y + 12, t.y + t.h - 12);
            var okB = gapY >= 20 && Math.abs(eyB - syB) >= 20 && sxB >= g.x + 16 && sxB <= g.x + g.w - 16 && Math.abs(exB - sxB) >= 16;

            if (okA) {
                sx = sxA; sy = syA; ex = exA; ey = eyA;
                var radA = Math.min(14, Math.abs(ex - sx) / 2, Math.abs(ey - sy) / 2);
                if (radA >= 2) {
                    var dxA = ex > sx ? 1 : -1, dyA = ey > sy ? 1 : -1;
                    d = 'M ' + Math.round(sx) + ' ' + Math.round(sy) +
                        ' L ' + Math.round(ex - dxA * radA) + ' ' + Math.round(sy) +
                        ' Q ' + Math.round(ex) + ' ' + Math.round(sy) + ' ' + Math.round(ex) + ' ' + Math.round(sy + dyA * radA) +
                        ' L ' + Math.round(ex) + ' ' + Math.round(ey);
                } else {
                    d = 'M ' + Math.round(sx) + ' ' + Math.round(sy) + ' L ' + Math.round(ex) + ' ' + Math.round(sy) + ' L ' + Math.round(ex) + ' ' + Math.round(ey);
                }
            } else if (okB) {
                // Cuando el hueco horizontal es estrecho (< 28px) pero hay espacio arriba/abajo, sale por borde superior/inferior.
                sx = sxB; sy = syB; ex = exB; ey = eyB;
                var radB = Math.min(14, Math.abs(ex - sx) / 2, Math.abs(ey - sy) / 2);
                if (radB >= 2) {
                    var dxB = ex > sx ? 1 : -1, dyB = ey > sy ? 1 : -1;
                    d = 'M ' + Math.round(sx) + ' ' + Math.round(sy) +
                        ' L ' + Math.round(sx) + ' ' + Math.round(ey - dyB * radB) +
                        ' Q ' + Math.round(sx) + ' ' + Math.round(ey) + ' ' + Math.round(sx + dxB * radB) + ' ' + Math.round(ey) +
                        ' L ' + Math.round(ex) + ' ' + Math.round(ey);
                } else {
                    d = 'M ' + Math.round(sx) + ' ' + Math.round(sy) + ' L ' + Math.round(sx) + ' ' + Math.round(ey) + ' L ' + Math.round(ex) + ' ' + Math.round(ey);
                }
            } else {
                ocultar();
                return;
            }
        }

        c.halo.setAttribute('d', d);
        c.linea.setAttribute('d', d);
        c.punto.setAttribute('cx', String(Math.round(ex)));
        c.punto.setAttribute('cy', String(Math.round(ey)));
        c.svg.style.display = '';
        c.svg.setAttribute('data-desde', Math.round(sx) + ',' + Math.round(sy));
        c.svg.setAttribute('data-hasta', Math.round(ex) + ',' + Math.round(ey));
    }

    /* ---------- Componente ---------- */
    function crear(config) {
        config = config || {};
        var id = String(config.id || 'guia');
        var libre = config.modo === 'no-bloqueante';
        var textos = copiarTextos(config.textos);
        var defPasos = Array.isArray(config.pasos) ? config.pasos : [];
        var margenSuperior = Number(config.margenSuperior) || 0;
        var relleno = config.relleno != null && !isNaN(Number(config.relleno)) ? Number(config.relleno) : RELLENO;
        if (config.ludo && global.GuiaLudo) { global.GuiaLudo.configurar(config.ludo); }
        var idUnico = 'guia-buho-' + (++contador);
        var tieneUsuario = !!(config.usuario && String(config.usuario).trim());
        var base = PREFIJO + VERSION + ':' + id;
        var clave = tieneUsuario ? null : base;   // con usuario, la clave se completa con el resumen (async)
        var listo = tieneUsuario
            ? resumenUsuario(config.usuario).then(function (resumen) { clave = base + ':' + resumen; api.clave = clave; })
            : Promise.resolve();

        var activo = false;
        var confirmando = false;
        var lista = [];          // pasos disponibles: { def, nodo }
        var indice = 0;
        var focoPrevio = null;
        var inertados = [];
        var pendiente = 0;       // id de requestAnimationFrame
        var ultimoRectGlobo = null;
        var ultimoRectAviso = null;
        var ui = null;           // DOM de la guía (solo mientras está activa)
        var aviso = null;        // { tarjeta, resolver }
        var intro = null;        // { envoltura, promesa, resolver, temporizador }
        var indicador = null;    // botón «¿Primera vez? Le ayudo»
        var opcionesIndicador = null;
        var ayuda = null;        // { globo, anillo, nodo, pos }
        var ayudaEnEspera = null;
        var vuelo = null;        // vuelo en curso { terminada, saltar, cancelar }
        var escVuelo = null;     // manejador de Esc mientras vuela
        var indicadorSaludo = false;
        var restaurar = null;    // qué mostrar de nuevo al cerrar la ayuda
        var temporizadorMensaje = 0;
        var espacioAnadido = false;

        var anuncio = el('div', 'guia-buho__solo-lectores');
        anuncio.setAttribute('role', 'status');
        anuncio.setAttribute('aria-live', 'polite');
        anuncio.setAttribute('aria-atomic', 'true');
        document.documentElement.appendChild(anuncio);

        // Región viva única: si llegan dos avisos seguidos (< 60 ms) se leen juntos en un solo anuncio.
        var temporizadorAnuncio = 0;
        var anuncioPendiente = '';
        function decir(t) {
            global.clearTimeout(temporizadorAnuncio);
            anuncioPendiente = anuncioPendiente ? anuncioPendiente + ' ' + t : t;
            anuncio.textContent = '';
            temporizadorAnuncio = global.setTimeout(function () { anuncio.textContent = anuncioPendiente; anuncioPendiente = ''; }, 60);
        }

        var botonReabrir = null;
        if (config.botonReabrir !== false && !config.asistente) { botonReabrir = crearBotonReabrir(); }
        var asistente = config.asistente ? crearAsistente() : null;

        /* --- esquina inferior derecha: posición, aviso del código y espacio libre abajo --- */
        function botonEsquina() {
            var c = [indicador, asistente && asistente.boton, botonReabrir];
            for (var i = 0; i < c.length; i++) {
                if (c[i] && !c[i].hidden) { return c[i]; }
            }
            return null;
        }
        function actualizarEsquina() {
            var raiz = document.documentElement;
            var vw = raiz.clientWidth, vh = global.innerHeight;
            var derecha = ESQUINA_DERECHA;
            var av = rectAviso();
            if (av && av.x < vw - ESQUINA_DERECHA) { derecha = Math.max(ESQUINA_DERECHA, Math.round(vw - av.x + AIRE_AVISO)); }
            raiz.style.setProperty('--guia-esquina-derecha', derecha + 'px');
            raiz.classList.toggle('guia-buho-esquina-con-aviso', derecha !== ESQUINA_DERECHA);
            var b = botonEsquina();
            var rb = b ? b.getBoundingClientRect() : null;
            if (rb && rb.height > 0 && b.style.visibility !== 'hidden') {
                // globos de la esquina («¿Es nuevo?», intro, «Aquí estaré…»): encima del botón, cola de 20 px + 4 de aire
                raiz.style.setProperty('--guia-esquina-globo', Math.round(vh - rb.top + 24) + 'px');
                if (rb.width > 0) { raiz.style.setProperty('--guia-cola-derecha', Math.max(12, Math.round(rb.width / 2 - 12)) + 'px'); }
                // y nunca más altos que el hueco sobre Ludo (16 px de aire arriba); el texto se desplaza por dentro
                raiz.style.setProperty('--guia-globo-alto-max', Math.max(240, Math.floor(rb.top - 24 - 16)) + 'px');
            }
            var cj = rectCaja();
            if (cj) {
                // login: el globo de la esquina no pisa la tarjeta (mín. 320 px)
                raiz.style.setProperty('--guia-globo-max', Math.max(320, Math.floor(vw - derecha - (cj.x + cj.w) - 24)) + 'px');
            }
            var alto = rb && rb.height > 0 ? Math.ceil(vh - rb.top + ESQUINA_ABAJO) : 0;
            var zoom = parseFloat(global.getComputedStyle(document.body).zoom) || 1;
            raiz.style.setProperty('--guia-reserva-abajo', Math.ceil(alto / zoom) + 'px');
            var cruzaCaja = !!(rb && cj && rb.left < cj.x + cj.w && rb.right > cj.x);
            raiz.style.setProperty('--guia-reserva-abajo-login', (cruzaCaja ? Math.ceil(alto / zoom) : 0) + 'px');
            raiz.classList.toggle('guia-buho-reserva', alto > 0);
        }
        var esquinaPendiente = 0;
        function programarEsquina() {
            if (esquinaPendiente) { return; }
            esquinaPendiente = global.requestAnimationFrame(function () { esquinaPendiente = 0; actualizarEsquina(); reposicionar(); });
        }
        (function vigilarAviso() {
            global.addEventListener('resize', programarEsquina);
            if (!global.MutationObserver || !document.body) { return; }
            var vistos = [];
            var mo = new global.MutationObserver(function () {
                Array.prototype.forEach.call(document.querySelectorAll('.email-notification'), function (n) {
                    if (vistos.indexOf(n) < 0) { vistos.push(n); mo.observe(n, { attributes: true, attributeFilter: ['style', 'class', 'hidden'] }); }
                });
                programarEsquina();
            });
            mo.observe(document.body, { childList: true });
            Array.prototype.forEach.call(document.querySelectorAll('.email-notification'), function (n) {
                vistos.push(n); mo.observe(n, { attributes: true, attributeFilter: ['style', 'class', 'hidden'] });
            });
        })();

        /* --- globos que no tapan: si el globo pisa el campo explicado, el aviso o Ludo, se aparta a la franja libre
           más cercana (abajo a la izquierda primero; luego arriba, a la derecha o a la izquierda del campo) y un
           conector lo une con el campo. Si no cabe, el cuerpo se acorta y se desplaza por dentro (tabindex=0). --- */
        function restablecerCuerpo(globo) {
            var c = globo.querySelector('.guia-buho__cuerpo');
            if (c && c.style.maxHeight) { c.style.maxHeight = ''; c.style.overflowY = ''; c.removeAttribute('tabindex'); }
            globo.style.width = '';
            globo.classList.remove('guia-buho__globo--apartado', 'guia-buho__globo--abajo-izq');
        }
        function evitarTapar(globo, r, p, conector) {
            var vw = document.documentElement.clientWidth, vh = global.innerHeight, M = 16, AIRE = 8;
            var rem = parseFloat(global.getComputedStyle(document.documentElement).fontSize) || 16;
            var G = { x: p.x, y: p.y, w: globo.offsetWidth, h: globo.offsetHeight };
            var t = r ? { x: r.left - relleno, y: r.top - relleno, w: r.width + relleno * 2, h: r.height + relleno * 2 } : null;
            var engranaje = rectDe(document.querySelector('.config-btn'));
            var obst = [crecer(t, 8), crecer(rectAviso(), 8), crecer(engranaje, 8)];
            var be = botonEsquina(); if (be) { obst.push(crecer(rectDe(be), 8)); }
            obst = obst.filter(Boolean);
            function libreDe(c) {
                return c.x >= 8 && c.y >= 8 && c.x + c.w <= vw - 8 && c.y + c.h <= vh - 8 &&
                    obst.every(function (o) { return !chocan(c, o, 0); });
            }
            if (!t || libreDe(G)) { if (conector) { conector.svg.style.display = 'none'; } return p; }
            var abajo = vh - ESQUINA_ABAJO;
            var franjas = [
                { lado: 'abajo', x0: M, y0: t.y + t.h + AIRE, x1: vw - M, y1: abajo },
                { lado: 'arriba', x0: M, y0: M, x1: vw - M, y1: t.y - AIRE },
                { lado: 'derecha', x0: t.x + t.w + AIRE * 2, y0: M, x1: vw - M, y1: engranaje ? Math.min(abajo, engranaje.y - AIRE) : abajo },
                { lado: 'izquierda', x0: M, y0: M, x1: t.x - AIRE * 2, y1: abajo }
            ];
            for (var i = 0; i < franjas.length; i++) {
                var f = franjas[i];
                f.x0 = Math.ceil(f.x0); f.y0 = Math.ceil(f.y0); f.x1 = Math.floor(f.x1); f.y1 = Math.floor(f.y1);   // sin medios píxeles
                var fw = f.x1 - f.x0, fh = f.y1 - f.y0;
                // a los lados solo si cabe un globo legible (18 rem: 288 px al 100 %, 461 px al 160 %)
                if (fh < 160 || fw < (f.lado === 'abajo' || f.lado === 'arriba' ? 280 : Math.min(G.w, 18 * rem))) { continue; }
                restablecerCuerpo(globo);
                if (G.w > fw) { globo.style.width = fw + 'px'; }
                var gw = globo.offsetWidth, gh = globo.offsetHeight;
                var cuerpo = globo.querySelector('.guia-buho__cuerpo');
                if (gh > fh && cuerpo) {
                    var alto = cuerpo.offsetHeight - (gh - fh);
                    if (alto < 96) { continue; }
                    cuerpo.style.maxHeight = alto + 'px';
                    cuerpo.style.overflowY = 'auto';
                    cuerpo.setAttribute('tabindex', '0');
                    gh = globo.offsetHeight;
                }
                if (gh > fh) { continue; }
                var yMedio = Math.min(Math.max(t.y + t.h / 2 - gh / 2, f.y0), f.y1 - gh);
                var ps = f.lado === 'abajo' ? [{ x: M, y: f.y1 - gh }, { x: vw - ESQUINA_DERECHA - gw, y: f.y1 - gh }]
                    : f.lado === 'arriba' ? [{ x: M, y: M }, { x: vw - M - gw, y: M }]
                    : f.lado === 'derecha' ? [{ x: f.x0, y: yMedio }, { x: f.x0, y: f.y0 }]
                    : [{ x: f.x1 - gw, y: yMedio }, { x: f.x1 - gw, y: f.y0 }];
                for (var k = 0; k < ps.length; k++) {
                    var c = { x: ps[k].x, y: ps[k].y, w: gw, h: gh };
                    if (libreDe(c)) {
                        globo.classList.add('guia-buho__globo--apartado');
                        globo.classList.toggle('guia-buho__globo--abajo-izq', f.lado === 'abajo' && k === 0);
                        if (conector) { dibujarConector(conector, c, t); }
                        return ps[k];
                    }
                }
            }
            restablecerCuerpo(globo);
            if (conector) { conector.svg.style.display = 'none'; }
            return p;
        }

        function crearBotonReabrir() {
            var boton = el('button', 'guia-buho-reabrir');
            boton.type = 'button';
            boton.id = (config.botonReabrir && config.botonReabrir.id) || 'guiaBuhoReabrir';
            if (config.buho) { boton.appendChild(spriteLudo(config.buho, 'guia-buho-reabrir__buho')); }
            boton.appendChild(el('span', 'guia-buho-reabrir__texto', textos.reabrir));
            boton.addEventListener('click', function () { api.iniciar(); });
            document.documentElement.appendChild(boton);
            return boton;
        }

        /* --- estado guardado --- */
        function yaVista() {
            if (!clave) { return false; }
            var valor = leer(clave);
            return valorGuiaValido(valor);
        }

        function guardarEstado(estado) {
            if (ESTADOS.indexOf(estado) < 0) { return Promise.resolve(); }
            return listo.then(function () {
                escribir(clave, JSON.stringify({ estado: estado, fecha: new Date().toISOString() }));
            });
        }

        /* --- pasos disponibles --- */
        function resolverPasos() {
            var salida = [];
            defPasos.forEach(function (def) {
                if (!def) { return; }
                if (!def.selector) { salida.push({ def: def, nodo: null }); return; }
                var nodo = buscar(def.selector);
                if (esVisible(nodo)) { salida.push({ def: def, nodo: nodo }); }
                // si falta el selector o está oculto, se salta ese paso sin romper la guía
            });
            return salida;
        }

        // Con «ic» (solo modo no bloqueante) el botón lleva un icono y el texto va en un <span>.
        function boton(clase, texto, ic) {
            var b = el('button', clase);
            b.type = 'button';
            if (ic) {
                b.appendChild(icono(ic));
                b.appendChild(el('span', null, texto));
            } else {
                b.textContent = texto;
            }
            return b;
        }

        // Cambia el texto y, si se pasa «ic», también el ícono (p. ej. flecha → en «Siguiente»
        // y ✓ en «Terminar»). Sin innerHTML: se reemplaza el <svg> y el nuevo lleva aria-hidden.
        function ponerEtiqueta(b, texto, ic) {
            var sp = b.querySelector('span');
            (sp || b).textContent = texto;
            if (!ic) { return; }
            var nuevo = icono(ic);
            var viejo = b.querySelector('svg');
            if (viejo) { b.replaceChild(nuevo, viejo); }
            else if (sp) { b.insertBefore(nuevo, sp); }
            else { b.insertBefore(nuevo, b.firstChild); }
        }

        // Saludo y señal de Ludo en el globo (spec §7): primera vez saludar(2) a los 120 ms y señalar a los 2170 ms;
        // cada cambio de paso saludar(1) y señalar a los 1300 ms. Todo termina: nada queda en bucle.
        function animarLudo(globo, primera, inicio) {
            var G = global.GuiaLudo;
            var caja = globo && globo.querySelector('.guia-buho-ludo-sprite');
            var l = ludoDe(caja);
            if (!G || !l) { return; }
            if (typeof l.getAnimations === 'function') {
                l.getAnimations({ subtree: true }).forEach(function (a) { try { a.cancel(); } catch (e) { /* */ } });
            }
            var ciclos = primera ? 2 : 1;
            var ini = inicio != null ? inicio : (primera ? 120 : 0);
            G.saludar(l, ciclos, ini);
            G.senalar(l, ini + G.duracionSaludo(ciclos));
        }

        /* --- construcción del DOM de la guía --- */
        function construir() {
            var raiz = el('div', 'guia-buho' + (libre ? ' guia-buho--libre' : ''));
            var capa = null;
            if (!libre) {
                capa = el('div', 'guia-buho__capa');
                capa.setAttribute('aria-hidden', 'true');
                raiz.appendChild(capa);
            }
            var resalte = el('div', 'guia-buho__resalte' + (libre ? ' guia-buho__resalte--anillo' : ''));
            resalte.setAttribute('aria-hidden', 'true');

            var globo = el('div', 'guia-buho__globo');
            globo.setAttribute('role', 'dialog');
            globo.setAttribute('aria-modal', libre ? 'false' : 'true');
            globo.setAttribute('aria-labelledby', idUnico + '-titulo');
            globo.setAttribute('aria-describedby', idUnico + '-texto');
            globo.tabIndex = -1;

            var cabecera = el('div', 'guia-buho__fila');
            if (config.buho) { cabecera.appendChild(spriteLudo(config.buho, 'guia-buho__buho')); }

            var tarjeta = libre ? el('div', 'guia-buho__tarjeta') : null;
            var cuerpo = el('div', 'guia-buho__cuerpo');
            var vivo = el('div', 'guia-buho__vivo');
            vivo.setAttribute('aria-live', 'polite');
            vivo.setAttribute('aria-atomic', 'true');
            var paso = el('p', 'guia-buho__paso');
            var titulo = el('h2', 'guia-buho__titulo');
            titulo.id = idUnico + '-titulo';
            var texto = el('p', 'guia-buho__texto');
            texto.id = idUnico + '-texto';
            vivo.appendChild(paso);
            vivo.appendChild(titulo);
            var ejemplo = el('p', 'guia-buho__ejemplo');
            ejemplo.hidden = true;
            vivo.appendChild(texto);
            vivo.appendChild(ejemplo);

            var confirmacion = el('div', 'guia-buho__confirmacion');
            confirmacion.hidden = true;
            confirmacion.appendChild(el('p', 'guia-buho__confirmar-titulo', textos.confirmarTitulo));
            confirmacion.appendChild(el('p', 'guia-buho__texto', textos.confirmarTexto));

            cuerpo.appendChild(vivo);
            cuerpo.appendChild(confirmacion);
            if (tarjeta) { tarjeta.appendChild(cuerpo); cabecera.appendChild(tarjeta); } else { cabecera.appendChild(cuerpo); }

            var acciones = el('div', 'guia-buho__acciones');
            var atras = boton('guia-buho__boton guia-buho__boton--secundario', textos.atras, libre ? ICONO.atras : null);
            var siguiente = boton('guia-buho__boton guia-buho__boton--primario', textos.siguiente, libre ? ICONO.sig : null);
            var saltar = boton('guia-buho__boton guia-buho__boton--texto', textos.saltar, libre ? ICONO.cerrar : null);
            acciones.appendChild(atras);
            acciones.appendChild(siguiente);
            var campo = null;
            if (libre) {
                campo = boton('guia-buho__boton guia-buho__boton--secundario', textos.irAlCampo);
                campo.hidden = true;
                acciones.appendChild(campo);
            }
            acciones.appendChild(saltar);

            var accionesConfirmar = el('div', 'guia-buho__acciones');
            accionesConfirmar.hidden = true;
            var seguir = boton('guia-buho__boton guia-buho__boton--primario', textos.confirmarSeguir);
            var salir = boton('guia-buho__boton guia-buho__boton--secundario', textos.confirmarSalir);
            accionesConfirmar.appendChild(seguir);
            accionesConfirmar.appendChild(salir);

            globo.appendChild(cabecera);
            if (tarjeta) {
                tarjeta.appendChild(acciones);
                tarjeta.appendChild(accionesConfirmar);
            } else {
                globo.appendChild(acciones);
                globo.appendChild(accionesConfirmar);
            }
            raiz.appendChild(resalte);
            raiz.appendChild(globo);

            atras.addEventListener('click', function () {
                if (atras.getAttribute('aria-disabled') === 'true') { return; }
                ir(indice - 1, -1);
            });
            siguiente.addEventListener('click', function () {
                if (indice >= lista.length - 1) { cerrar('completada'); } else { ir(indice + 1, 1); }
            });
            saltar.addEventListener('click', function () { cerrar('saltada'); });
            seguir.addEventListener('click', function () { confirmar(false); });
            salir.addEventListener('click', function () { cerrar('saltada'); });
            if (campo) {
                campo.addEventListener('click', function () {
                    var nodo = lista[indice] && lista[indice].nodo;
                    if (esEnfocable(nodo)) { nodo.focus(); }
                });
            }

            return {
                raiz: raiz, capa: capa, resalte: resalte, globo: globo, paso: paso, titulo: titulo,
                texto: texto, ejemplo: ejemplo, vivo: vivo, confirmacion: confirmacion, acciones: acciones,
                accionesConfirmar: accionesConfirmar, atras: atras, siguiente: siguiente,
                saltar: saltar, seguir: seguir, salir: salir, campo: campo
            };
        }

        /* --- navegación entre pasos --- */
        function ir(nuevo, direccion) {
            if (!activo) { return; }
            direccion = direccion || 1;
            nuevo = limitar(nuevo, 0, lista.length - 1);
            // re-validar el destino: si desapareció del DOM, se salta
            while (lista.length) {
                var candidato = lista[nuevo];
                if (!candidato.def.selector || esVisible(candidato.nodo = buscar(candidato.def.selector))) { break; }
                lista.splice(nuevo, 1);
                if (!lista.length) { break; }
                if (direccion < 0) { nuevo = Math.max(0, nuevo - 1); } else { nuevo = Math.min(nuevo, lista.length - 1); }
            }
            if (!lista.length) { cerrar(null); return; }
            indice = nuevo;
            confirmando = false;
            pintar();
        }

        function pintar() {
            var actual = lista[indice];
            var def = actual.def;
            var ultimo = indice === lista.length - 1;

            ui.confirmacion.hidden = true;
            ui.accionesConfirmar.hidden = true;
            ui.vivo.hidden = false;
            ui.acciones.hidden = false;
            ui.paso.textContent = plantilla(textos.paso, { n: indice + 1, total: lista.length });
            ui.titulo.textContent = def.titulo || '';
            ui.texto.textContent = def.texto || '';
            ui.ejemplo.textContent = def.ejemplo || '';
            ui.ejemplo.hidden = !def.ejemplo;
            if (libre) {
                // Spec §6: «Atrás» se queda a la vista y deshabilitado (aria-disabled) en el paso 1.
                ui.atras.hidden = false;
                ui.atras.setAttribute('aria-disabled', indice === 0 ? 'true' : 'false');
            } else {
                ui.atras.hidden = indice === 0;
            }
            ponerEtiqueta(ui.siguiente, ultimo ? textos.terminar : textos.siguiente, libre ? (ultimo ? ICONO.ok : ICONO.sig) : null);
            if (ui.campo) { ui.campo.hidden = !esEnfocable(actual.nodo); }
            ui.globo.scrollTop = 0;

            actual.fijo = !!actual.nodo && esFijo(actual.nodo);
            desplazarHasta(actual.nodo);
            posicionar();
            animarLudo(ui.globo, !ui.saludado);
            ui.saludado = true;

            // si el botón enfocado se ocultó (p. ej. «Atrás» en el primer paso), devolver el foco
            if (!ui.globo.contains(document.activeElement) || document.activeElement.hidden) {
                ui.siguiente.focus();
            }
        }

        function confirmar(mostrar) {
            if (!activo) { return; }
            confirmando = mostrar;
            ui.vivo.hidden = mostrar;
            ui.acciones.hidden = mostrar;
            ui.confirmacion.hidden = !mostrar;
            ui.accionesConfirmar.hidden = !mostrar;
            posicionar();
            (mostrar ? ui.seguir : ui.siguiente).focus();
        }

        /* --- desplazamiento y posición --- */
        // Pantallas angostas en modo no bloqueante: el globo ocupa buena parte de la pantalla y va pegado
        // abajo. Se añade espacio al final de la página (padding de <html>, no altera el centrado del
        // <body>) para poder subir el campo por encima del globo con el scroll normal.
        function despejarAbajo(globo) {
            var angosto = document.documentElement.clientWidth < ANCHO_MOVIL;
            if (!angosto) { liberarEspacio(); return; }
            var extra = Math.ceil(globo.offsetHeight + MARGEN * 2);
            // «important»: en pantallas angostas el CSS del simulador fija «html { padding: 0 !important }»
            document.documentElement.style.setProperty('padding-bottom', extra + 'px', 'important');
            espacioAnadido = true;
        }

        function liberarEspacio() {
            if (!espacioAnadido) { return; }
            document.documentElement.style.removeProperty('padding-bottom');
            espacioAnadido = false;
        }

        function desplazarHasta(nodo, globo) {
            if (!nodo) { return; }
            if (esFijo(nodo)) {
                // fijo o «sticky»: no hay que desplazar hacia él, salvo que un paso anterior haya
                // bajado la página y lo haya dejado fuera de la pantalla por arriba
                if (nodo.getBoundingClientRect().top < 0 && typeof global.scrollTo === 'function') {
                    global.scrollTo({ top: 0, behavior: reducirMovimiento() ? 'auto' : 'smooth' });
                }
                return;
            }
            globo = globo || ui.globo;
            var angosto = document.documentElement.clientWidth < ANCHO_MOVIL;
            if (libre && angosto) { despejarAbajo(globo); }
            var altoGlobo = angosto ? globo.offsetHeight + MARGEN : MARGEN;
            var vh = global.innerHeight;
            var libreArriba = margenSuperior + MARGEN;
            var libreAbajo = vh - altoGlobo - MARGEN;
            var r = nodo.getBoundingClientRect();
            if (r.top >= libreArriba && r.bottom <= libreAbajo) { return; }
            var alto = libreAbajo - libreArriba;
            var deseado = r.height < alto ? libreArriba + (alto - r.height) / 2 : libreArriba;
            var delta = r.top - deseado;
            if (Math.abs(delta) < 2) { return; }
            var opciones = { top: delta, behavior: reducirMovimiento() ? 'auto' : 'smooth' };
            var contenedor = contenedorDeScroll(nodo);
            if (typeof contenedor.scrollBy === 'function') { contenedor.scrollBy(opciones); }
        }

        // Tarjeta del login junto a la que se coloca el panel (config.caja, selector opcional).
        function rectCaja() {
            var n = config.caja ? buscar(config.caja) : null;
            if (!n) { return null; }
            var b = n.getBoundingClientRect();
            return { x: b.left, y: b.top, w: b.width, h: b.height };
        }

        function posicionar() {
            if (!activo || !ui) { return; }
            var actual = lista[indice];
            var globo = ui.globo;
            var angosto = document.documentElement.clientWidth < ANCHO_MOVIL;
            var vh = global.innerHeight;
            var r = actual.nodo ? actual.nodo.getBoundingClientRect() : null;
            // En pantallas angostas el globo va pegado abajo; si el elemento es fijo y está
            // en la mitad inferior (botones flotantes), se pega arriba para no taparlo.
            var pegadoArriba = angosto && !!r && actual.fijo && (r.top + r.height / 2) > vh / 2;
            globo.classList.toggle('guia-buho__globo--base', angosto);
            globo.classList.toggle('guia-buho__globo--base-arriba', pegadoArriba);

            if (r) {
                ponerAnillo(ui.resalte, r, relleno);
                if (ui.capa) { ui.capa.classList.remove('guia-buho__capa--oscura'); }
            } else {
                ui.resalte.hidden = true;
                if (ui.capa) { ui.capa.classList.add('guia-buho__capa--oscura'); }
            }
            if (angosto) {
                globo.style.left = '';
                globo.style.top = '';
                if (ui.conector) { ui.conector.svg.style.display = 'none'; }
                return;
            }
            restablecerCuerpo(globo);
            var p = ubicar(globo, r, actual.def.posicion || 'auto', libre, relleno, rectCaja());
            if (!ui.conector) { ui.conector = crearConector(ui.raiz); }
            p = evitarTapar(globo, r, p, ui.conector);
            globo.style.left = Math.round(p.x) + 'px';
            globo.style.top = Math.round(p.y) + 'px';
            encajarEnVentana(globo);
        }

        function posicionarAyuda() {
            if (!ayuda) { return; }
            if (!esVisible(ayuda.nodo)) { ocultarAyuda(); return; }
            var r = ayuda.nodo.getBoundingClientRect();
            ponerAnillo(ayuda.anillo, r, relleno);
            var angosto = document.documentElement.clientWidth < ANCHO_MOVIL;
            ayuda.globo.classList.toggle('guia-buho__globo--base', angosto);
            if (angosto) {
                ayuda.globo.style.left = '';
                ayuda.globo.style.top = '';
                if (ayuda.conector) { ayuda.conector.svg.style.display = 'none'; }
                return;
            }
            restablecerCuerpo(ayuda.globo);
            var p = ubicar(ayuda.globo, r, ayuda.pos, true, relleno, rectCaja());
            if (!ayuda.conector) { ayuda.conector = crearConector(ayuda.contenedor); }
            p = evitarTapar(ayuda.globo, r, p, ayuda.conector);
            ayuda.globo.style.left = Math.round(p.x) + 'px';
            ayuda.globo.style.top = Math.round(p.y) + 'px';
            encajarEnVentana(ayuda.globo);
        }

        function reposicionar() {
            if (pendiente) { return; }
            pendiente = global.requestAnimationFrame(function () {
                pendiente = 0;
                posicionar();
                posicionarAyuda();
            });
        }

        function escucharPantalla(si) {
            if (si) {
                global.addEventListener('resize', reposicionar);
                global.addEventListener('scroll', reposicionar, true);
            } else if (!activo && !ayuda) {
                global.removeEventListener('resize', reposicionar);
                global.removeEventListener('scroll', reposicionar, true);
            }
        }

        /* --- teclado y foco --- */
        function enfocables() {
            var todos = ui.globo.querySelectorAll('button');
            return Array.prototype.filter.call(todos, function (b) {
                return !b.disabled && !b.hidden && !b.closest('[hidden]');
            });
        }

        function alTeclear(e) {
            if (!activo) { return; }
            var dentro = ui.globo.contains(document.activeElement);
            // Modo no bloqueante: la guía no interfiere con el teclado mientras se escribe en un campo.
            if (libre && (!dentro || e.key === 'Tab')) { return; }
            if (e.key === 'Escape' || e.key === 'Esc') {
                e.preventDefault();
                e.stopPropagation();
                confirmar(!confirmando);
                return;
            }
            if (e.key === 'Tab') {
                var botones = enfocables();
                if (!botones.length) { e.preventDefault(); return; }
                var primero = botones[0];
                var ultimo = botones[botones.length - 1];
                if (e.shiftKey && (!dentro || document.activeElement === primero)) {
                    e.preventDefault();
                    ultimo.focus();
                } else if (!e.shiftKey && (!dentro || document.activeElement === ultimo)) {
                    e.preventDefault();
                    primero.focus();
                }
                return;
            }
            if (!confirmando && !e.altKey && !e.ctrlKey && !e.metaKey) {
                if (e.key === 'ArrowRight') {
                    e.preventDefault();
                    if (indice < lista.length - 1) { ir(indice + 1, 1); }
                } else if (e.key === 'ArrowLeft') {
                    e.preventDefault();
                    if (indice > 0) { ir(indice - 1, -1); }
                }
            }
        }

        function alEnfocar(e) {
            if (activo && ui && !ui.globo.contains(e.target)) {
                var botones = enfocables();
                if (botones.length) { botones[0].focus(); }
            }
        }

        // Solo modo modal: el resto de la página queda inerte (sin foco ni lectura).
        // La guía se monta en <html>, fuera de <body>: el simulador aplica «body { zoom: 0.8 }»
        // y así el globo, el recorte y las medidas en rem no quedan reducidos al 80 %.
        function aislarFondo() {
            inertados = [];
            Array.prototype.forEach.call(document.documentElement.children, function (hijo) {
                if (hijo === ui.raiz || hijo === anuncio || hijo.inert) { return; }
                hijo.inert = true;
                inertados.push(hijo);
            });
        }

        function liberarFondo() {
            inertados.forEach(function (hijo) { hijo.inert = false; });
            inertados = [];
        }

        /* --- ciclo de vida de la guía --- */
        function cerrar(estado) {
            if (!activo) { return; }
            var teniaFocoDentro = ui.globo.contains(document.activeElement);
            ultimoRectGlobo = ludoRectDe(ui.globo) || ui.globo.getBoundingClientRect();
            activo = false;
            confirmando = false;
            document.removeEventListener('keydown', alTeclear, true);
            if (!libre) { document.removeEventListener('focusin', alEnfocar, true); }
            escucharPantalla(false);
            if (pendiente) { global.cancelAnimationFrame(pendiente); pendiente = 0; }
            liberarFondo();
            if (!ayuda) { liberarEspacio(); }
            if (ui.raiz.parentNode) { ui.raiz.parentNode.removeChild(ui.raiz); }
            ui = null;
            if (estado) {
                guardarEstado(estado);
                decir(estado === 'completada' ? textos.anuncioFin : textos.anuncioSalto);
            }
            if (asistente && estado) { mostrarAsistente({ vuelo: true, mensaje: true, desde: ultimoRectGlobo }); }
            if (!libre || teniaFocoDentro) { devolverFoco(); }
            if (typeof config.alCerrar === 'function') {
                try { config.alCerrar(estado); } catch (e) { /* un fallo del callback no rompe la guía */ }
            }
            if (ayudaEnEspera) {
                var pendienteAyuda = ayudaEnEspera;
                ayudaEnEspera = null;
                if (vuelo) {
                    // La ayuda pendiente espera a que Ludo termine de volar (o de saltarse el vuelo) y se pose.
                    var enVuelo = vuelo;
                    enVuelo.terminada.then(function () { global.setTimeout(function () { mostrarAyuda(pendienteAyuda); }, 400); });
                } else {
                    mostrarAyuda(pendienteAyuda);
                }
            }
        }

        function devolverFoco() {
            var destino = focoPrevio;
            if (!destino || !document.contains(destino) || destino === document.body || !esVisible(destino)) {
                destino = botonReabrir || (asistente && asistente.boton) || buscar(config.focoFinal);
            }
            focoPrevio = null;
            if (destino && typeof destino.focus === 'function') { destino.focus(); }
        }

        /* --- indicador «¿Primera vez? Le ayudo» y ventana «¿Es nuevo en el simulador?» --- */
        // La ventana NUNCA se abre sola. El indicador es un <button> fijo, fuera del flujo, con el texto visible
        // como nombre accesible (Ludo va con aria-hidden). Clic, Entrar o Espacio abren la ventana encima de él;
        // el indicador SIGUE visible y abierto (aria-expanded="true"): un segundo clic, o Esc, la cierra sin guardar
        // nada y el foco vuelve al indicador (spec C9).
        function crearIndicador() {
            var b = el('button', 'guia-buho-indicador');
            b.type = 'button';
            b.id = 'guiaBuhoIndicador';
            b.hidden = true;
            b.setAttribute('aria-haspopup', 'dialog');
            b.setAttribute('aria-expanded', 'false');
            b.setAttribute('aria-controls', idUnico + '-aviso');
            if (config.buho) { b.appendChild(spriteLudo(config.buho, 'guia-buho-indicador__sprite')); }
            var etiqueta = el('span', 'guia-buho-indicador__etiqueta', (opcionesIndicador && opcionesIndicador.textoCorto) || textos.indicadorTexto);
            b.appendChild(etiqueta);
            b.addEventListener('click', function () {
                if (aviso) { aviso.cerrar('cerrado'); return; }
                var promesa = preguntarSiEsNuevo(opcionesIndicador || {});
                if (opcionesIndicador && typeof opcionesIndicador.alResponder === 'function') {
                    promesa.then(opcionesIndicador.alResponder);
                }
            });
            b.addEventListener('keydown', function (e) {
                if (aviso && (e.key === 'Escape' || e.key === 'Esc')) { e.preventDefault(); aviso.cerrar('cerrado'); }
            });
            document.documentElement.appendChild(b);
            return b;
        }

        function mostrarIndicador(opciones) {
            if (opciones) { opcionesIndicador = opciones; }
            if (!indicador) { indicador = crearIndicador(); }
            if ((asistente && !asistente.boton.hidden) || activo || intro) { return; }
            var estabaOculto = indicador.hidden;
            indicador.hidden = false;
            actualizarEsquina();
            indicador.setAttribute('aria-expanded', aviso ? 'true' : 'false');
            if (estabaOculto) {
                // Entrada de 320 ms y UN solo saludo de 2 aleteos a los 360 ms; después queda quieto (spec §7).
                indicador.classList.remove('entra');
                void indicador.offsetWidth;
                indicador.classList.add('entra');
                if (!indicadorSaludo && global.GuiaLudo) {
                    indicadorSaludo = true;
                    var l = ludoDe(indicador.querySelector('.guia-buho-ludo-sprite'));
                    if (l) { global.GuiaLudo.saludar(l, 2, 360); }
                }
            }
        }

        function ocultarIndicador() {
            if (!indicador) { return; }
            indicador.hidden = true;
            indicador.setAttribute('aria-expanded', 'false');
            programarEsquina();
        }

        function preguntarSiEsNuevo(opciones) {
            opciones = opciones || opcionesIndicador || {};
            if (aviso) { return aviso.promesa; }
            var resolver;
            var promesa = new Promise(function (ok) { resolver = ok; });
            var tarjeta = el('div', 'guia-buho-aviso guia-buho__globo');
            var envoltura = el('div', 'guia-buho guia-buho--libre');
            envoltura.appendChild(tarjeta);
            tarjeta.id = idUnico + '-aviso';
            tarjeta.setAttribute('role', 'dialog');
            tarjeta.setAttribute('aria-modal', 'false');
            tarjeta.setAttribute('aria-labelledby', idUnico + '-aviso-titulo');
            tarjeta.setAttribute('aria-describedby', idUnico + '-aviso-texto');
            var tituloTexto = opciones.titulo || textos.avisoTitulo;
            var cuerpoTexto = opciones.texto || textos.avisoTexto;
            var titulo = el('h2', 'guia-buho__titulo', tituloTexto);
            titulo.id = idUnico + '-aviso-titulo';
            var texto = el('p', 'guia-buho__texto', cuerpoTexto);
            texto.id = idUnico + '-aviso-texto';
            var acciones = el('div', 'guia-buho__acciones');
            var si = boton('guia-buho__boton guia-buho__boton--primario', opciones.si || textos.avisoSi, ICONO.sig);
            var no = boton('guia-buho__boton guia-buho__boton--secundario', opciones.no || textos.avisoNo);
            acciones.appendChild(si);
            acciones.appendChild(no);
            tarjeta.appendChild(titulo);
            tarjeta.appendChild(texto);
            tarjeta.appendChild(acciones);

            function terminarAviso(respuesta) {
                if (!aviso) { return; }
                ultimoRectAviso = ludoRectDe(indicador) || tarjeta.getBoundingClientRect();
                aviso = null;
                if (envoltura.parentNode) { envoltura.parentNode.removeChild(envoltura); }
                if (indicador) {
                    indicador.setAttribute('aria-expanded', 'false');
                    if (respuesta === 'cerrado') {
                        indicador.hidden = false;
                        indicador.focus();
                    } else {
                        indicador.hidden = true;
                    }
                }
                resolver(respuesta);
            }
            si.addEventListener('click', function () { terminarAviso('si'); });
            no.addEventListener('click', function () { terminarAviso('no'); });
            tarjeta.addEventListener('keydown', function (e) {
                if (e.key === 'Escape' || e.key === 'Esc') { e.preventDefault(); terminarAviso('cerrado'); }
            });

            if (indicador) {
                indicador.hidden = false;
                indicador.setAttribute('aria-expanded', 'true');
            }
            document.documentElement.appendChild(envoltura);
            aviso = { tarjeta: tarjeta, promesa: promesa, cerrar: terminarAviso };
            // Texto al 160 % junto a la tarjeta del login: si el texto se desplaza por dentro, se alcanza con el teclado.
            if (texto.scrollHeight > texto.clientHeight + 1) { texto.setAttribute('tabindex', '0'); }
            decir(tituloTexto + ' ' + cuerpoTexto);
            // La apertura es siempre a petición de la persona: el foco va al botón «Sí».
            si.focus();
            return promesa;
        }

        function ludoRectDe(contenedor) {
            var l = contenedor && ludoDe(contenedor.querySelector('.guia-buho-ludo-sprite'));
            return l ? l.getBoundingClientRect() : null;
        }

        /* --- asistente fijo (Ludo en la esquina) y su vuelo de 8 s --- */
        function crearAsistente() {
            var cfg = typeof config.asistente === 'object' ? config.asistente : {};
            var b = el('button', 'guia-buho-asistente');
            b.type = 'button';
            b.id = cfg.id || 'guiaBuhoAsistente';
            b.hidden = true;
            b.setAttribute('aria-label', cfg.etiqueta || textos.asistenteEtiqueta);
            if (config.buho) { b.appendChild(spriteLudo(config.buho, 'guia-buho-asistente__buho')); }
            var nombre = el('span', 'guia-buho-asistente__nombre', cfg.nombre || textos.asistenteNombre);
            nombre.setAttribute('aria-hidden', 'true');
            b.appendChild(nombre);
            var mensaje = el('div', 'guia-buho-mensaje', cfg.mensaje || textos.asistenteMensaje);
            mensaje.hidden = true;
            mensaje.setAttribute('aria-hidden', 'true');   // se anuncia por la región aria-live, una sola vez
            b.addEventListener('click', function () {
                cancelarVuelo();
                api.iniciar();   // repite la guía desde el paso 1, sin la intro (A6)
            });
            // El globo de 10 s no se oculta mientras haya puntero sobre Ludo o sobre el globo, ni con foco de
            // teclado (:focus-visible) en Ludo; en ese caso se oculta al salir (spec C6, A8).
            [b, mensaje].forEach(function (n) {
                n.addEventListener('mouseleave', soltarMensaje);
            });
            b.addEventListener('blur', soltarMensaje);
            document.documentElement.appendChild(b);
            document.documentElement.appendChild(mensaje);
            return { boton: b, mensaje: mensaje, textoMensaje: cfg.mensaje || textos.asistenteMensaje, esperando: false };
        }

        function cancelarVuelo() {
            if (vuelo) {
                var v = vuelo;
                vuelo = null;
                if (escVuelo) { document.removeEventListener('keydown', escVuelo, true); escVuelo = null; }
                v.cancelar();
                if (asistente) { asistente.boton.style.visibility = ''; }
            }
            if (temporizadorMensaje) { global.clearTimeout(temporizadorMensaje); temporizadorMensaje = 0; }
            if (asistente) { asistente.mensaje.hidden = true; asistente.esperando = false; }
        }

        // Cuenta solo lo que de verdad retiene el globo: puntero sobre Ludo o sobre el globo, o foco de teclado en Ludo.
        function mensajeRetenido() {
            if (!asistente) { return false; }
            var b = asistente.boton;
            return !!(b.matches(':hover') || b.matches(':focus-visible') || asistente.mensaje.matches(':hover'));
        }

        function intentarOcultarMensaje() {
            if (!asistente || asistente.mensaje.hidden) { return; }
            if (mensajeRetenido()) { asistente.esperando = true; return; }
            asistente.mensaje.hidden = true;
            asistente.esperando = false;
        }

        function soltarMensaje() {
            if (asistente && asistente.esperando) { global.setTimeout(intentarOcultarMensaje, 0); }
        }

        // Se oculta a los 10 s; Ludo y «Ver la guía» siguen visibles y clicables.
        function programarOcultarMensaje() {
            if (temporizadorMensaje) { global.clearTimeout(temporizadorMensaje); temporizadorMensaje = 0; }
            if (!asistente) { return; }
            asistente.esperando = false;
            temporizadorMensaje = global.setTimeout(function () {
                temporizadorMensaje = 0;
                intentarOcultarMensaje();
            }, 10000);
        }

        function revelarMensajeAsistente(anunciar) {
            if (!asistente || asistente.boton.hidden || vuelo) { return; }
            var m = asistente.mensaje;
            m.hidden = false;
            m.style.animation = 'none';
            void m.offsetWidth;
            m.style.animation = '';
            if (anunciar) { decir(asistente.textoMensaje); }
            programarOcultarMensaje();
        }

        function campoEditable(n) {
            if (!n || n === document.body || n === document.documentElement) { return false; }
            var t = (n.tagName || '').toLowerCase();
            return t === 'input' || t === 'textarea' || t === 'select' || n.isContentEditable === true;
        }

        // Ludo ya está en la esquina (tras el vuelo o directo): aparece con fundido (salvo tras el vuelo, por continuidad),
        // recibe el foco y, si corresponde, dice «Aquí estaré por si tiene dudas.» una sola vez.
        function posarAsistente(o) {
            var b = asistente.boton;
            b.hidden = false;
            b.style.visibility = '';
            actualizarEsquina();
            if (!o.sinFundido && typeof b.animate === 'function') {
                b.animate([{ opacity: 0 }, { opacity: 1 }], { duration: reducirMovimiento() ? 200 : 280, easing: reducirMovimiento() ? 'linear' : 'cubic-bezier(0,0,.2,1)' });
            }
            if (o.enfocar) { b.focus({ preventScroll: true }); }
            if (o.mensaje) { revelarMensajeAsistente(true); }
        }

        // opciones: vuelo (true = vuelo de 8 s hasta la esquina; con movimiento reducido o sin offset-path no hay vuelo),
        //           enfocar, mensaje (globo «Aquí estaré…»), desde (rect del Ludo de origen).
        function mostrarAsistente(opciones) {
            if (!asistente) { return; }
            opciones = opciones || {};
            ocultarIndicador();
            cancelarVuelo();
            var b = asistente.boton;
            b.hidden = false;
            actualizarEsquina();   // el destino del vuelo es la esquina ya colocada (abajo a la derecha)
            var G = global.GuiaLudo;
            // Vuelo solo en el login (modo no bloqueante); en las pantallas de la banca Ludo aparece con fundido de 280 ms.
            if (opciones.vuelo && libre && G && typeof G.volar === 'function') {
                b.style.visibility = 'hidden';   // ya colocado, pero invisible: se mide el destino exacto
                var cajaVuelo = rectCaja();
                var v = G.volar({
                    desde: opciones.desde || ultimoRectAviso,
                    destino: ludoDe(b.querySelector('.guia-buho-ludo-sprite')) || b,
                    cajaDerecha: cajaVuelo ? cajaVuelo.x + cajaVuelo.w : 0
                });
                if (v) {
                    vuelo = v;
                    // Saltar el vuelo (WCAG 2.2.2): Esc o un clic sobre Ludo lo posan al instante.
                    escVuelo = function (e) {
                        if (e.key === 'Escape' || e.key === 'Esc') { e.preventDefault(); v.saltar(); }
                    };
                    document.addEventListener('keydown', escVuelo, true);
                    v.terminada.then(function () {
                        if (vuelo !== v) { return; }
                        vuelo = null;
                        document.removeEventListener('keydown', escVuelo, true);
                        escVuelo = null;
                        posarAsistente({
                            sinFundido: true,
                            mensaje: opciones.mensaje !== false,
                            enfocar: opciones.enfocar !== false && !campoEditable(document.activeElement)
                        });
                    });
                    return;
                }
                b.style.visibility = '';
                posarAsistente({ mensaje: opciones.mensaje !== false, enfocar: opciones.enfocar !== false && !campoEditable(document.activeElement) });
                return;
            }
            if (opciones.vuelo) {
                posarAsistente({ mensaje: opciones.mensaje !== false, enfocar: opciones.enfocar !== false && !campoEditable(document.activeElement) });
                return;
            }
            posarAsistente({ mensaje: !!opciones.mensaje, enfocar: !!opciones.enfocar, sinFundido: !opciones.fundido && !opciones.mensaje && !opciones.enfocar });
        }

        function ocultarAsistente() {
            if (!asistente) { return; }
            cancelarVuelo();
            asistente.boton.hidden = true;
            programarEsquina();
        }

        /* --- intro corta del logo de LudoLab (tras «Sí», antes del paso 1) --- */
        function cerrarIntro(motivo) {
            if (!intro) { return; }
            var inst = intro;
            intro = null;
            if (inst.temporizador) { global.clearTimeout(inst.temporizador); inst.temporizador = 0; }
            if (inst.envoltura && inst.envoltura.parentNode) { inst.envoltura.parentNode.removeChild(inst.envoltura); }
            inst.resolver(motivo || 'cerrada');
        }

        // Tarjeta junto al indicador, NO modal (spec C7): «Saltar intro» visible, Esc la salta y el foco entra en el botón.
        // Logo por piezas durante 1400 ms; el paso 1 empieza a los 2000 ms (1500 ms con movimiento reducido, logo estático).
        // Promesa: 'completada' (se agotó el tiempo) | 'saltada' (botón, Esc o clic) | 'cerrada'.
        // Se anuncia una sola vez por la región aria-live (el texto; el título ya es el nombre del diálogo).
        function mostrarIntro(opciones) {
            opciones = opciones || {};
            if (intro) { return intro.promesa; }
            var resolver;
            var promesa = new Promise(function (ok) { resolver = ok; });
            var reducido = reducirMovimiento();
            var duracion = opciones.duracion == null ? 5000 : Number(opciones.duracion);   // Zip #2: 5 s para leer la bienvenida
            if (isNaN(duracion) || duracion < 0) { duracion = 5000; }

            var envoltura = el('div', 'guia-buho guia-buho--libre');
            var tarjeta = el('div', 'guia-buho-intro' + (reducido ? ' guia-buho-intro--estatico' : ''));
            tarjeta.setAttribute('role', 'dialog');
            tarjeta.setAttribute('aria-modal', 'false');
            tarjeta.setAttribute('aria-labelledby', idUnico + '-intro-titulo');
            var logoBase = opciones.logoBase || config.logoBase;
            if (logoBase) {
                var logo = el('div', 'guia-buho-intro__logo');
                logo.setAttribute('role', 'img');
                logo.setAttribute('aria-label', 'LudoLab');
                [['l-buho', 'logo-buho'], ['l-lud', 'logo-lud'], ['l-mouse', 'logo-mouse'], ['l-cerebro', 'logo-cerebro'], ['l-lab', 'logo-lab']]
                    .forEach(function (par) {
                        var img = document.createElement('img');
                        img.className = par[0];
                        img.src = logoBase + par[1] + '.png';
                        img.alt = '';
                        logo.appendChild(img);
                    });
                tarjeta.appendChild(logo);
            }
            var cuerpo = el('div', 'guia-buho-intro__texto');
            var titulo = el('h2', 'guia-buho__titulo', opciones.titulo || textos.introTitulo);
            titulo.id = idUnico + '-intro-titulo';
            var textoIntro = opciones.texto || textos.introTexto;
            cuerpo.appendChild(titulo);
            cuerpo.appendChild(el('p', 'guia-buho__texto', textoIntro));
            tarjeta.appendChild(cuerpo);
            var acciones = el('div', 'guia-buho__acciones');
            var saltar = boton('guia-buho__boton guia-buho__boton--texto', opciones.saltar || textos.introSaltar, ICONO.sig);
            acciones.appendChild(saltar);
            tarjeta.appendChild(acciones);

            saltar.addEventListener('click', function (e) { e.stopPropagation(); cerrarIntro('saltada'); });
            tarjeta.addEventListener('click', function () { cerrarIntro('saltada'); });
            tarjeta.addEventListener('keydown', function (e) {
                if (e.key === 'Escape' || e.key === 'Esc') {
                    e.preventDefault();
                    e.stopPropagation();
                    cerrarIntro('saltada');
                }
            });

            envoltura.appendChild(tarjeta);
            document.documentElement.appendChild(envoltura);
            var temporizador = duracion > 0 ? global.setTimeout(function () { cerrarIntro('completada'); }, duracion) : 0;
            intro = { envoltura: envoltura, promesa: promesa, resolver: resolver, temporizador: temporizador };
            saltar.focus({ preventScroll: true });
            decir(textoIntro);
            return promesa;
        }

                /* --- ayuda de Ludo junto a un campo (p. ej. tras varios errores seguidos) --- */
        function mostrarAyuda(opciones) {
            opciones = opciones || {};
            if (activo) { ayudaEnEspera = opciones; return false; }   // la guía abierta tiene prioridad
            var nodo = buscar(opciones.selector);
            if (!esVisible(nodo)) { return false; }
            ocultarAyuda();
            // Con la ayuda a la vista, Ludo de la esquina y el indicador se apartan (spec: ocultarRincon/ocultarIndicador)
            // y vuelven al cerrarla.
            restaurar = {
                asistente: !!(asistente && !asistente.boton.hidden),
                indicador: !!(indicador && !indicador.hidden && !aviso)
            };
            if (restaurar.asistente) { ocultarAsistente(); }
            if (restaurar.indicador) { ocultarIndicador(); }
            var globo = el('div', 'guia-buho-ayuda guia-buho__globo');
            globo.setAttribute('role', 'dialog');
            globo.setAttribute('aria-modal', 'false');
            globo.setAttribute('aria-labelledby', idUnico + '-ayuda-titulo');
            globo.setAttribute('aria-describedby', idUnico + '-ayuda-texto');
            var fila = el('div', 'guia-buho__fila');
            if (config.buho) { fila.appendChild(spriteLudo(config.buho, 'guia-buho__buho')); }
            var tarjeta = el('div', 'guia-buho__tarjeta');
            var cuerpo = el('div', 'guia-buho__cuerpo');
            var progreso = el('p', 'guia-buho__paso', opciones.progreso || textos.ayudaProgreso);
            var titulo = el('h2', 'guia-buho__titulo', opciones.titulo || '');
            titulo.id = idUnico + '-ayuda-titulo';
            var texto = el('p', 'guia-buho__texto', opciones.texto || '');
            texto.id = idUnico + '-ayuda-texto';
            cuerpo.appendChild(progreso);
            cuerpo.appendChild(titulo);
            cuerpo.appendChild(texto);
            tarjeta.appendChild(cuerpo);
            var acciones = el('div', 'guia-buho__acciones');
            var cerrarBtn = boton('guia-buho__boton guia-buho__boton--primario', opciones.cerrar || textos.ayudaCerrar, ICONO.ok);
            acciones.appendChild(cerrarBtn);
            tarjeta.appendChild(acciones);
            fila.appendChild(tarjeta);
            globo.appendChild(fila);
            var anillo = el('div', 'guia-buho__resalte guia-buho__resalte--anillo guia-buho-ayuda__anillo');
            anillo.setAttribute('aria-hidden', 'true');
            var contenedor = el('div', 'guia-buho guia-buho--libre');
            contenedor.appendChild(anillo);
            contenedor.appendChild(globo);
            document.documentElement.appendChild(contenedor);
            ayuda = { contenedor: contenedor, globo: globo, anillo: anillo, nodo: nodo, pos: opciones.posicion || 'derecha' };
            cerrarBtn.addEventListener('click', ocultarAyuda);
            globo.addEventListener('keydown', function (e) {
                if (e.key === 'Escape' || e.key === 'Esc') { e.preventDefault(); ocultarAyuda(); }
            });
            escucharPantalla(true);
            ayuda.globo.classList.toggle('guia-buho__globo--base', document.documentElement.clientWidth < ANCHO_MOVIL);
            desplazarHasta(nodo, globo);
            posicionarAyuda();
            animarLudo(globo, false, 120);   // saludar(1) a los 120 ms y señalar a los 1420 ms
            decir((opciones.titulo || '') + '. ' + (opciones.texto || ''));
            return true;
        }

        function ocultarAyuda() {
            ayudaEnEspera = null;
            if (!ayuda) { return; }
            var teniaFoco = ayuda.globo.contains(document.activeElement);
            var nodo = ayuda.nodo;
            if (ayuda.contenedor.parentNode) { ayuda.contenedor.parentNode.removeChild(ayuda.contenedor); }
            ayuda = null;
            if (!activo) { liberarEspacio(); }
            escucharPantalla(false);
            if (teniaFoco && esEnfocable(nodo)) { nodo.focus(); }
            var volver = restaurar;
            restaurar = null;
            if (volver && !activo) {
                if (volver.asistente) { mostrarAsistente({ vuelo: false }); } else if (volver.indicador) { mostrarIndicador(); }
            }
        }

        var api = {
            clave: clave,
            listo: listo,
            yaVista: yaVista,
            guardarEstado: guardarEstado,
            estaActiva: function () { return activo; },
            iniciar: function () {
                if (activo) { return false; }
                var disponibles = resolverPasos();
                if (!disponibles.length) { return false; }
                ocultarAyuda();
                ocultarIndicador();
                if (aviso) { aviso.cerrar('descartado'); }
                if (intro) { cerrarIntro('cerrada'); }
                if (asistente) { ocultarAsistente(); }
                lista = disponibles;
                indice = 0;
                focoPrevio = document.activeElement;
                ui = construir();
                document.documentElement.appendChild(ui.raiz);
                activo = true;
                if (!libre) {
                    aislarFondo();
                    document.addEventListener('focusin', alEnfocar, true);
                }
                document.addEventListener('keydown', alTeclear, true);
                escucharPantalla(true);
                anuncio.textContent = '';
                pintar();
                return true;
            },
            // Devuelve una promesa: espera a que la clave (con el resumen del usuario) esté lista.
            iniciarSiPendiente: function () {
                return listo.then(function () {
                    if (yaVista()) { return false; }
                    return api.iniciar();
                });
            },
            preguntarSiEsNuevo: preguntarSiEsNuevo,
            mostrarIndicador: mostrarIndicador,
            ocultarIndicador: ocultarIndicador,
            mostrarIntro: mostrarIntro,
            mostrarAsistente: mostrarAsistente,
            ocultarAsistente: ocultarAsistente,
            mostrarAyuda: mostrarAyuda,
            ocultarAyuda: ocultarAyuda,
            reiniciar: function () { return listo.then(function () { borrar(clave); }); },
            cerrar: function () { cerrar(null); },
            destruir: function () {
                cerrar(null);
                ocultarAyuda();
                ocultarAsistente();
                ocultarIndicador();
                [botonReabrir, anuncio, indicador, asistente && asistente.boton, asistente && asistente.mensaje].forEach(function (n) {
                    if (n && n.parentNode) { n.parentNode.removeChild(n); }
                });
                indicador = null;
            }
        };
        return api;
    }

    /* =====================================================================
       Motor unificado (Zip #1, 19 dic 2026): tarjeta con el diseño de HU-G02 para login, inicio y movimientos.
       Se activa solo con config.unificada === true; las demás guías (Valeria: guia-tarjeta.js) siguen usando
       el motor anterior sin cambios. Guía por pantalla, no interactiva: velo con recorte, cuerpo inert,
       Anterior / Siguiente / Salir, Escuchar, seguimiento contextual y globo «¿Necesita ayuda?».
       Privacidad: solo mira si un campo está vacío o tiene la clase .error; nunca guarda lo escrito.
       ===================================================================== */
    function crearUnificada(config) {
        var base = crearOriginal(config);
        var flujo = String(config.flujo || '');
        var defs = Array.isArray(config.pasos) ? config.pasos : [];
        var login = config.modo === 'no-bloqueante';
        var raizDoc = document.documentElement;
        raizDoc.classList.add('guia-buho-unificada');

        var activo = false, confirmando = false, indice = 0, lista = [];
        var ui = null, focoPrevio = null, inertados = [], pendiente = 0;
        var pasoInicio = null;          // paso pedido al abrir (desde «¿Necesita ayuda?»)
        var descartados = {};           // campos cuyo «¿Necesita ayuda?» se cerró con ✕
        var ayudaGlobo = null, temporizadorQuieto = 0, campoQuieto = null, temporizadorVigilar = 0;

        function grande() { return (parseFloat(global.getComputedStyle(raizDoc).fontSize) || 16) >= 24; }
        function decir(t) {
            var a = ui && ui.vivo;
            if (!a) { return; }
            a.textContent = '';
            global.setTimeout(function () { if (ui) { ui.vivo.textContent = t; } }, 60);
        }
        function svgIcono(d) { return icono(d); }
        var IC = {
            altavoz: 'M4 9v6h4l5 4V5L8 9H4zM16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12',
            pausa: 'M8 5v14M16 5v14'
        };

        /* --- pasos --- */
        function selectoresDe(def) {
            var s = [];
            if (def.selector) { s.push(def.selector); }
            (def.tambien || []).forEach(function (x) { s.push(x); });
            return s;
        }
        function nodosDe(def) {
            var salida = [];
            selectoresDe(def).forEach(function (sel) {
                var n = buscar(sel);
                if (n && esVisible(n)) { salida.push(n); }
            });
            return salida;
        }
        function resolver() {
            var salida = [];
            defs.forEach(function (def, i) {
                if (!def) { return; }
                var nodos = nodosDe(def);
                if (selectoresDe(def).length && !nodos.length) { return; }   // oculto o ausente: se salta
                salida.push({ def: def, nodos: nodos, i: i });
            });
            return salida;
        }
        function union(nodos) {
            var u = null;
            nodos.forEach(function (n) {
                var b = n.getBoundingClientRect();
                if (b.width < 1 || b.height < 1) { return; }
                if (!u) { u = { x: b.left, y: b.top, r: b.right, b: b.bottom }; return; }
                u.x = Math.min(u.x, b.left); u.y = Math.min(u.y, b.top);
                u.r = Math.max(u.r, b.right); u.b = Math.max(u.b, b.bottom);
            });
            return u ? { x: u.x, y: u.y, w: u.r - u.x, h: u.b - u.y } : null;
        }

        /* --- seguimiento contextual: campos --- */
        function campoDe(def) { return def.campo ? buscar(def.campo) : null; }
        function vacio(n) { return !n || String(n.value == null ? '' : n.value).trim() === ''; }
        function completo(def) {
            var n = campoDe(def);
            if (!n) { return true; }
            if (typeof def.completo === 'function') { try { return !!def.completo(n); } catch (e) { return true; } }
            return !vacio(n) && !n.classList.contains('error');
        }
        // Primer paso cuyo campo está pendiente; si todos están completos, el paso del botón final.
        function pasoPendiente() {
            var conCampo = lista.filter(function (p) { return !!p.def.campo; });
            for (var i = 0; i < conCampo.length; i++) { if (!completo(conCampo[i].def)) { return lista.indexOf(conCampo[i]); } }
            if (!conCampo.length) { return 0; }
            for (var k = 0; k < lista.length; k++) { if (lista[k].def.botonFinal) { return k; } }
            return lista.length - 1;
        }
        function pasoDeCampo(n) {
            for (var k = 0; k < defs.length; k++) {
                var c = defs[k].campo ? buscar(defs[k].campo) : null;
                if (c && (c === n || c.contains(n))) { return defs[k]; }
            }
            return null;
        }

        /* --- audio (Web Speech API, voz en español real, 0,85×). Nunca suena solo. --- */
        var audio = { estado: 'listo', voz: null, req: 0, esperarTimer: 0, esperarFn: null };
        function hayVoz() { return !!(global.speechSynthesis && typeof global.SpeechSynthesisUtterance === 'function'); }
        function limpiarEsperaVoces() {
            if (audio.esperarTimer) { global.clearTimeout(audio.esperarTimer); audio.esperarTimer = 0; }
            if (audio.esperarFn && hayVoz()) {
                try {
                    if (typeof global.speechSynthesis.removeEventListener === 'function') {
                        global.speechSynthesis.removeEventListener('voiceschanged', audio.esperarFn);
                    } else if (global.speechSynthesis.onvoiceschanged === audio.esperarFn) {
                        global.speechSynthesis.onvoiceschanged = null;
                    }
                } catch (e) { /* nada */ }
            }
            audio.esperarFn = null;
        }
        function elegirVozEs(vs) {
            if (!vs || !vs.length) { return null; }
            var reLang = /^es([-_]|$)/i;
            var reNombre = /espa[ñn]ol|spanish|sabina|dalia|helena|laura|elena|paloma|ra[uú]l|pablo/i;
            var mejor = null, mejorPts = -1;
            for (var i = 0; i < vs.length; i++) {
                var v = vs[i];
                var lang = (v.lang || '').replace('_', '-').toLowerCase();
                var nombre = v.name || '';
                var esLang = reLang.test(lang);
                var esNombre = reNombre.test(nombre);
                if (!esLang && !esNombre) { continue; }
                var pts = esLang ? 10 : 0;
                if (/google.*espa[ñn]ol/i.test(nombre)) { pts += 40; }
                else if (/natural/i.test(nombre)) { pts += 30; }
                else if (/microsoft.*(dalia|sabina|helena|laura|elena|paloma|ra[uú]l|pablo)/i.test(nombre)) { pts += 20; }
                else if (esNombre) { pts += 8; }
                if (lang === 'es-419') { pts += 14; }
                else if (lang === 'es-ec') { pts += 13; }
                else if (lang === 'es-mx') { pts += 12; }
                else if (lang === 'es-us') { pts += 11; }
                else if (lang === 'es-co') { pts += 10; }
                else if (lang === 'es-es') { pts += 9; }
                else if (esLang) { pts += 6; }
                if (pts > mejorPts) { mejorPts = pts; mejor = v; }
            }
            return mejor;
        }
        function pintarAudio() {
            if (!ui || !ui.audio) { return; }
            var t = audio.estado === 'sonando' ? 'Pausar' : (audio.estado === 'pausado' ? 'Continuar' : 'Escuchar');
            ui.audioTexto.textContent = t;
            ui.audio.setAttribute('aria-pressed', audio.estado === 'sonando' ? 'true' : 'false');
            ui.audio.setAttribute('data-estado', audio.estado);
            var viejo = ui.audio.querySelector('svg');
            var nuevo = svgIcono(audio.estado === 'sonando' ? IC.pausa : IC.altavoz);
            if (viejo) { ui.audio.replaceChild(nuevo, viejo); } else { ui.audio.insertBefore(nuevo, ui.audio.firstChild); }
        }
        function pararAudio() {
            audio.req += 1;
            limpiarEsperaVoces();
            var habia = audio.estado !== 'listo';
            audio.estado = 'listo';
            if (audio.voz) { audio.voz.onend = null; audio.voz.onerror = null; audio.voz = null; }
            if (habia && hayVoz()) { try { global.speechSynthesis.cancel(); } catch (e) { /* nada */ } }
            pintarAudio();
        }
        function guion() {
            if (!ui) { return ''; }
            if (confirmando) { return '¿Desea salir de la guía?'; }
            var d = lista[indice].def;
            var partes = [d.titulo, d.texto, d.ejemplo];
            if (d.nota) { partes.push((d.nota.tipo === 'importante' ? 'Importante: ' : 'Nota: ') + d.nota.texto); }
            return partes.filter(Boolean).join('. ');
        }
        function hablarTexto(texto, req) {
            if (audio.req !== req || !ui || !hayVoz()) { return; }
            var s = global.speechSynthesis;
            try {
                var vs = s.getVoices() || [];
                var vozEs = elegirVozEs(vs);
                if (global.console && typeof global.console.info === 'function') {
                    global.console.info('[guia-buho] voz:', vozEs ? vozEs.name + ' (' + vozEs.lang + ')' : 'NINGUNA voz en español en este navegador');
                }
                var u = new global.SpeechSynthesisUtterance(texto);
                if (vozEs) { u.voice = vozEs; }
                u.lang = vozEs ? vozEs.lang : 'es-ES';
                u.rate = 0.85;
                u.onend = u.onerror = function () { if (audio.voz === u) { audio.voz = null; audio.estado = 'listo'; pintarAudio(); } };
                audio.voz = u;
                audio.ciclos = Math.max(2, Math.ceil(texto.length / (14 * 0.85) / 0.6));
                s.cancel();
                s.speak(u);
                audio.estado = 'sonando';
            } catch (e) { audio.estado = 'listo'; }
            pintarAudio();
            if (ui && ui.audio && audio.ciclos) { ui.audio.style.setProperty('--g-ondas-ciclos', String(audio.ciclos)); }
        }
        function alternarAudio() {
            if (!hayVoz()) { return; }
            var s = global.speechSynthesis;
            if (audio.estado === 'listo') {
                var texto = guion();
                audio.req += 1;
                var req = audio.req;
                limpiarEsperaVoces();
                var vs = [];
                try { vs = s.getVoices() || []; } catch (e) { vs = []; }
                if (vs.length) {
                    hablarTexto(texto, req);
                    return;
                }
                var disparar = function () {
                    limpiarEsperaVoces();
                    hablarTexto(texto, req);
                };
                audio.esperarFn = disparar;
                try {
                    if (typeof s.addEventListener === 'function') { s.addEventListener('voiceschanged', disparar); }
                    else { s.onvoiceschanged = disparar; }
                } catch (e) { /* nada */ }
                audio.esperarTimer = global.setTimeout(disparar, 300);
                return;
            } else if (audio.estado === 'sonando') {
                try { s.pause(); } catch (e) { /* nada */ }
                audio.estado = 'pausado';
            } else {
                try { s.resume(); } catch (e) { /* nada */ }
                audio.estado = 'sonando';
            }
            pintarAudio();
            if (ui && ui.audio && audio.ciclos) { ui.audio.style.setProperty('--g-ondas-ciclos', String(audio.ciclos)); }
        }

        /* --- DOM --- */
        function botonU(clase, texto, ic, acc) {
            var b = el('button', 'guia-u-btn ' + clase);
            b.type = 'button';
            if (ic) { b.appendChild(svgIcono(ic)); }
            b.appendChild(el('span', null, texto));
            if (acc) { b.setAttribute('data-acc', acc); }
            return b;
        }
        function notaU(nota) {
            if (!nota || !nota.texto) { return null; }
            var imp = nota.tipo === 'importante';
            var a = el('aside', 'guia-u-nota' + (imp ? ' guia-u-nota--importante' : ''));
            a.setAttribute('aria-label', imp ? 'Importante' : 'Nota');
            var p = el('p', 'guia-u-nota__texto');
            var rot = el('span', 'guia-u-nota__rotulo');
            var ic = el('span', 'guia-u-nota__icono', imp ? '!' : 'i');
            ic.setAttribute('aria-hidden', 'true');
            rot.appendChild(ic);
            rot.appendChild(document.createTextNode(imp ? 'Importante:' : 'Nota:'));
            p.appendChild(rot);
            p.appendChild(document.createTextNode(' ' + nota.texto));
            a.appendChild(p);
            return a;
        }
        function construir() {
            var raiz = el('div', 'guia-u' + (grande() ? ' grande' : ''));
            var foco = el('div', 'guia-u-foco');
            foco.setAttribute('aria-hidden', 'true');
            var panel = el('div', 'guia-u-panel');
            panel.setAttribute('role', 'dialog');
            panel.setAttribute('aria-modal', 'true');
            var globo = el('div', 'guia-u-globo');
            panel.appendChild(globo);
            var vivo = el('div', 'guia-buho__solo-lectores');
            vivo.setAttribute('aria-live', 'polite');
            raiz.appendChild(foco); raiz.appendChild(panel); raiz.appendChild(vivo);
            var conector = crearConector(raiz);
            conector.svg.classList.add('guia-u-conector');
            return { raiz: raiz, foco: foco, panel: panel, globo: globo, vivo: vivo, conector: conector, audio: null };
        }

        function pintarPanel() {
            var globo = ui.globo;
            globo.textContent = '';
            ui.audio = null;
            var cab = el('div', 'guia-u-cab');
            var cuerpo, acciones = el('div', 'guia-u-acciones');
            if (confirmando) {
                cab.appendChild(el('p', 'guia-u-cab__flujo', flujo));
                var t = el('h2', 'guia-u-titulo', '¿Desea salir de la guía?');
                t.id = 'guia-u-titulo'; t.tabIndex = -1;
                globo.appendChild(cab); globo.appendChild(t);
                cuerpo = el('div', 'guia-u-desplaza');
                cuerpo.appendChild(el('p', 'guia-u-texto', 'Puede volver a abrirla cuando quiera con el botón «Ver la guía».'));
                globo.appendChild(cuerpo);
                acciones.classList.add('guia-u-acciones--confirmar');
                acciones.appendChild(botonU('guia-u-btn--primario', 'Seguir con la guía', null, 'seguir'));
                acciones.appendChild(botonU('guia-u-btn--secundario', 'Sí, salir', null, 'salir'));
                ui.panel.setAttribute('role', 'alertdialog');
            } else {
                var d = lista[indice].def;
                cab.appendChild(el('p', 'guia-u-cab__flujo', flujo));
                cab.appendChild(el('p', 'guia-u-cab__paso', 'Paso ' + (indice + 1) + ' de ' + lista.length));
                globo.appendChild(cab);
                var fila = el('div', 'guia-u-titulo-fila');
                var h = el('h2', 'guia-u-titulo', d.titulo || '');
                h.id = 'guia-u-titulo'; h.tabIndex = -1;
                fila.appendChild(h);
                if (hayVoz()) {
                    var a = el('button', 'guia-u-audio');
                    a.type = 'button';
                    a.setAttribute('data-acc', 'audio');
                    ui.audioTexto = el('span', 'guia-u-audio__texto', 'Escuchar');
                    a.appendChild(ui.audioTexto);
                    var ondas = el('span', 'guia-u-audio__ondas');
                    ondas.setAttribute('aria-hidden', 'true');
                    ondas.appendChild(el('i')); ondas.appendChild(el('i')); ondas.appendChild(el('i'));
                    a.appendChild(ondas);
                    fila.appendChild(a);
                    ui.audio = a;
                }
                globo.appendChild(fila);
                cuerpo = el('div', 'guia-u-desplaza');
                var tx = el('p', 'guia-u-texto', d.texto || '');
                tx.id = 'guia-u-texto';
                cuerpo.appendChild(tx);
                if (d.ejemplo) { cuerpo.appendChild(el('p', 'guia-u-ejemplo', d.ejemplo)); }
                var nt = notaU(d.nota); if (nt) { cuerpo.appendChild(nt); }
                globo.appendChild(cuerpo);
                var ultimo = indice === lista.length - 1;
                var atras = botonU('guia-u-btn--secundario', 'Anterior', ICONO.atras, 'atras');
                if (indice === 0) { atras.setAttribute('aria-disabled', 'true'); }
                acciones.appendChild(atras);
                acciones.appendChild(botonU('guia-u-btn--primario', ultimo ? 'Terminar' : 'Siguiente', ultimo ? ICONO.ok : ICONO.sig, 'siguiente'));
                ui.panel.setAttribute('role', 'dialog');
                pintarAudio();
            }
            globo.appendChild(acciones);
            if (!confirmando) {
                var pie = el('div', 'guia-u-pie');
                var salir = botonU('guia-u-btn--salir', 'Salir de la guía', null, 'pedir-salir');
                salir.insertBefore(el('span', null, '✕'), salir.firstChild).setAttribute('aria-hidden', 'true');
                pie.appendChild(salir);
                globo.appendChild(pie);
            }
            ui.panel.setAttribute('aria-labelledby', 'guia-u-titulo');
            ui.panel.setAttribute('aria-describedby', confirmando ? '' : 'guia-u-texto');
        }

        /* --- colocación --- */
        function colocar() {
            if (!activo || !ui) { return; }
            ui.raiz.classList.toggle('grande', grande());
            var actual = lista[indice];
            actual.nodos = nodosDe(actual.def);
            var r = union(actual.nodos);
            var f = ui.foco;
            if (r) {
                var m = 8;
                f.style.setProperty('--foco-x', Math.round(r.x - m) + 'px');
                f.style.setProperty('--foco-y', Math.round(r.y - m) + 'px');
                f.style.setProperty('--foco-w', Math.round(r.w + m * 2) + 'px');
                f.style.setProperty('--foco-h', Math.round(r.h + m * 2) + 'px');
                f.className = 'guia-u-foco visible';
            } else {
                f.className = 'guia-u-foco visible sin-recorte';
            }
            var panel = ui.panel;
            panel.classList.remove('izquierda', 'sin-cola');
            panel.style.left = ''; panel.style.top = ''; panel.style.right = ''; panel.style.bottom = '';
            ui.conector.svg.style.display = 'none';
            var vw = raizDoc.clientWidth, vh = global.innerHeight;
            var g = panel.getBoundingClientRect();
            var G = { x: g.left, y: g.top, w: g.width, h: g.height };
            var zona = r ? crecer(r, 18) : null;
            var av = rectAviso();
            var choca = function (c) {
                return (zona && chocan(c, zona, 0)) || (av && chocan(c, crecer(av, 8), 0));
            };
            if (choca(G)) {
                // Solo pasa abajo a la izquierda si tapa el elemento resaltado o el aviso del código.
                panel.classList.add('izquierda', 'sin-cola');
                g = panel.getBoundingClientRect();
                var c2 = { x: g.left, y: g.top, w: g.width, h: g.height };
                if (choca(c2) && zona && zona.y - 16 - c2.h >= 8) {
                    panel.style.bottom = 'auto';
                    panel.style.top = Math.round(zona.y - 16 - c2.h) + 'px';
                }
            }
            // Zip #2: clamp estricto al viewport (pantallas bajas al 100 % o con zoom al 160 %).
            encajarEnVentana(panel);
            g = panel.getBoundingClientRect();
            if (zona && g.right > 0) {
                dibujarConector(ui.conector, { x: g.left, y: g.top, w: g.width, h: g.height }, zona);
            }
            void vw;
        }
        function reposicionarU() {
            if (pendiente) { return; }
            pendiente = global.requestAnimationFrame(function () { pendiente = 0; colocar(); });
        }
        function traerAVista() {
            var n = lista[indice].nodos[0];
            if (!n || esFijo(n)) { return; }
            var b = n.getBoundingClientRect();
            if (b.top >= 16 && b.bottom <= global.innerHeight - 16) { return; }
            try { n.scrollIntoView({ block: 'center', behavior: reducirMovimiento() ? 'auto' : 'smooth' }); } catch (e) { n.scrollIntoView(); }
        }

        function pintar() {
            pararAudio();
            pintarPanel();
            traerAVista();
            colocar();
            global.setTimeout(colocar, 350);   // tras el desplazamiento suave
            var h = ui.globo.querySelector('.guia-u-titulo');
            if (h) { h.focus({ preventScroll: true }); }
        }
        function ir(n) {
            if (!activo || confirmando) { return; }
            n = limitar(n, 0, lista.length - 1);
            // revalidar: si el destino desapareció, se salta en la misma dirección
            var dir = n >= indice ? 1 : -1;
            lista = resolver();
            if (!lista.length) { cerrarU(null); return; }
            indice = Math.min(n, lista.length - 1);
            void dir;
            pintar();
        }
        function confirmarU(mostrar) {
            if (!activo) { return; }
            confirmando = mostrar;
            pintarPanel();
            colocar();
            var b = ui.globo.querySelector(mostrar ? '[data-acc="seguir"]' : '.guia-u-titulo');
            if (b) { b.focus({ preventScroll: true }); }
        }

        /* --- teclado y fondo --- */
        function enfocablesU() {
            return Array.prototype.filter.call(ui.panel.querySelectorAll('button'), function (b) { return !b.disabled; });
        }
        function alTeclearU(e) {
            if (!activo) { return; }
            if (e.key === 'Escape' || e.key === 'Esc') {
                e.preventDefault(); e.stopPropagation();
                confirmarU(!confirmando);
                return;
            }
            if (e.key === 'Tab') {
                var bs = enfocablesU();
                if (!bs.length) { e.preventDefault(); return; }
                var dentro = ui.panel.contains(document.activeElement);
                var i = bs.indexOf(document.activeElement);
                if (!dentro || i < 0) { e.preventDefault(); bs[0].focus(); return; }
                if (e.shiftKey && i === 0) { e.preventDefault(); bs[bs.length - 1].focus(); }
                else if (!e.shiftKey && i === bs.length - 1) { e.preventDefault(); bs[0].focus(); }
                return;
            }
            if (!confirmando && !e.altKey && !e.ctrlKey && !e.metaKey && e.target && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) {
                if (e.key === 'ArrowRight' && indice < lista.length - 1) { e.preventDefault(); ir(indice + 1); }
                if (e.key === 'ArrowLeft' && indice > 0) { e.preventDefault(); ir(indice - 1); }
            }
        }
        function alEnfocarU(e) {
            if (activo && ui && !ui.panel.contains(e.target)) {
                var bs = enfocablesU();
                if (bs.length) { bs[0].focus({ preventScroll: true }); }
            }
        }
        function aislar() {
            inertados = [];
            Array.prototype.forEach.call(raizDoc.children, function (hijo) {
                if (hijo === ui.raiz || hijo.inert) { return; }
                hijo.inert = true;
                inertados.push(hijo);
            });
        }
        function liberar() { inertados.forEach(function (h) { h.inert = false; }); inertados = []; }

        function alClicPanel(e) {
            var b = e.target.closest('button');
            if (!b || !ui.panel.contains(b)) { return; }
            var a = b.getAttribute('data-acc');
            if (a === 'audio') { alternarAudio(); }
            else if (a === 'atras') { if (b.getAttribute('aria-disabled') !== 'true') { ir(indice - 1); } }
            else if (a === 'siguiente') { if (indice >= lista.length - 1) { cerrarU('completada'); } else { ir(indice + 1); } }
            else if (a === 'pedir-salir') { confirmarU(true); }
            else if (a === 'seguir') { confirmarU(false); }
            else if (a === 'salir') { cerrarU('saltada'); }
        }

        function iniciarU() {
            if (activo) { return false; }
            lista = resolver();
            if (!lista.length) { return false; }
            ocultarAyudaDiscreta();
            base.ocultarAyuda();
            base.ocultarIndicador();
            base.ocultarAsistente();
            if (pasoInicio != null) {
                var k = -1;
                lista.forEach(function (p, j) { if (p.def === pasoInicio) { k = j; } });
                indice = k >= 0 ? k : pasoPendiente();
            } else {
                indice = pasoPendiente();
            }
            pasoInicio = null;
            confirmando = false;
            focoPrevio = document.activeElement;
            ui = construir();
            ui.panel.addEventListener('click', alClicPanel);
            raizDoc.appendChild(ui.raiz);
            activo = true;
            aislar();
            document.addEventListener('keydown', alTeclearU, true);
            document.addEventListener('focusin', alEnfocarU, true);
            global.addEventListener('resize', reposicionarU);
            global.addEventListener('scroll', reposicionarU, true);
            pintar();
            return true;
        }
        function cerrarU(estado) {
            if (!activo) { return; }
            pararAudio();
            activo = false;
            confirmando = false;
            document.removeEventListener('keydown', alTeclearU, true);
            document.removeEventListener('focusin', alEnfocarU, true);
            global.removeEventListener('resize', reposicionarU);
            global.removeEventListener('scroll', reposicionarU, true);
            if (pendiente) { global.cancelAnimationFrame(pendiente); pendiente = 0; }
            liberar();
            if (ui.raiz.parentNode) { ui.raiz.parentNode.removeChild(ui.raiz); }
            ui = null;
            if (estado) { base.guardarEstado(estado); }
            // Ludo vuelve a la esquina: vuelo solo en el login; en la banca, fundido. Globo «Estaré aquí para ayudarle» 10 s.
            base.mostrarAsistente({ vuelo: !!estado && login, fundido: true, mensaje: !!estado });
            var destino = focoPrevio;
            focoPrevio = null;
            if (!destino || !document.contains(destino) || destino === document.body) { destino = document.getElementById('guiaBuhoAsistente'); }
            if (destino && typeof destino.focus === 'function') { try { destino.focus({ preventScroll: true }); } catch (e) { /* */ } }
            if (typeof config.alCerrar === 'function') { try { config.alCerrar(estado); } catch (e) { /* */ } }
        }

        /* --- globo discreto «¿Necesita ayuda?» (sin velo, solo con la guía cerrada) --- */
        function ocultarAyudaDiscreta() {
            global.clearTimeout(temporizadorQuieto); temporizadorQuieto = 0;
            global.clearTimeout(temporizadorVigilar); temporizadorVigilar = 0;
            if (ayudaGlobo && ayudaGlobo.parentNode) { ayudaGlobo.parentNode.removeChild(ayudaGlobo); }
            ayudaGlobo = null;
        }
        function guiaAbierta() {
            return activo || !!document.querySelector('.guia-buho-intro, .guia-buho-aviso, .guia-ludo-vuelo');
        }
        function mostrarAyudaDiscreta(campo) {
            var def = pasoDeCampo(campo);
            if (!def || guiaAbierta()) { return; }
            var clave = def.campo;
            if (descartados[clave]) { return; }
            if (ayudaGlobo && ayudaGlobo.getAttribute('data-campo') === clave) { return; }
            ocultarAyudaDiscreta();
            var g = el('div', 'guia-u-ayuda');
            g.setAttribute('role', 'dialog');
            g.setAttribute('aria-labelledby', 'guia-u-ayuda-titulo');
            g.setAttribute('data-campo', clave);
            var cab = el('div', 'guia-u-ayuda__cab');
            var t = el('p', 'guia-u-ayuda__titulo', '¿Necesita ayuda?');
            t.id = 'guia-u-ayuda-titulo';
            var x = el('button', 'guia-u-ayuda__cerrar', '✕');
            x.type = 'button';
            x.setAttribute('aria-label', 'Cerrar la ayuda');
            cab.appendChild(t); cab.appendChild(x);
            g.appendChild(cab);
            var cuerpo = el('div', 'guia-u-ayuda__cuerpo');
            cuerpo.appendChild(el('p', 'guia-u-ayuda__texto', def.ayuda || 'Ludo puede explicarle este paso con calma.'));
            var si = el('button', 'guia-u-ayuda__si', 'Sí, abrir la guía');
            si.type = 'button';
            cuerpo.appendChild(si);
            g.appendChild(cuerpo);
            x.addEventListener('click', function () { descartados[clave] = true; ocultarAyudaDiscreta(); campo.focus({ preventScroll: true }); });
            si.addEventListener('click', function () {
                ocultarAyudaDiscreta();
                pasoInicio = def;
                if (!iniciarU()) { pasoInicio = null; }
            });
            raizDoc.appendChild(g);
            ayudaGlobo = g;
            // Se vigila el campo: al escribir o corregir, el globo desaparece.
            var valor0 = campo.value, error0 = campo.classList.contains('error');
            (function vigilar() {
                if (!ayudaGlobo) { return; }
                if (activo || campo.value !== valor0 || (error0 && !campo.classList.contains('error')) || !esVisible(campo)) {
                    ocultarAyudaDiscreta(); return;
                }
                temporizadorVigilar = global.setTimeout(vigilar, 300);
            })();
        }
        function alEnfocarCampo(e) {
            global.clearTimeout(temporizadorQuieto); temporizadorQuieto = 0;
            var def = pasoDeCampo(e.target);
            campoQuieto = def ? buscar(def.campo) : null;
            if (!campoQuieto || activo) { return; }
            var c = campoQuieto;
            temporizadorQuieto = global.setTimeout(function () {
                temporizadorQuieto = 0;
                if (document.activeElement === c && vacio(c) && !activo) { mostrarAyudaDiscreta(c); }
            }, 12000);
        }
        function alSalirCampo(e) {
            if (campoQuieto && e.target === campoQuieto) { global.clearTimeout(temporizadorQuieto); temporizadorQuieto = 0; }
            // Error de validación: el simulador marca el campo con .error (login.js, al salir del campo o al enviar).
            var c = e.target;
            global.setTimeout(function () {
                if (c && c.classList && c.classList.contains('error') && pasoDeCampo(c)) { mostrarAyudaDiscreta(c); }
            }, 0);
        }
        function alEscribir(e) {
            if (campoQuieto && e.target === campoQuieto) {
                global.clearTimeout(temporizadorQuieto); temporizadorQuieto = 0;
                if (!vacio(campoQuieto)) { campoQuieto = null; }
            }
        }
        /* add-beneficiary.html (js/add-beneficiary.js) no marca el campo con .error: muestra el mensaje en
           #errorMessage. Se observa ese texto (solo el mensaje fijo del simulador) y se asocia al campo del paso. */
        var ERRORES_MENSAJE = [
            [/nombre del beneficiario/i, '#beneficiaryName'],
            [/identificaci|pasaporte|c[eé]dula/i, '#identificationNumber'],
            [/n[uú]mero de cuenta|n[uú]mero de tarjeta|ya est[aá] registrado/i, '#accountNumber'],
            [/seleccione un banco/i, '#bank']
        ];
        function campoDelMensaje(texto) {
            for (var i = 0; i < ERRORES_MENSAJE.length; i++) {
                if (ERRORES_MENSAJE[i][0].test(texto)) { return buscar(ERRORES_MENSAJE[i][1]); }
            }
            return null;
        }
        function vigilarMensajeError() {
            var caja = document.getElementById('errorMessage');
            if (!caja || typeof global.MutationObserver !== 'function') { return; }
            new global.MutationObserver(function () {
                var texto = String(caja.textContent || '').trim();
                if (!texto || activo) { return; }
                var c = campoDelMensaje(texto);
                if (c && pasoDeCampo(c)) { mostrarAyudaDiscreta(c); }
            }).observe(caja, { childList: true, characterData: true, subtree: true });
        }

        function alEnviar() {
            // Tras validar el envío: primer campo con .error.
            global.setTimeout(function () {
                for (var k = 0; k < defs.length; k++) {
                    var c = defs[k].campo ? buscar(defs[k].campo) : null;
                    if (c && c.classList.contains('error')) { mostrarAyudaDiscreta(c); return; }
                }
            }, 0);
        }
        // El botón de Ludo en la esquina llama al iniciar interno: se intercepta en fase de captura.
        document.addEventListener('click', function (e) {
            var b = e.target && e.target.closest ? e.target.closest('.guia-buho-asistente') : null;
            if (!b) { return; }
            e.preventDefault();
            e.stopImmediatePropagation();
            iniciarU();
        }, true);

        if (defs.some(function (d) { return d && d.campo; })) {
            document.addEventListener('focusin', alEnfocarCampo, true);
            document.addEventListener('focusout', alSalirCampo, true);
            document.addEventListener('input', alEscribir, true);
            Array.prototype.forEach.call(document.forms, function (f) { f.addEventListener('submit', alEnviar); });
            vigilarMensajeError();
        }

        /* --- franja azul suave en el globo en reposo de Ludo («Estaré aquí para ayudarle») --- */
        var mensaje = document.querySelector('.guia-buho-mensaje');
        if (mensaje && !mensaje.querySelector('.guia-u-mensaje__cab')) {
            var franja = el('div', 'guia-u-mensaje__cab', 'Ludo');
            franja.setAttribute('aria-hidden', 'true');
            mensaje.insertBefore(franja, mensaje.firstChild);
            mensaje.classList.add('guia-u-mensaje');
        }

        var api = {};
        Object.keys(base).forEach(function (k) { api[k] = base[k]; });
        api.iniciar = iniciarU;
        api.estaActiva = function () { return activo; };
        api.cerrar = function () { cerrarU(null); };
        api.iniciarSiPendiente = function () {
            return base.listo.then(function () { return base.yaVista() ? false : iniciarU(); });
        };
        return api;
    }
    var crearOriginal = crear;
    crear = function (config) {
        if (config && config.unificada) { return crearUnificada(config); }
        return crearOriginal(config);
    };


    global.GuiaBuho = {
        crear: crear,
        contadorErrores: contadorErrores,
        limpiarStorageConservandoGuia: limpiarStorageConservandoGuia,
        resumenUsuario: resumenUsuario,
        sha256: sha256,
        sha256Respaldo: sha256Respaldo,
        prefijoClave: PREFIJO,
        version: VERSION
    };
})(window);
