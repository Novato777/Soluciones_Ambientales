"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeftRight, Layers, MinusCircle, Wrench } from "lucide-react";
import { trasladar, prensar, ajustar, cambiarEstadoEquipo } from "@/lib/acciones/inventario";
import { dinero, numero } from "@/lib/formato";
import { ESTADOS_EQUIPO } from "@/lib/constantes";
import { Boton } from "../ui/Boton";
import { Modal } from "../ui/Modal";
import { AreaTexto, CampoNumero, OpcionesTarjeta, Selector } from "../ui/campos";
import { useAccion } from "../ui/ganchos";
import { useAvisos } from "../ui/Avisos";

interface Linea { materialId: number; estadoMaterial: string; ubicacionId: number; cantidad: number }
interface Mat { id: number; nombre: string; unidad: string; prensable: boolean; difPrensado: number }
interface Ub { id: number; nombre: string }

type Tipo = "traslado" | "prensado" | "ajuste";

export function AccionesInventario({ lineas, materiales, ubicaciones, prensaFunciona }: { lineas: Linea[]; materiales: Mat[]; ubicaciones: Ub[]; prensaFunciona: boolean }) {
  const [tipo, setTipo] = useState<Tipo | null>(null);
  const [menu, setMenu] = useState(false);
  const opciones: { t: Tipo; texto: string; detalle: string; icono: typeof Layers }[] = [
    { t: "traslado", texto: "Trasladar", detalle: "De una ubicación a otra", icono: ArrowLeftRight },
    { t: "prensado", texto: "Prensar", detalle: "Pasar de suelto a prensado", icono: Layers },
    { t: "ajuste", texto: "Ajuste o pérdida", detalle: "Corregir lo que hay", icono: MinusCircle },
  ];
  return (
    <div className="relative">
      {/* Un solo botón: las tres acciones salen en un menú corto. */}
      <Boton className="rounded-full" icono={<ArrowLeftRight className="size-5" />} aria-expanded={menu} onClick={() => setMenu((v) => !v)}>Mover</Boton>
      {menu && (
        <>
          <div className="fixed inset-0 z-[740]" onClick={() => setMenu(false)} aria-hidden />
          <div className="absolute top-full right-0 z-[750] mt-2 w-72 rounded-[18px] border border-borde bg-superficie p-1.5 shadow-xl" role="menu">
            {opciones.map((o) => (
              <button key={o.t} type="button" role="menuitem" onClick={() => { setMenu(false); setTipo(o.t); }}
                className="flex min-h-14 w-full items-center gap-3 rounded-[12px] px-3 text-left hover:bg-fondo active:bg-fondo">
                <o.icono className="size-6 shrink-0 text-primario" aria-hidden />
                <span><b className="block leading-tight">{o.texto}</b><span className="text-sm text-texto-2">{o.detalle}</span></span>
              </button>
            ))}
          </div>
        </>
      )}
      {tipo && <FormMovimiento tipo={tipo} lineas={lineas} materiales={materiales} ubicaciones={ubicaciones} prensaFunciona={prensaFunciona} onCerrar={() => setTipo(null)} />}
    </div>
  );
}

