// Recolecciones: crear, programar, marcar recolectada (21.1), no se pudo y anular (21.7).
import type { Tx } from "../db";
import { registrarHistorial } from "../historial";
import { calcularPuntos, impacto } from "../servicios/puntos";
import { proximaFecha } from "../servicios/recordatorios";
import { fechaDe } from "../fechas";
import {
  ErrorUsuario, cargarContexto, categoriaId, cuentaPorMedio, estimar, mejorPrecioDe, saldoPuntos, siguienteCodigo,
  ubicacionPorDefecto, inventarioActual, type Contexto,
} from "./base";

type UsuarioOp = { id: number; nombre: string } | null;

export interface ItemNuevo {
  materialId: number;
  cantidad: number;
}

export async function crearRecoleccion(
  tx: Tx,
  ctx: Contexto,
  d: {
    clienteId: number;
    origen: "ENLACE" | "MANUAL" | "RECORDATORIO";
    items: ItemNuevo[];
    fechaSolicitada?: string | null;
    franjaSolicitada?: string | null;
    fechaProgramada?: string | null;
    franja?: string | null;
    operarioId?: number | null;
    vehiculoId?: number | null;
    comentarios?: string;
    fotoSolicitud?: string | null;
    creadoEn?: Date;
  },
  usuario: UsuarioOp,
) {
  if (!d.items.length) throw new ErrorUsuario("Elige al menos un material.");
  const cliente = await tx.cliente.findUniqueOrThrow({ where: { id: d.clienteId } });
  const e = estimar(ctx, cliente.reconocimiento, d.items);
  const codigo = await siguienteCodigo(tx, "RC");
  const programada = !!d.fechaProgramada;
  const r = await tx.recoleccion.create({
    data: {
      codigo,
      clienteId: d.clienteId,
      origen: d.origen,
      estado: programada ? "PROGRAMADA" : "NUEVA",
      fechaSolicitada: d.fechaSolicitada ?? null,
      franjaSolicitada: d.franjaSolicitada ?? null,
      fechaProgramada: d.fechaProgramada ?? null,
      franja: d.franja ?? d.franjaSolicitada ?? null,
      operarioId: d.operarioId ?? null,
      vehiculoId: d.vehiculoId ?? null,
      valorEstimado: e.valor,
      pagoClienteEstimado: e.pagoCliente,
      comentarios: d.comentarios ?? "",
      fotoSolicitud: d.fotoSolicitud ?? null,
      ...(d.creadoEn ? { creadoEn: d.creadoEn } : {}),
      items: { create: d.items.map((i) => ({ materialId: i.materialId, cantidadEstimada: i.cantidad })) },
    },
  });
  await registrarHistorial(tx, usuario, d.origen === "ENLACE" ? "Solicitud desde el enlace" : "Creó recolección", "Recoleccion", r.id, `${codigo} · ${cliente.nombre}`);
  return r;
}

export async function programarRecoleccion(
  tx: Tx,
  d: { recoleccionId: number; fecha: string; franja: string; operarioId: number | null; vehiculoId: number | null },
  usuario: UsuarioOp,
) {
  const r = await tx.recoleccion.findUniqueOrThrow({ where: { id: d.recoleccionId } });
  if (["RECOLECTADA", "CANCELADA"].includes(r.estado)) throw new ErrorUsuario("Esta recolección ya está cerrada.");
  const cambioDia = r.fechaProgramada !== d.fecha;
  const out = await tx.recoleccion.update({
    where: { id: r.id },
    data: {
      estado: "PROGRAMADA",
      fechaProgramada: d.fecha,
      franja: d.franja,
      operarioId: d.operarioId,
      vehiculoId: d.vehiculoId,
      ...(cambioDia ? { rutaId: null, ordenEnRuta: null, transporteEstimado: 0 } : {}),
      motivoNoSePudo: null,
    },
  });
  await registrarHistorial(tx, usuario, "Programó recolección", "Recoleccion", r.id, `${r.codigo} para ${d.fecha}`);
  return out;
}

/** Frecuencia para un cliente y material: la del cliente, o la del tipo de cliente, o la del material. */
export async function frecuenciaPara(tx: Tx, ctx: Contexto, clienteId: number, tipoClienteId: number, materialId: number): Promise<number> {
  const cm = await tx.clienteMaterial.findUnique({ where: { clienteId_materialId: { clienteId, materialId } } });
  if (cm?.frecuenciaDias) return cm.frecuenciaDias;
  const fd = await tx.frecuenciaDefecto.findUnique({ where: { tipoClienteId_materialId: { tipoClienteId, materialId } } });
  if (fd) return fd.dias;
  return ctx.materiales.find((m) => m.id === materialId)?.frecuenciaDias ?? 15;
}

