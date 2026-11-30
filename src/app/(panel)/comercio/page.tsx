import Link from "next/link";
import { Plus, Scale, ShoppingCart, Star, Factory, ChevronRight } from "lucide-react";
import { requerirUsuario } from "@/lib/sesion";
import { db } from "@/lib/db";
import { obtenerContexto } from "@/lib/datos";
import { hoy, fechaCorta, diferenciaDias, inicioMes, sumarMeses, nombreMes } from "@/lib/fechas";
import { dinero, cantidad, numero } from "@/lib/formato";
import { TIPOS_COMPRADOR } from "@/lib/constantes";
import { Chip, Encabezado, EstadoVacio, Pestanas } from "@/components/ui/basicos";
import { Deslizable, ListaCorta } from "@/components/ui/simples";
import { BotonEnlace } from "@/components/ui/Boton";
import { ChipMaterial, IconoMaterial } from "@/components/ui/MaterialIcono";
import { PagoRecibido } from "@/components/comercio/AccionesVenta";
import { GraficoBarras, GraficoLinea } from "@/components/graficos/Graficos";

export const metadata = { title: "Ventas" };

const dineroCorto = (n: number) => (Math.abs(n) >= 1_000_000 ? `$ ${numero(n / 1_000_000, 1)} M` : Math.abs(n) >= 10_000 ? `$ ${numero(n / 1000, 0)} mil` : dinero(n));

