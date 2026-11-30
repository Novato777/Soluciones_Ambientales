// Certificados de disposición final (sección 15).
import type { Tx } from "../db";
import { registrarHistorial } from "../historial";
import { generarConsecutivoCertificado } from "../servicios/consecutivo";
import { codigoAleatorio } from "../servicios/puntos";
import { fechaDe } from "../fechas";
import { ErrorUsuario } from "./base";

type UsuarioOp = { id: number; nombre: string } | null;

export interface DatosCertificado {
  generador: {
    razonSocial: string;
    nit: string;
    direccion: string;
    ciudad: string;
    contacto: string;
    telefono: string;
    correo: string;
  };
  recolecciones: { id: number; codigo: string; fecha: string; material: string; cantidad: number; unidad: string }[];
  material: string;
  cantidadTotal: number;
  unidad: string;
  destino: string;
  aprovechamiento: string;
  observaciones: string;
  // Al emitir se congelan también los datos del gestor:
  gestor?: {
    nombre: string;
    nit: string;
    direccion: string;
    whatsapp: string;
    ciudad: string;
    inscripcion: string;
    responsable: string;
    cargo: string;
    texto: string;
    pie: string;
    logoUrl: string | null;
    firmaUrl: string | null;
    colorPrimario: string;
  };
  fechaEmision?: string;
}

export async function guardarBorrador(tx: Tx, d: { id?: number; clienteId: number; recoleccionIds: number[]; datos: DatosCertificado }, usuario: UsuarioOp) {
  if (!d.recoleccionIds.length) throw new ErrorUsuario("Elige al menos una recolección.");
  if (d.id) {
    const c = await tx.certificado.findUniqueOrThrow({ where: { id: d.id } });
    if (c.estado !== "BORRADOR") throw new ErrorUsuario("Un certificado emitido no se puede editar. Si hay un error, anúlalo y emite uno nuevo.");
    await tx.certificadoRecoleccion.deleteMany({ where: { certificadoId: c.id } });
    return tx.certificado.update({
      where: { id: c.id },
      data: { datosJson: JSON.stringify(d.datos), recolecciones: { create: d.recoleccionIds.map((recoleccionId) => ({ recoleccionId })) } },
    });
  }
  let codigo = "";
  for (let i = 0; i < 10; i++) {
    codigo = codigoAleatorio(8);
    if (!(await tx.certificado.findUnique({ where: { codigoVerificacion: codigo } }))) break;
  }
  const c = await tx.certificado.create({
    data: {
      codigoVerificacion: codigo, clienteId: d.clienteId, estado: "BORRADOR", datosJson: JSON.stringify(d.datos),
      recolecciones: { create: d.recoleccionIds.map((recoleccionId) => ({ recoleccionId })) },
    },
  });
  await registrarHistorial(tx, usuario, "Creó borrador de certificado", "Certificado", c.id, "");
  return c;
}

/** Emite: asigna el consecutivo (no se repite ni se salta) y congela los datos. */
export async function emitirCertificado(tx: Tx, d: { id: number; momento?: Date }, usuario: UsuarioOp) {
  const c = await tx.certificado.findUniqueOrThrow({ where: { id: d.id } });
  if (c.estado !== "BORRADOR") throw new ErrorUsuario("Este certificado ya fue emitido.");
  const e = await tx.empresa.findUniqueOrThrow({ where: { id: 1 } });
  const momento = d.momento ?? new Date();
  const anio = Number(fechaDe(momento).slice(0, 4));
  const emitidos = await tx.certificado.findMany({ where: { consecutivo: { startsWith: `CDF-${anio}-` } }, select: { consecutivo: true } });
  const consecutivo = generarConsecutivoCertificado(anio, emitidos.map((x) => x.consecutivo!), e.consecutivoInicial);
  const datos = JSON.parse(c.datosJson) as DatosCertificado;
  datos.fechaEmision = fechaDe(momento);
  datos.gestor = {
    nombre: e.nombre, nit: e.nit, direccion: e.direccion, whatsapp: e.whatsapp, ciudad: e.ciudadBase, inscripcion: e.inscripcionGestor,
    responsable: e.responsableCertificados, cargo: e.cargoResponsable, texto: e.plantillaCertificado, pie: e.piePaginaCertificado,
    logoUrl: e.logoUrl, firmaUrl: e.firmaUrl, colorPrimario: e.colorPrimario,
  };
  const out = await tx.certificado.update({ where: { id: c.id }, data: { estado: "EMITIDO", consecutivo, emitidoEn: momento, datosJson: JSON.stringify(datos) } });
  await registrarHistorial(tx, usuario, "Emitió certificado", "Certificado", c.id, consecutivo);
  return out;
}

export async function anularCertificado(tx: Tx, d: { id: number; motivo: string }, usuario: UsuarioOp) {
  if (!d.motivo.trim()) throw new ErrorUsuario("Escribe el motivo de la anulación.");
  const c = await tx.certificado.findUniqueOrThrow({ where: { id: d.id } });
  if (c.estado !== "EMITIDO") throw new ErrorUsuario("Solo se pueden anular certificados emitidos.");
  await tx.certificado.update({ where: { id: c.id }, data: { estado: "ANULADO", motivoAnulacion: d.motivo } });
  await registrarHistorial(tx, usuario, "Anuló certificado", "Certificado", c.id, `${c.consecutivo}: ${d.motivo}`);
}
