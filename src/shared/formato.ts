// Formatos colombianos para mostrar en pantalla.

const fmtDinero = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0, minimumFractionDigits: 0 });
const fmtNumero = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 1 });
const fmtEntero = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 });

/** $ 1.250.000 */
export function dinero(n: number | null | undefined): string {
  return fmtDinero.format(Math.round(n ?? 0)).replace(/ /g, " ");
}

/** 12,5 */
export function numero(n: number | null | undefined, decimales = 1): string {
  if (decimales === 0) return fmtEntero.format(n ?? 0);
  return fmtNumero.format(n ?? 0);
}

/** "12,5 litros" / "320 kg" */
export function cantidad(n: number | null | undefined, unidad: string): string {
  const v = n ?? 0;
  const u = unidad === "litros" && v === 1 ? "litro" : unidad;
  return `${numero(v)} ${u}`;
}

export function porcentaje(n: number): string {
  return `${fmtEntero.format(Math.round(n))} %`;
}

/** Deja solo los dígitos de un texto ("$ 1.250.000" -> 1250000). */
export function soloDigitos(s: string): string {
  return (s || "").replace(/\D/g, "");
}

/** Convierte lo que escribe la persona en un celular colombiano +57XXXXXXXXXX, o null si no es válido. */
export function normalizarCelular(s: string): string | null {
  let d = soloDigitos(s);
  if (d.length === 12 && d.startsWith("57")) d = d.slice(2);
  if (d.length !== 10 || !d.startsWith("3")) return null;
  return `+57${d}`;
}

/** "+573001234567" -> "300 123 4567" */
export function mostrarCelular(s: string | null | undefined): string {
  const d = soloDigitos(s || "");
  const l = d.length === 12 ? d.slice(2) : d;
  if (l.length !== 10) return s || "";
  return `${l.slice(0, 3)} ${l.slice(3, 6)} ${l.slice(6)}`;
}

/** Mensaje amable para un celular mal escrito. */
export const MSG_CELULAR = "El WhatsApp debe tener 10 números y empezar por 3. Ejemplo: 300 123 4567";

export function iniciales(nombre: string): string {
  return nombre.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("");
}

/** Escapa texto para meterlo en HTML (ventanas del mapa). Evita que un nombre inyecte código. */
export function escaparHtml(s: string | null | undefined): string {
  return (s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
