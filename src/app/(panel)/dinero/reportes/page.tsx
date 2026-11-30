import Link from "next/link";
import { FileSpreadsheet, Info } from "lucide-react";
import { requerirUsuario } from "@/lib/sesion";
import { estadoResultados, flujoPorCuenta, porCobrarYPagar } from "@/lib/reportes";
import { hoy, inicioMes, fechaCorta } from "@/lib/fechas";
import { dinero } from "@/lib/formato";
import { Alerta, Chip, Tabla } from "@/components/ui/basicos";
import { CabeceraDinero } from "@/components/dinero/PestanasDinero";
import { Termino } from "@/components/ui/ComoFunciona";

export const metadata = { title: "Reportes para el contador" };

export default async function Reportes() {
  await requerirUsuario("dinero_ver");
  const H = hoy();
  const desde = inicioMes(H);
  const [er, flujo, { cobrar, pagar }] = await Promise.all([estadoResultados(6), flujoPorCuenta(desde, H), porCobrarYPagar()]);
  const exportar = (tipo: string, texto: string) => (
    <a href={`/api/exportar?tipo=${tipo}`} className="flex min-h-11 items-center gap-2 rounded-[10px] border border-borde bg-superficie px-4 font-semibold"><FileSpreadsheet className="size-5 text-exito" aria-hidden /> {texto}</a>
  );
  return (
    <>
      <CabeceraDinero activa="reportes" titulo="Reportes para el contador" subtitulo="Contabilidad profesional, explicada fácil." />
      <div className="mb-5 flex flex-wrap gap-2">
        {exportar("todo", "Descargar todo en Excel")}
        {exportar("movimientos", "Movimientos del mes")}
      </div>
      <section className="mb-6">
        <h2 className="mb-1 text-xl font-semibold">Estado de resultados</h2>
        <p className="mb-2 text-texto-2">Ingresos − Costos − Gastos = Utilidad. Los costos son lo que cuesta la operación (compra de material, combustible, fletes); los gastos son la administración (arriendo, nómina, publicidad).</p>
        <Tabla>
          <thead><tr><th>Mes</th><th className="text-right">Ingresos</th><th className="text-right">Costos</th><th className="text-right">Gastos</th><th className="text-right">Utilidad</th></tr></thead>
          <tbody>{er.map((m) => <tr key={m.mes}><td className="first-letter:uppercase">{m.mes}</td><td className="cifra text-right">{dinero(m.ingresos)}</td><td className="cifra text-right">{dinero(m.costos)}</td><td className="cifra text-right">{dinero(m.gastos)}</td><td className={`cifra text-right font-bold ${m.utilidad >= 0 ? "text-exito" : "text-peligro"}`}>{dinero(m.utilidad)}</td></tr>)}</tbody>
        </Tabla>
      </section>
      <section className="mb-6">
        <h2 className="mb-2 text-xl font-semibold">Flujo de caja por cuenta (este mes)</h2>
        <Tabla>
          <thead><tr><th>Cuenta</th><th className="text-right">Al empezar el mes</th><th className="text-right">Entró</th><th className="text-right">Salió</th><th className="text-right">Saldo hoy</th></tr></thead>
          <tbody>{flujo.map((f) => <tr key={f.cuenta}><td className="font-semibold">{f.cuenta}</td><td className="cifra text-right">{dinero(f.inicial)}</td><td className="cifra text-right text-exito">{dinero(f.entradas)}</td><td className="cifra text-right text-peligro">{dinero(f.salidas)}</td><td className="cifra text-right font-bold">{dinero(f.final)}</td></tr>)}</tbody>
        </Tabla>
      </section>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section>
          <h2 className="mb-2 text-xl font-semibold"><Termino palabra="Cuentas por cobrar" clave="cobrar" /></h2>
          {cobrar.length === 0 ? <p className="text-texto-2">Nadie te debe.</p> : (
            <Tabla>
              <thead><tr><th>Comprador</th><th>Paga el</th><th className="text-right">Valor</th></tr></thead>
              <tbody>{cobrar.map((v) => <tr key={v.id}><td><Link className="underline" href={`/comercio/ventas/${v.id}`}>{v.comprador.nombre}</Link> <span className="text-sm text-texto-2">{v.codigo}</span></td><td>{fechaCorta(v.fechaLimitePago)} {v.fechaLimitePago && v.fechaLimitePago < H && <Chip tono="peligro">Vencida</Chip>}</td><td className="cifra text-right font-semibold">{dinero(v.total)}</td></tr>)}</tbody>
            </Tabla>
          )}
        </section>
        <section>
          <h2 className="mb-2 text-xl font-semibold"><Termino palabra="Cuentas por pagar" clave="pagar" /></h2>
          {pagar.length === 0 ? <p className="text-texto-2">No le debes a ningún cliente.</p> : (
            <Tabla>
              <thead><tr><th>Cliente</th><th>Recolección</th><th className="text-right">Valor</th></tr></thead>
              <tbody>{pagar.map((r) => <tr key={r.id}><td>{r.cliente.nombre}</td><td><Link className="underline" href={`/recolecciones/${r.id}`}>{r.codigo}</Link></td><td className="cifra text-right font-semibold">{dinero(r.pagoClienteReal ?? 0)}</td></tr>)}</tbody>
            </Tabla>
          )}
        </section>
      </div>
      <div className="mt-6"><Alerta tono="info" icono={Info}>Este módulo organiza tus cuentas; la facturación electrónica ante la DIAN se integrará en una versión futura.</Alerta></div>
    </>
  );
}
