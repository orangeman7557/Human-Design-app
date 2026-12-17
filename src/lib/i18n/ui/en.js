// English UI chrome — Phase M. Mirrors the shape of ui/es.js (the reference
// catalog). English is the default locale, so this is also the fallback for any
// key missing from another language.

export default {
  seo: {
    title: 'Human Design Chart — Calculate Your Chart Free, No Signup',
    description:
      'Calculate your Human Design chart, and anyone else’s, free and without signing up: type, strategy, authority, profile, centers and channels, with an interactive bodygraph.'
  },

  lang: {
    menu: 'Language'
  },

  install: {
    aria: 'Install as App',
    iosTitle: 'Install as App',
    iosMessage: 'Open your browser’s share menu and choose "Add to Home Screen".',
    link: 'install as app'
  },

  home: {
    tagline: 'Calculate your Human Design chart.',
    taglineMore: 'And anyone else’s, free and without signing up.'
  },

  // "What is Human Design?" — discreet link under the tagline that jumps to the
  // first question of the FAQ at the foot of the home, where the initial report's
  // opening (Part A) is the answer.
  whatHd: {
    link: 'What is Human Design?',
    inviteLink: 'Fill in the form',
    inviteRest:
      ' with your date, time and place of birth to calculate your own chart — it’s the way in to explore and learn more about your design.'
  },

  // FAQ at the foot of the home (2026-12-17). Written from the meaning, not from
  // the Spanish: short answers to the doubts someone has in front of the form.
  faq: {
    heading: 'Frequently Asked Questions',
    aiQ: 'Can I ask an AI to explain my chart?',
    aiA: 'Yes. Open any part of your chart, or get to the end of the report, and you’ll find "Learn More Using AI": a ready-made question that opens in Claude, ChatGPT or Perplexity, or that you can paste into whichever AI you use. It carries a link with all of your chart’s data, so the AI reads the whole chart without you copying anything by hand.',
    startQ: 'There’s so much information. Where do I start?',
    startA: 'Stick to three things: your type, your strategy and your authority. That’s the essence, and everything else can wait. Tap the "i" next to each one to see what it means, read your initial report, which is written for beginners, and if you still have questions, ask your AI.',
    typesQ: 'What types of people are there in Human Design?',
    typesA: 'Five, depending on how each one uses energy. Generators have lasting energy for what lights them up; Manifesting Generators too, but faster and juggling several things at once; Manifestors start things and set them in motion; Projectors see other people clearly and know how to guide them; and Reflectors mirror the environment around them. It’s only a broad view, like the ants: within each type everyone is their own world, and the rest of the chart is what fills in the detail.',
    stratQ: 'What are strategy and authority?',
    stratA: 'Strategy is the way of acting that suits your type best: how to step into things without forcing them. Authority is your most reliable way of making decisions: depending on the chart, in the body, in your emotions given time, or in a gut feeling in the moment, among others. Together they are the practical experiment of Human Design: decide with them and watch what changes.',
    dataQ: 'What do I need to calculate my chart?',
    dataA: 'Your date, time and place of birth. The time matters: some parts of the chart change within minutes, so the more exact, the better. The time on your birth certificate is the most reliable.',
    timeQ: 'What if I don’t know my birth time?',
    timeA: 'Tick "Unknown Time" and pick an approximate hour. The app still calculates the chart, and tells you which parts could change with the real time and which types are possible that day.',
    freeQ: 'Is it free? How many charts can I make?',
    freeA: 'It’s free, with no limits: calculate as many charts as you like, without creating an account. The ones you save stay on your device.',
    othersQ: 'Can I look at my partner’s or my family’s charts?',
    othersA: 'Yes. Calculate and save charts for anyone you like, and come back to them whenever you want. With two saved charts you can also see their composite chart: how those two people work together.',
    accuracyQ: 'How do I know the calculation is right?',
    accuracyA: 'Planet positions come from an open-source astronomy engine accurate to the arcminute, and the results have been checked against reference charts from other Human Design calculators.'
  },

  form: {
    name: 'Name',
    birthDate: 'Date of Birth',
    birthPlace: 'Place of Birth',
    birthTime: 'Local Time of Birth',
    approxHint: 'Pick an approximate time to calculate the chart:',
    estimatedHour: 'Estimated Time',
    calcTypesBusy: 'Calculating the day’s types…',
    selectCity: 'Select a city',
    unknownTime: 'Unknown Time',
    errInvalidDate: 'Check the date of birth: it is not a valid date.',
    errNoCity: 'Select a city from the suggestions.',
    calculating: 'Calculating…',
    calculate: 'Calculate Chart',
    clearForm: 'Clear Form'
  },

  city: {
    placeholder: 'Madrid, Bogotá, Berlin, New York…',
    clear: 'Clear place',
    confirmed: 'Place confirmed',
    searching: 'Searching…',
    searchingSlow: 'Still searching…',
    searchError: 'The place search is not responding right now (or you are offline). Please try again in a moment.',
    noResults: 'No results',
    suggestions: 'City suggestions'
  },

  date: {
    group: 'Date of Birth',
    day: 'Day',
    month: 'Month',
    year: 'Year',
    phDay: 'dd',
    phMonth: 'mm',
    phYear: 'yyyy'
  },

  saved: {
    heading: 'Saved Charts',
    empty: 'No saved charts yet.',
    noMatches: 'No charts match your search.',
    rename: 'Rename',
    delete: 'Delete',
    labelsAria: 'Labels',
    searchAria: 'Search charts',
    searchClear: 'Clear search',
    searchLabels: 'Labels',
    searchTypes: 'Types',
    filterAria: 'Filter charts',
    filterRemove: 'Remove the {name} filter',
    localNote: 'Charts are saved on this device.',
    export: 'Download Charts',
    import: 'Import Charts',
    send: 'Send Charts',
    sendSubject: 'HDchart.app · Charts backup',
    sendBody:
      'Attached is the backup of the HDchart.app charts. To restore them, open the app and tap the import button.',
    errSend: 'Could not send the charts: {msg}'
  },


  // Composite chart (Fase 8). Written from the meaning, not mirrored.
  composite: {
    seoTitle: 'Composite Chart · Human Design Chart',
    untitled: 'Composite Chart',
    noData: 'There is no composite chart open. Go back to the home page and pick one.',
    together: 'Together',
    type: 'Type',
    authority: 'Authority',
    profile: 'Profile',
    definition: 'Definition',
    theme: 'Connection Theme (Centers)',
    compType: 'Composite Type',
    compDefinition: 'Composite Definition',
    centers: 'Centers',
    viewAria: 'Bodygraph point of view',
    conn: {
      electromagnetic: 'Electromagnetic',
      companionship: 'Companionship',
      dominance: 'Dominance',
      compromise: 'Compromise'
    },
    connTip: {
      electromagnetic: 'Each person brings one gate',
      companionship: 'Both people have it complete',
      dominance: 'One person has it complete; the other, neither gate',
      compromise: 'One person has it complete; the other, just one gate'
    },
    editNames: 'Edit Names',
    firstName: 'First Name',
    saveNames: 'Save',
    askAi: 'Ask Your AI About This Composite',
    save: 'Save Composite',
    saved: 'Composite Saved',
    shareSheetTitle: 'Human Design Composite Chart',
    shareWarnTitle: 'Before You Share',
    shareWarn:
      'The link carries both people’s birth data (date, time and place). Share it only if both of them are fine with that.',
    shareWarnConfirm: 'Share',
    category: {
      compType: 'Type of the Pair',
      compDefinition: 'Definition of the Pair',
      compTheme: 'Connection Theme',
      compConn: 'Connection Type',
      compOverview: 'Composite Chart'
    },
    tabInd: 'Individual Charts',
    tabComp: 'Composite Charts',
    create: 'Create Composite Chart',
    needTwo: 'You need at least two saved charts to create a composite.',
    empty: 'No composite charts yet. Create one from two of your saved charts.',
    noMatches: 'No composites match your search.',
    defShort: {
      'no-definition': 'No Definition',
      single: 'Single Definition',
      split: 'Split Definition',
      'triple-split': 'Triple Split Definition',
      'quad-split': 'Quadruple Split Definition'
    },
    themeTip: 'Connection theme: {defined} centers defined together, {open} open',
    newTitle: 'New Composite Chart',
    newSubA: 'Pick two charts. The first one is ',
    newSubMid: ' and the second ',
    newSubEnd: '.',
    search: 'Search',
    swap: 'Swap A and B',
    cancel: 'Cancel',
    confirm: 'Create',
    duplicate: 'You already have a composite of {a} and {b} in this order. Create another one?',
    createError: 'Couldn’t create the composite chart: {msg}',
    duplicateConfirm: 'Create Another',
    deleteMessage: 'Delete the composite “{name}”? The individual charts stay as they are.',
    backupFull:
      'The automatic backup is full and no longer saves changes. Download your charts with the button below so you don’t lose them.'
  },
  labels: {
    // Keyed, not a plain list — see the note in es.js.
    defaults: {
      family: 'Family',
      partner: 'Partner',
      friends: 'Friends',
      work: 'Work',
      study: 'Study'
    },
    manage: 'Create / edit labels…',
    managerTitle: 'Labels',
    managerSubtitle: 'Create, rename, reorder and delete your labels.',
    managerAria: 'Manage labels',
    add: 'Add',
    newPlaceholder: 'New label…',
    close: 'Close',
    rename: 'Rename',
    delete: 'Delete',
    renameTitle: 'Rename Label',
    renamePlaceholder: 'Label name',
    renameConfirm: 'Save',
    deleteTitle: 'Delete Label',
    deleteMessage: 'Delete the label "{name}"? It will be removed from all charts.',
    deleteConfirm: 'Delete',
    duplicate: 'A label with that name already exists.',
    emptyList: 'No labels yet. Create the first one below.'
  },

  dialog: {
    ok: 'OK',
    cancel: 'Cancel',
    rename: { title: 'Rename Chart', placeholder: 'Chart name', confirm: 'Rename' },
    delete: {
      title: 'Delete Chart',
      message: 'Delete the chart "{name}"? This cannot be undone.',
      confirm: 'Delete'
    },
    importImported: '{n} chart(s) imported.',
    importDuplicates: '{n} skipped (already saved).',
    importInvalid: '{n} discarded (incomplete data).',
    importBadFormat: 'The file is not in the expected format.'
  },

  footer: {
    privacy: 'privacy'
  },

  chart: {
    namedTitle: '{name} · Human Design Chart',
    seoTitle: 'Your chart · Human Design Chart',
    seoDesc:
      'Your Human Design chart: interactive bodygraph with type, strategy, authority, profile, centers and channels.',
    untitled: 'Your Chart',
    noName: 'Untitled',
    timeApprox: '~{time} (time unknown)',
    timeUnknownNote:
      'No birth time: the profile, the cross and some of the gates depend on it, and sometimes the type and authority do too.',
    dayAlso: 'Also possible that day: {values}',
    dayStable: 'Same all day: {list}.',
    dayField: {
      type: 'type',
      authority: 'authority',
      profile: 'profile',
      definition: 'definition',
      cross: 'cross'
    },
    noBirthData: 'No birth data. Go back to the home page and fill in the form.',
    calculating: 'Calculating…',
    errorPrefix: 'Error: {msg}',
    backToForm: 'Back to the Form',
    errImageGen: 'Could not generate the image.',
    errImageTimeout: 'The image took too long to generate. Please try again.',
    errSave: 'Could not save: {msg}',
    errShare: 'Could not share the link: {msg}',
    errDownload: 'Could not download the image: {msg}',
    errPdf: 'Could not generate the PDF: {msg}',
    back: 'Back',
    menu: 'Options',
    menuNew: 'New',
    reportAria: 'Initial Report',
    save: 'Save Chart',
    renameChart: 'Rename Chart',
    savedAria: 'Chart Saved',
    dlgSaveTitle: 'Save Chart',
    dlgSavePlaceholder: 'Chart name',
    dlgSaveConfirm: 'Save',
    shareSheetTitle: 'Human Design Chart',
    shareFallbackTitle: 'Chart Link',
    shareLink: 'Share Link',
    linkCopied: 'Link copied',
    generatingImage: 'Generating image…',
    downloadImage: 'Download Image',
    hBodygraph: 'Bodygraph',
    hCenters: 'Centers',
    hCross: 'Cross',
    hHangingGates: 'Hanging Gates',
    hangingTip: '{a} gates in undefined centers\n{b} gates in defined centers',
    essentials: 'The Essentials',
    deeper: 'Going Deeper',
    actsSub: 'Each planet activates a gate and a line. The **white** (personality) is the part of you that you recognise; the **red** (design) is the part that works without you noticing.',
    hActivations: 'Planetary Activations',
    definedCenters: 'Defined Centers',
    completeChannels: 'Complete Channels',
    noneM: 'None',
    noneF: 'None',
    showMore: 'Show More',
    showLess: 'Show Less',
    colPersonality: 'Pers.',
    colDesign: 'Design',
    colWeight: 'Weight',
    tipPersonality: 'Personality: set at the moment of birth',
    tipDesign: 'Design: set ~88 days before birth\n(88° of solar arc)',
    tipWeight: 'Relative influence of the activation\n(Sun and Earth weigh more)',
    whatBodygraph: 'What the bodygraph is',
    whatType: 'What type is',
    whatStrategy: 'What strategy is',
    whatAuthority: 'What authority is',
    whatProfile: 'What profile is',
    whatCenters: 'What the centers are',
    whatChannels: 'What channels are',
    whatGates: 'What gates are',
    whatActivations: 'What activations are',
    whatPersonality: 'What Personality is',
    whatDesign: 'What Design is',
    whatWeight: 'What weight is',
    whatSignals: 'What the signals are',
    whatCross: 'What the incarnation cross is',
    moreStrategy: 'More about this strategy',
    moreAuthority: 'More about this authority',
    moreProfile: 'More about this profile',
    moreDefinition: 'More about this definition',
    moreSignals: 'More about these signals',
    tipSignalAligned: 'Alignment',
    tipSignalMisaligned: 'Misalignment',
    infoOf: 'Info: {name}',
    moreCross: 'More about this incarnation cross',
    // Split around the info-dot glyph, which is rendered as the icon itself.
    startHint:
      'New to Human Design? Start by reading [your initial report](section:start).\nAnd whenever you want to go further, [take your chart to your AI](section:handoff) and ask it anything.',
    startHintNever: "Don't show again"
  },

  storage: {
    link: 'learn more',
    title: 'How Charts Are Stored',
    p1a: 'Saved charts live on this device, inside the browser’s storage. There are no accounts and no cloud: nobody else can see them. Because some browsers clear that storage aggressively, the app uses a ',
    p1b: 'first-party technical cookie',
    p1c: ' (no tracking, no third parties) to keep your saved charts around longer and restore them.',
    p2: 'If you clear the cookies or the site data in your browser, your charts are gone for good.',
    p3: 'To keep a manual copy of your charts, or to move them to another browser or device, use the download and import buttons next to this note.'
  },

  bug: {
    // Deliberately NOT a literal rendering of ui/es.js: the Spanish is chatty
    // and first-person, and translated word-for-word it came out stiff. Same
    // voice, English phrasing. Sentence case in the title (author, jul 2026):
    // it is a sentence, not a label.
    link: 'report a bug',
    introBug: 'The more detail the better — the clearer it is, the likelier I can reproduce it and fix it. (Your device and browser come attached automatically, so don\u2019t bother typing them.)',
    introIdea: 'Tell me what you have in mind, in as much detail as you like. The clearer it is, the likelier I can actually build it. (Your device and browser come attached automatically, so don\u2019t bother typing them.)',
    labelBug: 'What happened?',
    phIdeaInput: 'Tell me :)',
    aria: 'Report a bug or send a suggestion',
    title: 'Report a bug or Send a suggestion',
    thanks: 'Got it \u2014 thank you!',
    thanksNote: 'I\u2019ll look at it as soon as I can. There\u2019s no auto-reply, so don\u2019t worry if nothing comes back.',
    close: 'Close',
    what: 'What\u2019s this about?',
    kindAria: 'Report type',
    kindBug: 'Report a bug',
    kindIdea: 'Send a suggestion/message',
    phIdea: 'What\u2019s on your mind',
    phBug: 'What you were doing, what you expected, what actually happened \u2014 and how to trigger it again, if you know…',
    name: 'Name (optional)',
    email: 'Email (optional)',
    send: 'Send',
    sending: 'Sending…',
    errEmpty: 'Tell me what happened first.',
    errSend: 'That didn\u2019t send. Give it another go in a moment.',
    errNet: 'No connection, or the send failed. Try again in a moment.',
    subjectBug: 'Bug',
    subjectIdea: 'Suggestion',
    subjectPrefix: 'Human Design Chart \u00b7 reports'
  },

  about: {
    link: 'about',
    donateLink: 'say thanks',
    donateHeading: 'Say Thanks',
    donateAria: 'Say Thanks',
    donateIntro: 'If you find the app useful and feel like saying thanks or chipping in, go for it!',
    donateWays: 'Here are two ways:',
    // Inline link in the "about" modal that opens the donate modal.
    contribA: 'If you feel like contributing or simply saying thanks, you can do so ',
    contribLink: 'here',
    contribB: '.',
    // Closing line of the donate modal → opens "report a bug" preset to a message.
    messageA: 'You can also ',
    messageLink: 'send me a message',
    messageB: ' if you like.',
    aria: 'About',
    title: 'About',
    licenseA: 'Source-available project, ',
    licenseB: 'free for non-commercial use',
    licenseC: '. (PolyForm Noncommercial 1.0.0)',
    // Not a literal rendering of the Spanish: that line's joke is a pun on
    // "sin ánimo de lucro" stretched to "sin ánimo de nada", which dies in
    // translation. This keeps the shrug, not the words.
    madeA: 'App made by Javi G.O., with a little help from AI. Non-profit — and non-anything-else, really: I built it because I felt like it, like the textbook ',
    madeType: 'Manifestor',
    madeB: ' I am :)',
    wishA: 'I hope the app serves you well.',
    wishB: 'And may you live happily with your design, dear human!',
    disclaimer: 'An independent project with no affiliation to any organization. Any trademarks belong to their respective owners. All content presented is informational and does not replace professional advice.',
    coffee: 'Buy Me a Coffee',
    loveBase: 'Send Me Love!',
    loveMore: 'Send Me <strong>MORE</strong> Love!',
    thanks: [
      'Thank you! \u2764\ufe0f',
      'I receive it! \ud83d\udc9b',
      'What a treat! \ud83d\udc96',
      'So much affection!! \ud83d\udc97\ud83d\udc97',
      'Olé, olé, olé!! \u2764\ufe0f\ud83d\udc9b\ud83d\udc9c',
      'I’m going to burst!!! \ud83d\udca5\ud83d\udc96\ud83d\udca5'
    ],
    loveOne: 'love received',
    loveMany: 'loves received',
    senderOne: 'dear human',
    senderMany: 'dear humans',
    fromWord: ' from '
  },

  drawerUi: {
    back: 'Back',
    close: 'Close',
    resize: 'Drag to resize'
  },
  ai: {
    heading: 'Learn More Using AI',
    angleChart: 'About This Chart',
    angleGeneral: 'General Info',
    angleHint: 'This selection determines the prompt that is used.',
    switchAi: 'Change AI',
    openAi: 'Use AI',
    copyPrompt: 'Copy Prompt',
    copied: 'Copied',
    showPrompt: 'View/edit prompt',
    hidePrompt: 'Hide Prompt',
    otherNote: 'For other AIs, use "Copy prompt" and paste it wherever you like.'
  },

  reportUi: {
    eyebrow: 'Your Personalized Initial Report',
    title: 'Get to Know Your Design',
    shareAria: 'Share a Link to the Report',
    pdfAria: 'Download the Report as PDF',
    pdfBusy: 'Generating PDF…',
    toc: {
      intro: 'What Human Design Is',
      experiment: 'A Life Experiment',
      chart: 'Bodygraph',
      birthTime: 'Birth Time',
      type: 'Your Type',
      centers: 'Your Centers',
      strategy: 'Your Strategy',
      authority: 'Your Authority',
      profile: 'Your Profile',
      definition: 'Your Definition',
      practice: 'Living Your Design'
    },
    sectionsAria: 'Report Sections',
    tagDefined: 'Defined',
    tagOpen: 'Undefined',
    learnMore: 'Learn More',
    closingNote:
      'This report is a first impression of your Human Design. To go deeper, use the “Learn More Using AI” option, where you have a suggested prompt that asks your AI for a full, well-grounded report on your chart. The link at the end of the prompt carries all your chart data, so there is nothing to add; if you like, you can edit the prompt to focus it on what interests you most.',
    pdfDefined: 'DEFINED',
    pdfOpen: 'UNDEFINED',
    pdfLinkTitle: 'YOUR CHART ON HDCHART.APP',
    pdfLinkBody: 'Open this link to come back to your interactive chart. You can also use it to share your chart with your AI: it carries all your chart data.',
    showPrompt: 'View/edit prompt',
    hidePrompt: 'Hide Prompt'
  },

  privacy: {
    seoTitle: 'Privacy · Human Design Chart',
    seoDesc:
      'How the Human Design Chart app handles your data: your chart is calculated on your device, with no accounts and no data selling; usage is measured only with anonymous, aggregate counters.',
    back: '← back',
    home: 'home',
    title: 'Privacy',
    lead: 'This app is built to run on your device. Your chart is calculated in your own browser, and your birth details are stored only on your machine. Below we explain, in plain language, what happens to your data.',
    h1: 'What Stays on Your Device',
    p1: 'The details you enter (name, date, time and place of birth) and the charts you save are stored **locally in your browser** (using `sessionStorage` and `IndexedDB`). They are not sent to any server to calculate the chart: all of the astronomical calculation happens on your own device.',
    p2: 'So that an automatic browser clean-up does not delete your saved charts (some browsers, such as Safari on iPhone and iPad, clear the storage of sites that have not been visited for a few days), the app also keeps a backup of those charts in a **first-party technical cookie**. That cookie also lives in your browser, contains only the data of your saved charts, and is not used to identify or track you.',
    p3: 'You can delete it all whenever you like: remove each saved chart from within the app, or clear this site’s data (including cookies) in your browser settings. Doing so removes everything, backup included.',
    h2: 'What Leaves Your Device (and When)',
    l1: '**City search.** When you type your place of birth, the text you type is sent to the [Open-Meteo](https://open-meteo.com/) geocoder (data from [GeoNames](https://www.geonames.org/), CC BY 4.0) and, if it does not respond or cannot find the place, to [Photon](https://photon.komoot.io/) (a komoot service; data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)) to offer you suggestions. Only that text is sent; it is not accompanied by your date or time of birth.',
    l2: '**Bug report form.** If you choose to use it, whatever you write (and, optionally, your name and email) is sent together with technical details about your browser, via the [Web3Forms](https://web3forms.com/) service, so that we can read your message. This only happens if you submit it.',
    l3: '**Taking your chart to an AI.** If you use the option to explore your chart with an AI, the app opens the AI service you choose with a text of your chart already prepared. From that point on, your data is governed by that service’s privacy policy, not by this one.',
    lShare: '**Sharing your chart.** The share link carries your birth details (date, time and place) and the chart’s name, if it has one: that is how the other person can see your chart without anything being stored on a server. Anyone who gets the link can see those details, and so can the services it passes through (such as the messaging app you send it with). Share it only with people you choose. A **composite chart** link carries the birth details and first names of **both people**: share it only if both are happy with that.',
    l4: '**Backup of your charts.** When the backup described above is created or restored, your saved charts travel encrypted to our server, which returns them converted into the cookie and **does not store them**: there is no database and no record of your charts on the server. Outside those two moments, the cookie holding your charts is not sent as you browse the app.',
    l5: '**Anonymous usage measurement.** To know roughly how many people use the app and get a general sense of how it is used (visits, charts calculated, language, and what kind of site people arrive from, such as a search engine or a social network, never the exact address), the app sends a few **aggregate, anonymous counters**. They carry no cookies, no identifiers and nothing from your chart or your birth details: they only add up "this happened once". They cannot be used to work out who you are or which chart you looked at, and no third parties are involved.',
    h3: 'Hosting',
    p4: 'The app is served through **Cloudflare**. Like any web server, its network may temporarily log technical connection data (such as the IP address) for security and operational purposes. We do not use those logs to identify or track you.',
    h4: 'What We Don’t Do',
    p5: 'We use no tracking cookies, no advertising and no individual profiling. The app’s only cookie is the technical backup described above, and the only measurement is the anonymous, aggregate counting described above (with no way to identify you and no third parties). There are no user accounts. We do not sell or share your data with third parties.',
    h5: 'Your Rights',
    p6: 'Because your chart data lives on your device, you are in direct control: you can view, change or delete it at any time from within the app. Under the EU General Data Protection Regulation (GDPR) and Spanish data protection law, you have the right to access, rectify and erase your personal data, to object to and restrict its processing, and to data portability. To exercise those rights, or for any privacy question, write to us using the **“report a bug”** button below.',
    controller: 'Data controller: Javi G.O., the author of the app.',
    updated: 'Last updated: 17 December 2026.'
  },

  category: {
    bodygraph: 'Bodygraph',
    centers: 'Centers',
    channels: 'Channels',
    gates: 'Gates',
    type: 'Type',
    strategy: 'Strategy',
    authority: 'Authority',
    profile: 'Profile',
    definition: 'Definition',
    center: 'Center',
    channel: 'Channel',
    gate: 'Gate',
    activationCol: 'Activations',
    planet: 'Planet',
    signal: 'Alignment/misalignment signals',
    signals: 'Signals',
    cross: 'Incarnation Cross'
  },

  types: {
    abbr: {
      generator: 'G',
      'manifesting-generator': 'MG',
      projector: 'P',
      manifestor: 'M',
      reflector: 'R'
    },
    // Short forms for the saved-charts list, where a long name would otherwise
    // push the row onto a second line.
    short: {
      generator: 'Gen.',
      'manifesting-generator': 'Man. Gen.',
      projector: 'Proj.',
      manifestor: 'Manif.',
      reflector: 'Refl.'
    }
  }
};
