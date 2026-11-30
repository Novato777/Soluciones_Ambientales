import { requerirUsuario } from "@/lib/sesion";
import { db } from "@/lib/db";
import { obtenerContexto } from "@/lib/datos";
import { inventarioActual } from "@/lib/operaciones/base";
import { precioPorUnidadBase } from "@/lib/servicios/precios";
import { hoy } from "@/lib/fechas";
import { Encabezado } from "@/components/ui/basicos";
import { FormVenta } from "@/components/comercio/FormVenta";

export const metadata = { title: "Registrar venta" };

export default async function Vender({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requerirUsuario("administrar");
  const sp = await searchParams;
  const ctx = await obtenerContexto();
  const [compradores, cuentas, tarifas, inv] = await Promise.all([
    db.comprador.findMany({ where: { archivado: false }, orderBy: { nombre: "asc" } }),
    db.cuenta.findMany({ where: { activo: true }, orderBy: { id: "asc" } }),
    db.tarifaFlete.findMany({ where: { activo: true } }),
    inventarioActual(db),
  ]);
  const disponible: Record<string, number> = {};
  for (const l of inv) disponible[`${l.materialId}-${l.estadoMaterial}`] = Math.round(((disponible[`${l.materialId}-${l.estadoMaterial}`] ?? 0) + l.cantidad) * 100) / 100;
  const materiales = ctx.materiales.filter((m) => m.activo);
  const num = (s?: string) => (s && Number.isFinite(Number(s)) ? Number(s) : null);
  return (
    <>
      <Encabezado titulo="Registrar venta" volver="/comercio" migas={[{ texto: "Ventas", href: "/comercio" }, { texto: "Registrar venta" }]} />
      <FormVenta
        hoy={hoy()}
        ciudadBase={ctx.empresa.ciudadBase}
        cuentas={cuentas.map((c) => ({ id: c.id, nombre: c.nombre }))}
        tarifas={tarifas}
        disponible={disponible}
        materiales={materiales.map((m) => ({ id: m.id, nombre: m.nombre, unidad: m.unidad, prensable: m.prensable, factorKgPorLitro: m.factorKgPorLitro }))}
        compradores={compradores.map((c) => ({
          id: c.id, nombre: c.nombre, ciudad: c.ciudad, tipo: c.tipo, quienPagaFlete: c.quienPagaFlete, formaPago: c.formaPago, plazoDias: c.plazoDias,
          precios: ctx.precios.filter((p) => p.compradorId === c.id).map((p) => ({ materialId: p.materialId, estadoMaterial: p.estadoMaterial, precioBase: Math.round(precioPorUnidadBase(p.precio, p.unidad, ctx.materiales.find((m) => m.id === p.materialId)!)) })),
        }))}
        inicial={{
          compradorId: num(sp.comprador),
          item: sp.material ? { materialId: Number(sp.material), estadoMaterial: sp.estado === "PRENSADO" ? "PRENSADO" : "SUELTO", cantidad: num(sp.cantidad), precio: num(sp.precio) } : null,
          flete: num(sp.flete),
          otros: num(sp.otros),
        }}
      />
    </>
  );
}
