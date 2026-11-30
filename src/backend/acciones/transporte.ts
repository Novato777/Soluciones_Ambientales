"use server";
import { revalidatePath } from "next/cache";
import { db, type Tx } from "../db";
import { requerirUsuario } from "../sesion";
import { registrarHistorial } from "../historial";
import { categoriaId, cuentaPorMedio, ErrorUsuario } from "../operaciones/base";
import { TIPOS_GASTO_CAMINO } from "../constantes";
import { hoy } from "../fechas";
import { dinero } from "../formato";
import { repartirCosto, aKg } from "../servicios/ganancia";
import { ejecutar, type Resultado } from "./resultado";
import { notificar } from "../notificaciones";
import { crearRecoleccion } from "../operaciones/recolecciones";
import { cargarContexto } from "../operaciones/base";

const revalidar = () => {
  revalidatePath("/transporte", "layout");
  revalidatePath("/dinero", "layout");
  revalidatePath("/inicio");
};

/** 21.3: costo de viaje -> "Salió dinero" enlazado al viaje. */
async function crearCosto(tx: Tx, d: { viajeId: number; tipo: string; valor: number; soporteUrl: string | null; usuario: { id: number; nombre: string }; medio?: string; fecha: string; detalle: string }) {
  const def = TIPOS_GASTO_CAMINO[d.tipo] ?? TIPOS_GASTO_CAMINO.OTRO;
  const cuentaId = await cuentaPorMedio(tx, d.medio ?? "EFECTIVO");
  const mov = await tx.movimientoDinero.create({
    data: { tipo: "SALIDA", valor: d.valor, fecha: d.fecha, categoriaId: await categoriaId(tx, def.categoria), cuentaId, descripcion: `${def.texto} · ${d.detalle}`, tercero: d.usuario.nombre, soporteUrl: d.soporteUrl, viajeId: d.viajeId, automatico: true, usuarioId: d.usuario.id },
  });
  await tx.costoViaje.create({ data: { viajeId: d.viajeId, tipo: d.tipo, valor: d.valor, soporteUrl: d.soporteUrl, movimientoDineroId: mov.id } });
}

export async function registrarGastoCamino(d: { tipo: string; valor: number; soporteUrl: string | null; medio: string }): Promise<Resultado> {
  return ejecutar(async () => {
    const u = await requerirUsuario("operacion");
    if (!TIPOS_GASTO_CAMINO[d.tipo]) throw new ErrorUsuario("Elige el tipo de gasto.");
    if (!(d.valor > 0)) throw new ErrorUsuario("Escribe el valor del gasto. Ejemplo: $ 25.000");
    if (d.valor > 5_000_000) throw new ErrorUsuario("Ese valor parece muy alto. Revísalo.");
    const H = hoy();
    await db.$transaction(async (tx) => {
      let viaje = await tx.viaje.findFirst({ where: { tipo: "RECOLECCION", fecha: H, operarioId: u.id }, orderBy: { id: "desc" } });
      if (!viaje) {
        const veh = await tx.vehiculo.findFirst({ where: { conductorId: u.id, activo: true } });
        viaje = await tx.viaje.create({ data: { tipo: "RECOLECCION", fecha: H, operarioId: u.id, vehiculoId: veh?.id ?? null, destino: "Recolecciones del día", estado: "EN_CURSO" } });
      }
      const veh = viaje.vehiculoId ? await tx.vehiculo.findUnique({ where: { id: viaje.vehiculoId } }) : null;
      await crearCosto(tx, { viajeId: viaje.id, tipo: d.tipo, valor: Math.round(d.valor), soporteUrl: d.soporteUrl, usuario: u, medio: d.medio, fecha: H, detalle: veh?.placa ?? "ruta del día" });
      await registrarHistorial(tx, u, "Registró gasto del camino", "Viaje", viaje.id, `${TIPOS_GASTO_CAMINO[d.tipo].texto}: ${dinero(d.valor)}`);
    });
    revalidar();
    return { mensaje: `Gasto de ${dinero(d.valor)} registrado. Ya aparece en Dinero.` };
  });
}

