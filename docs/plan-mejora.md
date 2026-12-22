# Plan de mejora — revisión global de la 1.5.7

Sale de la revisión global del 2026-11-13 (seis frentes: código, rigor de Diseño Humano, diseño/UX, textos, marketing, producto). Los informes completos, con la evidencia de cada hallazgo, están en [`revision-2026-11/`](./revision-2026-11/).

**Este fichero es la lista de trabajo.** Se trabaja de arriba abajo, una pieza por turno. Al cerrar una pieza se marca `[x]` y se anota la versión o el commit; no hace falta leer los informes salvo para la pieza que se esté haciendo.

## Cómo leerlo

- **Esfuerzo:** S = horas · M = 1–3 días · L = una semana o más.
- **✔ verificado:** comprobado en el código o en vivo durante la síntesis. Lo que no lleva ✔ es lo que informó el revisor: **confirmarlo antes de arreglarlo**.
- **⚠ discrepa:** choca con una decisión que el autor ya tomó a propósito; no se hace sin que él lo reabra.
- El ID remite al informe del frente: `COD` → `codigo.md`, `HD` → `hd.md`, `UX` → `ux.md`, `TXT` → `textos.md`, `MKT` → `marketing.md`, `PRO` → `producto.md`.

## Notas de partida

| Frente | Nota | Resumen |
|---|---|---|
| Rigor HD | 8 | Cálculo y doctrina correctos; falla cómo entra la hora y que no se muestra la incertidumbre |
| Diseño y UX | 7,5 | Visual 8,5 · accesibilidad 6 |
| Textos | 7,5 | Español 7 · inglés 8,5; rigidez localizada |
| Código | 7 | Núcleo testeado; un 500 evitable, ficheros enormes, cero aviso de errores |
| Producto | 7 | Completo; falta decidir qué no se hará |
| Marketing | 5 | SEO técnico correcto; sitio invisible |

## Decisiones pendientes del autor

- [x] **Play Store (Fase P):** ¿aparcar? Cuenta personal nueva = 12 testers durante 14 días seguidos, nombre legal público, reconstrucción anual. Recomendación: aparcar. — **resuelta: aparcada** (autor, 2026-11-13).
- [x] **Guardado en línea (Fase 10):** ¿descartar? Recomendación: sí. — **resuelta: descartada por ahora** (autor, 2026-12-09).
- [x] **PRO-7 y UX-4** (las dos marcadas ⚠): ¿se reabren? — **resuelta** (autor, 2026-12-09): PRO-7 se reabre (frase añadida); de UX-4 no se reabre el primer toque, queda pendiente de ver la propuesta de marca en la chip del tipo.
- [ ] **Textos en español:** confirmar el método (mecánico primero; luego tipo/estrategia/autoridad en tandas de un bloque). — aplazada a próximas tareas (autor, 2026-12-09).

---

## 1. Ahora — barato y de alto valor

