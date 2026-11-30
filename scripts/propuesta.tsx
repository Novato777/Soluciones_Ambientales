// Genera la propuesta en PDF para el cliente: npx tsx scripts/propuesta.tsx
import React from "react";
import { Document, Page, Text, View, StyleSheet, renderToFile, Svg, Rect, Path, Font } from "@react-pdf/renderer";

// Sin cortar palabras con guiones.
Font.registerHyphenationCallback((palabra) => [palabra]);

const VERDE = "#0E8F5A";
const VERDE_OSC = "#0B6B44";
const VERDE_SUAVE = "#E8F7EF";
const AMBAR = "#F2A516";
const AMBAR_SUAVE = "#FEF4DC";
const TEXTO = "#16211C";
const GRIS = "#56635B";
const BORDE = "#E2E7E3";

const s = StyleSheet.create({
  pagina: { paddingTop: 32, paddingBottom: 40, paddingHorizontal: 38, fontFamily: "Helvetica", fontSize: 10.5, color: TEXTO, lineHeight: 1.45 },
  h1: { fontSize: 21, fontFamily: "Helvetica-Bold", color: TEXTO, lineHeight: 1.2 },
  h2: { fontSize: 14, fontFamily: "Helvetica-Bold", color: VERDE_OSC, marginBottom: 6, marginTop: 12 },
  sub: { fontSize: 11, color: GRIS, marginTop: 4 },
  tarjeta: { width: "49%", borderWidth: 1, borderColor: BORDE, borderRadius: 8, paddingVertical: 6, paddingHorizontal: 8, marginBottom: 6 },
  tituloTarjeta: { fontFamily: "Helvetica-Bold", fontSize: 10.5, marginBottom: 1, color: VERDE_OSC },
  textoTarjeta: { fontSize: 9.5, color: GRIS, lineHeight: 1.35 },
  vineta: { flexDirection: "row", marginBottom: 2 },
  punto: { width: 14, color: VERDE, fontFamily: "Helvetica-Bold" },
  pie: { position: "absolute", bottom: 22, left: 40, right: 40, fontSize: 8.5, color: GRIS, textAlign: "center" },
});

const MODULOS: [string, string][] = [
  ["Pedidos desde un enlace o QR", "Tus clientes piden la recolección desde el celular, sin descargar nada ni crear cuenta, y ven el estado de su pedido."],
  ["Recolecciones en el celular", "El operario ve sus paradas del día en orden, abre la ruta en Google Maps y marca \"Recolectado\" con botones grandes."],
  ["Inventario", "Sabes cuánto material tienes guardado, dónde está y cuánto vale. Sube y baja solo."],
  ["¿A quién me conviene vender?", "Compara tus compradores y te dice cuál deja más ganancia después de pagar el flete."],
  ["Rutas y transporte", "Organiza la mejor ruta del día para gastar menos combustible. Controla vehículos, fletes y vencimiento del SOAT."],
  ["Dinero", "Lo que entra, lo que sale y lo que ganas cada mes, en pesos y sin digitar dos veces. Se descarga a Excel para el contador."],
  ["Certificados de disposición final", "Genera el certificado en PDF para restaurantes y negocios, con código QR para que cualquier inspector lo verifique."],
  ["Recordatorios por WhatsApp", "El sistema calcula cuándo le toca a cada cliente y con un toque abre WhatsApp con el mensaje listo."],
  ["Puntos y beneficios", "Tus clientes ganan puntos al entregar material y los cambian por descuentos en negocios aliados."],
  ["Con tu marca", "Tu nombre, logo y colores en todo el sistema, en los certificados y en lo que ven tus clientes."],
];

const BENEFICIOS = [
  "Tienes el control de toda la empresa en un solo lugar, desde el computador o el celular.",
  "Tus clientes piden recolecciones fácil y ningún cliente se queda sin su recolección.",
  "Vendes mejor porque sabes a quién te conviene vender cada material.",
  "Ahorras combustible con rutas organizadas.",
  "Le das a los restaurantes el certificado que les piden las autoridades.",
  "Es fácil de usar: está pensado para personas que no saben de tecnología.",
];

const EXTRAS: [string, string][] = [
  ["WhatsApp automático", "Los mensajes salen solos, sin tocar nada (usa la API oficial de WhatsApp; Meta cobra cada conversación)."],
  ["Facturación electrónica DIAN", "Emitir tus facturas electrónicas desde el sistema."],
  ["App que funciona sin internet", "El operario sigue trabajando aunque no tenga señal y todo se sincroniza después."],
  ["Recolección de orgánicos / compostaje", "Agregar este nuevo servicio al sistema."],
  ["Publicidad automática", "Publicaciones para las redes de tus aliados y campañas por WhatsApp."],
  ["GPS en tiempo real", "Ver en el mapa dónde va el vehículo durante la ruta."],
  ["Reportes ambientales oficiales", "Formatos listos para entregar a la autoridad ambiental."],
];

function Logo() {
  return (
    <Svg viewBox="0 0 48 48" style={{ width: 46, height: 46 }}>
      <Rect width="48" height="48" rx="12" fill={VERDE} />
      <Path d="M12 30c0-10 8-17 22-18-1 13-8 21-17 21-2 0-3.5-.5-5-1.5" fill="#FFFFFF" />
      <Path d="M34 25c2.6 3.3 4 5.8 4 7.6a4 4 0 0 1-8 0c0-1.8 1.4-4.3 4-7.6z" fill={AMBAR} />
    </Svg>
  );
}

function Vineta({ children }: { children: string }) {
  return (
    <View style={s.vineta}>
      <Text style={s.punto}>•</Text>
      <Text style={{ flex: 1 }}>{children}</Text>
    </View>
  );
}

