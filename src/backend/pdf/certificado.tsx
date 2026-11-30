// PDF del certificado de disposición final (plantilla provisional, sección 15.2).
// Para reemplazarla por la plantilla oficial del cliente: ver PENDIENTES.md.
import "server-only";
import { Document, Image, Page, Path, Rect, StyleSheet, Svg, Text, View, renderToBuffer } from "@react-pdf/renderer";
import QRCode from "qrcode";
import { renderPlantilla } from "../servicios/plantillas";
import { fechaLarga } from "../fechas";
import { cantidad, mostrarCelular } from "../formato";
import type { DatosCertificado } from "../operaciones/certificados";

export interface ParaPdf {
  datos: DatosCertificado;
  consecutivo: string | null;
  estado: string;
  codigoVerificacion: string;
  urlVerificacion: string;
  fechaEmision: string;
}

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/** "10 y 25 de noviembre de 2026" */
export function textoFechas(fechas: string[]): string {
  const ord = [...new Set(fechas)].sort();
  const f = (x: string) => `${Number(x.slice(8))} de ${MESES[Number(x.slice(5, 7)) - 1]} de ${x.slice(0, 4)}`;
  if (ord.length <= 1) return ord.map(f).join("");
  return `${ord.slice(0, -1).map(f).join(", ")} y ${f(ord[ord.length - 1])}`;
}

export function textoCertificado(p: ParaPdf): string {
  const g = p.datos.gestor!;
  return renderPlantilla(g.texto, {
    empresa: g.nombre, nit_empresa: g.nit, razon_social: p.datos.generador.razonSocial, nit: p.datos.generador.nit || "(sin NIT)",
    direccion: p.datos.generador.direccion, ciudad: p.datos.generador.ciudad, cantidad: cantidad(p.datos.cantidadTotal, p.datos.unidad),
    material: p.datos.material.toLowerCase(), fechas: textoFechas(p.datos.recolecciones.map((r) => r.fecha)), aprovechamiento: p.datos.aprovechamiento,
    destino: p.datos.destino, consecutivo: p.consecutivo ?? "BORRADOR", fecha: fechaLarga(p.fechaEmision),
  });
}

const esRaster = (u: string | null | undefined) => !!u && /^data:image\/(png|jpe?g);/i.test(u);

