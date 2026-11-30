// Revisión rápida de coherencia de los datos de demostración: npx tsx scripts/revisar.ts
import { PrismaClient } from "@prisma/client";
import { inventarioActual, saldosCuentas } from "../src/backend/operaciones/base";
import { hoy, sumarDias } from "../src/shared/fechas";

const db = new PrismaClient();

(async () => {
  const H = hoy();
  console.log("hoy", H);
  console.log("recolecciones", await db.recoleccion.groupBy({ by: ["estado"], _count: true }));
  console.log("programadas hoy", await db.recoleccion.count({ where: { fechaProgramada: H } }));
  console.log("ventas", await db.venta.count(), await db.venta.groupBy({ by: ["estadoPago"], _count: true }));
  const mats = await db.material.findMany();
  const inv = await inventarioActual(db);
  const porMat: Record<string, number> = {};
  for (const l of inv) {
    const n = mats.find((m) => m.id === l.materialId)!.clave + "-" + l.estadoMaterial;
    porMat[n] = Math.round(((porMat[n] ?? 0) + l.cantidad) * 10) / 10;
  }
  console.log("inventario", porMat);
  console.log("cuentas", (await saldosCuentas(db)).map((c) => `${c.nombre}: ${c.saldo}`));
  const movs = await db.movimientoDinero.findMany({ where: { anulado: false } });
  const porMes: Record<string, [number, number, number]> = {};
  for (const m of movs) {
    if (m.tipo === "TRASLADO") continue;
    const k = m.fecha.slice(0, 7);
    porMes[k] ??= [0, 0, 0];
    porMes[k][m.tipo === "ENTRADA" ? 0 : 1] += m.valor;
    porMes[k][2] = porMes[k][0] - porMes[k][1];
  }
  console.log("por mes [entró, salió, ganancia]", porMes);
  console.log("certificados", await db.certificado.groupBy({ by: ["estado"], _count: true }));
  console.log("canjes", await db.canje.groupBy({ by: ["estado"], _count: true }));
  const recs = await db.recordatorio.findMany({ where: { estado: "PENDIENTE" } });
  console.log("recordatorios para avisar hoy", recs.filter((r) => r.proximaFecha <= sumarDias(H, 1) && r.proximaFecha >= H).length, "vencidos", recs.filter((r) => r.proximaFecha < H).length);
  const top = await db.movimientoPuntos.groupBy({ by: ["clienteId"], _sum: { puntos: true }, orderBy: { _sum: { puntos: "desc" } }, take: 6 });
  console.log("saldos de puntos más altos", top.map((t) => t._sum.puntos));
})().finally(() => db.$disconnect());
