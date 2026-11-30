// Genera la guía "Cómo funciona el sistema" en PDF: npx tsx scripts/guia.tsx
import React from "react";
import { Document, Page, Text, View, StyleSheet, renderToFile, Svg, Rect, Path, Font } from "@react-pdf/renderer";

Font.registerHyphenationCallback((palabra) => [palabra]);

const VERDE = "#0E8F5A";
const VERDE_OSC = "#0B6B44";
const VERDE_SUAVE = "#E8F7EF";
const AMBAR = "#F2A516";
const AMBAR_SUAVE = "#FEF4DC";
const AZUL_SUAVE = "#E6F2FB";
const AZUL = "#1F6FB2";
const TEXTO = "#16211C";
const GRIS = "#56635B";
const BORDE = "#E2E7E3";

const s = StyleSheet.create({
  pagina: { paddingTop: 32, paddingBottom: 42, paddingHorizontal: 38, fontFamily: "Helvetica", fontSize: 10.5, color: TEXTO, lineHeight: 1.45 },
  h1: { fontSize: 22, fontFamily: "Helvetica-Bold", lineHeight: 1.2 },
  h2: { fontSize: 14, fontFamily: "Helvetica-Bold", color: VERDE_OSC, marginBottom: 6, marginTop: 12 },
  gris: { color: GRIS },
  negrita: { fontFamily: "Helvetica-Bold" },
  pie: { position: "absolute", bottom: 20, left: 38, right: 38, fontSize: 8.5, color: GRIS, textAlign: "center" },
});

function Logo() {
  return (
    <Svg viewBox="0 0 48 48" style={{ width: 42, height: 42 }}>
      <Rect width="48" height="48" rx="12" fill={VERDE} />
      <Path d="M12 30c0-10 8-17 22-18-1 13-8 21-17 21-2 0-3.5-.5-5-1.5" fill="#FFFFFF" />
      <Path d="M34 25c2.6 3.3 4 5.8 4 7.6a4 4 0 0 1-8 0c0-1.8 1.4-4.3 4-7.6z" fill={AMBAR} />
    </Svg>
  );
}

const Pie = () => <Text style={s.pie} fixed render={({ pageNumber, totalPages }) => `Guía: cómo funciona el sistema · Página ${pageNumber} de ${totalPages}`} />;

function Vineta({ children }: { children: React.ReactNode }) {
  return (
    <View style={{ flexDirection: "row", marginBottom: 2 }}>
      <Text style={{ width: 12, color: VERDE, fontFamily: "Helvetica-Bold" }}>•</Text>
      <Text style={{ flex: 1 }}>{children}</Text>
    </View>
  );
}

/** Un paso del flujo: número, título, dónde se hace, qué se hace y qué pasa después. */
function Paso({ n, titulo, quien, donde, items, resultado }: { n: number; titulo: string; quien: string; donde: string; items: React.ReactNode[]; resultado?: string }) {
  return (
    <View wrap={false} style={{ borderWidth: 1, borderColor: BORDE, borderRadius: 10, marginBottom: 9, overflow: "hidden" }}>
      <View style={{ flexDirection: "row", alignItems: "center", backgroundColor: VERDE_SUAVE, paddingVertical: 6, paddingHorizontal: 10 }}>
        <Text style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: VERDE, color: "#FFFFFF", fontFamily: "Helvetica-Bold", fontSize: 11, textAlign: "center", paddingTop: 5, marginRight: 8 }}>{n}</Text>
        <Text style={{ flex: 1, fontFamily: "Helvetica-Bold", fontSize: 12.5, color: VERDE_OSC }}>{titulo}</Text>
        <Text style={{ fontSize: 9, color: GRIS }}>{quien}</Text>
      </View>
      <View style={{ paddingHorizontal: 10, paddingVertical: 7 }}>
        <Text style={{ fontSize: 9.5, color: GRIS, marginBottom: 4 }}>Dónde: <Text style={{ color: TEXTO, fontFamily: "Helvetica-Bold" }}>{donde}</Text></Text>
        {items.map((it, i) => <Vineta key={i}>{it}</Vineta>)}
        {resultado && (
          <View style={{ marginTop: 4, backgroundColor: AMBAR_SUAVE, borderRadius: 6, paddingVertical: 4, paddingHorizontal: 8 }}>
            <Text style={{ fontSize: 9.5 }}><Text style={s.negrita}>Resultado: </Text>{resultado}</Text>
          </View>
        )}
      </View>
    </View>
  );
}

