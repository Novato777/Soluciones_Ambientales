import Link from "next/link";
import { notFound } from "next/navigation";
import { Download, Pencil, ExternalLink } from "lucide-react";
import { requerirUsuario } from "@/lib/sesion";
import { db } from "@/lib/db";
import { urlBase } from "@/lib/datos";
import { fechaHora } from "@/lib/fechas";
import { cantidad } from "@/lib/formato";
import type { DatosCertificado } from "@/lib/operaciones/certificados";
import { Chip, Encabezado, Fila, Tarjeta } from "@/components/ui/basicos";
import { BotonEnlace } from "@/components/ui/Boton";
import { AnularCertificado, EnviarCertificadoWA, Imprimir } from "@/components/certificados/AccionesCertificado";

export default async function DetalleCertificado({ params }: { params: Promise<{ id: string }> }) {
  await requerirUsuario("administrar");
  const id = Number((await params).id);
  const c = await db.certificado.findUnique({ where: { id }, include: { cliente: true } });
  if (!c) notFound();
  const d = JSON.parse(c.datosJson) as DatosCertificado;
  const pdf = `/api/certificados/${c.id}/pdf`;
  const verificar = `${await urlBase()}/verificar/${c.codigoVerificacion}`;
  return (
    <>
      <Encabezado titulo={c.consecutivo ? `Certificado ${c.consecutivo}` : "Certificado (borrador)"}
        subtitulo={<span className="flex flex-wrap items-center gap-2">{c.cliente.nombre} <Chip tono={c.estado === "EMITIDO" ? "exito" : c.estado === "ANULADO" ? "peligro" : "neutro"}>{c.estado === "EMITIDO" ? "Emitido" : c.estado === "ANULADO" ? "Anulado" : "Borrador"}</Chip></span>}
        volver="/certificados" migas={[{ texto: "Certificados", href: "/certificados" }, { texto: c.consecutivo ?? "Borrador" }]} />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_340px]">
        <iframe title="Certificado en PDF" src={`${pdf}#view=FitH`} className="h-[75dvh] w-full rounded-[12px] border border-borde bg-fondo" />
        <div className="flex flex-col gap-3">
          <Tarjeta>
            <dl>
              <Fila etiqueta="Cliente"><Link className="underline" href={`/clientes/${c.clienteId}`}>{c.cliente.nombre}</Link></Fila>
              <Fila etiqueta="Material">{d.material}</Fila>
              <Fila etiqueta="Cantidad">{cantidad(d.cantidadTotal, d.unidad)}</Fila>
              <Fila etiqueta="Recolecciones">{d.recolecciones.map((r) => r.codigo).join(", ")}</Fila>
              <Fila etiqueta="Destino">{d.destino}</Fila>
              {c.emitidoEn && <Fila etiqueta="Emitido">{fechaHora(c.emitidoEn)}</Fila>}
              <Fila etiqueta="Código de verificación">{c.codigoVerificacion}</Fila>
            </dl>
            {c.motivoAnulacion && <p className="mt-3 rounded-[10px] bg-peligro-suave p-3 text-peligro-texto"><b>Anulado:</b> {c.motivoAnulacion}</p>}
          </Tarjeta>
          <BotonEnlace href={`${pdf}?descargar=1`} externo icono={<Download className="size-5" />}>Descargar PDF</BotonEnlace>
          {c.estado === "EMITIDO" && <EnviarCertificadoWA id={c.id} />}
          <Imprimir url={pdf} />
          {c.estado === "BORRADOR" && <BotonEnlace href={`/certificados/nuevo?cliente=${c.clienteId}`} variante="secundario" icono={<Pencil className="size-5" />}>Hacer uno nuevo</BotonEnlace>}
          {c.estado !== "BORRADOR" && <BotonEnlace href={verificar} externo variante="fantasma" icono={<ExternalLink className="size-5" />}>Ver página de verificación</BotonEnlace>}
          {c.estado === "EMITIDO" && <AnularCertificado id={c.id} consecutivo={c.consecutivo!} />}
          {c.estado === "EMITIDO" && <p className="text-sm text-texto-2">Un certificado emitido no se edita. Si hay un error, anúlalo y emite uno nuevo.</p>}
        </div>
      </div>
    </>
  );
}
