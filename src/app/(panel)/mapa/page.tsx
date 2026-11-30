import Link from "next/link";
import { Route, Clock, CalendarClock, LayoutGrid } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { requerirUsuario } from "@/lib/sesion";
import { db } from "@/lib/db";
import { obtenerEmpresa, obtenerMateriales } from "@/lib/datos";
import { hoy, sumarDias, fechaCorta, relativo } from "@/lib/fechas";
import { escaparHtml as esc } from "@/lib/formato";
import { enlaceWhatsApp } from "@/lib/servicios/mensajes";
import { enlaceComoLlegar } from "@/lib/servicios/ruta";
import { MapaGeneral, type PuntoMapa } from "@/components/mapa";
import { ConductoresEnVivo } from "@/components/mapa/ConductoresEnVivo";
import { RutasDeHoy } from "@/components/mapa/RutasDeHoy";
import { PestanasRutas } from "@/components/mapa/PestanasRutas";
import { Deslizable } from "@/components/ui/simples";

export const metadata = { title: "Mapa y rutas" };

const boton = (href: string, texto: string, externo = false, fuerte = false) =>
  `<a href="${esc(href)}" ${externo ? 'target="_blank" rel="noopener"' : ""} style="display:inline-flex;align-items:center;min-height:40px;margin:6px 4px 0 0;padding:0 12px;border-radius:999px;background:${fuerte ? "#1B7A4B" : "#E7F4EC"};color:${fuerte ? "#fff" : "#145C39"};font-weight:700;text-decoration:none">${texto}</a>`;

export default async function Mapa({ searchParams }: { searchParams: Promise<{ material?: string; filtro?: string; vista?: string }> }) {
  await requerirUsuario("administrar");
  const sp = await searchParams;
  if (sp.vista === "rutas") {
    return (
      <>
        <PestanasRutas activa="rutas" />
        <RutasDeHoy />
      </>
    );
  }
  const H = hoy();
  const where: Prisma.ClienteWhereInput = {
    archivado: false,
    ...(sp.material ? { materiales: { some: { materialId: Number(sp.material) } } } : {}),
    ...(sp.filtro === "pendiente" ? { recolecciones: { some: { estado: { in: ["NUEVA", "PROGRAMADA", "EN_CAMINO"] } } } } : {}),
    ...(sp.filtro === "semana" ? { recordatorios: { some: { proximaFecha: { lte: sumarDias(H, 7) } } } } : {}),
  };
  const [empresa, materiales, clientes, compradores] = await Promise.all([
    obtenerEmpresa(),
    obtenerMateriales(),
    db.cliente.findMany({ where, include: { materiales: true, recordatorios: true, tipoCliente: true, recolecciones: { where: { estado: { in: ["NUEVA", "PROGRAMADA", "EN_CAMINO"] } }, take: 1 } } }),
    db.comprador.findMany({ where: { archivado: false, lat: { not: null } } }),
  ]);
  const puntos: PuntoMapa[] = [
    { id: "base", lat: empresa.baseLat, lng: empresa.baseLng, color: "#145C39", icono: "base", titulo: `${empresa.nombre} (base)`, html: `<b>${esc(empresa.nombre)}</b><br>Base` },
    ...clientes.map((c) => {
      const m = materiales.find((x) => x.id === c.materiales[0]?.materialId) ?? materiales[0];
      const prox = c.recordatorios.map((r) => r.proximaFecha).sort()[0];
      const pend = c.recolecciones[0];
      return {
        id: c.id, lat: c.lat, lng: c.lng, color: m.color, icono: m.icono, titulo: c.nombre,
        html: `<div style="font-family:inherit;font-size:15px;line-height:1.35"><b style="font-size:17px">${esc(c.nombre)}</b><br><span style="color:#5E6B63">${esc(c.direccion)}, ${esc(c.barrio)}</span><br>` +
          (pend ? `📋 ${pend.fechaProgramada ? `Programada ${fechaCorta(pend.fechaProgramada)}` : "Pedido sin programar"}<br>` : prox ? `🗓️ Próxima: ${fechaCorta(prox)} (${relativo(prox)})<br>` : "") +
          boton(`/clientes/${c.id}`, "Ver", false, true) + boton(enlaceWhatsApp(c.whatsapp), "WhatsApp", true) + boton(enlaceComoLlegar(c), "Ir", true) + boton(`/recolecciones/nueva?cliente=${c.id}`, "+ Recolección") + "</div>",
      };
    }),
    ...compradores.map((c) => ({ id: `c${c.id}`, lat: c.lat!, lng: c.lng!, color: "#5E6B63", icono: "comprador", titulo: c.nombre, html: `<b>${esc(c.nombre)}</b><br>Comprador · ${esc(c.ciudad)}<br>${boton(`/comercio/compradores/${c.id}`, "Ver")}` })),
  ];
  const chip = (activo: boolean) => `flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-4 font-semibold whitespace-nowrap ${activo ? "bg-primario text-sobre-primario" : "border border-borde bg-superficie"}`;
  const url = (k: string, v?: string) => {
    const p = new URLSearchParams(Object.entries({ ...sp, [k]: v }).filter(([, x]) => x) as [string, string][]);
    return `/mapa?${p}`;
  };
  return (
    <>
      <PestanasRutas activa="mapa" />
      <Deslizable etiqueta="Filtros" className="-mx-3 mb-3 px-3 sm:mx-0 sm:px-0">
        <Link href="/mapa" className={chip(!sp.material && !sp.filtro)}><LayoutGrid className="size-4" aria-hidden /> Todos <span className="text-sm opacity-75">{!sp.material && !sp.filtro ? clientes.length : ""}</span></Link>
        <Link href={url("filtro", sp.filtro === "pendiente" ? undefined : "pendiente")} className={chip(sp.filtro === "pendiente")}><Clock className="size-4" aria-hidden /> Pendientes</Link>
        <Link href={url("filtro", sp.filtro === "semana" ? undefined : "semana")} className={chip(sp.filtro === "semana")}><CalendarClock className="size-4" aria-hidden /> Esta semana</Link>
        {materiales.filter((m) => m.activo).map((m) => (
          <Link key={m.id} href={url("material", sp.material === String(m.id) ? undefined : String(m.id))} className={chip(sp.material === String(m.id))}>
            <span className="inline-block size-3 rounded-full ring-2 ring-white" style={{ background: m.color }} aria-hidden />{m.nombre.split(" ")[0]}
          </Link>
        ))}
      </Deslizable>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_340px]">
        <div>
          <MapaGeneral puntos={puntos.filter((p) => p.icono !== "comprador" || !sp.material)} centro={[empresa.baseLat, empresa.baseLng]} alto="max(360px, calc(100dvh - 300px))" agrupar conductores />
          <p className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm text-texto-2">
            <span>● Cliente</span><span>■ Comprador</span><span>🏠 Base</span><span>🚚 Conductor</span>
          </p>
        </div>
        <section>
          <h2 className="mb-2 text-lg font-bold">Conductores</h2>
          <ConductoresEnVivo />
          <Link href="/mapa?vista=rutas" className="mt-3 flex min-h-12 items-center justify-center gap-2 rounded-full border border-borde bg-superficie font-bold">
            Ver rutas de hoy
          </Link>
          <Link href="/mapa/ruta" className="mt-3 flex min-h-14 items-center justify-center gap-2 rounded-full bg-primario text-lg font-bold text-sobre-primario shadow-sm">
            <Route className="size-6" aria-hidden /> Armar ruta del día
          </Link>
        </section>
      </div>
    </>
  );
}
