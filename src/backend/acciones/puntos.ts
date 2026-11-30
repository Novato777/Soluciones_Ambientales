"use server";
import { revalidatePath } from "next/cache";
import { db } from "../db";
import { requerirUsuario, clientePortal } from "../sesion";
import { registrarHistorial } from "../historial";
import { canjearBeneficio, anularCanje } from "../operaciones/puntos";
import { ErrorUsuario } from "../operaciones/base";
import { ejecutar, type Resultado } from "./resultado";

export async function canjearDesdePanel(clienteId: number, beneficioId: number): Promise<Resultado<{ codigo: string }>> {
  return ejecutar(async () => {
    const u = await requerirUsuario("clientes_editar");
    const c = await db.$transaction((tx) => canjearBeneficio(tx, { clienteId, beneficioId }, u));
    revalidatePath(`/clientes/${clienteId}`);
    revalidatePath("/puntos");
    return { mensaje: `Canje listo. Cupón: ${c.codigoCupon}`, datos: { codigo: c.codigoCupon } };
  });
}

export async function canjearDesdePortal(beneficioId: number): Promise<Resultado<{ codigo: string }>> {
  return ejecutar(async () => {
    const clienteId = await clientePortal();
    if (!clienteId) throw new ErrorUsuario("Tu sesión terminó. Vuelve a entrar con tu WhatsApp.");
    const c = await db.$transaction((tx) => canjearBeneficio(tx, { clienteId, beneficioId }, null));
    revalidatePath("/mis-puntos");
    return { mensaje: `¡Listo! Tu cupón es ${c.codigoCupon}. Muéstralo en el negocio aliado.`, datos: { codigo: c.codigoCupon } };
  });
}

export async function anularCanjePanel(canjeId: number): Promise<Resultado> {
  return ejecutar(async () => {
    const u = await requerirUsuario("clientes_editar");
    await db.$transaction((tx) => anularCanje(tx, canjeId, u));
    revalidatePath("/puntos", "layout");
    revalidatePath("/clientes", "layout");
    return { mensaje: "Canje anulado. Los puntos se devolvieron al cliente." };
  });
}

/** Página pública del aliado: valida un cupón con su PIN. */
export async function consultarCupon(pin: string, codigo: string): Promise<Resultado<{ id: number; beneficio: string; cliente: string; estado: string; aliado: string }>> {
  return ejecutar(async () => {
    const cod = codigo.trim().toUpperCase().replace(/^PV-?/, "PV-");
    if (!/^\d{4,6}$/.test(pin.trim())) throw new ErrorUsuario("Escribe el PIN de tu negocio (4 a 6 números).");
    const aliado = await db.aliado.findFirst({ where: { pin: pin.trim(), activo: true } });
    if (!aliado) throw new ErrorUsuario("Ese PIN no corresponde a ningún aliado. Revísalo con la empresa.");
    const c = await db.canje.findUnique({ where: { codigoCupon: cod }, include: { beneficio: true, cliente: true } });
    if (!c || c.beneficio.aliadoId !== aliado.id) throw new ErrorUsuario("Ese cupón no existe o no es de tu negocio. Revisa el código (ejemplo: PV-7KQ2).");
    return { datos: { id: c.id, beneficio: c.beneficio.nombre, cliente: c.cliente.nombre.split(" ").slice(0, 2).join(" "), estado: c.estado, aliado: aliado.nombre } };
  });
}

export async function marcarCuponUsado(pin: string, canjeId: number): Promise<Resultado> {
  return ejecutar(async () => {
    const aliado = await db.aliado.findFirst({ where: { pin: pin.trim(), activo: true } });
    if (!aliado) throw new ErrorUsuario("PIN no válido.");
    const c = await db.canje.findUniqueOrThrow({ where: { id: canjeId }, include: { beneficio: true } });
    if (c.beneficio.aliadoId !== aliado.id) throw new ErrorUsuario("Este cupón no es de tu negocio.");
    if (c.estado !== "ACTIVO") throw new ErrorUsuario(c.estado === "USADO" ? "Este cupón ya se había usado." : "Este cupón fue anulado.");
    await db.canje.update({ where: { id: c.id }, data: { estado: "USADO", usadoEn: new Date() } });
    await registrarHistorial(db, { id: 0, nombre: `Aliado: ${aliado.nombre}` }, "Validó cupón", "Canje", c.id, c.codigoCupon);
    return { mensaje: "Cupón marcado como usado. ¡Gracias!" };
  });
}
