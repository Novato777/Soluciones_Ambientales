"use server";
import { revalidatePath } from "next/cache";
import { db } from "../db";
import { requerirUsuario } from "../sesion";
import { guardarBorrador, emitirCertificado, anularCertificado, type DatosCertificado } from "../operaciones/certificados";
import { ErrorCampos, ErrorUsuario } from "../operaciones/base";
import { prepararMensaje, type MensajeListo } from "../mensajeria";
import { urlBase } from "../datos";
import { ejecutar, type Resultado } from "./resultado";

const revalidar = () => {
  revalidatePath("/certificados", "layout");
  revalidatePath("/clientes", "layout");
};

export async function guardarCertificado(d: { id?: number; clienteId: number; recoleccionIds: number[]; datos: DatosCertificado; actualizarCliente: boolean }): Promise<Resultado<{ id: number }>> {
  return ejecutar(async () => {
    const u = await requerirUsuario("administrar");
    const g = d.datos.generador;
    const campos: Record<string, string> = {};
    if (g.razonSocial.trim().length < 2) campos.razonSocial = "Escribe la razón social del negocio.";
    if (g.nit.trim().length < 5) campos.nit = "Escribe el NIT del negocio. Es necesario para el certificado.";
    if (g.direccion.trim().length < 3) campos.direccion = "Escribe la dirección del negocio.";
    if (Object.keys(campos).length) throw new ErrorCampos(campos);
    if (!(d.datos.cantidadTotal > 0)) throw new ErrorUsuario("La cantidad total debe ser mayor que cero.");
    if (!d.datos.destino.trim()) throw new ErrorUsuario("Escribe el destino final (comprador o planta).");
    const c = await db.$transaction(async (tx) => {
      // Si faltaban datos en la ficha del cliente, se guardan allá también.
      if (d.actualizarCliente) {
        const cli = await tx.cliente.findUniqueOrThrow({ where: { id: d.clienteId } });
        await tx.cliente.update({
          where: { id: d.clienteId },
          data: { documento: cli.documento || g.nit, correo: cli.correo || g.correo, contacto: cli.contacto || g.contacto, direccion: cli.direccion || g.direccion },
        });
      }
      return guardarBorrador(tx, { id: d.id, clienteId: d.clienteId, recoleccionIds: d.recoleccionIds, datos: d.datos }, u);
    });
    revalidar();
    return { datos: { id: c.id } };
  });
}

export async function emitir(id: number): Promise<Resultado<{ mensaje: MensajeListo; consecutivo: string }>> {
  return ejecutar(async () => {
    const u = await requerirUsuario("administrar");
    const c = await db.$transaction((tx) => emitirCertificado(tx, { id }, u));
    revalidar();
    const mensaje = await prepararMensaje("certificado", c.clienteId, { enlace_certificado: `${await urlBase()}/verificar/${c.codigoVerificacion}` });
    return { mensaje: `Certificado ${c.consecutivo} emitido.`, datos: { mensaje, consecutivo: c.consecutivo! } };
  });
}

export async function anular(id: number, motivo: string): Promise<Resultado> {
  return ejecutar(async () => {
    const u = await requerirUsuario("administrar");
    await db.$transaction((tx) => anularCertificado(tx, { id, motivo }, u));
    revalidar();
    return { mensaje: "Certificado anulado. La página de verificación ahora dice \"ANULADO\"." };
  });
}

export async function mensajeCertificado(id: number): Promise<Resultado<{ mensaje: MensajeListo }>> {
  return ejecutar(async () => {
    await requerirUsuario("administrar");
    const c = await db.certificado.findUniqueOrThrow({ where: { id } });
    if (c.estado !== "EMITIDO") throw new ErrorUsuario("Solo se envían certificados emitidos.");
    const mensaje = await prepararMensaje("certificado", c.clienteId, { enlace_certificado: `${await urlBase()}/verificar/${c.codigoVerificacion}` });
    return { datos: { mensaje } };
  });
}
