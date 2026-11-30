# Decisiones tomadas durante la demo

Cuando algo de la guía no estaba claro, se eligió la opción más simple para el usuario final. Aquí quedan anotadas.

## Tecnología

- **Next.js 15 y Prisma 6** (no las últimas mayores) por estabilidad: son versiones probadas y con documentación abundante. Migrar después es directo.
- **Componentes propios con Tailwind en lugar de shadcn/ui.** shadcn se instala copiando código con un asistente interactivo; se escribieron componentes equivalentes y accesibles (`src/components/ui`) con los tokens de la sección 4. Se pueden reemplazar por shadcn sin cambiar las pantallas.
- **Formularios con estado propio + zod, sin react-hook-form.** Los formularios son por pasos y con tarjetas seleccionables; un hook propio (`useAccion`) evita dobles clics y muestra los errores en lenguaje sencillo. Zod valida en el servidor con mensajes en español.
- **Sin date-fns.** Todas las fechas de negocio se guardan como texto `AAAA-MM-DD` en hora de Colombia (UTC-5, sin horario de verano) y se formatean con funciones propias probadas (`src/lib/fechas.ts`), incluidos los festivos de Colombia (Ley Emiliani).
- **Los "enums" se guardan como texto** para que SQLite y PostgreSQL funcionen igual. Los valores permitidos están en `src/lib/constantes.ts`.
- **Fotos y logos se guardan dentro de la base** (imagen comprimida a máximo 1.000 px). Es suficiente para la demo; en producción deben ir a un almacenamiento de archivos (ver PENDIENTES).
- **Sesión con cookie firmada** (HMAC) y contraseñas con scrypt, sin servicios externos.

## Negocio

- **Ubicación de las entradas por recolección:** el material recolectado entra a la primera ubicación activa ("Bodega temporal"). Se mueve con "Trasladar".
- **Ventas: de qué ubicación sale el material:** se descuenta repartiendo entre las ubicaciones que tengan, en orden.
- **Ganancia neta de una venta** = valor de la venta − flete − otros costos. El costo de comprar el material a los clientes ya quedó registrado como "Compra de material a clientes" cuando se recolectó (no se descuenta dos veces).
- **"¿Qué material deja más plata?"** = ventas del material − lo pagado a clientes por ese material en el periodo.
- **Estimado de cada recolección:** se valora con el mejor precio de venta vigente del material *suelto*. El transporte se suma al guardar la ruta, repartiendo el combustible estimado según el peso de cada parada.
- **Recordatorios agrupados por cliente y fecha:** un solo WhatsApp por cliente aunque entregue varios materiales.
- **"Toca recordar HOY"** cuando faltan menos o igual días que "avisar X días antes" (por defecto 1).
- **Tiempo de la ruta:** 25 km/h promedio urbano + 12 minutos por parada; si una parada de la tarde se alcanza antes de las 2 p. m., se espera.
- **Google Maps:** máximo 8 paradas intermedias por enlace; si hay más, se divide en tramos ("Tramo 1 de 2").
- **Nivel del cliente:** se calcula con los puntos *ganados* (no baja al canjear).
- **Bono de cliente puntual:** cada N recolecciones seguidas con el material listo (N configurable, por defecto 3).
- **Solicitud pública de un número nuevo:** "Hogar" → tipo Hogar; "Restaurante o negocio de comida" → Restaurante; "Otro negocio" → Empresa. El administrador lo puede corregir.
- **Solicitud de un cliente existente con otra dirección:** no se cambia la ficha; la nueva dirección queda en los comentarios de la solicitud para que el equipo la revise.
- **Si un número ya registrado pide desde el enlace**, el asistente lo saluda y completa nombre, dirección y materiales (lo pide la guía). Solo se muestran datos de ese mismo número.
- **Reciclaje en bolsas:** en la página pública el cliente puede contar en bolsas; se convierte a kg con 1 bolsa grande ≈ 5 kg.
- **Portal del cliente:** el código de 6 dígitos lo genera el administrador desde la ficha del cliente ("Código para su portal"). En la demo además se acepta el código `123456`. La página no revela si un número existe o no.
- **Anular una recolección ya recolectada** solo se permite si ese material sigue en inventario (si ya se vendió, se debe hacer un ajuste de inventario).
- **Otros costos en el comparador:** se estima $ 25.000 de cargue y descargue para envíos a Bogotá, para mostrar la columna con sentido. Se puede cambiar al registrar la venta.
- **Precio del aceite:** como no hay referencia pública confiable, los valores de ejemplo están marcados "Ejemplo — actualizar".
- **Factores de CO₂:** valores de ejemplo aproximados por material, editables en Configuración → Materiales.

## Interfaz

- **Colores de los gráficos:** los colores de los materiales no sirven como paleta de gráficos (gris y café no se distinguen bien para personas daltónicas, según el validador de paletas). Por eso los gráficos por material son barras de un solo color con el nombre en el eje, "Entró vs. salió" usa un par azul/naranja validado, y todos los gráficos tienen "Ver como tabla".
- **Franjas en la página pública:** se rotularon "En la mañana" / "En la tarde" para no confundirlas con el día "mañana".
- **En la vista del operario** las paradas pendientes van primero y las ya hechas quedan abajo en una lista compacta, para que la siguiente parada esté siempre a la vista.
