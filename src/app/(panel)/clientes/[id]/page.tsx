import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus, Pencil, MessageCircle, Phone, Navigation, FileBadge, CalendarClock, ClipboardList, Droplets, Award, ChevronLeft, Info, History, Wallet } from "lucide-react";
import { iconoTipo } from "@/components/clientes/iconoTipo";
import { IconoMaterial } from "@/components/ui/MaterialIcono";
import { requerirUsuario } from "@/lib/sesion";
import { db } from "@/lib/db";
import { obtenerEmpresa, obtenerMateriales } from "@/lib/datos";
import { saldoPuntos } from "@/lib/operaciones/base";
import { hoy, diferenciaDias, fechaCorta, fechaLarga, fechaHora } from "@/lib/fechas";
import { dinero, cantidad, mostrarCelular, numero } from "@/lib/formato";
import { ESTADOS_RECOLECCION, RECONOCIMIENTOS, TIPOS_PUNTOS } from "@/lib/constantes";
import { leerNiveles, nivelDe, impacto } from "@/lib/servicios/puntos";
import { semaforo } from "@/lib/servicios/recordatorios";
import { enlaceWhatsApp } from "@/lib/servicios/mensajes";
import { enlaceComoLlegar } from "@/lib/servicios/ruta";
import { Chip, Dato, EstadoVacio, Fila, Pestanas, Tabla, Tarjeta } from "@/components/ui/basicos";
import { BotonEnlace } from "@/components/ui/Boton";
import { ChipMaterial } from "@/components/ui/MaterialIcono";
import { MapaGeneral } from "@/components/mapa";
import { BotonArchivarCliente } from "@/components/clientes/BotonArchivarCliente";
import { AnularCanje, CanjearBeneficio, CodigoPortal } from "@/components/clientes/AccionesPuntos";