- [x] **COD-1** ✔ · S · Enlace compartido con fecha imposible da **error 500** (probado en vivo: `?d=19901399&la=…&lo=…`). `chartProfile` en `hooks.server.js` llama a `computeChart` sin capturar; `decodeBirth` solo valida dígitos. Capturar → `null`, validar mes/día, test con basura. — hecho 2026-11-13, validado por el autor 2026-12-09
- [x] **HD-1** ✔ · M · La **hora desconocida** no sale del formulario: carta, guardado, enlace e informe la tratan como exacta. Guardar la marca, avisar en carta e informe, separar lo estable de lo variable («perfil 3/5 o 3/6»), añadir perfil y autoridad a las bandas del deslizador. (2026-12-09: las notas de aviso de la carta llevan un ⚠ dorado delante, petición del autor) — hecho 2026-11-13, validado por el autor 2026-12-09
- [x] **HD-2a** ✔ · S · Se resolvió corrigiendo los desfases anteriores a 1970 de forma invisible (`localToUtc` en `timezone.js`) en vez de mostrar la zona y el desfase y dejar corregirlos. Quedan sin corregir Luxemburgo, Mónaco y zonas de África/Caribe. Las reglas de las cinco zonas se cotejaron una a una con el fichero `backzone` oficial de la base tz (2026-11-13): coinciden todas. — hecho 2026-11-13, validado por el autor 2026-12-09
- [x] **UX-3** · S · **Objetivos táctiles** a 44 px sin cambiar el dibujo, empezando por la «i» (17×17), «¿Qué es el Diseño Humano?», «Hora desconocida» y el pie. (nota: no todos llegan a 44 px; las «i» quedan en 30–44) — hecho 2026-11-13, validado por el autor 2026-12-09
- [x] **UX-1** · M · **Números de puerta** legibles en móvil (~6 px; contraste 2,5:1 sobre rojo, 1,3:1 sobre la Raíz): número claro con halo en centros oscuros o fuente de 8–9 px. (nota: contraste corregido en ámbar y rojo, tamaño de 17 a 19; siguen siendo pequeños) — hecho 2026-11-13, validado por el autor 2026-12-09
- [x] **MKT-1** · S · *(lo hace el autor)* Alta en **Search Console y Bing Webmaster**, enviar sitemap, pedir indexación de `/en` y `/es`. — hecho por el autor 2026-12-09; sitemaps comprobados como correctos en Search Console y Bing por el autor el 2026-12-10
- [x] **MKT-3** ✔ · S · En español, **título/H1/descripción con «Diseño Humano»** (hoy dicen «Human Design»). (el H1 se queda en «Human Design Chart», nombre de la app: decisión del autor 2026-12-09) — hecho 2026-11-13, validado por el autor 2026-12-09
- [x] **COD-9** ✔ · S–M · **Adelgazar la documentación de trabajo** (TASKS 1.206 líneas, BACKLOG 1.979): versión vigente corta + archivo; CLAUDE.md al día (no menciona `/api/stat`, `/stats`, `lib/analytics.js`) y sin mandar leerlo todo cada sesión. — hecho 2026-11-13, validado por el autor 2026-12-09
- [x] **PRO-1** · S · Cerrar la decisión de Play Store (ver arriba). (Play Store aparcada) — hecho 2026-11-13, validado por el autor 2026-12-09

## 2. Siguiente

**Rigor HD**
- [x] **HD-D** · S · Detalle de la definición: qué centros forman cada grupo y qué puertas cerrarían la partición. (panel reordenado: grupos como «Grupo 1:» + chips, explicación del puente, «Puertas puente» en gris, frase de cierre «no es una carencia» —nueva también en triple y cuádruple— y las cinco definiciones; en escritorio el texto «Definición split» abre el panel) — hecho 2026-12-09, validado por el autor (1.5.8)
- [ ] **HD-3** · S–M · Aviso de «sensible a la hora»: recalcular a ±5 min y marcar lo que cambia (22,6 % de las cartas cambia alguna puerta o línea). — 2026-12-22: el cálculo a ±1 h ya existe (`lib/hd/time-shift.js`) y sale en «Datos de la carta» y en el JSON; falta decidir si se avisa a la vista en la carta.
- [ ] **HD-4** ✔ · S · Horas ambiguas o inexistentes por cambio de hora: preguntar en vez de elegir en silencio.
- [ ] **HD-6** · S · Sustituir `tz-lookup` (2020) por una versión mantenida + test de ciudades fronterizas.
- [ ] **HD-5** · S · Limitar o avisar el rango de años del formulario (hoy 0001–9999).
- [ ] **HD-7** ✔ · S · Autoridad de Ego: distinguir manifestada y proyectada.

**Diseño y UX**
- [ ] **UX-2** · S · Microtexto y estados apagados hasta 4,5:1 de contraste.
- [ ] **UX-5** · M · Carta para novatos: frase en llano arriba, «En tu carta: definido/indefinido» al abrir un centro, encabezados claros en Activaciones. — hecha en la 1.6.7 (2026-12-17): «Lo esencial» en la carta y en la compuesta, «Mostrar más», fuera el párrafo de Activaciones; pendiente de validación del autor en producción
- [ ] **UX-6** · S · Cabecera compacta fija (volver + ☰) y confirmación de guardado que no tape el título.
- [ ] **UX-8** · S · Ciudades en el idioma de la ruta y sin duplicar ciudad/provincia. — hecha 2026-11-13 la deduplicación ciudad/provincia; queda pedir a Photon el idioma de la ruta
- [x] **UX-4** ⚠ · S · Nombre accesible de la «i» («Información: Garganta») y marca en la chip del tipo propio. *(Abrir el drawer al primer toque discrepa de la decisión de la 1.5.5.)* — hecha 2026-11-13 la parte de accesibilidad (nombre accesible «Información: X»); 2026-12-09: ✓ en la chip del tipo propio, sin frase debajo (decisión del autor), validado por el autor (1.5.8)
- [ ] **UX-7** · S · Errores del formulario en línea, no con la burbuja nativa.
- [x] **UX-9** · S · No pintar «aún no hay cartas» hasta que responda la base de datos. — hecho 2026-11-13, validado por el autor 2026-12-09
- [x] **UX-10** · S · Regla global de movimiento reducido; auditar `outline: none`. — hecho 2026-11-13, validado por el autor 2026-12-09

