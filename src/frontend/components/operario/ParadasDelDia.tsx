import Link from "next/link";
import { Check, Navigation, Phone, X, MapPin, MessageCircle, CircleCheck, ChevronRight, House } from "lucide-react";
import { db } from "@/lib/db";
import { hoy, fechaLarga } from "@/lib/fechas";
import { cantidad } from "@/lib/formato";
import { ESTADOS_RECOLECCION, FRANJAS } from "@/lib/constantes";
import { enlaceComoLlegar } from "@/lib/servicios/ruta";
import { enlaceWhatsApp } from "@/lib/servicios/mensajes";
import { obtenerMateriales } from "@/lib/datos";
import { EstadoVacio, Tarjeta } from "../ui/basicos";
import { BotonEnlace } from "../ui/Boton";
import { ChipMaterial } from "../ui/MaterialIcono";

export async function paradasDe(operarioId: number, fecha = hoy()) {
  return db.recoleccion.findMany({
    where: { operarioId, fechaProgramada: fecha, estado: { in: ["PROGRAMADA", "EN_CAMINO", "RECOLECTADA", "NO_SE_PUDO"] } },
    include: { cliente: true, items: true },
    orderBy: [{ ordenEnRuta: "asc" }, { franja: "asc" }, { id: "asc" }],
  });
}

