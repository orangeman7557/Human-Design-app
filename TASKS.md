# Tasks

Estado actual del proyecto de un vistazo. Es corto a propósito: se lee entero al inicio de cada sesión.

- **Lista de trabajo viva:** [`docs/plan-mejora.md`](./docs/plan-mejora.md) (se trabaja de arriba abajo, una pieza por turno).
- **Decisiones diferidas y deuda:** [`BACKLOG.md`](./BACKLOG.md) (se consulta con `grep` cuando haga falta).
- **Histórico completo** (crónica de todas las fases y versiones, congelada a 2026-11-13): [`docs/archivo/TASKS-hasta-2026-11.md`](./docs/archivo/TASKS-hasta-2026-11.md) y [`docs/archivo/BACKLOG-hasta-2026-11.md`](./docs/archivo/BACKLOG-hasta-2026-11.md). Se consultan con `grep`, no se leen enteros.

Última actualización: 2026-12-17.

## Estado

- **En producción:** versión **1.6.8** (rayos en los canales del bodygraph, 2026-12-17) en `https://hdchart.app/` (fusionada en `main` el 2026-12-17 a petición del autor; la sube él). Pendiente de validar por el autor, sobre todo en el iPhone real: si en un móvil va a saltos, cambiar el desenfoque por degradados. Tests: 119 casos en 15 ficheros (`npm test`).
- **En curso:** la **revisión global y plan de mejora (nov 2026)**. Piezas hechas el 2026-11-13 y **validadas por el autor el 2026-12-09**: COD-1, MKT-3, HD-2a, HD-1, UX-3, UX-1, COD-9, COD-2, UX-9, UX-10 y PRO-1 (más un ⚠ dorado en las notas de aviso de hora desconocida). También validadas (1.5.8): HD-D (puertas puente en el panel de definición), UX-4 (✓ en la chip del tipo) y PRO-7 (frase del enlace compartido en la privacidad). MKT-1 (alta en buscadores) la hizo el autor; sitemaps comprobados como correctos en Search Console y Bing el 2026-12-10. Fase 10 descartada por ahora. Siguen el resto de piezas de `docs/plan-mejora.md`. Informes de la revisión en `docs/revision-2026-11/`.
- **UX-5 hecha en la 1.6.7** (pendiente de que el autor la valide en producción). Siguiente pieza: la que toque en `docs/plan-mejora.md`. Marketing: lo básico hecho en la 1.6.6; directorios y comunidad aparcados por el autor (no los hará a mano por ahora); MKT-5 espera a los datos de Search Console.
- **Pendiente de la Fase 8:** repaso del inglés de la compuesta (TXT-EN) y probar en escritorio los subtipos de canales en columnas (anotados en `docs/plan-mejora.md`).
- **Decisión reciente:** **Fase P (Play Store) aparcada** por el autor el 2026-11-13 (cuenta personal nueva = 12 testers durante 14 días, nombre legal público, actualización anual); se retoma solo si hay 12 voluntarios.

## Fases y versiones cerradas

