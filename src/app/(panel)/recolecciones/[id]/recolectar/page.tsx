import { notFound, redirect } from "next/navigation";
import { requerirUsuario } from "@/lib/sesion";
import { db } from "@/lib/db";
import { obtenerMateriales } from "@/lib/datos";
import { Encabezado } from "@/components/ui/basicos";
import { FormRecolectado } from "@/components/recolecciones/FormRecolectado";

export const metadata = { title: "Recolectado" };

export default async function Recolectar({ params }: { params: Promise<{ id: string }> }) {
  const u = await requerirUsuario("operacion");
  const id = Number((await params).id);
  const r = await db.recoleccion.findUnique({ where: { id }, include: { cliente: true, items: true } });
  if (!r || (u.rol !== "ADMIN" && r.operarioId !== u.id)) notFound();
  // Recién guardada: se sigue mostrando el mismo formulario para no perder la pantalla de "¡Recolección guardada!"
  // (al guardar, el servidor refresca esta página). Cualquier otro estado va al detalle.
  const yaRecolectada = r.estado === "RECOLECTADA";
  if (!yaRecolectada && !["PROGRAMADA", "EN_CAMINO", "NUEVA", "NO_SE_PUDO"].includes(r.estado)) redirect(`/recolecciones/${id}`);
  const materiales = await obtenerMateriales();
  return (
    <div className="mx-auto max-w-xl">
      <Encabezado titulo="Recolectado" subtitulo={`${r.cliente.nombre} · ${r.codigo}`} volver={u.rol === "ADMIN" ? `/recolecciones/${id}` : "/ruta"} />
      <FormRecolectado
        esAdmin={u.rol === "ADMIN"}
        yaRecolectada={yaRecolectada}
        siguiente={u.rol === "ADMIN" ? "/recolecciones?vista=hoy" : "/ruta"}
        recoleccion={{ id: r.id, codigo: r.codigo, cliente: r.cliente.nombre, reconocimiento: r.cliente.reconocimiento, items: r.items.map((i) => ({ materialId: i.materialId, cantidadEstimada: i.cantidadEstimada })) }}
        materiales={materiales.map((m) => ({ id: m.id, nombre: m.nombre, unidad: m.unidad, icono: m.icono, color: m.color, precioCompra: m.precioCompra, prensable: m.prensable, activo: m.activo }))}
      />
    </div>
  );
}