export async function generarPdfCertificado(p: ParaPdf): Promise<Buffer> {
  const g = p.datos.gestor!;
  const color = g.colorPrimario || "#1B7A4B";
  const qr = await QRCode.toDataURL(p.urlVerificacion, { margin: 1, width: 300 });
  const s = StyleSheet.create({
    pagina: { padding: 42, fontSize: 10.5, fontFamily: "Helvetica", color: "#1F2A24", lineHeight: 1.45 },
    cabecera: { flexDirection: "row", alignItems: "center", borderBottomWidth: 2, borderBottomColor: color, paddingBottom: 12, marginBottom: 18 },
    empresa: { fontSize: 15, fontFamily: "Helvetica-Bold", color },
    pequeno: { fontSize: 9, color: "#5E6B63" },
    titulo: { fontSize: 17, fontFamily: "Helvetica-Bold", textAlign: "center", marginBottom: 4, letterSpacing: 1 },
    consecutivo: { textAlign: "center", fontSize: 11, marginBottom: 16, color: "#5E6B63" },
    parrafo: { textAlign: "justify", marginBottom: 14, fontSize: 11 },
    tabla: { borderWidth: 1, borderColor: "#E3E6E1", marginBottom: 14 },
    filaT: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: "#E3E6E1" },
    celda: { padding: 5, flex: 1, fontSize: 9.5 },
    celdaH: { padding: 5, flex: 1, fontSize: 9.5, fontFamily: "Helvetica-Bold", backgroundColor: "#F6F7F4" },
    pie: { position: "absolute", bottom: 30, left: 42, right: 42, borderTopWidth: 1, borderTopColor: "#E3E6E1", paddingTop: 8, fontSize: 8, color: "#5E6B63", textAlign: "justify" },
    marca: { position: "absolute", top: 330, left: 60, fontSize: 70, color: p.estado === "ANULADO" ? "#D64545" : "#B0B7B2", opacity: 0.25, transform: "rotate(-30deg)", fontFamily: "Helvetica-Bold" },
  });
  const documento = (
    <Document title={`Certificado ${p.consecutivo ?? "borrador"}`} author={g.nombre}>
      <Page size="LETTER" style={s.pagina}>
        {p.estado !== "EMITIDO" && <Text style={s.marca} fixed>{p.estado === "ANULADO" ? "ANULADO" : "BORRADOR"}</Text>}
        <View style={s.cabecera}>
          {esRaster(g.logoUrl) ? (
            // eslint-disable-next-line jsx-a11y/alt-text
            <Image src={g.logoUrl!} style={{ width: 56, height: 56, marginRight: 12, objectFit: "contain" }} />
          ) : (
            <Svg viewBox="0 0 48 48" style={{ width: 52, height: 52, marginRight: 12 }}>
              <Rect width="48" height="48" rx="12" fill={color} />
              <Path d="M12 30c0-10 8-17 22-18-1 13-8 21-17 21-2 0-3.5-.5-5-1.5" fill="#FFFFFF" />
              <Path d="M34 25c2.6 3.3 4 5.8 4 7.6a4 4 0 0 1-8 0c0-1.8 1.4-4.3 4-7.6z" fill="#E8A317" />
            </Svg>
          )}
          <View style={{ flex: 1 }}>
            <Text style={s.empresa}>{g.nombre}</Text>
            <Text style={s.pequeno}>NIT {g.nit} · {g.direccion}{g.direccion ? ", " : ""}{g.ciudad} · Tel. {mostrarCelular(g.whatsapp)}</Text>
            {g.inscripcion ? <Text style={s.pequeno}>{g.inscripcion}</Text> : null}
          </View>
        </View>
        <Text style={s.titulo}>CERTIFICADO DE DISPOSICIÓN FINAL</Text>
        <Text style={s.consecutivo}>N.º {p.consecutivo ?? "BORRADOR (sin número)"} · {g.ciudad}, {fechaLarga(p.fechaEmision)}</Text>
        <Text style={s.parrafo}>{textoCertificado(p)}</Text>
        <View style={s.tabla}>
          <View style={s.filaT}><Text style={s.celdaH}>Recolección</Text><Text style={s.celdaH}>Fecha</Text><Text style={[s.celdaH, { flex: 2 }]}>Material</Text><Text style={[s.celdaH, { textAlign: "right" }]}>Cantidad</Text></View>
          {[...p.datos.recolecciones].sort((a, b) => a.fecha.localeCompare(b.fecha)).map((r) => (
            <View key={r.id} style={s.filaT}>
              <Text style={s.celda}>{r.codigo}</Text><Text style={s.celda}>{fechaLarga(r.fecha).replace(/^\S+ /, "")}</Text><Text style={[s.celda, { flex: 2 }]}>{r.material}</Text><Text style={[s.celda, { textAlign: "right" }]}>{cantidad(r.cantidad, r.unidad)}</Text>
            </View>
          ))}
          <View style={{ flexDirection: "row" }}><Text style={[s.celdaH, { flex: 4 }]}>Total</Text><Text style={[s.celdaH, { textAlign: "right" }]}>{cantidad(p.datos.cantidadTotal, p.datos.unidad)}</Text></View>
        </View>
        {p.datos.observaciones ? <Text style={[s.parrafo, { fontSize: 10 }]}>Observaciones: {p.datos.observaciones}</Text> : null}
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", marginTop: 10 }}>
          <View style={{ width: 230 }}>
            {esRaster(g.firmaUrl) ? (
              // eslint-disable-next-line jsx-a11y/alt-text
              <Image src={g.firmaUrl!} style={{ width: 160, height: 56, objectFit: "contain" }} />
            ) : <View style={{ height: 56 }} />}
            <View style={{ borderTopWidth: 1, borderTopColor: "#1F2A24", paddingTop: 4 }}>
              <Text style={{ fontFamily: "Helvetica-Bold" }}>{g.responsable || "Responsable"}</Text>
              <Text style={s.pequeno}>{g.cargo} · {g.nombre}</Text>
            </View>
          </View>
          <View style={{ alignItems: "center", width: 140 }}>
            {/* eslint-disable-next-line jsx-a11y/alt-text */}
            <Image src={qr} style={{ width: 92, height: 92 }} />
            <Text style={[s.pequeno, { textAlign: "center" }]}>Verifica este certificado</Text>
            <Text style={{ fontSize: 10, fontFamily: "Helvetica-Bold", letterSpacing: 1 }}>{p.codigoVerificacion}</Text>
          </View>
        </View>
        <Text style={s.pie} fixed>{g.pie} Verificación: {p.urlVerificacion}</Text>
      </Page>
    </Document>
  );
  return renderToBuffer(documento);
}