export interface ItemReal {
  materialId: number;
  cantidad: number;
  estadoMaterial: string;
}

export interface ResultadoRecolectada {
  recoleccionId: number;
  codigo: string;
  clienteId: number;
  cliente: string;
  whatsapp: string;
  puntos: number;
  saldoPuntos: number;
  proximaFecha: string | null;
  agua: number;
  valorReal: number;
  pagoCliente: number;
  ofrecerCertificado: boolean;
  items: ItemReal[];
}

/** 21.1: al marcar "Recolectada", todo pasa solo en una sola transacción. */
export async function marcarRecolectada(
  tx: Tx,
  ctx: Contexto,
  d: {
    recoleccionId: number;
    items: ItemReal[];
    medioPago: string; // EFECTIVO | NEQUI | DAVIPLATA | TRANSFERENCIA | PENDIENTE
    fotoUrl?: string | null;
    entregadoPor?: string;
    materialListo?: boolean;
    momento?: Date;
  },
  usuario: UsuarioOp,
): Promise<ResultadoRecolectada> {
  const r = await tx.recoleccion.findUniqueOrThrow({ where: { id: d.recoleccionId }, include: { cliente: { include: { tipoCliente: true } }, items: true } });
  if (r.estado === "RECOLECTADA") throw new ErrorUsuario("Esta recolección ya se había guardado como recolectada.");
  if (r.estado === "CANCELADA") throw new ErrorUsuario("Esta recolección está cancelada.");
  const items = d.items.filter((i) => i.cantidad > 0);
  if (!items.length) throw new ErrorUsuario("Escribe la cantidad que recogiste de al menos un material.");

  const momento = d.momento ?? new Date();
  const fecha = fechaDe(momento);
  const cliente = r.cliente;
  const ubicacionId = await ubicacionPorDefecto(tx);

  // 7. Valor real y pago real
  let valorReal = 0;
  let pagoCliente = 0;
  for (const it of items) {
    const mat = ctx.materiales.find((m) => m.id === it.materialId)!;
    valorReal += it.cantidad * mejorPrecioDe(ctx, it.materialId, it.estadoMaterial);
    if (cliente.reconocimiento === "DINERO") pagoCliente += it.cantidad * mat.precioCompra;
  }
  valorReal = Math.round(valorReal);
  pagoCliente = Math.round(pagoCliente);

  // Items: actualiza los existentes y agrega los nuevos
  for (const it of items) {
    const existente = r.items.find((x) => x.materialId === it.materialId);
    if (existente) {
      await tx.recoleccionItem.update({ where: { id: existente.id }, data: { cantidadReal: it.cantidad, estadoMaterial: it.estadoMaterial } });
    } else {
      await tx.recoleccionItem.create({ data: { recoleccionId: r.id, materialId: it.materialId, cantidadEstimada: 0, cantidadReal: it.cantidad, estadoMaterial: it.estadoMaterial } });
    }
  }
  for (const x of r.items) if (!items.find((i) => i.materialId === x.materialId)) await tx.recoleccionItem.update({ where: { id: x.id }, data: { cantidadReal: 0 } });

  // 1. Inventario
  for (const it of items) {
    await tx.movimientoInventario.create({
      data: { tipo: "ENTRADA", materialId: it.materialId, estadoMaterial: it.estadoMaterial, cantidad: it.cantidad, ubicacionId, motivo: `Recolección ${r.codigo}`, recoleccionId: r.id, usuarioId: usuario?.id ?? null, fecha: momento },
    });
  }

  // 2. Dinero
  let estadoPago = "NO_APLICA";
  let cuentaPagoId: number | null = null;
  if (pagoCliente > 0) {
    if (d.medioPago === "PENDIENTE") {
      estadoPago = "PENDIENTE";
    } else {
      estadoPago = "PAGADO";
      cuentaPagoId = await cuentaPorMedio(tx, d.medioPago);
      await tx.movimientoDinero.create({
        data: {
          tipo: "SALIDA", valor: pagoCliente, fecha, categoriaId: await categoriaId(tx, "compra_material"), cuentaId: cuentaPagoId,
          descripcion: `Pago por material · ${r.codigo}`, tercero: cliente.nombre, nit: cliente.documento, recoleccionId: r.id, automatico: true, usuarioId: usuario?.id ?? null, creadoEn: momento,
        },
      });
    }
  }

  // 3. Puntos
  let puntos = 0;
  const previas = await tx.recoleccion.findMany({ where: { clienteId: cliente.id, estado: "RECOLECTADA" }, orderBy: { recolectadaEn: "desc" }, select: { materialListo: true } });
  if (cliente.reconocimiento === "PUNTOS") {
    puntos = calcularPuntos(items, ctx.materiales);
    if (puntos > 0) {
      await tx.movimientoPuntos.create({ data: { clienteId: cliente.id, tipo: "GANADO", puntos, detalle: `Recolección ${r.codigo}`, recoleccionId: r.id, fecha: momento } });
    }
    if (previas.length === 0 && ctx.empresa.bonoPrimera > 0) {
      await tx.movimientoPuntos.create({ data: { clienteId: cliente.id, tipo: "BONO", puntos: ctx.empresa.bonoPrimera, detalle: "Bono primera recolección", recoleccionId: r.id, fecha: momento } });
      puntos += ctx.empresa.bonoPrimera;
    }
    const listo = d.materialListo ?? true;
    if (listo && ctx.empresa.vecesPuntual > 0 && ctx.empresa.bonoPuntual > 0) {
      let seguidas = 1;
      for (const p of previas) {
        if (!p.materialListo) break;
        seguidas++;
      }
      if (seguidas % ctx.empresa.vecesPuntual === 0) {
        await tx.movimientoPuntos.create({ data: { clienteId: cliente.id, tipo: "BONO", puntos: ctx.empresa.bonoPuntual, detalle: `Bono cliente puntual (${seguidas} veces seguidas con el material listo)`, recoleccionId: r.id, fecha: momento } });
        puntos += ctx.empresa.bonoPuntual;
      }
    }
  }
  if (previas.length === 0 && cliente.referidoPorId && ctx.empresa.bonoReferido > 0) {
    await tx.movimientoPuntos.create({ data: { clienteId: cliente.referidoPorId, tipo: "BONO", puntos: ctx.empresa.bonoReferido, detalle: `Bono por referir a ${cliente.nombre}`, recoleccionId: r.id, fecha: momento } });
  }

  // 4. Recordatorios: próxima fecha = fecha + frecuencia (al siguiente día hábil)
  let proxima: string | null = null;
  for (const it of items) {
    const freq = await frecuenciaPara(tx, ctx, cliente.id, cliente.tipoClienteId, it.materialId);
    const f = proximaFecha(fecha, freq, ctx.reglas);
    if (!proxima || f < proxima) proxima = f;
    await tx.recordatorio.upsert({
      where: { clienteId_materialId: { clienteId: cliente.id, materialId: it.materialId } },
      create: { clienteId: cliente.id, materialId: it.materialId, proximaFecha: f, diasAviso: ctx.empresa.diasAvisoDefecto, estado: "PENDIENTE" },
      update: { proximaFecha: f, estado: "PENDIENTE", enviadoEn: null },
    });
  }

  await tx.recoleccion.update({
    where: { id: r.id },
    data: {
      estado: "RECOLECTADA", valorReal, pagoClienteReal: pagoCliente, estadoPago, medioPago: pagoCliente > 0 ? d.medioPago : null, cuentaPagoId,
      fotoUrl: d.fotoUrl ?? null, entregadoPor: d.entregadoPor ?? "", materialListo: d.materialListo ?? true, recolectadaEn: momento,
      fechaProgramada: r.fechaProgramada ?? fecha,
    },
  });
  await registrarHistorial(tx, usuario, "Marcó recolectada", "Recoleccion", r.id, `${r.codigo} · ${cliente.nombre}`);

  const saldo = (await saldoPuntos(tx, cliente.id)).saldo;
  const aceite = ctx.materiales.find((m) => m.clave === "aceite");
  return {
    recoleccionId: r.id,
    codigo: r.codigo,
    clienteId: cliente.id,
    cliente: cliente.nombre,
    whatsapp: cliente.whatsapp,
    puntos,
    saldoPuntos: saldo,
    proximaFecha: proxima,
    agua: impacto(items, ctx.materiales).agua,
    valorReal,
    pagoCliente,
    ofrecerCertificado: cliente.tipoCliente.esNegocio && !!aceite && items.some((i) => i.materialId === aceite.id),
    items,
  };
}

