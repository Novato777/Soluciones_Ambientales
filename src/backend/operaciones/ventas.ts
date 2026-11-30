// Ventas (21.2), anulación (21.7) y pagos recibidos.
import type { Tx } from "../db";
import { registrarHistorial } from "../historial";
import { dinero, numero } from "../formato";
import { precioPorUnidadBase } from "../servicios/precios";
import { ErrorUsuario, categoriaId, descontarInventario, recalcularEstimados, siguienteCodigo, type Contexto } from "./base";

type UsuarioOp = { id: number; nombre: string } | null;

export interface DatosVenta {
  compradorId: number;
  modalidad: string;
  fecha: string;
  items: { materialId: number; estadoMaterial: string; cantidad: number; precio: number }[];
  flete: number;
  otrosCostos: number;
  formaPago: "CONTADO" | "CREDITO";
  fechaLimitePago?: string | null;
  cuentaId: number;
  soporteUrl?: string | null;
  notas?: string;
  vehiculoId?: number | null;
  momento?: Date;
}

export function totalesVenta(d: Pick<DatosVenta, "items" | "flete" | "otrosCostos">) {
  const total = d.items.reduce((a, i) => a + Math.round(i.cantidad * i.precio), 0);
  return { total, gananciaNeta: total - d.flete - d.otrosCostos };
}

export async function registrarVenta(tx: Tx, ctx: Contexto, d: DatosVenta, usuario: UsuarioOp) {
  const items = d.items.filter((i) => i.cantidad > 0);
  if (!items.length) throw new ErrorUsuario("Agrega al menos un material con cantidad.");
  if (items.some((i) => !(i.precio > 0))) throw new ErrorUsuario("Escribe el precio de cada material.");
  if (d.formaPago === "CREDITO" && !d.fechaLimitePago) throw new ErrorUsuario("Elige la fecha en que te van a pagar.");
  const comprador = await tx.comprador.findUniqueOrThrow({ where: { id: d.compradorId } });
  const { total, gananciaNeta } = totalesVenta({ items, flete: d.flete, otrosCostos: d.otrosCostos });
  const codigo = await siguienteCodigo(tx, "VT");
  const momento = d.momento ?? new Date();

  const venta = await tx.venta.create({
    data: {
      codigo, compradorId: comprador.id, modalidad: d.modalidad, fecha: d.fecha, flete: d.flete, otrosCostos: d.otrosCostos, total, gananciaNeta,
      formaPago: d.formaPago, estadoPago: d.formaPago === "CONTADO" ? "PAGADA" : "PENDIENTE", fechaLimitePago: d.formaPago === "CREDITO" ? d.fechaLimitePago : null,
      pagadaEn: d.formaPago === "CONTADO" ? d.fecha : null, cuentaId: d.cuentaId, soporteUrl: d.soporteUrl ?? null, notas: d.notas ?? "", creadoEn: momento,
      items: { create: items.map((i) => ({ materialId: i.materialId, estadoMaterial: i.estadoMaterial, cantidad: i.cantidad, precio: Math.round(i.precio) })) },
    },
  });

  // 1. Inventario (bloquea si no hay suficiente)
  for (const i of items) {
    const mat = ctx.materiales.find((m) => m.id === i.materialId)!;
    await descontarInventario(tx, {
      materialId: i.materialId, estadoMaterial: i.estadoMaterial, cantidad: i.cantidad, tipo: "SALIDA", motivo: `Venta ${codigo} a ${comprador.nombre}`,
      ventaId: venta.id, usuarioId: usuario?.id ?? null, fecha: momento, nombreMaterial: mat.nombre.toLowerCase(), unidad: mat.unidad,
    });
  }

  // 2. Dinero que entra (si es de contado)
  if (d.formaPago === "CONTADO") {
    await tx.movimientoDinero.create({
      data: { tipo: "ENTRADA", valor: total, fecha: d.fecha, categoriaId: await categoriaId(tx, "venta_material"), cuentaId: d.cuentaId, descripcion: `Venta ${codigo}`, tercero: comprador.nombre, nit: comprador.nit, soporteUrl: d.soporteUrl ?? null, ventaId: venta.id, automatico: true, usuarioId: usuario?.id ?? null, creadoEn: momento },
    });
  }

  // 3. Flete y otros costos: viaje de entrega + salida de dinero
  if (d.flete > 0 || d.otrosCostos > 0) {
    const viaje = await tx.viaje.create({
      data: { tipo: "ENTREGA", fecha: d.fecha, destino: `${comprador.nombre} (${comprador.ciudad})`, vehiculoId: d.vehiculoId ?? null, estado: "TERMINADA", ventaId: venta.id, creadoEn: momento },
    });
    await tx.venta.update({ where: { id: venta.id }, data: { viajeId: viaje.id } });
    const costos: [string, number, string][] = [
      ["FLETE", d.flete, "fletes"],
      ["OTRO", d.otrosCostos, "otros_gastos_transporte"],
    ];
    for (const [tipo, valor, cat] of costos) {
      if (valor <= 0) continue;
      const mov = await tx.movimientoDinero.create({
        data: { tipo: "SALIDA", valor, fecha: d.fecha, categoriaId: await categoriaId(tx, cat), cuentaId: d.cuentaId, descripcion: `${tipo === "FLETE" ? "Flete" : "Otros costos"} venta ${codigo}`, tercero: comprador.nombre, ventaId: venta.id, viajeId: viaje.id, automatico: true, usuarioId: usuario?.id ?? null, creadoEn: momento },
      });
      await tx.costoViaje.create({ data: { viajeId: viaje.id, tipo, valor, movimientoDineroId: mov.id } });
    }
  }

  // 4. Historial de precios del comprador
  let cambioPrecio = false;
  for (const i of items) {
    const mat = ctx.materiales.find((m) => m.id === i.materialId)!;
    const unidad = mat.unidad === "litros" ? "litro" : "kg";
    const actual = await tx.precioComprador.findFirst({ where: { compradorId: comprador.id, materialId: i.materialId, estadoMaterial: i.estadoMaterial }, orderBy: { vigenteDesde: "desc" } });
    const actualBase = actual ? Math.round(precioPorUnidadBase(actual.precio, actual.unidad, mat)) : null;
    if (actualBase !== Math.round(i.precio)) {
      await tx.precioComprador.create({ data: { compradorId: comprador.id, materialId: i.materialId, estadoMaterial: i.estadoMaterial, unidad, precio: Math.round(i.precio), vigenteDesde: momento } });
      cambioPrecio = true;
    }
  }
  if (cambioPrecio) await recalcularEstimados(tx);

  const detalle = items.map((i) => `${numero(i.cantidad)} ${ctx.materiales.find((m) => m.id === i.materialId)?.nombre}`).join(", ");
  await registrarHistorial(tx, usuario, "Registró venta", "Venta", venta.id, `${codigo} · ${detalle} a ${comprador.nombre} por ${dinero(total)}`);
  return venta;
}

