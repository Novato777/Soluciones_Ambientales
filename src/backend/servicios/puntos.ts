// Puntos Verdes: cálculo de puntos, niveles e impacto ambiental.

export interface Nivel {
  nombre: string;
  desde: number;
}

export const NIVELES_DEFECTO: Nivel[] = [
  { nombre: "Semilla", desde: 0 },
  { nombre: "Brote", desde: 100 },
  { nombre: "Árbol", desde: 500 },
  { nombre: "Bosque", desde: 1500 },
];

export function leerNiveles(json: string | null | undefined): Nivel[] {
  try {
    const n = JSON.parse(json || "");
    if (Array.isArray(n) && n.length) return [...n].sort((a, b) => a.desde - b.desde);
  } catch {}
  return NIVELES_DEFECTO;
}

/** El nivel se calcula con los puntos ganados en total (no baja al canjear). */
export function nivelDe(puntosGanados: number, niveles: Nivel[]): { actual: Nivel; siguiente: Nivel | null; faltan: number } {
  let actual = niveles[0];
  let siguiente: Nivel | null = null;
  for (let i = 0; i < niveles.length; i++) {
    if (puntosGanados >= niveles[i].desde) {
      actual = niveles[i];
      siguiente = niveles[i + 1] ?? null;
    }
  }
  return { actual, siguiente, faltan: siguiente ? siguiente.desde - puntosGanados : 0 };
}

export function calcularPuntos(items: { materialId: number; cantidad: number }[], materiales: { id: number; puntosPorUnidad: number }[]): number {
  let total = 0;
  for (const it of items) {
    const m = materiales.find((x) => x.id === it.materialId);
    if (m && it.cantidad > 0) total += it.cantidad * m.puntosPorUnidad;
  }
  return Math.floor(total + 1e-9);
}

export function impacto(items: { materialId: number; cantidad: number }[], materiales: { id: number; factorAgua: number; factorCO2: number }[]) {
  let agua = 0;
  let co2 = 0;
  for (const it of items) {
    const m = materiales.find((x) => x.id === it.materialId);
    if (!m) continue;
    agua += it.cantidad * m.factorAgua;
    co2 += it.cantidad * m.factorCO2;
  }
  return { agua: Math.round(agua), co2: Math.round(co2) };
}

const ALFABETO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function codigoAleatorio(largo: number, rnd: () => number = Math.random): string {
  let s = "";
  for (let i = 0; i < largo; i++) s += ALFABETO[Math.floor(rnd() * ALFABETO.length)];
  return s;
}