const Pie = () => <Text style={s.pie} fixed render={({ pageNumber, totalPages }) => `Propuesta · Sistema de gestión de recolección · Página ${pageNumber} de ${totalPages}`} />;

const doc = (
  <Document title="Propuesta - Sistema de gestión de recolección" author="Propuesta comercial">
    <Page size="LETTER" style={s.pagina}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 6 }}>
        <Logo />
        <Text style={{ fontSize: 11, color: VERDE_OSC, fontFamily: "Helvetica-Bold", letterSpacing: 1 }}>PROPUESTA</Text>
      </View>
      <Text style={s.h1}>Sistema de gestión para tu empresa de reciclaje y aceite de cocina usado</Text>
      <Text style={s.sub}>Una sola herramienta para manejar recolecciones, inventario, ventas, rutas, dinero, certificados y clientes. Funciona en el computador y en el celular, sin instalar nada.</Text>

      <View style={{ backgroundColor: VERDE_SUAVE, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 14, marginTop: 10 }}>
        <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 13, color: VERDE_OSC, marginBottom: 6 }}>¿Qué ganas con el sistema?</Text>
        {BENEFICIOS.map((b) => <Vineta key={b}>{b}</Vineta>)}
      </View>

      <Text style={s.h2}>Lo que hace el sistema</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between" }}>
        {MODULOS.map(([t, d]) => (
          <View key={t} style={s.tarjeta} wrap={false}>
            <Text style={s.tituloTarjeta}>{t}</Text>
            <Text style={s.textoTarjeta}>{d}</Text>
          </View>
        ))}
      </View>
      <Pie />
    </Page>

    <Page size="LETTER" style={s.pagina}>
      <Text style={[s.h2, { marginTop: 0 }]}>Todo se conecta solo</Text>
      <Text>Cuando el operario marca una recolección como hecha, el sistema hace el resto sin que nadie tenga que digitar nada:</Text>
      <View style={{ marginTop: 6 }}>
        <Vineta>Sube el inventario con la cantidad real.</Vineta>
        <Vineta>Queda registrado el pago al cliente en tus cuentas.</Vineta>
        <Vineta>El cliente gana sus puntos.</Vineta>
        <Vineta>Se programa solo el próximo recordatorio.</Vineta>
        <Vineta>Queda listo el mensaje de agradecimiento por WhatsApp y, si es un negocio, el certificado.</Vineta>
      </View>

      <Text style={s.h2}>Inversión</Text>
      <View style={{ flexDirection: "row", gap: 12 }}>
        <View style={{ flex: 1, borderWidth: 2, borderColor: VERDE, borderRadius: 10, padding: 12 }}>
          <Text style={{ color: GRIS, fontSize: 10.5 }}>COMPRA DEL SISTEMA</Text>
          <Text style={{ fontSize: 26, lineHeight: 1.15, fontFamily: "Helvetica-Bold", color: VERDE_OSC, marginTop: 2 }}>$ 2.200.000</Text>
          <Text style={{ color: GRIS }}>Pago único</Text>
          <Text style={{ marginTop: 8, fontSize: 10 }}>Incluye todos los módulos descritos, configuración con tu marca, carga de tus datos iniciales y capacitación para tu equipo.</Text>
        </View>
        <View style={{ flex: 1, borderWidth: 2, borderColor: AMBAR, borderRadius: 10, padding: 12 }}>
          <Text style={{ color: GRIS, fontSize: 10.5 }}>MENSUALIDAD</Text>
          <Text style={{ fontSize: 26, lineHeight: 1.15, fontFamily: "Helvetica-Bold", color: TEXTO, marginTop: 2 }}>$ 110.000</Text>
          <Text style={{ color: GRIS }}>Cada mes</Text>
          <Text style={{ marginTop: 8, fontSize: 10 }}>Incluye el sistema funcionando en internet, copias de seguridad de tu información, soporte y ajustes menores.</Text>
        </View>
      </View>

      <Text style={s.h2}>Actualizaciones extras (opcionales)</Text>
      <Text style={{ marginBottom: 6, color: GRIS }}>Se pueden agregar después, cuando las necesites. Cada una se cotiza aparte.</Text>
      <View style={{ borderWidth: 1, borderColor: BORDE, borderRadius: 8 }}>
        {EXTRAS.map(([t, d], i) => (
          <View key={t} style={{ flexDirection: "row", paddingVertical: 5, paddingHorizontal: 8, borderTopWidth: i ? 1 : 0, borderTopColor: BORDE, backgroundColor: i % 2 ? "#FFFFFF" : AMBAR_SUAVE }} wrap={false}>
            <Text style={{ width: 205, paddingRight: 10, fontFamily: "Helvetica-Bold", fontSize: 10 }}>{t}</Text>
            <Text style={{ flex: 1, fontSize: 9.5, color: GRIS }}>{d}</Text>
          </View>
        ))}
      </View>

      <Text style={s.h2}>¿Cómo empezamos?</Text>
      <View>
        {["Apruebas la propuesta.", "Configuramos el sistema con tu nombre, logo, colores, materiales, precios y clientes.", "Capacitamos a tu equipo y empiezan a usarlo desde el celular."].map((t, i) => (
          <View key={t} style={{ flexDirection: "row", alignItems: "center", marginBottom: 4 }}>
            <Text style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: VERDE, color: "#FFFFFF", fontFamily: "Helvetica-Bold", textAlign: "center", paddingTop: 4, fontSize: 10, marginRight: 8 }}>{i + 1}</Text>
            <Text style={{ flex: 1 }}>{t}</Text>
          </View>
        ))}
      </View>
      <Pie />
    </Page>
  </Document>
);

renderToFile(doc, "Propuesta-Sistema-Gestion-Recoleccion.pdf").then(() => console.log("PDF creado"));
