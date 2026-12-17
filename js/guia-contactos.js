/**
 * Guía de Ludo · HU-G02 «Registrar un contacto» (pages/accounts.html y pages/add-beneficiary.html).
 *
 * Diseño aprobado: spec-pantalla-02-contactos.md y valores-finales-len-hu02.md de Rin (hu02-v1, 16 dic 2026),
 * decisiones cerradas de Daniel del 17 dic 2026 (vía Ado). Base visual v12: Ludo abajo a la derecha sin espejar,
 * globo único (400 px / 560 px al 160 %, mínimo 320 px), conector al campo, nota aparte, velo navy 65 % con aro
 * amarillo, fundido de 280 ms sin vuelo, prefers-reduced-motion.
 *
 * RNF3: la guía solo se superpone y lee el DOM. No cambia textos, bancos, validaciones ni temporizadores del simulador.
 * Seguridad: todo el DOM se arma con createElement/createElementNS y textContent (sin inyectar HTML como texto); sin datos reales;
 * sin dependencias externas; sin animaciones infinitas (las barras del audio tienen un número finito de ciclos).
 *
 * Bloqueo de clics y trampa de foco: lo que queda fuera del recorte (y de los botones permitidos del paso) pasa a
 * «inert» (no recibe clics, teclado ni lector de pantalla). Tab y Mayús+Tab dan la vuelta dentro de lo activo.
 *
 * API (pruebas): window.GuiaContactos.{iniciar(), paso(id), ayuda(campo), confirmarSalida(), aquiEstare(), cerrar(),
 *   audio(estado), estado(), info(), pasos(), T, PASOS, AYUDAS, ELIMINAR, FIGURA_ALT, guion(c)}
 */
