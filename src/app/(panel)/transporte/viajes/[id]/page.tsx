import Link from "next/link";
import { notFound } from "next/navigation";
import { requerirUsuario } from "@/lib/sesion";
import { db } from "@/lib/db";
import { fechaLarga } from "@/lib/fechas";
import { dinero, numero } from "@/lib/formato";
import { TIPOS_GASTO_CAMINO } from "@/lib/constantes";
import { Encabezado, Fila, Tabla, Tarjeta } from "@/components/ui/basicos";
import { AgregarCosto } from "@/components/transporte/FormGasto";

export default async function DetalleViaje({ params }: { params: Promise<{ id: string }> }) {
  await requerirUsuario("administrar");
  const id = Number((await params).id);
  const v = await db.viaje.findUnique({ where: { id }, include: { costos: true, operario: true } });
  if (!v) notFound();
  const [veh, paradas] = await Promise.all([
    v.vehiculoId ? db.vehiculo.findUnique({ where: { id: v.vehiculoId } }) : null,
    db.recoleccion.findMany({ where: { rutaId: id }, include: { cliente: true }, orderBy: { ordenEnRuta: "asc" } }),
  ]);
  const total = v.costos.reduce((a, c) => a + c.valor, 0);
  return (
    <>
      <Encabezado titulo={v.tipo === "RECOLECCION" ? "Ruta de recolección" : "Viaje de entrega"} subtitulo={fechaLarga(v.fecha)} volver="/transporte?vista=viajes"
        migas={[{ texto: "Transporte", href: "/transporte" }, { texto: "Viajes", href: "/transporte?vista=viajes" }, { texto: `Viaje ${v.id}` }]} acciones={<AgregarCosto viajeId={v.id} />} />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_340px]">
        <div className="flex flex-col gap-4">
          <Tabla>
            <thead><tr><th>Costo</th><th className="text-right">Valor</th></tr></thead>
            <tbody>
              {v.costos.map((c) => <tr key={c.id}><td>{TIPOS_GASTO_CAMINO[c.tipo]?.texto ?? c.tipo}</td><td className="cifra text-right">{dinero(c.valor)}</td></tr>)}
              {v.costos.length === 0 && <tr><td colSpan={2} className="text-texto-2">Todavía no hay costos. Cada costo pasa solo a Dinero.</td></tr>}
              <tr><td className="font-semibold">Total</td><td className="cifra text-right font-bold">{dinero(total)}</td></tr>
            </tbody>
          </Tabla>
          {paradas.length > 0 && (
            <Tarjeta>
              <h2 className="mb-2 font-semibold">Paradas</h2>
              <ol className="flex flex-col gap-1">{paradas.map((p) => <li key={p.id}>{p.ordenEnRuta}. <Link className="underline" href={`/recolecciones/${p.id}`}>{p.cliente.nombre}</Link> · {p.cliente.barrio}</li>)}</ol>
            </Tarjeta>
          )}
        </div>
        <Tarjeta>
          <dl>
            <Fila etiqueta="Destino">{v.destino || "—"}</Fila>
            <Fila etiqueta="Vehículo">{veh ? `${veh.placa} · ${veh.tipo}` : "—"}</Fila>
            <Fila etiqueta="Conductor">{v.operario?.nombre ?? "—"}</Fila>
            <Fila etiqueta="Km estimados">{v.kmEstimados ? numero(v.kmEstimados) : "—"}</Fila>
            {v.kmOrdenOriginal > v.kmEstimados && <Fila etiqueta="Ahorro de la ruta">{numero(v.kmOrdenOriginal - v.kmEstimados)} km</Fila>}
            <Fila etiqueta="Km reales">{v.kmReales ? numero(v.kmReales) : "—"}</Fila>
            <Fila etiqueta="Combustible estimado">{v.combustibleEstimado ? `${numero(v.galonesEstimados)} galones (${dinero(v.combustibleEstimado)})` : "—"}</Fila>
          </dl>
        </Tarjeta>
      </div>
    </>
  );
}
