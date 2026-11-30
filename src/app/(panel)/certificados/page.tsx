import { Suspense } from "react";
import { FileBadge, Plus } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { requerirUsuario } from "@/lib/sesion";
import { db } from "@/lib/db";
import { fechaCorta, fechaDe } from "@/lib/fechas";
import { cantidad } from "@/lib/formato";
import type { DatosCertificado } from "@/lib/operaciones/certificados";
import { Chip, Encabezado, EstadoVacio } from "@/components/ui/basicos";
import { BotonEnlace } from "@/components/ui/Boton";
import { BuscadorInstantaneo } from "@/components/ui/BuscadorInstantaneo";
import { ListaCorta } from "@/components/ui/simples";
import { FilaSimple, IconoCirculo } from "@/components/ui/filas";

export const metadata = { title: "Certificados" };

export default async function Certificados({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requerirUsuario("administrar");
  const q = ((await searchParams).q ?? "").trim();
  const where: Prisma.CertificadoWhereInput = q ? { OR: [{ consecutivo: { contains: q.toUpperCase() } }, { cliente: { nombre: { contains: q } } }, { codigoVerificacion: { contains: q.toUpperCase() } }] } : {};
  const certs = await db.certificado.findMany({ where, include: { cliente: true }, orderBy: [{ emitidoEn: "desc" }, { creadoEn: "desc" }] });
  return (
    <>
      <Encabezado titulo="Certificados" subtitulo="Prueban que el aceite del negocio se entregó a un gestor y no se botó." ayuda="certificados"
        acciones={<BotonEnlace href="/certificados/nuevo" className="rounded-full" icono={<Plus className="size-5" />}>Nuevo</BotonEnlace>} />
      <div className="mb-3">
        <Suspense><BuscadorInstantaneo placeholder="Cliente, consecutivo o código" /></Suspense>
      </div>
      {certs.length === 0 ? (
        <EstadoVacio icono={FileBadge} titulo={q ? "No encontramos certificados con esa búsqueda" : "Todavía no tienes certificados"} texto="Después de recoger aceite en un negocio, genera su certificado con un toque." accion={<BotonEnlace href="/certificados/nuevo" icono={<Plus className="size-5" />}>Nuevo certificado</BotonEnlace>} />
      ) : (
        <ListaCorta mostrar={15} className="grid grid-cols-1 gap-2 lg:grid-cols-2">
          {certs.map((c) => {
            const d = JSON.parse(c.datosJson) as DatosCertificado;
            return (
              <FilaSimple key={c.id} href={`/certificados/${c.id}`}
                icono={<IconoCirculo icono={FileBadge} color={c.estado === "ANULADO" ? "#d64545" : "#2f6fdb"} />}
                titulo={c.cliente.nombre}
                detalle={`${c.consecutivo ?? "Borrador"} · ${cantidad(d.cantidadTotal, d.unidad)}${c.emitidoEn ? ` · ${fechaCorta(fechaDe(c.emitidoEn))}` : ""}`}
                etiqueta={c.estado !== "EMITIDO" ? <Chip tono={c.estado === "ANULADO" ? "peligro" : "neutro"}>{c.estado === "ANULADO" ? "Anulado" : "Borrador"}</Chip> : undefined} />
            );
          })}
        </ListaCorta>
      )}
    </>
  );
}