export async function registrarPagoVenta(tx: Tx, d: { ventaId: number; fecha: string; cuentaId: number }, usuario: UsuarioOp) {
  const v = await tx.venta.findUniqueOrThrow({ where: { id: d.ventaId }, include: { comprador: true } });
  if (v.anulada) throw new ErrorUsuario("Esta venta está anulada.");
  if (v.estadoPago === "PAGADA") throw new ErrorUsuario("Esta venta ya estaba pagada.");
  await tx.movimientoDinero.create({
    data: { tipo: "ENTRADA", valor: v.total, fecha: d.fecha, categoriaId: await categoriaId(tx, "venta_material"), cuentaId: d.cuentaId, descripcion: `Pago recibido venta ${v.codigo}`, tercero: v.comprador.nombre, nit: v.comprador.nit, ventaId: v.id, automatico: true, usuarioId: usuario?.id ?? null },
  });
  await tx.venta.update({ where: { id: v.id }, data: { estadoPago: "PAGADA", pagadaEn: d.fecha, cuentaId: d.cuentaId } });
  await registrarHistorial(tx, usuario, "Registró pago recibido", "Venta", v.id, `${v.codigo} · ${dinero(v.total)}`);
}

export async function anularVenta(tx: Tx, d: { ventaId: number; motivo: string }, usuario: UsuarioOp) {
  if (!d.motivo.trim()) throw new ErrorUsuario("Escribe el motivo para poder anularla.");
  const v = await tx.venta.findUniqueOrThrow({ where: { id: d.ventaId } });
  if (v.anulada) throw new ErrorUsuario("Esta venta ya estaba anulada.");
  const salidas = await tx.movimientoInventario.findMany({ where: { ventaId: v.id, tipo: "SALIDA" } });
  for (const s of salidas) {
    await tx.movimientoInventario.create({
      data: { tipo: "ANULACION", materialId: s.materialId, estadoMaterial: s.estadoMaterial, cantidad: -s.cantidad, ubicacionId: s.ubicacionId, motivo: `Anulación venta ${v.codigo}: ${d.motivo}`, ventaId: v.id, usuarioId: usuario?.id ?? null },
    });
  }
  await tx.movimientoDinero.updateMany({ where: { ventaId: v.id }, data: { anulado: true } });
  await tx.venta.update({ where: { id: v.id }, data: { anulada: true, motivoAnulacion: d.motivo } });
  await registrarHistorial(tx, usuario, "Anuló venta", "Venta", v.id, `${v.codigo}: ${d.motivo}`);
}
