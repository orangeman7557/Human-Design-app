// Spanish UI chrome — Phase M.
//
// App "furniture" only (buttons, labels, field names, errors, dialog copy,
// tooltips, aria labels, section headings). The Human Design *content*
// (concepts, gates, channels, report, prompts, type names) lives in
// lib/hd/content, not here. Keys are dot-pathed and read via t('a.b.c'), with
// `{param}` interpolation.
//
// This is the reference catalog: it is always complete. ui/en.js mirrors its
// shape. A missing key falls back to English, then to the key itself.

export default {
  seo: {
    title: 'Carta de Diseño Humano gratis, sin registro — Human Design Chart',
    description:
      'Calcula gratis y sin registro tu carta de Diseño Humano (Human Design) y las de quien quieras: tipo, estrategia, autoridad, perfil, centros y canales, con un bodygraph interactivo.'
  },

  lang: {
    menu: 'Idioma'
  },

  install: {
    aria: 'Instalar como app',
    iosTitle: 'Instalar como app',
    iosMessage:
      'Abre el menú de compartir del navegador y elige "Añadir a pantalla de inicio".',
    link: 'instalar como app'
  },

  home: {
    // Two sentences, two lines (author, 2026-12-17): what you came to do, then
    // the promise ("anyone's, for free") — not a list of features.
    tagline: 'Calcula tu carta de Diseño Humano.',
    taglineMore: 'Y la de quien quieras, gratis y sin registro.'
  },

  // "¿Qué es el Diseño Humano?" — discreet link under the tagline that jumps to
  // the first question of the FAQ at the foot of the home, where the initial
  // report's opening (Part A) is the answer.
  whatHd: {
    link: '¿Qué es el Diseño Humano?',
    inviteLink: 'Rellena el formulario',
    inviteRest:
      ' con tu fecha, hora y lugar de nacimiento para calcular tu propia carta: es la puerta de entrada para explorar y aprender más sobre tu diseño.'
  },

  // FAQ at the foot of the home (2026-12-17). Folded answers, kept short except
  // the first ("¿Qué es el Diseño Humano?"), which reuses the report's opening.
  // Written as sales copy for the page, so the questions are the doubts someone
  // has in front of the form, in the words they would search with.
  faq: {
    heading: 'Preguntas frecuentes',
    aiQ: '¿Puedo pedirle a una IA que me explique mi carta?',
    aiA: 'Sí. Al abrir cualquier parte de tu carta, y al final del informe, tienes «Saber más usando IA»: una pregunta ya redactada que se abre en Claude, ChatGPT o Perplexity, o que puedes copiar en la IA que uses. Lleva un enlace con todos los datos de tu carta, así que la IA la lee entera sin que copies nada a mano.',
    startQ: 'Me pierdo con tanta información. ¿Por dónde empiezo?',
    startA: 'Quédate con tres cosas: tu tipo, tu estrategia y tu autoridad. Con eso ya tienes lo esencial, y lo demás puede esperar. Toca la «i» de cada una para ver qué significa, lee tu informe inicial, que está escrito para quien empieza, y si te quedan dudas, pregúntale a tu IA.',
    typesQ: '¿Qué tipos de persona hay según el Diseño Humano?',
    typesA: 'Cinco, según cómo usa cada una su energía. Los Generadores tienen energía sostenida para lo que les entusiasma; los Generadores Manifestantes, también, pero más rápidos y con varias cosas a la vez; los Manifestadores inician y ponen las cosas en marcha; los Proyectores ven a los demás y saben guiarlos; y los Reflectores reflejan el ambiente que los rodea. Es solo una mirada general, como la de las hormigas: dentro de cada tipo, cada persona es un mundo, y el resto de la carta es lo que lo matiza.',
    stratQ: '¿Qué son la estrategia y la autoridad?',
    stratA: 'La estrategia es la manera de actuar que mejor encaja con tu tipo: cómo entrar en las cosas sin forzarlas. La autoridad es tu forma más fiable de decidir: según la carta, en el cuerpo, en las emociones con tiempo o en la intuición del momento, entre otras. Juntas son el experimento práctico del Diseño Humano: decidir con ellas y observar qué cambia.',
    dataQ: '¿Qué necesito para calcular mi carta?',
    dataA: 'Tu fecha, tu hora y tu lugar de nacimiento. La hora importa: algunas partes de la carta cambian en cuestión de minutos, así que cuanto más exacta, mejor. La de tu partida de nacimiento es la más fiable.',
    timeQ: '¿Y si no sé mi hora de nacimiento?',
    timeA: 'Marca «Hora desconocida» y elige una hora aproximada. La app calcula la carta igualmente y te avisa de qué partes podrían cambiar con la hora real y de qué tipos son posibles ese día.',
    freeQ: '¿Es gratis? ¿Cuántas cartas puedo hacer?',
    freeA: 'Es gratis y sin límites: calcula todas las cartas que quieras, sin crear una cuenta. Las que guardas se quedan en tu dispositivo.',
    othersQ: '¿Puedo ver la carta de mi pareja o de mi familia?',
    othersA: 'Sí. Calcula y guarda las cartas de quien quieras y vuelve a ellas cuando quieras. Con dos cartas guardadas puedes ver además su carta compuesta: cómo funcionan esas dos personas juntas.',
    accuracyQ: '¿Cómo sé que el cálculo es correcto?',
    accuracyA: 'Las posiciones de los planetas se calculan con un motor astronómico de código abierto, preciso al minuto de arco, y los resultados se han comprobado contra cartas de referencia de otras calculadoras de Diseño Humano.'
  },

  form: {
    name: 'Nombre',
    birthDate: 'Fecha de nacimiento',
    birthPlace: 'Lugar de nacimiento',
    birthTime: 'Hora local de nacimiento',
    approxHint: 'Elige una hora aproximada para calcular la carta:',
    estimatedHour: 'Hora estimada',
    calcTypesBusy: 'Calculando los tipos del día…',
    selectCity: 'Selecciona una ciudad',
    unknownTime: 'Hora desconocida',
    errInvalidDate: 'Revisa la fecha de nacimiento: no es una fecha válida.',
    errNoCity: 'Selecciona una ciudad de la lista de sugerencias.',
    calculating: 'Calculando…',
    calculate: 'Calcular carta',
    clearForm: 'Borrar formulario'
  },

  city: {
    placeholder: 'Madrid, Bogotá, Berlín, Nuevayol…',
    clear: 'Borrar lugar',
    confirmed: 'Lugar confirmado',
    searching: 'Buscando…',
    searchingSlow: 'Sigo buscando…',
    searchError: 'El buscador de lugares no responde ahora mismo (o no hay conexión). Inténtalo de nuevo en un rato.',
    noResults: 'Sin resultados',
    suggestions: 'Sugerencias de ciudad'
  },

  date: {
    group: 'Fecha de nacimiento',
    day: 'Día',
    month: 'Mes',
    year: 'Año',
    phDay: 'dd',
    phMonth: 'mm',
    phYear: 'aaaa'
  },

  saved: {
    heading: 'Cartas guardadas',
    empty: 'No hay cartas guardadas todavía.',
    noMatches: 'Ninguna carta coincide con la búsqueda.',
    rename: 'Renombrar',
    delete: 'Borrar',
    labelsAria: 'Etiquetas',
    searchAria: 'Buscar cartas',
    searchClear: 'Borrar búsqueda',
    searchLabels: 'Etiquetas',
    searchTypes: 'Tipos',
    filterAria: 'Filtrar cartas',
    filterRemove: 'Quitar el filtro {name}',
    localNote: 'Las cartas se guardan en este dispositivo.',
    export: 'Descargar cartas',
    import: 'Importar cartas',
    send: 'Enviar las cartas',
    sendSubject: 'HDchart.app · Copia de las cartas',
    sendBody:
      'Adjunto va la copia de seguridad de las cartas de HDchart.app. Para restaurarlas, abre la app y pulsa el botón de importar.',
    errSend: 'No se pudieron enviar las cartas: {msg}'
  },


  // Composite chart (Fase 8). Chrome only; the HD texts of the composite live
  // in the content packs.
  composite: {
    seoTitle: 'Carta compuesta · Human Design Chart',
    untitled: 'Carta compuesta',
    noData: 'No hay ninguna carta compuesta abierta. Vuelve a la página inicial y elige una.',
    together: 'Juntas',
    type: 'Tipo',
    authority: 'Autoridad',
    profile: 'Perfil',
    definition: 'Definición',
    theme: 'Tema de conexión (centros)',
    compType: 'Tipo compuesto',
    compDefinition: 'Definición compuesta',
    centers: 'Centros',
    viewAria: 'Punto de vista del bodygraph',
    conn: {
      electromagnetic: 'Electromagnéticos',
      companionship: 'Compañía',
      dominance: 'Dominio',
      compromise: 'Compromiso'
    },
    connTip: {
      electromagnetic: 'Cada persona aporta una puerta',
      companionship: 'Las dos personas lo tienen completo',
      dominance: 'Una persona lo tiene completo; la otra, ninguna de las puertas',
      compromise: 'Una persona lo tiene completo; la otra, una sola puerta'
    },
    editNames: 'Editar nombres',
    firstName: 'Nombre',
    saveNames: 'Guardar',
    askAi: 'Preguntar a tu IA sobre esta compuesta',
    save: 'Guardar compuesta',
    saved: 'Compuesta guardada',
    shareSheetTitle: 'Carta compuesta de Diseño Humano',
    shareWarnTitle: 'Antes de compartir',
    shareWarn:
      'El enlace lleva los datos de nacimiento de las dos personas (fecha, hora y lugar). Compártelo solo si las dos están de acuerdo.',
    shareWarnConfirm: 'Compartir',
    category: {
      compType: 'Tipo compuesto',
      compDefinition: 'Definición compuesta',
      compTheme: 'Tema de conexión',
      compConn: 'Tipo de conexión',
      compOverview: 'Carta compuesta'
    },
    tabInd: 'Individuales',
    tabComp: 'Compuestas',
    create: 'Crear carta compuesta',
    needTwo: 'Para crear una compuesta necesitas al menos dos cartas guardadas.',
    empty: 'Aún no tienes cartas compuestas. Crea una a partir de dos de tus cartas guardadas.',
    noMatches: 'Ninguna compuesta coincide con la búsqueda.',
    defShort: {
      'no-definition': 'Sin definición',
      single: 'Definición única',
      split: 'Definición split',
      'triple-split': 'Definición triple split',
      'quad-split': 'Definición cuádruple split'
    },
    themeTip: 'Tema de conexión: {defined} centros definidos juntas, {open} abiertos',
    newTitle: 'Nueva carta compuesta',
    newSubA: 'Elige dos cartas. La primera será ',
    newSubMid: ' y la segunda ',
    newSubEnd: '.',
    search: 'Buscar',
    swap: 'Intercambiar A y B',
    cancel: 'Cancelar',
    confirm: 'Crear',
    duplicate: 'Ya tienes una compuesta de {a} y {b} en este orden. ¿Crear otra?',
    createError: 'No se pudo crear la carta compuesta: {msg}',
    duplicateConfirm: 'Crear otra',
    deleteMessage: '¿Borrar la compuesta «{name}»? Las cartas individuales no se tocan.',
    backupFull:
      'La copia de seguridad automática está llena y ya no guarda los cambios. Descarga tus cartas con el botón de abajo para no perderlas.'
  },
  labels: {
    // Keyed, not a plain list: the key is what ties "Familia" to "Family", so a
    // seeded default follows the app's language (see syncDefaultLabels). Rename
    // the words freely; never change a key.
    defaults: {
      family: 'Familia',
      partner: 'Pareja',
      friends: 'Amigos',
      work: 'Trabajo',
      study: 'Estudio'
    },
    manage: 'Crear / editar etiquetas…',
    managerTitle: 'Etiquetas',
    managerSubtitle: 'Crea, renombra, reordena y elimina tus etiquetas.',
    managerAria: 'Gestionar etiquetas',
    add: 'Añadir',
    newPlaceholder: 'Nueva etiqueta…',
    close: 'Cerrar',
    rename: 'Renombrar',
    delete: 'Eliminar',
    renameTitle: 'Renombrar etiqueta',
    renamePlaceholder: 'Nombre de la etiqueta',
    renameConfirm: 'Guardar',
    deleteTitle: 'Eliminar etiqueta',
    deleteMessage: '¿Eliminar la etiqueta "{name}"? Se quitará de todas las cartas.',
    deleteConfirm: 'Eliminar',
    duplicate: 'Ya existe una etiqueta con ese nombre.',
    emptyList: 'Aún no hay etiquetas. Crea la primera abajo.'
  },

  dialog: {
    ok: 'Aceptar',
    cancel: 'Cancelar',
    rename: { title: 'Renombrar carta', placeholder: 'Nombre de la carta', confirm: 'Renombrar' },
    delete: {
      title: 'Borrar carta',
      message: '¿Borrar la carta "{name}"? Esta acción no se puede deshacer.',
      confirm: 'Borrar'
    },
    // Import result: parts joined with a space. "(s)" keeps it plural-agnostic.
    importImported: '{n} carta(s) importada(s).',
    importDuplicates: '{n} omitida(s) por estar ya guardada(s).',
    importInvalid: '{n} descartada(s) por datos incompletos.',
    importBadFormat: 'El archivo no tiene el formato esperado.'
  },

  footer: {
    privacy: 'privacidad'
  },

  chart: {
    namedTitle: '{name} · Carta de Diseño Humano',
    seoTitle: 'Tu carta · Human Design Chart',
    seoDesc:
      'Tu carta de Human Design: bodygraph interactivo con tipo, estrategia, autoridad, perfil, centros y canales.',
    untitled: 'Tu carta',
    noName: 'Sin nombre',
    // Unknown birth time (form slider mode): the hour in the birth subtitle and
    // the note right under it.
    timeApprox: '~{time} (hora desconocida)',
    timeUnknownNote:
      'Sin hora de nacimiento: el perfil, la cruz y parte de las puertas dependen de ella, y a veces también el tipo y la autoridad.',
    dayAlso: 'Ese día también es posible: {values}',
    dayStable: 'Igual todo ese día: {list}.',
    dayField: {
      type: 'tipo',
      authority: 'autoridad',
      profile: 'perfil',
      definition: 'definición',
      cross: 'cruz'
    },
    noBirthData: 'No hay datos de nacimiento. Vuelve a la página inicial y rellena el formulario.',
    calculating: 'Calculando…',
    errorPrefix: 'Error: {msg}',
    backToForm: 'Volver al formulario',
    errImageGen: 'No se pudo generar la imagen.',
    errImageTimeout: 'La imagen ha tardado demasiado en generarse. Inténtalo de nuevo.',
    errSave: 'No se pudo guardar: {msg}',
    errShare: 'No se pudo compartir el enlace: {msg}',
    errDownload: 'No se pudo descargar la imagen: {msg}',
    errPdf: 'No se pudo generar el PDF: {msg}',
    // Header / actions
    back: 'Volver',
    menu: 'Opciones',
    menuNew: 'Nuevo',
    reportAria: 'Informe inicial',
    save: 'Guardar carta',
    renameChart: 'Renombrar carta',
    savedAria: 'Carta guardada',
    dlgSaveTitle: 'Guardar carta',
    dlgSavePlaceholder: 'Nombre de la carta',
    dlgSaveConfirm: 'Guardar',
    shareSheetTitle: 'Carta de Diseño Humano',
    shareFallbackTitle: 'Enlace de la carta',
    shareLink: 'Compartir enlace',
    linkCopied: 'Enlace copiado',
    generatingImage: 'Generando imagen…',
    downloadImage: 'Descargar imagen',
    // Section headings
    hBodygraph: 'Bodygraph',
    hCenters: 'Centros',
    // Short label for the cross CARD only; the drawer eyebrow keeps the full
    // "Cruz de encarnación" (category.cross).
    hCross: 'Cruz',
    hHangingGates: 'Puertas colgantes',
    hangingTip: '{a} puertas en centros indefinidos\n{b} puertas en centros definidos',
    hActivations: 'Activaciones planetarias',
    // UX-5 (2026-12-17): the two folding blocks and the activations key.
    essentials: 'Lo esencial',
    deeper: 'Para profundizar',
    actsSub: 'Cada planeta activa una puerta y una línea. Lo **blanco** (personalidad) es la parte de ti que reconoces; lo **rojo** (diseño), la que actúa sin que la notes.',
    definedCenters: 'Centros definidos',
    completeChannels: 'Canales completos',
    noneM: 'Ninguno',
    noneF: 'Ninguna',
    showMore: 'Mostrar más',
    showLess: 'Mostrar menos',
    // Activation columns + tooltips
    colPersonality: 'Pers.',
    colDesign: 'Diseño',
    colWeight: 'Peso',
    tipPersonality: 'Personalidad: se define en el momento del nacimiento',
    tipDesign: 'Diseño: se define ~88 días antes del nacimiento\n(88° de arco solar)',
    tipWeight: 'Influencia relativa de la activación\n(el Sol y la Tierra pesan más)',
    // Info-dot concept labels ("what X is")
    whatBodygraph: 'Qué es el bodygraph',
    whatType: 'Qué es el tipo',
    whatStrategy: 'Qué es la estrategia',
    whatAuthority: 'Qué es la autoridad',
    whatProfile: 'Qué es el perfil',
    whatCenters: 'Qué son los centros',
    whatChannels: 'Qué son los canales',
    whatGates: 'Qué son las puertas',
    whatActivations: 'Qué son las activaciones',
    whatPersonality: 'Qué es Personalidad',
    whatDesign: 'Qué es Diseño',
    whatWeight: 'Qué es el peso',
    whatSignals: 'Qué son las señales',
    whatCross: 'Qué es la cruz de encarnación',
    // Info-dot value labels ("more about this X")
    moreStrategy: 'Más información sobre esta estrategia',
    moreAuthority: 'Más información sobre esta autoridad',
    moreProfile: 'Más información sobre este perfil',
    moreDefinition: 'Más información sobre esta definición',
    moreSignals: 'Más información sobre estas señales',
    tipSignalAligned: 'Alineamiento',
    tipSignalMisaligned: 'Desalineamiento',
    infoOf: 'Información: {name}',
    moreCross: 'Más información sobre esta cruz de encarnación',
    // Split around the info-dot glyph, which is rendered as the icon itself.
    // [label](section:…) links: `start` opens the initial report, `handoff`
    // opens it at its closing AI prompt (author, 2026-12-10).
    startHint:
      '¿El Diseño Humano es nuevo para ti? Empieza leyendo [tu informe inicial](section:start).\nY cuando quieras profundizar más, [lleva tu carta a tu IA](section:handoff) y pregúntale lo que quieras.',
    startHintNever: 'No volver a mostrar'
  },

  storage: {
    link: 'saber más',
    title: 'Cómo se guardan las cartas',
    p1a: 'Las cartas guardadas viven en este dispositivo, dentro del almacenamiento del navegador. No hay cuentas ni nube: nadie más puede verlas. Como hay navegadores que limpian mucho este almacenamiento, la app utiliza una ',
    p1b: 'cookie técnica propia',
    p1c: ' (sin rastreo ni terceros) para prolongar y restaurar las cartas guardadas.',
    p2: 'Si limpias las cookies o los datos de este sitio en el navegador, borras las cartas del todo.',
    p3: 'Para tener una copia manual de tus cartas, o para llevarlas a otro navegador o dispositivo, usa los botones de descargar e importar junto a esta nota.'
  },

  bug: {
    link: 'notificar fallo',
    introBug: 'Describe el problema con tanto detalle como puedas. Cuanto más claro lo expliques, más probabilidad de que lo pueda entender y arreglar. (Los datos de tu dispositivo y navegador se incluyen solos, no hace falta que los escribas.)',
    introIdea: 'Describe la sugerencia con tanto detalle como puedas. Cuanto más claro lo expliques, más probabilidad de que lo pueda entender e implementar. (Los datos de tu dispositivo y navegador se incluyen solos, no hace falta que los escribas.)',
    labelBug: '¿Qué ha pasado?',
    phIdeaInput: 'Cuéntame :)',
    aria: 'Notificar un fallo o sugerencia',
    title: 'Notificar un fallo o enviar una sugerencia',
    thanks: '¡Gracias! Lo he recibido.',
    thanksNote: 'Le echaré un vistazo en cuanto pueda. No hay respuesta automática, así que no te preocupes si no recibes nada de vuelta.',
    close: 'Cerrar',
    what: '¿De qué se trata?',
    kindAria: 'Tipo de reporte',
    kindBug: 'Notificar un fallo/bug',
    kindIdea: 'Enviar una sugerencia/mensaje',
    phIdea: 'Escribe tu sugerencia',
    phBug: 'Qué hacías, qué esperabas, qué pasó, y cómo repetirlo si sabes cómo…',
    name: 'Nombre (opcional)',
    email: 'Email (opcional)',
    send: 'Enviar',
    sending: 'Enviando…',
    errEmpty: 'Cuéntame qué ha pasado antes de enviar.',
    errSend: 'No se pudo enviar. Inténtalo de nuevo en un momento.',
    errNet: 'Sin conexión o el envío falló. Inténtalo de nuevo en un momento.',
    subjectBug: 'Fallo',
    subjectIdea: 'Sugerencia',
    subjectPrefix: 'Human Design Chart · reportes'
  },

  about: {
    link: 'acerca de',
    donateLink: 'agradecer',
    donateHeading: 'Agradecer',
    donateAria: 'Agradecer',
    donateIntro: 'Si encuentras la app útil y te nace agradecer o contribuir, ¡adelante!',
    donateWays: 'Aquí te propongo dos maneras:',
    // Inline link in the "acerca de" modal that opens the donate modal.
    contribA: 'Si te apetece contribuir o simplemente agradecer, puedes hacerlo ',
    contribLink: 'aquí',
    contribB: '.',
    // Closing line of the donate modal → opens "notificar un fallo" preset to a message.
    messageA: 'También puedes ',
    messageLink: 'enviarme un mensaje',
    messageB: ' si quieres.',
    aria: 'Acerca de',
    title: 'Acerca de',
    licenseA: 'Proyecto source-available, ',
    licenseB: 'gratis para uso no comercial',
    licenseC: '. (PolyForm Noncommercial 1.0.0)',
    madeA: 'App creada por Javi G.O. con asistencia de IA, sin ánimo de lucro y sin ánimo de nada, la creé porque me dio la gana, como buen ',
    madeType: 'Manifestador',
    madeB: ' que soy :)',
    wishA: 'Ojalá que la app te sea útil.',
    wishB: '¡Y que vivas feliz con tu diseño, querido humano!',
    disclaimer: 'Proyecto independiente sin afiliación a ninguna organización. Cualquier marca es propiedad de sus respectivos titulares. Todo el contenido presentado es de carácter divulgativo y no sustituye al asesoramiento profesional.',
    coffee: 'Invítame a un café',
    loveBase: '¡Mándame amor!',
    loveMore: '¡Mándame <strong>MÁS</strong> amor!',
    thanks: [
      '¡Gracias! \u2764\ufe0f',
      '¡Lo recibo! \ud83d\udc9b',
      '¡Qué gusto! \ud83d\udc96',
      '¡¡Cuánto cariño!! \ud83d\udc97\ud83d\udc97',
      '¡¡Olé, olé, olé!! \u2764\ufe0f\ud83d\udc9b\ud83d\udc9c',
      '¡¡¡Voy a explotar!!! \ud83d\udca5\ud83d\udc96\ud83d\udca5'
    ],
    loveOne: 'amor recibido',
    loveMany: 'amores recibidos',
    senderOne: 'querido humano',
    senderMany: 'queridos humanos',
    fromWord: ' de '
  },

  // Element drawer chrome + the AI hand-off block at its foot.
  drawerUi: {
    back: 'Atrás',
    close: 'Cerrar',
    resize: 'Arrastra para ajustar el ancho'
  },
  ai: {
    heading: 'Saber más usando IA',
    angleChart: 'Sobre esta carta',
    angleGeneral: 'Info general',
    angleHint: 'Esta selección determina el prompt que se usa.',
    switchAi: 'Cambiar IA',
    openAi: 'Usar IA',
    copyPrompt: 'Copiar prompt',
    copied: 'Copiado',
    showPrompt: 'Ver/editar prompt',
    hidePrompt: 'Ocultar prompt',
    otherNote: 'Para otras IA, usa "Copiar prompt" y pégalo donde quieras.'
  },

  // Initial-report overlay + PDF chrome (the report's own text is content).
  reportUi: {
    eyebrow: 'Tu informe inicial personalizado',
    title: 'Conoce tu diseño',
    shareAria: 'Compartir enlace al informe',
    pdfAria: 'Descargar el informe en PDF',
    pdfBusy: 'Generando PDF…',
    toc: {
      intro: 'Qué es el Diseño Humano',
      experiment: 'Un experimento vital',
      chart: 'Bodygraph',
      birthTime: 'Tu hora',
      type: 'Tu tipo',
      centers: 'Tus centros',
      strategy: 'Tu estrategia',
      authority: 'Tu autoridad',
      profile: 'Tu perfil',
      definition: 'Tu definición',
      practice: 'Vivir tu diseño'
    },
    sectionsAria: 'Secciones del informe',
    tagDefined: 'definido',
    tagOpen: 'indefinido',
    learnMore: 'Saber más',
    closingNote:
      'Este informe es una primera impresión de tu Diseño Humano. Para profundizar más, utiliza la opción de «Saber más usando IA», donde tienes un prompt propuesto que pide a tu IA un informe completo y bien fundamentado de tu carta. El enlace al final del prompt lleva todos los datos de tu carta, así que no hace falta añadir nada; si quieres, puedes editar el prompt para centrarlo en lo que más te interese.',
    pdfDefined: 'DEFINIDO',
    pdfOpen: 'INDEFINIDO',
    pdfLinkTitle: 'TU CARTA EN HDCHART.APP',
    pdfLinkBody: 'Abre este enlace para volver a tu carta interactiva. También puedes utilizarlo para compartirla con tu IA: lleva todos los datos de tu carta.',
    showPrompt: 'Ver/editar prompt',
    hidePrompt: 'Ocultar prompt'
  },

  // Small category label above an element drawer's title.
  privacy: {
    seoTitle: 'Privacidad · Human Design Chart',
    seoDesc:
      'Cómo trata tus datos la app de Human Design Chart: la carta se calcula en tu dispositivo, sin cuentas y sin venta de datos; el uso solo se mide con contadores anónimos y agregados.',
    back: '← volver',
    home: 'inicio',
    title: 'Privacidad',
    lead: 'Esta app está pensada para funcionar en tu dispositivo. Tu carta se calcula en tu propio navegador y tus datos de nacimiento se guardan solo en tu equipo. Aquí te explicamos, en lenguaje llano, qué ocurre con tus datos.',
    h1: 'Lo que se queda en tu dispositivo',
    p1: 'Los datos que introduces (nombre, fecha, hora y lugar de nacimiento) y las cartas que guardas se almacenan **localmente en tu navegador** (mediante `sessionStorage` e `IndexedDB`). No se envían a ningún servidor para calcular la carta: todo el cálculo astronómico ocurre en tu propio dispositivo.',
    p2: 'Para que una limpieza automática del navegador no borre tus cartas guardadas (algunos navegadores, como Safari en iPhone o iPad, vacían el almacenamiento de las webs que llevan días sin visitarse), la app guarda además una copia de seguridad de esas cartas en una **cookie técnica propia**. Esa cookie vive también en tu navegador, contiene únicamente los datos de tus cartas guardadas y no se usa para identificarte ni para seguirte.',
    p3: 'Puedes borrarlos cuando quieras: elimina cada carta guardada desde la propia app, o borra los datos del sitio (incluidas las cookies) en los ajustes de tu navegador. Al hacerlo desaparecen por completo, copia de seguridad incluida.',
    h2: 'Lo que sale de tu dispositivo (y cuándo)',
    l1: '**Buscador de ciudad.** Cuando escribes el lugar de nacimiento, el texto que tecleas se envía al buscador de [Open-Meteo](https://open-meteo.com/) (datos de [GeoNames](https://www.geonames.org/), licencia CC BY 4.0) y, si no responde o no encuentra el lugar, a [Photon](https://photon.komoot.io/) (un servicio de komoot; datos © [colaboradores de OpenStreetMap](https://www.openstreetmap.org/copyright)) para ofrecerte sugerencias. Solo viaja ese texto; no se acompaña de tu fecha ni tu hora.',
    l2: '**Formulario para reportar fallos.** Si decides usarlo, se envía lo que escribas (y, opcionalmente, tu nombre y email) junto con datos técnicos de tu navegador, a través del servicio [Web3Forms](https://web3forms.com/), para que podamos leer tu mensaje. Esto solo ocurre si tú lo envías.',
    l3: '**Llevar tu carta a una IA.** Si usas la opción de consultar tu carta con una IA, la app abre el servicio de IA que elijas con un texto de tu carta ya preparado. A partir de ahí tus datos se rigen por la política de privacidad de ese servicio, no por esta.',
    lShare: '**Compartir tu carta.** El enlace para compartir lleva dentro tus datos de nacimiento (fecha, hora y lugar) y el nombre de la carta, si lo tiene: así la otra persona puede ver la carta sin que nada se guarde en un servidor. Quien reciba el enlace puede ver esos datos, y también los servicios por los que pase (por ejemplo, la app de mensajería con la que lo envíes). Compártelo solo con quien quieras. El enlace de una **carta compuesta** lleva los datos de nacimiento y el nombre de **las dos personas**: compártelo solo si a las dos les parece bien.',
    l4: '**Copia de seguridad de tus cartas.** Al crearse o restaurarse la copia descrita arriba, tus cartas guardadas viajan cifradas hasta nuestro servidor, que las devuelve convertidas en la cookie y **no las almacena**: no hay ninguna base de datos ni registro de tus cartas en el servidor. Fuera de esos dos momentos, la cookie con tus cartas no se envía al navegar por la app.',
    l5: '**Medición de uso anónima.** Para saber cuánta gente usa la app y hacernos una idea general de su uso (visitas, cartas calculadas, idioma y de qué tipo de sitio se llega, por ejemplo un buscador o una red social, nunca la dirección exacta), la app envía unos **contadores agregados y anónimos**. No llevan cookies, ni identificadores, ni ningún dato de tu carta o de tu nacimiento: solo suman «esto ha ocurrido una vez». No se puede reconstruir con ellos quién eres ni qué carta miraste, y no intervienen terceros.',
    h3: 'Alojamiento',
    p4: 'La app se sirve a través de **Cloudflare**. Como cualquier servidor web, su red puede registrar de forma temporal datos técnicos de la conexión (como la dirección IP) por seguridad y funcionamiento. No usamos esos registros para identificarte ni para seguirte.',
    h4: 'Lo que no hacemos',
    p5: 'No usamos cookies de seguimiento, ni publicidad, ni perfiles individuales. La única cookie de la app es la copia de seguridad técnica descrita arriba, y la única medición es la de los contadores anónimos y agregados que se explican más arriba (sin identificarte y sin terceros). No hay cuentas de usuario. No vendemos ni cedemos tus datos a terceros.',
    h5: 'Tus derechos',
    p6: 'Como los datos de tu carta viven en tu dispositivo, tienes el control directo: puedes consultarlos, modificarlos o borrarlos en cualquier momento desde la app. Conforme al Reglamento General de Protección de Datos (RGPD) y a la normativa española y europea, tienes derecho de acceso, rectificación, supresión, oposición y portabilidad sobre cualquier dato personal. Para ejercerlos, o para cualquier duda sobre privacidad, escríbenos con el botón **«notificar un fallo»** de aquí abajo.',
    controller: 'Responsable: Javi G.O., autor de la app.',
    updated: 'Última actualización: 17 de diciembre de 2026.'
  },

  category: {
    bodygraph: 'Bodygraph',
    centers: 'Centros',
    channels: 'Canales',
    gates: 'Puertas',
    type: 'Tipo',
    strategy: 'Estrategia',
    authority: 'Autoridad',
    profile: 'Perfil',
    definition: 'Definición',
    center: 'Centro',
    channel: 'Canal',
    gate: 'Puerta',
    activationCol: 'Activaciones',
    planet: 'Planeta',
    signal: 'Señales de alineamiento/desalineamiento',
    signals: 'Señales',
    cross: 'Cruz de encarnación'
  },

  // Short type acronyms for the birth-time band. Language-dependent word order:
  // Spanish "GM" (Generador Manifestante), English "MG". Full type names come
  // from the content pack (promptLabels.type), translated in Phase M turn 2.
  types: {
    abbr: {
      generator: 'G',
      'manifesting-generator': 'GM',
      projector: 'P',
      manifestor: 'M',
      reflector: 'R'
    },
    // Short forms for the saved-charts list, where a long name would otherwise
    // push the row onto a second line.
    short: {
      generator: 'Gen.',
      'manifesting-generator': 'Gen. Man.',
      projector: 'Proy.',
      manifestor: 'Manif.',
      reflector: 'Refl.'
    }
  }
};
