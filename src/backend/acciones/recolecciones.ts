"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "../db";
import { requerirUsuario } from "../sesion";
import { registrarHistorial } from "../historial";
import { prepararMensaje, type MensajeListo } from "../mensajeria";
import { cargarContexto, ErrorUsuario } from "../operaciones/base";
import {
  crearRecoleccion, programarRecoleccion, marcarRecolectada, marcarNoSePudo, anularRecoleccion, pagarPendiente, type ResultadoRecolectada,
} from "../operaciones/recolecciones";
import { fechaLarga, hoy } from "../fechas";
import { cantidad, numero } from "../formato";
import { ejecutar, type Resultado } from "./resultado";
import { notificar } from "../notificaciones";

const revalidar = () => {
  revalidatePath("/recolecciones", "layout");
  revalidatePath("/inicio");
  revalidatePath("/ruta");
};

const esquemaNueva = z.object({
  clienteId: z.number({ invalid_type_error: "Elige el cliente." }).int().positive("Elige el cliente."),
  items: z.array(z.object({ materialId: z.number().int(), cantidad: z.number().min(0) })).refine((a) => a.some((i) => i.cantidad > 0), "Escribe la cantidad aproximada de al menos un material."),
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  franja: z.enum(["MANANA", "TARDE"]).nullable(),
  operarioId: z.number().int().nullable(),
  vehiculoId: z.number().int().nullable(),
  comentarios: z.string().default(""),
});

export async function crearRecoleccionManual(d: z.input<typeof esquemaNueva>): Promise<Resultado<{ id: number; codigo: string; mensaje: MensajeListo | null }>> {
  return ejecutar(async () => {
    const u = await requerirUsuario("administrar");
    const x = esquemaNueva.parse(d);
    if (x.fecha && x.fecha < hoy()) throw new ErrorUsuario("La fecha no puede ser en el pasado. Elige hoy o un día futuro.");
    const r = await db.$transaction(async (tx) => {
      const ctx = await cargarContexto(tx);
      return crearRecoleccion(tx, ctx, {
        clienteId: x.clienteId, origen: "MANUAL", items: x.items.filter((i) => i.cantidad > 0), fechaSolicitada: x.fecha ?? hoy(),
        fechaProgramada: x.fecha, franja: x.franja, operarioId: x.operarioId, vehiculoId: x.vehiculoId, comentarios: x.comentarios,
      }, u);
    });
    revalidar();
    const mensaje = x.fecha ? await prepararMensaje("confirmacion", x.clienteId, { materialIds: x.items.filter((i) => i.cantidad > 0).map((i) => i.materialId), fecha: x.fecha, franja: x.franja, codigo: r.codigo }) : null;
    return { mensaje: x.fecha ? `Recolección ${r.codigo} programada.` : `Recolección ${r.codigo} creada. Ahora prográmala.`, datos: { id: r.id, codigo: r.codigo, mensaje } };
  });
}

export async function programar(d: { recoleccionId: number; fecha: string; franja: string; operarioId: number | null; vehiculoId: number | null }): Promise<Resultado<{ mensaje: MensajeListo }>> {
  return ejecutar(async () => {
    const u = await requerirUsuario("administrar");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.fecha)) throw new ErrorUsuario("Elige la fecha de la recolección.");
    if (d.fecha < hoy()) throw new ErrorUsuario("La fecha no puede ser en el pasado.");
    if (!["MANANA", "TARDE"].includes(d.franja)) throw new ErrorUsuario("Elige la franja: mañana o tarde.");
    if (!d.operarioId) throw new ErrorUsuario("Elige el operario que va a recoger.");
    const r = await db.$transaction((tx) => programarRecoleccion(tx, d, u));
    const items = await db.recoleccionItem.findMany({ where: { recoleccionId: r.id } });
    if (d.operarioId !== u.id) notificar({ usuarioId: d.operarioId }, { titulo: "🗓️ Nueva parada", cuerpo: `${r.codigo} para el ${fechaLarga(d.fecha, false)}.`, url: "/inicio", etiqueta: `rec-${r.id}` });
    revalidar();
    const mensaje = await prepararMensaje("confirmacion", r.clienteId, { materialIds: items.map((i) => i.materialId), fecha: d.fecha, franja: d.franja, codigo: r.codigo });
    return { mensaje: `Listo. ${r.codigo} quedó programada para el ${fechaLarga(d.fecha, false)}.`, datos: { mensaje } };
  });
}

export async function marcarEnCamino(id: number): Promise<Resultado> {
  return ejecutar(async () => {
    const u = await requerirUsuario("operacion");
    const r = await db.recoleccion.findUniqueOrThrow({ where: { id } });
    if (r.estado !== "PROGRAMADA") throw new ErrorUsuario("Solo las recolecciones programadas pueden pasar a \"En camino\".");
    await db.recoleccion.update({ where: { id }, data: { estado: "EN_CAMINO" } });
    await registrarHistorial(db, u, "Marcó en camino", "Recoleccion", id, r.codigo);
    revalidar();
    return { mensaje: "Marcada como en camino." };
  });
}

export interface ResumenGuardado extends ResultadoRecolectada {
  agradecimiento: MensajeListo;
  textoCantidades: string;
  proximaTexto: string | null;
}

