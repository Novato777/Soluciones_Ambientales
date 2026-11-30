// Consultas compartidas entre pantallas (solo servidor).
import "server-only";
import { db } from "./db";
import { diferenciaDias, fechaDe, hoy, sumarDias, inicioMes, finMes, sumarMeses } from "./fechas";
import { semaforo, type Semaforo } from "./servicios/recordatorios";
import { inventarioActual, mejorPrecioDe, type Contexto } from "./operaciones/base";
import { dinero, cantidad } from "./formato";
import type { Tono } from "./constantes";

export interface GrupoRecordatorio {
  clave: string;
  ids: number[];
  clienteId: number;
  cliente: string;
  whatsapp: string;
  tipoCliente: string;
  materialIds: number[];
  proximaFecha: string;
  diasAviso: number;
  estado: string;
  enviadoEn: Date | null;
  semaforo: Semaforo;
  programada: { id: number; codigo: string; fecha: string | null; franja: string | null } | null;
}

/** Recordatorios agrupados por cliente y fecha: un solo WhatsApp por cliente. */
export async function recordatoriosAgrupados(): Promise<GrupoRecordatorio[]> {
  const H = hoy();
  const [recs, programadas] = await Promise.all([
    db.recordatorio.findMany({ where: { cliente: { archivado: false } }, include: { cliente: { include: { tipoCliente: true } } } }),
    db.recoleccion.findMany({ where: { estado: { in: ["NUEVA", "PROGRAMADA", "EN_CAMINO"] } }, select: { id: true, codigo: true, clienteId: true, fechaProgramada: true, fechaSolicitada: true, franja: true } }),
  ]);
  const grupos = new Map<string, GrupoRecordatorio>();
  for (const r of recs) {
    const k = `${r.clienteId}-${r.proximaFecha}`;
    let g = grupos.get(k);
    if (!g) {
      const p = programadas.find((x) => x.clienteId === r.clienteId);
      g = {
        clave: k, ids: [], clienteId: r.clienteId, cliente: r.cliente.nombre, whatsapp: r.cliente.whatsapp, tipoCliente: r.cliente.tipoCliente.nombre,
        materialIds: [], proximaFecha: r.proximaFecha, diasAviso: r.diasAviso, estado: r.estado, enviadoEn: r.enviadoEn,
        semaforo: semaforo(r.proximaFecha, r.diasAviso, H),
        programada: p ? { id: p.id, codigo: p.codigo, fecha: p.fechaProgramada ?? p.fechaSolicitada, franja: p.franja } : null,
      };
      grupos.set(k, g);
    }
    g.ids.push(r.id);
    g.materialIds.push(r.materialId);
    if (r.estado === "PENDIENTE") g.estado = "PENDIENTE";
  }
  return [...grupos.values()].sort((a, b) => a.semaforo.orden - b.semaforo.orden);
}

export function paraAvisarHoy(gs: GrupoRecordatorio[]) {
  const pendientes = gs.filter((g) => g.estado === "PENDIENTE" && g.semaforo.tocaAvisar);
  return { hoy: pendientes.filter((g) => g.semaforo.tono === "aviso"), vencidos: pendientes.filter((g) => g.semaforo.tono === "peligro") };
}

/** Días desde la última actualización de precio de cada material (compradores o referencia). */
export async function antiguedadPrecios(ctx: Contexto) {
  const H = hoy();
  const [pc, pm] = await Promise.all([
    db.precioComprador.groupBy({ by: ["materialId"], _max: { vigenteDesde: true } }),
    db.precioMercado.groupBy({ by: ["materialId"], _max: { fecha: true } }),
  ]);
  return ctx.materiales
    .filter((m) => m.activo)
    .map((m) => {
      const a = pc.find((x) => x.materialId === m.id)?._max.vigenteDesde;
      const b = pm.find((x) => x.materialId === m.id)?._max.fecha;
      const fechas = [a ? fechaDe(a) : null, b ?? null].filter(Boolean) as string[];
      const ultima = fechas.sort().pop() ?? null;
      const dias = ultima ? diferenciaDias(ultima, H) : 999;
      const tono: Tono = dias < 7 ? "exito" : dias <= 15 ? "aviso" : "peligro";
      return { material: m, ultima, dias, tono };
    });
}

export async function resumenInventario(ctx: Contexto) {
  const lineas = await inventarioActual(db);
  const porMaterial = ctx.materiales
    .filter((m) => m.activo || lineas.some((l) => l.materialId === m.id))
    .map((m) => {
      const ls = lineas.filter((l) => l.materialId === m.id);
      const suelto = ls.filter((l) => l.estadoMaterial === "SUELTO").reduce((a, b) => a + b.cantidad, 0);
      const prensado = ls.filter((l) => l.estadoMaterial === "PRENSADO").reduce((a, b) => a + b.cantidad, 0);
      const valor = Math.round(suelto * mejorPrecioDe(ctx, m.id, "SUELTO") + prensado * mejorPrecioDe(ctx, m.id, "PRENSADO"));
      return { material: m, total: Math.round((suelto + prensado) * 10) / 10, suelto, prensado, valor, lineas: ls };
    });
  return { lineas, porMaterial, total: porMaterial.reduce((a, b) => a + b.valor, 0) };
}

