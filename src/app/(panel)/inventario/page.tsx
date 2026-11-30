import Link from "next/link";
import { Warehouse, Wrench, TriangleAlert, ChevronRight } from "lucide-react";
import { requerirUsuario } from "@/lib/sesion";
import { db } from "@/lib/db";
import { obtenerContexto } from "@/lib/datos";
import { mejorPrecioDe } from "@/lib/operaciones/base";
import { perdidaPrensa, resumenInventario } from "@/lib/consultas";
import { dinero, cantidad, numero } from "@/lib/formato";
import { fechaHora } from "@/lib/fechas";
import { ESTADOS_EQUIPO, ESTADO_MATERIAL } from "@/lib/constantes";
import { Barra, Chip, Encabezado, EstadoVacio, Pestanas, Tarjeta } from "@/components/ui/basicos";
import { Deslizable, ListaCorta } from "@/components/ui/simples";
import { FilaSimple } from "@/components/ui/filas";
import { BotonEnlace } from "@/components/ui/Boton";
import { IconoMaterial } from "@/components/ui/MaterialIcono";
import { AccionesInventario, EditarEquipo } from "@/components/inventario/AccionesInventario";
import { Termino } from "@/components/ui/ComoFunciona";

export const metadata = { title: "Inventario" };

const TIPOS_MOV: Record<string, string> = { ENTRADA: "Entrada por recolección", SALIDA: "Salida por venta", TRASLADO: "Traslado", PRENSADO: "Prensado", AJUSTE: "Ajuste / pérdida", ANULACION: "Anulación" };