export async function guardarRecolectada(d: { recoleccionId: number; items: { materialId: number; cantidad: number; estadoMaterial: string }[]; medioPago: string; fotoUrl: string | null; entregadoPor: string; materialListo: boolean }): Promise<Resultado<ResumenGuardado>> {
  return ejecutar(async () => {
    const u = await requerirUsuario("operacion");
    if (d.items.some((i) => !Number.isFinite(i.cantidad) || i.cantidad < 0)) throw new ErrorUsuario("Revisa las cantidades: deben ser números.");
    const res = await db.$transaction(async (tx) => {
      const ctx = await cargarContexto(tx);
      return marcarRecolectada(tx, ctx, d, u);
    }, { timeout: 20000 });
    const materiales = await db.material.findMany();
    const partes = res.items.map((i) => { const m = materiales.find((x) => x.id === i.materialId)!; return `${cantidad(i.cantidad, m.unidad)} de ${m.nombre.toLowerCase()}`; });
    const textoCantidades = partes.length > 1 ? `${partes.slice(0, -1).join(", ")} y ${partes[partes.length - 1]}` : partes[0];
    const agradecimiento = await prepararMensaje("agradecimiento", res.clienteId, {
      materialIds: res.items.map((i) => i.materialId), cantidad: textoCantidades, puntos: res.puntos, saldo_puntos: res.saldoPuntos,
      agua_protegida: numero(res.agua, 0), proxima_fecha: res.proximaFecha ? fechaLarga(res.proximaFecha, false) : "por confirmar",
    });
    if (res.puntos === 0) agradecimiento.texto = agradecimiento.texto.replace(/ Ganaste 0 puntos \(saldo: \d+\)\./, "");
    notificar({ rol: "ADMIN", excepto: u.id }, { titulo: "✅ Recolectado", cuerpo: `${u.nombre.split(" ")[0]} recogió ${textoCantidades}.`, url: `/recolecciones/${d.recoleccionId}` });
    if (res.agua === 0) agradecimiento.texto = agradecimiento.texto.replace(/ Con esto protegiste aprox\. 0 litros de agua\./, " ¡Gracias por reciclar!");
    agradecimiento.enlace = `https://wa.me/${res.whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(agradecimiento.texto)}`;
    revalidar();
    revalidatePath("/inventario");
    revalidatePath("/dinero", "layout");
    return { datos: { ...res, agradecimiento, textoCantidades, proximaTexto: res.proximaFecha ? fechaLarga(res.proximaFecha, false) : null } };
  });
}

export async function guardarNoSePudo(d: { recoleccionId: number; motivo: string }): Promise<Resultado> {
  return ejecutar(async () => {
    const u = await requerirUsuario("operacion");
    if (!d.motivo.trim()) throw new ErrorUsuario("Elige el motivo.");
    await db.$transaction((tx) => marcarNoSePudo(tx, d, u));
    const rec = await db.recoleccion.findUnique({ where: { id: d.recoleccionId }, include: { cliente: true } });
    notificar({ rol: "ADMIN", excepto: u.id }, { titulo: "⚠️ No se pudo recoger", cuerpo: `${rec?.cliente.nombre ?? "Parada"}: ${d.motivo}`, url: `/recolecciones/${d.recoleccionId}`, importante: true });
    revalidar();
    return { mensaje: "Quedó registrado que no se pudo recoger." };
  });
}

/** Reprograma una recolección que no se pudo: la deja programada en la nueva fecha. */
export async function reprogramar(d: { recoleccionId: number; fecha: string; franja: string }): Promise<Resultado<{ mensaje: MensajeListo }>> {
  return ejecutar(async () => {
    const u = await requerirUsuario("operacion");
    const r = await db.recoleccion.findUniqueOrThrow({ where: { id: d.recoleccionId }, include: { items: true } });
    if (d.fecha < hoy()) throw new ErrorUsuario("La nueva fecha no puede ser en el pasado.");
    await db.$transaction((tx) => programarRecoleccion(tx, { recoleccionId: r.id, fecha: d.fecha, franja: d.franja, operarioId: r.operarioId, vehiculoId: r.vehiculoId }, u));
    revalidar();
    const mensaje = await prepararMensaje("reprogramacion", r.clienteId, { materialIds: r.items.map((i) => i.materialId), fecha: d.fecha, franja: d.franja, codigo: r.codigo });
    return { mensaje: `Reprogramada para el ${fechaLarga(d.fecha, false)}.`, datos: { mensaje } };
  });
}

export async function cancelarRecoleccion(d: { recoleccionId: number; motivo: string }): Promise<Resultado> {
  return ejecutar(async () => {
    const u = await requerirUsuario("administrar");
    await db.$transaction((tx) => anularRecoleccion(tx, d, u), { timeout: 20000 });
    revalidar();
    revalidatePath("/inventario");
    revalidatePath("/dinero", "layout");
    return { mensaje: "Recolección cancelada. Se revirtió lo que había generado." };
  });
}

export async function pagarAlCliente(d: { recoleccionId: number; medioPago: string }): Promise<Resultado> {
  return ejecutar(async () => {
    const u = await requerirUsuario("administrar");
    await db.$transaction((tx) => pagarPendiente(tx, { ...d, fecha: hoy() }, u));
    revalidar();
    revalidatePath("/dinero", "layout");
    return { mensaje: "Pago registrado. Salió del dinero de la cuenta elegida." };
  });
}

export async function mensajeConfirmacion(recoleccionId: number): Promise<Resultado<{ mensaje: MensajeListo }>> {
  return ejecutar(async () => {
    await requerirUsuario("operacion");
    const r = await db.recoleccion.findUniqueOrThrow({ where: { id: recoleccionId }, include: { items: true } });
    const mensaje = await prepararMensaje("confirmacion", r.clienteId, { materialIds: r.items.map((i) => i.materialId), fecha: r.fechaProgramada, franja: r.franja, codigo: r.codigo });
    return { datos: { mensaje } };
  });
}