export async function agregarCostoViaje(d: { viajeId: number; tipo: string; valor: number; soporteUrl: string | null; medio: string }): Promise<Resultado> {
  return ejecutar(async () => {
    const u = await requerirUsuario("administrar");
    if (!(d.valor > 0)) throw new ErrorUsuario("Escribe el valor del costo.");
    await db.$transaction(async (tx) => {
      const v = await tx.viaje.findUniqueOrThrow({ where: { id: d.viajeId } });
      await crearCosto(tx, { ...d, valor: Math.round(d.valor), usuario: u, fecha: v.fecha, detalle: v.destino || `viaje ${v.id}` });
      await registrarHistorial(tx, u, "Agregó costo a viaje", "Viaje", v.id, `${d.tipo}: ${dinero(d.valor)}`);
    });
    revalidar();
    return { mensaje: "Costo agregado. Ya aparece en Dinero como gasto de transporte." };
  });
}

export async function cerrarViaje(d: { viajeId: number; kmReales: number | null }): Promise<Resultado> {
  return ejecutar(async () => {
    const u = await requerirUsuario("operacion");
    await db.viaje.update({ where: { id: d.viajeId }, data: { estado: "TERMINADA", kmReales: d.kmReales } });
    await registrarHistorial(db, u, "Cerró viaje", "Viaje", d.viajeId);
    revalidar();
    return { mensaje: "Viaje cerrado." };
  });
}

/** 13.2: guarda la ruta del día y la asigna al operario (le aparece en el celular). */
/**
 * El conductor termina su ruta de hoy a mano (cuando llega a la base o al destino final).
 * Hasta que no la termina, la navegación sigue abierta con el regreso a la base.
 */
export async function terminarMiRuta(): Promise<Resultado> {
  return ejecutar(async () => {
    const u = await requerirUsuario("operacion");
    const H = hoy();
    const abiertos = await db.viaje.findMany({ where: { tipo: "RECOLECCION", fecha: H, operarioId: u.id, estado: { not: "TERMINADA" } }, select: { id: true } });
    if (abiertos.length) {
      await db.viaje.updateMany({ where: { id: { in: abiertos.map((v) => v.id) } }, data: { estado: "TERMINADA" } });
    } else {
      // Paradas programadas sin ruta guardada: se deja constancia con un viaje ya terminado.
      await db.viaje.create({ data: { tipo: "RECOLECCION", fecha: H, operarioId: u.id, destino: "Recolecciones del día", estado: "TERMINADA" } });
    }
    await registrarHistorial(db, u, "Terminó la ruta del día", "Usuario", u.id);
    notificar({ rol: "ADMIN" }, { titulo: "🏁 Ruta terminada", cuerpo: `${u.nombre} terminó la ruta de hoy.`, url: "/mapa?vista=rutas", etiqueta: `ruta-fin-${u.id}` });
    revalidar();
    return { mensaje: "Ruta terminada. ¡Buen trabajo!" };
  });
}

