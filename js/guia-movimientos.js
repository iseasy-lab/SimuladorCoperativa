/**
 * Guía de Ludo en la pantalla de Movimientos (transactions.html), HU-G04 «Ver el saldo y los movimientos
 * de una cuenta» (segunda parte; la primera está en js/guia-dashboard.js).
 * La primera vez que el cliente entra a esta pantalla, la guía empieza sola; al terminar o saltarla,
 * Ludo queda en la esquina como asistente («Ver la guía»).
 *
 * Criterios que cubre: CA2 (nota de crédito y de débito) y CA3 (columnas Fecha, Concepto, Monto y Saldo).
 * Todos los textos son fijos; no se lee ningún dato del cliente.
 */
(function () {
    'use strict';

    if (!window.GuiaBuho) { return; }

    var PASOS = [
        {
            selector: '.account-details',
            titulo: 'Qué está viendo',
            texto: 'Aquí ve la cuenta, el tipo de movimiento y las fechas de la búsqueda que se muestra ahora.',
            posicion: 'derecha'
        },
        {
            selector: '#filterBtn',
            titulo: 'Buscar por fechas',
            texto: 'Pulse «Filtrar» para elegir la cuenta, el tipo de movimiento y las fechas «Desde» y «Hasta». ' +
                'También puede usar los atajos: Hoy, Ayer o Mes anterior. Luego pulse «Consultar».',
            posicion: 'derecha'
        },
        {
            selector: '.transactions-table table',
            titulo: 'Cómo leer la tabla',
            texto: '«Fecha» es el día del movimiento; «Concepto», para qué fue; «Monto», cuánto dinero; ' +
                'y «Saldo», cuánto le quedó en la cuenta después.',
            posicion: 'izquierda'
        },
        {
            selector: '.transactions-table thead th:nth-child(3)',
            titulo: 'Entró o salió dinero',
            texto: 'En «Tipo», una «Nota de crédito» significa que entró dinero a su cuenta. ' +
                'Una «Nota de débito» significa que salió dinero.',
            ejemplo: 'Por ejemplo: si le pagan su sueldo es una nota de crédito; si paga la luz, una nota de débito.',
            posicion: 'abajo'
        },
        {
            selector: '#downloadPdf',
            titulo: 'Guardar la lista',
            texto: 'Con «Descargar» guarda estos movimientos en un archivo PDF para revisarlos o imprimirlos.',
            posicion: 'derecha'
        },
        {
            selector: '#btnRegresar',
            titulo: 'Volver',
            texto: 'Pulse «Regresar» para volver a la pantalla principal.',
            posicion: 'arriba'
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
        id: 'movimientos',
        usuario: nombreDeUsuario(),          // la clave guarda un resumen SHA-256, nunca el nombre
        buho: '../assets/guia/buho-ludolab.png',
        ludo: '../assets/ludo/',
        margenSuperior: 110,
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
        var autenticado = false;
        try { autenticado = localStorage.getItem('isAuthenticated') === 'true'; } catch (e) { autenticado = false; }
        if (!autenticado) { return; }
        window.setTimeout(empezar, 700);
    }

    window.guiaBuhoMovimientos = guia;  // útil para pruebas: guiaBuhoMovimientos.reiniciar()

    if (document.readyState === 'complete') {
        arrancar();
    } else {
        window.addEventListener('load', arrancar);
    }
})();
