import { Award, Droplets, Leaf, Recycle, ExternalLink, Settings, Ticket } from "lucide-react";
import { requerirUsuario } from "@/lib/sesion";
import { db } from "@/lib/db";
import { obtenerEmpresa, obtenerMateriales } from "@/lib/datos";
import { impacto, leerNiveles, nivelDe } from "@/lib/servicios/puntos";
import { hoy, inicioMes, fechaHora } from "@/lib/fechas";
import { numero, cantidad } from "@/lib/formato";
import { Chip, Dato, Encabezado, EstadoVacio, Pestanas } from "@/components/ui/basicos";
import { Deslizable, ListaCorta, MasAcciones } from "@/components/ui/simples";
import { FilaSimple, IconoCirculo } from "@/components/ui/filas";
import { EditorRegistros } from "@/components/config/EditorRegistros";
import { AnularCanje } from "@/components/clientes/AccionesPuntos";
import { GraficoBarras } from "@/components/graficos/Graficos";

export const metadata = { title: "Puntos y beneficios" };

export default async function Puntos({ searchParams }: { searchParams: Promise<{ vista?: string }> }) {
  await requerirUsuario("administrar");
  const vista = (await searchParams).vista ?? "resumen";
  const [empresa, materiales] = await Promise.all([obtenerEmpresa(), obtenerMateriales()]);
  const niveles = leerNiveles(empresa.nivelesJson);
  const base = "/puntos";

  let contenido: React.ReactNode = null;
  if (vista === "resumen") {
    const desdeMes = new Date(`${inicioMes(hoy())}T00:00:00-05:00`);
    const [items, itemsMes, movs] = await Promise.all([
      db.recoleccionItem.findMany({ where: { recoleccion: { estado: "RECOLECTADA" } }, select: { materialId: true, cantidadReal: true } }),
      db.recoleccionItem.findMany({ where: { recoleccion: { estado: "RECOLECTADA", recolectadaEn: { gte: desdeMes } } }, select: { materialId: true, cantidadReal: true } }),
      db.movimientoPuntos.groupBy({ by: ["tipo"], _sum: { puntos: true } }),
    ]);
    const conv = (xs: typeof items) => xs.map((i) => ({ materialId: i.materialId, cantidad: i.cantidadReal ?? 0 }));
    const total = impacto(conv(items), materiales);
    const mes = impacto(conv(itemsMes), materiales);
    const reciclaje = materiales.filter((m) => m.unidad === "kg").map((m) => ({ nombre: m.nombre, valor: Math.round(items.filter((i) => i.materialId === m.id).reduce((a, i) => a + (i.cantidadReal ?? 0), 0)) })).filter((x) => x.valor > 0).sort((a, b) => b.valor - a.valor);
    const aceite = materiales.find((m) => m.clave === "aceite");
    const litros = aceite ? items.filter((i) => i.materialId === aceite.id).reduce((a, i) => a + (i.cantidadReal ?? 0), 0) : 0;
    const suma = (t: string) => movs.find((m) => m.tipo === t)?._sum.puntos ?? 0;
    contenido = (
      <>
        <div className="mb-5 grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4">
          <Dato titulo="Agua" icono={Droplets} tono="agua" valor={`${numero(mes.agua, 0)} L`} detalle="protegida este mes" />
          <Dato titulo="Aceite" icono={Droplets} tono="acento" valor={cantidad(Math.round(litros), "litros")} detalle="en total" />
          <Dato titulo="CO₂" icono={Leaf} valor={`${numero(total.co2, 0)} kg`} detalle="evitado en total" />
          <Dato titulo="Puntos" icono={Award} valor={numero(suma("GANADO") + suma("BONO"), 0)} detalle={`${numero(-suma("CANJEADO") - suma("DEVUELTO"), 0)} canjeados`} />
        </div>
        <GraficoBarras titulo="Reciclaje recuperado" formato="numero" unidad="kg" datos={reciclaje} />
        <p className="mt-2 hidden text-sm text-texto-2 sm:block">1 litro de aceite usado puede contaminar hasta 1.000 litros de agua. Los factores se cambian en Ajustes → Materiales.</p>
      </>
    );
  }
  if (vista === "billeteras") {
    const [clientes, sumas] = await Promise.all([
      db.cliente.findMany({ where: { archivado: false, OR: [{ reconocimiento: "PUNTOS" }, { movimientosPuntos: { some: {} } }] }, include: { tipoCliente: true } }),
      db.movimientoPuntos.groupBy({ by: ["clienteId"], _sum: { puntos: true } }),
    ]);
    const ganados = await db.movimientoPuntos.groupBy({ by: ["clienteId"], where: { tipo: { in: ["GANADO", "BONO", "ANULACION"] } }, _sum: { puntos: true } });
    const filas = clientes.map((c) => ({ c, saldo: sumas.find((s) => s.clienteId === c.id)?._sum.puntos ?? 0, ganados: ganados.find((s) => s.clienteId === c.id)?._sum.puntos ?? 0 })).sort((a, b) => b.saldo - a.saldo);
    contenido = filas.length === 0 ? <EstadoVacio icono={Award} titulo="Todavía ningún cliente tiene puntos" /> : (
      <>
        <Deslizable etiqueta="Niveles" className="mb-3">{niveles.map((n) => <Chip key={n.nombre} tono="primario">{n.nombre} · desde {numero(n.desde, 0)}</Chip>)}</Deslizable>
        <ListaCorta mostrar={15} className="grid grid-cols-1 gap-2 lg:grid-cols-2">
          {filas.map(({ c, saldo, ganados: g }) => (
            <FilaSimple key={c.id} href={`/clientes/${c.id}?tab=puntos`} icono={<IconoCirculo icono={Award} color="#8e5bd6" />} titulo={c.nombre}
              detalle={`${nivelDe(g, niveles).actual.nombre} · ${c.tipoCliente.nombre}`} valor={`${numero(saldo, 0)} pts`} />
          ))}
        </ListaCorta>
      </>
    );
  }
  if (vista === "beneficios") {
    const [beneficios, aliados] = await Promise.all([db.beneficio.findMany({ orderBy: { puntos: "asc" } }), db.aliado.findMany({ where: { activo: true } })]);
    contenido = <EditorRegistros clave="beneficio" registros={beneficios} opciones={{ aliados: aliados.map((a) => ({ valor: String(a.id), texto: a.nombre })) }} />;
  }
  if (vista === "aliados") {
    contenido = (
      <>
        <EditorRegistros clave="aliado" registros={await db.aliado.findMany({ orderBy: { id: "asc" } })} />
      </>
    );
  }
  if (vista === "canjes") {
    const canjes = await db.canje.findMany({ include: { cliente: true, beneficio: { include: { aliado: true } } }, orderBy: { fecha: "desc" } });
    contenido = canjes.length === 0 ? <EstadoVacio icono={Recycle} titulo="Todavía no hay canjes" /> : (
      <ListaCorta mostrar={15} className="grid grid-cols-1 gap-2 lg:grid-cols-2">
        {canjes.map((c) => (
          <FilaSimple key={c.id} icono={<IconoCirculo icono={Ticket} color="#2f6fdb" />} titulo={`${c.beneficio.nombre} · ${c.cliente.nombre}`}
            detalle={`${c.codigoCupon} · ${c.beneficio.aliado.nombre} · ${fechaHora(c.fecha)}`}
            valor={`${c.puntos} pts`}
            etiqueta={<Chip tono={c.estado === "ACTIVO" ? "info" : c.estado === "USADO" ? "exito" : "peligro"}>{c.estado === "ACTIVO" ? "Sin usar" : c.estado === "USADO" ? "Usado" : "Anulado"}</Chip>}
            extra={c.estado === "ACTIVO" ? <div className="mt-1 flex justify-end"><AnularCanje canjeId={c.id} codigo={c.codigoCupon} /></div> : undefined} />
        ))}
      </ListaCorta>
    );
  }

  return (
    <>
      <Encabezado titulo="Puntos" subtitulo={`${empresa.programaPuntos}: premia a tus clientes y hazle publicidad a los negocios responsables.`} ayuda="puntos" acciones={<MasAcciones acciones={[{ href: "/configuracion/puntos", texto: "Ajustes del programa", icono: <Settings /> }, { href: "/aliados", texto: "Directorio público", icono: <ExternalLink />, externo: true }, { href: "/validar-cupon", texto: "Validar cupones", icono: <ExternalLink />, externo: true }]} />} />
      <Pestanas activa={vista} items={[
        { clave: "resumen", texto: "Impacto", href: base },
        { clave: "billeteras", texto: "Billeteras", href: `${base}?vista=billeteras` },
        { clave: "beneficios", texto: "Beneficios", href: `${base}?vista=beneficios` },
        { clave: "aliados", texto: "Aliados", href: `${base}?vista=aliados` },
        { clave: "canjes", texto: "Canjes", href: `${base}?vista=canjes` },
      ]} />
      {contenido}
    </>
  );
}
