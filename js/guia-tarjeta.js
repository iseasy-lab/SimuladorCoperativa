/**
 * Guía de Ludo · Tarjetas, motor unificado (Zip #2, 19 dic 2026). Reemplaza el formato anterior.
 * Se carga en dos pantallas:
 *   - pages/cards-pay.html: flujo «Cómo gestionar y pagar sus tarjetas».
 *   - pages/add-beneficiary.html?type=card: flujo «Cómo registrar una tarjeta» (guarda estricta type === 'card').
 *
 * Guía individual por pantalla y no interactiva: solo explica, con datos de ejemplo ficticios señalados
 * como ejemplos. No escribe en los campos, no envía formularios y no guarda tarjetas.
 * Seguimiento contextual en el formulario: al abrir la guía salta al primer campo pendiente; el globo
 * «¿Necesita ayuda?» sale al instante ante un error o tras 12 s quieto en un campo vacío.
 * RNF3: solo se superpone y lee el DOM; no cambia la lógica, validaciones ni textos del simulador.
 */
(function () {
    'use strict';

    if (!window.GuiaBuho) { return; }

    var enPago = /cards-pay\.html/.test(window.location.pathname);
    var enRegistro = false;
    try {
        enRegistro = /add-beneficiary\.html/.test(window.location.pathname) &&
            new URLSearchParams(window.location.search).get('type') === 'card';
    } catch (e) { enRegistro = false; }
    if (!enPago && !enRegistro) { return; }

    var PASOS_PAGO = [
        {
            titulo: 'Sus tarjetas',
            texto: 'Esta es la pantalla «Pago de Tarjetas». Aquí usted ve las tarjetas que tiene registradas, ' +
                'registra tarjetas nuevas y paga una tarjeta desde su cuenta. Recuerde que esto es un simulador ' +
                'para practicar: los datos y el dinero que ve no son reales.',
            ejemplo: 'Por ejemplo: pagar cada mes la tarjeta de crédito de su banco.'
        },
        {
            selector: '#noCardsView .no-cards-info',
            titulo: 'Todavía no tiene tarjetas',
            texto: 'Si aún no ha registrado ninguna tarjeta, verá el aviso «No tienes tarjetas registradas». ' +
                'Para poder pagar una tarjeta, primero debe registrarla.',
            ejemplo: 'Por ejemplo: la primera vez que entra a esta pantalla, todavía no hay tarjetas en la lista.'
        },
        {
            selector: '#addNewCardBtn',
            titulo: 'Agregar nueva tarjeta',
            texto: 'Pulse el botón «Agregar nueva tarjeta» para abrir el formulario de registro. Allí escribirá el ' +
                'banco, el número de la tarjeta y el nombre del titular.',
            ejemplo: 'Por ejemplo: registrar la tarjeta que usted paga cada mes.'
        },
        {
            selector: '#hasCardsView .search-section .form-group',
            tambien: ['#toggleSearchVisibility'],
            titulo: 'Buscar una tarjeta',
            texto: 'Si tiene tarjetas registradas, arriba aparece «Buscar tarjeta (Opcional)». Escriba el nombre del ' +
                'titular, el banco, el número o el alias, y la lista mostrará solo las tarjetas que coincidan. ' +
                'El botón del ojo, a la derecha, oculta o muestra lo que usted escribe.',
            ejemplo: 'Por ejemplo: escriba «Tarjeta mi hijo» para encontrar esa tarjeta por su alias (es un ejemplo).',
            nota: { tipo: 'info', texto: 'La búsqueda es opcional: si tiene pocas tarjetas, puede elegirla directamente en la lista.' }
        },
        {
            selector: '#addCardLink',
            titulo: 'Agregar otra tarjeta',
            texto: 'Junto a la búsqueda está el enlace «Agregar nueva tarjeta». Úselo para registrar otra tarjeta ' +
                'cuando ya tiene alguna guardada.',
            ejemplo: 'Por ejemplo: registrar también la tarjeta de un familiar para ayudarle a pagarla.'
        },
        {
            selector: '#cardsGrid',
            titulo: 'Sus tarjetas registradas',
            texto: 'Cada recuadro es una tarjeta registrada. Muestra el banco, el número oculto en parte, el nombre ' +
                'del titular y el alias. Pulse la tarjeta que desea pagar para abrir el formulario de pago.',
            ejemplo: 'Por ejemplo: pulse la tarjeta cuyo alias es «Tarjeta mi hijo» para pagarla (es un ejemplo).'
        },
        {
            selector: '#cardPaymentForm',
            titulo: 'Formulario de pago',
            texto: 'En el formulario de pago elija la «Cuenta Origen» de donde saldrá el dinero, escriba el monto, ' +
                'revise la «Tarjeta de Destino» y, si desea, escriba un «Motivo». Luego pulse el botón para continuar.',
            ejemplo: 'Por ejemplo: pagar $50,00 desde su cuenta de ahorros (es un monto ficticio).',
            nota: { tipo: 'info', texto: 'El «Motivo» es opcional: puede dejarlo vacío.' }
        },
        {
            selector: '#confirmationOverlay .confirmation-content',
            titulo: 'Confirmar el pago',
            texto: 'Antes de pagar verá el resumen: monto, cuenta de origen, tarjeta destino, motivo, comisión y ' +
                'total a debitar. Revíselo con calma. Si algo está mal, pulse «Cerrar»; si todo está bien, pulse «Confirmar».',
            nota: { tipo: 'importante', texto: 'Revise el monto y la tarjeta antes de confirmar.' }
        },
        {
            selector: '#securityOverlay .code-inputs',
            titulo: 'Código de seguridad',
            texto: 'Para confirmar el pago se le pide un código de 6 números, que llega a su correo electrónico o por ' +
                'mensaje de texto (SMS). Escriba un número en cada cuadro y pulse «Validar». Si no le llegó, pulse «Reenviar».',
            nota: { tipo: 'importante', texto: 'Nunca entregue este código a nadie, ni por teléfono.' }
        },
        {
            selector: '.sidebar-menu',
            titulo: 'Ahora inténtelo usted mismo',
            texto: 'A la izquierda está el menú principal, para ir a otras pantallas del simulador. Ya conoce esta ' +
                'pantalla: ahora puede intentarlo usted mismo. Si tiene dudas, pulse a Ludo en la esquina para ver la guía otra vez.'
        }
    ];

    var PASOS_REGISTRO = [
        {
            titulo: 'Registrar una tarjeta',
            texto: 'En este formulario usted registra una tarjeta de crédito para poder pagarla desde el simulador. ' +
                'Ludo le explicará cada campo. La guía solo muestra ejemplos: no escribe datos ni guarda ninguna tarjeta.',
            ejemplo: 'Por ejemplo: registrar la tarjeta que usted paga cada mes.'
        },
        {
            selector: '#bankSection',
            campo: '#bank',
            ayuda: 'Parece que falta elegir el banco de la tarjeta. Ludo puede explicarle este paso con calma.',
            titulo: 'Entidad financiera',
            texto: 'En «Entidad financiera», pulse la lista y elija el banco que le entregó la tarjeta. El nombre del ' +
                'banco suele aparecer impreso en la tarjeta.',
            ejemplo: 'Por ejemplo: elija en la lista el banco que aparece en su tarjeta.'
        },
        {
            selector: '.form-group:has(#accountNumber)',
            campo: '#accountNumber',
            ayuda: 'Parece que falta el número de la tarjeta. Ludo puede explicarle este paso con calma.',
            titulo: 'Número de tarjeta',
            texto: 'En «Número de Tarjeta», escriba los números que están al frente de la tarjeta, sin espacios. ' +
                'Al completarlos, aparece el logo de la tarjeta.',
            ejemplo: 'Por ejemplo: 1234567890123456 (es un número ficticio, solo para practicar).',
            nota: { tipo: 'importante', texto: 'El número debe tener exactamente 16 dígitos. En el simulador nunca use los datos de una tarjeta real.' }
        },
        {
            selector: '.form-group:has(#beneficiaryName)',
            campo: '#beneficiaryName',
            ayuda: 'Parece que falta el nombre del titular. Ludo puede explicarle este paso con calma.',
            titulo: 'Nombre del beneficiario',
            texto: 'En «Nombre del Beneficiario», escriba el nombre del titular, tal como aparece en la tarjeta.',
            ejemplo: 'Por ejemplo: ROSA EJEMPLO (es un nombre ficticio).'
        },
        {
            selector: '.right-column .form-group:has(#cedula)',
            titulo: 'Tipo de identificación',
            texto: 'En «Tipo de Identificación», marque el documento del titular: «Cédula»; «RUC», si es un negocio; ' +
                'o «Pasaporte», si es de otro país.',
            ejemplo: 'Por ejemplo: para una persona con cédula ecuatoriana, deje marcada «Cédula».'
        },
        {
            selector: '.form-group:has(#identificationNumber)',
            campo: '#identificationNumber',
            ayuda: 'Parece que falta el número de identificación del titular. Ludo puede explicarle este paso con calma.',
            titulo: 'Número de identificación',
            texto: 'En «Número de Identificación», escriba el número del documento del titular. La cédula y el RUC ' +
                'llevan solo números; el pasaporte puede llevar letras y números.',
            ejemplo: 'Por ejemplo: 1712345678 (es un número ficticio).',
            nota: { tipo: 'info', texto: 'No use puntos, espacios ni guiones.' }
        },
        {
            selector: '.form-group:has(#email)',
            titulo: 'Correo electrónico',
            texto: 'En «Correo Electrónico» puede escribir el correo del titular, si lo desea.',
            ejemplo: 'Por ejemplo: rosa.ejemplo@correo.com (es un correo ficticio).',
            nota: { tipo: 'info', texto: 'Este campo es opcional: puede dejarlo vacío.' }
        },
        {
            selector: '.form-group:has(#alias)',
            titulo: 'Alias',
            texto: 'En «Alias» puede escribir un nombre corto para reconocer la tarjeta en la lista.',
            ejemplo: 'Por ejemplo: «Tarjeta mi hijo» (es solo un ejemplo).',
            nota: { tipo: 'info', texto: 'Este campo es opcional. Por ejemplo: puede escribir «Tarjeta mi hijo» para reconocerla fácilmente (es un ejemplo).' }
        },
        {
            selector: '#beneficiaryForm .button-group',
            tambien: ['#beneficiaryForm button[type="submit"]'],
            botonFinal: true,
            titulo: 'Validar o regresar',
            texto: 'Cuando termine de llenar el formulario, pulse «Validar» para revisar los datos antes de guardar. ' +
                'Si prefiere no registrar la tarjeta, pulse «Regresar». Si falta algún dato o hay un error, ' +
                'aparecerá un mensaje en rojo debajo del formulario.',
            ejemplo: 'Por ejemplo: si el número de tarjeta no tiene 16 dígitos, el mensaje le indicará que debe corregirlo.'
        },
        {
            selector: '#confirmationSection .confirmation-box',
            titulo: 'Revise los datos',
            texto: 'En «Confirmar registro» verá los datos de la tarjeta: beneficiario, identificación, número, tipo de ' +
                'tarjeta y banco. Revíselos con calma. Si algo está mal, pulse «Cancelar» para corregirlo; si todo ' +
                'está bien, pulse «Confirmar».',
            nota: { tipo: 'importante', texto: 'Revise con atención el número de la tarjeta antes de confirmar.' }
        },
        {
            selector: '#securitySection .code-inputs',
            campo: '#securityForm .code-input',
            ayuda: 'Parece que falta escribir el código de seguridad. Ludo puede explicarle este paso con calma.',
            titulo: 'Código de seguridad',
            texto: 'Para confirmar el registro se le pide un código de 6 números. Ese código llega a su correo ' +
                'electrónico o por mensaje de texto (SMS). En el simulador aparece en el aviso «Código de verificación», ' +
                'abajo a la derecha. Escriba un número en cada cuadro y pulse «Validar».',
            nota: { tipo: 'importante', texto: 'Nunca entregue este código a nadie, ni por teléfono.' }
        },
        {
            selector: '#successSection .confirmation-box',
            titulo: 'Tarjeta registrada',
            texto: 'Cuando el registro termina, aparece el resumen de la tarjeta guardada. La encontrará después en ' +
                '«Pago de Tarjetas» y en «Cuentas», pestaña «Tarjetas».',
            ejemplo: 'Por ejemplo: una tarjeta con alias «Tarjeta mi hijo» aparecerá con ese nombre (es un ejemplo).'
        },
        {
            titulo: 'Ahora puede interactuar usted mismo',
            texto: 'La tarjeta de ejemplo se registró únicamente en esta demostración: la guía no guardó ninguna tarjeta. ' +
                'Ahora puede interactuar usted mismo y registrar su tarjeta con calma. Si tiene dudas, pulse a Ludo en ' +
                'la esquina para ver la guía otra vez.'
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
        id: enPago ? 'tarjetas-pago' : 'tarjetas-registro',
        unificada: true,
        modo: 'no-bloqueante',
        flujo: enPago ? 'Cómo gestionar y pagar sus tarjetas' : 'Cómo registrar una tarjeta',
        usuario: nombreDeUsuario(),
        buho: '../assets/guia/buho-ludolab.png',
        ludo: '../assets/ludo/',
        margenSuperior: 110,
        asistente: { mensaje: 'Estaré aquí para ayudarle' },
        pasos: enPago ? PASOS_PAGO : PASOS_REGISTRO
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

    window.guiaBuhoTarjetas = guia;

    if (document.readyState === 'complete') { arrancar(); } else { window.addEventListener('load', arrancar); }
})();
