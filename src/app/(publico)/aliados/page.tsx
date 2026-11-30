import { BadgeCheck, MapPin, Star, Gift } from "lucide-react";
import { db } from "@/lib/db";
import { obtenerEmpresa } from "@/lib/datos";
import { leerNiveles, nivelDe } from "@/lib/servicios/puntos";
import { enlaceComoLlegar } from "@/lib/servicios/ruta";
import { escaparHtml as esc } from "@/lib/formato";
import { Chip, Tarjeta } from "@/components/ui/basicos";
import { BotonEnlace } from "@/components/ui/Boton";
import { MapaGeneral, type PuntoMapa } from "@/components/mapa";

export const metadata = { title: "Negocios responsables" };
export const dynamic = "force-dynamic";

// Directorio público: aliados y clientes que autorizaron aparecer (17.6). Sin datos personales.
export default async function Aliados() {
  const [e, aliados, negocios] = await Promise.all([
    obtenerEmpresa(),
    db.aliado.findMany({ where: { activo: true }, include: { beneficios: { where: { activo: true } } }, orderBy: [{ destacado: "desc" }, { nombre: "asc" }] }),
    db.cliente.findMany({ where: { archivado: false, aceptaDirectorio: true }, include: { tipoCliente: true } }),
  ]);
  const niveles = leerNiveles(e.nivelesJson);
  const ganados = await db.movimientoPuntos.groupBy({ by: ["clienteId"], where: { clienteId: { in: negocios.map((n) => n.id) }, tipo: { in: ["GANADO", "BONO"] } }, _sum: { puntos: true } });
  const puntos: PuntoMapa[] = [
    ...aliados.filter((a) => a.lat && a.lng && a.nombre !== e.nombre).map((a) => ({ id: `a${a.id}`, lat: a.lat!, lng: a.lng!, color: "#E8A317", icono: "hoja", titulo: a.nombre, html: `<b>${esc(a.nombre)}</b><br>${esc(a.tipo)} · ${esc(a.direccion)}` })),
    ...negocios.map((n) => ({ id: n.id, lat: n.lat, lng: n.lng, color: "#1B7A4B", icono: "gota", titulo: n.nombre, html: `<b>${esc(n.nombre)}</b><br>Gestiona su aceite de forma responsable` })),
  ];
  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-[28px] font-bold">Negocios responsables</h1>
        <p className="text-lg text-texto-2">Estos negocios entregan su aceite usado y su reciclaje a {e.nombre}. ¡Visítalos y apoya a quienes cuidan el agua!</p>
      </div>
      {aliados.filter((a) => a.nombre !== e.nombre).length > 0 && (
        <section>
          <h2 className="mb-3 text-xl font-semibold">Aliados con beneficios para ti</h2>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {aliados.filter((a) => a.nombre !== e.nombre).map((a) => (
              <li key={a.id}>
                <Tarjeta className={`flex h-full flex-col gap-2 ${a.destacado ? "border-2 border-acento" : ""}`}>
                  <div className="flex items-start gap-3">
                    {a.logoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={a.logoUrl} alt="" className="size-14 rounded-[10px] object-cover" />
                    ) : <span className="flex size-14 items-center justify-center rounded-[10px] bg-acento-suave text-xl font-bold text-[#7a5200]">{a.nombre.slice(0, 1)}</span>}
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2 text-lg font-semibold">{a.nombre} {a.destacado && <Chip tono="acento" icono={Star}>Destacado</Chip>}</p>
                      <p className="text-texto-2">{a.tipo}{a.direccion && ` · ${a.direccion}`}</p>
                    </div>
                  </div>
                  {a.descripcion && <p>{a.descripcion}</p>}
                  {a.beneficios.length > 0 && <ul className="flex flex-col gap-1">{a.beneficios.map((b) => <li key={b.id} className="flex items-center gap-2 text-sm"><Gift className="size-4 text-acento" aria-hidden /> {b.nombre} · <b>{b.puntos} puntos</b></li>)}</ul>}
                  <div className="mt-auto flex flex-wrap gap-2 pt-1">
                    {a.lat && a.lng && <BotonEnlace href={enlaceComoLlegar({ lat: a.lat, lng: a.lng })} externo variante="secundario" icono={<MapPin className="size-5" />}>Cómo llegar</BotonEnlace>}
                    {a.redes && <span className="flex min-h-11 items-center text-sm text-texto-2">{a.redes}</span>}
                  </div>
                </Tarjeta>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section>
        <h2 className="mb-3 text-xl font-semibold">Gestionan su aceite de forma responsable</h2>
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {negocios.map((n) => {
            const nivel = nivelDe(ganados.find((g) => g.clienteId === n.id)?._sum.puntos ?? 0, niveles).actual;
            return (
              <li key={n.id}>
                <Tarjeta className="flex h-full flex-col gap-2">
                  <p className="text-lg font-semibold">{n.nombre}</p>
                  <p className="text-texto-2">{n.tipoCliente.nombre} · {n.barrio}, {n.ciudad}</p>
                  <div className="flex flex-wrap gap-1.5"><Chip tono="exito" icono={BadgeCheck}>Gestiona su aceite de forma responsable</Chip>{n.reconocimiento === "PUNTOS" && <Chip tono="primario">Nivel {nivel.nombre}</Chip>}</div>
                  <div className="mt-auto pt-1"><BotonEnlace href={enlaceComoLlegar(n)} externo variante="secundario" icono={<MapPin className="size-5" />}>Visitarlo</BotonEnlace></div>
                </Tarjeta>
              </li>
            );
          })}
        </ul>
      </section>
      <MapaGeneral puntos={puntos} centro={[e.baseLat, e.baseLng]} alto={380} />
      <Tarjeta destacada className="text-center">
        <p className="text-lg font-semibold">¿Tienes un negocio y quieres aparecer aquí?</p>
        <p className="mb-3 text-texto-2">Entréganos tu aceite usado y te damos tu certificado de disposición final.</p>
        <BotonEnlace href="/solicitar">Pedir recolección</BotonEnlace>
      </Tarjeta>
    </div>
  );
}
