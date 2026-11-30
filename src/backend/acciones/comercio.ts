"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "../db";
import { requerirUsuario } from "../sesion";
import { registrarHistorial } from "../historial";
import { cargarContexto, ErrorCampos, ErrorUsuario, recalcularEstimados } from "../operaciones/base";
import { registrarVenta, registrarPagoVenta, anularVenta, type DatosVenta } from "../operaciones/ventas";
import { normalizarCelular, MSG_CELULAR, dinero } from "../formato";
import { hoy } from "../fechas";
import { ejecutar, type Resultado } from "./resultado";

const revalidar = () => {
  revalidatePath("/comercio", "layout");
  revalidatePath("/inventario");
  revalidatePath("/dinero", "layout");
  revalidatePath("/inicio");
};

const esquemaComprador = z.object({
  nombre: z.string().trim().min(2, "Escribe el nombre del comprador."),
  tipo: z.enum(["PLANTA", "DIRECTO", "BODEGA", "OTRO"], { errorMap: () => ({ message: "Elige el tipo de comprador." }) }),
  ciudad: z.string().trim().min(2, "Escribe la ciudad (ej.: Bogotá, Pereira, Salgar)."),
  direccion: z.string().trim().default(""),
  lat: z.number().nullable().default(null),
  lng: z.number().nullable().default(null),
  contacto: z.string().trim().default(""),
  whatsapp: z.string().default(""),
  nit: z.string().trim().default(""),
  quienPagaFlete: z.enum(["YO", "COMPRADOR"]),
  formaPago: z.enum(["CONTADO", "CREDITO"]),
  plazoDias: z.number().int().min(0).default(0),
  cantidadMinima: z.number().min(0).default(0),
  calificacion: z.number().int().min(1).max(5).default(3),
  notas: z.string().default(""),
});

export type DatosComprador = z.input<typeof esquemaComprador>;

export async function guardarComprador(id: number | null, datos: DatosComprador): Promise<Resultado<{ id: number }>> {
  return ejecutar(async () => {
    const u = await requerirUsuario("administrar");
    const d = esquemaComprador.parse(datos);
    let whatsapp = "";
    if (d.whatsapp.trim()) {
      const t = normalizarCelular(d.whatsapp);
      if (!t) throw new ErrorCampos({ whatsapp: MSG_CELULAR });
      whatsapp = t;
    }
    if (d.formaPago === "CONTADO") d.plazoDias = 0;
    const c = id ? await db.comprador.update({ where: { id }, data: { ...d, whatsapp } }) : await db.comprador.create({ data: { ...d, whatsapp } });
    await registrarHistorial(db, u, id ? "Editó comprador" : "Creó comprador", "Comprador", c.id, c.nombre);
    revalidar();
    return { mensaje: id ? "Cambios guardados." : `Listo. Ahora agrégale los precios que paga ${c.nombre}.`, datos: { id: c.id } };
  });
}

export async function archivarComprador(id: number, archivado: boolean): Promise<Resultado> {
  return ejecutar(async () => {
    const u = await requerirUsuario("administrar");
    const c = await db.comprador.update({ where: { id }, data: { archivado } });
    await registrarHistorial(db, u, archivado ? "Archivó comprador" : "Recuperó comprador", "Comprador", id, c.nombre);
    await recalcularEstimados(db);
    revalidar();
    return { mensaje: archivado ? "Archivado." : "Recuperado." };
  });
}

/** Cambia (o agrega) el precio que paga un comprador. Se guarda en el historial (11.1) y recalcula estimados (21.6). */
export async function actualizarPrecio(d: { compradorId: number; materialId: number; estadoMaterial: string; unidad: string; precio: number }): Promise<Resultado> {
  return ejecutar(async () => {
    const u = await requerirUsuario("administrar");
    if (!(d.precio > 0)) throw new ErrorUsuario("Escribe el precio que paga. Ejemplo: $ 550");
    if (!["kg", "litro"].includes(d.unidad)) throw new ErrorUsuario("Elige si paga por kilo o por litro.");
    await db.$transaction(async (tx) => {
      await tx.precioComprador.create({ data: { ...d, precio: Math.round(d.precio) } });
      await recalcularEstimados(tx);
      const m = await tx.material.findUniqueOrThrow({ where: { id: d.materialId } });
      await registrarHistorial(tx, u, "Cambió precio de comprador", "Comprador", d.compradorId, `${m.nombre}: ${dinero(d.precio)} por ${d.unidad}`);
    });
    revalidar();
    revalidatePath("/recolecciones", "layout");
    return { mensaje: "Precio guardado. Se recalcularon los estimados de las recolecciones que vienen." };
  });
}

export async function vender(d: Omit<DatosVenta, "momento">): Promise<Resultado<{ id: number; codigo: string }>> {
  return ejecutar(async () => {
    const u = await requerirUsuario("administrar");
    if (!d.compradorId) throw new ErrorUsuario("Elige el comprador.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.fecha) || d.fecha > hoy()) throw new ErrorUsuario("La fecha de la venta no puede ser en el futuro.");
    if (d.flete < 0 || d.otrosCostos < 0) throw new ErrorUsuario("El flete y los otros costos no pueden ser negativos.");
    const v = await db.$transaction(async (tx) => {
      const ctx = await cargarContexto(tx);
      return registrarVenta(tx, ctx, d, u);
    }, { timeout: 20000 });
    revalidar();
    return { mensaje: `Venta ${v.codigo} registrada. Bajó el inventario y el dinero quedó registrado.`, datos: { id: v.id, codigo: v.codigo } };
  });
}

export async function registrarPagoRecibido(d: { ventaId: number; cuentaId: number; fecha: string }): Promise<Resultado> {
  return ejecutar(async () => {
    const u = await requerirUsuario("administrar");
    await db.$transaction((tx) => registrarPagoVenta(tx, d, u));
    revalidar();
    return { mensaje: "Pago recibido. Ya entró el dinero a la cuenta." };
  });
}

export async function anular(d: { ventaId: number; motivo: string }): Promise<Resultado> {
  return ejecutar(async () => {
    const u = await requerirUsuario("administrar");
    await db.$transaction((tx) => anularVenta(tx, d, u));
    revalidar();
    return { mensaje: "Venta anulada. El material volvió al inventario y se anuló el dinero." };
  });
}
