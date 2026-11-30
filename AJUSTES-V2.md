# Ajustes V2 — Auditoría y plan por bloques

Pedido del cliente: vista de celular estilo EcoPuntos, clientes más simple, notificaciones con sonido propio y pantalla apagada, navegación más limpia y con menos texto, módulo de mapas y rutas rediseñado con GPS del conductor, y responsive "a prueba de tontos".
Fuera de alcance por ahora: certificados, firma digital y plantilla (el cliente todavía no envía el formato ni los logos).

## 1. Auditoría inicial (estado antes de los cambios)

| Área | Hallazgo | Impacto |
|---|---|---|
| Base técnica | Next 15 + Prisma/SQLite. `tsc` limpio, 28 pruebas pasan. Sin commits en git (respaldo manual de `src/` antes de empezar). | Base sana para trabajar por bloques. |
| Navegación móvil | Barra superior con banda "Modo demostración" + header de 64 px: casi 100 px de pantalla perdidos. Menú inferior con 5 textos largos ("Recolecciones"). "Más" es una lista larga de texto. | Carga visual alta en celular. |
| Encabezados | Título de 26–28 px + subtítulo + botón "¿Cómo funciona?" con texto en cada pantalla. | Mucho texto repetido. |
| Inicio (admin) | 4 tarjetas con título, valor, detalle y botón cada una; 5 accesos rápidos con texto; avisos largos. | Mucho para leer; no se siente app. |
| Clientes (lista) | Buscador + botón "Buscar" + 3 menús desplegables de filtro + pestañas. Tarjetas con 4 renglones. | Varios clics para filtrar, difícil de escanear. |
| Clientes (ficha) | 5 pestañas de texto, botones Editar/Archivar/Nueva arriba, tablas con scroll horizontal en celular. | Complejo de entender. |
| Mapa | Muchos chips de filtro con texto, leyenda larga, popups con 4 botones. Sin posición del vehículo. | Confuso. |
| Ruta del día | 4 campos (fecha, vehículo, operario, hora) antes de ver algo; arrastrar/subir/bajar; checkboxes escondidos; la ruta siempre sale de la base; no usa la ubicación del conductor; sin navegación en vivo (solo enlace a Google Maps). | El cliente no lo entendió. Es el punto más crítico. |
| Operario | Lista de paradas buena, pero la navegación es solo "abrir Google Maps"; no se reporta la ubicación. | No hay monitoreo del vehículo. |
| PWA / notificaciones | No hay manifest, ni service worker, ni íconos de app, ni push. La campana solo se ve al abrir la página. | No se puede instalar ni notificar con pantalla apagada. |
| Tablas | Historial, puntos, certificados, movimientos usan tablas con `min-width: 560px` → scroll lateral en celular. | Incómodo en móvil. |

## 2. Plan de implementación por bloques

Cada bloque termina con `tsc` + pruebas + revisión del módulo antes de pasar al siguiente, para no dejar el sistema roto a medias.

| Bloque | Contenido | Validación |
|---|---|---|
| B1 · Sistema visual | Tokens más suaves (radios 16–20 px, sombras), encabezado compacto en celular, "¿Cómo funciona?" como ícono, pestañas tipo segmento, tablas que se vuelven tarjetas en celular. | tsc + pruebas |
| B2 · Navegación | Barra superior compacta, banda demo mínima, menú inferior con íconos + 1 palabra y botón central "+" (acciones rápidas), "Más" como cuadrícula de íconos, menú lateral con nombres cortos. | tsc + revisar rutas activas |
| B3 · Inicio | Tarjeta principal tipo EcoPuntos (saludo + progreso del día), cuadrícula de módulos con íconos, cifras cortas, avisos plegables. Operario: tarjeta "Siguiente parada" + navegar. | tsc + pruebas |
| B4 · Clientes | Búsqueda instantánea sin botón, filtros en chips con ícono (un toque), filas compactas con WhatsApp/llamar; ficha con botones redondos de acción, pestañas con ícono, historial en tarjetas. | tsc |
| B5 · Mapas y rutas | Mapa = clientes + vehículos en vivo. Ruta = 3 pasos (elige paradas → calcular → enviar al conductor), salida desde la ubicación del conductor, opción terminar en la base o en la última parada, agregar clientes como paradas. Conductor: modo navegación en vivo (sigue su GPS, ruta por calles a todas las paradas, siguiente giro, voz opcional), envío de ubicación al servidor. | tsc + pruebas nuevas del orden de ruta |
| B6 · App instalable + notificaciones | Manifest + íconos PNG, service worker, Web Push (VAPID), suscripción por usuario, sonido propio dentro de la app, vibración, avisos al admin (solicitud nueva) y al conductor (ruta asignada). | tsc + build |
| B7 · Responsive general | Recolecciones y demás pantallas: menos texto, botones con ícono, sin scroll lateral. | tsc |
| B8 · Auditoría final | tsc, pruebas, `next build`, revisión de pantallas, documentación y checklist. | build OK |