export default async function Inventario({ searchParams }: { searchParams: Promise<{ vista?: string; ubicacion?: string }> }) {
  await requerirUsuario("administrar");
  const sp = await searchParams;
  const vista = sp.vista ?? "resumen";
  const ubFiltro = sp.ubicacion ? Number(sp.ubicacion) : null;
  const ctx = await obtenerContexto();
  const [inv, ubicaciones, equipos, movs, prensa] = await Promise.all([
    resumenInventario(ctx),
    db.ubicacionInventario.findMany({ where: { activo: true }, orderBy: { id: "asc" } }),
    db.equipo.findMany({ orderBy: { id: "asc" } }),
    vista === "movimientos" ? db.movimientoInventario.findMany({ orderBy: { fecha: "desc" }, take: 150 }) : Promise.resolve([]),
    perdidaPrensa(ctx),
  ]);
  const mat = (id: number) => ctx.materiales.find((m) => m.id === id)!;
  const ub = (id: number) => ubicaciones.find((u) => u.id === id)?.nombre ?? "—";
  const porMaterial = inv.porMaterial
    .map((p) => {
      if (!ubFiltro) return p;
      const ls = p.lineas.filter((l) => l.ubicacionId === ubFiltro);
      const suelto = ls.filter((l) => l.estadoMaterial === "SUELTO").reduce((a, b) => a + b.cantidad, 0);
      const prensado = ls.filter((l) => l.estadoMaterial === "PRENSADO").reduce((a, b) => a + b.cantidad, 0);
      return { ...p, suelto, prensado, total: suelto + prensado, valor: Math.round(suelto * mejorPrecioDe(ctx, p.material.id, "SUELTO") + prensado * mejorPrecioDe(ctx, p.material.id, "PRENSADO")) };
    })
    .filter((p) => p.total > 0 || p.material.activo);
  const total = porMaterial.reduce((a, b) => a + b.valor, 0);
  const prensaFunciona = !equipos.some((e) => e.nombre.toLowerCase().includes("prensa") && e.estado !== "FUNCIONANDO");
  const kgEn = (ubId: number) => inv.lineas.filter((l) => l.ubicacionId === ubId).reduce((a, l) => { const m = mat(l.materialId); return a + (m.unidad === "litros" ? l.cantidad * (m.factorKgPorLitro ?? 0.92) : l.cantidad); }, 0);

  return (
    <>
      <Encabezado titulo="Bodega" subtitulo="Lo que tienes guardado y cuánto vale." ayuda="inventario"
        acciones={<AccionesInventario prensaFunciona={prensaFunciona} lineas={inv.lineas} ubicaciones={ubicaciones.map((u) => ({ id: u.id, nombre: u.nombre }))}
          materiales={ctx.materiales.filter((m) => m.activo).map((m) => ({ id: m.id, nombre: m.nombre, unidad: m.unidad, prensable: m.prensable, difPrensado: Math.max(0, mejorPrecioDe(ctx, m.id, "PRENSADO") - mejorPrecioDe(ctx, m.id, "SUELTO")) }))} />} />
      <Pestanas llenar activa={vista} items={[
        { clave: "resumen", texto: "Resumen", href: "/inventario" },
        { clave: "movimientos", texto: "Historial", href: "/inventario?vista=movimientos" },
        { clave: "equipos", texto: "Equipos", href: "/inventario?vista=equipos" },
      ]} />

      {vista === "resumen" && (
        <>
          {prensa && prensa.valor > 0 && (
            <Link href="/inventario?vista=equipos" className="mb-4 flex min-h-14 items-center gap-3 rounded-[16px] border border-[#f2d9a2] bg-aviso-suave p-3 text-aviso-texto">
              <Wrench className="size-5 shrink-0" aria-hidden />
              <span className="min-w-0 flex-1 text-[15px] leading-snug">Prensa {prensa.estado === "DANADO" ? "dañada" : "en reparación"}: dejas de ganar <b>{dinero(prensa.valor)}</b></span>
              <ChevronRight className="size-5 shrink-0" aria-hidden />
            </Link>
          )}
          <div className="mb-3 flex items-baseline justify-between gap-3 rounded-[18px] bg-superficie p-4 shadow-[0_2px_10px_rgba(20,40,30,0.06)]">
            <span className="text-texto-2">Vale aprox. {ubFiltro ? `en ${ub(ubFiltro)}` : "en total"}</span>
            <b className="cifra text-2xl">{dinero(total)}</b>
          </div>
          <Deslizable etiqueta="Ver por ubicación" className="-mx-3 mb-4 px-3 sm:mx-0 sm:px-0">
            <Link href="/inventario" aria-current={!ubFiltro ? "page" : undefined} className={`flex min-h-11 shrink-0 items-center rounded-full border px-4 font-semibold whitespace-nowrap ${!ubFiltro ? "border-primario bg-primario text-sobre-primario" : "border-borde bg-superficie"}`}>Todo</Link>
            {ubicaciones.map((u) => (
              <Link key={u.id} href={`/inventario?ubicacion=${u.id}`} aria-current={ubFiltro === u.id ? "page" : undefined} className={`flex min-h-11 shrink-0 items-center rounded-full border px-4 font-semibold whitespace-nowrap ${ubFiltro === u.id ? "border-primario bg-primario text-sobre-primario" : "border-borde bg-superficie"}`}>{u.nombre}</Link>
            ))}
          </Deslizable>
          {porMaterial.every((p) => p.total <= 0) ? (
            <EstadoVacio icono={Warehouse} titulo="No hay material guardado aquí" texto="Cuando un operario marque una recolección como recolectada, el material aparecerá aquí." />
          ) : (
            <ul className="grid grid-cols-1 gap-2 lg:grid-cols-2">
              {porMaterial.map((p) => (
                <FilaSimple key={p.material.id} icono={<IconoMaterial material={p.material} tamano="lg" />}
                  titulo={p.material.nombre}
                  detalle={p.material.prensable && p.prensado > 0 ? `${numero(p.suelto)} ${ESTADO_MATERIAL.SUELTO.toLowerCase()} · ${numero(p.prensado)} ${ESTADO_MATERIAL.PRENSADO.toLowerCase()}`
                    : p.material.unidad === "litros" && p.material.factorKgPorLitro ? `≈ ${numero(p.total * p.material.factorKgPorLitro, 0)} kg` : undefined}
                  valor={cantidad(p.total, p.material.unidad)}
                  etiqueta={<span className="cifra text-sm text-texto-2">{dinero(p.valor)}</span>} />
              ))}
            </ul>
          )}
          <h2 className="mt-6 mb-3 text-lg font-bold sm:text-xl">Espacio</h2>
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {ubicaciones.map((u) => {
              const kg = kgEn(u.id);
              const pct = u.capacidadKg ? (kg / u.capacidadKg) * 100 : 0;
              return (
                <li key={u.id}>
                  <Tarjeta className="flex flex-col gap-2 !p-3">
                    <p className="flex justify-between gap-2"><b className="truncate">{u.nombre}</b><span className="cifra shrink-0 text-sm text-texto-2">{numero(kg, 0)}{u.capacidadKg ? ` / ${numero(u.capacidadKg, 0)}` : ""} kg</span></p>
                    {u.capacidadKg ? <Barra valor={kg} max={u.capacidadKg} color={pct >= 80 ? "var(--color-aviso)" : undefined} etiqueta={`Capacidad usada de ${u.nombre}`} /> : null}
                    {pct >= 80 && <p className="flex items-center gap-1 text-sm font-semibold text-aviso-texto"><TriangleAlert className="size-4" aria-hidden /> Está al {Math.round(pct)} %</p>}
                  </Tarjeta>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {vista === "movimientos" && (
        movs.length === 0 ? <EstadoVacio icono={Warehouse} titulo="Todavía no hay movimientos" /> : (
          <ListaCorta mostrar={20} className="grid grid-cols-1 gap-2 lg:grid-cols-2">
            {movs.map((m) => (
              <FilaSimple key={m.id}
                href={m.recoleccionId ? `/recolecciones/${m.recoleccionId}` : m.ventaId ? `/comercio/ventas/${m.ventaId}` : undefined}
                icono={<IconoMaterial material={mat(m.materialId)} />}
                titulo={TIPOS_MOV[m.tipo] ?? m.tipo}
                detalle={`${fechaHora(m.fecha)} · ${ub(m.ubicacionId)}${m.motivo ? ` · ${m.motivo}` : ""}`}
                valor={<span className={m.cantidad >= 0 ? "text-exito" : "text-peligro"}>{m.cantidad > 0 ? "+" : ""}{numero(m.cantidad)} {mat(m.materialId).unidad === "litros" ? "L" : "kg"}</span>} />
            ))}
          </ListaCorta>
        )
      )}

      {vista === "equipos" && (
        <>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {equipos.map((e) => (
              <li key={e.id}>
                <Tarjeta className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2"><p className="text-lg font-semibold">{e.nombre}</p><Chip tono={ESTADOS_EQUIPO[e.estado].tono}>{ESTADOS_EQUIPO[e.estado].texto}</Chip></div>
                  {e.notas && <p className="text-texto-2">{e.notas}</p>}
                  {e.nombre.toLowerCase().includes("prensa") && prensa && prensa.valor > 0 && <p className="rounded-[10px] bg-aviso-suave p-2 text-aviso-texto">Estás dejando de ganar aprox. {dinero(prensa.valor)} por vender el material <Termino palabra="suelto" clave="prensado" />.</p>}
                  <EditarEquipo equipo={e} />
                </Tarjeta>
              </li>
            ))}
          </ul>
          <div className="mt-3"><BotonEnlace href="/configuracion/operacion" variante="fantasma">Agregar o quitar equipos</BotonEnlace></div>
        </>
      )}
    </>
  );
}
