// Resultado común de las acciones del servidor: nunca se muestran errores técnicos.
import { ZodError } from "zod";
import { Prisma } from "@prisma/client";
import { ErrorCampos, ErrorUsuario } from "../operaciones/base";

export type Resultado<T = unknown> =
  | { ok: true; mensaje?: string; datos?: T }
  | { ok: false; error: string; campos?: Record<string, string> };

export async function ejecutar<T>(fn: () => Promise<{ mensaje?: string; datos?: T } | void>): Promise<Resultado<T>> {
  try {
    const r = await fn();
    return { ok: true, ...(r ?? {}) };
  } catch (e) {
    if (e instanceof ErrorCampos) return { ok: false, error: e.message, campos: e.campos };
    if (e instanceof ErrorUsuario) return { ok: false, error: e.message };
    if (e instanceof ZodError) {
      const campos: Record<string, string> = {};
      for (const i of e.issues) campos[i.path.join(".")] ??= i.message;
      return { ok: false, error: e.issues[0]?.message ?? "Revisa los datos del formulario.", campos };
    }
    // Las redirecciones de Next.js deben seguir su camino.
    if (e && typeof e === "object" && "digest" in e && String((e as { digest: unknown }).digest).startsWith("NEXT_")) throw e;
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return { ok: false, error: "Ya existe un registro con esos datos. Revisa que no esté repetido." };
    }
    console.error(e);
    return { ok: false, error: "Algo salió mal, inténtalo de nuevo." };
  }
}
