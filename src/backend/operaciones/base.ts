// Consultas y operaciones comunes. Sin dependencias de Next.js para poder usarlas
// también desde la semilla (prisma/seed.ts).
import type { Material, Empresa } from "@prisma/client";
import type { Tx } from "../db";
import { preciosVigentes, mejorPrecio, type PrecioVigente } from "../servicios/precios";
import { calcularGananciaEstimada } from "../servicios/ganancia";
import { codigoSecuencial, siguienteNumero } from "../servicios/consecutivo";
import { reglasDesde, type ReglasDias } from "../fechas";

export class ErrorUsuario extends Error {}

/** Error con un mensaje por campo del formulario. */
export class ErrorCampos extends ErrorUsuario {
  constructor(public campos: Record<string, string>) {
    super(Object.values(campos)[0]);
  }
}

export interface Contexto {
  empresa: Empresa;
  materiales: Material[];
  precios: PrecioVigente[];
  reglas: ReglasDias;
}

export async function cargarContexto(tx: Tx): Promise<Contexto> {
  const [empresa, materiales, todos, activos] = await Promise.all([
    tx.empresa.findUniqueOrThrow({ where: { id: 1 } }),
    tx.material.findMany({ orderBy: { orden: "asc" } }),
    tx.precioComprador.findMany(),
    tx.comprador.findMany({ where: { archivado: false }, select: { id: true } }),
  ]);
  const idsActivos = new Set(activos.map((c) => c.id));
  return {
    empresa,
    materiales,
    precios: preciosVigentes(todos).filter((p) => idsActivos.has(p.compradorId)),
    reglas: reglasDesde(empresa.diasSinRecoleccion, empresa.usarFestivos),
  };
}

export function mejorPrecioDe(ctx: Contexto, materialId: number, estado = "SUELTO"): number {
  const m = ctx.materiales.find((x) => x.id === materialId);
  return m ? mejorPrecio(m, estado, ctx.precios) : 0;
}

export async function siguienteCodigo(tx: Tx, tipo: "RC" | "VT"): Promise<string> {
  if (tipo === "RC") {
    const u = await tx.recoleccion.findFirst({ orderBy: { id: "desc" }, select: { codigo: true } });
    return codigoSecuencial("RC", siguienteNumero(u?.codigo, 1001));
  }
  const u = await tx.venta.findFirst({ orderBy: { id: "desc" }, select: { codigo: true } });
  return codigoSecuencial("VT", siguienteNumero(u?.codigo, 1));
}

export function estimar(ctx: Contexto, reconocimiento: string, items: { materialId: number; cantidad: number; estadoMaterial?: string }[], transporte = 0) {
  return calcularGananciaEstimada({
    items,
    materiales: ctx.materiales,
    precios: ctx.precios,
    pagaEnDinero: reconocimiento === "DINERO",
    transporte,
  });
}

// ---------------- Inventario ----------------

export interface LineaInventario {
  materialId: number;
  estadoMaterial: string;
  ubicacionId: number;
  cantidad: number;
}

export async function inventarioActual(tx: Tx): Promise<LineaInventario[]> {
  const g = await tx.movimientoInventario.groupBy({
    by: ["materialId", "estadoMaterial", "ubicacionId"],
    _sum: { cantidad: true },
  });
  return g
    .map((x) => ({ materialId: x.materialId, estadoMaterial: x.estadoMaterial, ubicacionId: x.ubicacionId, cantidad: Math.round((x._sum.cantidad ?? 0) * 100) / 100 }))
    .filter((x) => Math.abs(x.cantidad) > 0.001);
}

export async function disponible(tx: Tx, materialId: number, estado: string, ubicacionId?: number): Promise<number> {
  const r = await tx.movimientoInventario.aggregate({
    where: { materialId, estadoMaterial: estado, ...(ubicacionId ? { ubicacionId } : {}) },
    _sum: { cantidad: true },
  });
  return Math.round((r._sum.cantidad ?? 0) * 100) / 100;
}

export async function ubicacionPorDefecto(tx: Tx): Promise<number> {
  const u = await tx.ubicacionInventario.findFirst({ where: { activo: true }, orderBy: { id: "asc" } });
  if (!u) throw new ErrorUsuario("Primero crea una ubicación de inventario en Configuración.");
  return u.id;
}