**Textos**
- [ ] **TXT-A** (TXT-6) · S · Limpieza mecánica: raya española y «37 %». — hecho 2026-11-13 el porcentaje («37 %» con espacio de no separación); queda la raya
- [ ] **TXT-B** (TXT-1, 2, 5) · M · Reescritura dirigida de `type`, `strategy`, `authority`: dobletes, calcos, incisos.
- [ ] **TXT-3** · M · Muletillas en todo el pack («de verdad» ×50, «conviene» ×29, «No es X, es Y»): lista por búsqueda y decidir caso a caso.
- [ ] **TXT-2 / TXT-7** · S · Chrome: «reporte», «Email», «Si encuentras la app útil»; unificar «yo»/«nosotros».
- [ ] **TXT-4, 8, 9, 10, 11** · S · Ecos, voz en `concept.*` («en tu carta»), «consciencia/conciencia», cuatro frases en inglés, tooltips crípticos.
- [ ] **TXT-EN** · M · Repaso del inglés de la carta compuesta (Fase 8): drawers, prompts y textos de conexión, escritos desde el significado y no calcados del español. Anotado por el autor el 2026-12-10.

**Marketing**
- [x] **MKT-2** · S–M · 300–400 palabras visibles en la home + 4–5 preguntas frecuentes. — hecho en la 1.6.6 (2026-12-17): 10 preguntas en acordeón al pie de la home, prerenderizadas, con FAQPage
- [x] **MKT-P** · S · Nuevo mensaje de la home. — hecho en la 1.6.6 (2026-12-17): «Calcula tu carta de Diseño Humano. / Y la de quien quieras, gratis y sin registro.» (el autor descartó destacar «sin correo» y la IA)
- [x] **UX-11** · S · (autor, 2026-12-10) En el móvil, el modal «¿Qué es el Diseño Humano?» de la home queda demasiado pegado arriba y abajo y choca con la barra de navegación del teléfono: darle más margen vertical (respetando `env(safe-area-inset-*)`). Hacerlo cuando se toque la home con MKT-2 / MKT-P. — resuelto en la 1.6.6: el modal desaparece (su texto es la primera pregunta frecuente)
- [x] **MKT-7** · S · Página que explique el enlace legible por IA, con carta de ejemplo. — sustituida en la 1.6.6 por una pregunta frecuente (decisión del autor, 2026-12-17)
- [ ] **MKT-D** · S · Directorios (AlternativeTo, PWA) y comunidad HD. — aparcado por el autor el 2026-12-17 (no lo hará a mano por ahora)
- [x] **MKT-R** · S · Origen de las visitas en la analítica propia y `/stats` más claro. — hecho en la 1.6.6 (2026-12-17)

**Código y robustez**
- [x] **PRO-5** · M · Plan B si cae Photon: entrada manual de coordenadas/zona o segundo proveedor. (Photon se volvió lentísimo el 2026-12-10: Open-Meteo pasa a principal y Photon a reserva, con aviso si fallan los dos; la entrada manual queda sin hacer) — hecho en la 1.6.2 (2026-12-10)
- [ ] **COD-5** · S · Contadores anónimos de error en la analítica propia.
- [ ] **COD-3** ✔ · S · Avisar cuando la copia en cookie se llena (~11 KB); medir el techo real.
- [x] **COD-2** · S · Una única `validateBirth()` para importar, enlace, bóveda y formulario. — hecho 2026-11-13, validado por el autor 2026-12-09
- [x] **PRO-7** · S · Frase en la política sobre los datos que viajan en el enlace compartido. *(Aceptado a propósito el 2026-07-22; reabierto por el autor el 2026-12-09.)* — hecho 2026-12-09 (punto «Compartir tu carta» en /privacy, es y en), validado por el autor (1.5.8)

## 3. Más adelante — solo con ganas o con datos que lo pidan

