"use server";
import { revalidatePath } from "next/cache";
import { randomUUID } from "node:crypto";
import { db } from "../db";
import { requerirUsuario } from "../sesion";
import { registrarHistorial } from "../historial";
import { disponible, ErrorUsuario, cargarContexto, mejorPrecioDe } from "../operaciones/base";
import { dinero, numero } from "../formato";
import { ejecutar, type Resultado } from "./resultado";

const revalidar = () => {
  revalidatePath("/inventario");
  revalidatePath("/inicio");
};

async function validarCantidad(materialId: number, estado: string, cantidad: number, ubicacionId: number) {
  if (!(cantidad > 0)) throw new ErrorUsuario("Escribe una cantidad mayor que cero.");
  const hay = await disponible(db, materialId, estado, ubicacionId);
  if (cantidad > hay + 1e-6) {
    const m = await db.material.findUniqueOrThrow({ where: { id: materialId } });
    throw new ErrorUsuario(`En esa ubicación solo hay ${numero(hay)} ${m.unidad} de ${m.nombre.toLowerCase()}${estado === "PRENSADO" ? " prensado" : ""}.`);
  }
}

export async function trasladar(d: { materialId: number; estadoMaterial: string; cantidad: number; desdeId: number; haciaId: number }): Promise<Resultado> {
  return ejecutar(async () => {
    const u = await requerirUsuario("administrar");
    if (d.desdeId === d.haciaId) throw new ErrorUsuario("Elige una ubicación de destino diferente a la de origen.");
    await validarCantidad(d.materialId, d.estadoMaterial, d.cantidad, d.desdeId);
    const grupo = randomUUID();
    await db.$transaction(async (tx) => {
      const [desde, hacia] = await Promise.all([tx.ubicacionInventario.findUniqueOrThrow({ where: { id: d.desdeId } }), tx.ubicacionInventario.findUniqueOrThrow({ where: { id: d.haciaId } })]);
      const base = { tipo: "TRASLADO", materialId: d.materialId, estadoMaterial: d.estadoMaterial, usuarioId: u.id, grupo, motivo: `Traslado de ${desde.nombre} a ${hacia.nombre}` };
      await tx.movimientoInventario.create({ data: { ...base, cantidad: -d.cantidad, ubicacionId: d.desdeId } });
      await tx.movimientoInventario.create({ data: { ...base, cantidad: d.cantidad, ubicacionId: d.haciaId } });
      await registrarHistorial(tx, u, "Trasladó material", "Inventario", null, base.motivo);
    });
    revalidar();
    return { mensaje: "Traslado registrado." };
  });
}

export async function prensar(d: { materialId: number; cantidad: number; ubicacionId: number }): Promise<Resultado> {
  return ejecutar(async () => {
    const u = await requerirUsuario("administrar");
    const m = await db.material.findUniqueOrThrow({ where: { id: d.materialId } });
    if (!m.prensable) throw new ErrorUsuario("Este material no se prensa.");
    const prensa = await db.equipo.findFirst({ where: { nombre: { contains: "rensa" } } });
    if (prensa && prensa.estado !== "FUNCIONANDO") throw new ErrorUsuario("La prensa está marcada como dañada o en reparación. Cuando la arreglen, cambia su estado en Equipos.");
    await validarCantidad(d.materialId, "SUELTO", d.cantidad, d.ubicacionId);
    const ctx = await cargarContexto(db);
    const sube = Math.round(d.cantidad * (mejorPrecioDe(ctx, m.id, "PRENSADO") - mejorPrecioDe(ctx, m.id, "SUELTO")));
    const grupo = randomUUID();
    await db.$transaction(async (tx) => {
      const base = { tipo: "PRENSADO", materialId: d.materialId, ubicacionId: d.ubicacionId, usuarioId: u.id, grupo, motivo: "Prensado en pacas" };
      await tx.movimientoInventario.create({ data: { ...base, estadoMaterial: "SUELTO", cantidad: -d.cantidad } });
      await tx.movimientoInventario.create({ data: { ...base, estadoMaterial: "PRENSADO", cantidad: d.cantidad } });
      await registrarHistorial(tx, u, "Prensó material", "Inventario", null, `${numero(d.cantidad)} kg de ${m.nombre}`);
    });
    revalidar();
    return { mensaje: `Listo: ${numero(d.cantidad)} kg de ${m.nombre.toLowerCase()} ahora están prensados.${sube > 0 ? ` Su valor subió aprox. ${dinero(sube)}.` : ""}` };
  });
}

export async function ajustar(d: { materialId: number; estadoMaterial: string; ubicacionId: number; cantidad: number; sentido: "QUITAR" | "SUMAR"; motivo: string }): Promise<Resultado> {
  return ejecutar(async () => {
    const u = await requerirUsuario("administrar");
    if (!d.motivo.trim()) throw new ErrorUsuario("Escribe el motivo del ajuste (por ejemplo: merma, derrame, conteo).");
    if (d.sentido === "QUITAR") await validarCantidad(d.materialId, d.estadoMaterial, d.cantidad, d.ubicacionId);
    else if (!(d.cantidad > 0)) throw new ErrorUsuario("Escribe una cantidad mayor que cero.");
    await db.$transaction(async (tx) => {
      await tx.movimientoInventario.create({
        data: { tipo: "AJUSTE", materialId: d.materialId, estadoMaterial: d.estadoMaterial, ubicacionId: d.ubicacionId, cantidad: d.sentido === "QUITAR" ? -d.cantidad : d.cantidad, motivo: d.motivo.trim(), usuarioId: u.id },
      });
      await registrarHistorial(tx, u, "Ajustó inventario", "Inventario", null, `${d.sentido === "QUITAR" ? "-" : "+"}${d.cantidad}: ${d.motivo}`);
    });
    revalidar();
    return { mensaje: "Ajuste registrado." };
  });
}

export async function cambiarEstadoEquipo(d: { id: number; estado: string; notas: string }): Promise<Resultado> {
  return ejecutar(async () => {
    const u = await requerirUsuario("administrar");
    if (!["FUNCIONANDO", "DANADO", "EN_REPARACION"].includes(d.estado)) throw new ErrorUsuario("Elige el estado del equipo.");
    const e = await db.equipo.update({ where: { id: d.id }, data: { estado: d.estado, notas: d.notas } });
    await registrarHistorial(db, u, "Cambió estado de equipo", "Equipo", e.id, `${e.nombre}: ${d.estado}`);
    revalidar();
    return { mensaje: "Estado del equipo guardado." };
  });
}
