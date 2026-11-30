# Pendientes para la versión final

## Antes de producción

- **Base de datos:** cambiar `provider = "sqlite"` por `"postgresql"` en `prisma/schema.prisma`, poner la cadena de conexión en `DATABASE_URL` y ejecutar `npx prisma migrate dev` para crear migraciones formales (la demo usa `prisma db push`).
- **Archivos:** mover fotos, logos, firmas y soportes a un almacenamiento de archivos (S3, Cloudflare R2, etc.). Hoy se guardan comprimidos dentro de la base.
- **Seguridad:** definir `SESSION_SECRET` largo y secreto; quitar los botones "Entrar como … (demo)", la banda "Modo demostración", el código de portal `123456` y el botón "Reiniciar datos de demostración"; agregar "olvidé mi contraseña" y límite de intentos de ingreso.
- **Copias de seguridad** automáticas de la base de datos.
- **Hosting y dominio** con HTTPS (obligatorio para la ubicación del celular, la navegación en vivo, instalar la app y las notificaciones).
- **Servicio de rutas propio**: la navegación usa el servidor público de OSRM (gratuito, sin garantía). En producción conviene uno propio o un plan pago (OSRM/GraphHopper/Mapbox).

## Certificado de disposición final: plantilla oficial

Cuando el cliente entregue la plantilla oficial:

1. Si es solo texto, se pega en **Configuración → Certificados** usando las variables `{{razon_social}}`, `{{nit}}`, `{{cantidad}}`, `{{material}}`, `{{fechas}}`, `{{destino}}`, `{{aprovechamiento}}`, `{{consecutivo}}`, `{{fecha}}`, `{{empresa}}`, `{{nit_empresa}}`, `{{direccion}}`, `{{ciudad}}`.
2. Si cambia el diseño (posición del logo, tablas, sellos, márgenes), se edita un solo archivo: `src/lib/pdf/certificado.tsx` (componentes de `@react-pdf/renderer`). Los datos que recibe están en `DatosCertificado` (`src/lib/operaciones/certificados.ts`) y no cambian.
3. Los certificados ya emitidos guardan una "foto" de sus datos, así que el cambio de diseño no altera el contenido de los anteriores.
4. Verificar con el cliente la vigencia de la Resolución 0316 de 2018 y, para Bogotá, el Acuerdo 634 de 2015.

## Funciones para siguientes versiones (mostradas como "Próximamente")

- Recolección de orgánicos / compostaje (el material ya existe, inactivo).
- Publicidad automática para redes de los aliados y campañas por WhatsApp.
- Envío automático de WhatsApp con la API oficial de WhatsApp Business: implementar un nuevo proveedor en `src/lib/servicios/mensajes.ts` (`ProveedorMensajes`) sin tocar las pantallas. Requiere verificar el negocio en Meta y aprobar plantillas.
- Facturación electrónica DIAN (con un proveedor tecnológico).
- Trabajo sin internet para el operario (la app ya se instala y muestra una página "sin conexión"; falta guardar recolecciones sin señal y enviarlas al volver).
- Historial del recorrido GPS (hoy se guarda solo la última ubicación de cada conductor).
- App nativa (Capacitor): sonido de notificación 100 % propio con pantalla apagada y GPS en segundo plano con la pantalla apagada.
- Reportes ambientales en formatos oficiales.
- Integración con la app Ecopuntos real, si hay acuerdo con sus dueños.
- Fuente automática de precios de referencia: implementar `FuenteDePrecios` en `src/lib/servicios/fuenteDePrecios.ts`.
- Rol "Contador" de solo lectura: ya existe en `src/lib/permisos.ts`; falta crear el usuario desde Configuración y revisar las pantallas que ve.

## Mejoras sugeridas

- Escanear un QR en cada parada para validar la entrega (idea de Ecopuntos).
- Vencimiento automático de puntos (el ajuste existe; falta la tarea programada que los vence).
- Pruebas automáticas de pantallas en el flujo de integración continua (hoy existe `npm run e2e` para correr a mano).