export async function ParadasDelDia({ operarioId, nombre }: { operarioId: number; nombre: string }) {
  const H = hoy();
  const [paradas, materiales, viaje] = await Promise.all([
    paradasDe(operarioId),
    obtenerMateriales(),
    db.viaje.findFirst({ where: { tipo: "RECOLECCION", fecha: H, operarioId }, orderBy: { id: "desc" }, select: { estado: true } }),
  ]);
  const pendientes = paradas.filter((p) => p.estado === "PROGRAMADA" || p.estado === "EN_CAMINO");
  const cerradas = paradas.filter((p) => !pendientes.includes(p));
  const hechas = paradas.filter((p) => p.estado === "RECOLECTADA").length;
  const mat = (id: number) => materiales.find((m) => m.id === id)!;
  const progreso = paradas.length ? Math.round((cerradas.length / paradas.length) * 100) : 0;
  const siguiente = pendientes[0];
  // Paradas cerradas pero la ruta sin terminar: queda el regreso a la base.
  const regreso = paradas.length > 0 && pendientes.length === 0 && viaje?.estado !== "TERMINADA";

  return (
    <div className="flex flex-col gap-4">
      <section className="relative overflow-hidden rounded-[24px] bg-gradient-to-br from-primario to-primario-oscuro p-5 text-sobre-primario shadow-[0_8px_24px_rgba(20,60,40,0.25)]">
        <p className="text-sm opacity-85 first-letter:uppercase">{fechaLarga(H, false)}</p>
        <h1 className="text-[24px] leading-tight font-bold">Hola, {nombre.split(" ")[0]}</h1>
        <div className="mt-3 flex items-center gap-3">
          <div className="h-3 flex-1 overflow-hidden rounded-full bg-white/25" role="progressbar" aria-valuenow={progreso} aria-valuemin={0} aria-valuemax={100} aria-label="Avance del día">
            <div className="h-full rounded-full bg-white" style={{ width: `${progreso}%` }} />
          </div>
          <b className="shrink-0">{cerradas.length}/{paradas.length}</b>
        </div>
        {regreso && (
          <Link href="/ruta" className="mt-4 flex min-h-16 items-center justify-center gap-2 rounded-full bg-white text-xl font-extrabold text-primario-oscuro shadow">
            <House className="size-7" aria-hidden /> Regreso a la base
          </Link>
        )}
        {pendientes.length > 0 && (
          <Link href="/ruta" className="mt-4 flex min-h-16 items-center justify-center gap-2 rounded-full bg-white text-xl font-extrabold text-primario-oscuro shadow">
            <Navigation className="size-7" aria-hidden /> Navegar ruta
          </Link>
        )}
      </section>

      {paradas.length === 0 ? (
        <EstadoVacio icono={MapPin} titulo="Hoy no tienes paradas" texto="Cuando te asignen una ruta te llegará una notificación." />
      ) : (
        <>
          {pendientes.length === 0 && (
            <Tarjeta destacada className="flex items-center gap-3">
              <CircleCheck className="size-10 text-exito" aria-hidden />
              <p className="text-lg font-bold">{regreso ? `Paradas listas: ${hechas} recolecciones. Vuelve a la base y termina la ruta.` : `¡Terminaste! ${hechas} recolecciones hechas.`}</p>
            </Tarjeta>
          )}

          {siguiente && (
            <section>
              <h2 className="mb-2 px-1 text-xs font-bold tracking-wider text-texto-2 uppercase">Siguiente parada</h2>
              <Tarjeta className="border-2 border-acento">
                <div className="flex items-start gap-3">
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-acento text-xl font-extrabold text-white">{paradas.indexOf(siguiente) + 1}</span>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-xl leading-tight font-bold">{siguiente.cliente.nombre}</h3>
                    <p className="text-texto-2">{siguiente.cliente.direccion} · {siguiente.cliente.barrio}</p>
                    {siguiente.cliente.referencias && <p className="text-sm text-texto-2">📍 {siguiente.cliente.referencias}</p>}
                    {(siguiente.franja || siguiente.cliente.horario) && <p className="text-sm text-texto-2">🕒 {siguiente.franja ? FRANJAS[siguiente.franja].texto : ""}{siguiente.cliente.horario ? ` · ${siguiente.cliente.horario}` : ""}</p>}
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {siguiente.items.map((it) => (
                        <ChipMaterial key={it.id} material={mat(it.materialId)} texto={`${mat(it.materialId).nombre.split(" ")[0]} · ${cantidad(it.cantidadEstimada, mat(it.materialId).unidad)}`} />
                      ))}
                    </div>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  <a href={`tel:${siguiente.cliente.whatsapp}`} className="flex flex-col items-center gap-0.5 text-xs font-semibold"><span className="flex size-12 items-center justify-center rounded-full bg-fondo"><Phone className="size-6" aria-hidden /></span>Llamar</a>
                  <a href={enlaceWhatsApp(siguiente.cliente.whatsapp)} target="_blank" rel="noopener noreferrer" className="flex flex-col items-center gap-0.5 text-xs font-semibold"><span className="flex size-12 items-center justify-center rounded-full bg-[#1DA851] text-white"><MessageCircle className="size-6" aria-hidden /></span>WhatsApp</a>
                  <a href={enlaceComoLlegar(siguiente.cliente)} target="_blank" rel="noopener noreferrer" className="flex flex-col items-center gap-0.5 text-xs font-semibold"><span className="flex size-12 items-center justify-center rounded-full bg-info-suave text-info"><MapPin className="size-6" aria-hidden /></span>Cómo llegar</a>
                </div>
                <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
                  <BotonEnlace href={`/recolecciones/${siguiente.id}/recolectar`} tamano="xl" ancho className="rounded-full" icono={<Check className="size-6" />}>Recolectado</BotonEnlace>
                  <BotonEnlace href={`/recolecciones/${siguiente.id}/no-se-pudo`} variante="secundario" tamano="xl" className="rounded-full" icono={<X className="size-6" />}>No</BotonEnlace>
                </div>
              </Tarjeta>
            </section>
          )}

          {pendientes.length > 1 && (
            <section>
              <h2 className="mb-2 px-1 text-xs font-bold tracking-wider text-texto-2 uppercase">Después ({pendientes.length - 1})</h2>
              <ol className="flex flex-col gap-2">
                {pendientes.slice(1).map((p) => (
                  <li key={p.id}>
                    <Link href={`/recolecciones/${p.id}/recolectar`} className="flex items-center gap-3 rounded-[16px] bg-superficie p-3 shadow-[0_2px_10px_rgba(20,40,30,0.06)]">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primario font-bold text-sobre-primario">{paradas.indexOf(p) + 1}</span>
                      <span className="min-w-0 flex-1"><b className="block truncate">{p.cliente.nombre}</b><span className="block truncate text-sm text-texto-2">{p.cliente.barrio}{p.franja ? ` · ${FRANJAS[p.franja].texto}` : ""}</span></span>
                      <ChevronRight className="size-5 shrink-0 text-texto-2" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {cerradas.length > 0 && (
            <details className="rounded-[16px] bg-superficie p-3">
              <summary className="flex cursor-pointer list-none items-center gap-2 font-semibold"><CircleCheck className="size-5 text-exito" aria-hidden /> Cerradas ({cerradas.length})</summary>
              <ul className="mt-2 flex flex-col gap-1">
                {cerradas.map((p) => (
                  <li key={p.id} className="flex items-center gap-3 py-1">
                    <span className={`flex size-8 shrink-0 items-center justify-center rounded-full ${p.estado === "RECOLECTADA" ? "bg-exito-suave text-exito" : "bg-aviso-suave text-aviso-texto"}`}>
                      {p.estado === "RECOLECTADA" ? <Check className="size-5" aria-label="Recolectada" /> : <X className="size-5" aria-label="No se pudo" />}
                    </span>
                    <span className="min-w-0 flex-1"><b className="block truncate">{p.cliente.nombre}</b><span className="text-sm text-texto-2">{ESTADOS_RECOLECCION[p.estado].texto}{p.motivoNoSePudo ? ` · ${p.motivoNoSePudo}` : ""}</span></span>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </>
      )}
    </div>
  );
}
