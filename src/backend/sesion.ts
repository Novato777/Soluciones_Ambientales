// Sesión del panel (usuarios internos) y del portal del cliente.
import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";
import { firmar, leerFirmado } from "./clave";
import { puede, type Permiso } from "./permisos";

export const COOKIE_SESION = "eg_sesion";
export const COOKIE_PORTAL = "eg_portal";

export interface UsuarioSesion {
  id: number;
  nombre: string;
  rol: string;
  cargo: string;
  tourVisto: boolean;
}

export async function usuarioActual(): Promise<UsuarioSesion | null> {
  const c = await cookies();
  const id = leerFirmado(c.get(COOKIE_SESION)?.value);
  if (!id) return null;
  const u = await db.usuario.findUnique({ where: { id: Number(id) } });
  if (!u || !u.activo) return null;
  return { id: u.id, nombre: u.nombre, rol: u.rol, cargo: u.cargo, tourVisto: u.tourVisto };
}

/** Exige sesión (y opcionalmente un permiso). Si no, manda a la pantalla de ingreso o al inicio. */
export async function requerirUsuario(permiso?: Permiso): Promise<UsuarioSesion> {
  const u = await usuarioActual();
  if (!u) redirect("/ingresar");
  if (permiso && !puede(u.rol, permiso)) redirect("/inicio?sinPermiso=1");
  return u;
}

export async function iniciarSesion(usuarioId: number) {
  const c = await cookies();
  c.set(COOKIE_SESION, firmar(String(usuarioId)), { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30 });
}

export async function cerrarSesion() {
  const c = await cookies();
  c.delete(COOKIE_SESION);
}

export async function clientePortal(): Promise<number | null> {
  const c = await cookies();
  const id = leerFirmado(c.get(COOKIE_PORTAL)?.value);
  return id ? Number(id) : null;
}

export async function iniciarPortal(clienteId: number) {
  const c = await cookies();
  c.set(COOKIE_PORTAL, firmar(String(clienteId)), { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 7 });
}

export async function cerrarPortal() {
  const c = await cookies();
  c.delete(COOKIE_PORTAL);
}