export default async function Comercio({ searchParams }: { searchParams: Promise<{ vista?: string; material?: string }> }) {
  await requerirUsuario("administrar");
  const sp = await searchParams;
  const vista = sp.vista ?? "ventas";
  const H = hoy();
  const ctx = await obtenerContexto();
  const [ventas, compradores, cuentas] = await Promise.all([
    db.venta.findMany({ include: { comprador: true, items: true }, orderBy: [{ fecha: "desc" }, { id: "desc" }] }),
    db.comprador.findMany({ where: { archivado: vista === "archivados" }, orderBy: { nombre: "asc" } }),
    db.cuenta.findMany({ where: { activo: true } }),
  ]);
  type Venta = (typeof ventas)[number];
  const mat = (id: number) => ctx.materiales.find((m) => m.id === id)!;
  const estadoPago = (v: (typeof ventas)[number]) =>
    v.anulada ? { tono: "neutro" as const, texto: "Anulada" }
    : v.estadoPago === "PAGADA" ? { tono: "exito" as const, texto: "Pagada" }
    : v.fechaLimitePago && v.fechaLimitePago < H ? { tono: "peligro" as const, texto: "Vencida", detalle: `vencida hace ${diferenciaDias(v.fechaLimitePago, H)} ${diferenciaDias(v.fechaLimitePago, H) === 1 ? "día" : "días"}` }
    : { tono: "aviso" as const, texto: "Por cobrar", detalle: `paga el ${fechaCorta(v.fechaLimitePago)}` };
  const porCobrar = ventas.filter((v) => !v.anulada && v.estadoPago === "PENDIENTE");
  const delMes = ventas.filter((v) => !v.anulada && v.fecha >= inicioMes(H));

  return (
    <>
      <Encabezado titulo="Ventas" subtitulo="Vende cada material a quien mejor pague, sabiendo la ganancia real." ayuda="comercio"
        acciones={<BotonEnlace href="/comercio/vender" className="rounded-full" icono={<Plus className="size-5" />}>Vender</BotonEnlace>} />
      {/* Cifras del mes en una sola tarjeta */}
      <section className="mb-3 grid grid-cols-3 divide-x divide-borde rounded-[18px] bg-superficie py-3 text-center shadow-[0_2px_10px_rgba(20,40,30,0.06)]">
        <div className="px-1"><p className="text-xs font-semibold text-texto-2 sm:text-sm">Vendido</p><p className="cifra text-base font-bold sm:text-2xl">{dineroCorto(delMes.reduce((a, v) => a + v.total, 0))}</p><p className="text-xs text-texto-2">este mes</p></div>
        <div className="px-1"><p className="text-xs font-semibold text-texto-2 sm:text-sm">Ganancia</p><p className="cifra text-base font-bold text-exito sm:text-2xl">{dineroCorto(delMes.reduce((a, v) => a + v.gananciaNeta, 0))}</p><p className="text-xs text-texto-2">neta del mes</p></div>
        <Link href="/comercio?vista=cobrar" className="px-1"><p className="text-xs font-semibold text-texto-2 sm:text-sm">Por cobrar</p><p className={`cifra text-base font-bold sm:text-2xl ${porCobrar.some((v) => v.fechaLimitePago && v.fechaLimitePago < H) ? "text-peligro" : "text-aviso-texto"}`}>{dineroCorto(porCobrar.reduce((a, v) => a + v.total, 0))}</p><p className="text-xs text-texto-2">{porCobrar.length} ventas</p></Link>
      </section>
      <Link href="/comercio/comparador" className="mb-4 flex min-h-14 items-center gap-3 rounded-[18px] border border-[#f3dca6] bg-acento-suave px-4 font-bold text-[#6b4a00]">
        <Scale className="size-6 shrink-0" aria-hidden /><span className="flex-1">¿A quién me conviene vender?</span><ChevronRight className="size-5" aria-hidden />
      </Link>
      <Pestanas activa={vista} items={[
        { clave: "ventas", texto: "Ventas", href: "/comercio" },
        { clave: "cobrar", texto: "Por cobrar", href: "/comercio?vista=cobrar", cuenta: porCobrar.length },
        { clave: "compradores", texto: "Compradores", href: "/comercio?vista=compradores" },
        { clave: "reportes", texto: "Reportes", href: "/comercio?vista=reportes" },
      ]} />

      {(vista === "ventas" || vista === "cobrar") && ((vista === "cobrar" ? porCobrar : ventas).length === 0 ? (
        <EstadoVacio icono={ShoppingCart} titulo={vista === "cobrar" ? "¡Nadie te debe! No tienes ventas por cobrar" : "Todavía no tienes ventas"} accion={<BotonEnlace href="/comercio/vender" icono={<Plus className="size-5" />}>Registrar venta</BotonEnlace>} />
      ) : (
        <ListaCorta mostrar={12} className="grid grid-cols-1 gap-2 lg:grid-cols-2">
          {(vista === "cobrar" ? porCobrar : ventas).map((v) => {
            const e = estadoPago(v);
            const m0 = mat(v.items[0]?.materialId ?? -1);
            return (
              <li key={v.id} className={`rounded-[18px] bg-superficie shadow-[0_2px_10px_rgba(20,40,30,0.06)] ${v.anulada ? "opacity-60" : ""}`}>
                <Link href={`/comercio/ventas/${v.id}`} className="flex min-h-16 items-center gap-3 p-3">
                  {m0 ? <IconoMaterial material={m0} tamano="lg" /> : null}
                  <span className="min-w-0 flex-1">
                    <b className="block truncate text-[16px] leading-tight">{v.comprador.nombre}</b>
                    <span className="mt-0.5 block truncate text-sm text-texto-2">{"detalle" in e && e.detalle ? <b className={e.tono === "peligro" ? "text-peligro-texto" : "text-aviso-texto"}>{e.detalle} · </b> : null}{fechaCorta(v.fecha)} · {v.items.map((i) => `${mat(i.materialId).nombre.split(" ")[0]} ${cantidad(i.cantidad, mat(i.materialId).unidad)}`).join(", ")}</span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1">
                    <b className="cifra">{dinero(v.total)}</b>
                    {e.tono !== "exito" && <Chip tono={e.tono} className="!px-2 !text-xs">{e.texto}</Chip>}
                  </span>
                </Link>
                {!v.anulada && v.estadoPago === "PENDIENTE" && <div className="flex justify-end border-t border-borde px-3 py-2"><PagoRecibido ventaId={v.id} total={v.total} comprador={v.comprador.nombre} cuentas={cuentas} hoy={H} /></div>}
              </li>
            );
          })}
        </ListaCorta>
      ))}

      {(vista === "compradores" || vista === "archivados") && (
        <>
          <div className="mb-3 flex items-center justify-between gap-2">
            <Link href={vista === "archivados" ? "/comercio?vista=compradores" : "/comercio?vista=archivados"} className="flex min-h-11 items-center font-semibold text-primario-oscuro">{vista === "archivados" ? "← Ver activos" : "Ver archivados"}</Link>
            <BotonEnlace href="/comercio/compradores/nuevo" variante="secundario" className="rounded-full" icono={<Plus className="size-5" />}>Comprador</BotonEnlace>
          </div>
          {compradores.length === 0 ? (
            <EstadoVacio icono={Factory} titulo={vista === "archivados" ? "No hay compradores archivados" : "Todavía no tienes compradores"} texto="Agrega el primero para saber a quién te conviene vender." accion={<BotonEnlace href="/comercio/compradores/nuevo" icono={<Plus className="size-5" />}>Agregar comprador</BotonEnlace>} />
          ) : (
            <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {compradores.map((c) => {
                const precios = ctx.precios.filter((p) => p.compradorId === c.id);
                return (
                  <li key={c.id}>
                    <Link href={`/comercio/compradores/${c.id}`} className="flex h-full flex-col gap-2 rounded-[18px] bg-superficie p-4 shadow-[0_2px_10px_rgba(20,40,30,0.06)] hover:bg-[#fafcf9]">
                      <div className="flex items-start justify-between gap-2">
                        <div><p className="text-lg font-semibold">{c.nombre}</p><p className="text-texto-2">{TIPOS_COMPRADOR[c.tipo]} · {c.ciudad}</p></div>
                        <span className="flex items-center gap-0.5 text-acento" aria-label={`Calificación ${c.calificacion} de 5`}>{Array.from({ length: 5 }, (_, i) => <Star key={i} className={`size-4 ${i < c.calificacion ? "fill-current" : "text-borde"}`} aria-hidden />)}</span>
                      </div>
                      <div className="flex flex-wrap gap-1">{precios.map((p) => <ChipMaterial key={`${p.materialId}-${p.estadoMaterial}`} material={mat(p.materialId)} texto={`${mat(p.materialId).nombre.split(" ")[0]}${p.estadoMaterial === "PRENSADO" ? " prensado" : ""}: ${dinero(p.precio)}/${p.unidad}`} />)}</div>
                      <p className="text-sm text-texto-2">{c.formaPago === "CREDITO" ? `Paga a ${c.plazoDias} días` : "De contado"} · flete {c.quienPagaFlete === "YO" ? "mío" : "de él"}</p>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      {vista === "reportes" && <Reportes ventas={ventas.filter((v) => !v.anulada)} materialSel={sp.material ? Number(sp.material) : null} />}
    </>
  );

  function Reportes({ ventas, materialSel }: { ventas: Venta[]; materialSel: number | null }) {
    const desde = inicioMes(H);
    const mes = ventas.filter((v) => v.fecha >= desde);
    const porMaterial = new Map<number, number>();
    const porComprador = new Map<string, number>();
    for (const v of mes) {
      porComprador.set(v.comprador.nombre, (porComprador.get(v.comprador.nombre) ?? 0) + v.total);
      for (const i of v.items) porMaterial.set(i.materialId, (porMaterial.get(i.materialId) ?? 0) + Math.round(i.cantidad * i.precio));
    }
    const vendidos = [...new Set(ventas.flatMap((v) => v.items.map((i) => i.materialId)))];
    const m = materialSel ?? vendidos[0];
    const meses = Array.from({ length: 5 }, (_, k) => inicioMes(sumarMeses(inicioMes(H), k - 4)));
    const linea = meses.map((ini) => {
      const fin = inicioMes(sumarMeses(ini, 1));
      const its = ventas.filter((v) => v.fecha >= ini && v.fecha < fin).flatMap((v) => v.items).filter((i) => i.materialId === m);
      const cant = its.reduce((a, i) => a + i.cantidad, 0);
      return { fecha: nombreMes(ini, true), valor: cant ? Math.round(its.reduce((a, i) => a + i.cantidad * i.precio, 0) / cant) : 0 };
    }).filter((x) => x.valor > 0);
    return (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <GraficoBarras titulo="Ventas del mes por material" datos={[...porMaterial].map(([id, valor]) => ({ nombre: mat(id).nombre, valor })).sort((a, b) => b.valor - a.valor)} />
        <GraficoBarras titulo="Ventas del mes por comprador" datos={[...porComprador].map(([nombre, valor]) => ({ nombre, valor })).sort((a, b) => b.valor - a.valor)} />
        <div className="lg:col-span-2">
          <Deslizable etiqueta="Material" className="mb-2">
            {vendidos.map((id) => <Link key={id} href={`/comercio?vista=reportes&material=${id}`} aria-current={id === m ? "page" : undefined} className={`flex min-h-11 shrink-0 items-center rounded-full border px-3 font-semibold whitespace-nowrap ${id === m ? "border-primario bg-primario text-sobre-primario" : "border-borde bg-superficie"}`}>{mat(id).nombre.split(" ")[0]}</Link>)}
          </Deslizable>
          {m && <GraficoLinea titulo={`Precio promedio obtenido: ${mat(m).nombre.toLowerCase()}`} unidad={mat(m).unidad === "litros" ? "litro" : "kg"} datos={linea} />}
        </div>
      </div>
    );
  }
}
