import Link from "next/link";
import { notFound } from "next/navigation";
import { requerirUsuario } from "@/lib/sesion";
import { db } from "@/lib/db";
import { obtenerMateriales } from "@/lib/datos";
import { hoy, fechaLarga, fechaCorta } from "@/lib/fechas";
import { dinero, cantidad } from "@/lib/formato";
import { ESTADO_MATERIAL, MODALIDADES_VENTA } from "@/lib/constantes";
import { Chip, Encabezado, Fila, Tabla, Tarjeta } from "@/components/ui/basicos";
import { ChipMaterial } from "@/components/ui/MaterialIcono";
import { AnularVenta, PagoRecibido } from "@/components/comercio/AccionesVenta";

export default async function DetalleVenta({ params }: { params: Promise<{ id: string }> }) {
  await requerirUsuario("administrar");
  const id = Number((await params).id);
  const v = await db.venta.findUnique({ where: { id }, include: { comprador: true, items: true } });
  if (!v) notFound();
  const [materiales, movs, cuentas] = await Promise.all([
    obtenerMateriales(),
    db.movimientoDinero.findMany({ where: { ventaId: id }, orderBy: { id: "asc" } }),
    db.cuenta.findMany({ where: { activo: true } }),
  ]);
  const mat = (mid: number) => materiales.find((m) => m.id === mid)!;
  const H = hoy();
  const cuenta = (cid: number) => cuentas.find((c) => c.id === cid)?.nombre ?? "—";
  return (
    <>
      <Encabezado titulo={`Venta ${v.codigo}`} subtitulo={<span className="flex flex-wrap items-center gap-2">{v.comprador.nombre} · {fechaLarga(v.fecha, false)} {v.anulada ? <Chip tono="neutro">Anulada</Chip> : v.estadoPago === "PAGADA" ? <Chip tono="exito">Pagada</Chip> : <Chip tono={v.fechaLimitePago && v.fechaLimitePago < H ? "peligro" : "aviso"}>{v.fechaLimitePago && v.fechaLimitePago < H ? "Pago vencido" : "Pendiente de pago"}</Chip>}</span>}
        volver="/comercio" migas={[{ texto: "Ventas", href: "/comercio" }, { texto: v.codigo }]} />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_340px]">
        <div className="flex flex-col gap-4">
          <Tabla>
            <thead><tr><th>Material</th><th className="text-right">Cantidad</th><th className="text-right">Precio</th><th className="text-right">Subtotal</th></tr></thead>
            <tbody>
              {v.items.map((i) => (
                <tr key={i.id}>
                  <td><ChipMaterial material={mat(i.materialId)} texto={`${mat(i.materialId).nombre}${mat(i.materialId).prensable ? ` (${ESTADO_MATERIAL[i.estadoMaterial].toLowerCase()})` : ""}`} /></td>
                  <td className="cifra text-right">{cantidad(i.cantidad, mat(i.materialId).unidad)}</td>
                  <td className="cifra text-right">{dinero(i.precio)}</td>
                  <td className="cifra text-right font-semibold">{dinero(Math.round(i.cantidad * i.precio))}</td>
                </tr>
              ))}
            </tbody>
          </Tabla>
          <Tarjeta>
            <h2 className="mb-2 font-semibold">Movimientos de dinero de esta venta</h2>
            {movs.length === 0 ? <p className="text-texto-2">Todavía no ha entrado dinero (venta a crédito).</p> : (
              <ul>{movs.map((m) => <li key={m.id} className={`flex justify-between gap-2 border-b border-borde py-2 last:border-0 ${m.anulado ? "line-through opacity-60" : ""}`}><span>{m.tipo === "ENTRADA" ? "Entró" : "Salió"} · {m.descripcion} · {cuenta(m.cuentaId)}</span><b className={`cifra ${m.tipo === "ENTRADA" ? "text-exito" : "text-peligro"}`}>{m.tipo === "ENTRADA" ? "+" : "−"}{dinero(m.valor)}</b></li>)}</ul>
            )}
          </Tarjeta>
          {v.soporteUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={v.soporteUrl} alt="Soporte de la venta" className="max-h-72 w-fit rounded-[10px] border border-borde" />
          )}
          {v.motivoAnulacion && <p className="rounded-[10px] bg-peligro-suave p-3 text-peligro-texto"><b>Anulada:</b> {v.motivoAnulacion}</p>}
        </div>
        <div className="flex flex-col gap-3">
          <Tarjeta destacada>
            <dl>
              <Fila etiqueta="Comprador"><Link className="underline" href={`/comercio/compradores/${v.compradorId}`}>{v.comprador.nombre}</Link></Fila>
              <Fila etiqueta="Modalidad">{MODALIDADES_VENTA[v.modalidad]}</Fila>
              <Fila etiqueta="Valor de la venta">{dinero(v.total)}</Fila>
              <Fila etiqueta="Flete">{dinero(v.flete)}</Fila>
              <Fila etiqueta="Otros costos">{dinero(v.otrosCostos)}</Fila>
              <Fila etiqueta="Ganancia neta"><span className={v.gananciaNeta >= 0 ? "text-exito" : "text-peligro"}>{dinero(v.gananciaNeta)}</span></Fila>
              <Fila etiqueta="Forma de pago">{v.formaPago === "CONTADO" ? "De contado" : `A crédito · paga el ${fechaCorta(v.fechaLimitePago)}`}</Fila>
              {v.pagadaEn && <Fila etiqueta="Pagada">{fechaCorta(v.pagadaEn)}</Fila>}
            </dl>
          </Tarjeta>
          {!v.anulada && v.estadoPago === "PENDIENTE" && <PagoRecibido ventaId={v.id} total={v.total} comprador={v.comprador.nombre} cuentas={cuentas} hoy={H} />}
          {!v.anulada && <AnularVenta ventaId={v.id} resumen={`Vas a anular la venta ${v.codigo} a ${v.comprador.nombre} por ${dinero(v.total)}.`} />}
        </div>
      </div>
    </>
  );
}
