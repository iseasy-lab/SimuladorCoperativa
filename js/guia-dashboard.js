/**
 * Guía de Ludo en la pantalla principal (Posición consolidada), motor unificado con la tarjeta de HU-G02
 * (Zip #1, 19 dic 2026). Flujo «Cómo revisar su inicio y saldos».
 * La primera vez la guía empieza sola; después Ludo queda en la esquina con «Ver la guía».
 * Todos los textos son fijos; no se lee ningún dato del cliente.
 */
(function () {
    'use strict';

    if (!window.GuiaBuho) { return; }

    var PASOS = [
        {
            titulo: 'Le damos la bienvenida',
            texto: 'Esta es su pantalla de inicio. Aquí puede ver sus cuentas, su saldo y sus últimos movimientos. ' +
                'Recuerde que esto es un simulador para practicar: los datos y el dinero que ve no son reales.',
            ejemplo: 'Por ejemplo: puede aparecer una cuenta de ahorros con un saldo de $1.250,00 (es un dato ficticio).'
        },
        {
            selector: '.sidebar-menu',
            tambien: ['.sidebar-menu a[href="accounts.html"]'],
            titulo: 'Cómo llegar a «Cuentas»',
            texto: 'A la izquierda de la pantalla está el menú principal, con las opciones del simulador. ' +
                'Para ver sus cuentas, busque en ese menú la palabra «Cuentas» y pulse sobre ella. ' +
                'Se abrirá la pantalla de cuentas, donde puede revisar sus cuentas y sus contactos.',
            ejemplo: 'Por ejemplo: si quiere registrar a un familiar para transferirle dinero, entre primero a «Cuentas».'
        },
        {
            selector: '#accountsContainer',
            titulo: 'Sus cuentas',
            texto: 'En esta parte de la pantalla cada recuadro es una de sus cuentas. Pulse un recuadro para ver ' +
                'los datos de esa cuenta y sus últimos movimientos.',
            ejemplo: 'Por ejemplo: si tiene una cuenta de ahorros y una corriente, verá dos recuadros, uno para cada una.'
        },
        {
            selector: '.account-info-panel',
            titulo: 'Su saldo',
            texto: 'El «Saldo Disponible» es el dinero que puede usar en este momento. El «Saldo Contable» es el ' +
                'total de su cuenta, e incluye también el dinero que todavía se está procesando; por eso a veces ' +
                'los dos saldos son distintos.',
            ejemplo: 'Por ejemplo: si le depositan un cheque, primero sube el «Saldo Contable» y, cuando el banco lo confirma, sube el «Saldo Disponible».'
        },
        {
            selector: '.transactions',
            tambien: ['.transactions .ver-todas'],
            titulo: 'Sus últimos movimientos',
            texto: 'Aquí ve lo último que entró o salió de su cuenta. Si quiere buscar movimientos de otras fechas, ' +
                'pulse «Ver todas», arriba a la derecha de esta lista.',
            ejemplo: 'Por ejemplo: el pago de la luz del mes pasado o la pensión que recibió esta semana.'
        },
        {
            selector: '.user-profile',
            tambien: ['#logout'],
            titulo: 'Salir con seguridad',
            texto: 'Arriba a la derecha aparece su nombre. Cuando termine, pulse el botón de la flecha que está ' +
                'junto a su nombre para cerrar su sesión. Así nadie más podrá ver su información, sobre todo si ' +
                'usa una computadora compartida.',
            ejemplo: 'Por ejemplo: al terminar de revisar su saldo en la computadora de un familiar, cierre siempre su sesión.'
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
        unificada: true,
        flujo: 'Cómo revisar su inicio y saldos',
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
        try { autenticado = !!localStorage.getItem('isAuthenticated'); } catch (e) { autenticado = false; }
        if (!autenticado) { return; }
        window.setTimeout(empezar, 700);
    }

    window.guiaBuhoDashboard = guia;

    if (document.readyState === 'complete') { arrancar(); } else { window.addEventListener('load', arrancar); }
})();
