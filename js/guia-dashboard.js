/**
 * Guía de Ludo en la pantalla principal (Posición consolidada), HU-G04 «Ver el saldo y los movimientos
 * de una cuenta» (primera parte; la segunda está en js/guia-movimientos.js).
 * Sigue el patrón del inicio de sesión (HU-G01):
 *   1. La primera vez que el cliente entra a esta pantalla, la guía empieza sola (sin la pregunta
 *      «¿Primera vez? Le ayudo», que solo va en el login) y sin la intro del logo (HU-T07).
 *   2. Si ya la vio, completó o saltó, Ludo aparece directo en la esquina.
 *   3. Al terminar o saltar, Ludo vuela a la esquina y queda como asistente («Ver la guía», HU-T06).
 *
 * Usa GuiaBuho (js/guia-buho.js) en modo modal: el fondo se oscurece y solo queda resaltada la parte
 * que se explica. Todos los textos son fijos; no se lee ningún dato del cliente.
 */
(function () {
    'use strict';

    if (!window.GuiaBuho) { return; }

    var PASOS = [
        {
            titulo: '¡Le doy la bienvenida!',
            texto: 'Le muestro dónde ver su saldo y sus movimientos. Recuerde que esto es un simulador: ' +
                'los datos y el dinero no son reales.',
            posicion: 'centro'
        },
        {
            selector: '.sidebar-menu',
            titulo: 'Menú principal',
            texto: 'Aquí están las operaciones: transferencias, pagos, cuentas y servicios. Pulse una para entrar.',
            posicion: 'derecha'
        },
        {
            selector: '#accountsContainer',
            titulo: 'Sus cuentas',
            texto: 'Cada recuadro es una de sus cuentas. Pulse una para ver sus datos y sus últimos movimientos.',
            posicion: 'abajo'
        },
        {
            selector: '.account-info-panel',
            titulo: 'Su saldo',
            texto: 'El «Saldo Disponible» es el dinero que puede usar ahora. El «Saldo Contable» incluye ' +
                'además el dinero que todavía se está procesando, por eso a veces es distinto.',
            ejemplo: 'Por ejemplo: si le depositan un cheque, primero sube el saldo contable y luego el disponible.',
            posicion: 'derecha'
        },
        {
            selector: '.transactions',
            titulo: 'Últimos movimientos',
            texto: 'Aquí ve lo último que entró o salió de su cuenta. Pulse «Ver todas» para buscar ' +
                'todos sus movimientos por fechas.',
            posicion: 'abajo'
        },
        {
            selector: '.user-profile',
            titulo: 'Salir con seguridad',
            texto: 'Aquí aparece su nombre. Cuando termine, pulse el botón de la flecha para cerrar su sesión ' +
                'y mantener su cuenta protegida.',
            posicion: 'abajo'
        }
    ];

    function nombreDeUsuario() {
        try {
            var usuario = JSON.parse(localStorage.getItem('currentUser'));
            return (usuario && usuario.name) ? String(usuario.name) : '';
        } catch (e) {
            return '';
        }
    }

    var guia = window.GuiaBuho.crear({
        id: 'dashboard',
        usuario: nombreDeUsuario(),          // la clave guarda un resumen SHA-256, nunca el nombre
        buho: '../assets/guia/buho-ludolab.png',
        ludo: '../assets/ludo/',
        margenSuperior: 110,                 // altura aproximada del encabezado fijo
        asistente: true,
        textos: {
            anuncioFin: 'Terminó la guía.',
            anuncioSalto: 'Salió de la guía.'
        },
        pasos: PASOS
    });

    // El indicador «¿Primera vez? Le ayudo» solo sale en el inicio de sesión. Aquí la guía empieza
    // sola la primera vez que el cliente entra a la pantalla; después Ludo queda en la esquina.
    function empezar() {
        guia.listo.then(function () {
            if (guia.yaVista()) {
                guia.mostrarAsistente({ vuelo: false });
            } else {
                guia.iniciar();
            }
        });
    }

    function arrancar() {
        // Si la sesión no es válida, dashboard.js lleva al login: no se muestra nada.
        var autenticado = false;
        try { autenticado = !!localStorage.getItem('isAuthenticated'); } catch (e) { autenticado = false; }
        if (!autenticado) { return; }
        window.setTimeout(empezar, 700);
    }

    window.guiaBuhoDashboard = guia;  // útil para pruebas: guiaBuhoDashboard.reiniciar()

    if (document.readyState === 'complete') {
        arrancar();
    } else {
        window.addEventListener('load', arrancar);
    }
})();