export default async function FichaCliente({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const u = await requerirUsuario("clientes_ver");
  const esAdmin = u.rol === "ADMIN";
  const id = Number((await params).id);
  const tab = esAdmin ? ((await searchParams).tab ?? "resumen") : "resumen";
  const c = await db.cliente.findUnique({
    where: { id },
    include: { tipoCliente: true, materiales: true, recordatorios: true, recolecciones: { include: { items: true }, orderBy: { creadoEn: "desc" } } },
  });
  if (!c) notFound();
  const [materiales, empresa] = await Promise.all([obtenerMateriales(), obtenerEmpresa()]);
  const mat = (mid: number) => materiales.find((m) => m.id === mid)!;
  const H = hoy();
  const prox = c.recordatorios.map((r) => r.proximaFecha).sort()[0];
  const pendiente = c.recolecciones.find((r) => ["NUEVA", "PROGRAMADA", "EN_CAMINO"].includes(r.estado));
  const hechas = c.recolecciones.filter((r) => r.estado === "RECOLECTADA");
  const base = `/clientes/${c.id}`;
  const TipoIcono = iconoTipo(c.tipoCliente.nombre);

  return (
    <>
      <div className="mb-3 flex items-center gap-2">
        <Link href="/clientes" aria-label="Volver a clientes" className="flex size-11 items-center justify-center rounded-full bg-superficie shadow-sm"><ChevronLeft className="size-6" /></Link>
        <span className="flex-1" />
        {esAdmin && <BotonArchivarCliente id={c.id} archivado={c.archivado} nombre={c.nombre} />}
        {esAdmin && <Link href={`${base}/editar`} aria-label="Editar cliente" className="flex size-11 items-center justify-center rounded-full bg-superficie shadow-sm"><Pencil className="size-5" /></Link>}
      </div>

      {/* Tarjeta del cliente + acciones de un toque */}
      <section className="mb-4 rounded-[24px] bg-superficie p-4 shadow-[0_2px_10px_rgba(20,40,30,0.06)]">
        <div className="flex items-center gap-3">
          {c.materiales[0] ? <IconoMaterial material={mat(c.materiales[0].materialId)} tamano="lg" /> : <span className="flex size-12 items-center justify-center rounded-full bg-fondo"><TipoIcono className="size-6" aria-hidden /></span>}
          <div className="min-w-0 flex-1">
            <h1 className="text-[22px] leading-tight font-bold">{c.nombre}</h1>
            <p className="flex items-center gap-1 text-sm text-texto-2"><TipoIcono className="size-4 shrink-0" aria-hidden />{c.tipoCliente.nombre} · {c.barrio} {c.archivado && <Chip>Archivado</Chip>}</p>
          </div>
        </div>
        <div className="mt-3 rounded-[14px] bg-primario-suave px-3 py-2 text-sm">
          <CalendarClock className="mr-1 inline size-4 text-primario" aria-hidden />
          {pendiente ? (
            <><Link className="font-bold underline" href={`/recolecciones/${pendiente.id}`}>{ESTADOS_RECOLECCION[pendiente.estado].texto}</Link>{pendiente.fechaProgramada && <> · {fechaLarga(pendiente.fechaProgramada, false)}</>}</>
          ) : prox ? (
            <>Próxima: <b>{fechaLarga(prox, false)}</b> · {diferenciaDias(H, prox) >= 0 ? `faltan ${diferenciaDias(H, prox)} días` : semaforo(prox, 1, H).texto}</>
          ) : "Sin próxima fecha"}
        </div>
        <div className={`mt-4 grid gap-2 ${esAdmin ? "grid-cols-4" : "grid-cols-3"}`}>
          <a href={enlaceWhatsApp(c.whatsapp, `Hola, ${c.nombre}. Te saluda ${empresa.nombre}.`)} target="_blank" rel="noopener noreferrer" className="flex flex-col items-center gap-1 text-xs font-semibold">
            <span className="flex size-14 items-center justify-center rounded-full bg-[#1DA851] text-white"><MessageCircle className="size-6" aria-hidden /></span>WhatsApp
          </a>
          <a href={`tel:${c.whatsapp}`} className="flex flex-col items-center gap-1 text-xs font-semibold">
            <span className="flex size-14 items-center justify-center rounded-full bg-fondo"><Phone className="size-6" aria-hidden /></span>Llamar
          </a>
          <a href={enlaceComoLlegar(c)} target="_blank" rel="noopener noreferrer" className="flex flex-col items-center gap-1 text-xs font-semibold">
            <span className="flex size-14 items-center justify-center rounded-full bg-info-suave text-info"><Navigation className="size-6" aria-hidden /></span>Llegar
          </a>
          {esAdmin && (
            <Link href={`/recolecciones/nueva?cliente=${c.id}`} className="flex flex-col items-center gap-1 text-xs font-semibold">
              <span className="flex size-14 items-center justify-center rounded-full bg-primario text-sobre-primario"><Plus className="size-7" aria-hidden /></span>Recolección
            </Link>
          )}
        </div>
      </section>

      {esAdmin && (
        <Pestanas activa={tab} items={[
          { clave: "resumen", texto: "Datos", href: base, icono: Info },
          { clave: "historial", texto: "Historial", href: `${base}?tab=historial`, cuenta: c.recolecciones.length, icono: History },
          { clave: "dinero", texto: "Dinero", href: `${base}?tab=dinero`, icono: Wallet },
          { clave: "puntos", texto: "Puntos", href: `${base}?tab=puntos`, icono: Award },
          { clave: "certificados", texto: "Certificados", href: `${base}?tab=certificados`, icono: FileBadge },
        ]} />
      )}

      {tab === "resumen" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="flex flex-col gap-4">
            <Tarjeta>
              <dl>
                <Fila etiqueta="📱 WhatsApp">{mostrarCelular(c.whatsapp)}</Fila>
                {c.contacto && <Fila etiqueta="👤 Contacto">{c.contacto}</Fila>}
                <Fila etiqueta="📍 Dirección">{c.direccion}</Fila>
                {c.referencias && <Fila etiqueta="🧭 Referencias">{c.referencias}</Fila>}
                {c.horario && <Fila etiqueta="🕒 Horario">{c.horario}</Fila>}
                {esAdmin && c.documento && <Fila etiqueta="🪪 NIT / cédula">{c.documento}</Fila>}
                {esAdmin && c.correo && <Fila etiqueta="✉️ Correo">{c.correo}</Fila>}
                {esAdmin && <Fila etiqueta="🎁 Reconocimiento">{RECONOCIMIENTOS[c.reconocimiento]}</Fila>}
              </dl>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {c.materiales.map((cm) => <ChipMaterial key={cm.id} material={mat(cm.materialId)} texto={`${mat(cm.materialId).nombre.split(" ")[0]} · ${cantidad(cm.cantidadHabitual, mat(cm.materialId).unidad)}`} />)}
              </div>
              {esAdmin && c.notas && <p className="mt-3 rounded-[10px] bg-fondo p-3 text-sm text-texto-2">{c.notas}</p>}
            </Tarjeta>
            {esAdmin && <CodigoPortal clienteId={c.id} />}
          </div>
          <MapaGeneral centro={[c.lat, c.lng]} alto={260} puntos={[{ id: c.id, lat: c.lat, lng: c.lng, color: mat(c.materiales[0]?.materialId ?? materiales[0].id)?.color ?? "#1B7A4B", icono: mat(c.materiales[0]?.materialId ?? materiales[0].id)?.icono, titulo: c.nombre }]} />
        </div>
      )}

      {tab === "historial" && (
        c.recolecciones.length === 0 ? (
          <EstadoVacio icono={ClipboardList} titulo="Este cliente todavía no tiene recolecciones" accion={<BotonEnlace href={`/recolecciones/nueva?cliente=${c.id}`} icono={<Plus className="size-5" />}>Nueva recolección</BotonEnlace>} />
        ) : (
          <Tabla>
            <thead><tr><th>Código</th><th>Fecha</th><th>Estado</th><th>Material</th><th className="text-right">Valor</th></tr></thead>
            <tbody>
              {c.recolecciones.map((r) => (
                <tr key={r.id}>
                  <td><Link className="font-semibold text-primario-oscuro underline" href={`/recolecciones/${r.id}`}>{r.codigo}</Link></td>
                  <td>{fechaCorta(r.fechaProgramada ?? r.fechaSolicitada)}</td>
                  <td><Chip tono={ESTADOS_RECOLECCION[r.estado].tono}>{ESTADOS_RECOLECCION[r.estado].texto}</Chip></td>
                  <td>{r.items.filter((i) => (i.cantidadReal ?? i.cantidadEstimada) > 0).map((i) => `${mat(i.materialId).nombre.split(" ")[0]} ${cantidad(i.cantidadReal ?? i.cantidadEstimada, mat(i.materialId).unidad)}`).join(" · ")}</td>
                  <td className="cifra text-right">{dinero(r.valorReal ?? r.valorEstimado)}{r.valorReal === null && <span className="block text-sm text-texto-2">estimado</span>}</td>
                </tr>
              ))}
            </tbody>
          </Tabla>
        )
      )}

      {tab === "dinero" && (() => {
        const pagado = hechas.filter((r) => r.estadoPago === "PAGADO").reduce((a, r) => a + (r.pagoClienteReal ?? 0), 0);
        const pendientePago = hechas.filter((r) => r.estadoPago === "PENDIENTE").reduce((a, r) => a + (r.pagoClienteReal ?? 0), 0);
        const valor = hechas.reduce((a, r) => a + (r.valorReal ?? 0), 0);
        return (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Dato titulo="Le hemos pagado" valor={dinero(pagado)} detalle={pendientePago ? `Y le debemos ${dinero(pendientePago)}` : "No le debemos nada"} />
            <Dato titulo="Valor del material que nos entregó" valor={dinero(valor)} detalle={`${hechas.length} recolecciones hechas`} />
            <Dato titulo="Ganancia aproximada con este cliente" valor={<span className={valor - pagado - pendientePago >= 0 ? "text-exito" : "text-peligro"}>{dinero(valor - pagado - pendientePago)}</span>} detalle="Valor del material menos lo que se le paga" />
          </div>
        );
      })()}

      {tab === "puntos" && <PestanaPuntos clienteId={c.id} empresaNiveles={empresa.nivelesJson} programa={empresa.programaPuntos} reconocimiento={c.reconocimiento} items={hechas.flatMap((r) => r.items.map((i) => ({ materialId: i.materialId, cantidad: i.cantidadReal ?? 0 })))} />}

      {tab === "certificados" && <PestanaCertificados clienteId={c.id} esNegocio={c.tipoCliente.esNegocio} />}
    </>
  );
}

