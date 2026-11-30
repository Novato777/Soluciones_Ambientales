import type { Tx } from "./db";

/** Deja rastro de una acción importante (quién, qué, cuándo). */
export async function registrarHistorial(
  tx: Tx,
  usuario: { id: number; nombre: string } | null,
  accion: string,
  entidad: string,
  entidadId: number | null,
  detalle = "",
) {
  await tx.historial.create({
    data: { usuarioId: usuario?.id ?? null, usuario: usuario?.nombre ?? "Cliente (página pública)", accion, entidad, entidadId, detalle },
  });
}
