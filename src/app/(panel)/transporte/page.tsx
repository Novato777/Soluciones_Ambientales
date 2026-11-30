import { Route, TriangleAlert, Truck } from "lucide-react";
import { requerirUsuario } from "@/lib/sesion";
import { db } from "@/lib/db";
import { hoy, diferenciaDias, fechaCorta, inicioMes } from "@/lib/fechas";
import { dinero, numero } from "@/lib/formato";
import { aKg } from "@/lib/servicios/ganancia";
import { Alerta, Dato, Encabezado, EstadoVacio, Pestanas } from "@/components/ui/basicos";
import { ListaCorta } from "@/components/ui/simples";
import { FilaSimple, IconoCirculo } from "@/components/ui/filas";
import { EditorRegistros } from "@/components/config/EditorRegistros";
import { CalculadoraFlete } from "@/components/transporte/Calculadora";
import { GraficoBarras } from "@/components/graficos/Graficos";

export const metadata = { title: "Transporte" };

export default async function Transporte({ searchParams }: { searchParams: Promise<{ vista?: string }> }) {
  await requerirUsuario("administrar");
  const vista = (await searchParams).vista ?? "vehiculos";
  const H = hoy();
  const [vehiculos, tarifas, operarios, viajes] = await Promise.all([
    db.vehiculo.findMany({ orderBy: { id: "asc" } }),
    db.tarifaFlete.findMany({ orderBy: [{ destino: "asc" }] }),
    db.usuario.findMany({ where: { rol: "OPERARIO" }, select: { id: true, nombre: true } }),
    db.viaje.findMany({ include: { costos: true, operario: true }, orderBy: [{ fecha: "desc" }, { id: "desc" }], take: 120 }),
  ]);
  const vencimientos = vehiculos.flatMap((v) => [["SOAT", v.vencSoat], ["revisión técnico-mecánica", v.vencTecnomecanica]].filter(([, f]) => f && diferenciaDias(H, f) <= 15).map(([doc, f]) => ({ v, doc, dias: diferenciaDias(H, f!) })));
  const placa = (id: number | null) => vehiculos.find((v) => v.id === id)?.placa ?? "—";

  return (
    <>
      <Encabezado titulo="Vehículos" subtitulo="Vehículos, fletes y lo que cuesta mover el material." ayuda="transporte" />
      {vencimientos.map((x, i) => (
        <div key={i} className="mb-2"><Alerta tono={x.dias < 0 ? "peligro" : "aviso"} icono={TriangleAlert}>{x.dias < 0 ? `El ${x.doc} de ${x.v.placa} venció hace ${-x.dias} días.` : `El ${x.doc} de ${x.v.placa} vence en ${x.dias} días.`}</Alerta></div>
      ))}
      <Pestanas activa={vista} items={[
        { clave: "vehiculos", texto: "Vehículos", href: "/transporte" },
        { clave: "tarifas", texto: "Fletes", href: "/transporte?vista=tarifas" },
        { clave: "calculadora", texto: "Calcular", href: "/transporte?vista=calculadora" },
        { clave: "viajes", texto: "Viajes", href: "/transporte?vista=viajes" },
        { clave: "reporte", texto: "Reporte", href: "/transporte?vista=reporte" },
      ]} />
      {vista === "vehiculos" && <EditorRegistros clave="vehiculo" registros={vehiculos} opciones={{ operarios: operarios.map((o) => ({ valor: String(o.id), texto: o.nombre })) }} />}
      {vista === "tarifas" && <EditorRegistros clave="tarifa" registros={tarifas} />}
      {vista === "calculadora" && <CalculadoraFlete tarifas={tarifas.filter((t) => t.activo)} />}
      {vista === "viajes" && (viajes.length === 0 ? <EstadoVacio icono={Truck} titulo="Todavía no hay viajes" texto="Los viajes se crean al guardar una ruta del día o al vender con flete." /> : (
        <ListaCorta mostrar={15} className="grid grid-cols-1 gap-2 lg:grid-cols-2">
          {viajes.map((v) => {
            const km = v.kmReales ?? v.kmEstimados;
            return (
              <FilaSimple key={v.id} href={`/transporte/viajes/${v.id}`}
                icono={<IconoCirculo icono={v.tipo === "RECOLECCION" ? Route : Truck} color={v.tipo === "RECOLECCION" ? "#1b7a4b" : "#d98e04"} />}
                titulo={v.destino}
                detalle={`${fechaCorta(v.fecha)} · ${placa(v.vehiculoId)}${km ? ` · ${numero(km, 0)} km` : ""}${v.operario ? ` · ${v.operario.nombre.split(" ")[0]}` : ""}`}
                valor={dinero(v.costos.reduce((a, c) => a + c.valor, 0))} />
            );
          })}
        </ListaCorta>
      ))}
      {vista === "reporte" && <Reporte />}
    </>
  );

  async function Reporte() {
    const desde = inicioMes(H);
    const delMes = viajes.filter((v) => v.fecha >= desde);
    const costoMes = delMes.reduce((a, v) => a + v.costos.reduce((b, c) => b + c.valor, 0), 0);
    const [items, materiales] = await Promise.all([
      db.recoleccionItem.findMany({ where: { recoleccion: { estado: "RECOLECTADA", recolectadaEn: { gte: new Date(`${desde}T00:00:00-05:00`) } } } }),
      db.material.findMany(),
    ]);
    const kg = items.reduce((a, i) => a + aKg(i.cantidadReal ?? 0, materiales.find((m) => m.id === i.materialId)!), 0);
    const rutas = delMes.filter((v) => v.tipo === "RECOLECCION" && v.costos.length);
    return (
      <>
        <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Dato titulo="Costo del mes" icono={Truck} valor={dinero(costoMes)} detalle={`${delMes.length} viajes`} />
          <Dato titulo="Costo por kg" icono={Route} valor={kg ? dinero(Math.round(costoMes / kg)) : "—"} detalle={`${numero(kg, 0)} kg recolectados este mes`} />
          <Dato titulo="Promedio por ruta" valor={rutas.length ? dinero(Math.round(rutas.reduce((a, v) => a + v.costos.reduce((b, c) => b + c.valor, 0), 0) / rutas.length)) : "—"} detalle={`${rutas.length} rutas con costos`} />
        </div>
        <GraficoBarras titulo="Costo por ruta (este mes)" datos={rutas.slice(0, 12).map((v) => ({ nombre: `${fechaCorta(v.fecha)} · ${placa(v.vehiculoId)}`, valor: v.costos.reduce((b, c) => b + c.valor, 0) }))} />
      </>
    );
  }
}
