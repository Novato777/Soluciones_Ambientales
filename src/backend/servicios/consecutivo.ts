// Códigos y consecutivos.

/** RC-1043, VT-0021 */
export function codigoSecuencial(prefijo: string, numero: number, digitos = 4): string {
  return `${prefijo}-${String(numero).padStart(digitos, "0")}`;
}

/** Siguiente número a partir del último código (ej. "RC-1043" -> 1044). */
export function siguienteNumero(ultimo: string | null | undefined, inicial = 1): number {
  if (!ultimo) return inicial;
  const n = Number(ultimo.split("-").pop());
  return Number.isFinite(n) ? Math.max(n + 1, inicial) : inicial;
}

/**
 * Consecutivo de certificado CDF-AAAA-####. No se repite ni se salta:
 * se toma el mayor número emitido del año y se suma 1.
 */
export function generarConsecutivoCertificado(anio: number, emitidosDelAnio: string[], inicial = 1): string {
  let max = inicial - 1;
  for (const c of emitidosDelAnio) {
    const partes = c.split("-");
    if (partes[1] === String(anio)) max = Math.max(max, Number(partes[2]));
  }
  return `CDF-${anio}-${String(max + 1).padStart(4, "0")}`;
}