## 3. Validación por bloque

| Bloque | Validación hecha | Resultado |
|---|---|---|
| B1 Sistema visual | `tsc` | OK |
| B2 Navegación | `tsc` + capturas a 360 px (menú, botón Crear, Más) | OK |
| B6 App + notificaciones | `tsc`, íconos y sonido generados, petición push cifrada (aes128gcm) y firmada (VAPID) | OK (falta prueba en celular real) |
| B3 Inicio | `tsc` + capturas admin y conductor | OK |
| B5 Mapas y rutas | 10 pruebas nuevas (orden desde el conductor, fin abierto, instrucciones de giro, desvío) + capturas de ruta enviada y navegación en vivo | OK |
| B4 Clientes | `tsc` + capturas lista, búsqueda, ficha, historial en tarjetas | OK |
| B7 Responsive | Rejillas corregidas en todo el panel; revisión automática de desbordes | 0 desbordes |

## 4. Auditoría final

- `tsc --noEmit`: sin errores.
- `npm test`: 38 pruebas pasan (28 anteriores + 10 nuevas).
- `next build` (producción): compila sin errores.
- `npm run e2e` actualizado al nuevo diseño: **el guion completo pasa** (solicitud → programar → ruta enviada → navegación → recolectado → gasto → venta → certificado → dinero → recordatorio → cupón → colores → 21 páginas sin desborde a 360 px).
- Observación: en una corrida en modo desarrollo apareció una vez un error de JavaScript ("Invalid or unexpected token") en una pantalla del conductor; no se repitió en dos corridas completas posteriores ni recorriendo cada pantalla. Revisarlo si aparece en producción.
- No probado aquí (necesita un celular real con https): recibir la notificación con la pantalla apagada, la instalación de la app y la navegación manejando de verdad.

## 5. Checklist de cambios

**Diseño móvil estilo app (EcoPuntos)**
- [x] Tarjetas redondeadas con sombras suaves, fondo más limpio, toque con respuesta tipo app.
- [x] Encabezados compactos en celular; "¿Cómo funciona?" pasa a ser un ícono (?).
- [x] Pestañas como botones redondeados con ícono.
- [x] Tablas se convierten solas en tarjetas en el celular (sin scroll de lado).
- [x] Ventanas emergentes salen desde abajo (bottom sheet) con agarradera.

**Navegación**
- [x] Barra superior compacta; la franja "Modo demostración" pasa a un chip "Demo".
- [x] Menú inferior: Inicio · Pedidos · **Crear (+)** · Rutas · Más, con contador de pedidos nuevos.
- [x] Botón central **Crear**: recolección, cliente, armar ruta, venta, entró $, salió $ en una cuadrícula de íconos.
- [x] Conductor: Hoy · Clientes · **Navegar** · Gastos · Más.
- [x] "Más" es una cuadrícula de íconos de colores por grupo; nombres cortos ("Pedidos", "Bodega", "Vehículos", "Ajustes", "Recordar").

**Inicio**
- [x] Tarjeta principal verde con saludo, anillo de avance del día y botones Pedidos / Ruta de hoy.
- [x] Tres cifras rápidas con ícono (recordar hoy, ganancia del mes, agua protegida).
- [x] Avisos plegados en un solo bloque ("N avisos para revisar").
- [x] Cuadrícula de módulos con contadores.
- [x] Conductores en vivo (señal, avance de ruta, siguiente parada).
- [x] Conductor: botón grande **Navegar ruta**, tarjeta destacada de la siguiente parada, el resto en lista corta, cerradas plegadas.

**Clientes**
- [x] Búsqueda instantánea (sin botón "Buscar"), fija arriba al bajar.
- [x] Filtros de un toque con íconos (tipo de cliente, material, archivados).
- [x] Filas simples: ícono del material, nombre, barrio, próxima fecha con color, botón WhatsApp.
- [x] Ficha: acciones en botones redondos (WhatsApp, Llamar, Llegar, Recolección), editar/archivar como íconos, pestañas con ícono, datos con emojis guía, historial en tarjetas.

