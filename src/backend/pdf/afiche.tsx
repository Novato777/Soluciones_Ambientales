// Afiche para imprimir con el QR del enlace para pedir recolección (18.12).
import "server-only";
import { Document, Image, Page, Path, Rect, Svg, Text, View, renderToBuffer } from "@react-pdf/renderer";
import QRCode from "qrcode";
import { mostrarCelular } from "../formato";

export async function generarAfiche(d: { empresa: string; url: string; whatsapp: string; color: string; acento: string; logoUrl: string | null }): Promise<Buffer> {
  const qr = await QRCode.toDataURL(d.url, { margin: 1, width: 700, errorCorrectionLevel: "M" });
  const raster = !!d.logoUrl && /^data:image\/(png|jpe?g);/i.test(d.logoUrl);
  return renderToBuffer(
    <Document title={`Pide tu recolección - ${d.empresa}`}>
      <Page size="LETTER" style={{ padding: 0, fontFamily: "Helvetica", color: "#1F2A24" }}>
        <View style={{ backgroundColor: d.color, padding: 36, alignItems: "center" }}>
          {raster ? (
            // eslint-disable-next-line jsx-a11y/alt-text
            <Image src={d.logoUrl!} style={{ width: 80, height: 80, objectFit: "contain", marginBottom: 10 }} />
          ) : (
            <Svg viewBox="0 0 48 48" style={{ width: 80, height: 80, marginBottom: 10 }}>
              <Rect width="48" height="48" rx="12" fill="#FFFFFF" opacity={0.15} />
              <Path d="M12 30c0-10 8-17 22-18-1 13-8 21-17 21-2 0-3.5-.5-5-1.5" fill="#FFFFFF" />
              <Path d="M34 25c2.6 3.3 4 5.8 4 7.6a4 4 0 0 1-8 0c0-1.8 1.4-4.3 4-7.6z" fill={d.acento} />
            </Svg>
          )}
          <Text style={{ color: "#FFFFFF", fontSize: 30, fontFamily: "Helvetica-Bold" }}>{d.empresa}</Text>
        </View>
        <View style={{ alignItems: "center", padding: 30 }}>
          <Text style={{ fontSize: 34, fontFamily: "Helvetica-Bold", textAlign: "center", marginBottom: 6 }}>Escanea y pide tu recolección</Text>
          <Text style={{ fontSize: 16, color: "#5E6B63", textAlign: "center", marginBottom: 20 }}>Aceite de cocina usado y reciclaje. Sin descargar nada.</Text>
          {/* eslint-disable-next-line jsx-a11y/alt-text */}
          <Image src={qr} style={{ width: 300, height: 300 }} />
          <Text style={{ fontSize: 13, marginTop: 14 }}>{d.url}</Text>
          <Text style={{ fontSize: 16, marginTop: 24 }}>¿Prefieres escribirnos? WhatsApp {mostrarCelular(d.whatsapp)}</Text>
          <Text style={{ fontSize: 12, marginTop: 30, color: "#5E6B63", textAlign: "center" }}>1 litro de aceite usado puede contaminar hasta 1.000 litros de agua. ¡Gracias por cuidarla!</Text>
        </View>
      </Page>
    </Document>,
  );
}