export async function marcarNoSePudo(tx: Tx, d: { recoleccionId: number; motivo: string }, usuario: UsuarioOp) {
  const r = await tx.recoleccion.findUniqueOrThrow({ where: { id: d.recoleccionId } });
  if (r.estado === "RECOLECTADA") throw new ErrorUsuario("Esta recolección ya está guardada como recolectada.");
  await tx.recoleccion.update({ where: { id: r.id }, data: { estado: "NO_SE_PUDO", motivoNoSePudo: d.motivo } });
  await registrarHistorial(tx, usuario, "Marcó no se pudo", "Recoleccion", r.id, `${r.codigo}: ${d.motivo}`);
}

/** Cancela una recolección. Si ya estaba recolectada, revierte inventario, dinero y puntos (21.7). */
export async function anularRecoleccion(tx: Tx, d: { recoleccionId: number; motivo: string }, usuario: UsuarioOp) {
  if (!d.motivo.trim()) throw new ErrorUsuario("Escribe el motivo para poder cancelarla.");
  const r = await tx.recoleccion.findUniqueOrThrow({ where: { id: d.recoleccionId }, include: { cliente: true } });
  if (r.estado === "CANCELADA") throw new ErrorUsuario("Esta recolección ya estaba cancelada.");
  if (r.estado === "RECOLECTADA") {
    const entradas = await tx.movimientoInventario.findMany({ where: { recoleccionId: r.id, tipo: "ENTRADA" } });
    const inv = await inventarioActual(tx);
    for (const e of entradas) {
      const hay = inv.filter((l) => l.materialId === e.materialId && l.estadoMaterial === e.estadoMaterial).reduce((a, b) => a + b.cantidad, 0);
      if (hay + 1e-6 < e.cantidad) throw new ErrorUsuario("No se puede anular: parte de ese material ya se vendió o se movió. Haz un ajuste de inventario en su lugar.");
    }
    for (const e of entradas) {
      await tx.movimientoInventario.create({
        data: { tipo: "ANULACION", materialId: e.materialId, estadoMaterial: e.estadoMaterial, cantidad: -e.cantidad, ubicacionId: e.ubicacionId, motivo: `Anulación ${r.codigo}: ${d.motivo}`, recoleccionId: r.id, usuarioId: usuario?.id ?? null },
      });
    }
    await tx.movimientoDinero.updateMany({ where: { recoleccionId: r.id }, data: { anulado: true } });
    const pts = await tx.movimientoPuntos.findMany({ where: { recoleccionId: r.id } });
    const porCliente = new Map<number, number>();
    for (const p of pts) porCliente.set(p.clienteId, (porCliente.get(p.clienteId) ?? 0) + p.puntos);
    for (const [clienteId, total] of porCliente) {
      if (total !== 0) await tx.movimientoPuntos.create({ data: { clienteId, tipo: "ANULACION", puntos: -total, detalle: `Anulación ${r.codigo}`, recoleccionId: r.id } });
    }
  }
  await tx.recoleccion.update({ where: { id: r.id }, data: { estado: "CANCELADA", motivoAnulacion: d.motivo, estadoPago: r.estadoPago === "PENDIENTE" ? "NO_APLICA" : r.estadoPago } });
  await registrarHistorial(tx, usuario, "Canceló recolección", "Recoleccion", r.id, `${r.codigo}: ${d.motivo}`);
}

