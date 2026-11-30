import Link from "next/link";
import { notFound } from "next/navigation";
import clsx from "clsx";
import {
  Check, X, Navigation, FileBadge, MessageCircle, Phone, UserRound, CalendarDays, Truck, Hash, Globe, Bell, PenLine, Clock, Ban, TriangleAlert, Image as ImageIcon,
  type LucideIcon,
} from "lucide-react";
import { requerirUsuario } from "@/lib/sesion";
import { db } from "@/lib/db";
import { obtenerMateriales } from "@/lib/datos";
import { opcionesProgramar } from "@/lib/opciones";
import { fechaLarga, fechaHora, fechaCorta, relativo, hoy } from "@/lib/fechas";
import { dinero, cantidad, soloDigitos } from "@/lib/formato";
import { ESTADOS_RECOLECCION, FRANJAS, MEDIOS_PAGO, ESTADO_MATERIAL } from "@/lib/constantes";
import { enlaceComoLlegar } from "@/lib/servicios/ruta";
import { enlaceWhatsApp } from "@/lib/servicios/mensajes";
import { Chip, Tarjeta } from "@/components/ui/basicos";
import { BotonEnlace } from "@/components/ui/Boton";
import { IconoMaterial } from "@/components/ui/MaterialIcono";
import { Programar } from "@/components/recolecciones/Programar";
import { BotonCancelar, BotonConfirmacionWA, BotonEnCamino, BotonPagarCliente } from "@/components/recolecciones/AccionesRecoleccion";

export const metadata = { title: "Recolección" };

/** Los cuatro pasos normales de una recolección, para la línea de avance. */
const PASOS = [
  { estado: "NUEVA", texto: "Pedida" },
  { estado: "PROGRAMADA", texto: "Programada" },
  { estado: "EN_CAMINO", texto: "En camino" },
  { estado: "RECOLECTADA", texto: "Recogida" },
];

