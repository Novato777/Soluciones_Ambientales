import Link from "next/link";
import { Check, Circle, MessageCircle, Plus, SearchX, TriangleAlert } from "lucide-react";
import { db } from "@/lib/db";
import { obtenerEmpresa, obtenerMateriales } from "@/lib/datos";
import { fechaLarga, fechaHora } from "@/lib/fechas";
import { cantidad } from "@/lib/formato";
import { FRANJAS } from "@/lib/constantes";
import { enlaceWhatsApp } from "@/lib/servicios/mensajes";
import { Tarjeta, EstadoVacio } from "@/components/ui/basicos";
import { BotonEnlace } from "@/components/ui/Boton";
import { ChipMaterial } from "@/components/ui/MaterialIcono";

export const metadata = { title: "Estado de mi solicitud" };
export const dynamic = "force-dynamic";

export default async function Seguimiento({ params }: { params: Promise<{ codigo: string }> }) {
  const codigo = decodeURIComponent((await params).codigo).toUpperCase().trim();
  const [r, e, materiales] = await Promise.all([
    db.recoleccion.findUnique({ where: { codigo }, include: { cliente: true, items: true } }),
    obtenerEmpresa(),
    obtenerMateriales(),
  ]);
  if (!r) {
    return <EstadoVacio icono={SearchX} titulo="No encontramos esa solicitud" texto={`Revisa el código "${codigo}". Debe verse así: RC-1043.`} accion={<BotonEnlace href="/seguimiento" variante="secundario">Buscar otra vez</BotonEnlace>} />;
  }
  const orden = ["NUEVA", "PROGRAMADA", "EN_CAMINO", "RECOLECTADA"];
  const actual = orden.indexOf(r.estado);
  const pasos = [
    { titulo: "Recibida", detalle: `Nos llegó tu solicitud el ${fechaHora(r.creadoEn)}.` },
    { titulo: "Programada", detalle: r.fechaProgramada ? `Pasaremos el ${fechaLarga(r.fechaProgramada, false)}${r.franja ? `, ${FRANJAS[r.franja].texto.toLowerCase()}` : ""}.` : "Pronto te confirmamos el día y la hora." },
    { titulo: "En camino", detalle: "El recolector va hacia tu dirección." },
    { titulo: "Recolectada", detalle: r.recolectadaEn ? `¡Recogimos tu material el ${fechaHora(r.recolectadaEn)}! Gracias por ayudar al planeta.` : "Cuando recojamos tu material lo verás aquí." },
  ];
  const mat = (id: number) => materiales.find((m) => m.id === id)!;
  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-texto-2">Solicitud {r.codigo}</p>
        <h1 className="text-2xl font-bold">Hola, {r.cliente.nombre.split(" ").slice(0, 3).join(" ")}</h1>
      </div>
      {(r.estado === "NO_SE_PUDO" || r.estado === "CANCELADA") && (
        <div className="flex items-start gap-2 rounded-[12px] border border-[#f2d9a2] bg-aviso-suave p-4 text-aviso-texto">
          <TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
          <p>{r.estado === "NO_SE_PUDO" ? "No pudimos hacer la recolección. Te escribiremos por WhatsApp para acordar otro día." : "Esta solicitud fue cancelada. Si necesitas otra recolección, pídela de nuevo."}</p>
        </div>
      )}
      <Tarjeta>
        <ol className="flex flex-col">
          {pasos.map((p, i) => {
            const hecho = actual >= i && actual !== -1;
            const esActual = actual === i;
            return (
              <li key={p.titulo} className="relative flex gap-3 pb-6 last:pb-0">
                {i < pasos.length - 1 && <span className={`absolute top-9 left-[17px] h-[calc(100%-2rem)] w-0.5 ${actual > i ? "bg-primario" : "bg-borde"}`} aria-hidden />}
                <span className={`z-10 flex size-9 shrink-0 items-center justify-center rounded-full ${hecho ? "bg-primario text-sobre-primario" : "border-2 border-borde bg-superficie text-texto-2"}`}>
                  {hecho ? <Check className="size-5" aria-hidden /> : <Circle className="size-3" aria-hidden />}
                </span>
                <div>
                  <p className={`text-lg font-semibold ${hecho ? "" : "text-texto-2"}`}>{p.titulo} {esActual && <span className="ml-1 rounded-full bg-primario-suave px-2 py-0.5 text-sm text-primario-oscuro">Ahora</span>}</p>
                  <p className="text-texto-2">{p.detalle}</p>
                </div>
              </li>
            );
          })}
        </ol>
      </Tarjeta>
      <Tarjeta>
        <p className="mb-2 font-semibold">Lo que vas a entregar</p>
        <div className="flex flex-wrap gap-1.5">
          {r.items.filter((i) => (i.cantidadReal ?? i.cantidadEstimada) > 0).map((i) => <ChipMaterial key={i.id} material={mat(i.materialId)} texto={`${mat(i.materialId).nombre} · ${cantidad(i.cantidadReal ?? i.cantidadEstimada, mat(i.materialId).unidad)}`} />)}
        </div>
      </Tarjeta>
      <BotonEnlace href={enlaceWhatsApp(e.whatsapp, `Hola, ${e.nombre}. Tengo una pregunta sobre mi solicitud ${r.codigo}.`)} externo variante="whatsapp" tamano="xl" ancho icono={<MessageCircle className="size-5" />}>Escribirnos por WhatsApp</BotonEnlace>
      <Link href="/solicitar" className="flex min-h-11 items-center justify-center gap-2 font-semibold text-primario-oscuro underline"><Plus className="size-5" aria-hidden /> Pedir otra recolección</Link>
    </div>
  );
}
