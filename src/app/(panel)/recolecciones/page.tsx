import Link from "next/link";
import { Plus, Share2, Inbox, Globe, Phone, Bell, CalendarCheck, Truck, CircleCheck, LayoutGrid, Sun, TriangleAlert, Ban } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { requerirUsuario } from "@/lib/sesion";
import { db } from "@/lib/db";
import { obtenerMateriales } from "@/lib/datos";
import { opcionesProgramar } from "@/lib/opciones";
import { hoy, sumarDias, fechaCorta, relativo } from "@/lib/fechas";
import { dinero, cantidad } from "@/lib/formato";
import { ESTADOS_RECOLECCION, FRANJAS } from "@/lib/constantes";
import { Chip, EstadoVacio, Pestanas } from "@/components/ui/basicos";
import { ComoFunciona } from "@/components/ui/ComoFunciona";
import { BotonEnlace } from "@/components/ui/Boton";
import { ChipMaterial } from "@/components/ui/MaterialIcono";
import { Programar } from "@/components/recolecciones/Programar";
import { ListaCorta } from "@/components/ui/simples";

export const metadata = { title: "Pedidos" };

const COLUMNAS = [
  { clave: "NUEVA", titulo: "Nuevas", icono: Inbox },
  { clave: "PROGRAMADA", titulo: "Programadas", icono: CalendarCheck },
  { clave: "EN_CAMINO", titulo: "En camino", icono: Truck },
  { clave: "RECOLECTADA", titulo: "Hechas", icono: CircleCheck },
] as const;

