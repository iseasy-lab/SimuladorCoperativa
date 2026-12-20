/**
 * Guía de Ludo en la pantalla de Movimientos (transactions.html), motor unificado con la tarjeta de HU-G02
 * (Zip #1, 19 dic 2026). Flujo «Cómo revisar sus movimientos».
 * La primera vez la guía empieza sola; después Ludo queda en la esquina con «Ver la guía».
 * Todos los textos son fijos; no se lee ningún dato del cliente.
 */
(function () {
    'use strict';

    if (!window.GuiaBuho) { return; }

    var PASOS = [
        {
            selector: '.account-details',
            titulo: 'Qué está viendo',
            texto: 'En la parte de arriba se indica la cuenta, el tipo de movimiento y las fechas «Desde» y «Hasta» ' +
                'de la búsqueda que se muestra en este momento. Así sabe a qué periodo corresponde la lista.',
            ejemplo: 'Por ejemplo: «Desde» 01/08/2025 y «Hasta» 23/08/2025 (son fechas ficticias).'
        },
        {
            selector: '#filterBtn',
            titulo: 'Buscar por fechas',
            texto: 'Si quiere ver movimientos de otro periodo, pulse el botón «Filtrar». Se abrirá una ventana donde ' +
                'puede elegir la cuenta, el tipo de movimiento y las fechas «Desde» y «Hasta». Después pulse ' +
                '«Consultar» para ver el resultado.',
            ejemplo: 'Por ejemplo: para revisar lo que pagó el mes pasado, elija el primer y el último día de ese mes.'
        },
        {
            selector: '.transactions-table table',
            titulo: 'Cómo leer la tabla',
            texto: 'Cada fila de la tabla es un movimiento. «Fecha» es el día en que ocurrió; «Tipo» indica qué clase ' +
                'de movimiento fue; «Concepto» explica para qué fue; «Monto» es la cantidad de dinero; y «Saldo» es ' +
                'cuánto le quedó en la cuenta después de ese movimiento.',
            ejemplo: 'Por ejemplo: una fila puede decir «Pago de luz», con un monto de -$25,40 (es un dato ficticio).'
        },
        {
            selector: '.transactions-table thead th:nth-child(6)',
            tambien: ['.transactions-table table'],
            titulo: 'El monto y su color',
            texto: 'En la columna «Monto» el color le dice si el dinero salió o entró. Si el monto está en color rojo ' +
                'y con el signo menos (−), es dinero que salió de su cuenta. Si el monto está en color verde ' +
                'y con el signo más (+), es dinero que ingresó a su cuenta.',
            ejemplo: 'Por ejemplo: «-$25,40» en rojo puede ser el pago de la luz (salió dinero), y «+$420,00» en verde ' +
                'puede ser el depósito de su pensión (ingresó dinero). Son montos ficticios.'
        },
        {
            selector: '.transactions-table thead th:nth-child(3)',
            titulo: 'Entró o salió dinero',
            texto: 'En la columna «Tipo», una «Nota de crédito» significa que ingresó dinero a su cuenta, y una ' +
                '«Nota de débito» significa que salió dinero de su cuenta.',
            ejemplo: 'Por ejemplo: si le depositan su pensión es una nota de crédito; si paga el agua, es una nota de débito.'
        },
        {
            selector: '#downloadPdf',
            titulo: 'Guardar la lista',
            texto: 'Con el botón «Descargar» puede guardar estos movimientos en un archivo PDF, para revisarlos ' +
                'después o imprimirlos.',
            ejemplo: 'Por ejemplo: puede descargar los movimientos del mes para llevarlos impresos al banco.'
        },
        {
            selector: '#btnRegresar',
            titulo: 'Volver al inicio',
            texto: 'Cuando termine de revisar sus movimientos, pulse el botón «Regresar» para volver a la pantalla ' +
                'de inicio.',
            ejemplo: 'Por ejemplo: después de revisar el pago de la luz, pulse «Regresar» para ver otra vez su saldo.'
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
        unificada: true,
        flujo: 'Cómo revisar sus movimientos',
        usuario: nombreDeUsuario(),
        buho: '../assets/guia/buho-ludolab.png',
        ludo: '../assets/ludo/',
        margenSuperior: 110,
        asistente: { mensaje: 'Estaré aquí para ayudarle' },
        pasos: PASOS
    });

    function empezar() {
        guia.listo.then(function () {
            if (guia.yaVista()) { guia.mostrarAsistente({ vuelo: false }); } else { guia.iniciar(); }
        });
    }

    function arrancar() {
        var autenticado = false;
        try { autenticado = localStorage.getItem('isAuthenticated') === 'true'; } catch (e) { autenticado = false; }
        if (!autenticado) { return; }
        window.setTimeout(empezar, 700);
    }

    window.guiaBuhoMovimientos = guia;

    if (document.readyState === 'complete') { arrancar(); } else { window.addEventListener('load', arrancar); }
})();
