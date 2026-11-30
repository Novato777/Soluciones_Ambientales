import Link from "next/link";
import {
  Inbox, Bell, Wallet, Route, TriangleAlert, Droplets, CloudRain, Package, Wrench, Truck, Info, ChevronDown, ChevronRight,
} from "lucide-react";
import { requerirUsuario } from "@/lib/sesion";
import { db } from "@/lib/db";
import { obtenerContexto, obtenerEmpresa } from "@/lib/datos";
import { hoy, fechaLarga, sumarDias, inicioMes } from "@/lib/fechas";
import { dinero, cantidad, numero } from "@/lib/formato";
import { antiguedadPrecios, paraAvisarHoy, perdidaPrensa, recordatoriosAgrupados, resumenInventario, totalesDinero } from "@/lib/consultas";
import { obtenerClima, avisoLluvia } from "@/lib/clima";
import { impacto } from "@/lib/servicios/puntos";
import { Alerta, Barra, Seccion, Tarjeta } from "@/components/ui/basicos";
import { CuadriculaIconos } from "@/components/panel/CuadriculaIconos";
import { MENU_ADMIN } from "@/components/panel/menu";
import { ConductoresEnVivo } from "@/components/mapa/ConductoresEnVivo";
import { IconoMaterial } from "@/components/ui/MaterialIcono";
import { ParadasDelDia } from "@/components/operario/ParadasDelDia";

export const metadata = { title: "Inicio" };

function saludo() {
  const h = Number(new Intl.DateTimeFormat("es-CO", { hour: "numeric", hour12: false, timeZone: "America/Bogota" }).format(new Date()));
  return h < 12 ? "Buenos días" : h < 19 ? "Buenas tardes" : "Buenas noches";
}

