"use server";
import { revalidatePath } from "next/cache";
import { db } from "../db";
import { requerirUsuario } from "../sesion";
import { registrarHistorial } from "../historial";
import { ErrorUsuario, saldosCuentas } from "../operaciones/base";
import { hoy } from "../fechas";
import { dinero } from "../formato";
import { ejecutar, type Resultado } from "./resultado";

const revalidar = () => {
  revalidatePath("/dinero", "layout");
  revalidatePath("/inicio");
};

export async function registrarMovimiento(d: { tipo: "ENTRADA" | "SALIDA"; valor: number; fecha: string; categoriaId: number; cuentaId: number; descripcion: string; tercero: string; nit: string; soporteUrl: string | null }): Promise<Resultado> {
  return ejecutar(async () => {
    const u = await requerirUsuario("dinero_editar");
    if (!(d.valor > 0)) throw new ErrorUsuario("Escribe el valor. Ejemplo: $ 150.000");
    if (d.valor > 1_000_000_000) throw new ErrorUsuario("Ese valor parece demasiado alto. Revísalo.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.fecha) || d.fecha > hoy()) throw new ErrorUsuario("La fecha no puede ser en el futuro.");
    const cat = await db.categoriaDinero.findUnique({ where: { id: d.categoriaId } });
    if (!cat || cat.tipo !== d.tipo) throw new ErrorUsuario("Elige una categoría.");
    if (!d.cuentaId) throw new ErrorUsuario("Elige la cuenta.");
    const m = await db.movimientoDinero.create({ data: { ...d, valor: Math.round(d.valor), descripcion: d.descripcion.trim() || cat.nombre, usuarioId: u.id } });
    await registrarHistorial(db, u, d.tipo === "ENTRADA" ? "Registró entrada de dinero" : "Registró salida de dinero", "MovimientoDinero", m.id, `${cat.nombre}: ${dinero(d.valor)}`);
    revalidar();
    return { mensaje: d.tipo === "ENTRADA" ? `Listo: entró ${dinero(d.valor)}.` : `Listo: salió ${dinero(d.valor)}.` };
  });
}

export async function trasladarDinero(d: { valor: number; desdeId: number; haciaId: number; fecha: string; descripcion: string }): Promise<Resultado> {
  return ejecutar(async () => {
    const u = await requerirUsuario("dinero_editar");
    if (!(d.valor > 0)) throw new ErrorUsuario("Escribe el valor del traslado.");
    if (d.desdeId === d.haciaId) throw new ErrorUsuario("Elige cuentas diferentes.");
    const saldo = (await saldosCuentas(db)).find((c) => c.id === d.desdeId)?.saldo ?? 0;
    if (d.valor > saldo) throw new ErrorUsuario(`En esa cuenta solo hay ${dinero(saldo)}.`);
    await db.movimientoDinero.create({ data: { tipo: "TRASLADO", valor: Math.round(d.valor), fecha: d.fecha || hoy(), cuentaId: d.desdeId, cuentaDestinoId: d.haciaId, descripcion: d.descripcion || "Traslado entre cuentas", usuarioId: u.id } });
    await registrarHistorial(db, u, "Trasladó dinero", "MovimientoDinero", null, dinero(d.valor));
    revalidar();
    return { mensaje: "Traslado registrado." };
  });
}

export async function anularMovimiento(id: number): Promise<Resultado> {
  return ejecutar(async () => {
    const u = await requerirUsuario("dinero_editar");
    const m = await db.movimientoDinero.findUniqueOrThrow({ where: { id } });
    if (m.automatico) throw new ErrorUsuario("Este movimiento lo creó el sistema. Para anularlo, anula la venta, la recolección o el costo del viaje que lo originó.");
    await db.movimientoDinero.update({ where: { id }, data: { anulado: !m.anulado } });
    await registrarHistorial(db, u, m.anulado ? "Recuperó movimiento de dinero" : "Anuló movimiento de dinero", "MovimientoDinero", id, dinero(m.valor));
    revalidar();
    return { mensaje: m.anulado ? "Recuperado." : "Anulado." };
  });
}

export async function cierreDeCaja(d: { cuentaId: number; contado: number }): Promise<Resultado<{ diferencia: number }>> {
  return ejecutar(async () => {
    const u = await requerirUsuario("dinero_editar");
    const esperado = (await saldosCuentas(db)).find((c) => c.id === d.cuentaId)?.saldo ?? 0;
    await db.cierreCaja.create({ data: { fecha: hoy(), cuentaId: d.cuentaId, esperado, contado: Math.round(d.contado), usuarioId: u.id } });
    const diferencia = Math.round(d.contado) - esperado;
    await registrarHistorial(db, u, "Hizo cierre de caja", "CierreCaja", null, `Esperado ${dinero(esperado)}, contado ${dinero(d.contado)}`);
    revalidar();
    return { mensaje: diferencia === 0 ? "¡Cuadra perfecto!" : `Cierre guardado. Diferencia: ${dinero(diferencia)}.`, datos: { diferencia } };
  });
}

export async function agregarPrecioReferencia(d: { materialId: number; estadoMaterial: string; valor: number; unidad: string; fuente: string; fecha: string }): Promise<Resultado> {
  return ejecutar(async () => {
    const u = await requerirUsuario("administrar");
    if (!(d.valor > 0)) throw new ErrorUsuario("Escribe el precio de referencia.");
    if (!d.fuente.trim()) throw new ErrorUsuario("Escribe de dónde sacaste el precio (ej.: \"Bodega San Camilo, llamada\").");
    if (d.fecha > hoy()) throw new ErrorUsuario("La fecha no puede ser en el futuro.");
    await db.precioMercado.create({ data: { ...d, valor: Math.round(d.valor), fuente: d.fuente.trim(), esEjemplo: false } });
    await registrarHistorial(db, u, "Agregó precio de referencia", "PrecioMercado", null, `${dinero(d.valor)} · ${d.fuente}`);
    revalidar();
    return { mensaje: "Precio de referencia guardado." };
  });
}
