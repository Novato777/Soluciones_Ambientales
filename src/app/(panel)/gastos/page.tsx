import { requerirUsuario } from "@/lib/sesion";
import { db } from "@/lib/db";
import { hoy } from "@/lib/fechas";
import { dinero } from "@/lib/formato";
import { TIPOS_GASTO_CAMINO } from "@/lib/constantes";
import { Encabezado, Tarjeta } from "@/components/ui/basicos";
import { FormGastoCamino } from "@/components/transporte/FormGasto";

export const metadata = { title: "Gastos del camino" };

export default async function Gastos() {
  const u = await requerirUsuario("operacion");
  const costos = await db.costoViaje.findMany({ where: { viaje: { fecha: hoy(), operarioId: u.id } }, orderBy: { id: "desc" } });
  return (
    <div className="mx-auto max-w-xl">
      <Encabezado titulo="Registrar gasto" subtitulo="Combustible, peajes, parqueadero... Se va directo a Dinero." volver="/mas" />
      <FormGastoCamino />
      {costos.length > 0 && (
        <Tarjeta className="mt-4">
          <h2 className="mb-2 font-semibold">Tus gastos de hoy</h2>
          <ul>
            {costos.map((c) => <li key={c.id} className="flex justify-between border-b border-borde py-2 last:border-0"><span>{TIPOS_GASTO_CAMINO[c.tipo]?.texto ?? c.tipo}</span><b className="cifra">{dinero(c.valor)}</b></li>)}
          </ul>
          <p className="mt-2 text-right">Total: <b className="cifra">{dinero(costos.reduce((a, c) => a + c.valor, 0))}</b></p>
        </Tarjeta>
      )}
    </div>
  );
}