(function (global) {
    'use strict';

    var doc = global.document;
    var SRC = (doc.currentScript && doc.currentScript.src) || '';
    var BASE = SRC ? SRC.replace(/js\/[^\/]*$/, '') : '../';
    var LUDO_SRC = BASE + 'assets/guia/ludo-esquina.png';
    var CLAVE = 'guiaContactos:paso';
    var SVGNS = 'http://www.w3.org/2000/svg';
    var AQUI_MS = 10000;

    function reducido() {
        return !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }
    /* add-beneficiary.html sirve para contactos (type=internal / external; sin type, add-beneficiary.js usa internal)
       y para tarjetas (type=card, guía HU-G05 de js/guia-tarjeta.js). En modo tarjeta esta guía no se monta: ni Ludo,
       ni «Ver la guía», ni escuchas de teclado o de errores. El tipo viene en la dirección y no cambia sin recargar. */
    function modoTarjeta() {
        try { return new URLSearchParams(global.location.search).get('type') === 'card'; } catch (e) { return false; }
    }
    function pagina() {
        var p = global.location.pathname;
        if (p.indexOf('add-beneficiary') >= 0) { return modoTarjeta() ? null : 'add'; }
        if (p.indexOf('accounts') >= 0) { return 'accounts'; }
        return null;
    }
    /* Fuera de sus dos pantallas (o en modo tarjeta) no se crea nada ni se escucha ningún evento. */
    if (!pagina()) { return; }

    var T = {
        paso: 'Paso {n} de {total}', atras: 'Atrás', siguiente: 'Siguiente', terminar: 'Terminar', saltar: 'Saltar guía',
        escuchar: 'Escuchar', pausar: 'Pausar', continuar: 'Continuar',
        nota: 'Nota', importante: 'Importante', entendido: 'Entendido', ayudaProgreso: 'Ayuda de Ludo',
        confirmarTitulo: '¿Desea salir de la guía?', confirmarTexto: 'Podrá verla otra vez cuando desee con el botón «Ver la guía».',
        confirmarSeguir: 'Seguir con la guía', confirmarSalir: 'Sí, salir',
        rinconEtiqueta: 'Ver la guía', rinconNombre: 'Ludo, asistente: ver la guía',
        aquiEstare: 'Aquí estaré por si tiene dudas.'
    };

    /* 12 pasos (valores-finales §3). objetivo: selectores reales; 'sel@clase' = el ancestro .clase más cercano.
       rango: medir solo el texto. espera: sin «Siguiente», la guía sigue cuando cambia la vista.
       permitidos: controles de la página que siguen activos fuera del recorte. */
    var PASOS = [
        { id: 'contactos', pagina: 'accounts', objetivo: ['.registered-accounts-section .section-title'], rango: true,
            titulo: 'Sus contactos',
            texto: 'Un contacto es la persona a quien usted le envía dinero. Se guarda aquí una sola vez, antes de la primera transferencia.',
            nota: { tipo: 'nota', texto: 'En el simulador, los nombres y cuentas son de ejemplo.' } },
        { id: 'tipos', pagina: 'accounts', objetivo: ['.accounts-tabs .tab-button[data-tab="internal"]', '.accounts-tabs .tab-button[data-tab="external"]'],
            titulo: 'Dos tipos',
            texto: '«Cuentas internas»: su contacto tiene la cuenta en esta misma cooperativa. «Cuentas interbancarias»: la tiene en otro banco.',
            nota: { tipo: 'nota', texto: 'Si no sabe en qué banco está su contacto, pregúnteselo.' } },
        { id: 'agregar', pagina: 'accounts', objetivo: ['.accounts-type-selector .account-option:nth-child(1)', '.accounts-type-selector .account-option:nth-child(2)'], espera: true,
            titulo: 'Agregar',
            texto: 'Pulse «Agregar beneficiario» en el tipo que necesita: «Cuenta interna» o «Cuenta Interbancaria».',
            nota: { tipo: 'nota', texto: '«Beneficiario» quiere decir «contacto». La guía sigue después.' } },
        { id: 'banco', pagina: 'add', vista: 'formSection', objetivo: ['#bankSection'],
            titulo: 'El banco',
            texto: 'En «Entidad financiera», abra la lista y elija el banco de su contacto.',
            nota: { tipo: 'nota', texto: 'Si no sabe cuál es, pregúnteselo a su contacto.' },
            interna: { titulo: 'El banco', texto: 'Eligió «Cuenta interna»: no tiene que elegir banco, porque la cuenta está en esta misma cooperativa.',
                nota: { tipo: 'nota', texto: 'En «Cuenta interbancaria», aquí aparece la lista de bancos.' } } },
        { id: 'tipoCuenta', pagina: 'add', vista: 'formSection', objetivo: ['#accountTypeSection'],
            titulo: 'Tipo de cuenta',
            texto: 'Marque «Ahorros» o «Corriente», según la cuenta de su contacto.',
            nota: { tipo: 'nota', texto: 'Si no lo sabe, pregúnteselo. No lo adivine.' } },
        { id: 'numero', pagina: 'add', vista: 'formSection', objetivo: ['#accountNumber@form-group'],
            titulo: 'Número de cuenta',
            texto: 'Escriba el número de cuenta de su contacto, sin espacios ni guiones.',
            nota: { tipo: 'importante', texto: 'Debe tener 16 números. Revise cada número antes de seguir.' } },
        { id: 'nombre', pagina: 'add', vista: 'formSection', objetivo: ['#beneficiaryName@form-group'],
            titulo: 'Nombre',
            texto: 'Escriba el nombre y el apellido de su contacto, como aparecen en su cuenta.',
            nota: { tipo: 'nota', texto: 'Ejemplo ficticio: MARTA RUIZ.' } },
        { id: 'identificacion', pagina: 'add', vista: 'formSection', objetivo: ['#cedula@form-group', '#identificationNumber@form-group'],
            titulo: 'Documento',
            texto: 'Marque «Cédula»; «RUC», si es un negocio; o «Pasaporte», si es de otro país. Luego escriba el número.',
            nota: { tipo: 'nota', texto: 'Cédula y RUC: solo números. Pasaporte: letras y números.' } },
        { id: 'opcionales', pagina: 'add', vista: 'formSection', objetivo: ['#email@form-group', '#alias@form-group'], espera: true,
            permitidos: ['#beneficiaryForm button[type="submit"]'],
            titulo: 'Correo y alias',
            texto: 'Puede escribir el correo y un alias, que es un nombre corto como «Mi hija». Luego pulse «Validar».',
            nota: { tipo: 'nota', texto: 'Paso opcional: puede dejar estos dos campos vacíos.' } },
        { id: 'confirmar', pagina: 'add', vista: 'confirmationSection', objetivo: ['#confirmationSection .confirmation-box'], espera: true,
            permitidos: ['#backButton', '#confirmButton'],
            titulo: 'Revise los datos',
            texto: 'Compare cada dato con los que le dio su contacto: nombre, documento, número y tipo de cuenta, y banco.',
            nota: { tipo: 'importante', texto: 'Si algo está mal, pulse «Cancelar». Si todo está bien, pulse «Confirmar».' } },
        { id: 'codigoDonde', pagina: 'add', vista: 'securitySection', objetivo: ['.email-notification'], figura: true,
            titulo: 'Su código',
            texto: 'Su código de 6 números llega en el aviso «Código de verificación», abajo a la derecha.',
            nota: null },
        { id: 'codigoEscribir', pagina: 'add', vista: 'securitySection', objetivo: ['#securityForm .code-inputs'],
            permitidos: ['#confirmSecurity', '#resendSecurityCode'],
            titulo: 'Escriba el código',
            texto: 'Escriba los 6 números del aviso, uno en cada cuadro. Luego pulse «Validar».',
            nota: { tipo: 'importante', texto: 'Nunca dé este código a nadie, ni por teléfono. Su banco nunca se lo pedirá.' } }
    ];

    /* HU-T05: cada mensaje real de error (js/add-beneficiary.js) se asigna a su campo. */
    var ERRORES = [
        [/nombre del beneficiario/i, 'nombre'], [/número de identificación|pasaporte|cédula\/RUC/i, 'identificacion'],
        [/número de cuenta|número de tarjeta|ya está registrado/i, 'numero'], [/seleccione un banco/i, 'banco'], [/código completo/i, 'codigo']
    ];
    var AYUDAS = {
        banco: { objetivo: ['#bankSection'], campo: '#bank', titulo: 'Ayuda con el banco',
            texto: 'Pulse la lista «Entidad financiera» y luego el nombre del banco de su contacto.',
            nota: { tipo: 'nota', texto: 'Si no sabe cuál es, pregúnteselo a su contacto.' } },
        numero: { objetivo: ['#accountNumber@form-group'], campo: '#accountNumber', titulo: 'Ayuda con el número',
            texto: 'El número de cuenta debe tener 16 números, sin espacios ni guiones.',
            nota: { tipo: 'nota', texto: 'Cópielo con calma, de 4 en 4, y revíselo al final.' } },
        nombre: { objetivo: ['#beneficiaryName@form-group'], campo: '#beneficiaryName', titulo: 'Ayuda con el nombre',
            texto: 'Escriba el nombre y el apellido de su contacto. Este campo no puede quedar vacío.',
            nota: { tipo: 'nota', texto: 'Ejemplo ficticio: MARTA RUIZ.' } },
        identificacion: { objetivo: ['#cedula@form-group', '#identificationNumber@form-group'], campo: '#identificationNumber', titulo: 'Ayuda con el documento',
            texto: 'Revise qué documento marcó. «Cédula» o «RUC»: solo números, hasta 13. «Pasaporte»: letras y números.',
            nota: { tipo: 'nota', texto: 'No use puntos, espacios ni guiones.' } },
        codigo: { objetivo: ['#securityForm .code-inputs'], campo: '#securityForm .code-input', permitidos: ['#confirmSecurity', '#resendSecurityCode'],
            titulo: 'Ayuda con el código',
            texto: 'Escriba los 6 números del aviso «Código de verificación», uno en cada cuadro.',
            nota: { tipo: 'nota', texto: 'Si el aviso se cerró o se acabó el tiempo, pulse «Reenviar».' } }
    };
    var ELIMINAR = { objetivo: ['#deleteConfirmationModal .delete-modal-content'], titulo: 'Antes de eliminar',
        texto: 'Si lo elimina, tendrá que registrarlo otra vez para enviarle dinero.',
        nota: { tipo: 'importante', texto: 'Eliminar no se puede deshacer. Si no está seguro, pulse «Cancelar».' } };
    /* Modales propios del simulador que no son de la guía: si aparecen con la guía en curso, la guía se aparta. */
    var MODALES_PAGINA = ['#exitConfirmationModal', '#successModal'];

    var FIGURA_ALT = 'Imagen de ejemplo con datos ficticios. Abajo a la derecha está el aviso «Código de verificación», marcado con un borde amarillo, con el código 482915. Una flecha lleva ese código a los 6 cuadros de arriba, donde se escribe un número en cada cuadro.';

    /* ---------- DOM seguro ---------- */
    function h(tag, attrs, hijos) {
        var e = doc.createElement(tag);
        Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
        (hijos || []).forEach(function (c) { if (c == null) { return; } e.appendChild(typeof c === 'string' ? doc.createTextNode(c) : c); });
        return e;
    }
    function s(tag, attrs, padre, texto) {
        var e = doc.createElementNS(SVGNS, tag);
        Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, String(attrs[k])); });
        if (texto != null) { e.textContent = texto; }
        if (padre) { padre.appendChild(e); }
        return e;
    }
    function svgIcono(partes) {
        var v = s('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' });
        partes.forEach(function (p) { s(p[0], p[1], v); });
        return v;
    }
    var TRAZO = { fill: 'none', stroke: 'currentColor', 'stroke-width': '2.4', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
    function con(a, b) { var o = {}; Object.keys(a).forEach(function (k) { o[k] = a[k]; }); Object.keys(b).forEach(function (k) { o[k] = b[k]; }); return o; }
    var ICONOS = {
        escuchar: [['path', { d: 'M4 9v6h4l5 4V5L8 9H4z', fill: 'currentColor' }],
            ['path', { d: 'M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12', fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round' }]],
        pausar: [['rect', { x: 6, y: 5, width: 4, height: 14, rx: 1, fill: 'currentColor' }], ['rect', { x: 14, y: 5, width: 4, height: 14, rx: 1, fill: 'currentColor' }]],
        continuar: [['path', { d: 'M7 5v14l12-7z', fill: 'currentColor' }]],
        nota: [['circle', { cx: 12, cy: 12, r: 10, fill: 'currentColor' }], ['rect', { x: 11, y: 10, width: 2, height: 7, rx: 1, fill: '#fff' }], ['circle', { cx: 12, cy: 7, r: 1.3, fill: '#fff' }]],
        importante: [['path', { d: 'M12 2 1.5 21h21z', fill: 'currentColor' }], ['rect', { x: 11, y: 8.5, width: 2, height: 7, rx: 1, fill: '#fff' }], ['circle', { cx: 12, cy: 18, r: 1.3, fill: '#fff' }]],
        atras: [['path', con(TRAZO, { d: 'M19 12H5m6-6-6 6 6 6' })]],
        siguiente: [['path', con(TRAZO, { d: 'M5 12h14m-6-6 6 6-6 6' })]]
    };

    /* Paso 11: imagen de ejemplo (datos ficticios) con role="img" y descripción completa. */
    function figura() {
        var v = s('svg', { viewBox: '0 0 360 196', role: 'img', 'aria-label': FIGURA_ALT, focusable: 'false', 'font-family': 'Poppins, Arial, sans-serif', 'class': 'guia-figura__svg' });
        s('title', {}, v, FIGURA_ALT);
        var t = function (x, y, txt, extra) { return s('text', con({ x: x, y: y }, extra || {}), v, txt); };
        s('rect', { x: 8, y: 8, width: 200, height: 24, rx: 6, fill: '#023974' }, v);
        t(108, 25, 'EJEMPLO · datos ficticios', { 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 700, fill: '#fff' });
        var dig = '482915';
        for (var i = 0; i < 6; i++) {
            var x = 138 + i * 36;
            s('rect', { x: x, y: 44, width: 30, height: 40, rx: 5, fill: '#fff', stroke: '#023974', 'stroke-width': 2 }, v);
            t(x + 15, 72, dig.charAt(i), { 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 700, fill: '#1b2430' });
        }
        s('rect', { x: 130, y: 36, width: 222, height: 56, rx: 10, fill: 'none', stroke: '#023974', 'stroke-width': 2, 'stroke-dasharray': '6 4' }, v);
        s('circle', { cx: 24, cy: 64, r: 13, fill: '#023974' }, v);
        t(24, 70, '2', { 'text-anchor': 'middle', 'font-size': 16, 'font-weight': 700, fill: '#fff' });
        t(42, 60, 'Escríbalo', { 'font-size': 16, 'font-weight': 700, fill: '#1b2430' });
        t(42, 80, 'aquí', { 'font-size': 16, 'font-weight': 700, fill: '#1b2430' });
        s('path', { d: 'M222 126 C 205 112, 206 104, 222 96', fill: 'none', stroke: '#023974', 'stroke-width': 3, 'stroke-linecap': 'round' }, v);
        s('path', { d: 'M213 101 222 94 226 104', fill: 'none', stroke: '#023974', 'stroke-width': 3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, v);
        s('rect', { x: 132, y: 113, width: 220, height: 76, rx: 10, fill: '#fff', stroke: '#023974', 'stroke-width': 9 }, v);
        s('rect', { x: 132, y: 113, width: 220, height: 76, rx: 10, fill: '#fff', stroke: '#ffd23f', 'stroke-width': 5 }, v);
        s('rect', { x: 136, y: 117, width: 5, height: 68, rx: 2, fill: '#f5a623' }, v);
        s('path', { d: 'M148 125h18v13h-18z', fill: 'none', stroke: '#1b2430', 'stroke-width': 1.8 }, v);
        s('path', { d: 'M148 125l9 7 9-7', fill: 'none', stroke: '#1b2430', 'stroke-width': 1.8 }, v);
        t(172, 137, 'Código de verificación', { 'font-size': 14, 'font-weight': 700, fill: '#1b2430' });
        t(244, 178, '482915', { 'text-anchor': 'middle', 'font-size': 24, 'font-weight': 700, 'letter-spacing': 3, fill: '#023974' });
        s('line', { x1: 148, y1: 146, x2: 342, y2: 146, stroke: '#c9d3df', 'stroke-width': 1.5 }, v);
        s('circle', { cx: 24, cy: 150, r: 13, fill: '#023974' }, v);
        t(24, 156, '1', { 'text-anchor': 'middle', 'font-size': 16, 'font-weight': 700, fill: '#fff' });
        t(42, 146, 'Aquí llega', { 'font-size': 16, 'font-weight': 700, fill: '#1b2430' });
        t(42, 166, 'su código', { 'font-size': 16, 'font-weight': 700, fill: '#1b2430' });
        return h('figure', { 'class': 'guia-figura' }, [v]);
    }

    /* ---------- estructura fija de la guía (fuera del <body>, que tiene zoom .8 en css/estilos.css) ---------- */
    var raiz = h('div', { id: 'guia-raiz' });
    var foco = h('div', { 'class': 'guia-foco', 'aria-hidden': 'true' });
    var puntero = s('svg', { 'class': 'guia-puntero', 'aria-hidden': 'true', focusable: 'false' });
    puntero.setAttribute('hidden', '');
    var panel = h('div', { 'class': 'guia-panel', role: 'dialog', 'aria-modal': 'false', 'aria-labelledby': 'guia-titulo', hidden: '' });
    var rincon = h('button', { type: 'button', id: 'guiaContactosLudo', 'class': 'guia-ludo-rincon entra', 'aria-expanded': 'false', 'aria-label': T.rinconNombre }, [
        h('img', { src: LUDO_SRC, alt: '', width: '96', height: '83', draggable: 'false' }),
        h('span', { 'class': 'guia-ludo-rincon__etiqueta', 'aria-hidden': 'true' }, [T.rinconEtiqueta])
    ]);
    var reserva = h('div', { 'class': 'guia-reserva', 'aria-hidden': 'true' });
    var vivo = h('div', { 'class': 'guia-solo-lector', 'aria-live': 'polite' });
    [foco, puntero, panel, rincon, reserva, vivo].forEach(function (n) { raiz.appendChild(n); });

    var estado = { modo: 'cerrado', paso: -1, audio: 'listo', contenido: null, info: {}, scroll0: null };
    var antes = null;          // { contenido, foco } antes de la pregunta de salida
    var previo = null;         // paso en curso antes de una ayuda (HU-T05) o del aviso CA4
    var temporizadorAqui = 0;

    function grande() { return parseFloat(global.getComputedStyle(doc.documentElement).fontSize) >= 24; }
    function visible(e) {
        if (!e || !e.isConnected) { return false; }
        var cs = global.getComputedStyle(e);
        return e.getClientRects().length > 0 && cs.display !== 'none' && cs.visibility !== 'hidden';
    }
    function resolver(sel) {
        var p = sel.split('@'), e = null;
        try { e = doc.querySelector(p[0]); } catch (x) { e = null; }
        if (e && p[1]) { e = e.closest('.' + p[1]); }
        return e;
    }
    function nodos(sels) { return (sels || []).map(resolver).filter(function (e) { return visible(e); }); }
    function rectDe(sels, rango) {
        var r = null;
        nodos(sels).forEach(function (e) {
            var b = e.getBoundingClientRect();
            if (rango) { var rg = doc.createRange(); rg.selectNodeContents(e); b = rg.getBoundingClientRect(); }
            r = r ? { x: Math.min(r.x, b.left), y: Math.min(r.y, b.top), r: Math.max(r.r, b.right), b: Math.max(r.b, b.bottom) }
                : { x: b.left, y: b.top, r: b.right, b: b.bottom };
        });
        return r;
    }
    function fijo(sels) {
        var e = resolver(sels[0]);
        while (e && e !== doc.body) { if (global.getComputedStyle(e).position === 'fixed') { return true; } e = e.parentElement; }
        return false;
    }
    function corta(a, b) { return a.x < b.r && a.r > b.x && a.y < b.b && a.b > b.y; }
    function crece(r, m) { return { x: r.x - m, y: r.y - m, r: r.r + m, b: r.b + m }; }
    function guardar(id) { try { if (id) { global.sessionStorage.setItem(CLAVE, id); } else { global.sessionStorage.removeItem(CLAVE); } } catch (e) { /* sin sessionStorage */ } }
    function leer() { try { return global.sessionStorage.getItem(CLAVE); } catch (e) { return null; } }
    function enCurso() { return estado.modo === 'paso' || estado.modo === 'confirma' || estado.modo === 'ayuda'; }

    /* ---------- aislar: fuera de lo activo todo queda inert (sin clics, teclado ni lector) ---------- */
    var inertes = [];
    function liberar() { inertes.forEach(function (n) { n.inert = false; }); inertes = []; }
    function aislar(activos) {
        liberar();
        var zona = activos.filter(Boolean);
        (function recorrer(padre) {
            Array.prototype.forEach.call(padre.children, function (hijo) {
                if (/^(SCRIPT|STYLE|LINK|META|TEMPLATE|NOSCRIPT)$/.test(hijo.tagName)) { return; }
                var dentro = zona.some(function (z) { return z === hijo || z.contains(hijo); });
                if (dentro) { return; }
                var contiene = zona.some(function (z) { return hijo.contains(z); });
                if (contiene) { recorrer(hijo); return; }
                if (!hijo.inert) { hijo.inert = true; inertes.push(hijo); }
            });
        })(doc.body);
    }
    function activosDe(c) {
        if (!c || c.modo === 'confirma') { return []; }
        var l = nodos(c.objetivo).concat(nodos(c.permitidos));
        MODALES_PAGINA.forEach(function (m) { var n = resolver(m); if (visible(n)) { l.push(n); } });
        if (c.modo === 'eliminar') { var md = doc.getElementById('deleteConfirmationModal'); if (md) { l.push(md); } }
        return l;
    }

    /* ---------- esquina (A41: con el aviso del código a la vista, Ludo se corre a su izquierda 16 px) ---------- */
    function esquinaX() {
        var av = doc.querySelector('.email-notification');
        if (visible(av)) {
            var a = av.getBoundingClientRect();
            if (a.bottom > global.innerHeight - 16 - 134 - 16 && a.left < global.innerWidth) { return Math.max(88, Math.round(global.innerWidth - a.left + 16)); }
        }
        return 88;
    }
    function ubicarEsquina() {
        raiz.classList.toggle('grande', grande());
        raiz.style.setProperty('--g-esquina-x', esquinaX() + 'px');
        var b = rincon.getBoundingClientRect();
        var bottom = Math.round(global.innerHeight - b.top + 24);
        raiz.style.setProperty('--g-esquina-globo', bottom + 'px');
        if (b.width > 0) { raiz.style.setProperty('--g-cola-derecha', Math.max(12, Math.round(b.width / 2 - 12)) + 'px'); }
        raiz.style.setProperty('--g-globo-alto-max', Math.round(global.innerHeight - bottom - 16) + 'px');
        return b;
    }

    /* ---------- contenido del globo ---------- */
    function nodoNota(n) {
        if (!n) { return null; }
        var imp = n.tipo === 'importante', rot = imp ? T.importante : T.nota;
        return h('aside', { 'class': 'guia-nota' + (imp ? ' guia-nota--importante' : ''), 'aria-label': rot }, [
            h('p', { 'class': 'guia-nota__texto' }, [
                h('span', { 'class': 'guia-nota__rotulo' }, [svgIcono(imp ? ICONOS.importante : ICONOS.nota), rot + ':']),
                ' ' + n.texto
            ])
        ]);
    }
    function etiquetaAudio(st) { return st === 'sonando' ? T.pausar : (st === 'pausado' ? T.continuar : T.escuchar); }
    function nodoAudio() {
        var b = h('button', { type: 'button', 'class': 'guia-audio', 'data-acc': 'audio' });
        pintarAudio(b);
        return b;
    }
    function pintarAudio(b) {
        var st = estado.audio, lab = etiquetaAudio(st);
        b.textContent = '';
        b.appendChild(svgIcono(st === 'sonando' ? ICONOS.pausar : (st === 'pausado' ? ICONOS.continuar : ICONOS.escuchar)));
        b.appendChild(h('span', { 'class': 'guia-audio__texto' }, [lab]));
        b.appendChild(h('span', { 'class': 'guia-audio__ondas', 'aria-hidden': 'true' }, [h('i'), h('i'), h('i')]));
        b.setAttribute('aria-pressed', st === 'sonando' ? 'true' : 'false');
        b.setAttribute('aria-label', lab + ' la explicación');
        b.setAttribute('data-estado', st);
        if (estado.ciclos) { b.style.setProperty('--g-ondas-ciclos', String(estado.ciclos)); }
    }
    function boton(clase, acc, hijos, extra) { return h('button', con({ type: 'button', 'class': 'guia-btn ' + clase, 'data-acc': acc }, extra || {}), hijos); }
    function guion(c) {
        return [c.titulo, c.texto, c.figura ? FIGURA_ALT : '', c.nota ? ((c.nota.tipo === 'importante' ? T.importante : T.nota) + ': ' + c.nota.texto) : '']
            .filter(Boolean).join('. ').replace(/\.\./g, '.').replace(/»\./g, '».');
    }
    function hayVoz() { return !!(global.speechSynthesis && typeof global.SpeechSynthesisUtterance === 'function'); }

    function pintar(c) {
        estado.contenido = c;
        global.clearTimeout(temporizadorAqui); temporizadorAqui = 0;
        var globo = h('div', { 'class': 'guia-globo' });
        if (c.solo) {
            globo.appendChild(h('p', { 'class': 'guia-texto', id: 'guia-texto' }, [c.texto]));
            panel.setAttribute('role', 'status');
            panel.removeAttribute('aria-modal'); panel.removeAttribute('aria-labelledby');
        } else {
            var cab = h('div', { 'class': 'guia-cabecera' }, [h('p', { 'class': 'guia-progreso' }, [c.progreso])]);
            if (c.saltar) {
                cab.appendChild(boton('guia-btn--terciario guia-btn--saltar', 'saltar', [h('span', { 'aria-hidden': 'true' }, ['✕ ']), T.saltar]));
            }
            if (c.progreso) { globo.appendChild(cab); }
            var fila = h('div', { 'class': 'guia-titulo-fila' }, [h('h2', { 'class': 'guia-titulo', id: 'guia-titulo', tabindex: '-1' }, [c.titulo])]);
            if (c.audio !== false && hayVoz()) { fila.appendChild(nodoAudio()); }
            globo.appendChild(fila);
            var cuerpo = h('div', { 'class': 'guia-desplaza' }, [h('p', { 'class': 'guia-texto', id: 'guia-texto' }, [c.texto])]);
            if (c.figura) { cuerpo.appendChild(figura()); }
            var nt = nodoNota(c.nota); if (nt) { cuerpo.appendChild(nt); }
            globo.appendChild(cuerpo);
            var acc = h('div', { 'class': 'guia-acciones' });
            if (c.acciones === 'paso') {
                if (c.espera) { acc.classList.add('guia-acciones--solo-atras'); }
                acc.appendChild(c.n > 1 ? boton('guia-btn--secundario', 'atras', [svgIcono(ICONOS.atras), T.atras]) : h('span'));
                if (!c.espera) { acc.appendChild(boton('guia-btn--primario', 'siguiente', c.ultimo ? [T.terminar] : [svgIcono(ICONOS.siguiente), T.siguiente])); }
            } else if (c.acciones === 'entendido') {
                acc.appendChild(h('span'));
                acc.appendChild(boton('guia-btn--primario', 'entendido', [T.entendido]));
            } else if (c.acciones === 'confirmar') {
                acc.classList.add('guia-acciones--confirmar');
                acc.appendChild(boton('guia-btn--primario', 'seguir', [T.confirmarSeguir]));
                acc.appendChild(boton('guia-btn--secundario', 'salir', [T.confirmarSalir]));
            }
            globo.appendChild(acc);
            panel.setAttribute('role', c.modo === 'confirma' ? 'alertdialog' : 'dialog');
            panel.setAttribute('aria-modal', c.modo === 'confirma' ? 'true' : 'false');
            panel.setAttribute('aria-labelledby', 'guia-titulo');
            panel.setAttribute('aria-describedby', 'guia-texto');
        }
        var habiaGlobo = !panel.hasAttribute('hidden');
        panel.textContent = '';
        panel.appendChild(globo);
        panel.removeAttribute('hidden');
        panel.setAttribute('data-modo', c.modo);
        panel.classList.remove('cambia');
        if (habiaGlobo && !reducido()) { void panel.offsetWidth; panel.classList.add('cambia'); }
        rincon.setAttribute('aria-expanded', c.solo ? 'false' : 'true');
        rincon.inert = c.modo === 'confirma';
        vivo.textContent = c.titulo || c.texto;
        colocar(c);
    }

    /* ---------- colocar: ancho, subir la página, abajo a la izquierda, recorte y conector (D6/D7, maqueta de Rin) ---------- */
    function rectPanel() { var g = panel.getBoundingClientRect(); return { x: g.left, y: g.top, r: g.right, b: g.bottom }; }
    function techo() { var hdr = doc.querySelector('.header'); return (hdr ? hdr.getBoundingClientRect().bottom : 0) + 16 + 15; }
    function subir(d) {
        if (d <= 0) { return 0; }
        var y0 = global.scrollY;
        var falta = function () { return d - (doc.documentElement.scrollHeight - global.innerHeight - y0); };
        var res = 0;
        for (var k = 0; k < 3 && falta() > 0; k++) { res += Math.ceil(falta()); reserva.style.setProperty('--g-reserva', res + 'px'); }
        global.scrollTo({ top: y0 + d, behavior: 'instant' });
        estado.info.reserva = res;
        return global.scrollY - y0;
    }
    function colocar(c) {
        reserva.style.setProperty('--g-reserva', '0px');
        if (estado.scroll0 != null) { global.scrollTo({ top: estado.scroll0, behavior: 'instant' }); }
        estado.scroll0 = global.scrollY;
        raiz.style.removeProperty('--g-globo-ancho-real');
        panel.classList.remove('izquierda', 'sin-cola');
        var btn = ubicarEsquina();
        var base = grande() ? 560 : 400;
        var info = estado.info = { modo: c.modo, ancho: base, estrecho: false, desplazado: 0, reserva: 0, tapa: false, ubicacion: c.solo ? 'sobre-ludo' : 'arriba-de-ludo' };
        var sels = c.objetivo, r = sels ? rectDe(sels, c.rango) : null;
        if (r && !c.solo) {
            var zona = crece(r, sels[0] === '.email-notification' ? 15 : 8 + 7 + 16), G = rectPanel(), B = { x: btn.left, y: btn.top, r: btn.right, b: btn.bottom };
            var tapa = function () { G = rectPanel(); return corta(zona, G) || (!panel.classList.contains('izquierda') && corta(zona, B)); };
            var puedeSubir = !fijo(sels);
            if (tapa()) {
                var libre = Math.floor(btn.right - zona.r);
                if (libre >= 320 && libre < base) {
                    raiz.style.setProperty('--g-globo-ancho-real', libre + 'px'); info.ancho = libre; info.estrecho = true;
                    var dz = panel.querySelector('.guia-desplaza');
                    if ((dz && dz.scrollHeight > dz.clientHeight + 1) || tapa()) { raiz.style.removeProperty('--g-globo-ancho-real'); info.ancho = base; info.estrecho = false; }
                }
                if (tapa() && puedeSubir) {
                    var d = Math.ceil(zona.b - G.y), tope = Math.floor(r.y - techo());
                    if (d <= tope) { info.desplazado = subir(d); r = rectDe(sels, c.rango); zona = crece(r, 31); }
                }
                /* Decisión 1 de Daniel (17 dic): si aún lo tapa, el globo pasa abajo a la izquierda con conector. */
                if (tapa()) {
                    if (info.estrecho) { raiz.style.removeProperty('--g-globo-ancho-real'); info.ancho = base; info.estrecho = false; }
                    panel.classList.add('izquierda', 'sin-cola'); info.ubicacion = 'abajo-a-la-izquierda';
                    raiz.style.setProperty('--g-globo-alto-max', (global.innerHeight - 32) + 'px');
                    var libreIzq = Math.floor(zona.x - 16);
                    if (tapa() && libreIzq >= 320 && libreIzq < base) {
                        raiz.style.setProperty('--g-globo-ancho-real', libreIzq + 'px');
                        var dz2 = panel.querySelector('.guia-desplaza');
                        if (tapa() || (dz2 && dz2.scrollHeight > dz2.clientHeight + 1)) { raiz.style.removeProperty('--g-globo-ancho-real'); } else { info.ancho = libreIzq; info.estrecho = true; }
                    }
                    if (tapa() && puedeSubir) {
                        var d2 = Math.ceil(zona.b - G.y), tope2 = Math.floor(r.y - techo());
                        info.desplazado = subir(Math.min(d2, tope2)); r = rectDe(sels, c.rango); zona = crece(r, 31);
                    }
                    if (tapa()) { var cap = Math.floor(G.b - zona.b); if (cap > 0) { raiz.style.setProperty('--g-globo-alto-max', cap + 'px'); info.altoMax = cap; } G = rectPanel(); }
                }
            }
            info.tapa = corta(crece(r, 15), rectPanel());
            var p = 8;
            foco.style.setProperty('--foco-x', (r.x - p) + 'px'); foco.style.setProperty('--foco-y', (r.y - p) + 'px');
            foco.style.setProperty('--foco-w', (r.r - r.x + 2 * p) + 'px'); foco.style.setProperty('--foco-h', (r.b - r.y + 2 * p) + 'px');
            foco.className = 'guia-foco visible' + (c.sinVelo ? ' sin-velo' : '');
            info.objetivo = { x: Math.round(r.x), y: Math.round(r.y), r: Math.round(r.r), b: Math.round(r.b) };
            dibujarConector(crece(r, p + 7), info);
        } else {
            foco.className = (c.velo && !c.solo) ? 'guia-foco visible sin-recorte' : 'guia-foco';
            puntero.setAttribute('hidden', ''); puntero.textContent = ''; info.conector = null;
        }
        var g = panel.getBoundingClientRect(), d3 = panel.querySelector('.guia-desplaza');
        info.globo = { x: Math.round(g.left), y: Math.round(g.top), r: Math.round(g.right), b: Math.round(g.bottom), w: Math.round(g.width), h: Math.round(g.height) };
        info.boton = { x: Math.round(btn.left), y: Math.round(btn.top), r: Math.round(btn.right), b: Math.round(btn.bottom) };
        info.textoDesplaza = d3 ? d3.scrollHeight > d3.clientHeight + 1 : false;
        if (d3) { d3.classList.toggle('con-barra', info.textoDesplaza); if (info.textoDesplaza) { d3.setAttribute('tabindex', '0'); } else { d3.removeAttribute('tabindex'); } }
        if (c.solo) { liberar(); } else { aislar(activosDe(c)); }
    }

    /* Conector (A48): recta desde el borde del globo hasta el borde exterior del aro, evitando Ludo, el aviso y el texto. */
    function segCruza(a, b, r) {
        var t0 = 0, t1 = 1, dx = b.x - a.x, dy = b.y - a.y, p = [-dx, dx, -dy, dy], q = [a.x - r.x, r.r - a.x, a.y - r.y, r.b - a.y];
        for (var i = 0; i < 4; i++) {
            if (p[i] === 0) { if (q[i] < 0) { return false; } continue; }
            var t = q[i] / p[i];
            if (p[i] < 0) { if (t > t1) { return false; } if (t > t0) { t0 = t; } } else { if (t < t0) { return false; } if (t < t1) { t1 = t; } }
        }
        return t0 < t1;
    }
    function obstaculos(O) {
        var o = [];
        var add = function (b, m) {
            if (b.width > 0 && b.height > 0 && b.right > 0 && b.bottom > 0 && b.left < global.innerWidth && b.top < global.innerHeight) {
                var q = { x: b.left - m, y: b.top - m, r: b.right + m, b: b.bottom + m }, cx = (q.x + q.r) / 2, cy = (q.y + q.b) / 2;
                if (!(cx > O.x && cx < O.r && cy > O.y && cy < O.b)) { o.push(q); }
            }
        };
        var w = doc.createTreeWalker(doc.body, global.NodeFilter.SHOW_TEXT, { acceptNode: function (t) {
            if (!/\S/.test(t.nodeValue)) { return global.NodeFilter.FILTER_REJECT; }
            var pe = t.parentElement;
            if (!pe || /^(SCRIPT|STYLE|NOSCRIPT|OPTION)$/.test(pe.tagName) || !visible(pe)) { return global.NodeFilter.FILTER_REJECT; }
            return global.NodeFilter.FILTER_ACCEPT;
        } });
        var rg = doc.createRange(), t;
        while ((t = w.nextNode())) { rg.selectNodeContents(t); Array.prototype.forEach.call(rg.getClientRects(), function (b) { add(b, 6); }); }
        Array.prototype.forEach.call(doc.body.querySelectorAll('input, select, button, img, svg'), function (e) { if (visible(e)) { add(e.getBoundingClientRect(), 6); } });
        return o;
    }
    function dibujarConector(O, info) {
        var g = panel.getBoundingClientRect(), G = { x: g.left, y: g.top, r: g.right, b: g.bottom };
        var b = rincon.getBoundingClientRect(), B = { x: b.left - 4, y: b.top - 4, r: b.right + 4, b: b.bottom + 4 };
        var av = doc.querySelector('.email-notification'), A = null;
        if (visible(av)) { var a = av.getBoundingClientRect(); A = { x: a.left - 4, y: a.top - 4, r: a.right + 4, b: a.bottom + 4 }; if (corta(A, O)) { A = null; } }
        var obs = obstaculos(O), cand = [], E = 32, paso = 8, x, y;
        for (y = G.y + E; y <= G.b - E; y += paso) { cand.push({ x: G.x, y: y, lado: 'izquierda' }); cand.push({ x: G.r, y: y, lado: 'derecha' }); }
        for (x = G.x + E; x <= G.r - E; x += paso) { cand.push({ x: x, y: G.y, lado: 'arriba' }); if (x < G.r - 3 - 41 - 24 - 24) { cand.push({ x: x, y: G.b, lado: 'abajo' }); } }
        var mejor = null;
        function probar(sa, e) {
            if (e.x === sa.x && e.y === sa.y) { return; }
            var mid = { x: sa.x + (e.x - sa.x) * 0.02, y: sa.y + (e.y - sa.y) * 0.02 };
            if (mid.x > G.x && mid.x < G.r && mid.y > G.y && mid.y < G.b) { return; }
            if (segCruza(sa, e, B) || (A && segCruza(sa, e, A))) { return; }
            var L = Math.hypot(e.x - sa.x, e.y - sa.y), n = 0;
            obs.forEach(function (r) { if (segCruza(sa, e, r)) { n++; } });
            var pts = n * 100000 + L;
            if (!mejor || pts < mejor.pts) { mejor = { s: sa, e: e, L: L, n: n, pts: pts }; }
        }
        cand.forEach(function (sa) { probar(sa, { x: Math.min(Math.max(sa.x, O.x), O.r), y: Math.min(Math.max(sa.y, O.y), O.b) }); });
        if (!mejor) {
            /* Respaldo: el punto más cercano del aro queda detrás de Ludo (p. ej. el aviso del código con Ludo corrido a su
               izquierda, A41). Se prueban otros puntos de los bordes superior e izquierdo del aro. */
            var fins = [];
            for (x = O.x; x <= O.r; x += paso) { fins.push({ x: x, y: O.y }); }
            for (y = O.y; y <= O.b; y += paso) { fins.push({ x: O.x, y: y }); }
            cand.forEach(function (sa) { if (sa.lado === 'derecha' || sa.lado === 'arriba') { fins.forEach(function (e) { probar(sa, e); }); } });
        }
        puntero.textContent = '';
        var hueco = Math.max(O.x - G.r, G.x - O.r, O.y - G.b, G.y - O.b, 0);
        info.distancia = Math.round(hueco);
        if (!mejor || mejor.L < 24) { puntero.setAttribute('hidden', ''); info.conector = null; info.sinConectorPorCercania = hueco < 24; return; }
        puntero.removeAttribute('hidden');
        var sp = mejor.s, ep = mejor.e, d = 'M' + sp.x.toFixed(1) + ' ' + sp.y.toFixed(1) + 'L' + ep.x.toFixed(1) + ' ' + ep.y.toFixed(1);
        var p1 = s('path', { d: d, stroke: '#023974', 'stroke-width': 7, 'stroke-linecap': 'round', fill: 'none' }, puntero);
        var p2 = s('path', { d: d, stroke: '#ffd23f', 'stroke-width': 3, 'stroke-linecap': 'round', fill: 'none' }, puntero);
        var cc = s('circle', { cx: ep.x.toFixed(1), cy: ep.y.toFixed(1), r: 5, fill: '#ffd23f', stroke: '#023974', 'stroke-width': 2 }, puntero);
        info.conector = { s: [Math.round(sp.x), Math.round(sp.y)], e: [Math.round(ep.x), Math.round(ep.y)], lado: sp.lado, largo: Math.round(mejor.L), cruces: mejor.n };
        if (!puntero.animate) { return; }
        if (reducido()) { puntero.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'linear', fill: 'both' }); return; }
        [p1, p2].forEach(function (pp) {
            pp.setAttribute('stroke-dasharray', (mejor.L + 8).toFixed(1));
            pp.animate([{ strokeDashoffset: mejor.L + 8 }, { strokeDashoffset: 0 }], { duration: 280, delay: 200, easing: 'cubic-bezier(.2, 0, 0, 1)', fill: 'both' });
        });
        cc.style.transformOrigin = ep.x.toFixed(1) + 'px ' + ep.y.toFixed(1) + 'px';
        cc.animate([{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 160, delay: 440, easing: 'cubic-bezier(0, 0, .2, 1)', fill: 'both' });
    }

    /* ---------- foco ---------- */
    function enfocarTitulo() {
        var t = panel.querySelector('#guia-titulo');
        if (t) { try { t.focus({ preventScroll: true }); } catch (e) { t.focus(); } }
    }
    function enfocar(n) {
        if (n && n.isConnected && visible(n) && !n.closest('[inert]')) { try { n.focus({ preventScroll: true }); } catch (e) { n.focus(); } return true; }
        return false;
    }
    function tabulables() {
        var sel = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
        var l = Array.prototype.filter.call(doc.querySelectorAll(sel), function (e) { return visible(e) && !e.closest('[inert]') && e.tabIndex >= 0; });
        if (estado.modo === 'confirma') { l = l.filter(function (e) { return panel.contains(e); }); }
        return l;
    }

    /* ---------- pasos ---------- */
    function interna() { return pagina() === 'add' && new URLSearchParams(global.location.search).get('type') === 'internal'; }
    function indice(id) { for (var i = 0; i < PASOS.length; i++) { if (PASOS[i].id === id) { return i; } } return -1; }
    function vistaActual() {
        var v = ['securitySection', 'confirmationSection', 'formSection'];
        for (var i = 0; i < v.length; i++) { if (visible(doc.getElementById(v[i]))) { return v[i]; } }
        return null;
    }
    function paso(id, opc) {
        opc = opc || {};
        var i = indice(id); if (i < 0) { return; }
        var p = PASOS[i];
        if (p.pagina !== pagina()) {
            /* El paso vive en la otra página: se guarda y se navega (Atrás desde el paso 4, por ejemplo). */
            guardar(id); parar();
            global.location.href = p.pagina === 'accounts' ? 'accounts.html' : 'add-beneficiary.html?type=external&from=accounts';
            return;
        }
        if (p.interna && interna()) { p = con(p, p.interna); p.objetivo = null; }
        estado.modo = 'paso'; estado.paso = i; previo = null;
        parar();
        guardar(PASOS[i].id);
        pintar({ modo: 'paso', progreso: T.paso.replace('{n}', i + 1).replace('{total}', PASOS.length), saltar: true, titulo: p.titulo, texto: p.texto, nota: p.nota,
            figura: p.figura, objetivo: p.objetivo, rango: p.rango, permitidos: p.permitidos, acciones: 'paso', espera: p.espera, n: i + 1, ultimo: i === PASOS.length - 1, velo: true });
        if (!(opc.foco && enfocar(opc.foco))) { enfocarTitulo(); }
    }
    function primerPasoAqui() {
        if (pagina() === 'accounts') { return 'contactos'; }
        var v = vistaActual();
        if (v === 'confirmationSection') { return 'confirmar'; }
        if (v === 'securitySection') { return 'codigoDonde'; }
        return 'banco';
    }
    function iniciar() { if (!pagina()) { return; } paso(primerPasoAqui()); }

    function ayuda(campo) {
        var a = AYUDAS[campo]; if (!a) { return; }
        if (estado.modo === 'confirma' || estado.modo === 'eliminar') { return; }
        previo = estado.modo === 'paso' ? estado.paso : (estado.modo === 'ayuda' ? previo : null);
        estado.modo = 'ayuda'; estado.campo = campo; parar();
        pintar({ modo: 'ayuda', progreso: T.ayudaProgreso, saltar: false, titulo: a.titulo, texto: a.texto, nota: a.nota, objetivo: a.objetivo, permitidos: a.permitidos, acciones: 'entendido', velo: true });
        enfocarTitulo();
    }
    function cerrarAyuda() {
        var a = AYUDAS[estado.campo];
        if (previo != null && previo >= 0) { var id = PASOS[previo].id; previo = null; paso(id); return; }
        aquiEstare(true);
        if (a && a.campo) { enfocar(doc.querySelector(a.campo)); }
    }
    function eliminar() {
        previo = estado.modo === 'paso' ? estado.paso : (estado.modo === 'confirma' && antes ? estado.paso : previo);
        estado.modo = 'eliminar'; parar();
        pintar({ modo: 'eliminar', progreso: T.ayudaProgreso, saltar: false, titulo: ELIMINAR.titulo, texto: ELIMINAR.texto, nota: ELIMINAR.nota, objetivo: ELIMINAR.objetivo, acciones: 'entendido', sinVelo: true });
        enfocarTitulo();
    }
    function finEliminar() {
        if (estado.modo !== 'eliminar' && estado.modo !== 'eliminar-visto') { return; }
        var i = previo; previo = null;
        if (i != null && i >= 0 && PASOS[i].pagina === pagina()) { paso(PASOS[i].id); } else { aquiEstare(); }
    }
    function confirmarSalida() {
        if (estado.modo !== 'paso') { return; }
        var fa = doc.activeElement;
        antes = { contenido: estado.contenido, foco: fa, acc: fa && panel.contains(fa) ? fa.getAttribute('data-acc') : null };
        estado.modo = 'confirma'; parar();
        var c = estado.contenido;
        pintar({ modo: 'confirma', progreso: c.progreso, saltar: false, titulo: T.confirmarTitulo, texto: T.confirmarTexto,
            acciones: 'confirmar', objetivo: c.objetivo, rango: c.rango, velo: true });
        if (!reducido() && panel.animate) {
            var g = panel.querySelector('.guia-globo');
            if (g && g.animate) { g.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: 'cubic-bezier(0, 0, .2, 1)' }); }
        }
        panel.classList.remove('cambia');
        var b = panel.querySelector('[data-acc="seguir"]'); if (b) { b.focus(); }
    }
    function seguir() {
        var f = antes && antes.foco, acc = antes && antes.acc; antes = null;
        if (estado.paso < 0) { return; }
        paso(PASOS[estado.paso].id, { foco: f });
        /* El globo se vuelve a pintar: si el foco estaba en uno de sus botones, vuelve al botón equivalente. */
        if (acc) { enfocar(panel.querySelector('[data-acc="' + acc + '"]')); }
    }
    function aquiEstare(sinFoco) {
        if (estado.scroll0 != null) { global.scrollTo({ top: estado.scroll0, behavior: 'instant' }); }
        estado.scroll0 = null; reserva.style.setProperty('--g-reserva', '0px');
        estado.modo = 'aqui'; estado.paso = -1; previo = null; antes = null; parar();
        foco.className = 'guia-foco'; puntero.setAttribute('hidden', ''); puntero.textContent = '';
        guardar(null); liberar(); rincon.inert = false;
        pintar({ modo: 'aqui', solo: true, texto: T.aquiEstare, acciones: null });
        if (!sinFoco) { enfocar(rincon); }
        temporizadorAqui = global.setTimeout(function () { if (estado.modo === 'aqui') { cerrar(); } }, AQUI_MS);
    }
    function cerrar() {
        global.clearTimeout(temporizadorAqui); temporizadorAqui = 0;
        estado.scroll0 = null; reserva.style.setProperty('--g-reserva', '0px');
        panel.setAttribute('hidden', ''); panel.textContent = ''; foco.className = 'guia-foco'; puntero.setAttribute('hidden', '');
        rincon.setAttribute('aria-expanded', 'false'); rincon.inert = false;
        estado.modo = 'cerrado'; estado.contenido = null; parar(); liberar();
    }

    /* ---------- ayuda auditiva: voz del navegador (Web Speech API, es-419, 0,85×). Nunca suena sola. ---------- */
    var voz = null;
    function vozEs() {
        try {
            var vs = global.speechSynthesis.getVoices() || [];
            var pref = ['es-419', 'es-US', 'es-MX', 'es-EC', 'es-CO', 'es-PE', 'es-AR', 'es-CL', 'es-ES'];
            for (var i = 0; i < pref.length; i++) {
                for (var j = 0; j < vs.length; j++) { if ((vs[j].lang || '').replace('_', '-').toLowerCase() === pref[i].toLowerCase()) { return vs[j]; } }
            }
            for (var k = 0; k < vs.length; k++) { if (/^es/i.test(vs[k].lang || '')) { return vs[k]; } }
        } catch (e) { /* sin voces */ }
        return null;
    }
    function refrescarAudio() { var b = panel.querySelector('.guia-audio'); if (b) { pintarAudio(b); } }
    function parar() {
        var habia = estado.audio !== 'listo';
        estado.audio = 'listo'; estado.ciclos = 0;
        if (voz) { voz.onend = null; voz.onerror = null; voz = null; }
        if (habia && hayVoz()) { try { global.speechSynthesis.cancel(); } catch (e) { /* nada */ } }
        refrescarAudio();
    }
    function audio(nuevo) {
        var c = estado.contenido;
        if (!c || !hayVoz()) { return; }
        var sintesis = global.speechSynthesis;
        if (nuevo === 'sonando' && estado.audio === 'listo') {
            try {
                var texto = guion(c);
                var u = new global.SpeechSynthesisUtterance(texto);
                u.lang = 'es-419'; u.rate = 0.85;
                var vv = vozEs(); if (vv) { u.voice = vv; }
                u.onend = function () { if (voz === u) { voz = null; estado.audio = 'listo'; estado.ciclos = 0; refrescarAudio(); } };
                u.onerror = u.onend;
                voz = u;
                /* ~14 caracteres por segundo a 1×; las barras se mueven un número finito de ciclos de 600 ms. */
                estado.ciclos = Math.max(2, Math.ceil(texto.length / (14 * 0.85) / 0.6));
                sintesis.cancel();
                sintesis.speak(u);
            } catch (e) { estado.audio = 'listo'; refrescarAudio(); return; }
        } else if (nuevo === 'pausado' && estado.audio === 'sonando') {
            try { sintesis.pause(); } catch (e) { /* nada */ }
        } else if (nuevo === 'sonando' && estado.audio === 'pausado') {
            try { sintesis.resume(); } catch (e) { /* nada */ }
        } else if (nuevo === 'listo') { parar(); return; } else { return; }
        estado.audio = nuevo; refrescarAudio();
    }

    /* ---------- eventos ---------- */
    panel.addEventListener('click', function (ev) {
        var b = ev.target.closest('button'); if (!b || !panel.contains(b)) { return; }
        var a = b.getAttribute('data-acc');
        if (a === 'audio') { audio(estado.audio === 'sonando' ? 'pausado' : 'sonando'); return; }
        if (a === 'siguiente') { if (estado.paso >= PASOS.length - 1) { aquiEstare(); } else { paso(PASOS[estado.paso + 1].id); } }
        else if (a === 'atras') { if (estado.paso > 0) { paso(PASOS[estado.paso - 1].id); } }
        else if (a === 'saltar') { confirmarSalida(); }
        else if (a === 'seguir') { seguir(); }
        else if (a === 'salir') { aquiEstare(); }
        else if (a === 'entendido') {
            if (estado.modo === 'ayuda') { cerrarAyuda(); }
            else if (estado.modo === 'eliminar') {
                estado.modo = 'eliminar-visto'; parar();
                panel.setAttribute('hidden', ''); puntero.setAttribute('hidden', '');
                enfocar(doc.getElementById('exitModalClose'));
            }
        }
    });
    rincon.addEventListener('click', function () {
        if (estado.modo === 'paso') { confirmarSalida(); }
        else if (estado.modo === 'confirma') { return; }
        else if (estado.modo === 'ayuda') { cerrarAyuda(); }
        else { iniciar(); }
    });
    doc.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') {
            if (estado.modo === 'paso') { e.preventDefault(); e.stopPropagation(); confirmarSalida(); }
            else if (estado.modo === 'confirma') { e.preventDefault(); e.stopPropagation(); seguir(); }
            else if (estado.modo === 'ayuda') { e.preventDefault(); e.stopPropagation(); cerrarAyuda(); }
            return;
        }
        if (e.key === 'Tab' && (enCurso() || estado.modo === 'eliminar')) {
            var l = tabulables(); if (!l.length) { return; }
            var act = doc.activeElement, i = l.indexOf(act);
            if (i < 0) {
                /* El foco está en algo no tabulable (p. ej. el título del paso): sigue el orden del documento, con vuelta. */
                var k = 0;
                while (k < l.length && act && (act.compareDocumentPosition(l[k]) & global.Node.DOCUMENT_POSITION_PRECEDING)) { k++; }
                e.preventDefault();
                (e.shiftKey ? (l[k - 1] || l[l.length - 1]) : (l[k] || l[0])).focus();
            }
            else if (e.shiftKey && i === 0) { e.preventDefault(); l[l.length - 1].focus(); }
            else if (!e.shiftKey && i === l.length - 1) { e.preventDefault(); l[0].focus(); }
        }
    }, true);
    /* Con la pregunta abierta, el foco no sale de ella aunque un script lo mueva. */
    doc.addEventListener('focusin', function (e) {
        if (estado.modo === 'confirma' && !panel.contains(e.target)) { var b = panel.querySelector('[data-acc="seguir"]'); if (b) { b.focus(); } }
    });

    /* HU-T05: 3 veces seguidas el mismo error de un campo. */
    var cuenta = { campo: null, n: 0 };
    function vigilarErrores(id) {
        var n = doc.getElementById(id); if (!n || !global.MutationObserver) { return; }
        new global.MutationObserver(function () {
            var t = (n.textContent || '').trim(); if (!t) { return; }
            var campo = null;
            ERRORES.forEach(function (x) { if (!campo && x[0].test(t)) { campo = x[1]; } });
            if (!campo) { return; }
            cuenta = cuenta.campo === campo ? { campo: campo, n: cuenta.n + 1 } : { campo: campo, n: 1 };
            if (cuenta.n >= 3) { cuenta = { campo: null, n: 0 }; ayuda(campo); }
        }).observe(n, { childList: true, characterData: true, subtree: true });
    }
    /* CA4 (decisión 5 de Daniel): el aviso solo aparece si la guía está en curso. */
    function vigilarEliminar() {
        var m = doc.getElementById('deleteConfirmationModal'); if (!m || !global.MutationObserver) { return; }
        new global.MutationObserver(function () {
            if (m.classList.contains('active')) { if (enCurso()) { eliminar(); } }
            else { finEliminar(); }
        }).observe(m, { attributes: true, attributeFilter: ['class'] });
    }
    function vigilarModales() {
        MODALES_PAGINA.forEach(function (sel) {
            var m = resolver(sel); if (!m || !global.MutationObserver) { return; }
            new global.MutationObserver(function () { if (visible(m) && enCurso()) { aquiEstare(true); } })
                .observe(m, { attributes: true, attributeFilter: ['style', 'class'] });
        });
    }
    /* La guía sigue sola cuando cambia la vista (pasos 3, 9 y 10) y nunca deja un paso sin su vista. */
    function seguirSiToca() {
        if (pagina() !== 'add') { return; }
        if (visible(doc.getElementById('successSection'))) { if (enCurso()) { aquiEstare(true); } return; }
        var v = vistaActual(); if (!v) { return; }
        if (estado.modo === 'paso') {
            var p = PASOS[estado.paso];
            if (p.vista === v) { return; }
            if (p.id === 'opcionales' && v === 'confirmationSection') { paso('confirmar'); }
            else if (p.id === 'confirmar' && v === 'securitySection') { paso('codigoDonde'); }
            else if (p.id === 'confirmar' && v === 'formSection') { paso('numero'); }
            else { paso(v === 'confirmationSection' ? 'confirmar' : (v === 'securitySection' ? 'codigoDonde' : 'banco')); }
            return;
        }
        if (estado.modo === 'cerrado' || estado.modo === 'aqui') {
            var ult = leer(); if (!ult) { return; }
            var i = indice(ult); if (i < 0) { guardar(null); return; }
            if (ult === 'agregar') { paso(v === 'formSection' ? 'banco' : primerPasoAqui()); }
            else if (PASOS[i].pagina === 'add') { paso(PASOS[i].vista === v ? ult : primerPasoAqui()); }
            else { guardar(null); }
        }
    }
    function reanudarCuentas() {
        var ult = leer(); if (!ult) { return; }
        var i = indice(ult);
        if (i >= 0 && PASOS[i].pagina === 'accounts') { paso(ult); } else { guardar(null); }
    }

    var pendiente = 0;
    function programar() {
        if (pendiente) { return; }
        pendiente = global.requestAnimationFrame(function () {
            pendiente = 0;
            if (estado.contenido && !panel.hasAttribute('hidden')) { colocar(estado.contenido); } else { ubicarEsquina(); }
        });
    }
    function montar() {
        if (!pagina() || doc.getElementById('guia-raiz')) { return; }
        doc.documentElement.appendChild(raiz);
        ubicarEsquina();
        if (global.MutationObserver) {
            ['formSection', 'confirmationSection', 'securitySection', 'successSection'].forEach(function (id) {
                var n = doc.getElementById(id);
                if (n) { new global.MutationObserver(function () { global.setTimeout(seguirSiToca, 50); }).observe(n, { attributes: true, attributeFilter: ['style'] }); }
            });
            var av = null;
            var mo = new global.MutationObserver(function () {
                var n = doc.querySelector('.email-notification');
                if (n && n !== av) { av = n; mo.observe(n, { attributes: true, attributeFilter: ['style', 'class'] }); }
                programar();
            });
            mo.observe(doc.body, { childList: true });
            var n0 = doc.querySelector('.email-notification');
            if (n0) { av = n0; mo.observe(n0, { attributes: true, attributeFilter: ['style', 'class'] }); }
        }
        vigilarErrores('errorMessage'); vigilarErrores('securityErrorMessage'); vigilarEliminar(); vigilarModales();
        global.addEventListener('resize', programar);
        if (global.visualViewport) { global.visualViewport.addEventListener('resize', programar); }
        if (hayVoz()) { try { global.speechSynthesis.getVoices(); } catch (e) { /* nada */ } }
        global.addEventListener('pagehide', function () { parar(); });
        if (pagina() === 'add') { global.setTimeout(seguirSiToca, 300); } else { global.setTimeout(reanudarCuentas, 300); }
    }
    if (doc.readyState === 'loading') { doc.addEventListener('DOMContentLoaded', montar); } else { montar(); }

    global.GuiaContactos = {
        iniciar: iniciar, paso: paso, ayuda: ayuda, confirmarSalida: confirmarSalida, aquiEstare: aquiEstare, cerrar: cerrar, audio: audio,
        recolocar: function () { if (estado.contenido) { colocar(estado.contenido); } },
        estado: function () { return { modo: estado.modo, paso: estado.paso >= 0 ? PASOS[estado.paso].id : null, n: estado.paso + 1, audio: estado.audio, ciclos: estado.ciclos || 0 }; },
        info: function () { return estado.info; },
        pasos: function () { return PASOS.map(function (p) { return p.id; }); },
        PASOS: PASOS, AYUDAS: AYUDAS, ELIMINAR: ELIMINAR, T: T, FIGURA_ALT: FIGURA_ALT, guion: guion
    };
})(window);
