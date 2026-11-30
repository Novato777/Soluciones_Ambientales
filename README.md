# EcoGestor · Gestión — Demo

Demo funcional del sistema de gestión para una empresa de recolección de reciclaje y aceite de cocina usado (ACU). Todos los módulos funcionan con datos de ejemplo realistas, en español de Colombia, y están pensados para usarse desde el celular.

> "EcoGestor" es un nombre temporal. El nombre, el logo y los colores se cambian en **Configuración → Identidad de la empresa**, sin tocar código.

## Cómo instalar y abrir la demo

Requisitos: **Node.js 20 o más reciente** (probado con Node 24). No hace falta instalar bases de datos ni crear cuentas en ningún servicio.

```bash
npm install
npm run dev
```

Abre **http://localhost:3000**. La primera vez, `npm run dev` crea la base de datos (un archivo SQLite en `prisma/demo.db`) y carga los datos de ejemplo solo.

**Para verla en un celular** conectado al mismo wifi: abre `http://IP-DEL-COMPUTADOR:3000` (por ejemplo `http://192.168.1.20:3000`). En Windows la IP aparece con el comando `ipconfig`.

## Usuarios de prueba

En la pantalla de ingreso hay dos botones grandes: **Entrar como Administrador (demo)** y **Entrar como Operario (demo)**. También se puede entrar con correo y contraseña:

| Rol | Correo | Contraseña |
|---|---|---|
| Administrador (Carlos Ramírez, Gerente) | admin@demo.co | demo1234 |
| Operario (Jhon Fredy Ospina) | operario@demo.co | demo1234 |
| Operario (Luis Ángel Montoya) | operario2@demo.co | demo1234 |

Otros datos de prueba:

- **Portal del cliente** (`/mis-puntos`): WhatsApp de un cliente de ejemplo, por ejemplo **311 000 0000** (Restaurante El Fogón), y el código **123456**.
- **Validar cupón** (`/validar-cupon`): PIN de los aliados **1111** (Panadería La Espiga), **2222** (Café de la Montaña), **3333** (Tienda Natural Verde Vida), **4444** (la empresa).

## Comandos

| Comando | Qué hace |
|---|---|
| `npm run dev` | Levanta la demo en http://localhost:3000 |
| `npm run seed` | Carga los datos de demostración (borra lo anterior) |
| `npm run reset-demo` | Revisa la base y vuelve a cargar los datos de ejemplo |
| `npm run build` | Compila la versión de producción (`npm start` la ejecuta) |
| `npm test` | Pruebas de cálculos: dinero, rutas, fechas, festivos, puntos, consecutivos |
| `npm run e2e` | Recorre el guion completo de la demo en un celular de 360 px (necesita `npm run dev` abierto y Edge o Chrome instalados) |
| `node scripts/capturas-v2.mjs URL carpeta` | Capturas de las pantallas nuevas a 360 px y revisión de desbordes |

También se puede reiniciar desde **Configuración → Datos de demostración → Reiniciar datos de demostración**.

Los datos de ejemplo usan fechas relativas a hoy, así que la demo siempre se ve actual: 30 clientes, unas 190 recolecciones en 4 meses, 8 recolecciones hoy (3 hechas), 4 solicitudes nuevas, 6 recordatorios para hoy y 2 vencidos, 6 compradores, 20 ventas (2 a crédito, 1 vencida), 10 certificados (1 anulado), 4 aliados con 6 beneficios y 8 canjes, y la prensa dañada.

## Guion para presentar la demo (10 a 15 minutos)

1. **"Así se ve TU sistema"**: Configuración → Identidad de la empresa. Cambia el color principal y mira la vista previa en vivo; al guardar cambia en todo el sistema, las páginas públicas y los certificados.
2. **El restaurante pide una recolección** desde el celular: Configuración → Enlace para pedir recolección (copia el enlace o descarga el QR) → `/solicitar`. En 4 pasos recibe su código y puede ver el estado en `/seguimiento/RC-…`.
3. **El dueño la programa**: **Pedidos** → "Nuevas" → **Programar**. Al terminar ofrece enviar la confirmación por WhatsApp con el mensaje listo. (Si tiene las notificaciones activas, el pedido le llega al celular con sonido.)
4. **Rutas → Armar ruta**: elige el día y el conductor; la ruta se ordena sola desde donde está el conductor (o la base) y pasa por todas las paradas, de la más cercana a la más lejana. Se pueden tocar paradas para quitarlas, agregar clientes con **+ Cliente** o sumar pedidos sin programar. Muestra km, tiempo, combustible, carga y clima. **Enviar ruta a …** le llega como notificación al conductor.
5. **El conductor** (entra como Operario en otro celular): botón central **Navegar** → navegación en vivo a pantalla completa (sigue el GPS, dibuja la ruta por calles, dice el siguiente giro con voz). En la parada: **Recolectado**, cantidad real y **Guardar recolección**; vuelve solo a la navegación. La oficina ve el camión moverse en **Rutas** y en **Inicio → Conductores**.
6. **Pasa solo**: la pantalla de éxito muestra cómo sube el inventario, el pago al cliente, los puntos ganados y la próxima recolección. Botón **Enviar agradecimiento por WhatsApp**.
7. **Certificado**: Certificados → Nuevo certificado (o desde la recolección de un negocio con aceite) → vista previa en PDF → **Emitir**. Abre la página de verificación (o escanea el QR): dice **AUTÉNTICO**.
8. **Ventas → ¿A quién me conviene vender?**: el comparador recomienda la Planta BioAndes aunque paga $ 200 menos por litro, porque no cobra flete. **Vender a este comprador**: el inventario baja y el dinero entra solo.
9. **Dinero**: entró, salió y ganancia del mes sin digitar nada dos veces. Movimientos → **Exportar a Excel**; Reportes para el contador.
10. **Recordatorios**: el semáforo muestra a quién toca avisar hoy. **Enviar recordatorio por WhatsApp** abre WhatsApp con el mensaje escrito; también se pueden enviar todos uno por uno.
11. **Puntos Verdes**: `/mis-puntos` (311 000 0000 / 123456). El cliente ve su impacto (litros de agua protegidos), canjea un beneficio y el aliado lo valida en `/validar-cupon`. Directorio público de negocios responsables en `/aliados`.
12. **Cierre**: tarjetas **Próximamente** en Configuración y en "Más" (compostaje, publicidad automática, WhatsApp automático, DIAN…).

