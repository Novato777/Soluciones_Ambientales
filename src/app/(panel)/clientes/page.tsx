import { Suspense } from "react";
import Link from "next/link";
import { Plus, Users, MessageCircle, Archive, LayoutGrid } from "lucide-react";
import { iconoTipo } from "@/components/clientes/iconoTipo";
import type { Prisma } from "@prisma/client";
import { requerirUsuario } from "@/lib/sesion";
import { db } from "@/lib/db";
import { obtenerMateriales } from "@/lib/datos";
import { hoy, diferenciaDias } from "@/lib/fechas";
import { soloDigitos } from "@/lib/formato";
import { semaforo } from "@/lib/servicios/recordatorios";
import { enlaceWhatsApp } from "@/lib/servicios/mensajes";
import { EstadoVacio } from "@/components/ui/basicos";
import { BotonEnlace } from "@/components/ui/Boton";
import { IconoMaterial } from "@/components/ui/MaterialIcono";
import { BuscadorInstantaneo } from "@/components/ui/BuscadorInstantaneo";
import { Deslizable, ListaCorta } from "@/components/ui/simples";

export const metadata = { title: "Clientes" };

const TONO_PROXIMA: Record<string, string> = {
  peligro: "bg-peligro-suave text-peligro-texto",
  aviso: "bg-aviso-suave text-aviso-texto",
  acento: "bg-acento-suave text-[#7a5200]",
  exito: "bg-exito-suave text-[#14663b]",
};