function FormMovimiento({ tipo, lineas, materiales, ubicaciones, prensaFunciona, onCerrar }: { tipo: Tipo; lineas: Linea[]; materiales: Mat[]; ubicaciones: Ub[]; prensaFunciona: boolean; onCerrar: () => void }) {
  const router = useRouter();
  const { confirmar } = useAvisos();
  const mats = tipo === "prensado" ? materiales.filter((m) => m.prensable) : materiales;
  const [materialId, setMaterialId] = useState<number>(mats[0]?.id ?? 0);
  const [estado, setEstado] = useState("SUELTO");
  const [ubicacionId, setUbicacionId] = useState<number>(ubicaciones[0]?.id ?? 0);
  const [haciaId, setHaciaId] = useState<number>(ubicaciones[1]?.id ?? 0);
  const [cantidad, setCantidad] = useState<number | null>(null);
  const [sentido, setSentido] = useState<"QUITAR" | "SUMAR">("QUITAR");
  const [motivo, setMotivo] = useState("");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const accion = useAccion((tipo === "traslado" ? trasladar : tipo === "prensado" ? prensar : ajustar) as (d: any) => ReturnType<typeof ajustar>);
  const m = materiales.find((x) => x.id === materialId);
  const est = tipo === "prensado" ? "SUELTO" : estado;
  const hay = useMemo(() => lineas.filter((l) => l.materialId === materialId && l.estadoMaterial === est && l.ubicacionId === ubicacionId).reduce((a, b) => a + b.cantidad, 0), [lineas, materialId, est, ubicacionId]);
  const titulos: Record<Tipo, string> = { traslado: "Trasladar material", prensado: "Prensar material", ajuste: "Ajuste o pérdida" };

  const guardar = async () => {
    if (!cantidad) return;
    if (tipo === "ajuste" && !(await confirmar({ titulo: "¿Confirmas el ajuste?", mensaje: `Vas a ${sentido === "QUITAR" ? "quitar" : "sumar"} ${numero(cantidad)} ${m?.unidad} de ${m?.nombre.toLowerCase()} por: ${motivo || "(sin motivo)"}.` }))) return;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const datos: any = tipo === "traslado" ? { materialId, estadoMaterial: estado, cantidad, desdeId: ubicacionId, haciaId } : tipo === "prensado" ? { materialId, cantidad, ubicacionId } : { materialId, estadoMaterial: estado, ubicacionId, cantidad, sentido, motivo };
    const r = await accion.ejecutar(datos);
    if (r?.ok) { onCerrar(); router.refresh(); }
  };

  return (
    <Modal abierto onCerrar={onCerrar} titulo={titulos[tipo]} pie={<><Boton variante="secundario" onClick={onCerrar}>Cancelar</Boton><Boton cargando={accion.cargando} disabled={!cantidad || (tipo === "prensado" && !prensaFunciona)} onClick={guardar}>Guardar</Boton></>}>
      <div className="flex flex-col gap-4">
        {tipo === "prensado" && !prensaFunciona && <p className="rounded-[10px] bg-peligro-suave p-3 text-peligro-texto">La prensa está dañada o en reparación. Cuando la arreglen, cambia su estado en &quot;Equipos&quot;.</p>}
        <Selector etiqueta="Material" value={materialId} onChange={(e) => setMaterialId(Number(e.target.value))} opciones={mats.map((x) => ({ valor: x.id, texto: x.nombre }))} />
        {tipo !== "prensado" && m?.prensable && <OpcionesTarjeta columnas={2} valor={estado} onCambio={(v) => setEstado(v as string)} opciones={[{ valor: "SUELTO", texto: "Suelto" }, { valor: "PRENSADO", texto: "Prensado" }]} />}
        <Selector etiqueta={tipo === "traslado" ? "Desde" : "Ubicación"} value={ubicacionId} onChange={(e) => setUbicacionId(Number(e.target.value))} opciones={ubicaciones.map((u) => ({ valor: u.id, texto: u.nombre }))} ayuda={`Hay ${numero(hay)} ${m?.unidad ?? ""}${tipo === "prensado" ? " sueltos" : ""} aquí.`} />
        {tipo === "traslado" && <Selector etiqueta="Hacia" value={haciaId} onChange={(e) => setHaciaId(Number(e.target.value))} opciones={ubicaciones.filter((u) => u.id !== ubicacionId).map((u) => ({ valor: u.id, texto: u.nombre }))} />}
        {tipo === "ajuste" && <OpcionesTarjeta etiqueta="¿Qué pasó?" columnas={2} valor={sentido} onCambio={(v) => setSentido(v as "QUITAR" | "SUMAR")} opciones={[{ valor: "QUITAR", texto: "Se perdió material", detalle: "Merma, derrame, humedad" }, { valor: "SUMAR", texto: "Sobró material", detalle: "Corrección de conteo" }]} />}
        <CampoNumero etiqueta="Cantidad" unidad={m?.unidad} valor={cantidad} onCambio={setCantidad}
          error={cantidad && (tipo !== "ajuste" || sentido === "QUITAR") && cantidad > hay + 1e-6 ? `Solo hay ${numero(hay)} ${m?.unidad} disponibles en esa ubicación.` : null} />
        {tipo === "prensado" && m && cantidad ? <p className="rounded-[10px] bg-primario-suave p-3">Al prensarlo, su valor sube aprox. <b>{dinero(cantidad * m.difPrensado)}</b>.</p> : null}
        {tipo === "ajuste" && <AreaTexto etiqueta="Motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ej.: derrame al descargar" />}
      </div>
    </Modal>
  );
}

export function EditarEquipo({ equipo }: { equipo: { id: number; nombre: string; estado: string; notas: string } }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [estado, setEstado] = useState(equipo.estado);
  const [notas, setNotas] = useState(equipo.notas);
  const { ejecutar, cargando } = useAccion(cambiarEstadoEquipo);
  return (
    <>
      <Boton variante="secundario" icono={<Wrench className="size-4" />} onClick={() => setAbierto(true)}>Cambiar estado</Boton>
      <Modal abierto={abierto} onCerrar={() => setAbierto(false)} titulo={equipo.nombre}
        pie={<><Boton variante="secundario" onClick={() => setAbierto(false)}>Cancelar</Boton><Boton cargando={cargando} onClick={async () => { if ((await ejecutar({ id: equipo.id, estado, notas }))?.ok) { setAbierto(false); router.refresh(); } }}>Guardar</Boton></>}>
        <div className="flex flex-col gap-4">
          <OpcionesTarjeta columnas={1} valor={estado} onCambio={(v) => setEstado(v as string)} opciones={Object.entries(ESTADOS_EQUIPO).map(([valor, x]) => ({ valor, texto: x.texto }))} />
          <AreaTexto etiqueta="Notas" value={notas} onChange={(e) => setNotas(e.target.value)} />
        </div>
      </Modal>
    </>
  );
}
