import { describe, expect, it } from "vitest";
import { dinero, cantidad, normalizarCelular, mostrarCelular } from "../formato";
import { diferenciaDias, esFestivo, fechaLarga, fechaCorta, siguienteHabil, sumarDias, horaDeMinutos } from "../fechas";
import { calcularGananciaEstimada, repartirCosto } from "./ganancia";
import { precioPorUnidadBase, mejorPrecio, preciosVigentes } from "./precios";
import { ordenarRuta, distanciaRecorrido, haversine, enlacesGoogleMaps, resumirRuta } from "./ruta";
import { compararCompradores, costoTarifa } from "./comparador";
import { calcularPuntos, nivelDe, NIVELES_DEFECTO } from "./puntos";
import { generarConsecutivoCertificado, siguienteNumero, codigoSecuencial } from "./consecutivo";
import { semaforo, proximaFecha } from "./recordatorios";
import { renderPlantilla } from "./plantillas";
import { enlaceWhatsApp } from "./mensajes";

const aceite = { id: 1, nombre: "Aceite", unidad: "litros", factorKgPorLitro: 0.92, precioCompra: 1000 };
const carton = { id: 2, nombre: "Cartón", unidad: "kg", factorKgPorLitro: null, precioCompra: 150, prensable: true };
const d = new Date("2026-11-01T00:00:00Z");

describe("formatos colombianos", () => {
  it("dinero sin decimales con puntos de miles", () => {
    expect(dinero(1250000)).toBe("$ 1.250.000");
    expect(dinero(0)).toBe("$ 0");
  });
  it("cantidades con coma decimal", () => {
    expect(cantidad(12.5, "litros")).toBe("12,5 litros");
    expect(cantidad(320, "kg")).toBe("320 kg");
  });
  it("celulares", () => {
    expect(normalizarCelular("300 123 4567")).toBe("+573001234567");
    expect(normalizarCelular("+57 300-123-4567")).toBe("+573001234567");
    expect(normalizarCelular("12345")).toBeNull();
    expect(normalizarCelular("abc")).toBeNull();
    expect(mostrarCelular("+573001234567")).toBe("300 123 4567");
  });
});

describe("fechas", () => {
  it("formato largo y corto en español", () => {
    expect(fechaLarga("2026-11-25")).toBe("miércoles 25 de noviembre de 2026");
    expect(fechaCorta("2026-11-25")).toBe("25 nov 2026");
  });
  it("suma y diferencia de días", () => {
    expect(sumarDias("2026-12-30", 3)).toBe("2027-01-02");
    expect(diferenciaDias("2026-11-25", "2026-12-10")).toBe(15);
  });
  it("festivos de Colombia 2026", () => {
    expect(esFestivo("2026-01-01")).toBe(true);
    expect(esFestivo("2026-01-12")).toBe(true); // Reyes trasladado al lunes
    expect(esFestivo("2026-04-03")).toBe(true); // Viernes Santo
    expect(esFestivo("2026-12-08")).toBe(true);
    expect(esFestivo("2026-11-25")).toBe(false);
  });
  it("mueve al siguiente día hábil (domingo y festivo)", () => {
    const r = { diasSin: [0], usarFestivos: true };
    expect(siguienteHabil("2026-12-06", r)).toBe("2026-12-07"); // domingo -> lunes
    expect(siguienteHabil("2026-12-08", r)).toBe("2026-12-09"); // festivo -> miércoles
  });
  it("hora en formato 12 horas", () => {
    expect(horaDeMinutos(9 * 60 + 30)).toBe("9:30 a. m.");
    expect(horaDeMinutos(15 * 60)).toBe("3:00 p. m.");
  });
});

