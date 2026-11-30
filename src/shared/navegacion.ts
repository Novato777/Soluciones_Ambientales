// Ayudas para la navegación en vivo del conductor (sin dependencias, se prueban aparte).
// Las instrucciones vienen de OSRM (servicio gratuito de rutas por calles) y aquí se pasan a español sencillo.

export interface PuntoNav {
  lat: number;
  lng: number;
}

export interface PasoOsrm {
  distance: number; // metros del paso
  duration: number; // segundos
  name: string; // nombre de la calle
  maneuver: { type: string; modifier?: string; exit?: number; location: [number, number] }; // [lng, lat]
}

const R = 6371000;
const rad = (x: number) => (x * Math.PI) / 180;

/** Distancia en metros entre dos puntos. */
export function metros(a: PuntoNav, b: PuntoNav): number {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Distancia (m) de un punto a un segmento, con proyección plana local (suficiente para pocos km). */
function aSegmento(p: PuntoNav, a: PuntoNav, b: PuntoNav): number {
  const k = Math.cos(rad(p.lat));
  const ax = (a.lng - p.lng) * k, ay = a.lat - p.lat;
  const bx = (b.lng - p.lng) * k, by = b.lat - p.lat;
  const dx = bx - ax, dy = by - ay;
  const largo = dx * dx + dy * dy;
  const t = largo ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / largo)) : 0;
  const x = ax + t * dx, y = ay + t * dy;
  return Math.sqrt(x * x + y * y) * (Math.PI / 180) * R;
}

/** Qué tan lejos (m) está el vehículo de la línea de la ruta. Sirve para saber si se desvió. */
export function distanciaALinea(p: PuntoNav, linea: [number, number][]): number {
  if (linea.length === 0) return Infinity;
  if (linea.length === 1) return metros(p, { lat: linea[0][0], lng: linea[0][1] });
  let min = Infinity;
  for (let i = 0; i < linea.length - 1; i++) {
    const d = aSegmento(p, { lat: linea[i][0], lng: linea[i][1] }, { lat: linea[i + 1][0], lng: linea[i + 1][1] });
    if (d < min) min = d;
  }
  return min;
}

/** "350 m", "1,2 km". */
export function textoDistancia(m: number): string {
  if (!Number.isFinite(m)) return "—";
  if (m < 50) return "ahora";
  if (m < 1000) return `${Math.round(m / 10) * 10} m`;
  return `${(m / 1000).toFixed(m < 10000 ? 1 : 0).replace(".", ",")} km`;
}

/** "5 min", "1 h 10 min". */
export function textoMinutos(seg: number): string {
  const min = Math.max(1, Math.round(seg / 60));
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`;
}

const LADO: Record<string, string> = {
  left: "a la izquierda",
  right: "a la derecha",
  "slight left": "levemente a la izquierda",
  "slight right": "levemente a la derecha",
  "sharp left": "fuerte a la izquierda",
  "sharp right": "fuerte a la derecha",
  straight: "derecho",
  uturn: "en U",
};

/** Ícono a mostrar para la maniobra (clave que traduce la pantalla). */
export type IconoGiro = "izquierda" | "derecha" | "leve-izquierda" | "leve-derecha" | "derecho" | "retorno" | "glorieta" | "llegada" | "salida";

export function iconoGiro(paso: PasoOsrm): IconoGiro {
  const { type, modifier } = paso.maneuver;
  if (type === "arrive") return "llegada";
  if (type === "depart") return "salida";
  if (type === "roundabout" || type === "rotary" || type === "roundabout turn") return "glorieta";
  switch (modifier) {
    case "left":
    case "sharp left":
      return "izquierda";
    case "right":
    case "sharp right":
      return "derecha";
    case "slight left":
      return "leve-izquierda";
    case "slight right":
      return "leve-derecha";
    case "uturn":
      return "retorno";
    default:
      return "derecho";
  }
}

/** Instrucción corta en español, como la diría un copiloto. */
export function instruccion(paso: PasoOsrm): string {
  const { type, modifier, exit } = paso.maneuver;
  const calle = paso.name ? ` por ${paso.name}` : "";
  const hacia = paso.name ? ` hacia ${paso.name}` : "";
  const lado = modifier ? LADO[modifier] ?? "" : "";
  switch (type) {
    case "depart":
      return `Arranca${calle}`;
    case "arrive":
      return "Llegaste a la parada";
    case "roundabout":
    case "rotary":
    case "roundabout turn":
      return exit ? `En la glorieta toma la ${exit}.ª salida${hacia}` : `Entra a la glorieta${hacia}`;
    case "exit roundabout":
    case "exit rotary":
      return `Sal de la glorieta${hacia}`;
    case "merge":
      return `Incorpórate ${lado}${hacia}`.replace(/\s+/g, " ");
    case "on ramp":
      return `Toma la entrada ${lado}${hacia}`.replace(/\s+/g, " ");
    case "off ramp":
      return `Toma la salida ${lado}${hacia}`.replace(/\s+/g, " ");
    case "fork":
      return `En la bifurcación sigue ${lado}${hacia}`.replace(/\s+/g, " ");
    case "end of road":
      return `Al final de la vía gira ${lado}${hacia}`.replace(/\s+/g, " ");
    case "continue":
    case "new name":
      return modifier === "uturn" ? "Haz un retorno en U" : modifier && modifier !== "straight" ? `Sigue ${lado}${hacia}` : `Sigue derecho${calle}`;
    case "turn":
    default:
      if (modifier === "uturn") return "Haz un retorno en U";
      if (!modifier || modifier === "straight") return `Sigue derecho${calle}`;
      return `Gira ${lado}${hacia}`;
  }
}
