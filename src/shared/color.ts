// Utilidades de color para derivar los tonos de la marca a partir de un color.

function aRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const n = h.length === 3 ? h.split("").map((c) => c + c).join("") : h.padEnd(6, "0").slice(0, 6);
  return [parseInt(n.slice(0, 2), 16), parseInt(n.slice(2, 4), 16), parseInt(n.slice(4, 6), 16)];
}

function aHex(r: number, g: number, b: number): string {
  return "#" + [r, g, b].map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, "0")).join("");
}

/** Mezcla un color con otro (t = 0 deja el original, 1 da el segundo). */
export function mezclar(hex: string, con: string, t: number): string {
  const a = aRgb(hex);
  const b = aRgb(con);
  return aHex(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);
}

export const oscurecer = (hex: string, t = 0.25) => mezclar(hex, "#000000", t);
export const aclarar = (hex: string, t = 0.9) => mezclar(hex, "#ffffff", t);

/** Luminancia relativa (WCAG). */
function luminancia(hex: string): number {
  const [r, g, b] = aRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Texto blanco u oscuro según el fondo, para cumplir contraste. */
export function textoSobre(hex: string): string {
  const l = luminancia(hex);
  const contrasteBlanco = 1.05 / (l + 0.05);
  const contrasteOscuro = (l + 0.05) / (luminancia("#1F2A24") + 0.05);
  return contrasteBlanco >= contrasteOscuro ? "#FFFFFF" : "#1F2A24";
}

export function esHexValido(s: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(s);
}

/** Variables CSS de la marca. Cambiar la marca = cambiar estos dos colores. */
export function variablesMarca(primario: string, acento: string): string {
  const p = esHexValido(primario) ? primario : "#1B7A4B";
  const a = esHexValido(acento) ? acento : "#E8A317";
  return [
    `--primario:${p}`,
    `--primario-oscuro:${oscurecer(p, 0.25)}`,
    `--primario-suave:${aclarar(p, 0.9)}`,
    `--sobre-primario:${textoSobre(p)}`,
    `--acento:${a}`,
    `--acento-suave:${aclarar(a, 0.86)}`,
    `--sobre-acento:${textoSobre(a)}`,
  ].join(";");
}