export default async function Inicio({ searchParams }: { searchParams: Promise<{ sinPermiso?: string }> }) {
  const u = await requerirUsuario();
  const sp = await searchParams;
  if (u.rol === "OPERARIO") {
    return <ParadasDelDia operarioId={u.id} nombre={u.nombre} />;
  }

  const H = hoy();
  const ctx = await obtenerContexto();
  const empresa = await obtenerEmpresa();
  const [deHoy, nuevas, grupos, mes, inv, precios, prensa, ayerSinCerrar, clima, itemsMes, compradores, ubicaciones] = await Promise.all([
    db.recoleccion.findMany({ where: { fechaProgramada: H, estado: { not: "CANCELADA" } }, select: { estado: true } }),
    db.recoleccion.count({ where: { estado: "NUEVA" } }),
    recordatoriosAgrupados(),
    totalesDinero(inicioMes(H), H),
    resumenInventario(ctx),
    antiguedadPrecios(ctx),
    perdidaPrensa(ctx),
    db.recoleccion.count({ where: { estado: { in: ["PROGRAMADA", "EN_CAMINO"] }, fechaProgramada: { lt: H } } }),
    obtenerClima(empresa.baseLat, empresa.baseLng),
    db.recoleccionItem.findMany({ where: { recoleccion: { estado: "RECOLECTADA", recolectadaEn: { gte: new Date(`${inicioMes(H)}T00:00:00-05:00`) } } }, select: { materialId: true, cantidadReal: true } }),
    db.comprador.findMany({ where: { archivado: false, cantidadMinima: { gt: 0 } }, include: { precios: true } }),
    db.ubicacionInventario.findMany({ where: { activo: true, capacidadKg: { gt: 0 } } }),
  ]);
  const hechas = deHoy.filter((r) => r.estado === "RECOLECTADA").length;
  const pendientes = deHoy.filter((r) => r.estado === "PROGRAMADA" || r.estado === "EN_CAMINO").length;
  const { hoy: rHoy, vencidos } = paraAvisarHoy(grupos);
  const agua = impacto(itemsMes.map((i) => ({ materialId: i.materialId, cantidad: i.cantidadReal ?? 0 })), ctx.materiales).agua;
  const maxValor = Math.max(1, ...inv.porMaterial.map((m) => m.valor));

  // Avisos importantes (solo si hay algo)
  const avisos: Aviso[] = [];
  if (ayerSinCerrar) avisos.push({ texto: `Hay ${ayerSinCerrar} ${ayerSinCerrar === 1 ? "recolección de días anteriores sin cerrar" : "recolecciones de días anteriores sin cerrar"}.`, href: "/recolecciones?vista=sin-cerrar", icono: TriangleAlert, tono: "peligro" });
  for (const p of precios.filter((x) => x.dias > 15)) avisos.push({ texto: `El precio de${p.material.nombre === "Cartón" ? "l" : ""} ${p.material.nombre.toLowerCase()} no se actualiza hace ${p.dias} días.`, href: "/dinero/precios", icono: TriangleAlert, tono: "aviso" });
  if (prensa && prensa.valor > 0) avisos.push({ texto: `La prensa está ${prensa.estado === "DANADO" ? "dañada" : "en reparación"}: con ${numero(prensa.kg, 0)} kg de material suelto (guardado y vendido este mes) estás dejando de ganar aprox. ${dinero(prensa.valor)}.`, href: "/inventario?vista=equipos", icono: Wrench, tono: "aviso" });
  if (clima) {
    const manana = clima.diario.find((d) => d.fecha === sumarDias(H, 1));
    if (manana && manana.lluviaMax >= 60) avisos.push({ texto: `Mañana hay probabilidad de lluvia de ${manana.lluviaMax} % en la ruta. ${avisoLluvia(clima, manana.fecha) ?? ""}`, href: "/mapa/ruta", icono: CloudRain, tono: "info" });
  }
  for (const c of compradores) {
    for (const m of ctx.materiales) {
      if (!c.precios.some((p) => p.materialId === m.id)) continue;
      const hay = inv.porMaterial.find((x) => x.material.id === m.id)?.total ?? 0;
      if (hay >= c.cantidadMinima) avisos.push({ texto: `Tienes ${cantidad(hay, m.unidad)} de ${m.nombre.toLowerCase()}: ya alcanza para un envío a ${c.nombre} (${c.ciudad}).`, href: `/comercio/comparador?material=${m.id}`, icono: Truck, tono: "info" });
    }
  }
  for (const ub of ubicaciones) {
    const kg = inv.lineas.filter((l) => l.ubicacionId === ub.id).reduce((a, l) => {
      const m = ctx.materiales.find((x) => x.id === l.materialId)!;
      return a + (m.unidad === "litros" ? l.cantidad * (m.factorKgPorLitro ?? 0.92) : l.cantidad);
    }, 0);
    if (ub.capacidadKg && kg >= ub.capacidadKg * 0.8) avisos.push({ texto: `${ub.nombre} está al ${Math.round((kg / ub.capacidadKg) * 100)} % de su capacidad.`, href: "/inventario", icono: Package, tono: "aviso" });
  }

  // Lo más urgente primero.
  const peso = { peligro: 0, aviso: 1, info: 2 } as const;
  avisos.sort((x, y) => peso[x.tono] - peso[y.tono]);

  const progreso = deHoy.length ? Math.round((hechas / deHoy.length) * 100) : 0;
  const modulos = MENU_ADMIN.flatMap((g) => g.items).filter((i) => i.href !== "/inicio")
    .map((i) => ({ ...i, cuenta: i.href === "/recolecciones" ? nuevas : i.href === "/recordatorios" ? rHoy.length + vencidos.length : undefined }));

  return (
    <>
      {sp.sinPermiso && <div className="mb-4"><Alerta tono="aviso" icono={Info}>No tienes permiso para entrar a esa pantalla.</Alerta></div>}

      {/* Tarjeta principal: saludo + cómo va el día */}
      <section className="relative mb-4 overflow-hidden rounded-[24px] bg-primario-oscuro text-sobre-primario shadow-[0_8px_24px_rgba(20,60,40,0.25)]">
        {/* Imagen de fondo: la ilustración queda a la derecha; a la izquierda, el texto sobre un velo verde para que se lea bien. */}
        <picture>
          <source media="(min-width: 768px)" srcSet="/img/reciclaje-aceite-1600.webp" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/img/reciclaje-aceite-800.webp" alt="" aria-hidden width={800} height={533} fetchPriority="high"
            className="absolute inset-0 size-full object-cover object-[78%_center] md:left-auto md:w-3/5 md:object-[center_42%]" />
        </picture>
        <div className="absolute inset-0 bg-gradient-to-r from-primario-oscuro/95 via-primario-oscuro/75 to-primario-oscuro/10 md:bg-[linear-gradient(to_right,var(--primario-oscuro)_40%,transparent_72%)]" aria-hidden />
        <div className="relative flex min-h-[210px] flex-col justify-between gap-4 p-5 sm:min-h-[230px] md:min-h-[260px] md:p-6">
          <div className="flex items-start gap-4">
            <div className="min-w-0 flex-1 drop-shadow-[0_1px_2px_rgba(0,0,0,0.35)]">
              <p className="text-sm opacity-90 first-letter:uppercase">{fechaLarga(H, false)}</p>
              <h1 className="text-[24px] leading-tight font-bold sm:text-[28px]">{saludo()}, {u.nombre.split(" ")[0]}</h1>
              <p className="mt-1 text-[15px] opacity-95"><b className="text-lg">{hechas}</b> de <b className="text-lg">{deHoy.length}</b> recolecciones hechas hoy</p>
            </div>
            <span className="shrink-0 rounded-full bg-primario-oscuro/40 p-1 backdrop-blur-sm"><Anillo valor={progreso} /></span>
          </div>
          <div className="grid grid-cols-2 gap-2 md:max-w-md">
            <Link href="/recolecciones" className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-white font-bold text-primario-oscuro shadow-sm">
              <Inbox className="size-5" aria-hidden /> Pedidos {nuevas > 0 && <span className="rounded-full bg-acento px-2 text-sm text-sobre-acento">{nuevas}</span>}
            </Link>
            <Link href="/mapa?vista=rutas" className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-white/20 font-bold backdrop-blur-sm">
              <Route className="size-5" aria-hidden /> Ruta de hoy
            </Link>
          </div>
        </div>
      </section>

      {/* Tres cifras rápidas */}
      <div className="mb-5 grid grid-cols-3 gap-2">
        <Link href="/recordatorios" className="flex flex-col items-center gap-1 rounded-[18px] bg-superficie p-3 text-center shadow-[0_2px_10px_rgba(20,40,30,0.06)]">
          <span className="flex size-10 items-center justify-center rounded-full bg-acento-suave text-[#9a6700]"><Bell className="size-5" aria-hidden /></span>
          <b className="cifra text-xl leading-none">{rHoy.length}</b>
          <span className="text-xs text-texto-2">Recordar hoy{vencidos.length ? ` · ${vencidos.length} tarde` : ""}</span>
        </Link>
        <Link href="/dinero" className="flex flex-col items-center gap-1 rounded-[18px] bg-superficie p-3 text-center shadow-[0_2px_10px_rgba(20,40,30,0.06)]">
          <span className="flex size-10 items-center justify-center rounded-full bg-exito-suave text-exito"><Wallet className="size-5" aria-hidden /></span>
          <b className={`cifra text-base leading-none sm:text-xl ${mes.ganancia >= 0 ? "text-exito" : "text-peligro"}`}>{dineroCorto(mes.ganancia)}</b>
          <span className="text-xs text-texto-2">Ganancia del mes</span>
        </Link>
        <div className="flex flex-col items-center gap-1 rounded-[18px] bg-superficie p-3 text-center shadow-[0_2px_10px_rgba(20,40,30,0.06)]">
          <span className="flex size-10 items-center justify-center rounded-full bg-agua-suave text-agua"><Droplets className="size-5" aria-hidden /></span>
          <b className="cifra text-base leading-none sm:text-xl">{numeroCorto(agua)} L</b>
          <span className="text-xs text-texto-2">Agua protegida</span>
        </div>
      </div>

      {avisos.length > 0 && (
        <section className="mb-5 flex flex-col gap-2" aria-label="Avisos">
          {/* Solo el aviso más urgente a la vista; los demás, plegados. */}
          <FilaAviso a={avisos[0]} />
          {avisos.length > 1 && (
            <details className="group">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-center gap-2 rounded-full font-semibold text-aviso-texto">
                <TriangleAlert className="size-5" aria-hidden /> Ver {avisos.length - 1} {avisos.length === 2 ? "aviso más" : "avisos más"}
                <ChevronDown className="size-5 transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              <ul className="mt-1 flex flex-col gap-2">
                {avisos.slice(1).map((a, i) => <li key={i}><FilaAviso a={a} /></li>)}
              </ul>
            </details>
          )}
        </section>
      )}

      <Seccion titulo="Módulos" className="md:hidden">
        <Tarjeta><CuadriculaIconos items={modulos} /></Tarjeta>
      </Seccion>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Seccion titulo="Conductores" accion={<Link href="/mapa" className="flex min-h-11 items-center font-semibold text-primario-oscuro">Ver mapa <ChevronRight className="size-5" aria-hidden /></Link>}>
          <ConductoresEnVivo />
        </Seccion>
        <Seccion titulo="En bodega" accion={<Link href="/inventario" className="flex min-h-11 items-center font-semibold text-primario-oscuro">Ver todo <ChevronRight className="size-5" aria-hidden /></Link>}>
          <Tarjeta>
            <ul className="flex flex-col gap-3">
              {inv.porMaterial.filter((m) => m.total > 0).map((m) => (
                <li key={m.material.id} className="flex items-center gap-3">
                  <IconoMaterial material={m.material} />
                  <div className="min-w-0 flex-1">
                    <div className="flex justify-between gap-x-3">
                      <span className="truncate font-semibold">{m.material.nombre}</span>
                      <b className="cifra shrink-0">{dinero(m.valor)}</b>
                    </div>
                    <Barra valor={m.valor} max={maxValor} color={m.material.color} etiqueta={`Valor de ${m.material.nombre}`} />
                    <span className="cifra text-xs text-texto-2">{cantidad(m.total, m.material.unidad)}</span>
                  </div>
                </li>
              ))}
            </ul>
            <p className="mt-3 flex justify-between border-t border-borde pt-3 text-lg"><span>Total</span><b className="cifra">{dinero(inv.total)}</b></p>
          </Tarjeta>
        </Seccion>
      </div>
    </>
  );
}

