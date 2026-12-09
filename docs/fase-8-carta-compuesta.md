# Fase 8 — Carta compuesta: especificación

Documento vivo de la fase de definición (iniciada el 2026-12-09). Recoge las decisiones del autor pregunta a pregunta; nada de esto está construido todavía. El planteamiento original del autor está en el hilo del proyecto del 2026-12-09.

## Decisiones

### 1. Qué es de cada persona y qué es de la pareja (2026-12-09)
- **Cada lado (A y B)** muestra lo individual: tipo (solo el activo), autoridad y perfil. Nunca se tachan.
- **Franja central «Juntos»** con el **tipo** y la **definición** de la compuesta (los mismos para los dos).
- Comprobado en fuentes de Diseño Humano: la compuesta tiene definición y tipo propios (Ra Uru Hu, «otro ser»), sin estrategia ni autoridad propias; cada persona sigue decidiendo por su autoridad. Perfil y autoridad son siempre individuales. Lo más usado al leer una compuesta son los cuatro tipos de conexión de canal (electromagnético, compañía, dominancia, compromiso) y el tema de conexión (centros definidos juntos: 9-0 … 5-4). Fuente: <https://www.gethumandesign.com/docs/relationships/how-charts-combine/>.
- Consecuencia: la definición de cada lado se muestra individual, sin tachar; la definición de la pareja vive en la franja central (sustituye a la idea inicial de tachar la definición en cada lado).

### 2. Estados de los centros y colores (2026-12-09)
- Cinco estados, no cuatro: definido solo por A, solo por B, por los dos (cada uno por separado), **solo juntos** (ninguno lo define por separado; lo define un canal completado entre los dos) y por ninguno.
- **Bodygraph:** A azul, B verde, los dos blanco; **solo juntos = centro partido en diagonal azul/verde** (eco del canal electromagnético mitad azul, mitad verde); ninguno = gris indefinido de siempre. Sin colores habituales de centro ni de Personalidad/Diseño.
- **Chips de centros de cada lado:** dorado = esa persona lo define; **color del otro** = pasa a estar definido gracias al otro (porque él lo define o porque se define juntos); gris = sigue abierto. En el lado de A, verde se lee «lo que te trae B»; en el de B, azul «lo que te trae A».
- Se descarta el rosa para «activado en la compuesta»: choca con el rosa de Diseño de las activaciones.

### 3. Vista «A» / «B» del toggle (2026-12-09)
- Toggle de tres secciones encima del bodygraph: A · Juntos · B; por defecto **Juntos**, donde todo pesa igual.
- **Vista A** (B simétrica): todo lo de A a plena intensidad (azul; blanco lo compartido con B).
- **Destacado** (halo o trazo más grueso) lo que B cambia en A: (1) puertas puente, es decir, puertas de B que completan un canal con una puerta de A (electromagnéticos); (2) centros que pasan a estar definidos para A.
- **Intensidad normal:** canales completos de B que A no tiene (B también condiciona a A ahí).
- **Apagado:** el resto de B (puertas sueltas que no completan nada con A).
- Silueta de A resaltada, la de B atenuada.

### 4. Canales, puertas y franja «Juntos» (2026-12-09)
- Chips de canal pintados por mitades según quién tiene cada puerta: **electromagnético** mitad azul, mitad verde; **compañía** blanco; **dominancia** entero del color de quien tiene el canal; **compromiso** 75 % blanco y 25 % de color, en el lado que toque (ver nota abajo).
- Un único cajetín **«Canales completos»** con cuatro subsecciones de una línea: electromagnéticos, compañía, dominancia y compromiso. Pinchar el subtítulo abre su drawer explicativo (4 textos nuevos por idioma).
- Debajo, las puertas colgantes de la pareja con el color de quien las tiene.
- **Franja «Juntos»:** tipo, definición y **tema de conexión** (centros definidos juntos frente a abiertos: 9-0, 8-1, 7-2, 6-3, 5-4). Cada uno con su propio drawer explicativo, en la línea de los existentes.
- Nota sobre el compromiso: la puerta que solo tiene una persona es siempre de quien tiene el canal entero (la otra persona aporta una puerta que ya es compartida). Si se sigue la regla «cada mitad, del color de quien tiene esa puerta», el 25 % de color es de quien tiene el canal entero. Confirmado por el autor: el 25 % de color es de quien tiene el canal entero, en el lado de la puerta que solo tiene esa persona.

