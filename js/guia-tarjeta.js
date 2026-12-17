/**
 * Guía de Ludo para registrar una tarjeta de crédito, HU-G05.
 * Se carga en dos pantallas:
 *   - cards-pay.html: si el cliente no tiene tarjetas, Ludo señala «Agregar nueva tarjeta» (una vez por sesión).
 *   - add-beneficiary.html?type=card: la primera vez, la guía empieza sola y explica el formulario campo por
 *     campo. Si el cliente la termina, Ludo lo acompaña también al revisar los datos (CA4) y al escribir
 *     el código de seguridad. Si el número no tiene 16 dígitos, Ludo explica el mensaje de error (CA2).
 * La misma página add-beneficiary.html sirve para registrar contactos (HU-G02): esta guía solo actúa
 * cuando la dirección dice type=card.
 *
 * Privacidad: nunca se lee lo que el cliente escribe. El error se detecta por el mensaje que ya muestra
 * el simulador. Todos los textos y ejemplos son fijos y ficticios.
 */
(function () {
    'use strict';

    if (!window.GuiaBuho) { return; }

    var enPago = /cards-pay\.html/.test(window.location.pathname);
    var enRegistro = /add-beneficiary\.html/.test(window.location.pathname) &&
        new URLSearchParams(window.location.search).get('type') === 'card';
    if (!enPago && !enRegistro) { return; }

    var PASOS = [
        {
            titulo: 'Registrar su tarjeta',
            texto: 'Le explico cómo registrar su tarjeta de crédito para poder pagarla desde el simulador. ' +
                'Recuerde: nunca use los datos de una tarjeta real.',
            posicion: 'centro'
        },
        {
            selector: '#bankSection',
            titulo: 'El banco de su tarjeta',
            texto: 'Elija el banco que le dio la tarjeta. Su nombre aparece impreso en la tarjeta.',
            posicion: 'derecha'
        },
        {
            selector: '.form-group:has(#accountNumber)',
            titulo: 'Número de la tarjeta',
            texto: 'Escriba los 16 números que están al frente de la tarjeta. Al completarlos, aparece el logo de la tarjeta.',
            ejemplo: 'Por ejemplo: 1234-5678-9012-3456 (es un número ficticio).',
            posicion: 'derecha'
        },
        {
            selector: '.form-group:has(#beneficiaryName)',
            titulo: 'Nombre del titular',
            texto: 'Escriba el nombre de la persona dueña de la tarjeta, tal como aparece en ella.',
            ejemplo: 'Por ejemplo: ROSA EJEMPLO (es un dato ficticio).',
            posicion: 'derecha'
        },
        {
            selector: '.form-group:has(#identificationNumber)',
            titulo: 'Identificación',
            texto: 'Arriba elija si es cédula, RUC o pasaporte, y aquí escriba el número del titular.',
            posicion: 'izquierda'
        },
        {
            selector: '.form-group:has(#email)',
            titulo: 'Correo y alias (opcionales)',
            texto: 'Puede dejar estos campos vacíos. El alias es un nombre corto para reconocer la tarjeta, como «Mi tarjeta».',
            posicion: 'izquierda'
        },
        {
            selector: '#beneficiaryForm .btn-primary',
            titulo: 'Botón Validar',
            texto: 'Cuando termine, pulse «Validar». Después le mostraré sus datos para que los revise antes de confirmar.',
            posicion: 'arriba'
        }
    ];

    var AYUDA_REVISAR = {
        selector: '#confirmButton',
        progreso: 'Ayuda de Ludo',
        titulo: 'Revise sus datos',
        texto: 'Antes de confirmar, revise que el número, el banco y el nombre estén bien. ' +
            'Si algo está mal, pulse «Cancelar» y corríjalo.',
        posicion: 'arriba'
    };
    var AYUDA_CODIGO = {
        selector: '#securityForm',
        progreso: 'Ayuda de Ludo',
        titulo: 'Código de seguridad',
        texto: 'Escriba el código de 6 números para confirmar el registro. En el simulador el código es de práctica.',
        posicion: 'derecha'
    };
    var AYUDA_16 = {
        selector: '.form-group:has(#accountNumber)',
        progreso: 'Ayuda de Ludo',
        titulo: 'Le ayudo con el número',
        texto: 'El número de la tarjeta debe tener exactamente 16 números. Revise que no falte ni sobre ninguno ' +
            'e inténtelo otra vez, con calma.',
        posicion: 'derecha'
    };
    var AYUDA_AGREGAR = {
        selector: '#addNewCardBtn',
        progreso: 'Ayuda de Ludo',
        titulo: 'Primero registre su tarjeta',
        texto: 'Todavía no tiene tarjetas registradas. Pulse «Agregar nueva tarjeta» y le acompaño a registrarla.',
        posicion: 'derecha'
    };

    function nombreDeUsuario() {
        try {
            var usuario = JSON.parse(localStorage.getItem('currentUser'));
            return (usuario && usuario.name) ? String(usuario.name) : '';
        } catch (e) {
            return '';
        }
    }

    function visible(selector) {
        var nodo = document.querySelector(selector);
        return !!(nodo && nodo.offsetParent !== null);
    }

    function autenticado() {
        try { return !!localStorage.getItem('isAuthenticated'); } catch (e) { return false; }
    }

    /* --- cards-pay.html: aviso «Agregar nueva tarjeta» --- */
    function avisarAgregar() {
        var claveSesion = 'guiaBuho:v1:aviso-agregar-tarjeta';
        try { if (sessionStorage.getItem(claveSesion)) { return; } } catch (e) { /* sin storage: se muestra */ }
        if (!visible('#noCardsView') || !visible('#addNewCardBtn')) { return; }
        var ayudante = window.GuiaBuho.crear({
            id: 'tarjeta-aviso',
            buho: '../assets/guia/buho-ludolab.png',
            ludo: '../assets/ludo/',
            botonReabrir: false,
            pasos: []
        });
        ayudante.mostrarAyuda(AYUDA_AGREGAR);
        try { sessionStorage.setItem(claveSesion, '1'); } catch (e) { /* nada */ }
    }

    /* --- add-beneficiary.html?type=card: guía del formulario --- */
    var acompanar = false;   // true si el cliente terminó la guía en esta visita
    var guia = null;

    function crearGuia() {
        guia = window.GuiaBuho.crear({
            id: 'tarjeta',
            usuario: nombreDeUsuario(),          // la clave guarda un resumen SHA-256, nunca el nombre
            buho: '../assets/guia/buho-ludolab.png',
            ludo: '../assets/ludo/',
            margenSuperior: 110,
            asistente: true,
            textos: { anuncioFin: 'Terminó la guía.', anuncioSalto: 'Salió de la guía.' },
            alCerrar: function (estado) { acompanar = (estado === 'completada'); },
            pasos: PASOS
        });
        window.guiaBuhoTarjeta = guia;   // útil para pruebas: guiaBuhoTarjeta.reiniciar()
    }

    function empezar() {
        guia.listo.then(function () {
            if (guia.yaVista()) {
                guia.mostrarAsistente({ vuelo: false });
            } else {
                guia.iniciar();
            }
        });
    }

    // Vigila qué sección del registro está a la vista (formulario, confirmación o código).
    function vigilarSecciones() {
        var mostradas = {};
        function revisar() {
            if (!acompanar) { return; }
            if (!mostradas.revisar && visible('#confirmationSection')) {
                mostradas.revisar = true;
                window.setTimeout(function () { guia.mostrarAyuda(AYUDA_REVISAR); }, 300);
            }
            if (!mostradas.codigo && visible('#securitySection')) {
                mostradas.codigo = true;
                window.setTimeout(function () { guia.mostrarAyuda(AYUDA_CODIGO); }, 300);
            }
        }
        var secciones = ['confirmationSection', 'securitySection'].map(function (id) { return document.getElementById(id); });
        var observador = new MutationObserver(revisar);
        secciones.forEach(function (s) { if (s) { observador.observe(s, { attributes: true, attributeFilter: ['style', 'class'] }); } });
    }

    // Si el simulador muestra el error de los 16 dígitos, Ludo lo explica (CA2).
    function vigilarError() {
        var mensaje = document.getElementById('errorMessage');
        if (!mensaje) { return; }
        var observador = new MutationObserver(function () {
            if (/16 d[ií]gitos/.test(mensaje.textContent || '') && !guia.estaActiva()) {
                guia.mostrarAyuda(AYUDA_16);
            }
        });
        observador.observe(mensaje, { childList: true, characterData: true, subtree: true });
    }

    function arrancar() {
        if (!autenticado()) { return; }
        if (enPago) {
            window.setTimeout(avisarAgregar, 900);   // espera a que cards-pay.js muestre la vista sin tarjetas
            return;
        }
        crearGuia();
        vigilarSecciones();
        vigilarError();
        window.setTimeout(empezar, 700);
    }

    if (document.readyState === 'complete') {
        arrancar();
    } else {
        window.addEventListener('load', arrancar);
    }
})();