export default async function Clientes({ searchParams }: { searchParams: Promise<{ q?: string; tipo?: string; material?: string; vista?: string }> }) {
  const u = await requerirUsuario("clientes_ver");
  const sp = await searchParams;
  const esAdmin = u.rol === "ADMIN";
  const archivados = sp.vista === "archivados";
  const q = (sp.q ?? "").trim();
  const digitos = soloDigitos(q);
  const where: Prisma.ClienteWhereInput = {
    archivado: archivados,
    ...(q ? { OR: [{ nombre: { contains: q } }, { barrio: { contains: q } }, { contacto: { contains: q } }, { direccion: { contains: q } }, ...(digitos.length >= 3 ? [{ whatsapp: { contains: digitos } }] : [])] } : {}),
    ...(sp.tipo ? { tipoClienteId: Number(sp.tipo) } : {}),
    ...(sp.material ? { materiales: { some: { materialId: Number(sp.material) } } } : {}),
  };
  const [clientes, tipos, materiales, totalArchivados] = await Promise.all([
    db.cliente.findMany({ where, include: { tipoCliente: true, materiales: true, recordatorios: true }, orderBy: { nombre: "asc" } }),
    db.tipoCliente.findMany({ where: { activo: true }, orderBy: { orden: "asc" } }),
    obtenerMateriales(true),
    esAdmin ? db.cliente.count({ where: { archivado: true } }) : 0,
  ]);
  const H = hoy();
  const mat = (id: number) => materiales.find((m) => m.id === id);
  const hayFiltros = !!(q || sp.tipo || sp.material);
  // Un toque = activa el filtro; otro toque = lo quita.
  const url = (k: "tipo" | "material" | "vista", v: string) => {
    const p = new URLSearchParams(Object.entries(sp).filter(([, x]) => x) as [string, string][]);
    if (p.get(k) === v) p.delete(k);
    else p.set(k, v);
    return `/clientes${p.size ? `?${p}` : ""}`;
  };
  const chip = (activo: boolean) => `flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-4 font-semibold whitespace-nowrap ${activo ? "bg-primario text-sobre-primario" : "border border-borde bg-superficie"}`;

  return (
    <>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h1 className="text-[22px] font-bold sm:text-[28px]">{archivados ? "Archivados" : "Clientes"} <span className="text-lg font-semibold text-texto-2">{clientes.length}</span></h1>
        {esAdmin && <BotonEnlace href="/clientes/nuevo" className="rounded-full" icono={<Plus className="size-5" />}>Nuevo</BotonEnlace>}
      </div>

      <div className="sticky top-[calc(env(safe-area-inset-top)+56px)] z-[700] -mx-3 bg-fondo/95 px-3 pt-1 pb-2 backdrop-blur md:top-16">
        <Suspense><BuscadorInstantaneo placeholder="Nombre, teléfono o barrio" /></Suspense>
        <Deslizable etiqueta="Filtros" className="mt-2">
          <Link href={archivados ? "/clientes?vista=archivados" : "/clientes"} className={chip(!sp.tipo && !sp.material)}><LayoutGrid className="size-4" aria-hidden /> Todos</Link>
          {tipos.map((t) => {
            const I = iconoTipo(t.nombre);
            return <Link key={t.id} href={url("tipo", String(t.id))} className={chip(sp.tipo === String(t.id))}><I className="size-4" aria-hidden />{t.nombre}</Link>;
          })}
          {materiales.map((m) => (
            <Link key={m.id} href={url("material", String(m.id))} className={chip(sp.material === String(m.id))}>
              <span className="inline-block size-3 rounded-full ring-2 ring-white" style={{ background: m.color }} aria-hidden />{m.nombre.split(" ")[0]}
            </Link>
          ))}
          {esAdmin && (archivados || totalArchivados > 0) && (
            <Link href={archivados ? "/clientes" : "/clientes?vista=archivados"} className={chip(archivados)}><Archive className="size-4" aria-hidden /> Archivados {totalArchivados}</Link>
          )}
        </Deslizable>
      </div>

      {clientes.length === 0 ? (
        <EstadoVacio
          icono={Users}
          titulo={hayFiltros ? "No encontramos clientes" : archivados ? "No hay clientes archivados" : "Todavía no tienes clientes"}
          texto={hayFiltros ? "Prueba con otra palabra o toca «Todos»." : undefined}
          accion={esAdmin && !archivados && !hayFiltros && <BotonEnlace href="/clientes/nuevo" icono={<Plus className="size-5" />}>Nuevo cliente</BotonEnlace>}
        />
      ) : (
        <ListaCorta mostrar={20} className="grid grid-cols-1 gap-2 lg:grid-cols-2">
          {clientes.map((c) => {
            const prox = c.recordatorios.filter((r) => r.estado !== "HECHO").map((r) => r.proximaFecha).sort()[0];
            const sem = prox ? semaforo(prox, 1, H) : null;
            const faltan = prox ? diferenciaDias(H, prox) : null;
            const m = mat(c.materiales[0]?.materialId ?? -1);
            const TipoIcono = iconoTipo(c.tipoCliente.nombre);
            return (
              <li key={c.id} className="flex items-center gap-2 rounded-[18px] bg-superficie p-2 pr-2 shadow-[0_2px_10px_rgba(20,40,30,0.06)]">
                <Link href={`/clientes/${c.id}`} className="flex min-w-0 flex-1 items-center gap-3 p-1">
                  {m ? <IconoMaterial material={m} tamano="lg" /> : <span className="flex size-12 items-center justify-center rounded-full bg-fondo"><TipoIcono className="size-6" aria-hidden /></span>}
                  <span className="min-w-0 flex-1">
                    <b className="block truncate text-[17px] leading-tight">{c.nombre}</b>
                    <span className="flex items-center gap-1 truncate text-sm text-texto-2"><TipoIcono className="size-4 shrink-0" aria-label={c.tipoCliente.nombre} />{c.barrio}</span>
                    {sem && faltan !== null && (
                      <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-bold ${TONO_PROXIMA[sem.tono] ?? "bg-fondo"}`}>
                        {faltan < 0 ? `Vencido ${-faltan} d` : faltan === 0 ? "Toca hoy" : faltan === 1 ? "Mañana" : `En ${faltan} días`}
                      </span>
                    )}
                  </span>
                </Link>
                <a href={enlaceWhatsApp(c.whatsapp)} target="_blank" rel="noopener noreferrer" className="flex size-12 shrink-0 items-center justify-center rounded-full bg-[#1DA851] text-white" aria-label={`WhatsApp a ${c.nombre}`}>
                  <MessageCircle className="size-6" />
                </a>
              </li>
            );
          })}
        </ListaCorta>
      )}
    </>
  );
}