describe("precios y ganancia", () => {
  const precios = [
    { compradorId: 1, materialId: 1, estadoMaterial: "SUELTO", unidad: "litro", precio: 2500, vigenteDesde: d },
    { compradorId: 2, materialId: 1, estadoMaterial: "SUELTO", unidad: "kg", precio: 3000, vigenteDesde: d },
    { compradorId: 1, materialId: 2, estadoMaterial: "SUELTO", unidad: "kg", precio: 400, vigenteDesde: d },
    { compradorId: 1, materialId: 2, estadoMaterial: "PRENSADO", unidad: "kg", precio: 550, vigenteDesde: d },
  ];
  it("convierte precio por kilo a precio por litro", () => {
    expect(precioPorUnidadBase(3000, "kg", aceite)).toBeCloseTo(2760);
  });
  it("mejor precio vigente", () => {
    expect(mejorPrecio(aceite, "SUELTO", precios)).toBeCloseTo(2760);
    expect(mejorPrecio(carton, "PRENSADO", precios)).toBe(550);
  });
  it("solo el precio más reciente cuenta", () => {
    const v = preciosVigentes([
      { ...precios[0], precio: 2000, vigenteDesde: new Date("2026-01-01") },
      precios[0],
    ]);
    expect(v).toHaveLength(1);
    expect(v[0].precio).toBe(2500);
  });
  it("ganancia estimada = valor - pago al cliente - transporte", () => {
    const r = calcularGananciaEstimada({
      items: [{ materialId: 2, cantidad: 100 }],
      materiales: [aceite, carton],
      precios,
      pagaEnDinero: true,
      transporte: 2000,
    });
    expect(r).toEqual({ valor: 40000, pagoCliente: 15000, transporte: 2000, ganancia: 23000 });
  });
  it("reparte costos sin perder pesos", () => {
    const p = repartirCosto(10001, [1, 1, 2]);
    expect(p.reduce((a, b) => a + b, 0)).toBe(10001);
  });
});

describe("rutas", () => {
  const base = { lat: 4.8133, lng: -75.6961 };
  const paradas = [
    { id: 1, lat: 4.83, lng: -75.68 },
    { id: 2, lat: 4.79, lng: -75.72 },
    { id: 3, lat: 4.831, lng: -75.681 },
    { id: 4, lat: 4.791, lng: -75.721 },
    { id: 5, lat: 4.81, lng: -75.7, franja: "TARDE" },
  ];
  it("haversine aproximado (Pereira-Dosquebradas ~ 3 km)", () => {
    expect(haversine({ lat: 4.8133, lng: -75.6961 }, { lat: 4.8389, lng: -75.6722 })).toBeGreaterThan(3);
  });
  it("la ruta ordenada no es más larga que el orden original y respeta la tarde al final", () => {
    const orden = ordenarRuta(base, paradas);
    expect(orden).toHaveLength(5);
    expect(orden[4].id).toBe(5);
    expect(distanciaRecorrido(base, orden)).toBeLessThanOrEqual(distanciaRecorrido(base, paradas) + 1e-9);
  });
  it("25 paradas en menos de 1 segundo", () => {
    const muchas = Array.from({ length: 25 }, (_, i) => ({ id: i, lat: 4.78 + Math.sin(i) * 0.04, lng: -75.7 + Math.cos(i * 1.7) * 0.04 }));
    const t = performance.now();
    ordenarRuta(base, muchas);
    expect(performance.now() - t).toBeLessThan(1000);
  });
  it("divide Google Maps en tramos", () => {
    const muchas = Array.from({ length: 12 }, (_, i) => ({ lat: 4.8 + i / 100, lng: -75.7 }));
    expect(enlacesGoogleMaps(base, muchas)).toHaveLength(2);
  });
  it("combustible estimado", () => {
    const r = resumirRuta({ base, paradas: paradas.slice(0, 2), kmPorGalon: 10, precioGalon: 16000 });
    expect(r.galones).toBeGreaterThan(0);
    expect(r.costoCombustible).toBe(Math.round((r.km / 10) * 16000) || r.costoCombustible);
  });
});

