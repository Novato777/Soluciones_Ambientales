import Link from "next/link";
import { Eye, MessageCircle, Route, Truck, MapPin, CircleCheck } from "lucide-react";
import { db } from "@/lib/db";
import { hoy } from "@/lib/fechas";
import { enlaceWhatsApp } from "@/lib/servicios/mensajes";

const PENDIENTE = ["PROGRAMADA", "EN_CAMINO"];

/** Tarjetas con la ruta de hoy de cada conductor: avance, siguiente parada y botón para verla en vivo. */
export async function RutasDeHoy() {
  const H = hoy();
  const [conductores, paradas, viajes] = await Promise.all([
    db.usuario.findMany({ where: { rol: "OPERARIO", activo: true }, select: { id: true, nombre: true, whatsapp: true, ubicacionEn: true }, orderBy: { nombre: "asc" } }),
    db.recoleccion.findMany({
      where: { fechaProgramada: H, operarioId: { not: null }, estado: { in: ["PROGRAMADA", "EN_CAMINO", "RECOLECTADA", "NO_SE_PUDO"] } },
      select: { operarioId: true, estado: true, cliente: { select: { nombre: true, barrio: true } } },
      orderBy: [{ ordenEnRuta: "asc" }, { id: "asc" }],
    }),
    db.viaje.findMany({ where: { tipo: "RECOLECCION", fecha: H }, select: { operarioId: true, vehiculoId: true }, orderBy: { id: "desc" } }),
  ]);
  const vehiculos = await db.vehiculo.findMany({ where: { id: { in: viajes.map((v) => v.vehiculoId).filter((x): x is number => !!x) } }, select: { id: true, placa: true } });
  const ahora = Date.now();

  return (
    <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
      {conductores.map((c) => {
        const suyas = paradas.filter((p) => p.operarioId === c.id);
        const hechas = suyas.filter((p) => !PENDIENTE.includes(p.estado)).length;
        const siguiente = suyas.find((p) => PENDIENTE.includes(p.estado));
        const placa = vehiculos.find((v) => v.id === viajes.find((x) => x.operarioId === c.id)?.vehiculoId)?.placa;
        const enVivo = !!c.ubicacionEn && ahora - c.ubicacionEn.getTime() < 120_000;
        const pct = suyas.length ? Math.round((hechas / suyas.length) * 100) : 0;
        return (
          <li key={c.id} className="rounded-[18px] bg-superficie p-4 shadow-[0_2px_10px_rgba(20,40,30,0.06)]">
            <div className="flex items-center gap-3">
              <span className="relative flex size-12 shrink-0 items-center justify-center rounded-full bg-primario-suave text-primario">
                <Truck className="size-6" aria-hidden />
                {enVivo && <span className="latido absolute -top-0.5 -right-0.5 size-3.5 rounded-full bg-exito ring-2 ring-superficie" title="En vivo" />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-lg leading-tight font-bold">{c.nombre}</p>
                <p className="text-sm text-texto-2">{placa ? `${placa} · ` : ""}{enVivo ? "En vivo" : "Sin señal ahora"}</p>
              </div>
              {c.whatsapp && (
                <a href={enlaceWhatsApp(c.whatsapp)} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp a ${c.nombre}`} className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#1DA851] text-white">
                  <MessageCircle className="size-5" aria-hidden />
                </a>
              )}
            </div>
            {suyas.length ? (
              <>
                <div className="mt-3 flex items-center gap-2 text-sm font-semibold">
                  <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-fondo"><span className="block h-full rounded-full bg-primario" style={{ width: `${pct}%` }} /></span>
                  <span className="shrink-0">{hechas} de {suyas.length}</span>
                </div>
                <p className="mt-2 flex items-center gap-1.5 truncate text-sm">
                  {siguiente ? <><MapPin className="size-4 shrink-0 text-acento" aria-hidden /> Sigue: <b className="truncate">{siguiente.cliente.nombre}</b><span className="truncate text-texto-2">· {siguiente.cliente.barrio}</span></>
                    : <><CircleCheck className="size-4 shrink-0 text-exito" aria-hidden /> Terminó la ruta</>}
                </p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Link href={`/ruta?conductor=${c.id}`} className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-primario font-bold text-sobre-primario">
                    <Eye className="size-5" aria-hidden /> Ver ruta
                  </Link>
                  <Link href="/mapa/ruta" className="flex min-h-12 items-center justify-center gap-2 rounded-full border border-borde font-bold">
                    <Route className="size-5" aria-hidden /> Cambiar
                  </Link>
                </div>
              </>
            ) : (
              <Link href="/mapa/ruta" className="mt-3 flex min-h-12 items-center justify-center gap-2 rounded-full border border-dashed border-borde font-semibold text-texto-2">
                <Route className="size-5" aria-hidden /> Sin ruta hoy · Armar una
              </Link>
            )}
          </li>
        );
      })}
      {conductores.length === 0 && (
        <li className="rounded-[18px] bg-superficie p-5 text-center text-texto-2">
          No hay conductores. Créalos en <Link href="/configuracion/usuarios?nuevo=1" className="font-semibold text-primario-oscuro underline">Usuarios</Link>.
        </li>
      )}
    </ul>
  );
}
