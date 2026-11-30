// Notificaciones push (llegan aunque la app esté cerrada y la pantalla apagada).
// Usa Web Push estándar con llaves VAPID: no necesita Firebase ni servicios pagos.
// Las llaves se crean solas la primera vez y se guardan en la base (AjusteSistema).
import "server-only";
import webpush from "web-push";
import { db } from "./db";

export interface Notificacion {
  titulo: string;
  cuerpo: string;
  url?: string; // a dónde lleva al tocarla
  etiqueta?: string; // reemplaza una notificación anterior con la misma etiqueta
  importante?: boolean; // se queda en pantalla hasta que la toquen
}

let llaves: { publica: string; privada: string } | null = null;

export async function llavesVapid() {
  if (llaves) return llaves;
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
    llaves = { publica: process.env.VAPID_PUBLIC_KEY, privada: process.env.VAPID_PRIVATE_KEY };
    return llaves;
  }
  const guardada = await db.ajusteSistema.findUnique({ where: { clave: "vapid" } });
  if (guardada) {
    llaves = JSON.parse(guardada.valor);
    return llaves!;
  }
  const k = webpush.generateVAPIDKeys();
  llaves = { publica: k.publicKey, privada: k.privateKey };
  await db.ajusteSistema.upsert({ where: { clave: "vapid" }, create: { clave: "vapid", valor: JSON.stringify(llaves) }, update: {} });
  // Si dos procesos las crearon a la vez, gana la que quedó guardada.
  const final = await db.ajusteSistema.findUniqueOrThrow({ where: { clave: "vapid" } });
  llaves = JSON.parse(final.valor);
  return llaves!;
}

async function enviarA(usuarioIds: number[], n: Notificacion) {
  if (!usuarioIds.length) return 0;
  const k = await llavesVapid();
  const subs = await db.suscripcionPush.findMany({ where: { usuarioId: { in: usuarioIds } } });
  const carga = JSON.stringify({ titulo: n.titulo, cuerpo: n.cuerpo, url: n.url ?? "/inicio", etiqueta: n.etiqueta, importante: !!n.importante });
  let enviadas = 0;
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, carga, {
          vapidDetails: { subject: "mailto:soporte@ecogestor.app", publicKey: k.publica, privateKey: k.privada },
          TTL: 60 * 60 * 12,
          urgency: n.importante ? "high" : "normal",
        });
        enviadas++;
      } catch (e) {
        const codigo = (e as { statusCode?: number }).statusCode;
        // El celular ya no acepta notificaciones (desinstaló la app o quitó el permiso): se borra.
        if (codigo === 404 || codigo === 410) await db.suscripcionPush.delete({ where: { id: s.id } }).catch(() => {});
      }
    }),
  );
  return enviadas;
}

/**
 * Envía una notificación sin frenar la acción que la provoca: si falla (sin internet,
 * nadie suscrito), la operación principal sigue normal.
 */
export function notificar(destino: { rol?: string; usuarioId?: number | null; excepto?: number }, n: Notificacion): void {
  void (async () => {
    try {
      let ids: number[] = [];
      if (destino.usuarioId) ids = [destino.usuarioId];
      else if (destino.rol) ids = (await db.usuario.findMany({ where: { rol: destino.rol, activo: true }, select: { id: true } })).map((u) => u.id);
      await enviarA(ids.filter((i) => i !== destino.excepto), n);
    } catch (e) {
      console.error("No se pudo enviar la notificación:", e);
    }
  })();
}

/** Para el botón "Probar": espera el resultado. */
export async function notificarAhora(usuarioId: number, n: Notificacion) {
  return enviarA([usuarioId], n);
}
