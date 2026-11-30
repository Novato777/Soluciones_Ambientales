// Canje de puntos (21.5) y anulación con devolución.
import type { Tx } from "../db";
import { registrarHistorial } from "../historial";
import { codigoAleatorio } from "../servicios/puntos";
import { fechaDe } from "../fechas";
import { ErrorUsuario, saldoPuntos } from "./base";

type UsuarioOp = { id: number; nombre: string } | null;

export async function canjearBeneficio(tx: Tx, d: { clienteId: number; beneficioId: number; momento?: Date; rnd?: () => number }, usuario: UsuarioOp) {
  const b = await tx.beneficio.findUniqueOrThrow({ where: { id: d.beneficioId }, include: { aliado: true } });
  if (!b.activo || !b.aliado.activo) throw new ErrorUsuario("Este beneficio ya no está disponible.");
  if (b.disponibles <= 0) throw new ErrorUsuario("Se agotaron las unidades de este beneficio.");
  const hoyF = fechaDe(d.momento ?? new Date());
  if (b.venceEn && b.venceEn < hoyF) throw new ErrorUsuario("Este beneficio ya venció.");
  const { saldo } = await saldoPuntos(tx, d.clienteId);
  if (saldo < b.puntos) throw new ErrorUsuario(`Faltan ${b.puntos - saldo} puntos para este beneficio (saldo: ${saldo}).`);

  let codigo = "";
  for (let i = 0; i < 10; i++) {
    codigo = `PV-${codigoAleatorio(4, d.rnd)}`;
    if (!(await tx.canje.findUnique({ where: { codigoCupon: codigo } }))) break;
  }
  const canje = await tx.canje.create({ data: { codigoCupon: codigo, clienteId: d.clienteId, beneficioId: b.id, puntos: b.puntos, ...(d.momento ? { fecha: d.momento } : {}) } });
  await tx.movimientoPuntos.create({ data: { clienteId: d.clienteId, tipo: "CANJEADO", puntos: -b.puntos, detalle: `${b.nombre} (${codigo})`, canjeId: canje.id, ...(d.momento ? { fecha: d.momento } : {}) } });
  await tx.beneficio.update({ where: { id: b.id }, data: { disponibles: { decrement: 1 } } });
  await registrarHistorial(tx, usuario, "Canjeó puntos", "Canje", canje.id, `${codigo} · ${b.nombre}`);
  return canje;
}

export async function anularCanje(tx: Tx, canjeId: number, usuario: UsuarioOp) {
  const c = await tx.canje.findUniqueOrThrow({ where: { id: canjeId }, include: { beneficio: true } });
  if (c.estado !== "ACTIVO") throw new ErrorUsuario(c.estado === "USADO" ? "Este cupón ya se usó; no se puede anular." : "Este cupón ya estaba anulado.");
  await tx.canje.update({ where: { id: c.id }, data: { estado: "ANULADO" } });
  await tx.movimientoPuntos.create({ data: { clienteId: c.clienteId, tipo: "DEVUELTO", puntos: c.puntos, detalle: `Devolución cupón ${c.codigoCupon}`, canjeId: c.id } });
  await tx.beneficio.update({ where: { id: c.beneficioId }, data: { disponibles: { increment: 1 } } });
  await registrarHistorial(tx, usuario, "Anuló canje", "Canje", c.id, c.codigoCupon);
}