/** Saca material del inventario repartiéndolo entre ubicaciones. Falla si no alcanza. */
export async function descontarInventario(
  tx: Tx,
  p: { materialId: number; estadoMaterial: string; cantidad: number; tipo: string; motivo: string; ventaId?: number; usuarioId?: number | null; fecha?: Date; nombreMaterial?: string; unidad?: string },
) {
  const lineas = (await inventarioActual(tx)).filter((l) => l.materialId === p.materialId && l.estadoMaterial === p.estadoMaterial && l.cantidad > 0);
  const total = lineas.reduce((a, b) => a + b.cantidad, 0);
  if (total + 1e-6 < p.cantidad) {
    throw new ErrorUsuario(
      `No hay suficiente ${p.nombreMaterial ?? "material"}${p.estadoMaterial === "PRENSADO" ? " prensado" : ""}: tienes ${Math.round(total * 10) / 10} ${p.unidad ?? ""} disponibles.`,
    );
  }
  let falta = p.cantidad;
  for (const l of lineas) {
    if (falta <= 1e-9) break;
    const sale = Math.min(l.cantidad, falta);
    await tx.movimientoInventario.create({
      data: {
        tipo: p.tipo,
        materialId: p.materialId,
        estadoMaterial: p.estadoMaterial,
        cantidad: -sale,
        ubicacionId: l.ubicacionId,
        motivo: p.motivo,
        ventaId: p.ventaId,
        usuarioId: p.usuarioId ?? null,
        ...(p.fecha ? { fecha: p.fecha } : {}),
      },
    });
    falta -= sale;
  }
}

// ---------------- Dinero ----------------

export async function categoriaId(tx: Tx, clave: string): Promise<number | null> {
  const c = await tx.categoriaDinero.findUnique({ where: { clave } });
  return c?.id ?? null;
}

export async function cuentaPorMedio(tx: Tx, medio: string): Promise<number> {
  const cuentas = await tx.cuenta.findMany({ where: { activo: true }, orderBy: { id: "asc" } });
  if (!cuentas.length) throw new ErrorUsuario("Primero crea una cuenta de dinero en Configuración.");
  const porNombre = (t: string) => cuentas.find((c) => c.nombre.toLowerCase().includes(t));
  const porTipo = (t: string) => cuentas.find((c) => c.tipo === t);
  const c =
    medio === "EFECTIVO" ? porTipo("EFECTIVO")
    : medio === "NEQUI" ? porNombre("nequi") ?? porTipo("BILLETERA")
    : medio === "DAVIPLATA" ? porNombre("daviplata") ?? porTipo("BILLETERA")
    : medio === "TRANSFERENCIA" ? porTipo("BANCO")
    : undefined;
  return (c ?? cuentas[0]).id;
}

export async function saldosCuentas(tx: Tx) {
  const [cuentas, movs] = await Promise.all([
    tx.cuenta.findMany({ orderBy: { id: "asc" } }),
    tx.movimientoDinero.findMany({ where: { anulado: false }, select: { tipo: true, valor: true, cuentaId: true, cuentaDestinoId: true } }),
  ]);
  return cuentas.map((c) => {
    let saldo = c.saldoInicial;
    for (const m of movs) {
      if (m.tipo === "ENTRADA" && m.cuentaId === c.id) saldo += m.valor;
      if (m.tipo === "SALIDA" && m.cuentaId === c.id) saldo -= m.valor;
      if (m.tipo === "TRASLADO") {
        if (m.cuentaId === c.id) saldo -= m.valor;
        if (m.cuentaDestinoId === c.id) saldo += m.valor;
      }
    }
    return { ...c, saldo };
  });
}

// ---------------- Puntos ----------------

export async function saldoPuntos(tx: Tx, clienteId: number): Promise<{ saldo: number; ganados: number; canjeados: number; vencidos: number }> {
  const movs = await tx.movimientoPuntos.findMany({ where: { clienteId }, select: { tipo: true, puntos: true } });
  let saldo = 0, ganados = 0, canjeados = 0, vencidos = 0;
  for (const m of movs) {
    saldo += m.puntos;
    if (m.tipo === "GANADO" || m.tipo === "BONO") ganados += m.puntos;
    if (m.tipo === "ANULACION") ganados += m.puntos;
    if (m.tipo === "CANJEADO") canjeados -= m.puntos;
    if (m.tipo === "DEVUELTO") canjeados -= m.puntos;
    if (m.tipo === "VENCIDO") vencidos -= m.puntos;
  }
  return { saldo, ganados, canjeados, vencidos };
}

/** Recalcula los estimados de recolecciones FUTURAS cuando cambia un precio (21.6). */
export async function recalcularEstimados(tx: Tx) {
  const ctx = await cargarContexto(tx);
  const pendientes = await tx.recoleccion.findMany({
    where: { estado: { in: ["NUEVA", "PROGRAMADA", "EN_CAMINO"] } },
    include: { items: true, cliente: { select: { reconocimiento: true } } },
  });
  for (const r of pendientes) {
    const e = estimar(ctx, r.cliente.reconocimiento, r.items.map((i) => ({ materialId: i.materialId, cantidad: i.cantidadEstimada })), r.transporteEstimado);
    await tx.recoleccion.update({ where: { id: r.id }, data: { valorEstimado: e.valor, pagoClienteEstimado: e.pagoCliente } });
  }
}
