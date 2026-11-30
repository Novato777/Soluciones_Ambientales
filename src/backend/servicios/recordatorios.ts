// Semáforo de recordatorios (sección 16.2) y cálculo de la próxima fecha (16.1).
import type { Tono } from "../constantes";
import { diferenciaDias, siguienteHabil, sumarDias, type ReglasDias } from "../fechas";

export interface Semaforo {
  tono: Tono;
  texto: string;
  /** true cuando ya toca enviar el aviso (hoy o vencido). */
  tocaAvisar: boolean;
  orden: number;
}

export function semaforo(proximaFecha: string, diasAviso: number, hoyF: string): Semaforo {
  const faltan = diferenciaDias(hoyF, proximaFecha);
  if (faltan < 0) {
    const n = -faltan;
    return { tono: "peligro", texto: `Vencido hace ${n} ${n === 1 ? "día" : "días"}`, tocaAvisar: true, orden: faltan };
  }
  if (faltan <= diasAviso) {
    const visita = faltan === 0 ? "visita hoy" : faltan === 1 ? "visita mañana" : `visita en ${faltan} días`;
    return { tono: "aviso", texto: `Toca recordar HOY (${visita})`, tocaAvisar: true, orden: faltan };
  }
  if (faltan <= 7) return { tono: "acento", texto: `Faltan ${faltan} días`, tocaAvisar: false, orden: faltan };
  return { tono: "exito", texto: `Faltan ${faltan} días`, tocaAvisar: false, orden: faltan };
}

/** próxima fecha = fecha de recolección + frecuencia, movida al siguiente día hábil. */
export function proximaFecha(fechaRecoleccion: string, frecuenciaDias: number, reglas: ReglasDias): string {
  return siguienteHabil(sumarDias(fechaRecoleccion, frecuenciaDias), reglas);
}