async function PestanaPuntos({ clienteId, empresaNiveles, programa, reconocimiento, items }: { clienteId: number; empresaNiveles: string; programa: string; reconocimiento: string; items: { materialId: number; cantidad: number }[] }) {
  const [s, movs, canjes, beneficios, materiales] = await Promise.all([
    saldoPuntos(db, clienteId),
    db.movimientoPuntos.findMany({ where: { clienteId }, orderBy: { fecha: "desc" }, take: 50 }),
    db.canje.findMany({ where: { clienteId }, include: { beneficio: { include: { aliado: true } } }, orderBy: { fecha: "desc" } }),
    db.beneficio.findMany({ where: { activo: true, aliado: { activo: true } }, include: { aliado: true }, orderBy: { puntos: "asc" } }),
    obtenerMateriales(),
  ]);
  const nivel = nivelDe(s.ganados, leerNiveles(empresaNiveles));
  const imp = impacto(items, materiales);
  return (
    <div className="flex flex-col gap-5">
      {reconocimiento !== "PUNTOS" && <p className="rounded-[10px] bg-fondo p-3 text-texto-2">Este cliente no está en {programa}: su reconocimiento es &quot;{RECONOCIMIENTOS[reconocimiento]}&quot;. Puedes cambiarlo en Editar.</p>}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Dato titulo="Saldo de puntos" icono={Award} valor={numero(s.saldo, 0)} detalle={<Chip tono="primario">Nivel {nivel.actual.nombre}</Chip>} accion={<CanjearBeneficio clienteId={clienteId} saldo={s.saldo} beneficios={beneficios.map((b) => ({ id: b.id, nombre: b.nombre, puntos: b.puntos, aliado: b.aliado.nombre, disponibles: b.disponibles }))} />} />
        <Dato titulo="Ganados" valor={numero(s.ganados, 0)} detalle={nivel.siguiente ? `Faltan ${nivel.faltan} para ${nivel.siguiente.nombre}` : "Nivel más alto"} />
        <Dato titulo="Canjeados" valor={numero(s.canjeados, 0)} detalle={`Vencidos: ${numero(s.vencidos, 0)}`} />
        <Dato titulo="Agua protegida" icono={Droplets} tono="agua" valor={`${numero(imp.agua, 0)} L`} detalle={`CO₂ evitado aprox.: ${numero(imp.co2, 0)} kg`} />
      </div>
      {canjes.length > 0 && (
        <section>
          <h2 className="mb-2 text-xl font-semibold">Cupones</h2>
          <Tabla>
            <thead><tr><th>Cupón</th><th>Beneficio</th><th>Fecha</th><th>Estado</th><th></th></tr></thead>
            <tbody>
              {canjes.map((cj) => (
                <tr key={cj.id}>
                  <td className="font-semibold tracking-wider">{cj.codigoCupon}</td>
                  <td>{cj.beneficio.nombre}<span className="block text-sm text-texto-2">{cj.beneficio.aliado.nombre}</span></td>
                  <td>{fechaHora(cj.fecha)}</td>
                  <td><Chip tono={cj.estado === "ACTIVO" ? "info" : cj.estado === "USADO" ? "exito" : "peligro"}>{cj.estado === "ACTIVO" ? "Sin usar" : cj.estado === "USADO" ? "Usado" : "Anulado"}</Chip></td>
                  <td>{cj.estado === "ACTIVO" && <AnularCanje canjeId={cj.id} codigo={cj.codigoCupon} />}</td>
                </tr>
              ))}
            </tbody>
          </Tabla>
        </section>
      )}
      <section>
        <h2 className="mb-2 text-xl font-semibold">Movimientos</h2>
        {movs.length === 0 ? <p className="text-texto-2">Todavía no hay movimientos de puntos.</p> : (
          <Tabla>
            <thead><tr><th>Fecha</th><th>Qué pasó</th><th>Detalle</th><th className="text-right">Puntos</th></tr></thead>
            <tbody>
              {movs.map((m) => (
                <tr key={m.id}><td>{fechaHora(m.fecha)}</td><td>{TIPOS_PUNTOS[m.tipo]}</td><td className="text-texto-2">{m.detalle}</td><td className={`cifra text-right font-semibold ${m.puntos >= 0 ? "text-exito" : "text-peligro"}`}>{m.puntos > 0 ? "+" : ""}{m.puntos}</td></tr>
              ))}
            </tbody>
          </Tabla>
        )}
      </section>
    </div>
  );
}

