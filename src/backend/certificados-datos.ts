// Prepara los datos de un certificado para el PDF (solo servidor).
import "server-only";
import { db } from "./db";
import { obtenerEmpresa, urlBase } from "./datos";
import { fechaDe, hoy } from "./fechas";
import type { DatosCertificado } from "./operaciones/certificados";
import type { ParaPdf } from "./pdf/certificado";

export async function datosParaPdf(id: number): Promise<ParaPdf | null> {
  const c = await db.certificado.findUnique({ where: { id } });
  if (!c) return null;
  const datos = JSON.parse(c.datosJson) as DatosCertificado;
  // El borrador usa los datos actuales de la empresa; el emitido usa su "foto" congelada.
  if (!datos.gestor) {
    const e = await obtenerEmpresa();
    datos.gestor = {
      nombre: e.nombre, nit: e.nit, direccion: e.direccion, whatsapp: e.whatsapp, ciudad: e.ciudadBase, inscripcion: e.inscripcionGestor, responsable: e.responsableCertificados,
      cargo: e.cargoResponsable, texto: e.plantillaCertificado, pie: e.piePaginaCertificado, logoUrl: e.logoUrl, firmaUrl: e.firmaUrl, colorPrimario: e.colorPrimario,
    };
  }
  return {
    datos,
    consecutivo: c.consecutivo,
    estado: c.estado,
    codigoVerificacion: c.codigoVerificacion,
    urlVerificacion: `${await urlBase()}/verificar/${c.codigoVerificacion}`,
    fechaEmision: datos.fechaEmision ?? (c.emitidoEn ? fechaDe(c.emitidoEn) : hoy()),
  };
}
