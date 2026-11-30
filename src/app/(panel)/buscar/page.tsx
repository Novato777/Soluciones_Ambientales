import Link from "next/link";
import { Search, Users, ClipboardList, FileBadge, Factory, ShoppingCart } from "lucide-react";
import { requerirUsuario } from "@/lib/sesion";
import { db } from "@/lib/db";
import { mostrarCelular, soloDigitos } from "@/lib/formato";
import { fechaCorta } from "@/lib/fechas";
import { ESTADOS_RECOLECCION } from "@/lib/constantes";
import { Chip, Encabezado, EstadoVacio, Tarjeta } from "@/components/ui/basicos";

export const metadata = { title: "Buscar" };

export default async function Buscar({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requerirUsuario("administrar");
  const q = ((await searchParams).q ?? "").trim();
  const dig = soloDigitos(q);
  const Q = q.toUpperCase();
  const [clientes, recs, certs, compradores, ventas] = q.length < 2 ? [[], [], [], [], []] : await Promise.all([
    db.cliente.findMany({ where: { OR: [{ nombre: { contains: q } }, { barrio: { contains: q } }, { contacto: { contains: q } }, { documento: { contains: q } }, ...(dig.length >= 3 ? [{ whatsapp: { contains: dig } }] : [])] }, take: 10 }),
    db.recoleccion.findMany({ where: { OR: [{ codigo: { contains: Q } }, ...(dig.length >= 3 ? [{ codigo: { contains: dig } }] : [])] }, include: { cliente: true }, take: 10 }),
    db.certificado.findMany({ where: { OR: [{ consecutivo: { contains: Q } }, { codigoVerificacion: { contains: Q } }] }, include: { cliente: true }, take: 10 }),
    db.comprador.findMany({ where: { nombre: { contains: q } }, take: 10 }),
    db.venta.findMany({ where: { codigo: { contains: Q } }, include: { comprador: true }, take: 10 }),
  ]);
  const total = clientes.length + recs.length + certs.length + compradores.length + ventas.length;
  const grupo = (titulo: string, Icono: typeof Users, hijos: React.ReactNode[]) => hijos.length > 0 && (
    <Tarjeta>
      <h2 className="mb-2 flex items-center gap-2 font-semibold"><Icono className="size-5 text-primario" aria-hidden /> {titulo}</h2>
      <ul className="flex flex-col">{hijos}</ul>
    </Tarjeta>
  );
  const item = (href: string, texto: React.ReactNode, detalle?: React.ReactNode) => (
    <li key={href}><Link href={href} className="flex min-h-12 flex-col justify-center rounded-[10px] px-2 hover:bg-fondo"><span className="font-semibold">{texto}</span>{detalle && <span className="text-sm text-texto-2">{detalle}</span>}</Link></li>
  );
  return (
    <>
      <Encabezado titulo="Buscar" subtitulo="Clientes, recolecciones, certificados, compradores y ventas." />
      <form className="mb-5 flex gap-2" role="search">
        <label className="relative flex-1">
          <span className="sr-only">Buscar</span>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-texto-2" aria-hidden />
          <input name="q" autoFocus defaultValue={q} placeholder="Nombre, teléfono o código (RC-1043, CDF-2026-0001...)" className="min-h-12 w-full rounded-[10px] border border-[#c9cfc8] bg-superficie pr-3 pl-10" />
        </label>
        <button className="min-h-12 rounded-[10px] bg-primario px-5 font-semibold text-sobre-primario">Buscar</button>
      </form>
      {q.length >= 2 && total === 0 && <EstadoVacio icono={Search} titulo={`No encontramos nada con "${q}"`} texto="Revisa cómo lo escribiste o busca por otra palabra." />}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {grupo("Clientes", Users, clientes.map((c) => item(`/clientes/${c.id}`, c.nombre, `${c.barrio} · ${mostrarCelular(c.whatsapp)}${c.archivado ? " · archivado" : ""}`)))}
        {grupo("Recolecciones", ClipboardList, recs.map((r) => item(`/recolecciones/${r.id}`, <>{r.codigo} · {r.cliente.nombre}</>, <><Chip tono={ESTADOS_RECOLECCION[r.estado].tono}>{ESTADOS_RECOLECCION[r.estado].texto}</Chip> {fechaCorta(r.fechaProgramada ?? r.fechaSolicitada)}</>)))}
        {grupo("Certificados", FileBadge, certs.map((c) => item(`/certificados/${c.id}`, c.consecutivo ?? "Borrador", c.cliente.nombre)))}
        {grupo("Compradores", Factory, compradores.map((c) => item(`/comercio/compradores/${c.id}`, c.nombre, c.ciudad)))}
        {grupo("Ventas", ShoppingCart, ventas.map((v) => item(`/comercio/ventas/${v.id}`, v.codigo, `${v.comprador.nombre} · ${fechaCorta(v.fecha)}`)))}
      </div>
    </>
  );
}
