// "¿A quién me conviene vender?" (sección 11.2) y calculadora de flete (12.3).
import { dinero } from "../formato";
import { precioPorUnidadBase, type MaterialBasico, type PrecioVigente } from "./precios";

export interface TarifaBasica {
  id: number;
  destino: string;
  transportador: string;
  modo: string; // VIAJE | KG | TON
  valor: number;
}

export interface CompradorBasico {
  id: number;
  nombre: string;
  ciudad: string;
  quienPagaFlete: string; // YO | COMPRADOR
  formaPago: string;
  plazoDias: number;
  cantidadMinima: number;
}

export function costoTarifa(t: TarifaBasica, kg: number): number {
  if (t.modo === "KG") return Math.round(t.valor * kg);
  if (t.modo === "TON") return Math.round((t.valor * kg) / 1000);
  return t.valor;
}

/** Tarifa más barata hacia un destino para una carga en kg. */
export function mejorTarifa(destino: string, kg: number, tarifas: TarifaBasica[]): { tarifa: TarifaBasica; costo: number } | null {
  const norm = (s: string) => s.trim().toLowerCase();
  const opciones = tarifas.filter((t) => norm(t.destino) === norm(destino)).map((t) => ({ tarifa: t, costo: costoTarifa(t, kg) }));
  if (!opciones.length) return null;
  return opciones.sort((a, b) => a.costo - b.costo)[0];
}

export interface FilaComparador {
  comprador: CompradorBasico;
  precio: number; // por unidad base del material
  precioOriginal: number;
  unidadPrecio: string;
  bruto: number;
  flete: number;
  transportador: string | null;
  otros: number;
  neta: number;
  cumpleMinimo: boolean;
  pagaEn: string;
}

export function compararCompradores(params: {
  material: MaterialBasico;
  estadoMaterial: string;
  cantidad: number;
  compradores: CompradorBasico[];
  precios: PrecioVigente[];
  tarifas: TarifaBasica[];
  ciudadBase: string;
  otrosCostos?: (c: CompradorBasico) => number;
}): FilaComparador[] {
  const { material, cantidad } = params;
  const kg = material.unidad === "litros" ? cantidad * (material.factorKgPorLitro ?? 0.92) : cantidad;
  const filas: FilaComparador[] = [];
  for (const c of params.compradores) {
    const p =
      params.precios.find((x) => x.compradorId === c.id && x.materialId === material.id && x.estadoMaterial === params.estadoMaterial) ??
      null;
    if (!p) continue;
    const precio = precioPorUnidadBase(p.precio, p.unidad, material);
    const bruto = Math.round(precio * cantidad);
    let flete = 0;
    let transportador: string | null = null;
    const esLocal = c.ciudad.trim().toLowerCase() === params.ciudadBase.trim().toLowerCase() || c.ciudad.toLowerCase() === "local";
    if (c.quienPagaFlete === "YO") {
      const t = mejorTarifa(esLocal ? "Local" : c.ciudad, kg, params.tarifas) ?? (esLocal ? null : mejorTarifa(c.ciudad, kg, params.tarifas));
      if (t) {
        flete = t.costo;
        transportador = t.tarifa.transportador;
      }
    }
    const otros = params.otrosCostos?.(c) ?? 0;
    filas.push({
      comprador: c,
      precio,
      precioOriginal: p.precio,
      unidadPrecio: p.unidad,
      bruto,
      flete,
      transportador,
      otros,
      neta: bruto - flete - otros,
      cumpleMinimo: cantidad >= c.cantidadMinima,
      pagaEn: c.formaPago === "CREDITO" && c.plazoDias > 0 ? `${c.plazoDias} días` : "De contado",
    });
  }
  return filas.sort((a, b) => b.neta - a.neta);
}

/** Explicación en palabras de por qué conviene la mejor opción. */
export function explicarMejor(filas: FilaComparador[], unidad: string): string {
  if (!filas.length) return "";
  const [m, s] = filas;
  if (!s) return `Te conviene ${m.comprador.nombre}: es el único comprador con precio para este material. Ganas ${dinero(m.neta)}.`;
  const dif = m.neta - s.neta;
  const u = unidad === "litros" ? "litro" : "kilo";
  if (m.precio < s.precio) {
    const menos = Math.round(s.precio - m.precio);
    const razon = m.flete === 0 ? "no pagas flete" : `el flete es más barato (${dinero(m.flete)} contra ${dinero(s.flete)})`;
    return `Te conviene ${m.comprador.nombre}: aunque paga ${dinero(menos)} menos por ${u}, ${razon}. Ganas ${dinero(dif)} más que vendiendo a ${s.comprador.nombre} (${s.comprador.ciudad}).`;
  }
  return `Te conviene ${m.comprador.nombre}: es el que mejor paga después de restar el flete. Ganas ${dinero(dif)} más que con ${s.comprador.nombre}.`;
}
