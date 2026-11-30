"use server";
import { redirect } from "next/navigation";
import { db } from "../db";
import { verificarClave } from "../clave";
import { cerrarSesion, iniciarSesion, usuarioActual } from "../sesion";
import { registrarHistorial } from "../historial";
import type { Resultado } from "./resultado";

export async function entrarDemo(rol: "ADMIN" | "OPERARIO") {
  const u = await db.usuario.findFirst({ where: { rol, activo: true }, orderBy: { id: "asc" } });
  if (!u) redirect("/ingresar?error=demo");
  await iniciarSesion(u.id);
  await registrarHistorial(db, u, "Inició sesión (demo)", "Usuario", u.id);
  redirect("/inicio");
}

export async function entrarConClave(_prev: Resultado | null, form: FormData): Promise<Resultado> {
  const correo = String(form.get("correo") ?? "").trim().toLowerCase();
  const clave = String(form.get("clave") ?? "");
  if (!correo || !clave) return { ok: false, error: "Escribe tu correo y tu contraseña." };
  const u = await db.usuario.findUnique({ where: { correo } });
  if (!u || !verificarClave(clave, u.clave)) return { ok: false, error: "El correo o la contraseña no coinciden. Revisa e inténtalo de nuevo." };
  if (!u.activo) return { ok: false, error: "Este usuario está desactivado. Habla con el administrador." };
  await iniciarSesion(u.id);
  await registrarHistorial(db, u, "Inició sesión", "Usuario", u.id);
  redirect("/inicio");
}

export async function salir() {
  await cerrarSesion();
  redirect("/ingresar");
}

export async function marcarTourVisto(visto = true) {
  const u = await usuarioActual();
  if (u) await db.usuario.update({ where: { id: u.id }, data: { tourVisto: visto } });
}