- **Fase 0 — Infraestructura** (may 2026): repo, Cloudflare Workers con auto-deploy, manifest PWA, tema oscuro.
- **Fase 1 — Cálculo y bodygraph** (may 2026): efeméride (13 cuerpos), puertas/líneas, tipo/estrategia/autoridad/perfil/definición; autocompletado de ciudad + zona horaria; bodygraph SVG preciso (1.4 cerrada 2026-05-19, rebase de geometría 2026-05-21).
- **Fase 2 — Persistencia local** (2026-06-10): IndexedDB (Dexie), guardar/listar/renombrar/borrar, exportar/importar.
- **Fases 3-5 — Pulido visual, hora desconocida, compartir imagen** (MVP cerrado 2026-06-12); corregido en ese cierre el nodo lunar (medio → verdadero).
- **Estabilización post-MVP** (jun 2026): tests con vitest, diálogos propios, Photon, etiqueta «ciudad, país».
- **Fase 6 — Handoff a IA + información de elementos** (jun 2026; textos revisados 2026-07-02).
- **Fase 7 — Informe inicial** y su PDF (jun 2026; textos revisados 2026-07-02).
- **Fase L — Lanzamiento, versión 1.0.0** (2026-07-03): instalable, SEO, dominio `hdchart.app`, notificar fallo (Web3Forms), privacidad, «agradecer». Verificación en vivo cerrada 2026-08-10.
- **Fase M — Multilingüe (en/es)** (2026-07-21): idioma en la URL, fuente única de idiomas, contenido y chrome traducidos, test de paridad.
- **Versión 1.4.0** (2026-07-22): batería de testeo de usuario y lote de arreglos.
- **Versión 1.5.0** (2026-07-22): señales y cruz de encarnación (192 nombres validados contra la efeméride, 192 interpretaciones propias). 1.5.1 (2026-07-23): retoques y «¿Qué es el Diseño Humano?».
- **Enlace de perfil compartible legible por IA** (2026-08-08) y **versión 1.5.3** (2026-08-09): resúmenes de las 112 cruces.
- **Versión 1.5.4** (2026-08-10): etiquetas y buscador de cartas guardadas. Auditoría completa y creación de la Fase 11 el mismo día.
- **Versión 1.5.5** (2026-08-24): drawer (segundo toque, arrastrar para cerrar), etiquetas por idioma, copia de seguridad por correo, diálogos por encima de todo.
- **Versión 1.5.6** (2026-09-09): filtro de cartas guardadas (embudo, chips); panel `/stats` con rango de tiempo.
- **Versión 1.5.7** (2026-11-12): menú ☰ de acciones de la carta.
- **Versión 1.5.8** (2026-12-09): primeras piezas del plan de mejora (enlace con fecha imposible, hora desconocida con aviso ⚠ y «también posible ese día», desfases pre-1970, zonas táctiles, números de puerta, título en español, validación única), puertas puente en el panel de definición (HD-D), ✓ en la chip del tipo (UX-4) y frase del enlace compartido en la privacidad (PRO-7).
- **Fase 8 — Carta compuesta, versión 1.6.0** (2026-12-10): cálculo de la compuesta, guardado (Dexie, exportar/importar, bóveda-cookie), home con pestañas, bodygraph compuesto con vistas A / Juntas / B, página `/composite` con drawers propios (es/en), enlace compartible con JSON para IA, PNG; validada por el autor tras varias tandas de ajustes (9-10 dic). Especificación en `docs/fase-8-carta-compuesta.md`.
- **Versión 1.6.1** (2026-12-10): ajustes de la compuesta: el filtro del diálogo «Crear carta compuesta» se cierra al pinchar fuera; los chips de canales y puertas ya no empujan a los siguientes al pasar el ratón; la «i» del primer toque en el móvil ya no mueve títulos ni subtítulos.
- **Versión 1.6.2** (2026-12-10): aviso de bienvenida nuevo en la carta (informe inicial + «lleva tu carta a tu IA», en todos los anchos, con ✕ para esta visita y «No volver a mostrar»); el prompt de cierre del informe pide a la IA un informe completo por apartados y el «Saber más» lo explica; chips del drawer general de centros coloreados en la compuesta; buscador de lugares con **Open-Meteo** (GeoNames) como principal y Photon de reserva, aviso de «el buscador no responde», «Buscando…» sin falsos «Sin resultados» y «Sigo buscando…» a los 3 s; privacidad con las nuevas atribuciones; tarjeta de consultas al buscador en `/stats`.
- **Versión 1.6.3** (2026-12-10): limpieza tras el chequeo de salud del código (COD-11): dependencias al día dentro de sus rangos y `npm audit fix` (DOMPurify y devalue parcheados); cero avisos de Svelte en el build (CSS muerto, bodygraph reactivo a la carta, diálogos como `div`, `svelte-ignore` con su motivo donde el teclado es una deuda anotada); fuera el rescate de exónimos y ciudades españolas de Photon, que Open-Meteo ya resuelve; html2canvas, canvg y DOMPurify (opcionales de jsPDF que el informe no usa) dejan de empaquetarse y precachearse (~375 kB); 7 textos y 4 funciones sin uso borrados; 48 ramas y 14 worktrees ya fusionados eliminados; documentación interna al día y carpeta `memory/` suelta fuera del repo. Incluye los arreglos del PDF publicados tras la 1.6.2 (enlaces internos en texto plano, enlace de la carta en la portada, aviso de hora desconocida).
- **Versión 1.6.4** (2026-12-11): en la home, las pestañas «Individuales» / «Compuestas» (en inglés «Individual Charts» / «Composite Charts») pasan a una línea propia bajo el título, con forma de pestaña de navegador, en mayúsculas como los demás títulos, contorno en las dos y la activa en dorado (más bajas en escritorio); el buscador deja aire tras el título (175 px en escritorio, 124 px en móvil, ajuste del autor). En la compuesta, «de la pareja» pasa a «Tipo compuesto» / «Definición compuesta» y «las dos personas» (en español «pareja» suena a relación romántica); la etiqueta por defecto «Pareja» se queda. Mockup aprobado por el autor tras cuatro versiones.
- **Versión 1.6.5** (2026-12-16): enlaces cortos `/<idioma>/i/<código>` y `/<idioma>/c/<código>` con variante `.json` (la herramienta de Claude rechaza URLs de más de 250 caracteres y no ejecuta JS; datos de nacimiento en binario + base64url, sin mostrarlos en claro); el JSON de la compuesta dice quién pone cada puerta, con nombres, y los dos JSON llevan grupos y puentes de la definición. En la compuesta: título siempre «A + B» (solo se editan los nombres A/B), chips guardados «7-2 · Definición única» con la misma altura que las individuales, selector de A/B en una línea que vacía la búsqueda, tema el primero en «Juntas», drawers de temas que empiezan por «8 centros definidos, 1 indefinido» y dan después, en negrita y explicado, el nombre de Ra; lista de temas con los nombres de Ra; drawer nuevo de Ra Uru Hu; títulos de drawers sin prefijo repetido y de definición con «(partida en dos/tres/cuatro)»; vista previa al compartir «A + B · Carta compuesta». Buscador del móvil +30 %. Probado y descartado: borde dorado en los centros que completa la otra persona.
- **Versión 1.6.6** (2026-12-17) — tanda de marketing: frase de la home en dos líneas, «Calcula tu carta de Diseño Humano. / Y la de quien quieras, gratis y sin registro.» (sin destacar funciones: decisión del autor); descripción de Google con «y las de quien quieras». El modal «¿Qué es el Diseño Humano?» desaparece: el enlace (ahora en dorado) baja a 10 preguntas frecuentes en acordeón al pie de la home, prerenderizadas y con marcado FAQPage (qué es, IA, por dónde empezar, tipos de persona, estrategia y autoridad, datos, hora desconocida, gratis, pareja o familia, cálculo). El texto de «qué es» vive en `content/what-is.js`, compartido con el informe, y pide poner el foco en estrategia y autoridad. Analítica propia: origen de la visita por categorías cerradas (buscadores, IAs, redes, otras webs, directo) y llegadas por enlace compartido, una vez por pestaña y sin URL; privacidad actualizada. `/stats`: el periodo filtra toda la página, comparación con el periodo anterior, «¿De dónde llegan?», «¿Qué hacen?» por cada 100 cartas, «¿Vuelven?», idioma y salud del servicio al final. Fuera el «0 EUR» del JSON-LD; sitemap al día.
- **Versión 1.6.7** (2026-12-17) — UX-5, la carta para quien empieza: **«Lo esencial de tu carta»** arriba, en llano (tipo, estrategia, autoridad y centros, sin proporciones), plegable con un toque en cualquier punto y con memoria; en escritorio, plegado, queda como cajetín en la columna izquierda. El aviso de bienvenida va dentro, encima del texto, y su «No volver a mostrar» se guarda también en una cookie (`/api/pref`) para que no vuelva tras borrar el navegador. Señales, perfil y cruz pasan detrás de «Mostrar más» (plegado de inicio, con memoria). Los enlaces compartidos abren «Lo esencial» y pliegan «Mostrar más»; el PNG y el PDF lo enseñan todo. Fuera el párrafo explicativo de Activaciones. En la compuesta, **«Lo esencial de la relación»** a todo el ancho (plegado, con el título completo): tema de conexión, qué recibe cada persona de la otra (todos los centros que una define y la otra tiene abiertos, solo con nombres), una frase si la definición partida de alguna queda unida en la compuesta, el recordatorio de estrategia y autoridad, y el enlace «Pregunta a tu IA sobre esta carta compuesta». Home: «Calcula y entiende tu carta de Diseño Humano.»; preguntas frecuentes en cajetín propio, 9 (fuera la del cálculo), con listas en tipos y por dónde empezar, y retoques de redacción.
- **Versión 1.6.8** (2026-12-17) — rayos en los canales: de vez en cuando un rayo dorado recorre, ida y vuelta, un canal completo al azar del bodygraph (individual y compuesta; en la vista de una persona, solo los canales que se pintan a plena intensidad). Halo que se apaga despacio, chispas, resplandor en la puerta y en el centro al que llega. Un solo rayo a la vez por bodygraph, pausas al azar, así que una compuesta de 17 canales no tiene más rayos que una carta de 2. Quieto con «reducir movimiento», fuera de pantalla, con la pestaña oculta y mientras se resalta algo; no sale en el PNG ni en el PDF. Mockup aprobado por el autor tras seis versiones (`docs/mockups/animacion-canales/`). Tras verlo en producción, el autor bajó la frecuencia: un rayo cada ~10 s de media (pausas de 4-13 s, a veces un eco de 1,5-3 s o un silencio de 15-24 s); se probó antes ~14 s y quedaba demasiado espaciado.
- **Revisión global** (2026-11-13): seis informes en `docs/revision-2026-11/` y plan de mejora; primeras piezas hechas (ver «En curso»).