async function PestanaCertificados({ clienteId, esNegocio }: { clienteId: number; esNegocio: boolean }) {
  const certs = await db.certificado.findMany({ where: { clienteId }, orderBy: { creadoEn: "desc" } });
  return certs.length === 0 ? (
    <EstadoVacio icono={FileBadge} titulo="Este cliente no tiene certificados" texto={esNegocio ? "Genera su certificado de disposición final después de recoger su aceite." : "Los certificados son para negocios."}
      accion={<BotonEnlace href={`/certificados/nuevo?cliente=${clienteId}`} icono={<Plus className="size-5" />}>Nuevo certificado</BotonEnlace>} />
  ) : (
    <div className="flex flex-col gap-3">
      <div className="flex justify-end"><BotonEnlace href={`/certificados/nuevo?cliente=${clienteId}`} icono={<Plus className="size-5" />}>Nuevo certificado</BotonEnlace></div>
      <Tabla>
        <thead><tr><th>Consecutivo</th><th>Estado</th><th>Emitido</th><th></th></tr></thead>
        <tbody>
          {certs.map((x) => (
            <tr key={x.id}>
              <td className="font-semibold">{x.consecutivo ?? "Borrador"}</td>
              <td><Chip tono={x.estado === "EMITIDO" ? "exito" : x.estado === "ANULADO" ? "peligro" : "neutro"}>{x.estado === "EMITIDO" ? "Emitido" : x.estado === "ANULADO" ? "Anulado" : "Borrador"}</Chip></td>
              <td>{x.emitidoEn ? fechaHora(x.emitidoEn) : "—"}</td>
              <td className="text-right"><Link className="font-semibold text-primario-oscuro underline" href={`/certificados/${x.id}`}>Ver</Link></td>
            </tr>
          ))}
        </tbody>
      </Tabla>
    </div>
  );
}
