// Estimado de recaudo de una recolección (sección 8.4).
import { mejorPrecio, type MaterialBasico, type PrecioVigente } from "./precios";

export interface ItemCalculo {
  materialId: number;
  cantidad: number;
  estadoMaterial?: string;
}

export interface ResultadoGanancia {
  valor: number;
  pagoCliente: number;
  transporte: number;
  ganancia: number;
}

/**
 * GANANCIA = valor del material (cantidad x mejor precio de venta)
 *          - pago al cliente (solo si se le paga en dinero)
 *          - costo de transporte (parte proporcional de la ruta).
 */
export function calcularGananciaEstimada(params: {
  items: ItemCalculo[];
  materiales: MaterialBasico[];
  precios: PrecioVigente[];
  pagaEnDinero: boolean;
  transporte?: number;
}): ResultadoGanancia {
  let valor = 0;
  let pagoCliente = 0;
  for (const it of params.items) {
    const mat = params.materiales.find((m) => m.id === it.materialId);
    if (!mat || !(it.cantidad > 0)) continue;
    valor += it.cantidad * mejorPrecio(mat, it.estadoMaterial ?? "SUELTO", params.precios);
    if (params.pagaEnDinero) pagoCliente += it.cantidad * mat.precioCompra;
  }
  valor = Math.round(valor);
  pagoCliente = Math.round(pagoCliente);
  const transporte = Math.round(params.transporte ?? 0);
  return { valor, pagoCliente, transporte, ganancia: valor - pagoCliente - transporte };
}

/** Reparte el costo de combustible de una ruta entre sus paradas según la carga estimada. */
export function repartirCosto(total: number, pesos: number[]): number[] {
  const suma = pesos.reduce((a, b) => a + b, 0);
  if (suma <= 0) return pesos.map(() => Math.round(total / Math.max(pesos.length, 1)));
  const partes = pesos.map((p) => Math.floor((total * p) / suma));
  let resto = total - partes.reduce((a, b) => a + b, 0);
  for (let i = 0; resto > 0; i = (i + 1) % partes.length, resto--) partes[i]++;
  return partes;
}

/** Convierte una cantidad a kg (para carga del vehículo). */
export function aKg(cantidad: number, material: Pick<MaterialBasico, "unidad" | "factorKgPorLitro">): number {
  return material.unidad === "litros" ? cantidad * (material.factorKgPorLitro ?? 0.92) : cantidad;
}
