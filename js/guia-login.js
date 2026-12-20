/**
 * Guía de Ludo en el inicio de sesión (HU-G01), motor unificado con la tarjeta de HU-G02 (Zip #1, 19 dic 2026).
 * Flujo «Cómo iniciar sesión». Guía por pantalla, no interactiva: Anterior / Siguiente / Salir, Escuchar.
 * Seguimiento contextual: al abrir «Ver la guía» salta al primer campo pendiente; «¿Necesita ayuda?» sale
 * al instante si un campo queda con error (.error de js/login.js) o tras 12 s quieto en un campo vacío.
 *
 * La parte de validar el código ocurre en pages/twofactor.html, que no carga la guía: aquí se explica
 * ANTES, en el paso del botón «Iniciar Sesión», qué pasará después (código por correo o SMS).
 * Privacidad: la guía solo mira si un campo está vacío o tiene .error. Textos fijos y ficticios.
 */
(function () {
    'use strict';

    if (!window.GuiaBuho) { return; }

    var PASOS = [
        {
            selector: '#username',
            campo: '#username',
            titulo: 'Su usuario',
            texto: 'Busque el recuadro que dice «Usuario», debajo del título «Iniciar sesión». Pulse dentro del ' +
                'recuadro y escriba su nombre de usuario con el teclado. Su usuario es el nombre que usted eligió ' +
                'para entrar al simulador; no es su contraseña.',
            ejemplo: 'Por ejemplo: rosa.martinez (es un dato ficticio, solo para practicar).',
            ayuda: 'Parece que falta escribir su usuario. Ludo puede explicarle este paso con calma.'
        },
        {
            selector: '.password-field',
            campo: '#password',
            titulo: 'Su contraseña',
            texto: 'Debajo está el recuadro «Contraseña». Pulse dentro y escriba su clave secreta. Mientras escribe, ' +
                'verá puntos en lugar de las letras, para que nadie más pueda leerla. Si quiere revisar lo que ' +
                'escribió, pulse el ícono del ojo que está a la derecha del recuadro; púlselo otra vez para ocultarla.',
            ejemplo: 'Por ejemplo: Rosa2026* (es una clave ficticia). Ludo nunca lee ni guarda su contraseña.',
            ayuda: 'Parece que falta escribir su contraseña. Ludo puede explicarle este paso con calma.'
        },
        {
            selector: '#loginForm .btn-primary',
            botonFinal: true,
            titulo: 'Pulse «Iniciar Sesión»',
            texto: 'Cuando haya escrito su usuario y su contraseña, pulse el botón azul «Iniciar Sesión». ' +
                'Si algún recuadro quedó vacío, debajo de él aparecerá el aviso «Este campo es requerido»: ' +
                'escriba lo que falta y vuelva a pulsar el botón. Después, el simulador le pedirá un código de ' +
                'seguridad de 6 números para confirmar que es usted quien entra. Ese código llega a su correo ' +
                'electrónico o por mensaje de texto (SMS) a su celular. En la siguiente pantalla, escriba el código ' +
                'en los seis recuadros y pulse el botón «Validar».',
            ejemplo: 'Por ejemplo: si el código que recibe es 482915 (es un código ficticio), escriba un número en cada recuadro.',
            nota: {
                tipo: 'importante',
                texto: 'Nunca comparta ese código con nadie, ni por teléfono, ni por mensaje, ni por correo, ' +
                    'aunque le digan que llaman del banco. El banco nunca se lo pedirá.'
            }
        },
        {
            selector: 'a[href="pages/passwrd-recovery.html"]',
            titulo: 'Si olvidó su contraseña',
            texto: 'Si no recuerda su contraseña, pulse el enlace «¿Olvidaste tu contraseña?/Recuperar», que está ' +
                'debajo del recuadro de la contraseña. Allí el simulador le indicará los pasos para crear una nueva.',
            ejemplo: 'Por ejemplo: si intenta entrar y no recuerda su clave, use este enlace en lugar de probar muchas veces.'
        },
        {
            selector: '.transfer-type-selector .transfer-option:first-child',
            titulo: 'Activar usuario',
            texto: 'Si es la primera vez que entra a la banca digital y todavía no tiene usuario ni contraseña, ' +
                'pulse el recuadro «Activar usuario», que está debajo del botón azul. El simulador le llevará ' +
                'a una pantalla donde podrá ingresar sus datos y crear su clave de acceso paso a paso.',
            ejemplo: 'Por ejemplo: si hoy va a usar el simulador por primera vez, pulse «Activar usuario» en lugar de intentar iniciar sesión (es un ejemplo para practicar).'
        },
        {
            selector: '.transfer-type-selector .transfer-option:last-child',
            titulo: 'Desbloquear usuario',
            texto: 'Si escribió mal su contraseña varias veces seguidas y el sistema bloqueó su acceso por seguridad, ' +
                'pulse el recuadro «Desbloquear usuario», a la derecha de «Activar usuario». Allí podrá verificar ' +
                'su identidad y volver a habilitar su cuenta sin perder sus datos.',
            ejemplo: 'Por ejemplo: si intentó entrar tres veces con una clave equivocada y ya no le deja ingresar, pulse «Desbloquear usuario» (es un ejemplo para practicar).'
        }
    ];

    var guia = window.GuiaBuho.crear({
        id: 'login',
        unificada: true,
        flujo: 'Cómo iniciar sesión',
        modo: 'no-bloqueante',
        buho: 'assets/guia/buho-ludolab.png',
        ludo: 'assets/ludo/',
        logoBase: 'assets/guia/',
        caja: '.login-box',
        asistente: { mensaje: 'Estaré aquí para ayudarle' },
        pasos: PASOS
    });

    function alResponderAviso(respuesta) {
        if (respuesta === 'si') {
            guia.mostrarIntro().then(function () { guia.iniciar(); });
        } else if (respuesta === 'no') {
            guia.guardarEstado('declinada');
            guia.mostrarAsistente({ vuelo: false, enfocar: true, mensaje: true });
        }
    }

    function preguntar() {
        guia.listo.then(function () {
            if (guia.yaVista()) {
                guia.mostrarAsistente({ vuelo: false });
                return;
            }
            guia.mostrarIndicador({ alResponder: alResponderAviso });
        });
    }

    window.guiaBuhoLogin = { guia: guia };

    function enganchar() { window.setTimeout(preguntar, 600); }
    if (document.readyState === 'complete') { enganchar(); } else { window.addEventListener('load', enganchar); }
})();
