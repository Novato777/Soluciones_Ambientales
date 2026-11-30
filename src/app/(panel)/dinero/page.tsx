import Link from "next/link";
import { ArrowDown, ArrowDownCircle, ArrowUp, ArrowUpCircle, CalendarRange, Wallet } from "lucide-react";
import { requerirUsuario } from "@/lib/sesion";
import { db } from "@/lib/db";
import { obtenerMateriales } from "@/lib/datos";
import { periodoDesde, totalesDinero } from "@/lib/consultas";
import { saldosCuentas } from "@/lib/operaciones/base";
import { hoy, inicioMes, sumarMeses, finMes, nombreMes, fechaCorta } from "@/lib/fechas";
import { dinero } from "@/lib/formato";
import { Deslizable } from "@/components/ui/simples";
import { FilaSimple, IconoCirculo } from "@/components/ui/filas";
import { CabeceraDinero } from "@/components/dinero/PestanasDinero";
import { GraficoBarras, GraficoEntroSalio } from "@/components/graficos/Graficos";

export const metadata = { title: "Dinero" };

function Variacion({ actual, anterior, invertir, nombre }: { actual: number; anterior: number; invertir?: boolean; nombre: string }) {
  if (!anterior) return <span className="text-sm text-texto-2">Sin comparación</span>;
  const pct = Math.round(((actual - anterior) / Math.abs(anterior)) * 100);
  const sube = pct >= 0;
  const bueno = invertir ? !sube : sube;
  const I = sube ? ArrowUp : ArrowDown;
  return <span title={`Frente a ${nombre}`} className={`inline-flex items-center gap-1 text-sm font-semibold ${bueno ? "text-exito" : "text-peligro"}`}><I className="size-4" aria-hidden /> {sube ? "+" : ""}{pct} %<span className="sr-only"> frente a {nombre}</span></span>;
}

