import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { requerirUsuario } from "@/lib/sesion";
import { db } from "@/lib/db";
import { obtenerEmpresa } from "@/lib/datos";
import { Encabezado, Tarjeta } from "@/components/ui/basicos";
import { AsistenteCertificado } from "@/components/certificados/AsistenteCertificado";

export const metadata = { title: "Nuevo certificado" };

export default async function NuevoCertificado({ searchParams }: { searchParams: Promise<{ cliente?: string; recoleccion?: string }> }) {
  await requerirUsuario("administrar");
  const sp = await searchParams;
  const migas = [{ texto: "Certificados", href: "/certificados" }, { texto: "Nuevo certificado" }];
  if (!sp.cliente) {
    const negocios = await db.cliente.findMany({ where: { archivado: false, tipoCliente: { esNegocio: true } }, include: { tipoCliente: true }, orderBy: { nombre: "asc" } });
    return (
      <>
        <Encabezado titulo="Nuevo certificado" subtitulo="¿Para qué negocio es?" volver="/certificados" migas={migas} ayuda="certificados" />
        <Tarjeta className="mx-auto max-w-2xl">
          <ul className="flex flex-col">
            {negocios.map((n) => (
              <li key={n.id}><Link href={`/certificados/nuevo?cliente=${n.id}`} className="flex min-h-14 items-center gap-2 border-b border-borde px-2 last:border-0 hover:bg-fondo"><span className="flex-1"><b>{n.nombre}</b><span className="block text-sm text-texto-2">{n.tipoCliente.nombre} · {n.barrio}</span></span><ChevronRight className="size-5" aria-hidden /></Link></li>
            ))}
          </ul>
        </Tarjeta>
      </>
    );
  }
  const clienteId = Number(sp.cliente);
  const [cliente, recs, materiales, compradores, empresa] = await Promise.all([
    db.cliente.findUniqueOrThrow({ where: { id: clienteId } }),
    db.recoleccion.findMany({ where: { clienteId, estado: "RECOLECTADA" }, include: { items: true }, orderBy: { recolectadaEn: "desc" }, take: 30 }),
    db.material.findMany({ where: { activo: true }, orderBy: { orden: "asc" } }),
    db.comprador.findMany({ where: { archivado: false }, orderBy: { tipo: "asc" } }),
    obtenerEmpresa(),
  ]);
  const usados = new Set(recs.flatMap((r) => r.items.filter((i) => (i.cantidadReal ?? 0) > 0).map((i) => i.materialId)));
  return (
    <>
      <Encabezado titulo="Nuevo certificado" subtitulo={cliente.nombre} volver={`/clientes/${clienteId}?tab=certificados`} migas={migas} ayuda="certificados" />
      <AsistenteCertificado
        cliente={{ id: cliente.id, nombre: cliente.nombre, documento: cliente.documento, direccion: cliente.direccion, ciudad: cliente.ciudad, contacto: cliente.contacto, whatsapp: cliente.whatsapp, correo: cliente.correo }}
        recolecciones={recs.map((r) => ({ id: r.id, codigo: r.codigo, fecha: r.fechaProgramada ?? r.fechaSolicitada ?? "", items: r.items.map((i) => ({ materialId: i.materialId, cantidad: i.cantidadReal ?? 0 })) }))}
        materiales={materiales.filter((m) => usados.has(m.id) || m.clave === "aceite").map((m) => ({ id: m.id, nombre: m.nombre, unidad: m.unidad, clave: m.clave }))}
        destinos={compradores.map((c) => `${c.nombre} (${c.ciudad})`)}
        preseleccion={sp.recoleccion ? Number(sp.recoleccion) : null}
        ciudadBase={empresa.ciudadBase}
      />
    </>
  );
}