/** Paga a un cliente lo que quedó pendiente (cuenta por pagar). */
export async function pagarPendiente(tx: Tx, d: { recoleccionId: number; medioPago: string; fecha: string }, usuario: UsuarioOp) {
  const r = await tx.recoleccion.findUniqueOrThrow({ where: { id: d.recoleccionId }, include: { cliente: true } });
  if (r.estadoPago !== "PENDIENTE" || !r.pagoClienteReal) throw new ErrorUsuario("Esta recolección no tiene pagos pendientes.");
  const cuentaId = await cuentaPorMedio(tx, d.medioPago);
  await tx.movimientoDinero.create({
    data: { tipo: "SALIDA", valor: r.pagoClienteReal, fecha: d.fecha, categoriaId: await categoriaId(tx, "compra_material"), cuentaId, descripcion: `Pago pendiente · ${r.codigo}`, tercero: r.cliente.nombre, nit: r.cliente.documento, recoleccionId: r.id, automatico: true, usuarioId: usuario?.id ?? null },
  });
  await tx.recoleccion.update({ where: { id: r.id }, data: { estadoPago: "PAGADO", medioPago: d.medioPago, cuentaPagoId: cuentaId } });
  await registrarHistorial(tx, usuario, "Pagó a cliente", "Recoleccion", r.id, r.codigo);
}

export { cargarContexto };
