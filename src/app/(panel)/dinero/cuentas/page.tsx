import { requerirUsuario } from "@/lib/sesion";
import { db } from "@/lib/db";
import { saldosCuentas } from "@/lib/operaciones/base";
import { hoy, fechaCorta } from "@/lib/fechas";
import { dinero } from "@/lib/formato";
import { TIPOS_CUENTA } from "@/lib/constantes";
import { Tabla, Tarjeta } from "@/components/ui/basicos";
import { BotonEnlace } from "@/components/ui/Boton";
import { CabeceraDinero } from "@/components/dinero/PestanasDinero";
import { CierreCaja, Traslado } from "@/components/dinero/FormulariosDinero";

export const metadata = { title: "Cuentas" };

export default async function Cuentas() {
  await requerirUsuario("dinero_ver");
  const [cuentas, cierres] = await Promise.all([saldosCuentas(db), db.cierreCaja.findMany({ orderBy: { creadoEn: "desc" }, take: 10 })]);
  const activas = cuentas.filter((c) => c.activo);
  return (
    <>
      <CabeceraDinero activa="cuentas" />
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-semibold">¿Dónde está la plata?</h2>
        <div className="flex gap-2">
          <Traslado hoy={hoy()} cuentas={activas.map((c) => ({ id: c.id, nombre: c.nombre, saldo: c.saldo }))} />
          <BotonEnlace href="/configuracion/dinero" variante="fantasma">Agregar cuenta</BotonEnlace>
        </div>
      </div>
      <ul className="mb-6 grid gap-3 sm:grid-cols-3">
        {activas.map((c) => (
          <li key={c.id}><Tarjeta><p className="font-semibold">{c.nombre}</p><p className="text-sm text-texto-2">{TIPOS_CUENTA[c.tipo]}</p><p className={`cifra mt-1 text-2xl font-bold ${c.saldo < 0 ? "text-peligro" : ""}`}>{dinero(c.saldo)}</p></Tarjeta></li>
        ))}
      </ul>
      <p className="mb-6 text-lg">Total: <b className="cifra">{dinero(activas.reduce((a, c) => a + c.saldo, 0))}</b></p>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <CierreCaja cuentas={activas.map((c) => ({ id: c.id, nombre: c.nombre, saldo: c.saldo, tipo: c.tipo }))} />
        {cierres.length > 0 && (
          <section>
            <h2 className="mb-2 text-xl font-semibold">Últimos cierres</h2>
            <Tabla>
              <thead><tr><th>Fecha</th><th className="text-right">Esperado</th><th className="text-right">Contado</th><th className="text-right">Diferencia</th></tr></thead>
              <tbody>{cierres.map((c) => <tr key={c.id}><td>{fechaCorta(c.fecha)}</td><td className="cifra text-right">{dinero(c.esperado)}</td><td className="cifra text-right">{dinero(c.contado)}</td><td className={`cifra text-right font-semibold ${c.contado - c.esperado === 0 ? "text-exito" : "text-aviso-texto"}`}>{dinero(c.contado - c.esperado)}</td></tr>)}</tbody>
            </Tabla>
          </section>
        )}
      </div>
    </>
  );
}