type Aviso = { texto: string; href?: string; icono: typeof Info; tono: "aviso" | "peligro" | "info" };
const FONDO_AVISO = { peligro: "border-[#f1c4c4] bg-peligro-suave", aviso: "border-[#f2d9a2] bg-aviso-suave", info: "border-[#c6d7f5] bg-info-suave" };
function FilaAviso({ a }: { a: Aviso }) {
  return (
    <Link href={a.href ?? "/inicio"} className={`flex min-h-14 items-center gap-3 rounded-[16px] border p-3 ${FONDO_AVISO[a.tono]}`}>
      <a.icono className={`size-5 shrink-0 ${a.tono === "peligro" ? "text-peligro" : a.tono === "info" ? "text-info" : "text-aviso"}`} aria-hidden />
      <span className="min-w-0 flex-1 text-[15px] leading-snug">{a.texto}</span>
      <ChevronRight className="size-5 shrink-0 text-texto-2" aria-hidden />
    </Link>
  );
}

/** Anillo de progreso del día. */
function Anillo({ valor }: { valor: number }) {
  const r = 30;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative size-20 shrink-0" role="img" aria-label={`${valor} % del día hecho`}>
      <svg viewBox="0 0 72 72" className="size-20 -rotate-90">
        <circle cx="36" cy="36" r={r} fill="none" stroke="rgba(255,255,255,.25)" strokeWidth="8" />
        <circle cx="36" cy="36" r={r} fill="none" stroke="#fff" strokeWidth="8" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - valor / 100)} />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-lg font-bold">{valor}%</span>
    </div>
  );
}

function numeroCorto(n: number) {
  return Math.abs(n) >= 1_000_000 ? `${numero(n / 1_000_000, 1)} M` : Math.abs(n) >= 10_000 ? `${numero(n / 1000, 0)} mil` : numero(n, 0);
}
function dineroCorto(n: number) {
  return `$ ${numeroCorto(n)}`;
}
