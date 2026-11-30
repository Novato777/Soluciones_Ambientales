"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "../db";
import { requerirUsuario } from "../sesion";
import { registrarHistorial } from "../historial";
import { normalizarCelular, MSG_CELULAR } from "../formato";
import { randomInt } from "node:crypto";
import { ErrorCampos } from "../operaciones/base";
import { ejecutar, type Resultado } from "./resultado";

const esquema = z.object({
  nombre: z.string().trim().min(2, "Escribe el nombre de la persona o del negocio."),
  tipoClienteId: z.number({ invalid_type_error: "Elige el tipo de cliente." }).int().positive("Elige el tipo de cliente."),
  whatsapp: z.string(),
  direccion: z.string().trim().min(3, "Escribe la dirección. Ejemplo: Carrera 7 # 19-42"),
  barrio: z.string().trim().min(2, "Escribe el barrio."),
  ciudad: z.string().trim().min(2, "Escribe la ciudad."),
  lat: z.number({ invalid_type_error: "Marca la ubicación en el mapa." }),
  lng: z.number({ invalid_type_error: "Marca la ubicación en el mapa." }),
  contacto: z.string().trim().default(""),
  documento: z.string().trim().default(""),
  correo: z.string().trim().refine((s) => s === "" || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s), "Escribe un correo válido. Ejemplo: nombre@negocio.co").default(""),
  referencias: z.string().trim().default(""),
  horario: z.string().trim().default(""),
  notas: z.string().trim().default(""),
  reconocimiento: z.enum(["DINERO", "PUNTOS", "NINGUNA"], { errorMap: () => ({ message: "Elige cómo se le reconoce al cliente." }) }),
  aceptaDirectorio: z.boolean().default(false),
  referidoPorId: z.number().int().positive().nullable().default(null),
  materiales: z.array(z.object({ materialId: z.number().int(), cantidadHabitual: z.number().min(0), frecuenciaDias: z.number().int().positive().nullable() })),
});

export type DatosCliente = z.input<typeof esquema>;

/** Detecta duplicados por WhatsApp (3.4). */
export async function buscarClientePorWhatsapp(telefono: string, exceptoId?: number): Promise<{ id: number; nombre: string; archivado: boolean } | null> {
  await requerirUsuario("clientes_ver");
  const t = normalizarCelular(telefono);
  if (!t) return null;
  const c = await db.cliente.findUnique({ where: { whatsapp: t }, select: { id: true, nombre: true, archivado: true } });
  return c && c.id !== exceptoId ? c : null;
}

export async function guardarCliente(id: number | null, datos: DatosCliente): Promise<Resultado<{ id: number }>> {
  return ejecutar(async () => {
    const u = await requerirUsuario("clientes_editar");
    const d = esquema.parse(datos);
    const wa = normalizarCelular(d.whatsapp);
    if (!wa) throw new ErrorCampos({ whatsapp: MSG_CELULAR });
    const otro = await db.cliente.findUnique({ where: { whatsapp: wa } });
    if (otro && otro.id !== id) throw new ErrorCampos({ whatsapp: `Ya tienes un cliente con este número: ${otro.nombre}.` });
    const { materiales, ...resto } = d;
    const cliente = await db.$transaction(async (tx) => {
      const c = id
        ? await tx.cliente.update({ where: { id }, data: { ...resto, whatsapp: wa } })
        : await tx.cliente.create({ data: { ...resto, whatsapp: wa } });
      await tx.clienteMaterial.deleteMany({ where: { clienteId: c.id } });
      for (const m of materiales) await tx.clienteMaterial.create({ data: { clienteId: c.id, materialId: m.materialId, cantidadHabitual: m.cantidadHabitual, frecuenciaDias: m.frecuenciaDias } });
      await registrarHistorial(tx, u, id ? "Editó cliente" : "Creó cliente", "Cliente", c.id, c.nombre);
      return c;
    });
    revalidatePath("/clientes");
    return { mensaje: id ? "Cambios guardados." : `¡Listo! ${cliente.nombre} quedó guardado como cliente.`, datos: { id: cliente.id } };
  });
}

export async function archivarCliente(id: number, archivado: boolean): Promise<Resultado> {
  return ejecutar(async () => {
    const u = await requerirUsuario("clientes_editar");
    const c = await db.cliente.update({ where: { id }, data: { archivado } });
    await registrarHistorial(db, u, archivado ? "Archivó cliente" : "Recuperó cliente", "Cliente", id, c.nombre);
    revalidatePath("/clientes");
    return { mensaje: archivado ? "Archivado." : "Recuperado." };
  });
}

/** Código de 6 dígitos para que el cliente entre a su portal (en la demo se muestra en pantalla). */
export async function generarCodigoPortal(clienteId: number): Promise<Resultado<{ codigo: string }>> {
  return ejecutar(async () => {
    await requerirUsuario("clientes_editar");
    const codigo = String(randomInt(100000, 1000000));
    await db.cliente.update({ where: { id: clienteId }, data: { portalCodigo: codigo, portalCodigoExpira: new Date(Date.now() + 30 * 60 * 1000) } });
    return { datos: { codigo } };
  });
}
