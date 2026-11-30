// Arma los mensajes de WhatsApp con las plantillas (solo servidor).
import "server-only";
import { db } from "./db";
import { obtenerEmpresa, urlBase } from "./datos";
import { renderPlantilla } from "./servicios/plantillas";
import { servicioDeMensajes } from "./servicios/mensajes";
import { diferenciaDias, fechaLarga, hoy, nombreDia } from "./fechas";
import { FRANJAS } from "./constantes";
import { numero } from "./formato";

export interface MensajeListo {
  telefono: string;
  texto: string;
  enlace: string;
  plantilla: string;
  clienteId: number;
}

function listaNombres(nombres: string[]): string {
  const n = nombres.map((x) => x.toLowerCase());
  return n.length <= 1 ? (n[0] ?? "material") : `${n.slice(0, -1).join(", ")} y ${n[n.length - 1]}`;
}

/** Texto del día: "MAÑANA martes" / "HOY" / "el jueves". */
export function textoDia(fecha: string): string {
  const d = diferenciaDias(hoy(), fecha);
  if (d === 0) return "HOY";
  if (d === 1) return `MAÑANA ${nombreDia(fecha)}`;
  return `el ${nombreDia(fecha)}`;
}

export async function prepararMensaje(
  plantilla: string,
  clienteId: number,
  vars: { materialIds?: number[]; fecha?: string | null; franja?: string | null; [clave: string]: string | number | number[] | null | undefined } = {},
): Promise<MensajeListo> {
  const [empresa, cliente, p, materiales] = await Promise.all([
    obtenerEmpresa(),
    db.cliente.findUniqueOrThrow({ where: { id: clienteId } }),
    db.plantillaMensaje.findUnique({ where: { clave: plantilla } }),
    db.material.findMany(),
  ]);
  const base = await urlBase();
  const nombres = (vars.materialIds ?? []).map((id) => materiales.find((m) => m.id === id)?.nombre ?? "").filter(Boolean);
  const fecha = vars.fecha ?? null;
  const { materialIds: _m, fecha: _f, franja, ...resto } = vars;
  const datos: Record<string, string | number> = {
    cliente: cliente.nombre,
    empresa: empresa.nombre,
    material: listaNombres(nombres),
    // "26 de noviembre" (el día de la semana va en {{dia}}: "MAÑANA martes", "el jueves")
    fecha: fecha ? fechaLarga(fecha, false).replace(/^\S+ /, "") : "",
    dia: fecha ? textoDia(fecha) : "",
    franja: franja ? FRANJAS[franja]?.corto ?? "" : "",
    ...(Object.fromEntries(Object.entries(resto).filter(([, v]) => typeof v === "string" || typeof v === "number")) as Record<string, string | number>),
  };
  if (typeof datos.codigo === "string") datos.enlace_seguimiento ??= `${base}/seguimiento/${datos.codigo}`;
  let texto = renderPlantilla(p?.texto ?? "Hola, {{cliente}}. Te saluda {{empresa}}.", datos);
  texto = texto.replace(/\s{2,}/g, " ").replace(/ ([.,])/g, "$1").trim();
  const envio = servicioDeMensajes.preparar({ telefono: cliente.whatsapp, texto });
  return { telefono: cliente.whatsapp, texto, enlace: envio.enlace ?? "", plantilla, clienteId };
}

export function cantidadTexto(n: number, unidad: string) {
  return `${numero(n)} ${unidad === "litros" && n === 1 ? "litro" : unidad}`;
}