## App instalable y notificaciones

- **Instalar**: en el celular abrir el sistema con **https** (por ejemplo con el túnel de Cloudflare) → menú ⋮ → **Instalar app** (Android) o **Compartir → Agregar a inicio** (iPhone, iOS 16.4 o más).
- **Notificaciones**: **Más → Notificaciones → Activar**. Llegan aunque la app esté cerrada y la pantalla apagada: pedido nuevo (al administrador), ruta nueva y parada nueva (al conductor), recolectado y "no se pudo" (al administrador). Botón **Probar** para verificar.
- **Sonido**: con la app abierta suena el sonido propio (`public/sonidos/aviso.wav`). Con la pantalla apagada el celular usa el sonido de notificaciones configurado para la app en Android (Ajustes → Apps → [nombre] → Notificaciones → Sonido); un sonido 100 % propio con pantalla apagada requiere la app nativa (ver PENDIENTES).
- Las llaves de las notificaciones (VAPID) se crean solas la primera vez y se guardan en la base. Para fijarlas, poner `VAPID_PUBLIC_KEY` y `VAPID_PRIVATE_KEY` en `.env`.
- Íconos y sonido se regeneran con `node scripts/generar-recursos.mjs`.

## Páginas públicas (sin iniciar sesión)

`/solicitar`, `/seguimiento/[codigo]`, `/mis-puntos`, `/verificar/[codigo]`, `/aliados` y `/validar-cupon`.

## Tecnología

Next.js 15 (App Router) + TypeScript, Tailwind CSS 4, PWA con Web Push (`web-push`), Prisma 6 + SQLite (se pasa a PostgreSQL cambiando el `provider` en `prisma/schema.prisma`), Leaflet + OpenStreetMap, Open-Meteo para el clima, OSRM opcional para dibujar el recorrido por calles, Recharts, @react-pdf/renderer + qrcode, SheetJS (xlsx) y Vitest. WhatsApp funciona con enlaces "clic para chatear" (`wa.me`), sin costo.

Ninguna llave de API es obligatoria. Si no hay internet, el sistema sigue funcionando y solo el mapa, el clima y la búsqueda de direcciones avisan que no hay conexión.

## Estructura

```
prisma/                 Esquema de la base de datos y semilla
public/                 sw.js (service worker), íconos de la app, sonido de notificaciones, offline.html
src/app/(panel)/        Pantallas internas: inicio, clientes, recolecciones, inventario,
                        comercio, transporte, mapa, dinero, certificados, recordatorios,
                        puntos, configuración, ayuda
src/app/(publico)/      Páginas públicas
src/app/api/            PDF de certificados, QR, afiche y exportar a Excel
src/app/api/ubicacion   GPS del conductor (lo envía el celular; lo lee el mapa en vivo)
src/backend/notificaciones.ts  Envío de notificaciones push (Web Push + VAPID)
src/shared/navegacion.ts       Instrucciones de giro en español y cálculos de la navegación en vivo
src/lib/servicios/      Lógica de negocio pura y probada (ganancia, rutas, comparador,
                        puntos, consecutivos, recordatorios, plantillas, mensajes, precios)
src/lib/operaciones/    Lo que pasa solo entre módulos, en una sola transacción (sección 21)
src/lib/acciones/       Acciones del servidor que usan las pantallas
src/lib/demo/           Datos de demostración
src/components/         Componentes de interfaz
scripts/e2e.mjs         Prueba de punta a punta del guion
```

Ver también [DECISIONES.md](DECISIONES.md) y [PENDIENTES.md](PENDIENTES.md).
