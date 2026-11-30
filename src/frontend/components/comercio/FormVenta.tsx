"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Save, Trash2 } from "lucide-react";
import { vender } from "@/lib/acciones/comercio";
import { costoTarifa, type TarifaBasica } from "@/lib/servicios/comparador";
import { MODALIDADES_VENTA } from "@/lib/constantes";
import { dinero, cantidad, numero } from "@/lib/formato";
import { sumarDias } from "@/lib/fechas";
import { Boton } from "../ui/Boton";
import { Tarjeta } from "../ui/basicos";
import { AreaTexto, CampoDinero, CampoFoto, CampoNumero, Entrada, OpcionesTarjeta, Selector } from "../ui/campos";
import { useAccion, useCambiosSinGuardar } from "../ui/ganchos";
import { useAvisos } from "../ui/Avisos";

interface Comp { id: number; nombre: string; ciudad: string; tipo: string; quienPagaFlete: string; formaPago: string; plazoDias: number; precios: { materialId: number; estadoMaterial: string; precioBase: number }[] }
interface Mat { id: number; nombre: string; unidad: string; prensable: boolean; factorKgPorLitro: number | null }
interface Item { materialId: number; estadoMaterial: string; cantidad: number | null; precio: number | null }

export function FormVenta({ compradores, materiales, disponible, cuentas, tarifas, ciudadBase, hoy, inicial }: {
  compradores: Comp[];
  materiales: Mat[];
  disponible: Record<string, number>;
  cuentas: { id: number; nombre: string }[];
  tarifas: TarifaBasica[];
  ciudadBase: string;
  hoy: string;
  inicial: { compradorId: number | null; item: Item | null; flete: number | null; otros: number | null };
}) {
  const router = useRouter();
  const { confirmar } = useAvisos();
  const [compradorId, setCompradorId] = useState<number | null>(inicial.compradorId);
  const comp = compradores.find((c) => c.id === compradorId);
  const precioDe = (c: Comp | undefined, materialId: number, estado: string) => c?.precios.find((p) => p.materialId === materialId && p.estadoMaterial === estado)?.precioBase ?? null;
  const [items, setItems] = useState<Item[]>(inicial.item ? [inicial.item] : [{ materialId: materiales[0]?.id, estadoMaterial: "SUELTO", cantidad: null, precio: null }]);
  const [flete, setFlete] = useState<number | null>(inicial.flete);
  const [otros, setOtros] = useState<number | null>(inicial.otros ?? 0);
  const [modalidad, setModalidad] = useState(comp ? (comp.tipo === "PLANTA" ? "PLANTA" : comp.ciudad === ciudadBase ? "LOCAL" : "DIRECTA") : "DIRECTA");
  const [fecha, setFecha] = useState(hoy);
  const [formaPago, setFormaPago] = useState<"CONTADO" | "CREDITO">(comp?.formaPago === "CREDITO" ? "CREDITO" : "CONTADO");
  const [fechaLimite, setFechaLimite] = useState(sumarDias(hoy, comp?.plazoDias || 8));
  const [cuentaId, setCuentaId] = useState<number>(cuentas.find((c) => /banc/i.test(c.nombre))?.id ?? cuentas[0]?.id);
  const [soporte, setSoporte] = useState<string | null>(null);
  const [notas, setNotas] = useState("");
  const { ejecutar, cargando, error } = useAccion(vender);
  useCambiosSinGuardar(items.some((i) => i.cantidad));

  const kg = items.reduce((a, i) => { const m = materiales.find((x) => x.id === i.materialId); return a + (m?.unidad === "litros" ? (i.cantidad ?? 0) * (m.factorKgPorLitro ?? 0.92) : i.cantidad ?? 0); }, 0);
  const fleteSugerido = useMemo(() => {
    if (!comp || comp.quienPagaFlete === "COMPRADOR") return 0;
    const destino = comp.ciudad === ciudadBase ? ["Local", ciudadBase] : [comp.ciudad];
    const ops = tarifas.filter((t) => destino.some((d) => d.toLowerCase() === t.destino.toLowerCase())).map((t) => costoTarifa(t, kg));
    return ops.length ? Math.min(...ops) : 0;
  }, [comp, kg, tarifas, ciudadBase]);

  const elegirComprador = (id: number) => {
    const c = compradores.find((x) => x.id === id);
    setCompradorId(id);
    if (!c) return;
    setItems((xs) => xs.map((i) => ({ ...i, precio: precioDe(c, i.materialId, i.estadoMaterial) ?? i.precio })));
    setModalidad(c.tipo === "PLANTA" ? "PLANTA" : c.ciudad === ciudadBase ? "LOCAL" : "DIRECTA");
    setFormaPago(c.formaPago === "CREDITO" ? "CREDITO" : "CONTADO");
    setFechaLimite(sumarDias(fecha, c.plazoDias || 8));
    setFlete(null);
  };
  const setItem = (k: number, cambio: Partial<Item>) => setItems((xs) => xs.map((x, i) => {
    if (i !== k) return x;
    const n = { ...x, ...cambio };
    if (cambio.materialId !== undefined || cambio.estadoMaterial !== undefined) n.precio = precioDe(comp, n.materialId, n.estadoMaterial) ?? n.precio;
    return n;
  }));

  const fleteFinal = flete ?? fleteSugerido;
  const total = items.reduce((a, i) => a + Math.round((i.cantidad ?? 0) * (i.precio ?? 0)), 0);
  const neta = total - fleteFinal - (otros ?? 0);
  const errorItem = (i: Item) => {
    const hay = disponible[`${i.materialId}-${i.estadoMaterial}`] ?? 0;
    const m = materiales.find((x) => x.id === i.materialId)!;
    return i.cantidad && i.cantidad > hay + 1e-6 ? `Solo tienes ${cantidad(hay, m.unidad)} disponibles.` : null;
  };

  const guardar = async () => {
    if (!comp) return;
    const its = items.filter((i) => i.cantidad && i.cantidad > 0);
    const resumen = its.map((i) => `${cantidad(i.cantidad!, materiales.find((m) => m.id === i.materialId)!.unidad)} de ${materiales.find((m) => m.id === i.materialId)!.nombre.toLowerCase()}`).join(" y ");
    if (!(await confirmar({ titulo: "¿Confirmas la venta?", mensaje: <>Vas a vender <b>{resumen}</b> a <b>{comp.nombre}</b> por <b>{dinero(total)}</b>. Te queda una ganancia neta de <b>{dinero(neta)}</b>. ¿Confirmas?</>, textoConfirmar: "Sí, vender" }))) return;
    const r = await ejecutar({
      compradorId: comp.id, modalidad, fecha, items: its.map((i) => ({ materialId: i.materialId, estadoMaterial: i.estadoMaterial, cantidad: i.cantidad!, precio: i.precio ?? 0 })),
      flete: fleteFinal, otrosCostos: otros ?? 0, formaPago, fechaLimitePago: formaPago === "CREDITO" ? fechaLimite : null, cuentaId, soporteUrl: soporte, notas,
    });
    if (r?.ok && r.datos) router.push(`/comercio/ventas/${r.datos.id}`);
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_340px]">
      <div className="flex flex-col gap-5">
        <Tarjeta className="flex flex-col gap-4">
          <h2 className="text-xl font-semibold">¿A quién le vendes?</h2>
          <Selector etiqueta="Comprador" value={String(compradorId ?? "")} vacio="Elige el comprador" onChange={(e) => elegirComprador(Number(e.target.value))} opciones={compradores.map((c) => ({ valor: c.id, texto: `${c.nombre} (${c.ciudad})` }))} />
          <OpcionesTarjeta etiqueta="Modalidad" columnas={3} valor={modalidad} onCambio={(v) => setModalidad(v as string)} opciones={Object.entries(MODALIDADES_VENTA).map(([valor, texto]) => ({ valor, texto }))} />
          <Entrada etiqueta="Fecha" type="date" max={hoy} value={fecha} onChange={(e) => setFecha(e.target.value)} />
        </Tarjeta>
        <Tarjeta className="flex flex-col gap-4">
          <h2 className="text-xl font-semibold">¿Qué vendes?</h2>
          {items.map((it, k) => {
            const m = materiales.find((x) => x.id === it.materialId)!;
            const hay = disponible[`${it.materialId}-${it.estadoMaterial}`] ?? 0;
            return (
              <div key={k} className="grid gap-3 rounded-[12px] border border-borde p-3 sm:grid-cols-2">
                <Selector etiqueta="Material" value={it.materialId} onChange={(e) => setItem(k, { materialId: Number(e.target.value), estadoMaterial: "SUELTO" })} opciones={materiales.map((x) => ({ valor: x.id, texto: x.nombre }))} />
                {m.prensable ? <Selector etiqueta="Estado" value={it.estadoMaterial} onChange={(e) => setItem(k, { estadoMaterial: e.target.value })} opciones={[{ valor: "SUELTO", texto: "Suelto" }, { valor: "PRENSADO", texto: "Prensado" }]} /> : <div />}
                <CampoNumero etiqueta="Cantidad" unidad={m.unidad} valor={it.cantidad} onCambio={(v) => setItem(k, { cantidad: v })} ayuda={`Tienes ${cantidad(hay, m.unidad)}`} error={errorItem(it)} />
                <CampoDinero etiqueta={`Precio por ${m.unidad === "litros" ? "litro" : "kg"}`} valor={it.precio} onCambio={(v) => setItem(k, { precio: v })} ayuda={precioDe(comp, it.materialId, it.estadoMaterial) ? "Viene del comprador. Puedes cambiarlo." : "Este comprador no tiene precio para este material."} />
                {items.length > 1 && <Boton variante="fantasma" icono={<Trash2 className="size-4" />} onClick={() => setItems((xs) => xs.filter((_, i) => i !== k))}>Quitar</Boton>}
              </div>
            );
          })}
          <Boton variante="secundario" icono={<Plus className="size-5" />} onClick={() => setItems((xs) => [...xs, { materialId: materiales[0].id, estadoMaterial: "SUELTO", cantidad: null, precio: precioDe(comp, materiales[0].id, "SUELTO") }])}>Agregar otro material</Boton>
        </Tarjeta>
        <Tarjeta className="flex flex-col gap-4">
          <h2 className="text-xl font-semibold">Costos y pago</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <CampoDinero etiqueta="Flete" valor={fleteFinal} onCambio={setFlete} ayuda={comp?.quienPagaFlete === "COMPRADOR" ? "Este comprador paga el flete." : fleteSugerido ? `Sugerido según tus tarifas: ${dinero(fleteSugerido)} (${numero(kg, 0)} kg)` : "No hay tarifa para este destino."} />
            <CampoDinero etiqueta="Otros costos" valor={otros} onCambio={setOtros} ayuda="Cargue, descargue, etc." />
          </div>
          <OpcionesTarjeta etiqueta="¿Cómo te paga?" columnas={2} valor={formaPago} onCambio={(v) => setFormaPago(v as "CONTADO" | "CREDITO")} opciones={[{ valor: "CONTADO", texto: "De contado" }, { valor: "CREDITO", texto: "A crédito", detalle: "Te paga después" }]} />
          {formaPago === "CREDITO" && <Entrada etiqueta="¿Cuándo te paga?" type="date" min={fecha} value={fechaLimite} onChange={(e) => setFechaLimite(e.target.value)} />}
          <Selector etiqueta={formaPago === "CONTADO" ? "¿A qué cuenta entra la plata?" : "Cuenta (para los fletes y el pago)"} value={cuentaId} onChange={(e) => setCuentaId(Number(e.target.value))} opciones={cuentas.map((c) => ({ valor: c.id, texto: c.nombre }))} />
          <CampoFoto etiqueta="Soporte (factura o remisión)" valor={soporte} onCambio={setSoporte} />
          <AreaTexto etiqueta="Notas" opcional value={notas} onChange={(e) => setNotas(e.target.value)} />
        </Tarjeta>
      </div>
      <div className="lg:sticky lg:top-20 lg:self-start">
        <Tarjeta destacada className="flex flex-col gap-2">
          <h2 className="font-semibold">Resumen</h2>
          <p className="flex justify-between"><span>Valor de la venta</span><b className="cifra">{dinero(total)}</b></p>
          <p className="flex justify-between"><span>Flete</span><b className="cifra">− {dinero(fleteFinal)}</b></p>
          <p className="flex justify-between"><span>Otros costos</span><b className="cifra">− {dinero(otros ?? 0)}</b></p>
          <p className="flex justify-between border-t border-borde pt-2 text-lg"><span>Ganancia neta</span><b className={`cifra ${neta >= 0 ? "text-exito" : "text-peligro"}`}>{dinero(neta)}</b></p>
          {formaPago === "CREDITO" && <p className="text-sm text-texto-2">Queda como cuenta por cobrar hasta que registres el pago.</p>}
        </Tarjeta>
        {error && <p className="mt-3 font-semibold text-peligro-texto" role="alert">{error}</p>}
        <Boton className="mt-3" tamano="xl" ancho cargando={cargando} disabled={!comp || items.some((i) => errorItem(i)) || !items.some((i) => i.cantidad)} onClick={guardar} icono={<Save className="size-5" />}>Registrar venta</Boton>
      </div>
    </div>
  );
}