describe("comparador de compradores", () => {
  it("el flete se come la ganancia del que más paga", () => {
    const filas = compararCompradores({
      material: aceite,
      estadoMaterial: "SUELTO",
      cantidad: 400,
      compradores: [
        { id: 1, nombre: "Bogotá SAS", ciudad: "Bogotá", quienPagaFlete: "YO", formaPago: "CONTADO", plazoDias: 0, cantidadMinima: 0 },
        { id: 2, nombre: "Planta", ciudad: "Salgar", quienPagaFlete: "COMPRADOR", formaPago: "CREDITO", plazoDias: 8, cantidadMinima: 0 },
      ],
      precios: [
        { compradorId: 1, materialId: 1, estadoMaterial: "SUELTO", unidad: "litro", precio: 2800, vigenteDesde: d },
        { compradorId: 2, materialId: 1, estadoMaterial: "SUELTO", unidad: "litro", precio: 2600, vigenteDesde: d },
      ],
      tarifas: [{ id: 1, destino: "Bogotá", transportador: "XYZ", modo: "VIAJE", valor: 150000 }],
      ciudadBase: "Pereira",
    });
    expect(filas[0].comprador.nombre).toBe("Planta");
    expect(filas[0].neta).toBe(1040000);
    expect(filas[1].neta).toBe(1120000 - 150000);
  });
  it("tarifas por kilo y tonelada", () => {
    expect(costoTarifa({ id: 1, destino: "x", transportador: "", modo: "KG", valor: 400 }, 1200)).toBe(480000);
    expect(costoTarifa({ id: 1, destino: "x", transportador: "", modo: "TON", valor: 300000 }, 1500)).toBe(450000);
  });
});

describe("puntos, consecutivos y recordatorios", () => {
  it("calcula puntos por material", () => {
    expect(calcularPuntos([{ materialId: 1, cantidad: 20 }, { materialId: 2, cantidad: 12 }], [
      { id: 1, puntosPorUnidad: 1 },
      { id: 2, puntosPorUnidad: 0.2 },
    ])).toBe(22);
  });
  it("niveles", () => {
    expect(nivelDe(0, NIVELES_DEFECTO).actual.nombre).toBe("Semilla");
    expect(nivelDe(140, NIVELES_DEFECTO).actual.nombre).toBe("Brote");
    expect(nivelDe(140, NIVELES_DEFECTO).faltan).toBe(360);
    expect(nivelDe(2000, NIVELES_DEFECTO).siguiente).toBeNull();
  });
  it("consecutivo de certificado no se repite ni se salta", () => {
    expect(generarConsecutivoCertificado(2026, [])).toBe("CDF-2026-0001");
    expect(generarConsecutivoCertificado(2026, ["CDF-2026-0009", "CDF-2026-0010", "CDF-2025-0044"])).toBe("CDF-2026-0011");
    expect(generarConsecutivoCertificado(2027, ["CDF-2026-0010"])).toBe("CDF-2027-0001");
  });
  it("códigos secuenciales", () => {
    expect(codigoSecuencial("RC", siguienteNumero("RC-1043"))).toBe("RC-1044");
    expect(siguienteNumero(null, 1001)).toBe(1001);
  });
  it("semáforo de recordatorios", () => {
    expect(semaforo("2026-11-23", 1, "2026-11-25").texto).toBe("Vencido hace 2 días");
    expect(semaforo("2026-11-26", 1, "2026-11-25").texto).toBe("Toca recordar HOY (visita mañana)");
    expect(semaforo("2026-11-28", 1, "2026-11-25").texto).toBe("Faltan 3 días");
    expect(semaforo("2026-12-07", 1, "2026-11-25").tono).toBe("exito");
  });
  it("próxima fecha salta domingos y festivos", () => {
    // 2026-11-23 + 15 = 2026-12-08 (festivo) -> 2026-12-09
    expect(proximaFecha("2026-11-23", 15, { diasSin: [0], usarFestivos: true })).toBe("2026-12-09");
  });
});

describe("mensajes", () => {
  it("rellena la plantilla", () => {
    expect(renderPlantilla("Hola, {{cliente}}. Te saluda {{empresa}}.", { cliente: "El Fogón", empresa: "EcoGestor" })).toBe(
      "Hola, El Fogón. Te saluda EcoGestor.",
    );
  });
  it("enlace de WhatsApp con el número correcto", () => {
    expect(enlaceWhatsApp("+573001234567", "Hola")).toBe("https://wa.me/573001234567?text=Hola");
  });
});
