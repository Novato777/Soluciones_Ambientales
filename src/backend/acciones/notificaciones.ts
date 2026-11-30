"use server";
import { db } from "../db";
import { requerirUsuario } from "../sesion";
import { notificarAhora, llavesVapid } from "../notificaciones";
import { ErrorUsuario } from "../operaciones/base";
import { ejecutar, type Resultado } from "./resultado";

export async function llavePublica(): Promise<string> {
  await requerirUsuario();
  return (await llavesVapid()).publica;
}

export async function guardarSuscripcion(s: { endpoint: string; keys: { p256dh: string; auth: string } }): Promise<Resultado> {
  return ejecutar(async () => {
    const u = await requerirUsuario();
    if (!s?.endpoint?.startsWith("https://") || !s.keys?.p256dh || !s.keys?.auth) throw new ErrorUsuario("Este celular no permitió las notificaciones.");
    await db.suscripcionPush.upsert({
      where: { endpoint: s.endpoint },
      create: { usuarioId: u.id, endpoint: s.endpoint, p256dh: s.keys.p256dh, auth: s.keys.auth },
      update: { usuarioId: u.id, p256dh: s.keys.p256dh, auth: s.keys.auth },
    });
  });
}

export async function quitarSuscripcion(endpoint: string): Promise<Resultado> {
  return ejecutar(async () => {
    await requerirUsuario();
    await db.suscripcionPush.deleteMany({ where: { endpoint } });
  });
}

export async function probarNotificacion(): Promise<Resultado> {
  return ejecutar(async () => {
    const u = await requerirUsuario();
    const n = await notificarAhora(u.id, { titulo: "¡Notificaciones activas!", cuerpo: "Así te avisaremos de pedidos nuevos y rutas.", url: "/mas", importante: true });
    if (!n) throw new ErrorUsuario("No pudimos enviar la prueba. Revisa que este celular tenga internet y vuelve a activar las notificaciones.");
    return { mensaje: "Prueba enviada. Debe llegar en unos segundos." };
  });
}
