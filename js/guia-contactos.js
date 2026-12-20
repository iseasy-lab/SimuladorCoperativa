/**
 * Guía de Ludo · Contactos, motor unificado (Zip #2, 19 dic 2026).
 * Se carga en dos pantallas:
 *   - pages/accounts.html: flujo «Cómo ver sus cuentas y contactos».
 *   - pages/add-beneficiary.html SIN type=card: flujo «Cómo registrar un contacto».
 * add-beneficiary.html?type=card es de la guía de tarjetas (js/guia-tarjeta.js): aquí hay guarda estricta
 * type !== 'card' para no montarse nunca en modo tarjeta.
 *
 * Guía individual por pantalla y no interactiva: solo explica, con datos de ejemplo ficticios señalados
 * como ejemplos. No escribe en los campos, no envía formularios y no guarda contactos.
 * Seguimiento contextual en el formulario: al abrir la guía salta al primer campo pendiente; el globo
 * «¿Necesita ayuda?» sale al instante ante un error o tras 12 s quieto en un campo vacío.
 * RNF3: solo se superpone y lee el DOM; no cambia la lógica, validaciones ni textos del simulador.
 */
(function () {
    'use strict';

    if (!window.GuiaBuho) { return; }

    function tipoUrl() {
        try { return new URLSearchParams(window.location.search).get('type'); } catch (e) { return null; }
    }
    var ruta = window.location.pathname;
    var enCuentas = /accounts\.html/.test(ruta);
    var enRegistro = /add-beneficiary\.html/.test(ruta) && tipoUrl() !== 'card';
    if (!enCuentas && !enRegistro) { return; }

    var PASOS_CUENTAS = [
        {
            titulo: 'Sus cuentas y contactos',
            texto: 'Esta es la pantalla «Cuentas». Desde aquí usted registra a las personas o empresas a las que ' +
                'desea enviar dinero (sus contactos) y consulta la lista de los que ya tiene guardados. ' +
                'Recuerde que esto es un simulador para practicar: los datos que ve no son reales.',
            ejemplo: 'Por ejemplo: puede registrar a su hija para transferirle dinero sin volver a escribir sus datos cada vez.'
        },
        {
            selector: '.accounts-type-selector',
            tambien: ['.accounts-type-selector .account-option:nth-child(1)'],
            titulo: 'Agregar un contacto de esta cooperativa',
            texto: 'Arriba de la pantalla hay tres botones para agregar. El primero, «Agregar beneficiario · Cuenta interna», ' +
                'sirve cuando su contacto tiene la cuenta en esta misma cooperativa. Al pulsarlo se abre el formulario ' +
                'para registrar el contacto.',
            ejemplo: 'Por ejemplo: si su hermano tiene una cuenta de ahorros en esta cooperativa, use «Cuenta interna».',
            nota: { tipo: 'info', texto: '«Beneficiario» quiere decir «contacto»: la persona que recibe el dinero.' }
        },
        {
            selector: '.accounts-type-selector .account-option:nth-child(2)',
            titulo: 'Agregar un contacto de otro banco',
            texto: 'El segundo botón, «Agregar beneficiario · Cuenta Interbancaria», sirve cuando su contacto tiene la ' +
                'cuenta en otro banco. También abre el formulario de registro, pero allí deberá elegir además el banco ' +
                'de su contacto.',
            ejemplo: 'Por ejemplo: si su contacto tiene la cuenta en otro banco del país, use «Cuenta Interbancaria».',
            nota: { tipo: 'info', texto: 'Si no sabe en qué banco está la cuenta de su contacto, pregúnteselo antes de registrarlo.' }
        },
        {
            selector: '.accounts-type-selector .account-option:nth-child(3)',
            titulo: 'Agregar una tarjeta',
            texto: 'El tercer botón, «Agregar tarjeta», sirve para registrar una tarjeta de crédito y poder pagarla ' +
                'después desde «Pago de Tarjetas». No se usa para registrar contactos.',
            ejemplo: 'Por ejemplo: la tarjeta de crédito que usted paga cada mes.'
        },
        {
            selector: '.registered-accounts-section .section-title',
            titulo: 'Cuentas registradas',
            texto: 'Debajo de los botones está la sección «Cuentas registradas». Aquí aparecerán los contactos y las ' +
                'tarjetas que usted registre, ordenados en una lista.',
            ejemplo: 'Por ejemplo: después de registrar a su hija, su nombre aparecerá en esta lista.'
        },
        {
            selector: '.accounts-tabs',
            titulo: 'Las tres pestañas',
            texto: 'La lista se divide en tres pestañas: «Cuentas internas» muestra los contactos de esta cooperativa; ' +
                '«Cuentas interbancarias», los contactos de otros bancos; y «Tarjetas», las tarjetas registradas. ' +
                'Pulse una pestaña para ver su lista.',
            ejemplo: 'Por ejemplo: para buscar a un contacto de otro banco, pulse «Cuentas interbancarias».'
        },
        {
            selector: '.registered-accounts-section',
            titulo: 'La lista y sus acciones',
            texto: 'Cada fila de la lista muestra el número de cuenta, el nombre del beneficiario, el tipo de cuenta y ' +
                'el correo. En la columna «Acciones» de cada fila hay botones para «Transferir» a ese contacto, ' +
                '«Editar» sus datos o eliminarlo.',
            ejemplo: 'Por ejemplo: si su contacto cambió de correo, pulse «Editar» en su fila para corregirlo.',
            nota: { tipo: 'importante', texto: 'Eliminar un contacto no se puede deshacer. Si lo elimina, tendrá que registrarlo otra vez.' }
        },
        {
            selector: '.sidebar-menu',
            titulo: 'El menú principal',
            texto: 'A la izquierda está el menú principal del simulador. Desde allí puede ir a «Posición consolidada», ' +
                '«Transferencias», «Pago de Servicios», «Pago de Tarjetas», «Cuentas» o «Servicios».',
            ejemplo: 'Por ejemplo: después de registrar un contacto, entre a «Transferencias» para enviarle dinero.'
        },
        {
            selector: '.user-profile',
            tambien: ['#logout'],
            titulo: 'Ahora inténtelo usted mismo',
            texto: 'Cuando termine, pulse el botón de la flecha junto a su nombre, arriba a la derecha, para cerrar su ' +
                'sesión con seguridad. Ya conoce esta pantalla: ahora puede intentarlo usted mismo y registrar un contacto.',
            ejemplo: 'Por ejemplo: pulse «Agregar beneficiario» y complete el formulario con calma.'
        }
    ];

    var PASOS_REGISTRO = [
        {
            titulo: 'Registrar un contacto',
            texto: 'En este formulario usted registra a la persona o empresa a la que desea enviar dinero. ' +
                'Ludo le explicará cada campo. La guía solo muestra ejemplos: no escribe datos ni guarda ningún contacto.',
            ejemplo: 'Por ejemplo: registrar a una familiar para transferirle dinero cada mes.'
        },
        {
            selector: '#bankSection',
            campo: '#bank',
            ayuda: 'Parece que falta elegir el banco de su contacto. Ludo puede explicarle este paso con calma.',
            titulo: 'Entidad financiera',
            texto: 'En «Entidad financiera», pulse la lista y elija el banco donde su contacto tiene la cuenta. ' +
                'Si está registrando una cuenta interna de esta cooperativa, este campo no aparece.',
            ejemplo: 'Por ejemplo: elija en la lista el banco que le indicó su contacto.',
            nota: { tipo: 'info', texto: 'Si no sabe cuál es el banco, pregúnteselo a su contacto. No lo adivine.' }
        },
        {
            selector: '#accountTypeSection',
            titulo: 'Tipo de cuenta',
            texto: 'En «Tipo de Cuenta», marque «Ahorros» o «Corriente», según el tipo de cuenta de su contacto. ' +
                'La opción marcada queda resaltada.',
            ejemplo: 'Por ejemplo: si su contacto le dijo que tiene una cuenta de ahorros, marque «Ahorros».'
        },
        {
            selector: '.form-group:has(#accountNumber)',
            campo: '#accountNumber',
            ayuda: 'Parece que falta el número de cuenta de su contacto. Ludo puede explicarle este paso con calma.',
            titulo: 'Número de cuenta',
            texto: 'En «Número de Cuenta», escriba el número de la cuenta de su contacto, sin espacios ni guiones. ' +
                'Cópielo con calma, de cuatro en cuatro, y revíselo al final.',
            ejemplo: 'Por ejemplo: 1234567890123456 (es un número ficticio, solo para practicar).',
            nota: { tipo: 'importante', texto: 'El número debe tener exactamente 16 dígitos. Un número equivocado puede enviar el dinero a otra persona.' }
        },
        {
            selector: '.form-group:has(#beneficiaryName)',
            campo: '#beneficiaryName',
            ayuda: 'Parece que falta el nombre de su contacto. Ludo puede explicarle este paso con calma.',
            titulo: 'Nombre del beneficiario',
            texto: 'En «Nombre del Beneficiario», escriba el nombre y el apellido de su contacto, tal como aparecen ' +
                'en su cuenta.',
            ejemplo: 'Por ejemplo: MARÍA EJEMPLO (es un nombre ficticio).'
        },
        {
            selector: '.right-column .form-group:has(#cedula)',
            titulo: 'Tipo de identificación',
            texto: 'En «Tipo de Identificación», marque el documento de su contacto: «Cédula»; «RUC», si es un negocio; ' +
                'o «Pasaporte», si es de otro país.',
            ejemplo: 'Por ejemplo: para una persona con cédula ecuatoriana, deje marcada «Cédula».'
        },
        {
            selector: '.form-group:has(#identificationNumber)',
            campo: '#identificationNumber',
            ayuda: 'Parece que falta el número de identificación de su contacto. Ludo puede explicarle este paso con calma.',
            titulo: 'Número de identificación',
            texto: 'En «Número de Identificación», escriba el número del documento que marcó. La cédula y el RUC llevan ' +
                'solo números; el pasaporte puede llevar letras y números.',
            ejemplo: 'Por ejemplo: 1712345678 (es un número ficticio).',
            nota: { tipo: 'info', texto: 'No use puntos, espacios ni guiones.' }
        },
        {
            selector: '.form-group:has(#email)',
            titulo: 'Correo electrónico',
            texto: 'En «Correo Electrónico» puede escribir el correo de su contacto, si lo conoce.',
            ejemplo: 'Por ejemplo: maria.ejemplo@correo.com (es un correo ficticio).',
            nota: { tipo: 'info', texto: 'Este campo es opcional: puede dejarlo vacío.' }
        },
        {
            selector: '.form-group:has(#alias)',
            titulo: 'Alias',
            texto: 'En «Alias» puede escribir un nombre corto para reconocer a su contacto en la lista.',
            ejemplo: 'Por ejemplo: «Mi hija» (es un ejemplo).',
            nota: { tipo: 'info', texto: 'Este campo es opcional: si lo deja vacío, se usará el nombre del contacto.' }
        },
        {
            selector: '#beneficiaryForm .button-group',
            tambien: ['#beneficiaryForm button[type="submit"]'],
            botonFinal: true,
            titulo: 'Validar o regresar',
            texto: 'Cuando termine de llenar el formulario, pulse «Validar» para revisar los datos antes de guardar. ' +
                'Si prefiere no registrar el contacto, pulse «Regresar». Si falta algún dato o hay un error, ' +
                'aparecerá un mensaje en rojo debajo del formulario.',
            ejemplo: 'Por ejemplo: si el número de cuenta no tiene 16 dígitos, el mensaje le indicará que debe corregirlo.'
        },
        {
            selector: '#confirmationSection .confirmation-box',
            titulo: 'Revise los datos',
            texto: 'En «Confirmar registro» verá todos los datos que escribió: beneficiario, identificación, número de ' +
                'cuenta, tipo de cuenta y banco. Compárelos con los que le dio su contacto. Si algo está mal, pulse ' +
                '«Cancelar» para corregirlo; si todo está bien, pulse «Confirmar».',
            nota: { tipo: 'importante', texto: 'Revise con atención el número de cuenta antes de confirmar.' }
        },
        {
            selector: '#securitySection .code-inputs',
            campo: '#securityForm .code-input',
            ayuda: 'Parece que falta escribir el código de seguridad. Ludo puede explicarle este paso con calma.',
            titulo: 'Código de seguridad',
            texto: 'Para confirmar el registro se le pide un código de 6 números. Ese código llega a su correo ' +
                'electrónico o por mensaje de texto (SMS). En el simulador aparece en el aviso «Código de verificación», ' +
                'abajo a la derecha. Escriba un número en cada cuadro y pulse «Validar». Si no le llegó, pulse «Reenviar».',
            ejemplo: 'Por ejemplo: si el aviso muestra 482915, escriba esos seis números, uno en cada cuadro.',
            nota: { tipo: 'importante', texto: 'Nunca entregue este código a nadie, ni por teléfono. Su banco nunca se lo pedirá.' }
        },
        {
            selector: '#successSection .confirmation-box',
            titulo: 'Contacto registrado',
            texto: 'Cuando el registro termina, aparece el resumen del contacto guardado. Ese contacto quedará en la ' +
                'pantalla «Cuentas», en la sección «Cuentas registradas», dentro de la pestaña «Cuentas internas» o ' +
                '«Cuentas interbancarias», según corresponda.',
            ejemplo: 'Por ejemplo: un contacto de otro banco aparecerá en la pestaña «Cuentas interbancarias».'
        },
        {
            titulo: 'Ahora inténtelo usted mismo',
            texto: 'La guía solo le explicó el formulario: no se guardó ningún contacto. Ahora puede intentarlo usted ' +
                'mismo, con calma, y registrar su contacto. Si tiene dudas, pulse a Ludo en la esquina para ver la guía otra vez.'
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
        id: enCuentas ? 'contactos-cuentas' : 'contactos-registro',
        unificada: true,
        modo: 'no-bloqueante',
        flujo: enCuentas ? 'Cómo ver sus cuentas y contactos' : 'Cómo registrar un contacto',
        usuario: nombreDeUsuario(),
        buho: '../assets/guia/buho-ludolab.png',
        ludo: '../assets/ludo/',
        margenSuperior: 110,
        asistente: { mensaje: 'Estaré aquí para ayudarle' },
        pasos: enCuentas ? PASOS_CUENTAS : PASOS_REGISTRO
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

    window.guiaBuhoContactos = guia;

    if (document.readyState === 'complete') { arrancar(); } else { window.addEventListener('load', arrancar); }
})();
