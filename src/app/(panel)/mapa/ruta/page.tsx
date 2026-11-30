import { requerirUsuario } from "@/lib/sesion";
import { db } from "@/lib/db";
import { obtenerEmpresa, obtenerMateriales } from "@/lib/datos";
import { hoy } from "@/lib/fechas";
import { aKg } from "@/lib/servicios/ganancia";
import { PestanasRutas } from "@/components/mapa/PestanasRutas";
import { PlanificadorRuta } from "@/components/mapa/PlanificadorRuta";

export const metadata = { title: "Armar ruta" };

export default async function RutaDelDia({ searchParams }: { searchParams: Promise<{ fecha?: string }> }) {
  await requerirUsuario("administrar");
  const sp = await searchParams;
  const fecha = sp.fecha && /^\d{4}-\d{2}-\d{2}$/.test(sp.fecha) ? sp.fecha : hoy();
  const [empresa, materiales, recs, vehiculos, operarios, clientes] = await Promise.all([
    obtenerEmpresa(),
    obtenerMateriales(),
    db.recoleccion.findMany({
      where: { OR: [{ fechaProgramada: fecha, estado: { in: ["PROGRAMADA", "EN_CAMINO", "RECOLECTADA"] } }, { estado: "NUEVA" }] },
      include: { cliente: true, items: true }, orderBy: { id: "asc" },
    }),
    db.vehiculo.findMany({ where: { activo: true }, orderBy: { id: "asc" } }),
    db.usuario.findMany({ where: { rol: "OPERARIO", activo: true }, select: { id: true, nombre: true, latActual: true, lngActual: true, ubicacionEn: true }, orderBy: { nombre: "asc" } }),
    db.cliente.findMany({ where: { archivado: false }, select: { id: true, nombre: true, barrio: true }, orderBy: { nombre: "asc" } }),
  ]);
  const mat = (id: number) => materiales.find((m) => m.id === id)!;
  const ahora = Date.now();
  return (
    <>
      <PestanasRutas activa="ruta" />
      <PlanificadorRuta
        key={fecha}
        fecha={fecha}
        hoy={hoy()}
        base={{ lat: empresa.baseLat, lng: empresa.baseLng }}
        factor={empresa.factorCalle}
        precioGalon={empresa.precioGalon}
        picoPlaca={empresa.picoPlacaTexto}
        vehiculos={vehiculos.map((v) => ({ id: v.id, placa: v.placa, tipo: v.tipo, kmPorGalon: v.kmPorGalon, capacidadKg: v.capacidadKg, conductorId: v.conductorId }))}
        operarios={operarios.map((o) => ({
          id: o.id, nombre: o.nombre,
          // Ubicación reciente (menos de 1 hora): la ruta puede salir desde donde está el conductor.
          ubicacion: o.latActual !== null && o.lngActual !== null && o.ubicacionEn && ahora - o.ubicacionEn.getTime() < 3600_000
            ? { lat: o.latActual, lng: o.lngActual, minutos: Math.round((ahora - o.ubicacionEn.getTime()) / 60000) } : null,
        }))}
        clientes={clientes}
        paradas={recs.map((r) => {
          const m = mat(r.items[0]?.materialId ?? materiales[0].id);
          return {
            id: r.id, codigo: r.codigo, cliente: r.cliente.nombre, barrio: r.cliente.barrio, lat: r.cliente.lat, lng: r.cliente.lng, franja: r.franja ?? r.franjaSolicitada, estado: r.estado,
            kg: Math.round(r.items.reduce((a, i) => a + aKg(i.cantidadReal ?? i.cantidadEstimada, mat(i.materialId)), 0)), color: m.color, icono: m.icono,
            vehiculoId: r.vehiculoId, operarioId: r.operarioId, ordenEnRuta: r.ordenEnRuta,
          };
        })}
      />
    </>
  );
}