const B = ({ children }: { children: React.ReactNode }) => <Text style={s.negrita}>{children}</Text>;

const FLUJO = ["Cliente", "Solicitud", "Programar", "Ruta del día", "Recolectado", "Pasa solo", "Vender", "Dinero"];

function Modulo({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <View wrap={false} style={{ width: "49%", borderWidth: 1, borderColor: BORDE, borderRadius: 8, paddingVertical: 6, paddingHorizontal: 8, marginBottom: 6 }}>
      <Text style={{ fontFamily: "Helvetica-Bold", color: VERDE_OSC, marginBottom: 1 }}>{titulo}</Text>
      <Text style={{ fontSize: 9.5, color: GRIS, lineHeight: 1.35 }}>{texto}</Text>
    </View>
  );
}

const doc = (
  <Document title="Guía - Cómo funciona el sistema" author="Guía de uso">
    <Page size="LETTER" style={s.pagina}>
      <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 6 }}>
        <Logo />
        <Text style={{ marginLeft: 10, fontSize: 11, color: VERDE_OSC, fontFamily: "Helvetica-Bold", letterSpacing: 1 }}>GUÍA RÁPIDA</Text>
      </View>
      <Text style={s.h1}>Cómo funciona el sistema, paso a paso</Text>
      <Text style={[s.gris, { fontSize: 11, marginTop: 4 }]}>Desde que creas un cliente hasta que vendes el material y ves la ganancia. Los nombres en negrita son los botones y menús que vas a encontrar en la pantalla.</Text>

      <Text style={s.h2}>¿Quién usa el sistema?</Text>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {[
          ["Administrador (dueño)", "Ve y hace todo, desde el computador o el celular: clientes, recolecciones, ventas, dinero y configuración."],
          ["Operario (recolector)", "Solo desde el celular: sus paradas del día, la ruta, marcar \"Recolectado\" y registrar gastos del camino. No ve el dinero de la empresa."],
          ["Cliente", "No necesita usuario ni contraseña: pide recolecciones desde un enlace o QR y consulta sus puntos y certificados."],
        ].map(([t, d]) => (
          <View key={t} style={{ flex: 1, backgroundColor: AZUL_SUAVE, borderRadius: 8, padding: 8 }}>
            <Text style={{ fontFamily: "Helvetica-Bold", color: AZUL, marginBottom: 2 }}>{t}</Text>
            <Text style={{ fontSize: 9.5 }}>{d}</Text>
          </View>
        ))}
      </View>

      <Text style={s.h2}>El flujo completo en una línea</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center" }}>
        {FLUJO.map((f, i) => (
          <View key={f} style={{ flexDirection: "row", alignItems: "center", marginBottom: 6 }}>
            <View style={{ borderWidth: 1.5, borderColor: VERDE, borderRadius: 14, paddingVertical: 3, paddingHorizontal: 8, backgroundColor: i === 5 ? AMBAR_SUAVE : "#FFFFFF" }}>
              <Text style={{ fontSize: 9.5, fontFamily: "Helvetica-Bold", color: VERDE_OSC }}>{i + 1}. {f}</Text>
            </View>
            {i < FLUJO.length - 1 && <Text style={{ marginHorizontal: 4, color: VERDE, fontFamily: "Helvetica-Bold", fontSize: 13 }}>›</Text>}
          </View>
        ))}
      </View>
      <Text style={[s.gris, { fontSize: 9.5 }]}>Al mismo tiempo, el sistema arma los certificados, los recordatorios y los puntos de cada cliente.</Text>

      <Text style={s.h2}>Paso a paso</Text>
      <Paso n={1} titulo="Crear el cliente" quien="Administrador" donde="Clientes › Nuevo cliente"
        items={[
          <><B>¿Quién es?</B> Nombre, tipo de cliente (hogar, restaurante, hotel...) y WhatsApp. Si el número ya existe, el sistema avisa y ofrece abrir ese cliente.</>,
          <><B>¿Dónde?</B> Dirección y barrio. El botón <B>Ubicar en el mapa</B> busca la dirección; si el punto no queda exacto, se toca el mapa o se arrastra el pin.</>,
          <><B>¿Qué entrega?</B> Los materiales, la cantidad habitual, cada cuántos días se recoge y cómo se le reconoce: <B>le pagamos en dinero</B>, <B>le damos puntos</B> o <B>ninguna</B>.</>,
          <><B>Más datos (opcional):</B> contacto, NIT (necesario para el certificado), horario y si quiere aparecer en el directorio de negocios responsables.</>,
        ]}
        resultado="El cliente queda con su ficha: datos, mapa, próxima recolección, historial, dinero, puntos y certificados. También se puede crear solo cuando pide desde el enlace." />
      <Paso n={2} titulo="Llega una solicitud de recolección" quien="Cliente o administrador" donde="Enlace público /solicitar, o Solicitudes y recolecciones › Nueva recolección"
        items={[
          <><B>Desde el enlace o el QR</B> (el cliente, en su celular): escribe su WhatsApp (si ya es cliente lo saluda y llena sus datos), elige materiales y cantidad aproximada, confirma la dirección, elige día y franja (mañana o tarde) y toca <B>Pedir recolección</B>. Recibe un código, por ejemplo RC-1043, para ver el estado.</>,
          <><B>Por llamada</B> (el administrador): <B>Nueva recolección</B>, elige el cliente, los materiales y el día. Mientras llena los datos ve cuánto le deja aprox. esa recolección.</>,
          <><B>Desde un recordatorio:</B> con el botón <B>Crear la recolección</B>.</>,
        ]}
        resultado="La solicitud aparece en la columna Nuevas de la bandeja, con el material, el barrio y la ganancia estimada." />

      <Paso n={3} titulo="Programar" quien="Administrador" donde="Solicitudes y recolecciones › columna Nuevas › Programar"
        items={[
          <>Elige el día, la franja, el vehículo y el operario (el sistema sugiere los valores).</>,
          <>Al terminar ofrece <B>enviar la confirmación por WhatsApp</B>: se abre WhatsApp con el mensaje escrito y solo se toca Enviar.</>,
        ]}
        resultado="La recolección pasa a Programadas y le aparece al operario en su celular ese día." />

      <Paso n={4} titulo="Organizar la ruta del día" quien="Administrador" donde="Mapa y rutas › Ruta del día"
        items={[
          <>Elige la fecha y el vehículo, y toca <B>Organizar la mejor ruta</B>.</>,
          <>El sistema muestra las paradas en orden, los km, el tiempo, el combustible estimado, cuánto se ahorra frente al orden original, la carga del vehículo y el clima del día.</>,
          <>El orden se puede cambiar a mano con las flechas o arrastrando.</>,
          <>Toca <B>Guardar ruta y asignar al operario</B>.</>,
        ]}
        resultado="El operario ve sus paradas numeradas y el costo de combustible queda repartido entre las recolecciones." />

      <Paso n={5} titulo="Recoger en la calle" quien="Operario (celular)" donde="Hoy"
        items={[
          <><B>Iniciar ruta en Google Maps</B> abre la navegación con todas las paradas.</>,
          <>En cada parada hay tres botones grandes: <B>Recolectado</B>, <B>No se pudo</B> y <B>Navegar</B>.</>,
          <><B>Recolectado:</B> escribe la cantidad real (botones + y -), si el material está suelto o prensado, cómo se le pagó al cliente (efectivo, Nequi, Daviplata, transferencia o queda pendiente) y, si quiere, una foto. Toca <B>Guardar recolección</B>.</>,
          <><B>No se pudo:</B> elige el motivo (no había nadie, no tenía material, dirección errada) y puede <B>Reprogramar</B> con mensaje de WhatsApp listo.</>,
          <>En <B>Más › Registrar gasto</B> anota combustible, peajes o parqueadero, con foto del recibo.</>,
        ]} />
      <View wrap={false} style={{ borderWidth: 2, borderColor: AMBAR, borderRadius: 10, padding: 10, marginBottom: 9, backgroundColor: AMBAR_SUAVE }}>
        <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 13, marginBottom: 4 }}>6. Lo que pasa solo al tocar &quot;Guardar recolección&quot;</Text>
        <Vineta><B>Inventario:</B> sube con la cantidad real de cada material.</Vineta>
        <Vineta><B>Dinero:</B> si se le pagó al cliente, queda registrada la salida en la cuenta usada; si quedó pendiente, queda como cuenta por pagar.</Vineta>
        <Vineta><B>Puntos:</B> si el cliente es de puntos, los gana al instante (más bonos de primera recolección, cliente puntual o referido).</Vineta>
        <Vineta><B>Recordatorio:</B> calcula la próxima fecha (fecha de hoy + frecuencia), saltando domingos y festivos.</Vineta>
        <Vineta><B>Mensajes:</B> ofrece <B>Enviar agradecimiento por WhatsApp</B> con los litros de agua protegidos y los puntos.</Vineta>
        <Vineta><B>Certificado:</B> si es un negocio que entregó aceite, ofrece <B>Generar certificado</B>.</Vineta>
      </View>

      <Paso n={7} titulo="Certificado de disposición final" quien="Administrador" donde="Certificados › Nuevo certificado (o desde la recolección o la ficha del cliente)"
        items={[
          <>Paso 1: datos del negocio (razón social, NIT, dirección). Si faltaban en la ficha, se guardan allá también.</>,
          <>Paso 2: elige una o varias recolecciones (también todas las del mes en un solo certificado), el destino final y el tipo de aprovechamiento.</>,
          <>Paso 3: vista previa del PDF y <B>Emitir certificado</B>. Recibe un número que no se repite (CDF-2026-0001) y un código QR.</>,
          <>Se puede <B>Descargar PDF</B>, <B>Enviar por WhatsApp</B> o <B>Imprimir</B>. Un certificado emitido no se edita: si tiene un error, se <B>anula</B> con motivo y se hace uno nuevo.</>,
        ]}
        resultado="Cualquier inspector escanea el QR y ve &quot;Certificado AUTÉNTICO&quot; (o &quot;ANULADO&quot;)." />

      <Paso n={8} titulo="Vender el material" quien="Administrador" donde="Ventas › ¿A quién me conviene vender?"
        items={[
          <>Elige el material y la cantidad (por defecto, lo que hay guardado). El sistema compara a todos los compradores y los ordena por <B>ganancia neta</B>, ya descontando el flete.</>,
          <>Explica en palabras la mejor opción, por ejemplo: &quot;aunque paga $ 200 menos por litro, no pagas flete&quot;.</>,
          <><B>Vender a este comprador</B> abre la venta ya llena. Antes de guardar muestra un resumen y pide confirmar. No deja vender más de lo que hay.</>,
        ]}
        resultado="Baja el inventario, entra el dinero a la cuenta (o queda por cobrar si es a crédito) y el flete queda como gasto de transporte." />
      <Paso n={9} titulo="Ver el dinero" quien="Administrador" donde="Dinero"
        items={[
          <>Tres números grandes: <B>Entró</B>, <B>Salió</B> y <B>Ganancia</B> del mes, comparados con el mes pasado, y gráficos de lo que más deja y de en qué se va la plata.</>,
          <>Las ventas, los pagos a clientes y los gastos del camino aparecen solos. Lo demás (arriendo, insumos, nómina) se registra con <B>Entró dinero</B> o <B>Salió dinero</B>.</>,
          <>Saldo de cada cuenta (caja, Nequi, banco), traslados, <B>cierre de caja</B>, precios de mercado y reportes para el contador. Todo se descarga con <B>Exportar a Excel</B>.</>,
        ]} />

      <Paso n={10} titulo="Recordarle al cliente" quien="Administrador" donde="Recordatorios"
        items={[
          <>Semáforo con texto: <B>vencido</B> (rojo), <B>toca recordar hoy</B> (naranja), <B>faltan pocos días</B> (amarillo) y <B>con tiempo</B> (verde).</>,
          <><B>Enviar recordatorio por WhatsApp</B> muestra el mensaje (se puede editar), abre WhatsApp y al volver pregunta &quot;¿Se envió el mensaje?&quot; para no repetirlo.</>,
          <>Si hay varios, <B>Enviar todos, uno por uno</B> los va abriendo en orden.</>,
        ]} />

      <Paso n={11} titulo="Puntos y beneficios" quien="Cliente y negocio aliado" donde="Página Mis puntos y página Validar cupón"
        items={[
          <>El cliente entra con su WhatsApp y un código de 6 números. Ve sus puntos, su nivel (Semilla, Brote, Árbol, Bosque), los litros de agua que ha protegido, su próxima recolección y sus certificados.</>,
          <>Canjea un beneficio y recibe un cupón (por ejemplo PV-7KQ2). El negocio aliado lo valida con su PIN y lo marca como usado. Si un canje se anula, los puntos se devuelven solos.</>,
        ]} />

      <Text style={s.h2}>Otros módulos</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between" }}>
        <Modulo titulo="Inicio (panel Hoy)" texto="Recolecciones de hoy, solicitudes sin programar, recordatorios para enviar, dinero del mes, lo que tienes guardado y avisos importantes." />
        <Modulo titulo="Inventario" texto="Lo que tienes guardado por material y por ubicación. Trasladar, prensar, ajuste o pérdida (con motivo) y estado de los equipos, como la prensa." />
        <Modulo titulo="Transporte" texto="Vehículos con aviso de SOAT y revisión, tarifas de flete, calculadora de flete y viajes con sus costos." />
        <Modulo titulo="Configuración" texto="Nombre, logo y colores; materiales y precios; mensajes de WhatsApp; usuarios; cuentas; certificados; puntos; enlace y QR para pedir recolección." />
      </View>

      <View wrap={false} style={{ marginTop: 6, backgroundColor: VERDE_SUAVE, borderRadius: 10, padding: 10 }}>
        <Text style={{ fontFamily: "Helvetica-Bold", color: VERDE_OSC, marginBottom: 3 }}>Hecho para no equivocarse</Text>
        <Vineta>Nada se borra: se <B>archiva</B> y aparece un botón <B>Deshacer</B>; lo archivado se puede recuperar.</Vineta>
        <Vineta>Las acciones importantes piden confirmación con un resumen en palabras.</Vineta>
        <Vineta>Los errores dicen cómo arreglarlo, por ejemplo: &quot;El WhatsApp debe tener 10 números. Ejemplo: 300 123 4567&quot;.</Vineta>
        <Vineta>Cada pantalla tiene un botón <B>¿Cómo funciona?</B> y la primera vez hay un recorrido de bienvenida.</Vineta>
      </View>
    </Page>
  </Document>
);

renderToFile(doc, "Guia-Como-Funciona-el-Sistema.pdf").then(() => console.log("PDF creado"));