/** Lo que se deja de ganar con la prensa dañada (10.4). */
export async function perdidaPrensa(ctx: Contexto) {
  const prensa = await db.equipo.findFirst({ where: { nombre: { contains: "rensa" } } });
  if (!prensa || prensa.estado === "FUNCIONANDO") return null;
  const lineas = await inventarioActual(db);
  const desde = inicioMes(hoy());
  const ventas = await db.ventaItem.findMany({ where: { estadoMaterial: "SUELTO", venta: { anulada: false, fecha: { gte: desde } } } });
  let kg = 0;
  let valor = 0;
  for (const m of ctx.materiales.filter((x) => x.prensable && x.activo)) {
    const dif = mejorPrecioDe(ctx, m.id, "PRENSADO") - mejorPrecioDe(ctx, m.id, "SUELTO");
    if (dif <= 0) continue;
    const guardado = lineas.filter((l) => l.materialId === m.id && l.estadoMaterial === "SUELTO").reduce((a, b) => a + b.cantidad, 0);
    const vendido = ventas.filter((v) => v.materialId === m.id).reduce((a, b) => a + b.cantidad, 0);
    kg += guardado + vendido;
    valor += (guardado + vendido) * dif;
  }
  return { estado: prensa.estado, kg: Math.round(kg), valor: Math.round(valor) };
}

export interface Periodo {
  desde: string;
  hasta: string;
  nombre: string;
}

export function periodoDesde(clave: string | undefined, desdeQ?: string, hastaQ?: string): { actual: Periodo; anterior: Periodo; clave: string } {
  const H = hoy();
  if (clave === "mes-pasado") {
    const d = inicioMes(sumarMeses(inicioMes(H), -1));
    const a = inicioMes(sumarMeses(d, -1));
    return { clave, actual: { desde: d, hasta: finMes(d), nombre: "Mes pasado" }, anterior: { desde: a, hasta: finMes(a), nombre: "el mes anterior" } };
  }
  if (clave === "anio") {
    const d = `${H.slice(0, 4)}-01-01`;
    const a = `${Number(H.slice(0, 4)) - 1}-01-01`;
    return { clave, actual: { desde: d, hasta: H, nombre: "Este año" }, anterior: { desde: a, hasta: `${Number(H.slice(0, 4)) - 1}${H.slice(4)}`, nombre: "el año pasado" } };
  }
  if (clave === "personalizado" && desdeQ && hastaQ && desdeQ <= hastaQ) {
    const largo = diferenciaDias(desdeQ, hastaQ);
    return { clave, actual: { desde: desdeQ, hasta: hastaQ, nombre: "Personalizado" }, anterior: { desde: sumarDias(desdeQ, -largo - 1), hasta: sumarDias(desdeQ, -1), nombre: "el periodo anterior" } };
  }
  const d = inicioMes(H);
  const a = inicioMes(sumarMeses(d, -1));
  // Comparación justa: mismo número de días del mes pasado.
  const diaHoy = Number(H.slice(8));
  const hastaAnterior = sumarDias(a, Math.min(diaHoy, Number(finMes(a).slice(8))) - 1);
  return { clave: "mes", actual: { desde: d, hasta: H, nombre: "Este mes" }, anterior: { desde: a, hasta: hastaAnterior, nombre: "el mismo corte del mes pasado" } };
}

export async function totalesDinero(desde: string, hasta: string) {
  const movs = await db.movimientoDinero.findMany({ where: { anulado: false, fecha: { gte: desde, lte: hasta }, tipo: { in: ["ENTRADA", "SALIDA"] } }, select: { tipo: true, valor: true } });
  const entro = movs.filter((m) => m.tipo === "ENTRADA").reduce((a, b) => a + b.valor, 0);
  const salio = movs.filter((m) => m.tipo === "SALIDA").reduce((a, b) => a + b.valor, 0);
  return { entro, salio, ganancia: entro - salio };
}

export interface AvisoCampana {
  texto: string;
  href: string;
  tono: Tono;
}

export async function avisosCampana(ctx: Contexto): Promise<AvisoCampana[]> {
  const H = hoy();
  const out: AvisoCampana[] = [];
  const nuevas = await db.recoleccion.count({ where: { estado: "NUEVA" } });
  if (nuevas) out.push({ texto: `${nuevas} ${nuevas === 1 ? "solicitud nueva" : "solicitudes nuevas"} sin programar`, href: "/recolecciones", tono: "acento" });
  const { hoy: rHoy, vencidos } = paraAvisarHoy(await recordatoriosAgrupados());
  if (rHoy.length) out.push({ texto: `${rHoy.length} recordatorios para enviar hoy`, href: "/recordatorios", tono: "aviso" });
  if (vencidos.length) out.push({ texto: `${vencidos.length} recordatorios vencidos`, href: "/recordatorios", tono: "peligro" });
  const viejos = (await antiguedadPrecios(ctx)).filter((p) => p.dias > 15);
  for (const p of viejos.slice(0, 3)) out.push({ texto: `El precio de ${p.material.nombre.toLowerCase()} no se actualiza hace ${p.dias} días`, href: "/dinero/precios", tono: "aviso" });
  const vehiculos = await db.vehiculo.findMany({ where: { activo: true } });
  for (const v of vehiculos) {
    for (const [doc, f] of [["SOAT", v.vencSoat], ["revisión técnico-mecánica", v.vencTecnomecanica]] as const) {
      if (!f) continue;
      const d = diferenciaDias(H, f);
      if (d <= 15) out.push({ texto: d < 0 ? `El ${doc} de ${v.placa} venció hace ${-d} días` : `El ${doc} de ${v.placa} vence en ${d} días`, href: "/transporte", tono: d < 0 ? "peligro" : "aviso" });
    }
  }
  const vencidas = await db.venta.count({ where: { anulada: false, estadoPago: "PENDIENTE", fechaLimitePago: { lt: H } } });
  if (vencidas) out.push({ texto: `${vencidas} ${vencidas === 1 ? "venta" : "ventas"} con pago vencido`, href: "/comercio?vista=cobrar", tono: "peligro" });
  return out;
}

export function textoInventario(total: number, unidad: string, valor: number) {
  return `${cantidad(total, unidad)} · vale aprox. ${dinero(valor)}`;
}