### 5. Textos de los drawers (2026-12-09)
- **Puertas y canales:** se reutiliza la esencia actual **sin tocarla** (la 2ª persona se lee bien aunque la carta sea de otro, observación del autor de 2026-08). Solo cambia la línea de estado final: coda de compuesta («La aporta B», «Canal electromagnético: A pone la 20 y B la 34») y, en canales, el tipo de conexión con su enlace.
- **Centros:** se reutilizan la función (`fn`) y el texto actual de definido/indefinido que corresponda a cada persona, más una frase por estado desde el punto de vista de cada uno (unas 8 plantillas cortas con el nombre del centro como hueco). Solo se muestra el estado que toca.
- Volumen: unas **25 frases nuevas por idioma** (8 estados de centro, codas de puerta y canal, 3 drawers de la franja «Juntos» y 4 de los tipos de conexión). Se descartan los ~700 textos propios.

### 6. Qué guarda una compuesta (2026-12-09)
- La compuesta guarda **una copia** de los datos de nacimiento de A y de B (más nombre, etiquetas, orden y fecha), no referencias a las individuales. Es autónoma: sobrevive a borrar una individual, a exportar/importar y a la bóveda-cookie, sin remapear ids (mismo criterio que las etiquetas por nombre).
- Renombrar o corregir una individual **no** afecta a las compuestas ya creadas; para corregir, se borra y se vuelve a crear.
- Riesgo: cada compuesta pesa en la cookie como dos cartas, y el techo (~11 KB) llega antes. **COD-3 (aviso de cookie llena) se hace dentro de esta fase.**

### 7. Pestaña de compuestas en la home (2026-12-09)
- **Pestañas** a la derecha del filtro (se estrecha el buscador): iconos de línea fina, una persona (individuales, abierta por defecto) y dos personas (compuestas), cada uno con un número pequeño de cuántas cartas hay.
- **El icono del tipo cambia**: de persona a **hexágono** (uno para el tipo individual, **dos hexágonos** para el tipo de la pareja) en filas y filtro. El icono de persona queda reservado para «carta individual».
- **Fila de compuesta:** línea 1, solo el nombre que le dio el usuario (por defecto «José + María»), sin los nombres completos; línea 2, tipo de la pareja (icono de dos hexágonos) y tema de conexión (con su propio icono pequeño, a definir en el mockup); línea 3, etiquetas, igual que en las individuales.
- **Etiquetas:** una sola lista compartida entre las dos pestañas, con el mismo gestor. En compuestas, el filtro de tipo filtra por el tipo de la pareja.
- **Al volver de una carta:** se conservan la pestaña activa y los filtros de etiquetas y de tipo; el texto del buscador se borra. Solo durante la sesión del navegador (sessionStorage).

### 8. Ventana de creación (2026-12-09)
- Lista de individuales con buscador; la primera que se pulsa es **A** (marca azul) y la segunda **B** (marca verde); volver a pulsar desmarca; una carta no puede ser A y B; botón **⇄** para intercambiar sin desmarcar.
- Con menos de dos individuales guardadas, «Crear compuesta» desactivado con una frase explicativa.
- Al pulsar «Crear» se pide el nombre, con la sugerencia «José + María» (primera palabra de cada nombre), editable.
- Pareja repetida en el mismo orden: aviso («Ya tienes una compuesta de José y María, ¿crear otra?»), pero se deja crear. En orden inverso no se avisa (cambia el punto de vista).
- Cartas con hora desconocida: permitidas; ese lado lleva el ⚠ dorado y la nota, como en la individual.
- Al crear: se guarda y se abre directamente; al volver, la home está en la pestaña de compuestas.

