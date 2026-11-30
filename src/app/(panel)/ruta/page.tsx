import { notFound, redirect } from "next/navigation";
import { requerirUsuario } from "@/lib/sesion";
import { db } from "@/lib/db";
import { obtenerEmpresa, obtenerMateriales } from "@/lib/datos";
import { hoy } from "@/lib/fechas";
import { cantidad } from "@/lib/formato";
import { paradasDe } from "@/components/operario/ParadasDelDia";
import { NavegacionEnVivo } from "@/components/operario/NavegacionEnVivo";

export const metadata = { title: "Navegar" };

/**
 * Navegación en vivo del conductor: pantalla completa, como Waze o Google Maps.
 * El administrador entra con ?conductor=ID y ve la ruta de ese conductor (sin enviar su propio GPS).
 */
export default async function MiRuta({ searchParams }: { searchParams: Promise<{ conductor?: string }> }) {
  const u = await requerirUsuario("operacion");
  const sp = await searchParams;
  let conductorId = u.id;
  let vista: { nombre: string; id: number; ubicacion: { lat: number; lng: number; minutos: number } | null } | null = null;
  if (u.rol === "ADMIN") {
    const id = Number(sp.conductor);
    if (!id) redirect("/mapa?vista=rutas");
    const c = await db.usuario.findUnique({ where: { id }, select: { id: true, nombre: true, latActual: true, lngActual: true, ubicacionEn: true } });
    if (!c) notFound();
    conductorId = c.id;
    const minutos = c.ubicacionEn ? Math.round((Date.now() - c.ubicacionEn.getTime()) / 60000) : null;
    vista = {
      id: c.id,
      nombre: c.nombre,
      // Solo se usa la ubicación si es de las últimas 2 horas; si no, la ruta se dibuja desde la base.
      ubicacion: c.latActual !== null && c.lngActual !== null && minutos !== null && minutos < 120 ? { lat: c.latActual, lng: c.lngActual, minutos } : null,
    };
  }
  const [empresa, paradas, viaje, materiales] = await Promise.all([
    obtenerEmpresa(),
    paradasDe(conductorId),
    db.viaje.findFirst({ where: { tipo: "RECOLECCION", fecha: hoy(), operarioId: conductorId }, orderBy: { id: "desc" } }),
    obtenerMateriales(),
  ]);
  const pendientes = paradas.filter((p) => ["PROGRAMADA", "EN_CAMINO"].includes(p.estado));
  const mat = (id: number) => materiales.find((m) => m.id === id);
  return (
    <NavegacionEnVivo
      total={paradas.length}
      hechas={paradas.length - pendientes.length}
      base={{ lat: empresa.baseLat, lng: empresa.baseLng }}
      volverBase={viaje?.terminaEnBase ?? false}
      terminada={viaje?.estado === "TERMINADA"}
      vista={vista}
      paradas={pendientes.map((p) => ({
        id: p.id,
        cliente: p.cliente.nombre,
        direccion: p.cliente.direccion,
        barrio: p.cliente.barrio,
        referencias: p.cliente.referencias,
        whatsapp: p.cliente.whatsapp,
        lat: p.cliente.lat,
        lng: p.cliente.lng,
        materiales: p.items.map((i) => { const m = mat(i.materialId); return m ? `${m.nombre.split(" ")[0]} ${cantidad(i.cantidadEstimada, m.unidad)}` : ""; }).filter(Boolean).join(" · "),
      }))}
    />
  );
}
