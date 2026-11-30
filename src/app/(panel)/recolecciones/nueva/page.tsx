import { requerirUsuario } from "@/lib/sesion";
import { db } from "@/lib/db";
import { obtenerContexto } from "@/lib/datos";
import { opcionesProgramar } from "@/lib/opciones";
import { Encabezado } from "@/components/ui/basicos";
import { FormNuevaRecoleccion } from "@/components/recolecciones/FormNuevaRecoleccion";

export const metadata = { title: "Nueva recolección" };

export default async function NuevaRecoleccion({ searchParams }: { searchParams: Promise<{ cliente?: string }> }) {
  await requerirUsuario("administrar");
  const sp = await searchParams;
  const [ctx, clientes, opciones] = await Promise.all([
    obtenerContexto(),
    db.cliente.findMany({ where: { archivado: false }, include: { materiales: true }, orderBy: { nombre: "asc" } }),
    opcionesProgramar(),
  ]);
  return (
    <>
      <Encabezado titulo="Nueva recolección" subtitulo="Para cuando el cliente llama o escribe." volver="/recolecciones" migas={[{ texto: "Pedidos", href: "/recolecciones" }, { texto: "Nueva recolección" }]} />
      <FormNuevaRecoleccion
        clienteInicial={sp.cliente ? Number(sp.cliente) : null}
        clientes={clientes.map((c) => ({ id: c.id, nombre: c.nombre, barrio: c.barrio, reconocimiento: c.reconocimiento, materiales: c.materiales.map((m) => ({ materialId: m.materialId, cantidadHabitual: m.cantidadHabitual })) }))}
        materiales={ctx.materiales.map((m) => ({ id: m.id, nombre: m.nombre, unidad: m.unidad, factorKgPorLitro: m.factorKgPorLitro, precioCompra: m.precioCompra, icono: m.icono, color: m.color, activo: m.activo }))}
        precios={ctx.precios}
        opciones={opciones}
      />
    </>
  );
}