- [ ] **MKT-5** · M · Páginas de referencia **recortadas**: tipos, autoridades, perfiles y centros (~33 por idioma); puertas solo si cada página compone esencia + centro + canales + enlaces. Medir 8–12 semanas antes de seguir.
- [ ] **Fase 9 — Tránsitos** · M · Único motivo real para volver a la app.
- [x] **Fase 8 — Carta compuesta**, versión mínima · M–L. — hecha y en producción como 1.6.0 el 2026-12-10
  - Idea para probar (autor, 2026-12-10, aún sin hacer): en escritorio, poner los subtipos de canales de la compuesta (electromagnéticos, compañía, dominio, compromiso) en columnas en vez de en filas, para aprovechar mejor el espacio.
  - [x] (autor, 2026-12-10) En la carta compuesta, los chips del drawer general de los centros se colorean según la compuesta (azul, verde, rayas o dorado; gris si queda abierto). — hecho y en producción en la 1.6.2 (2026-12-10)
  - [x] (autor, 2026-12-10) En el diálogo «Crear carta compuesta», el desplegable del filtro (embudo) se cierra al pinchar fuera o en otro sitio (y con Escape, antes que el diálogo). — hecho y en producción en la 1.6.1 (2026-12-10)
  - [x] (autor, 2026-12-16) JSON de la compuesta completo para la IA (quién pone cada puerta, grupos y puentes de la definición), enlaces cortos `/i/` y `/c/` con `.json`, título fijo «A + B», drawers de temas con los nombres de Ra y drawer de Ra Uru Hu. — hecho y en producción en la 1.6.5 (2026-12-16)
- [ ] **HD-2b** · M · Lo que queda de HD-2: corregir de verdad las zonas pre-1970 aún sin corregir (Luxemburgo, Mónaco, África/Caribe) con tabla de excepciones o tiempo medio local. Las reglas se pueden tomar del fichero `backzone` oficial de la base tz, como se hizo para cotejar las cinco zonas ya corregidas.
- [ ] **COD-4** ✔ · L · Trocear los ficheros gigantes (carta 2.785 líneas, home 2.296; el 2026-12-10 ya eran 3.138 y 2.685, más la compuesta con 1.921) de forma oportunista, al tocar cada zona.
- [x] **COD-11** · S · Chequeo de salud del código y del build (2026-12-10) y su limpieza: dependencias dentro de rangos, cero avisos de Svelte, fuera el rescate de Photon, opcionales de jsPDF sin empaquetar, textos y funciones sin uso, ramas y worktrees. — hecho en la 1.6.3 (2026-12-10); lo pendiente, en BACKLOG § «Deuda conocida»
- [ ] **COD-12** · M · Quitar la duplicación carta ↔ compuesta (menú ☰, exportar PNG, compartir, renombrar, pila de drawers) en un `ChartMenu.svelte` y un helper de captura; hacerlo la próxima vez que se toque el menú.
- [ ] **COD-T** · M · Cinco tests de más red (ver `codigo.md`).
- [ ] **COD-6, 7, 8** · S–M · CSP en modo informe, control de origen en `/api/love`, mensaje «recarga para actualizar». — COD-7 hecho 2026-11-13 (control de origen y fallos de KV controlados en `/api/love`)
- [ ] **PRO-6** · S · Documentar la procedencia de los 192 nombres de cruces y un plan de retirada.
- [ ] **PRO-4** · S · `MANTENIMIENTO.md` de una página (dominio, despliegue, servicios de terceros).
- [ ] **HD-L** · L · Textos de las 384 líneas, circuitos, retornos.

## 4. Aparcado o descartado

- **Fase P — Play Store:** aparcada hasta tener 12 testers. Si se retoma: `assetlinks.json` (✔ no existe), capturas en el manifest, `start_url` sin redirección (COD-10).
- **Fase 10 — Guardado en línea:** descartada por ahora (cuentas, RGPD, mantenimiento); confirmado por el autor el 2026-12-09.
- **Product Hunt, Show HN, anuncios, redes propias:** poco rendimiento para el nicho.
- **Variables, PHS, Quirón:** avanzado, en parte propietario, exige hora casi exacta.

*(Las dos primeras, confirmadas por el autor: Play Store el 2026-11-13, guardado en línea el 2026-12-09.)*

## Sin revisar

iPhone y Android físicos · lector de pantalla y navegación completa por teclado · modo hora desconocida en la interfaz · modales del pie · el 85 % del contenido en español y casi todo el inglés · zonas horarias en navegadores reales · indexación real en Google/Bing.
