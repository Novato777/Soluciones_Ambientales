import { BadgeCheck, CircleX, SearchX } from "lucide-react";
import { db } from "@/lib/db";
import { fechaLarga, fechaDe } from "@/lib/fechas";
import { cantidad } from "@/lib/formato";
import type { DatosCertificado } from "@/lib/operaciones/certificados";
import { Tarjeta } from "@/components/ui/basicos";
import { BotonEnlace } from "@/components/ui/Boton";

export const metadata = { title: "Verificar certificado" };
export const dynamic = "force-dynamic";

// Página pública: solo muestra razón social, fecha, material y cantidad (sin datos personales).
export default async function Verificar({ params }: { params: Promise<{ codigo: string }> }) {
  const codigo = decodeURIComponent((await params).codigo).toUpperCase().trim();
  const c = await db.certificado.findUnique({ where: { codigoVerificacion: codigo } });
  if (!c || c.estado === "BORRADOR") {
    return (
      <Tarjeta className="flex flex-col items-center gap-3 py-8 text-center">
        <SearchX className="size-14 text-texto-2" aria-hidden />
        <h1 className="text-2xl font-bold">Certificado no encontrado</h1>
        <p className="text-texto-2">No existe un certificado emitido con el código <b>{codigo}</b>. Revisa el código o escríbenos.</p>
        <BotonEnlace href="/verificar" variante="secundario">Buscar otro código</BotonEnlace>
      </Tarjeta>
    );
  }
  const d = JSON.parse(c.datosJson) as DatosCertificado;
  const anulado = c.estado === "ANULADO";
  return (
    <Tarjeta className={`flex flex-col items-center gap-3 py-8 text-center ${anulado ? "border-2 border-peligro" : "border-2 border-exito"}`}>
      {anulado ? <CircleX className="size-16 text-peligro" aria-hidden /> : <BadgeCheck className="size-16 text-exito" aria-hidden />}
      <h1 className={`text-3xl font-bold ${anulado ? "text-peligro-texto" : "text-[#14663b]"}`}>{anulado ? "Certificado ANULADO" : "Certificado AUTÉNTICO"}</h1>
      <p className="text-lg">
        {anulado ? "Este certificado fue anulado y ya no tiene validez." : <>Emitido el <b>{fechaLarga(d.fechaEmision ?? fechaDe(c.emitidoEn!))}</b> a nombre de <b>{d.generador.razonSocial}</b>.</>}
      </p>
      <dl className="mt-2 grid w-full max-w-sm grid-cols-2 gap-2 text-left">
        <dt className="text-texto-2">Consecutivo</dt><dd className="font-semibold">{c.consecutivo}</dd>
        <dt className="text-texto-2">Razón social</dt><dd className="font-semibold">{d.generador.razonSocial}</dd>
        <dt className="text-texto-2">Material</dt><dd className="font-semibold">{d.material}</dd>
        <dt className="text-texto-2">Cantidad</dt><dd className="font-semibold">{cantidad(d.cantidadTotal, d.unidad)}</dd>
        <dt className="text-texto-2">Gestor</dt><dd className="font-semibold">{d.gestor?.nombre}</dd>
      </dl>
    </Tarjeta>
  );
}
