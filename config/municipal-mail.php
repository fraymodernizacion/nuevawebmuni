<?php

return [
    'enabled' => env('MUNICIPAL_MAIL_ENABLED', false),

    'modules' => [
        'escuela' => ['label' => 'Escuela Municipal', 'admin' => 'education.secretary.index', 'portal' => 'education.index', 'button' => 'Consultar mi preinscripción'],
        'colonias' => ['label' => 'Colonias de Verano', 'admin' => 'admin.colonies.index', 'portal' => 'colonies.index', 'button' => 'Ver inscripción y credencial'],
        'talleres' => ['label' => 'Talleres Municipales', 'admin' => 'admin.workshops.index', 'portal' => 'workshops.index', 'button' => 'Ver mis talleres'],
        'mesa' => ['label' => 'Mesa de Entrada Virtual', 'admin' => 'admin.intake.configuration', 'portal' => 'intake.public.track', 'button' => 'Ver mi trámite'],
    ],

    'examples' => [
        'participante' => 'Sofía Luna',
        'referencia' => 'FME-DEMO-0042',
        'temporada' => '2027',
        'documento' => 'Libre Deuda',
        'estado' => 'Requiere documentación',
        'detalle' => "Sofía Luna · Polideportivo Evita · Miércoles y viernes · Confirmada\nMateo Luna · Club de Campo Municipal · Martes y jueves · En espera",
        'talleres' => "Cerámica · Centro Cultural · Martes 18 h\nNatación · Polideportivo Evita · Jueves 17 h",
    ],

    'templates' => [
        'escuela.recibida' => [
            'label' => 'Preinscripción recibida',
            'subject' => 'Escuela Municipal {temporada} — Recibimos la preinscripción de {participante}',
            'body' => "Recibimos la preinscripción de {participante} para el ciclo lectivo {temporada}.\n\nComprobante {referencia}.\n\nLa ficha queda pendiente de revisión. Ingresá con Mi Catamarca para consultar su estado.",
            'fields' => ['participante', 'temporada', 'referencia'],
        ],
        'escuela.aprobado' => [
            'label' => 'Documento o pago aprobado',
            'subject' => 'Escuela Municipal — {documento} aprobado para {participante}',
            'body' => "Secretaría aprobó el documento «{documento}» de {participante}.\n\nReferencia {referencia}. Ingresá con Mi Catamarca para consultar el estado general y los pasos pendientes.",
            'fields' => ['participante', 'documento', 'referencia'],
        ],
        'escuela.correccion' => [
            'label' => 'Corrección solicitada',
            'subject' => 'Escuela Municipal — Hay un documento por corregir',
            'body' => "Secretaría solicitó actualizar el documento «{documento}» de {participante}.\n\nReferencia {referencia}. Ingresá con Mi Catamarca para ver qué hay que corregir y cargar el nuevo archivo.",
            'fields' => ['participante', 'documento', 'referencia'],
        ],
        'escuela.asignacion' => [
            'label' => 'Asignación académica actualizada',
            'subject' => 'Escuela Municipal — Asignación actualizada para {participante}',
            'body' => "Secretaría actualizó la asignación académica de {participante}.\n\nReferencia {referencia}. Consultá el curso, división o modalidad disponible en tu ficha.",
            'fields' => ['participante', 'referencia'],
        ],
        'colonias.recibida' => [
            'label' => 'Inscripción confirmada',
            'subject' => 'Colonias {temporada} — Inscripción confirmada',
            'body' => "Registramos tu inscripción para la temporada {temporada}.\n\n{detalle}\n\nComprobante {referencia}. Ingresá para consultar la ficha y descargar las credenciales disponibles.",
            'fields' => ['temporada', 'detalle', 'referencia'],
        ],
        'colonias.espera' => [
            'label' => 'Inscripción con lista de espera',
            'subject' => 'Colonias {temporada} — Solicitud en lista de espera',
            'body' => "Registramos tu solicitud. Al menos un participante quedó en lista de espera.\n\n{detalle}\n\nComprobante {referencia}. Consultá la posición actual desde tu cuenta.",
            'fields' => ['temporada', 'detalle', 'referencia'],
        ],
        'colonias.confirmada' => [
            'label' => 'Ingreso confirmado desde la espera',
            'subject' => 'Colonias {temporada} — Confirmamos un lugar',
            'body' => "Confirmamos el ingreso desde la lista de espera.\n\n{detalle}\n\nComprobante {referencia}. Entrá a tu cuenta para ver la ficha y descargar la credencial.",
            'fields' => ['temporada', 'detalle', 'referencia'],
        ],
        'talleres.recibida' => [
            'label' => 'Inscripción confirmada',
            'subject' => 'Talleres Municipales {temporada} — Inscripción confirmada',
            'body' => "Confirmamos la inscripción de {participante} en la temporada {temporada}.\n\n{talleres}\n\nIngresá con Mi Catamarca para consultar tus inscripciones y descargar la credencial.",
            'fields' => ['participante', 'temporada', 'talleres'],
        ],
        'mesa.recibida' => [
            'label' => 'Trámite recibido',
            'subject' => 'Recibimos tu trámite {referencia}',
            'body' => 'Entrá al seguimiento para consultar el historial y los documentos que estén disponibles.',
            'fields' => ['referencia', 'estado'],
        ],
        'mesa.actualizada' => [
            'label' => 'Actualización del trámite',
            'subject' => 'Actualización de tu trámite {referencia}',
            'body' => 'Entrá al seguimiento para consultar la respuesta del municipio, el historial y los documentos que estén disponibles.',
            'fields' => ['referencia', 'estado'],
        ],
        'mesa.documentacion' => [
            'label' => 'Solicitud de documentación',
            'subject' => 'Actualización de tu trámite {referencia}',
            'body' => 'Entrá al seguimiento para ver qué documentación te pidieron y adjuntarla.',
            'fields' => ['referencia', 'estado'],
        ],
    ],
];