export default async function Dinero({ searchParams }: { searchParams: Promise<{ periodo?: string; desde?: string; hasta?: string }> }) {
  await requerirUsuario("dinero_ver");
  const sp = await searchParams;
  const { actual, anterior, clave } = periodoDesde(sp.periodo, sp.desde, sp.hasta);
  const H = hoy();
  const [t, tAnt, cuentas, movs, materiales, ventasItems, recItems, categorias] = await Promise.all([
    totalesDinero(actual.desde, actual.hasta),
    totalesDinero(anterior.desde, anterior.hasta),
    saldosCuentas(db),
    db.movimientoDinero.findMany({ where: { anulado: false, tipo: { in: ["ENTRADA", "SALIDA"] }, fecha: { gte: inicioMes(sumarMeses(inicioMes(H), -5)) } }, select: { tipo: true, valor: true, fecha: true, categoriaId: true } }),
    obtenerMateriales(),
    db.ventaItem.findMany({ where: { venta: { anulada: false, fecha: { gte: actual.desde, lte: actual.hasta } } } }),
    db.recoleccionItem.findMany({ where: { recoleccion: { estado: "RECOLECTADA", pagoClienteReal: { gt: 0 }, fechaProgramada: { gte: actual.desde, lte: actual.hasta } } } }),
    db.categoriaDinero.findMany(),
  ]);
  const meses = Array.from({ length: 6 }, (_, k) => inicioMes(sumarMeses(inicioMes(H), k - 5)));
  const porMes = meses.map((m) => {
    const fin = finMes(m);
    const ms = movs.filter((x) => x.fecha >= m && x.fecha <= fin);
    return { mes: `${nombreMes(m, true)} ${m.slice(2, 4)}`, entro: ms.filter((x) => x.tipo === "ENTRADA").reduce((a, b) => a + b.valor, 0), salio: ms.filter((x) => x.tipo === "SALIDA").reduce((a, b) => a + b.valor, 0) };
  });
  const gananciaMaterial = materiales.map((m) => {
    const venta = ventasItems.filter((i) => i.materialId === m.id).reduce((a, i) => a + i.cantidad * i.precio, 0);
    const compra = recItems.filter((i) => i.materialId === m.id).reduce((a, i) => a + (i.cantidadReal ?? 0) * m.precioCompra, 0);
    return { nombre: m.nombre, valor: Math.round(venta - compra) };
  }).filter((x) => x.valor !== 0).sort((a, b) => b.valor - a.valor);
  const movsPeriodo = movs.filter((x) => x.tipo === "SALIDA" && x.fecha >= actual.desde && x.fecha <= actual.hasta);
  const gastosCat = categorias.filter((c) => c.tipo === "SALIDA").map((c) => ({ nombre: c.nombre.replace(/ \(.+\)$/, ""), valor: movsPeriodo.filter((m) => m.categoriaId === c.id).reduce((a, b) => a + b.valor, 0) })).filter((x) => x.valor > 0).sort((a, b) => b.valor - a.valor);
  const marcado = sp.periodo === "elegir" ? "personalizado" : clave;
  const chip = (k: string) => `flex min-h-11 shrink-0 cursor-pointer list-none items-center rounded-full border px-4 font-semibold whitespace-nowrap ${marcado === k ? "border-primario bg-primario text-sobre-primario" : "border-borde bg-superficie"}`;

  return (
    <>
      <CabeceraDinero activa="resumen" />
      {/* Periodo: tres botones de un toque; las fechas a mano quedan escondidas en "Elegir". */}
      <Deslizable etiqueta="Periodo" className="-mx-3 mb-2 px-3 sm:mx-0 sm:px-0">
        <Link href="/dinero" aria-current={marcado === "mes" ? "page" : undefined} className={chip("mes")}>Este mes</Link>
        <Link href="/dinero?periodo=mes-pasado" aria-current={clave === "mes-pasado" ? "page" : undefined} className={chip("mes-pasado")}>Mes pasado</Link>
        <Link href="/dinero?periodo=anio" aria-current={clave === "anio" ? "page" : undefined} className={chip("anio")}>Este año</Link>
        <Link href="/dinero?periodo=elegir" aria-current={marcado === "personalizado" ? "page" : undefined} className={chip("personalizado")}><CalendarRange className="mr-1.5 size-5" aria-hidden /> Elegir</Link>
      </Deslizable>
      {(sp.periodo === "elegir" || clave === "personalizado") && (
        <form className="mb-2 grid grid-cols-2 gap-2 rounded-[18px] bg-superficie p-3 shadow-[0_2px_10px_rgba(20,40,30,0.06)] sm:max-w-md">
          <input type="hidden" name="periodo" value="personalizado" />
          <label className="flex flex-col gap-1 text-sm font-semibold text-texto-2">Desde
            <input name="desde" type="date" required defaultValue={clave === "personalizado" ? actual.desde : ""} className="min-h-12 rounded-[12px] border border-borde px-2 text-base text-texto" />
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold text-texto-2">Hasta
            <input name="hasta" type="date" required defaultValue={clave === "personalizado" ? actual.hasta : H} className="min-h-12 rounded-[12px] border border-borde px-2 text-base text-texto" />
          </label>
          <button className="col-span-2 min-h-12 rounded-full bg-primario font-bold text-sobre-primario">Ver ese periodo</button>
        </form>
      )}
      <p className="mb-3 text-sm text-texto-2">Del {fechaCorta(actual.desde)} al {fechaCorta(actual.hasta)}</p>
      {/* Una sola tarjeta: la ganancia grande y debajo lo que entró y salió. */}
      <section className="mb-6 rounded-[18px] bg-superficie p-4 shadow-[0_2px_10px_rgba(20,40,30,0.06)] sm:p-5">
        <p className="font-semibold text-texto-2">Ganancia</p>
        <div className="flex flex-wrap items-baseline gap-x-3">
          <p className={`cifra text-[34px] leading-tight font-bold ${t.ganancia >= 0 ? "text-exito" : "text-peligro"}`}>{t.ganancia >= 0 ? "" : "− "}{dinero(Math.abs(t.ganancia))}</p>
          <Variacion actual={t.ganancia} anterior={tAnt.ganancia} nombre={anterior.nombre} />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3 border-t border-borde pt-3">
          <div><p className="flex items-center gap-1 text-sm font-semibold text-texto-2"><ArrowDownCircle className="size-4 text-exito" aria-hidden /> Entró</p><p className="cifra text-lg font-bold sm:text-2xl">{dinero(t.entro)}</p><Variacion actual={t.entro} anterior={tAnt.entro} nombre={anterior.nombre} /></div>
          <div><p className="flex items-center gap-1 text-sm font-semibold text-texto-2"><ArrowUpCircle className="size-4 text-peligro" aria-hidden /> Salió</p><p className="cifra text-lg font-bold sm:text-2xl">{dinero(t.salio)}</p><Variacion actual={t.salio} anterior={tAnt.salio} invertir nombre={anterior.nombre} /></div>
        </div>
      </section>
      <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="lg:col-span-2"><GraficoEntroSalio titulo="Entró y salió · últimos 6 meses" datos={porMes} /></div>
        <GraficoBarras titulo="¿Qué material deja más plata?" datos={gananciaMaterial} />
        <GraficoBarras titulo="¿En qué se va la plata?" datos={gastosCat} />
      </div>
      <h2 className="mb-3 flex items-center gap-2 text-lg font-bold sm:text-xl"><Wallet className="size-6 text-primario" aria-hidden /> ¿Dónde está la plata?</h2>
      <ul className="mb-6 grid grid-cols-1 gap-2 sm:grid-cols-3">
        {cuentas.filter((c) => c.activo).map((c) => <FilaSimple key={c.id} href="/dinero/cuentas" icono={<IconoCirculo icono={Wallet} color="#0f8a6a" />} titulo={c.nombre} valor={<span className={c.saldo < 0 ? "text-peligro" : ""}>{dinero(c.saldo)}</span>} />)}
      </ul>
    </>
  );
}