## Pendiente de validación en dispositivo físico

- iPhone real: rayos de los canales (1.6.8) sin tirones; cookie-bóveda, restauración tras borrar datos, scroll iOS, reordenar cartas en táctil.
- Chrome Android: enlace «instalar como app».
- Lo demás sin revisar (lector de pantalla, teclado completo, modo hora desconocida en la interfaz, indexación real en Google/Bing) está en la sección «Sin revisar» de `docs/plan-mejora.md`.

## Fases futuras

Fases 9 (tránsitos), 10 (guardado en línea, propuesta de descartarla), 11 (distribución y marketing) y P (Play Store, aparcada): resumen en `BACKLOG.md` § «Fases futuras».

## Punteros

- Live: <https://hdchart.app/> (también en el origen antiguo `human-design-chart-app.orangeman7557.workers.dev`).
- Repo: <https://github.com/orangeman7557/human-design-chart-app>.
- Caso de validación: carta del autor (1984-03-13, 09:30, Madrid, Manifestor), a mano o con los snapshots de `src/lib/hd/chart.test.js`.
- Autoría y uso de IA: [`README.md`](./README.md).

## Acuerdos de trabajo para el asistente

- Actualiza este fichero solo cuando el autor confirme que una tarea está hecha y validada, y refresca la fecha de «Última actualización».
- Entradas breves y factuales: el detalle va en los mensajes de commit y en los comentarios de código. La crónica de cada versión no vive aquí.
- Lee este fichero y `docs/plan-mejora.md` al inicio; `BACKLOG.md` y `docs/archivo/` solo con `grep`.
