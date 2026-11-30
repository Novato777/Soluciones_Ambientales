// Orden de la ruta del día (sección 13.3): vecino más cercano + mejora 2-opt,
// respetando franjas (primero mañana, luego tarde). Sin servicios pagos.

export interface Punto {
  lat: number;
  lng: number;
}

export interface Parada extends Punto {
  id: number;
  franja?: string | null; // MANANA | TARDE
}

const R = 6371; // radio de la Tierra en km

export function haversine(a: Punto, b: Punto): number {
  const rad = (x: number) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Distancia por calle aproximada (línea recta x factor de calle). */
export function distanciaCalle(a: Punto, b: Punto, factor = 1.3): number {
  return haversine(a, b) * factor;
}

/** Km de recorrer las paradas en orden, saliendo de la base (y volviendo si se indica). */
export function distanciaRecorrido(base: Punto, paradas: Punto[], factor = 1.3, volver: boolean | Punto = true): number {
  let total = 0;
  let prev = base;
  for (const p of paradas) {
    total += distanciaCalle(prev, p, factor);
    prev = p;
  }
  if (volver && paradas.length) total += distanciaCalle(prev, volver === true ? base : volver, factor);
  return total;
}

function vecinoMasCercano<T extends Punto>(inicio: Punto, puntos: T[], factor: number): T[] {
  const pendientes = [...puntos];
  const orden: T[] = [];
  let actual: Punto = inicio;
  while (pendientes.length) {
    let mejor = 0;
    let mejorD = Infinity;
    pendientes.forEach((p, i) => {
      const d = distanciaCalle(actual, p, factor);
      if (d < mejorD) {
        mejorD = d;
        mejor = i;
      }
    });
    const [p] = pendientes.splice(mejor, 1);
    orden.push(p);
    actual = p;
  }
  return orden;
}

/** Mejora 2-opt de un tramo con extremos fijos (inicio y, si aplica, fin). */
function dosOpt<T extends Punto>(inicio: Punto, ruta: T[], fin: Punto | null, factor: number): T[] {
  let r = [...ruta];
  const largo = (x: T[]) =>
    distanciaRecorrido(inicio, x, factor, false) + (fin && x.length ? distanciaCalle(x[x.length - 1], fin, factor) : 0);
  let mejor = largo(r);
  let mejoro = true;
  for (let vueltas = 0; mejoro && vueltas < 50; vueltas++) {
    mejoro = false;
    for (let i = 0; i < r.length - 1; i++) {
      for (let k = i + 1; k < r.length; k++) {
        const prueba = [...r.slice(0, i), ...r.slice(i, k + 1).reverse(), ...r.slice(k + 1)];
        const d = largo(prueba);
        if (d + 1e-9 < mejor) {
          r = prueba;
          mejor = d;
          mejoro = true;
        }
      }
    }
  }
  return r;
}

/**
 * Ordena las paradas para recorrer menos km. Primero las de la mañana (o sin franja),
 * luego las de la tarde. Sale de `inicio` (la base o donde está el conductor) y termina
 * en `fin` (la base). Si `fin` es null la ruta termina en la última parada: así el
 * recorrido va del punto más cercano al más lejano sin devolverse.
 */
export function ordenarRuta<T extends Parada>(inicio: Punto, paradas: T[], factor = 1.3, fin: Punto | null = inicio): T[] {
  const manana = paradas.filter((p) => p.franja !== "TARDE");
  const tarde = paradas.filter((p) => p.franja === "TARDE");
  const primera = dosOpt(inicio, vecinoMasCercano(inicio, manana, factor), tarde.length ? null : fin, factor);
  const desde = primera.length ? primera[primera.length - 1] : inicio;
  const segunda = dosOpt(desde, vecinoMasCercano(desde, tarde, factor), fin, factor);
  return [...primera, ...segunda];
}

export interface ResumenRuta {
  km: number;
  minutos: number;
  galones: number;
  costoCombustible: number;
  llegadas: number[]; // minuto del día en que llega a cada parada
}

/**
 * Tiempo estimado: velocidad promedio urbana + minutos por parada.
 * Si una parada de la tarde se alcanza antes de las 2 p. m., se espera.
 */
export function resumirRuta(params: {
  base: Punto;
  paradas: Parada[];
  factor?: number;
  kmPorGalon: number;
  precioGalon: number;
  salidaMin?: number;
  velocidadKmH?: number;
  minutosPorParada?: number;
  /** A dónde vuelve al final: por defecto a `base`; null = termina en la última parada. */
  fin?: Punto | null;
}): ResumenRuta {
  const factor = params.factor ?? 1.3;
  const vel = params.velocidadKmH ?? 25;
  const porParada = params.minutosPorParada ?? 12;
  let t = params.salidaMin ?? 7 * 60 + 30;
  let prev: Punto = params.base;
  const llegadas: number[] = [];
  for (const p of params.paradas) {
    t += (distanciaCalle(prev, p, factor) / vel) * 60;
    if (p.franja === "TARDE" && t < 14 * 60) t = 14 * 60;
    llegadas.push(Math.round(t));
    t += porParada;
    prev = p;
  }
  const fin = params.fin === undefined ? params.base : params.fin;
  const km = Math.round(distanciaRecorrido(params.base, params.paradas, factor, fin ?? false) * 10) / 10;
  if (params.paradas.length && fin) t += (distanciaCalle(prev, fin, factor) / vel) * 60;
  const galones = params.kmPorGalon > 0 ? km / params.kmPorGalon : 0;
  return {
    km,
    minutos: Math.round(t - (params.salidaMin ?? 7 * 60 + 30)),
    galones: Math.round(galones * 10) / 10,
    costoCombustible: Math.round(galones * params.precioGalon),
    llegadas,
  };
}

/**
 * Enlaces de Google Maps divididos en tramos (Google admite pocas paradas intermedias).
 * Con `base` null el origen es "Mi ubicación" (Google usa el GPS del celular).
 */
export function enlacesGoogleMaps(base: Punto | null, paradas: Punto[], maxIntermedias = 8): string[] {
  if (!paradas.length) return [];
  const f = (p: Punto) => `${p.lat.toFixed(6)},${p.lng.toFixed(6)}`;
  const tramos: string[] = [];
  let origen = base;
  for (let i = 0; i < paradas.length; i += maxIntermedias + 1) {
    const grupo = paradas.slice(i, i + maxIntermedias + 1);
    const destino = grupo[grupo.length - 1];
    const intermedias = grupo.slice(0, -1);
    let url = `https://www.google.com/maps/dir/?api=1${origen ? `&origin=${f(origen)}` : ""}&destination=${f(destino)}&travelmode=driving`;
    if (intermedias.length) url += `&waypoints=${encodeURIComponent(intermedias.map(f).join("|"))}`;
    tramos.push(url);
    origen = destino;
  }
  return tramos;
}

export function enlaceWaze(p: Punto): string {
  return `https://waze.com/ul?ll=${p.lat},${p.lng}&navigate=yes`;
}

export function enlaceComoLlegar(p: Punto): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}&travelmode=driving`;
}