export async function guardarRuta(d: {
  fecha: string; vehiculoId: number; operarioId: number; paradas: number[]; km: number; kmOrdenOriginal: number; minutos: number; galones: number; costo: number; horaSalida: string;
  inicio?: { lat: number; lng: number } | null; terminaEnBase?: boolean;
}): Promise<Resultado<{ viajeId: number }>> {
  return ejecutar(async () => {
    const u = await requerirUsuario("administrar");
    if (!d.paradas.length) throw new ErrorUsuario("Elige al menos una parada para la ruta.");
    if (!d.operarioId) throw new ErrorUsuario("Elige el operario que va a hacer la ruta.");
    const viajeId = await db.$transaction(async (tx) => {
      const existente = await tx.viaje.findFirst({ where: { tipo: "RECOLECCION", fecha: d.fecha, vehiculoId: d.vehiculoId, estado: { not: "TERMINADA" } } });
      const datos = { tipo: "RECOLECCION", fecha: d.fecha, vehiculoId: d.vehiculoId, operarioId: d.operarioId, destino: `Ruta de recolección (${d.paradas.length} paradas)`, kmEstimados: d.km, kmOrdenOriginal: d.kmOrdenOriginal, minutosEstimados: d.minutos, galonesEstimados: d.galones, combustibleEstimado: d.costo, horaSalida: d.horaSalida, estado: "PLANEADA",
        inicioLat: d.inicio?.lat ?? null, inicioLng: d.inicio?.lng ?? null, terminaEnBase: d.terminaEnBase ?? true };
      const v = existente ? await tx.viaje.update({ where: { id: existente.id }, data: datos }) : await tx.viaje.create({ data: datos });
      // Quita de esta ruta las paradas que ya no están (las ya recolectadas conservan su costo de transporte)
      await tx.recoleccion.updateMany({ where: { rutaId: v.id, id: { notIn: d.paradas }, estado: { not: "RECOLECTADA" } }, data: { rutaId: null, ordenEnRuta: null, transporteEstimado: 0 } });
      const recs = await tx.recoleccion.findMany({ where: { id: { in: d.paradas } }, include: { items: true } });
      const materiales = await tx.material.findMany();
      const pesos = d.paradas.map((id) => {
        const r = recs.find((x) => x.id === id)!;
        return r.items.reduce((a, i) => a + aKg(i.cantidadEstimada, materiales.find((m) => m.id === i.materialId)!), 0);
      });
      const partes = repartirCosto(d.costo, pesos);
      for (const [i, id] of d.paradas.entries()) {
        const r = recs.find((x) => x.id === id);
        if (!r || ["RECOLECTADA", "CANCELADA"].includes(r.estado)) continue;
        await tx.recoleccion.update({
          where: { id },
          data: { rutaId: v.id, ordenEnRuta: i + 1, operarioId: d.operarioId, vehiculoId: d.vehiculoId, fechaProgramada: d.fecha, estado: r.estado === "NUEVA" ? "PROGRAMADA" : r.estado, transporteEstimado: partes[i] },
        });
      }
      await registrarHistorial(tx, u, "Guardó ruta del día", "Viaje", v.id, `${d.paradas.length} paradas, ${d.km} km`);
      return v.id;
    });
    revalidar();
    revalidatePath("/recolecciones", "layout");
    revalidatePath("/ruta");
    if (d.operarioId !== u.id) {
      notificar({ usuarioId: d.operarioId }, { titulo: "🚚 Tienes ruta nueva", cuerpo: `${d.paradas.length} paradas · ${d.km} km. Toca para empezar a navegar.`, url: d.fecha === hoy() ? "/ruta" : "/inicio", etiqueta: "ruta", importante: true });
    }
    return { mensaje: "Ruta enviada. Ya le aparece al conductor en su celular.", datos: { viajeId } };
  });
}

/** Agrega un cliente como parada de la ruta: crea su recolección programada para ese día. */
export async function agregarParadaRuta(d: { clienteId: number; fecha: string; operarioId: number | null; vehiculoId: number | null }): Promise<Resultado<{ id: number }>> {
  return ejecutar(async () => {
    const u = await requerirUsuario("administrar");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.fecha) || d.fecha < hoy()) throw new ErrorUsuario("Elige hoy o un día futuro.");
    const yaEsta = await db.recoleccion.findFirst({ where: { clienteId: d.clienteId, fechaProgramada: d.fecha, estado: { in: ["PROGRAMADA", "EN_CAMINO"] } } });
    if (yaEsta) return { mensaje: "Ese cliente ya tenía recolección ese día: quedó en la ruta.", datos: { id: yaEsta.id } };
    const c = await db.cliente.findUniqueOrThrow({ where: { id: d.clienteId }, include: { materiales: true } });
    const items = c.materiales.map((m) => ({ materialId: m.materialId, cantidad: m.cantidadHabitual > 0 ? m.cantidadHabitual : 1 }));
    if (!items.length) throw new ErrorUsuario("Ese cliente no tiene materiales. Edítalo y agrega lo que entrega.");
    const r = await db.$transaction(async (tx) => {
      const ctx = await cargarContexto(tx);
      return crearRecoleccion(tx, ctx, { clienteId: c.id, origen: "MANUAL", items, fechaSolicitada: d.fecha, fechaProgramada: d.fecha, operarioId: d.operarioId, vehiculoId: d.vehiculoId }, u);
    });
    revalidatePath("/recolecciones", "layout");
    revalidatePath("/mapa/ruta");
    return { mensaje: `${c.nombre} agregado a la ruta.`, datos: { id: r.id } };
  });
}