### 9. Dirección, menú, enlace compartible y prompts (2026-12-09)
- **Dirección:** `/<lang>/composite` (corta, la misma en los dos idiomas). Los datos llegan como en la individual (sessionStorage), sin nada personal en la URL salvo en el enlace compartido.
- **Menú ☰** (cabecera idéntica a la individual): imagen PNG; instalar y enlaces del pie; **Renombrar** en lugar de «Guardar»; **Preguntar a tu IA sobre esta compuesta** (handoff con las dos cartas y lo que forman juntas); **Compartir enlace**. Sin informe en esta versión.
- **Enlace compartible (decisión del autor: tiene que haberlo):** `/<lang>/composite?n=…&a=…&b=…` con los datos de nacimiento de las dos personas, mismo formato terse que el individual. Quien lo abre ve la compuesta y puede guardarla (encaja con la copia de la decisión 6). Privacidad: ampliar la frase de PRO-7 a «dos personas» y un aviso corto la primera vez que se copia. Vista previa con título fijo («Carta compuesta · HDchart.app»), **sin cálculo en el Worker** en esta versión.
- **JSON legible por IA de la compuesta: prioridad alta, en cuanto se pueda** (el autor quiere que el enlace se comparta y la IA lo lea). Va en una pieza propia justo después de esta fase, tras medir el coste de cómputo del enlace individual en el Worker (decisión diferida de BACKLOG, 2026-08-08); la compuesta dobla ese coste (dos cartas por visita).
- **Prompts de los drawers:** el ángulo general no cambia. El ángulo «con esta carta» tiene variante de compuesta: describe a A y B (tipo, perfil, autoridad), lo que forman juntos (definición, tema) y el estado del elemento en la compuesta (quién aporta la puerta, tipo de conexión del canal, quién define el centro y para quién es nuevo). **Mientras no exista el JSON de la compuesta, los prompts escriben los datos completos y no remiten al enlace** (la IA vería una página vacía). Unas 6 plantillas nuevas por idioma, probadas con el relleno más largo.

### 10. Revisión del mockup (2026-12-09, primera ronda) — **sustituye** a lo anterior donde choque
- **Colores:** A azul `#6fa3e6`, B verde `#6ec48a`, **los dos = rayas diagonales azul/verde** (centros, canales de compañía, puertas colgantes compartidas, mitades de canal); **solo juntos = dorado** (`--accent`). Se abandonan el blanco para «los dos» y el centro partido en diagonal (cambian las decisiones 2 y 4).
- **Lados:** tipo individual como texto llano (sin chip ni ✓). Cajetín de centros con título «Centros (4 → 7)», sin nombre. Chips de centros: activo propio = color de esa persona (azul en A, verde en B, ya no dorado); lo que define el otro = color del otro; solo juntos = dorado; abierto = gris. La definición individual, en el color de la persona.
- **Franja «Juntos»** más estrecha; «Tema» pasa a **«Tema (centros)»** con solo el valor (7-2); la explicación («7 centros definidos juntos») va en su drawer.
- **Cabecera:** título alineado a la izquierda, como en la individual, con un **lápiz** que abre «Editar nombres»: nombre de la carta, y nombre y apellidos de A y de B por separado. Por defecto, primera palabra = nombre y el resto = apellidos (vacío si solo había una). El nombre es el que sale en el toggle. Como el lápiz ya edita el nombre de la carta, **«Renombrar» sale del menú ☰** (propuesta, pendiente de confirmar).
- **Chips de canal:** electromagnéticos = cada mitad del color de quien aporta esa puerta, en el orden de las puertas (6 de A y 59 de B → azul-verde; 20 de B y 57 de A → verde-azul), **con reborde dorado**. **Compromiso (cambia la decisión 4):** 75 % del color de quien tiene el canal entero y 25 % del color de quien tiene una sola puerta, en el lado de esa puerta (A aporta la 26 y B tiene el 26-44 → 25 % azul, 75 % verde). Compañía = rayas.
- **Vista A (y B, simétrica), cambia la decisión 3:** todo lo de A en azul, también lo que comparte con B (lo común no se destaca). Con **halo dorado** lo nuevo para A: canales que A no tiene completos (también los de dominancia de B), puertas puente de B y centros nuevos. Centro nuevo que define B = verde con halo dorado; centro solo juntos = dorado con halo. Puertas de B que **deshacen un split o isla** de A, además, con **aro rosa** (como el panel de la definición split). Puertas sueltas de B, apagadas.
- **Siluetas:** dos bustos superpuestos, B desplazado a la derecha y detrás. En la vista A se refuerza la azul; en la B se refuerza la verde y pasa delante.
- **Leyenda** bajo el bodygraph: José · María · Los dos · Solo juntos (en las vistas A/B, además «Nuevo para…» y «Une su split»).
- **Home:** pestañas sin número; icono de tipo compuesto con los dos hexágonos más montados (menos ancho).
- **Ventana de creación:** el nombre editable de la carta va abajo, junto a Cancelar/Crear; desaparece el paso posterior de nombre (solo queda el aviso de pareja repetida).
- **Escritorio:** más ajustado, como la carta individual: columna A (datos + centros) · centro (Juntos + toggle + bodygraph) · columna B.
- Mockup rehecho en `docs/mockups/fase-8/v2/`.

