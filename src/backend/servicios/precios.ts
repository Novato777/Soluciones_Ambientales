// Precios: conversión de unidades y mejor precio vigente por material.

export interface MaterialBasico {
  id: number;
  nombre: string;
  unidad: string; // litros | kg
  factorKgPorLitro: number | null;
  precioCompra: number;
  prensable?: boolean;
}

export interface PrecioVigente {
  compradorId: number;
  materialId: number;
  estadoMaterial: string;
  unidad: string; // litro | kg
  precio: number;
  vigenteDesde: Date;
}

/**
 * Convierte un precio del comprador a pesos por la unidad principal del material.
 * Ej.: aceite se guarda en litros; si el comprador paga por kg, precio por litro = precio x kg/litro.
 */
export function precioPorUnidadBase(precio: number, unidadPrecio: string, material: Pick<MaterialBasico, "unidad" | "factorKgPorLitro">): number {
  const factor = material.factorKgPorLitro ?? 1;
  if (material.unidad === "litros" && unidadPrecio === "kg") return precio * factor;
  if (material.unidad === "kg" && unidadPrecio === "litro") return precio / factor;
  return precio;
}

/** Deja solo el precio más reciente de cada comprador + material + estado. */
export function preciosVigentes<T extends PrecioVigente>(todos: T[]): T[] {
  const m = new Map<string, T>();
  for (const p of todos) {
    const k = `${p.compradorId}-${p.materialId}-${p.estadoMaterial}`;
    const actual = m.get(k);
    if (!actual || actual.vigenteDesde < p.vigenteDesde) m.set(k, p);
  }
  return [...m.values()];
}

/** Mejor precio vigente (por unidad base) de un material y estado. Si no hay prensado, usa suelto. */
export function mejorPrecio(material: MaterialBasico, estado: string, vigentes: PrecioVigente[]): number {
  const deEste = (e: string) =>
    vigentes.filter((p) => p.materialId === material.id && p.estadoMaterial === e).map((p) => precioPorUnidadBase(p.precio, p.unidad, material));
  let lista = deEste(estado);
  if (lista.length === 0 && estado !== "SUELTO") lista = deEste("SUELTO");
  return lista.length ? Math.max(...lista) : 0;
}