export default async function Bandeja({ searchParams }: { searchParams: Promise<{ col?: string; vista?: string }> }) {
  await requerirUsuario("administrar");
  const sp = await searchParams;
  const H = hoy();
  const vista = sp.vista ?? "tablero";
  let where: Prisma.RecoleccionWhereInput = {
    OR: [
      { estado: { in: ["NUEVA", "PROGRAMADA", "EN_CAMINO"] } },
      { estado: "RECOLECTADA", recolectadaEn: { gte: new Date(`${sumarDias(H, -3)}T00:00:00-05:00`) } },
    ],
  };
  if (vista === "hoy") where = { fechaProgramada: H };
  if (vista === "sin-cerrar") where = { estado: { in: ["PROGRAMADA", "EN_CAMINO"] }, fechaProgramada: { lt: H } };
  if (vista === "otras") where = { estado: { in: ["NO_SE_PUDO", "CANCELADA"] } };
  const [recs, materiales, opciones, conteos] = await Promise.all([
    db.recoleccion.findMany({ where, include: { cliente: true, items: true, operario: true }, orderBy: [{ fechaProgramada: "asc" }, { creadoEn: "desc" }], take: 300 }),
    obtenerMateriales(),
    opcionesProgramar(),
    db.recoleccion.groupBy({ by: ["estado"], _count: true }),
  ]);
  const mat = (id: number) => materiales.find((m) => m.id === id)!;
  // En el celular se abre la primera columna que tenga algo (Nuevas si hay pedidos nuevos).
  const col = sp.col ?? COLUMNAS.find((c) => recs.some((r) => r.estado === c.clave))?.clave ?? "NUEVA";
  const n = (e: string) => conteos.find((c) => c.estado === e)?._count ?? 0;

  const tarjeta = (r: (typeof recs)[number]) => {
    const est = ESTADOS_RECOLECCION[r.estado];
    const ganancia = (r.valorReal ?? r.valorEstimado) - (r.pagoClienteReal ?? r.pagoClienteEstimado) - r.transporteEstimado;
    const OrigenIcono = r.origen === "ENLACE" ? Globe : r.origen === "RECORDATORIO" ? Bell : Phone;
    const atrasada = ["PROGRAMADA", "EN_CAMINO"].includes(r.estado) && r.fechaProgramada && r.fechaProgramada < H;
    return (
      <li key={r.id} className="flex flex-col gap-1.5 rounded-[18px] bg-superficie p-3 shadow-[0_2px_10px_rgba(20,40,30,0.06)]">
        <Link href={`/recolecciones/${r.id}`} className="flex flex-col gap-1.5">
          <span className="flex items-center justify-between gap-2">
            <b className="min-w-0 truncate text-[17px] leading-tight">{r.cliente.nombre}</b>
            {atrasada ? <Chip tono="peligro">Atrasado</Chip> : <Chip tono={est.tono}>{est.texto}</Chip>}
          </span>
          <span className="flex flex-wrap gap-1">
            {r.items.filter((i) => (i.cantidadReal ?? i.cantidadEstimada) > 0).map((i) => <ChipMaterial key={i.id} material={mat(i.materialId)} texto={`${mat(i.materialId).nombre.split(" ")[0]} ${cantidad(i.cantidadReal ?? i.cantidadEstimada, mat(i.materialId).unidad)}`} />)}
          </span>
          <span className="flex items-center justify-between gap-2 text-sm text-texto-2">
            <span className="min-w-0 truncate">
              <OrigenIcono className="mr-1 inline size-4 align-[-3px]" aria-label={r.origen === "ENLACE" ? "Pedida por el enlace" : "Creada a mano"} />
              {r.fechaProgramada ? mayuscula(relativo(r.fechaProgramada)) : r.fechaSolicitada ? `Pidió ${fechaCorta(r.fechaSolicitada)}` : "Sin fecha"}
              {(r.franja ?? r.franjaSolicitada) && ` · ${FRANJAS[(r.franja ?? r.franjaSolicitada)!].corto}`}
              {r.operario && ` · 🚚 ${r.operario.nombre.split(" ")[0]}`}
              {r.cliente.barrio && ` · ${r.cliente.barrio}`}
            </span>
            <b className={`cifra shrink-0 ${ganancia >= 0 ? "text-exito" : "text-peligro"}`} title={r.valorReal !== null ? "Dejó" : "Deja aprox."}>{dinero(ganancia)}</b>
          </span>
        </Link>
        {r.estado === "NUEVA" && <Programar ancho recoleccion={{ id: r.id, codigo: r.codigo, cliente: r.cliente.nombre, fechaSolicitada: r.fechaSolicitada, franja: r.franjaSolicitada, operarioId: null, vehiculoId: null }} opciones={opciones} />}
      </li>
    );
  };

  const pestanasVista = (
    <Pestanas activa={vista} items={[
      { clave: "tablero", texto: "Todos", href: "/recolecciones", icono: LayoutGrid },
      { clave: "hoy", texto: "Hoy", href: "/recolecciones?vista=hoy", icono: Sun },
      { clave: "sin-cerrar", texto: "Atrasados", href: "/recolecciones?vista=sin-cerrar", icono: TriangleAlert },
      { clave: "otras", texto: "No se pudo", href: "/recolecciones?vista=otras", cuenta: n("NO_SE_PUDO"), icono: Ban },
    ]} />
  );

  return (
    <>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h1 className="text-[22px] font-bold sm:text-[28px]">Pedidos</h1>
        <div className="flex items-center gap-2">
          <ComoFunciona clave="recolecciones" />
          <BotonEnlace href="/recolecciones/nueva" className="rounded-full" icono={<Plus className="size-5" />}>Nuevo</BotonEnlace>
        </div>
      </div>
      {pestanasVista}
      {vista === "tablero" ? (
        <>
          <nav className="mb-3 grid grid-cols-4 gap-1 rounded-[18px] bg-superficie p-1 shadow-[0_2px_10px_rgba(20,40,30,0.06)] xl:hidden" aria-label="Estados">
            {COLUMNAS.map((c) => {
              const cuantos = recs.filter((r) => r.estado === c.clave).length;
              return (
                <Link key={c.clave} href={`/recolecciones?col=${c.clave}`} aria-current={col === c.clave ? "page" : undefined}
                  className={`relative flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-[14px] text-xs font-bold ${col === c.clave ? "bg-primario text-sobre-primario" : "text-texto-2"}`}>
                  <c.icono className="size-6" aria-hidden />
                  {c.titulo}
                  {cuantos > 0 && <span className={`absolute top-1 right-1 flex min-w-5 items-center justify-center rounded-full px-1 text-[11px] ${c.clave === "NUEVA" ? "bg-peligro text-white" : col === c.clave ? "bg-white/25" : "bg-fondo"}`}>{cuantos}</span>}
                </Link>
              );
            })}
          </nav>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-4">
            {COLUMNAS.map((c) => {
              const lista = recs.filter((r) => r.estado === c.clave);
              return (
                <section key={c.clave} className={`${col === c.clave ? "" : "hidden"} xl:block`}>
                  <h2 className="mb-2 hidden items-center justify-between font-semibold xl:flex">{c.titulo} <span className="rounded-full bg-fondo px-2 text-sm">{lista.length}</span></h2>
                  {lista.length === 0 ? (
                    <div className="flex flex-col items-center gap-2 rounded-[18px] border border-dashed border-borde bg-superficie/60 px-4 py-6 text-center text-texto-2">
                      <c.icono className="size-8 opacity-60" aria-hidden />
                      <p>{c.clave === "NUEVA" ? "No hay pedidos nuevos." : "Nada por aquí."}</p>
                      {c.clave === "NUEVA" && <Link href="/configuracion/enlace" className="flex min-h-11 items-center gap-1.5 rounded-full px-3 font-semibold text-primario-oscuro hover:bg-primario-suave"><Share2 className="size-4" aria-hidden /> Compartir mi enlace</Link>}
                    </div>
                  ) : (
                    <ListaCorta mostrar={8} className="flex flex-col gap-2">{lista.map(tarjeta)}</ListaCorta>
                  )}
                  {c.clave === "RECOLECTADA" && lista.length > 0 && <p className="mt-2 text-center text-sm text-texto-2">Últimos 3 días</p>}
                </section>
              );
            })}
          </div>
        </>
      ) : recs.length === 0 ? (
        <EstadoVacio icono={Inbox} titulo={vista === "hoy" ? "No hay recolecciones para hoy" : vista === "sin-cerrar" ? "¡Todo cerrado! No hay recolecciones atrasadas" : "No hay recolecciones en esta lista"}
          accion={<BotonEnlace href="/recolecciones/nueva" icono={<Plus className="size-5" />}>Nueva recolección</BotonEnlace>} />
      ) : (
        <ListaCorta mostrar={12} className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">{recs.map(tarjeta)}</ListaCorta>
      )}
    </>
  );
}

const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