export default async function DetalleRecoleccion({ params }: { params: Promise<{ id: string }> }) {
  const u = await requerirUsuario("operacion");
  const esAdmin = u.rol === "ADMIN";
  const id = Number((await params).id);
  const r = await db.recoleccion.findUnique({ where: { id }, include: { cliente: { include: { tipoCliente: true } }, items: true, operario: true } });
  if (!r || (!esAdmin && r.operarioId !== u.id)) notFound();
  const [materiales, opciones, certs] = await Promise.all([
    obtenerMateriales(),
    esAdmin ? opcionesProgramar() : null,
    db.certificadoRecoleccion.findMany({ where: { recoleccionId: id }, include: { certificado: true } }),
  ]);
  const mat = (mid: number) => materiales.find((m) => m.id === mid)!;
  const est = ESTADOS_RECOLECCION[r.estado];
  const abierta = ["NUEVA", "PROGRAMADA", "EN_CAMINO"].includes(r.estado);
  const valor = r.valorReal ?? r.valorEstimado;
  const pago = r.pagoClienteReal ?? r.pagoClienteEstimado;
  const ganancia = valor - pago - r.transporteEstimado;
  const veh = r.vehiculoId ? await db.vehiculo.findUnique({ where: { id: r.vehiculoId } }) : null;
  const tieneAceite = r.items.some((i) => mat(i.materialId).clave === "aceite" && (i.cantidadReal ?? 0) > 0);
  const atrasada = ["PROGRAMADA", "EN_CAMINO"].includes(r.estado) && !!r.fechaProgramada && r.fechaProgramada < hoy();
  const m0 = mat(r.items[0]?.materialId ?? -1);
  const paso = PASOS.findIndex((p) => p.estado === r.estado);
  const fecha = r.fechaProgramada ?? r.fechaSolicitada;
  const franja = r.franja ?? r.franjaSolicitada;
  const OrigenIcono = r.origen === "ENLACE" ? Globe : r.origen === "RECORDATORIO" ? Bell : PenLine;

  return (
    <div className="mx-auto max-w-5xl">
      {/* Barra superior: volver + código */}
      <div className="mb-3 flex items-center gap-2">
        <Link href={esAdmin ? "/recolecciones" : "/inicio"} aria-label="Volver" className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-superficie text-primario-oscuro shadow-sm">
          <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m15 18-6-6 6-6" /></svg>
        </Link>
        <p className="min-w-0 flex-1 truncate text-sm font-semibold tracking-wider text-texto-2">{r.codigo}</p>
        {atrasada ? <Chip tono="peligro" icono={TriangleAlert}>Atrasada</Chip> : <Chip tono={est.tono}>{est.texto}</Chip>}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_360px] lg:items-start">
        <div className="flex flex-col gap-4">
          {/* Tarjeta principal: quién, cuándo y botones de contacto */}
          <section className="rounded-[24px] bg-superficie p-4 shadow-[0_2px_10px_rgba(20,40,30,0.06)] sm:p-5">
            <div className="flex items-center gap-3">
              {m0 ? <IconoMaterial material={m0} tamano="lg" /> : null}
              <div className="min-w-0 flex-1">
                <h1 className="text-[22px] leading-tight font-bold sm:text-[26px]">
                  {esAdmin ? <Link href={`/clientes/${r.cliente.id}`} className="hover:underline">{r.cliente.nombre}</Link> : r.cliente.nombre}
                </h1>
                <p className="truncate text-texto-2">{r.cliente.direccion}{r.cliente.barrio ? ` · ${r.cliente.barrio}` : ""}</p>
              </div>
            </div>
            {fecha && (
              <p className={clsx("mt-3 flex items-center gap-2 rounded-[14px] px-3 py-2.5 font-semibold", atrasada ? "bg-peligro-suave text-peligro-texto" : "bg-primario-suave text-primario-oscuro")}>
                <CalendarDays className="size-5 shrink-0" aria-hidden />
                <span className="min-w-0"><span className="first-letter:uppercase">{fechaLarga(fecha, false)}</span>{franja ? ` · ${FRANJAS[franja].texto}` : ""} <span className="font-normal opacity-80">({relativo(fecha)})</span></span>
              </p>
            )}
            {r.cliente.referencias && <p className="mt-2 text-sm text-texto-2">📍 {r.cliente.referencias}</p>}
            <div className="mt-4 grid grid-cols-3 gap-2">
              <BotonRedondo href={enlaceWhatsApp(r.cliente.whatsapp)} externo icono={MessageCircle} texto="WhatsApp" clase="bg-[#1DA851] text-white" />
              <BotonRedondo href={`tel:+57${soloDigitos(r.cliente.whatsapp).slice(-10)}`} icono={Phone} texto="Llamar" clase="bg-fondo text-texto" />
              <BotonRedondo href={enlaceComoLlegar(r.cliente)} externo icono={Navigation} texto="Llegar" clase="bg-info-suave text-info" />
            </div>
          </section>

          {/* Línea de avance (o aviso si no se pudo / se canceló) */}
          {paso >= 0 ? (
            <ol className="grid grid-cols-4 rounded-[18px] bg-superficie px-2 py-3 shadow-[0_2px_10px_rgba(20,40,30,0.06)]" aria-label="Avance">
              {PASOS.map((p, i) => {
                const hecho = i <= paso;
                return (
                  <li key={p.estado} className="relative flex flex-col items-center gap-1 text-center" aria-current={i === paso ? "step" : undefined}>
                    {i > 0 && <span className={clsx("absolute top-3.5 right-1/2 h-1 w-full -translate-y-1/2 rounded-full", i <= paso ? "bg-primario" : "bg-borde")} aria-hidden />}
                    <span className={clsx("relative z-10 flex size-7 items-center justify-center rounded-full text-sm font-bold", hecho ? "bg-primario text-sobre-primario" : "border-2 border-borde bg-superficie text-texto-2", i === paso && "ring-4 ring-primario-suave")}>
                      {i < paso || r.estado === "RECOLECTADA" ? <Check className="size-4" strokeWidth={3} aria-hidden /> : i + 1}
                    </span>
                    <span className={clsx("text-xs font-semibold sm:text-sm", hecho ? "text-texto" : "text-texto-2")}>{p.texto}</span>
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className={clsx("flex items-start gap-3 rounded-[18px] p-4", r.estado === "CANCELADA" ? "bg-peligro-suave text-peligro-texto" : "bg-aviso-suave text-aviso-texto")}>
              {r.estado === "CANCELADA" ? <Ban className="size-6 shrink-0" aria-hidden /> : <TriangleAlert className="size-6 shrink-0" aria-hidden />}
              <span><b className="block">{r.estado === "CANCELADA" ? "Cancelada" : "No se pudo recoger"}</b>{r.motivoAnulacion ?? r.motivoNoSePudo ?? ""}</span>
            </p>
          )}

          {/* Material: estimado → real */}
          <section className="rounded-[18px] bg-superficie p-4 shadow-[0_2px_10px_rgba(20,40,30,0.06)] sm:p-5">
            <h2 className="mb-3 text-lg font-bold">Material</h2>
            <ul className="flex flex-col gap-2">
              {r.items.map((i) => {
                const m = mat(i.materialId);
                const real = i.cantidadReal;
                return (
                  <li key={i.id} className="flex items-center gap-3 rounded-[14px] bg-fondo p-3">
                    <IconoMaterial material={m} />
                    <span className="min-w-0 flex-1">
                      <b className="block truncate">{m.nombre}</b>
                      <span className="text-sm text-texto-2">
                        {real !== null ? `Se esperaban ${cantidad(i.cantidadEstimada, m.unidad)}` : "Aproximado"}
                        {r.estado === "RECOLECTADA" && m.prensable ? ` · ${ESTADO_MATERIAL[i.estadoMaterial].toLowerCase()}` : ""}
                      </span>
                    </span>
                    <b className="cifra shrink-0 text-lg">{cantidad(real ?? i.cantidadEstimada, m.unidad)}</b>
                  </li>
                );
              })}
            </ul>
            {r.comentarios && <p className="mt-3 rounded-[14px] border border-borde p-3 text-[15px]">💬 {r.comentarios}</p>}
            {r.estado === "CANCELADA" && r.motivoNoSePudo && <p className="mt-3 rounded-[14px] bg-aviso-suave p-3 text-aviso-texto"><b>No se pudo:</b> {r.motivoNoSePudo}</p>}
            {(r.fotoSolicitud || r.fotoUrl) && (
              <div className="mt-3 grid grid-cols-2 gap-2">
                {r.fotoSolicitud && <Foto src={r.fotoSolicitud} texto="Foto del cliente" />}
                {r.fotoUrl && <Foto src={r.fotoUrl} texto="Foto del conductor" />}
              </div>
            )}
          </section>

          {/* Quién y cómo */}
          <section className="overflow-hidden rounded-[18px] bg-superficie shadow-[0_2px_10px_rgba(20,40,30,0.06)]">
            <ul className="divide-y divide-borde">
              <Dato icono={UserRound} etiqueta="Conductor" valor={r.operario?.nombre ?? "Sin asignar"} />
              <Dato icono={Truck} etiqueta="Vehículo" valor={veh ? `${veh.placa} · ${veh.tipo}` : "Sin asignar"} />
              {r.ordenEnRuta && <Dato icono={Hash} etiqueta="Parada en la ruta" valor={`N.º ${r.ordenEnRuta}`} />}
              {r.fechaSolicitada && r.fechaSolicitada !== r.fechaProgramada && <Dato icono={Clock} etiqueta="El cliente pidió" valor={`${fechaCorta(r.fechaSolicitada)}${r.franjaSolicitada ? ` · ${FRANJAS[r.franjaSolicitada].corto}` : ""}`} />}
              <Dato icono={OrigenIcono} etiqueta="Cómo llegó" valor={r.origen === "ENLACE" ? "Por el enlace" : r.origen === "RECORDATORIO" ? "Por recordatorio" : "Creada a mano"} />
              {r.recolectadaEn && <Dato icono={Check} etiqueta="Recogida" valor={`${fechaHora(r.recolectadaEn)}${r.entregadoPor ? ` · entregó ${r.entregadoPor}` : ""}`} />}
            </ul>
          </section>
        </div>

        {/* Columna derecha (abajo en celular): plata y acciones */}
        <div className="flex flex-col gap-4 lg:sticky lg:top-20">
          {esAdmin && (
            <section className="rounded-[18px] bg-superficie p-4 shadow-[0_2px_10px_rgba(20,40,30,0.06)] sm:p-5">
              <p className="text-sm font-semibold text-texto-2">{r.valorReal !== null ? "Esta recolección dejó" : "Esta recolección deja aprox."}</p>
              <p className={clsx("cifra text-[32px] leading-tight font-bold", ganancia >= 0 ? "text-exito" : "text-peligro")}>{dinero(ganancia)}</p>
              <dl className="mt-3 flex flex-col gap-1.5 border-t border-borde pt-3 text-[15px]">
                <div className="flex justify-between gap-3"><dt className="text-texto-2">Vale el material</dt><dd className="cifra font-semibold">{dinero(valor)}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-texto-2">Pago al cliente</dt><dd className="cifra font-semibold">− {dinero(pago)}{r.estadoPago === "PENDIENTE" && pago > 0 && <Chip tono="aviso" className="ml-1.5 !px-2 !text-xs">Debe</Chip>}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-texto-2">Transporte</dt><dd className="cifra font-semibold">− {dinero(r.transporteEstimado)}</dd></div>
                {r.medioPago && r.medioPago !== "PENDIENTE" && <div className="flex justify-between gap-3"><dt className="text-texto-2">Se le pagó</dt><dd className="font-semibold">{MEDIOS_PAGO[r.medioPago].replace("Pagado ", "")}</dd></div>}
              </dl>
            </section>
          )}

          <div className="flex flex-col gap-2">
            {/* Lo principal, grande */}
            {abierta && r.estado !== "NUEVA" && (
              <BotonEnlace href={`/recolecciones/${r.id}/recolectar`} tamano="xl" ancho className="rounded-full" icono={<Check className="size-6" />}>Recolectado</BotonEnlace>
            )}
            {esAdmin && opciones && r.estado === "NUEVA" && (
              <Programar tamano="xl" ancho opciones={opciones}
                recoleccion={{ id: r.id, codigo: r.codigo, cliente: r.cliente.nombre, fechaSolicitada: r.fechaSolicitada, franja: r.franjaSolicitada, operarioId: r.operarioId, vehiculoId: r.vehiculoId }} />
            )}
            {esAdmin && r.estado === "RECOLECTADA" && r.estadoPago === "PENDIENTE" && r.pagoClienteReal ? <BotonPagarCliente id={r.id} valor={r.pagoClienteReal} cliente={r.cliente.nombre} /> : null}

            {/* Lo secundario, en dos columnas */}
            <div className="grid grid-cols-2 gap-2">
              {abierta && r.estado !== "NUEVA" && (
                <BotonEnlace href={`/recolecciones/${r.id}/no-se-pudo`} variante="secundario" tamano="lg" ancho icono={<X className="size-5" />}>No se pudo</BotonEnlace>
              )}
              {esAdmin && r.estado === "PROGRAMADA" && <BotonEnCamino id={r.id} ancho />}
              {esAdmin && opciones && (r.estado === "PROGRAMADA" || r.estado === "NO_SE_PUDO") && (
                <Programar tamano="lg" ancho variante="secundario" texto={r.estado === "NO_SE_PUDO" ? "Reprogramar" : "Cambiar fecha"} opciones={opciones}
                  recoleccion={{ id: r.id, codigo: r.codigo, cliente: r.cliente.nombre, fechaSolicitada: r.fechaProgramada ?? r.fechaSolicitada, franja: r.franja ?? r.franjaSolicitada, operarioId: r.operarioId, vehiculoId: r.vehiculoId }} />
              )}
              {esAdmin && r.estado === "PROGRAMADA" && <BotonConfirmacionWA id={r.id} ancho />}
            </div>

            {esAdmin && r.estado === "RECOLECTADA" && tieneAceite && r.cliente.tipoCliente.esNegocio && (
              certs.length ? (
                <BotonEnlace href={`/certificados/${certs[0].certificadoId}`} variante="secundario" tamano="lg" ancho icono={<FileBadge className="size-5" />}>Ver certificado {certs[0].certificado.consecutivo ?? "(borrador)"}</BotonEnlace>
              ) : (
                <BotonEnlace href={`/certificados/nuevo?cliente=${r.clienteId}&recoleccion=${r.id}`} variante="acento" tamano="lg" ancho icono={<FileBadge className="size-5" />}>Generar certificado</BotonEnlace>
              )
            )}
            {esAdmin && r.estado !== "CANCELADA" && (
              <div className="mt-2 flex justify-center">
                <BotonCancelar id={r.id} codigo={r.codigo} recolectada={r.estado === "RECOLECTADA"}
                  resumen={`${r.estado === "RECOLECTADA" ? "Vas a anular" : "Vas a cancelar"} la recolección ${r.codigo} de ${r.cliente.nombre}${r.fechaProgramada ? ` del ${fechaLarga(r.fechaProgramada, false)}` : ""}. ¿Confirmas?`} />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function BotonRedondo({ href, icono: I, texto, clase, externo }: { href: string; icono: LucideIcon; texto: string; clase: string; externo?: boolean }) {
  return (
    <a href={href} {...(externo ? { target: "_blank", rel: "noopener noreferrer" } : {})} className="flex flex-col items-center gap-1 text-sm font-semibold">
      <span className={clsx("flex size-14 items-center justify-center rounded-full shadow-sm", clase)}><I className="size-6" aria-hidden /></span>
      {texto}
    </a>
  );
}

function Dato({ icono: I, etiqueta, valor }: { icono: LucideIcon; etiqueta: string; valor: React.ReactNode }) {
  return (
    <li className="flex min-h-14 items-center gap-3 px-4 py-2.5">
      <I className="size-5 shrink-0 text-primario" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block text-sm text-texto-2">{etiqueta}</span>
        <b className="block leading-snug">{valor}</b>
      </span>
    </li>
  );
}

function Foto({ src, texto }: { src: string; texto: string }) {
  return (
    <figure>
      <a href={src} target="_blank" rel="noopener noreferrer">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={texto} className="aspect-square w-full rounded-[14px] object-cover" />
      </a>
      <figcaption className="mt-1 flex items-center gap-1 text-sm text-texto-2"><ImageIcon className="size-4" aria-hidden /> {texto}</figcaption>
    </figure>
  );
}