**Mapas y rutas**
- [x] Mapa: clientes + **camiones en vivo** (se actualiza cada 15 s), filtros de un toque, leyenda corta, botones grandes en el globo del cliente.
- [x] Armar ruta en 3 pasos: día y conductor → paradas → **Enviar ruta**.
- [x] La ruta se ordena sola (sin botón "Organizar"), sale desde **la ubicación del conductor**, la base o "mi ubicación", y termina en la última parada (más cercana → más lejana) o vuelve a la base.
- [x] Tocar una parada la quita o la agrega; **+ Cliente** agrega cualquier cliente como parada; pedidos sin programar se suman de un toque.
- [x] Resumen con íconos: km y tiempo por calles, combustible, carga del vehículo; clima y pico y placa en sección plegable.
- [x] Conductor: **navegación en vivo a pantalla completa** (GPS, ruta por calles a todas las paradas, siguiente giro en español, voz, recalcula si se desvía, aviso al llegar, pantalla siempre encendida, cambiar el orden de paradas, botones Waze / Google Maps).
- [x] El celular del conductor envía su ubicación cada 10 s (pide permiso de ubicación).
- [x] Después de "Recolectado" o "No se pudo" el conductor vuelve solo a la navegación.

**App instalable y notificaciones**
- [x] Manifest con nombre y colores de la empresa, íconos (incluye maskable para Android), accesos directos.
- [x] Service worker: notificaciones con app cerrada / pantalla apagada, vibración, abrir la pantalla correcta al tocar, página "sin conexión".
- [x] Sonido propio del sistema al llegar un aviso con la app abierta; botón "Oír sonido".
- [x] Más → Notificaciones: activar, probar, apagar e instalar la app.
- [x] Avisos automáticos: pedido nuevo, ruta nueva, parada nueva, recolectado, no se pudo.

**Pedidos (antes "Solicitudes y recolecciones")**
- [x] Estados con íconos y contador; vistas Todos / Hoy / Atrasados / No se pudo.

**Técnico**
- [x] Base de datos: suscripciones push, ajustes del sistema, ubicación del conductor, inicio y fin de la ruta.
- [x] Dependencia nueva: `web-push`.
- [x] Pruebas nuevas, e2e actualizado, script de capturas `scripts/capturas-v2.mjs`.
- [x] README y PENDIENTES actualizados.
- [ ] Certificados, firma digital y plantilla: **sin tocar** (esperando formato y logos del cliente).

## 6. Segunda ronda de ajustes (revisión del cliente)

| Pedido | Qué se hizo | Validación |
|---|---|---|
| El sistema se siente lento / "toco y no carga" | Medido: cada pantalla responde en 30–90 ms en el servidor; la demora venía de la red (túnel) y de que no se veía nada al tocar. Se agregó una barra de carga arriba apenas se toca un enlace (además del esqueleto gris). Se corrigió un error del mapa que, al salir de la navegación, podía dejar la pantalla sin cambiar. | Prueba con red lenta simulada; e2e completo |
| Panel de avisos cortado en el celular | Se abre a lo ancho de la pantalla debajo de la barra, con scroll si hay muchos; se cierra al tocar fuera o al cambiar de pantalla. Igual el menú de usuario. | Medido a 360 px: 12 px de margen a cada lado |
| ¿Cómo creo conductores y les doy acceso? | Ya existía en Ajustes → Usuarios y roles (nombre, correo, contraseña, rol). Ahora está a la vista: **Más → Usuarios** y **Crear (+) → Conductor** (abre el formulario directo). El rol "Operario" se muestra como "Conductor (operario)". | Se creó un conductor de prueba de punta a punta |
| El administrador también debe ver las rutas | Nueva pestaña **Rutas → Rutas de hoy**: una tarjeta por conductor con avance, siguiente parada, señal en vivo, WhatsApp y **Ver ruta** (abre la navegación del conductor en modo "solo ver", siguiendo su GPS). Después de enviar una ruta aparece **Ver ruta**. "Ruta de hoy" en Inicio lleva aquí. | Capturas admin |
| La tarjeta de la parada tapa media pantalla | Flecha para minimizarla (queda una barra con nombre, distancia y botón ✓); se recuerda en el celular; se abre sola al llegar. En computador flota a la izquierda. | Abierta 297 px → mínima 98 px |
| Al cerrar la última parada se cierra el mapa | Ahora sigue el **regreso a la base** con la ruta por calles; el conductor la cierra con **Terminar ruta** (pide confirmar si aún no llegó). Inicio del conductor muestra "Regreso a la base" mientras no la termine. La oficina recibe la notificación "🏁 Ruta terminada". | Prueba de punta a punta |
| (Encontrados en las pruebas) | La ventana "¿Enviar confirmación por WhatsApp?" al programar desaparecía sola → ahora es una ventana global. La pantalla "¡Recolección guardada!" se cambiaba sola por el detalle → ahora se mantiene. El botón "Enviar ruta" quedaba gris sin decir por qué → dice "Toca las paradas…" y el conductor por defecto es el que ya tiene paradas. En computador sin GPS: botón "Ver la ruta desde la base". | e2e completo pasa |

Validación final: `tsc` sin errores, 38 pruebas, `next build` OK, e2e completo (11 pasos, 21 pantallas sin desborde) y prueba del regreso a la base.