### 11. Revisión del mockup (2026-12-09, segunda ronda): bodygraph. **Sustituye** a la 10 donde choque
- **«Juntos» pasa a «Juntas»** en la interfaz (franja, toggle, «Solo juntas»); en inglés, «Together».
- **El dorado marca la chispa y lo que solo surge entre las dos personas.** En la **vista Juntas**, halo dorado en los canales electromagnéticos y en los centros solo juntas (rellenos de dorado).
- **Vista A (B simétrica):** en verde solo lo nuevo que aporta B, nunca lo que ya tienen ambas. Halo dorado **solo** en: canales electromagnéticos; centros que aporta B (relleno verde + halo); centros solo juntas (relleno dorado + halo). Los canales de dominancia de B, en verde y sin halo. Las puertas puente que **cierran un split o isla** de A van con el **círculo relleno de dorado y halo dorado** (sustituye al aro rosa). El resto de puertas puente, con su aro verde normal.
- **Leyenda:** A · B · **Ambos** · Solo juntas; en las vistas A/B, además **Nuevo** y **Une split**; en Juntas, **Chispa**.
- **Siluetas:** la forma no cambia; la verde, más suave (destacaba demasiado). La azul está bien.
- Mockup del bodygraph rehecho en `docs/mockups/fase-8/v3/` (Juntas, José, María).

### 12. Leyenda del bodygraph (2026-12-09). **Sustituye** a la leyenda de la 11
- **Vista Juntas:** solo el cuadrado dorado «Solo juntas».
- **Vista A:** cuadrado dorado «Solo juntas», cuadrado verde «Aporta María» (el nombre de B) y el círculo dorado «Une split».
- **Vista B:** igual, con el cuadrado azul «Aporta José» (el nombre de A).
- Si en una carta no hay ningún centro solo juntas o ninguna puerta que una un split, esa entrada no se muestra.

### 13. Últimos ajustes antes de construir (2026-12-09)
- **«Renombrar» se queda en el menú ☰**, además del lápiz (no molesta duplicado).
- **Leyenda: pendiente de revisar al final**, con la página construida. Se construye como dice la 12, pero el autor se inclina por quitarla del todo: resaltar en dorado el borde de «Juntas» del selector cuando está seleccionado, y explicar «une split» con un tooltip sobre la puerta (al menos en escritorio).
- Forma de trabajo: piezas 1 a 6 seguidas, sin pedir validación entre piezas salvo problemas; cada pieza deja actualizados los ficheros de estado por si algo se queda a medias. El autor valida en staging al terminar la 6.

