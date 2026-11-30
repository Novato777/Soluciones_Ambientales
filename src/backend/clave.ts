// Contraseñas y firmas (solo servidor).
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

export function hashClave(clave: string): string {
  const sal = randomBytes(16).toString("hex");
  const h = scryptSync(clave, sal, 32).toString("hex");
  return `${sal}:${h}`;
}

export function verificarClave(clave: string, guardada: string): boolean {
  const [sal, h] = guardada.split(":");
  if (!sal || !h) return false;
  const prueba = scryptSync(clave, sal, 32);
  const real = Buffer.from(h, "hex");
  return real.length === prueba.length && timingSafeEqual(real, prueba);
}

const SECRETO = process.env.SESSION_SECRET || "demo-ecogestor-clave-local";

export function firmar(valor: string): string {
  const f = createHmac("sha256", SECRETO).update(valor).digest("base64url");
  return `${valor}.${f}`;
}

export function leerFirmado(token: string | undefined): string | null {
  if (!token) return null;
  const i = token.lastIndexOf(".");
  if (i < 0) return null;
  const valor = token.slice(0, i);
  return firmar(valor) === token ? valor : null;
}
