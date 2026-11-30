import { Award, CalendarClock, Download, Droplets, Leaf, Plus, Ticket } from "lucide-react";
import { db } from "@/lib/db";
import { clientePortal } from "@/lib/sesion";
import { obtenerEmpresa, obtenerMateriales } from "@/lib/datos";
import { saldoPuntos } from "@/lib/operaciones/base";
import { impacto, leerNiveles, nivelDe } from "@/lib/servicios/puntos";
import { hoy, diferenciaDias, fechaLarga, fechaCorta, fechaHora } from "@/lib/fechas";
import { cantidad, numero } from "@/lib/formato";
import { ESTADOS_RECOLECCION } from "@/lib/constantes";
import { Barra, Chip, Tarjeta } from "@/components/ui/basicos";
import { BotonEnlace } from "@/components/ui/Boton";
import { ChipMaterial } from "@/components/ui/MaterialIcono";
import { CanjearPortal, IngresoPortal, SalirPortal } from "./Portal";

export const metadata = { title: "Mis puntos" };
export const dynamic = "force-dynamic";

export default async function MisPuntos() {
  const clienteId = await clientePortal();
  const cliente = clienteId ? await db.cliente.findUnique({ where: { id: clienteId } }) : null;
  if (!cliente || cliente.archivado) return <IngresoPortal />;

  const [e, materiales, s, recs, recordatorios, certs, beneficios, canjes] = await Promise.all([
    obtenerEmpresa(),
    obtenerMateriales(),
    saldoPuntos(db, cliente.id),
    db.recoleccion.findMany({ where: { clienteId: cliente.id }, include: { items: true }, orderBy: { creadoEn: "desc" }, take: 20 }),
    db.recordatorio.findMany({ where: { clienteId: cliente.id }, orderBy: { proximaFecha: "asc" } }),
    db.certificado.findMany({ where: { clienteId: cliente.id, estado: { not: "BORRADOR" } }, orderBy: { emitidoEn: "desc" } }),
    db.beneficio.findMany({ where: { activo: true, disponibles: { gt: 0 }, aliado: { activo: true } }, include: { aliado: true }, orderBy: [{ aliadoId: "asc" }, { puntos: "asc" }] }),
    db.canje.findMany({ where: { clienteId: cliente.id }, include: { beneficio: { include: { aliado: true } } }, orderBy: { fecha: "desc" } }),
  ]);
  const H = hoy();
  const mat = (id: number) => materiales.find((m) => m.id === id)!;
  const niveles = leerNiveles(e.nivelesJson);
  const nivel = nivelDe(s.ganados, niveles);
  const hechas = recs.filter((r) => r.estado === "RECOLECTADA");
  const imp = impacto(hechas.flatMap((r) => r.items.map((i) => ({ materialId: i.materialId, cantidad: i.cantidadReal ?? 0 }))), materiales);
  const enCurso = recs.find((r) => ["NUEVA", "PROGRAMADA", "EN_CAMINO"].includes(r.estado));
  const prox = enCurso?.fechaProgramada ?? recordatorios[0]?.proximaFecha;
  const porAliado = new Map<string, typeof beneficios>();
  for (const b of beneficios) porAliado.set(b.aliado.nombre, [...(porAliado.get(b.aliado.nombre) ?? []), b]);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><p className="text-texto-2">{e.programaPuntos}</p><h1 className="text-[26px] font-bold">Hola, {cliente.nombre}</h1></div>
        <SalirPortal />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Tarjeta destacada className="flex flex-col gap-2">
          <p className="flex items-center gap-2 font-semibold"><Award className="size-5 text-acento" aria-hidden /> Tus puntos</p>
          <p className="cifra text-[40px] leading-none font-bold">{numero(s.saldo, 0)}</p>
          <Chip tono="primario" className="w-fit">Nivel {nivel.actual.nombre}</Chip>
          {nivel.siguiente && <><Barra valor={s.ganados - nivel.actual.desde} max={nivel.siguiente.desde - nivel.actual.desde} etiqueta="Avance al siguiente nivel" /><p className="text-sm text-texto-2">Te faltan {numero(nivel.faltan, 0)} puntos para ser {nivel.siguiente.nombre}.</p></>}
        </Tarjeta>
        <Tarjeta className="flex flex-col gap-2 border-[#c4dcef] bg-agua-suave">
          <p className="flex items-center gap-2 font-semibold"><Droplets className="size-5 text-agua" aria-hidden /> Tu impacto</p>
          <p className="cifra text-[32px] leading-tight font-bold">{numero(imp.agua, 0)} litros</p>
          <p>de agua protegidos gracias a ti.</p>
          <p className="flex items-center gap-1 text-sm text-texto-2"><Leaf className="size-4" aria-hidden /> Evitaste aprox. {numero(imp.co2, 0)} kg de CO₂.</p>
        </Tarjeta>
      </div>
      <Tarjeta className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-lg"><CalendarClock className="size-6 text-primario" aria-hidden />
          {prox ? <>Próxima recolección: <b>{fechaLarga(prox, false)}</b> {diferenciaDias(H, prox) >= 0 ? `(faltan ${diferenciaDias(H, prox)} días)` : ""}</> : "Todavía no tienes una próxima recolección."}
        </p>
        <BotonEnlace href="/solicitar" icono={<Plus className="size-5" />}>Pedir recolección</BotonEnlace>
      </Tarjeta>

      <section>
        <h2 className="mb-3 text-xl font-semibold">Beneficios para canjear</h2>
        {porAliado.size === 0 ? <p className="text-texto-2">Pronto habrá beneficios disponibles.</p> : [...porAliado].map(([aliado, bs]) => (
          <div key={aliado} className="mb-4">
            <h3 className="mb-2 font-semibold text-texto-2">{aliado}</h3>
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {bs.map((b) => (
                <li key={b.id}>
                  <Tarjeta className="flex h-full flex-col gap-2">
                    <p className="font-semibold">{b.nombre}</p>
                    {b.descripcion && <p className="text-sm text-texto-2">{b.descripcion}</p>}
                    <p className="cifra text-lg font-bold text-primario-oscuro">{b.puntos} puntos</p>
                    <div className="mt-auto"><CanjearPortal saldo={s.saldo} beneficio={{ id: b.id, nombre: b.nombre, puntos: b.puntos, aliado: b.aliado.nombre }} /></div>
                  </Tarjeta>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      {canjes.length > 0 && (
        <section>
          <h2 className="mb-3 text-xl font-semibold">Mis cupones</h2>
          <ul className="flex flex-col gap-2">
            {canjes.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-3 rounded-[12px] border border-borde bg-superficie p-3">
                <Ticket className="size-6 text-primario" aria-hidden />
                <div className="flex-1"><p className="font-semibold">{c.beneficio.nombre}</p><p className="text-sm text-texto-2">{c.beneficio.aliado.nombre} · {fechaHora(c.fecha)}</p></div>
                <p className="text-lg font-bold tracking-widest">{c.codigoCupon}</p>
                <Chip tono={c.estado === "ACTIVO" ? "info" : c.estado === "USADO" ? "exito" : "peligro"}>{c.estado === "ACTIVO" ? "Sin usar" : c.estado === "USADO" ? "Usado" : "Anulado"}</Chip>
              </li>
            ))}
          </ul>
        </section>
      )}

      {certs.length > 0 && (
        <section>
          <h2 className="mb-3 text-xl font-semibold">Mis certificados</h2>
          <ul className="flex flex-col gap-2">
            {certs.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-3 rounded-[12px] border border-borde bg-superficie p-3">
                <div className="flex-1"><p className="font-semibold">{c.consecutivo}</p><p className="text-sm text-texto-2">{c.emitidoEn ? fechaHora(c.emitidoEn) : ""}</p></div>
                {c.estado === "ANULADO" ? <Chip tono="peligro">Anulado</Chip> : <BotonEnlace href={`/api/certificados/${c.id}/pdf?descargar=1`} externo variante="secundario" icono={<Download className="size-5" />}>Descargar</BotonEnlace>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2 className="mb-3 text-xl font-semibold">Mis recolecciones</h2>
        <ul className="flex flex-col gap-2">
          {recs.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-2 rounded-[12px] border border-borde bg-superficie p-3">
              <span className="w-28 text-texto-2">{fechaCorta(r.fechaProgramada ?? r.fechaSolicitada)}</span>
              <span className="flex flex-1 flex-wrap gap-1">{r.items.filter((i) => (i.cantidadReal ?? i.cantidadEstimada) > 0).map((i) => <ChipMaterial key={i.id} material={mat(i.materialId)} texto={`${mat(i.materialId).nombre.split(" ")[0]} ${cantidad(i.cantidadReal ?? i.cantidadEstimada, mat(i.materialId).unidad)}`} />)}</span>
              <Chip tono={ESTADOS_RECOLECCION[r.estado].tono}>{ESTADOS_RECOLECCION[r.estado].texto}</Chip>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