## Plan de construcción (aprobado 2026-12-09)

Estado: rama `fase8-composite` (worktree). Cada pieza terminada se marca aquí con ✓.
Por piezas, cada una con su commit en `staging` y validada por el autor antes de la siguiente; nunca de golpe.
1. ✓ **Cálculo** (`lib/hd/composite.js` + tests): dueño de cada puerta, canales de la pareja y su tipo de conexión, centros y estados, definición, tipo, tema, puertas puente y puertas que cierran un split. Sin interfaz.
2. ✓ **Guardado**: tabla de compuestas en Dexie (con copia de los datos), exportar/importar, bóveda-cookie y COD-3.
3. ✓ **Home**: pestañas, iconos (hexágonos), lista de compuestas con buscador, filtro y etiquetas, memoria de pestaña y filtros, ventana de creación.
4. ✓ **Bodygraph en modo compuesto**: colores, rayas, dorado y halos, vistas, siluetas y leyenda.
5. ✓ **Página `/composite`**: cabecera con editor de nombres, lados, franja Juntas, toggle, centros, canales, puertas, activaciones; móvil y escritorio.
6. ✓ **Textos y drawers** (es y en): estados de centro, codas, drawers nuevos, prompts de compuesta.
7. ✓ **Enlace compartible**, privacidad, vista previa fija y analítica: enlace con aviso de privacidad la primera vez, vista previa «Carta compuesta · HDchart.app» con noindex, eventos `comp`/`compsave`, y frase de la compuesta en la política de privacidad. **Versión:** pendiente de que el autor la fije (propuesta: 1.6.0).
**Pendiente de revisar al final (decisión 13):** quitar la leyenda y dejar solo el borde dorado de «Juntas» (ya puesto) más un tooltip en las puertas que cierran un split.

8. ✓ **JSON para IA** de la compuesta (`lib/hd/composite-json.js`): el Worker lo embebe en `/<lang>/composite?…` (y lo da en crudo con `Accept: application/json`), y los prompts «con esta carta» añaden el enlace. Coste medido el 2026-12-09: unos 1,3 ms por compuesta en caliente (0,8 ms una carta), frente al límite de 10 ms del plan gratuito; el primer cálculo en un isolate frío ronda los 40 ms, igual que ya pasa con la carta individual.

## Riesgos y puntos abiertos para la construcción
- Rendimiento: dos `computeChart` por compuesta en cliente (despreciable); en la lista, el tipo y el tema de la pareja se desnormalizan en el registro, como el `type` de las individuales.
- La página de carta individual ya tiene ~2.900 líneas: la compuesta debe reutilizar componentes (Bodygraph con modo compuesto, chips, drawers) en lugar de copiar la página (COD-4).
- El Bodygraph necesita un modo compuesto: colores por persona, centro partido en diagonal, doble silueta, intensidades por vista y halo de destacado.
- Paridad de catálogo es/en para todos los textos nuevos (test existente).

## Mockup (2026-12-09)
Primera versión en `docs/mockups/fase-8/` (01 home individuales · 02 home compuestas · 03 ventana de creación · 04 nombre y aviso de pareja repetida · 05 compuesta en móvil · 06 vista de A · 07 drawer de centro · 08 escritorio). Pendientes de revisión del autor. Datos reales: la carta del autor como A y una carta de ejemplo (1987-08-22, 18:15, Barcelona) como B; la compuesta sale Generador manifestante, definición única, tema 7-2, con los cinco estados de centro y los cuatro tipos de conexión.
Propuestas del mockup que no se decidieron en las preguntas: el toggle muestra los nombres de pila con su punto de color en lugar de «A» y «B»; colores A `#6fa3e6`, B `#6ec48a` (el token `--success`, hoy sin uso); en el bodygraph las puertas activas son un círculo oscuro con el borde del color de quien las tiene y el número en blanco; los números de puertas inactivas sobre centros coloreados van en gris muy oscuro.
