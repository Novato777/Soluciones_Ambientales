"use server";
import { revalidatePath } from "next/cache";
import { db } from "../db";
import { requerirUsuario } from "../sesion";
import { ejecutar, type Resultado } from "./resultado";

/** Registra que la persona confirmó que envió el WhatsApp (para no repetirlo). */
export async function registrarEnvio(d: { clienteId: number | null; telefono: string; plantilla: string; texto: string; recordatorioIds?: number[] }): Promise<Resultado> {
  return ejecutar(async () => {
    const u = await requerirUsuario("operacion");
    await db.$transaction(async (tx) => {
      await tx.mensajeEnviado.create({ data: { clienteId: d.clienteId, telefono: d.telefono, plantilla: d.plantilla, texto: d.texto, usuarioId: u.id } });
      if (d.recordatorioIds?.length) await tx.recordatorio.updateMany({ where: { id: { in: d.recordatorioIds } }, data: { estado: "ENVIADO", enviadoEn: new Date() } });
    });
    revalidatePath("/recordatorios");
    revalidatePath("/inicio");
    return { mensaje: "Marcado como enviado." };
  });
}
