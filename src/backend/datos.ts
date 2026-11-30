// Consultas de lectura para las pantallas (solo servidor).
import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { db } from "./db";
import { cargarContexto } from "./operaciones/base";

export const obtenerEmpresa = cache(async () => db.empresa.findUniqueOrThrow({ where: { id: 1 } }));

export const obtenerMateriales = cache(async (soloActivos = false) =>
  db.material.findMany({ where: soloActivos ? { activo: true } : {}, orderBy: { orden: "asc" } }),
);

export const obtenerContexto = cache(async () => cargarContexto(db));

/** Dirección base del sitio (para enlaces y QR), tomada de la petición actual. */
export async function urlBase(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || /^\d+\.\d+\.\d+\.\d+/.test(host) ? "http" : "https");
  return `${proto}://${host}`;
}
