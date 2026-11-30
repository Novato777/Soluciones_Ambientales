import Link from "next/link";
import { FileSpreadsheet, Wallet, Zap } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { requerirUsuario } from "@/lib/sesion";
import { db } from "@/lib/db";
import { fechaCorta, hoy, inicioMes } from "@/lib/fechas";
import { dinero } from "@/lib/formato";
import { EstadoVacio, Tabla } from "@/components/ui/basicos";
import { CabeceraDinero } from "@/components/dinero/PestanasDinero";
import { AnularMovimiento } from "@/components/dinero/FormulariosDinero";

export const metadata = { title: "Movimientos de dinero" };

export default async function Movimientos({ searchParams }: { searchParams: Promise<{ q?: string; tipo?: string; categoria?: string; cuenta?: string; desde?: string; hasta?: string }> }) {
  const u = await requerirUsuario("dinero_ver");
  const sp = await searchParams;
  const desde = sp.desde || inicioMes(hoy());
  const hasta = sp.hasta || hoy();
  const where: Prisma.MovimientoDineroWhereInput = {
    fecha: { gte: desde, lte: hasta },
    ...(sp.tipo ? { tipo: sp.tipo } : {}),
    ...(sp.categoria ? { categoriaId: Number(sp.categoria) } : {}),
    ...(sp.cuenta ? { OR: [{ cuentaId: Number(sp.cuenta) }, { cuentaDestinoId: Number(sp.cuenta) }] } : {}),
    ...(sp.q ? { AND: [{ OR: [{ descripcion: { contains: sp.q } }, { tercero: { contains: sp.q } }] }] } : {}),
  };
  const [movs, categorias, cuentas] = await Promise.all([
    db.movimientoDinero.findMany({ where, orderBy: [{ fecha: "desc" }, { id: "desc" }], take: 400 }),
    db.categoriaDinero.findMany({ orderBy: { id: "asc" } }),
    db.cuenta.findMany({ orderBy: { id: "asc" } }),
  ]);
  const cat = (id: number | null) => categorias.find((c) => c.id === id)?.nombre ?? "Traslado";
  const cta = (id: number | null) => cuentas.find((c) => c.id === id)?.nombre ?? "—";
  const vivos = movs.filter((m) => !m.anulado);
  const entro = vivos.filter((m) => m.tipo === "ENTRADA").reduce((a, b) => a + b.valor, 0);
  const salio = vivos.filter((m) => m.tipo === "SALIDA").reduce((a, b) => a + b.valor, 0);
  const qs = new URLSearchParams({ tipo: "movimientos", desde, hasta }).toString();
  const sel = "min-h-11 w-full min-w-0 rounded-[10px] border border-[#c9cfc8] bg-superficie px-2";
  return (
    <>
      <CabeceraDinero activa="movimientos" />
      <form className="mb-4 grid gap-2 sm:grid-cols-3 lg:grid-cols-7" aria-label="Filtros">
        <input name="q" defaultValue={sp.q} placeholder="Buscar descripción o tercero" className={`${sel} lg:col-span-2`} aria-label="Buscar" />
        <select name="tipo" defaultValue={sp.tipo ?? ""} className={sel} aria-label="Tipo"><option value="">Entró y salió</option><option value="ENTRADA">Solo entró</option><option value="SALIDA">Solo salió</option><option value="TRASLADO">Traslados</option></select>
        <select name="categoria" defaultValue={sp.categoria ?? ""} className={sel} aria-label="Categoría"><option value="">Todas las categorías</option>{categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select>
        <select name="cuenta" defaultValue={sp.cuenta ?? ""} className={sel} aria-label="Cuenta"><option value="">Todas las cuentas</option>{cuentas.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select>
        <input type="date" name="desde" defaultValue={desde} className={sel} aria-label="Desde" />
        <input type="date" name="hasta" defaultValue={hasta} className={sel} aria-label="Hasta" />
        <div className="flex flex-wrap gap-2 sm:col-span-3 lg:col-span-7">
          <button className="min-h-11 rounded-[10px] bg-primario px-5 font-semibold text-sobre-primario">Filtrar</button>
          <Link href="/dinero/movimientos" className="flex min-h-11 items-center px-3 font-semibold text-primario-oscuro underline">Quitar filtros</Link>
          <a href={`/api/exportar?${qs}`} className="ml-auto flex min-h-11 items-center gap-2 rounded-[10px] border border-borde bg-superficie px-4 font-semibold"><FileSpreadsheet className="size-5 text-exito" aria-hidden /> Exportar a Excel</a>
        </div>
      </form>
      <p className="mb-3 text-texto-2">Del {fechaCorta(desde)} al {fechaCorta(hasta)}: entró <b className="cifra text-exito">{dinero(entro)}</b> · salió <b className="cifra text-peligro">{dinero(salio)}</b></p>
      {movs.length === 0 ? <EstadoVacio icono={Wallet} titulo="No hay movimientos con esos filtros" accion={<Link href="/dinero/movimientos" className="font-semibold underline">Quitar filtros</Link>} /> : (
        <Tabla>
          <thead><tr><th>Fecha</th><th>Descripción</th><th>Categoría</th><th>Cuenta</th><th className="text-right">Valor</th><th></th></tr></thead>
          <tbody>
            {movs.map((m) => (
              <tr key={m.id} className={m.anulado ? "line-through opacity-50" : ""}>
                <td className="whitespace-nowrap">{fechaCorta(m.fecha)}</td>
                <td>
                  {m.descripcion}
                  {m.tercero && <span className="block text-sm text-texto-2">{m.tercero}</span>}
                  {m.automatico && <span className="mt-0.5 inline-flex items-center gap-1 text-xs font-semibold text-primario-oscuro"><Zap className="size-3" aria-hidden /> Automático{m.ventaId ? <> · <Link className="underline" href={`/comercio/ventas/${m.ventaId}`}>venta</Link></> : m.recoleccionId ? <> · <Link className="underline" href={`/recolecciones/${m.recoleccionId}`}>recolección</Link></> : m.viajeId ? <> · <Link className="underline" href={`/transporte/viajes/${m.viajeId}`}>viaje</Link></> : null}</span>}
                </td>
                <td>{cat(m.categoriaId)}</td>
                <td>{m.tipo === "TRASLADO" ? `${cta(m.cuentaId)} → ${cta(m.cuentaDestinoId)}` : cta(m.cuentaId)}</td>
                <td className={`cifra text-right font-semibold ${m.tipo === "ENTRADA" ? "text-exito" : m.tipo === "SALIDA" ? "text-peligro" : ""}`}>{m.tipo === "ENTRADA" ? "+" : m.tipo === "SALIDA" ? "−" : ""}{dinero(m.valor)}</td>
                <td>{u.rol === "ADMIN" && !m.automatico && <AnularMovimiento id={m.id} anulado={m.anulado} />}</td>
              </tr>
            ))}
          </tbody>
        </Tabla>
      )}
    </>
  );
}
