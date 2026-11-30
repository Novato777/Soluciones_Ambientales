"use server";
import { revalidatePath } from "next/cache";
import { db } from "../db";
import { requerirUsuario } from "../sesion";
import { prepararMensaje, type MensajeListo } from "../mensajeria";
import { cargarContexto, ErrorUsuario } from "../operaciones/base";
import { crearRecoleccion } from "../operaciones/recolecciones";
import { hoy, fechaLarga } from "../fechas";
import { ejecutar, type Resultado } from "./resultado";

export async function mensajeRecordatorio(ids: number[]): Promise<Resultado<{ mensaje: MensajeListo }>> {
  return ejecutar(async () => {
    await requerirUsuario("operacion");
    const recs = await db.recordatorio.findMany({ where: { id: { in: ids } } });
    if (!recs.length) throw new ErrorUsuario("Ese recordatorio ya no existe.");
    const r0 = recs[0];
    const programada = await db.recoleccion.findFirst({ where: { clienteId: r0.clienteId, estado: { in: ["PROGRAMADA", "NUEVA"] } }, orderBy: { fechaProgramada: "asc" } });
    const fecha = r0.proximaFecha < hoy() ? programada?.fechaProgramada ?? hoy() : r0.proximaFecha;
    const mensaje = await prepararMensaje("recordatorio", r0.clienteId, { materialIds: recs.map((r) => r.materialId), fecha, franja: programada?.franja ?? "MANANA" });
    return { datos: { mensaje } };
  });
}

/** "Crear la recolección de mañana" con un toque (16.3). */
export async function crearDesdeRecordatorio(ids: number[]): Promise<Resultado<{ id: number; codigo: string }>> {
  return ejecutar(async () => {
    const u = await requerirUsuario("administrar");
    const recs = await db.recordatorio.findMany({ where: { id: { in: ids } }, include: { cliente: { include: { materiales: true } } } });
    if (!recs.length) throw new ErrorUsuario("Ese recordatorio ya no existe.");
    const cliente = recs[0].cliente;
    const yaHay = await db.recoleccion.findFirst({ where: { clienteId: cliente.id, estado: { in: ["NUEVA", "PROGRAMADA", "EN_CAMINO"] } } });
    if (yaHay) throw new ErrorUsuario(`Este cliente ya tiene la recolección ${yaHay.codigo} en curso.`);
    const fecha = recs[0].proximaFecha < hoy() ? hoy() : recs[0].proximaFecha;
    const veh = await db.vehiculo.findFirst({ where: { activo: true }, orderBy: { id: "asc" } });
    const r = await db.$transaction(async (tx) => {
      const ctx = await cargarContexto(tx);
      return crearRecoleccion(tx, ctx, {
        clienteId: cliente.id, origen: "RECORDATORIO",
        items: recs.map((x) => ({ materialId: x.materialId, cantidad: cliente.materiales.find((m) => m.materialId === x.materialId)?.cantidadHabitual || 1 })),
        fechaSolicitada: fecha, fechaProgramada: fecha, franja: "MANANA", operarioId: veh?.conductorId ?? null, vehiculoId: veh?.id ?? null,
      }, u);
    });
    revalidatePath("/recordatorios");
    revalidatePath("/recolecciones", "layout");
    return { mensaje: `Listo: ${r.codigo} programada para el ${fechaLarga(fecha, false)}.`, datos: { id: r.id, codigo: r.codigo } };
  });
}
