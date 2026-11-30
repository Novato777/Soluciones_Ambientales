import { describe, expect, it } from "vitest";
import { ordenarRuta, distanciaRecorrido, resumirRuta, enlacesGoogleMaps } from "./ruta";
import { instruccion, iconoGiro, textoDistancia, distanciaALinea, metros, type PasoOsrm } from "../../shared/navegacion";

const base = { lat: 4.8133, lng: -75.6961 };
// Paradas en línea hacia el norte: la más cercana primero, la más lejana al final.
const enLinea = [
  { id: 3, lat: 4.86, lng: -75.6961 },
  { id: 1, lat: 4.82, lng: -75.6961 },
  { id: 4, lat: 4.88, lng: -75.6961 },
  { id: 2, lat: 4.84, lng: -75.6961 },
];

describe("ruta desde la ubicación del conductor", () => {
  it("sin volver a la base: va de la más cercana a la más lejana", () => {
    const orden = ordenarRuta(base, enLinea, 1.3, null);
    expect(orden.map((p) => p.id)).toEqual([1, 2, 3, 4]);
  });
  it("terminar en la última parada recorre menos que volver a la base", () => {
    const orden = ordenarRuta(base, enLinea, 1.3, null);
    expect(distanciaRecorrido(base, orden, 1.3, false)).toBeLessThan(distanciaRecorrido(base, orden, 1.3, true));
  });
  it("sale desde donde está el conductor (no desde la base)", () => {
    const conductor = { lat: 4.885, lng: -75.6961 }; // está al norte, junto a la parada 4
    const orden = ordenarRuta(conductor, enLinea, 1.3, null);
    expect(orden[0].id).toBe(4);
  });
  it("resumen sin regreso: menos km y tiempo", () => {
    const con = resumirRuta({ base, paradas: enLinea, kmPorGalon: 30, precioGalon: 16000 });
    const sin = resumirRuta({ base, paradas: enLinea, kmPorGalon: 30, precioGalon: 16000, fin: null });
    expect(sin.km).toBeLessThan(con.km);
    expect(sin.minutos).toBeLessThan(con.minutos);
  });
  it("Google Maps sin origen usa 'Mi ubicación'", () => {
    const [url] = enlacesGoogleMaps(null, enLinea.slice(0, 2));
    expect(url).not.toContain("origin=");
    expect(url).toContain("destination=");
  });
});

const paso = (type: string, modifier?: string, name = "Calle 19", exit?: number): PasoOsrm => ({ distance: 100, duration: 20, name, maneuver: { type, modifier, exit, location: [-75.69, 4.81] } });

describe("instrucciones de navegación en español", () => {
  it("giros", () => {
    expect(instruccion(paso("turn", "left"))).toBe("Gira a la izquierda hacia Calle 19");
    expect(instruccion(paso("turn", "right", ""))).toBe("Gira a la derecha");
    expect(instruccion(paso("turn", "uturn"))).toBe("Haz un retorno en U");
  });
  it("glorietas, salida y llegada", () => {
    expect(instruccion(paso("roundabout", undefined, "Avenida 30 de Agosto", 2))).toBe("En la glorieta toma la 2.ª salida hacia Avenida 30 de Agosto");
    expect(instruccion(paso("depart", undefined, "Carrera 7"))).toBe("Arranca por Carrera 7");
    expect(instruccion(paso("arrive"))).toBe("Llegaste a la parada");
  });
  it("íconos", () => {
    expect(iconoGiro(paso("turn", "sharp right"))).toBe("derecha");
    expect(iconoGiro(paso("rotary"))).toBe("glorieta");
    expect(iconoGiro(paso("continue", "straight"))).toBe("derecho");
  });
  it("distancias legibles", () => {
    expect(textoDistancia(20)).toBe("ahora");
    expect(textoDistancia(347)).toBe("350 m");
    expect(textoDistancia(1240)).toBe("1,2 km");
  });
  it("detecta si el vehículo se salió de la ruta", () => {
    const linea: [number, number][] = [[4.81, -75.7], [4.82, -75.7]];
    expect(distanciaALinea({ lat: 4.815, lng: -75.7 }, linea)).toBeLessThan(1);
    const lejos = distanciaALinea({ lat: 4.815, lng: -75.699 }, linea);
    expect(lejos).toBeGreaterThan(100);
    expect(lejos).toBeLessThan(120);
    expect(metros({ lat: 4.81, lng: -75.7 }, { lat: 4.82, lng: -75.7 })).toBeGreaterThan(1100);
  });
});
