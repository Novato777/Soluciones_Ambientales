"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeftRight, Calculator, Save, Undo2 } from "lucide-react";
import { registrarMovimiento, trasladarDinero, cierreDeCaja, anularMovimiento, agregarPrecioReferencia } from "@/lib/acciones/dinero";
import { dinero } from "@/lib/formato";
import { Boton } from "../ui/Boton";
import { Modal } from "../ui/Modal";
import { Tarjeta } from "../ui/basicos";
import { AreaTexto, CampoDinero, CampoFoto, Entrada, OpcionesTarjeta, Selector } from "../ui/campos";
import { useAccion, useCambiosSinGuardar } from "../ui/ganchos";
import { useAvisos } from "../ui/Avisos";

export function FormMovimiento({ tipo, categorias, cuentas, hoy }: { tipo: "ENTRADA" | "SALIDA"; categorias: { id: number; nombre: string; tipo: string }[]; cuentas: { id: number; nombre: string }[]; hoy: string }) {
  const router = useRouter();
  const [t, setT] = useState(tipo);
  const cats = categorias.filter((c) => c.tipo === t);
  const [d, setD] = useState({ valor: null as number | null, fecha: hoy, categoriaId: 0, cuentaId: cuentas[0]?.id ?? 0, descripcion: "", tercero: "", nit: "", soporteUrl: null as string | null });
  const { ejecutar, cargando, error } = useAccion(registrarMovimiento);
  useCambiosSinGuardar(!!d.valor);
  const set = <K extends keyof typeof d>(k: K, v: (typeof d)[K]) => setD((x) => ({ ...x, [k]: v }));
  return (
    <Tarjeta className="mx-auto flex max-w-2xl flex-col gap-4">
      <OpcionesTarjeta columnas={2} valor={t} onCambio={(v) => { setT(v as "ENTRADA" | "SALIDA"); set("categoriaId", 0); }} opciones={[{ valor: "ENTRADA", texto: "Entró dinero" }, { valor: "SALIDA", texto: "Salió dinero" }]} />
      <CampoDinero etiqueta="Valor" valor={d.valor} onCambio={(v) => set("valor", v)} />
      <Selector etiqueta="Categoría" value={d.categoriaId || ""} vacio="Elige una categoría" onChange={(e) => set("categoriaId", Number(e.target.value))} opciones={cats.map((c) => ({ valor: c.id, texto: c.nombre }))} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Selector etiqueta={t === "ENTRADA" ? "¿A dónde entró?" : "¿De dónde salió?"} value={d.cuentaId} onChange={(e) => set("cuentaId", Number(e.target.value))} opciones={cuentas.map((c) => ({ valor: c.id, texto: c.nombre }))} />
        <Entrada etiqueta="Fecha" type="date" max={hoy} value={d.fecha} onChange={(e) => set("fecha", e.target.value)} />
        <Entrada etiqueta={t === "ENTRADA" ? "¿Quién pagó?" : "¿A quién se le pagó?"} opcional value={d.tercero} onChange={(e) => set("tercero", e.target.value)} />
        <Entrada etiqueta="NIT o cédula" opcional value={d.nit} onChange={(e) => set("nit", e.target.value)} />
      </div>
      <AreaTexto etiqueta="Descripción corta" opcional value={d.descripcion} onChange={(e) => set("descripcion", e.target.value)} placeholder="Ej.: Arriendo de diciembre" />
      <CampoFoto etiqueta="Soporte (foto del recibo)" valor={d.soporteUrl} onCambio={(v) => set("soporteUrl", v)} />
      {error && <p className="font-semibold text-peligro-texto" role="alert">{error}</p>}
      <Boton tamano="xl" ancho cargando={cargando} disabled={!d.valor || !d.categoriaId} icono={<Save className="size-5" />} onClick={async () => {
        const r = await ejecutar({ ...d, tipo: t, valor: d.valor! });
        if (r?.ok) router.push("/dinero/movimientos");
      }}>Guardar</Boton>
    </Tarjeta>
  );
}

export function Traslado({ cuentas, hoy }: { cuentas: { id: number; nombre: string; saldo: number }[]; hoy: string }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [desde, setDesde] = useState(cuentas.find((c) => c.saldo > 0)?.id ?? cuentas[0]?.id);
  const [hacia, setHacia] = useState(cuentas.find((c) => c.id !== desde)?.id ?? cuentas[0]?.id);
  const [valor, setValor] = useState<number | null>(null);
  const [descripcion, setDescripcion] = useState("");
  const { ejecutar, cargando } = useAccion(trasladarDinero);
  const saldo = cuentas.find((c) => c.id === desde)?.saldo ?? 0;
  return (
    <>
      <Boton variante="secundario" icono={<ArrowLeftRight className="size-5" />} onClick={() => setAbierto(true)}>Trasladar entre cuentas</Boton>
      <Modal abierto={abierto} onCerrar={() => setAbierto(false)} titulo="Trasladar dinero"
        pie={<><Boton variante="secundario" onClick={() => setAbierto(false)}>Cancelar</Boton><Boton cargando={cargando} disabled={!valor} onClick={async () => { if ((await ejecutar({ valor: valor!, desdeId: desde, haciaId: hacia, fecha: hoy, descripcion }))?.ok) { setAbierto(false); router.refresh(); } }}>Trasladar</Boton></>}>
        <div className="flex flex-col gap-4">
          <Selector etiqueta="Desde" value={desde} onChange={(e) => setDesde(Number(e.target.value))} opciones={cuentas.map((c) => ({ valor: c.id, texto: `${c.nombre} (${dinero(c.saldo)})` }))} />
          <Selector etiqueta="Hacia" value={hacia} onChange={(e) => setHacia(Number(e.target.value))} opciones={cuentas.filter((c) => c.id !== desde).map((c) => ({ valor: c.id, texto: c.nombre }))} />
          <CampoDinero etiqueta="Valor" valor={valor} onCambio={setValor} error={valor && valor > saldo ? `En esa cuenta solo hay ${dinero(saldo)}.` : null} />
          <Entrada etiqueta="Descripción" opcional value={descripcion} onChange={(e) => setDescripcion(e.target.value)} placeholder="Ej.: Retiro para gastos" />
        </div>
      </Modal>
    </>
  );
}

export function CierreCaja({ cuentas }: { cuentas: { id: number; nombre: string; saldo: number; tipo: string }[] }) {
  const router = useRouter();
  const efectivo = cuentas.filter((c) => c.tipo === "EFECTIVO");
  const [cuentaId, setCuentaId] = useState(efectivo[0]?.id ?? cuentas[0]?.id);
  const [contado, setContado] = useState<number | null>(null);
  const [resultado, setResultado] = useState<number | null>(null);
  const { ejecutar, cargando } = useAccion(cierreDeCaja);
  const esperado = cuentas.find((c) => c.id === cuentaId)?.saldo ?? 0;
  return (
    <Tarjeta className="flex flex-col gap-3">
      <h2 className="flex items-center gap-2 text-xl font-semibold"><Calculator className="size-6 text-primario" aria-hidden /> Cierre de caja del día</h2>
      {efectivo.length > 1 && <Selector etiqueta="Cuenta" value={cuentaId} onChange={(e) => setCuentaId(Number(e.target.value))} opciones={efectivo.map((c) => ({ valor: c.id, texto: c.nombre }))} />}
      <p className="text-lg">Según el sistema debería haber <b className="cifra">{dinero(esperado)}</b> en efectivo.</p>
      <CampoDinero etiqueta="¿Cuánto contaste?" valor={contado} onCambio={(v) => { setContado(v); setResultado(null); }} />
      {contado !== null && <p className={`rounded-[10px] p-3 font-semibold ${contado - esperado === 0 ? "bg-exito-suave text-[#14663b]" : "bg-aviso-suave text-aviso-texto"}`}>{contado - esperado === 0 ? "¡Cuadra perfecto!" : contado > esperado ? `Sobran ${dinero(contado - esperado)}.` : `Faltan ${dinero(esperado - contado)}.`}</p>}
      <Boton cargando={cargando} disabled={contado === null || resultado !== null} onClick={async () => { const r = await ejecutar({ cuentaId, contado: contado! }); if (r?.ok) { setResultado(r.datos?.diferencia ?? 0); router.refresh(); } }}>Guardar cierre</Boton>
    </Tarjeta>
  );
}

export function AnularMovimiento({ id, anulado }: { id: number; anulado: boolean }) {
  const router = useRouter();
  const { avisar, confirmar } = useAvisos();
  const { ejecutar, cargando } = useAccion(anularMovimiento, { silencioso: true });
  return (
    <Boton variante="fantasma" cargando={cargando} textoCargando="..." icono={<Undo2 className="size-4" />} onClick={async () => {
      if (!anulado && !(await confirmar({ titulo: "¿Anular este movimiento?", mensaje: "El movimiento queda tachado y ya no cuenta en los saldos. Lo puedes recuperar.", textoConfirmar: "Sí, anular", peligro: true }))) return;
      const r = await ejecutar(id);
      if (r?.ok) {
        router.refresh();
        avisar(anulado ? "Recuperado." : "Anulado.", { deshacer: async () => { await anularMovimiento(id); router.refresh(); } });
      } else if (r) avisar(r.error, { tono: "error" });
    }}>{anulado ? "Recuperar" : "Anular"}</Boton>
  );
}

export function NuevoPrecioReferencia({ materiales, hoy }: { materiales: { id: number; nombre: string; unidad: string; prensable: boolean }[]; hoy: string }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [materialId, setMaterialId] = useState(materiales[0]?.id);
  const m = materiales.find((x) => x.id === materialId);
  const [estado, setEstado] = useState("SUELTO");
  const [valor, setValor] = useState<number | null>(null);
  const [fuente, setFuente] = useState("");
  const [fecha, setFecha] = useState(hoy);
  const { ejecutar, cargando } = useAccion(agregarPrecioReferencia);
  return (
    <>
      <Boton onClick={() => setAbierto(true)}>Agregar precio de referencia</Boton>
      <Modal abierto={abierto} onCerrar={() => setAbierto(false)} titulo="Precio de referencia del mercado"
        pie={<><Boton variante="secundario" onClick={() => setAbierto(false)}>Cancelar</Boton><Boton cargando={cargando} disabled={!valor || !fuente.trim()} onClick={async () => { if ((await ejecutar({ materialId, estadoMaterial: estado, valor: valor!, unidad: m?.unidad === "litros" ? "litro" : "kg", fuente, fecha }))?.ok) { setAbierto(false); setValor(null); setFuente(""); router.refresh(); } }}>Guardar</Boton></>}>
        <div className="flex flex-col gap-4">
          <Selector etiqueta="Material" value={materialId} onChange={(e) => { setMaterialId(Number(e.target.value)); setEstado("SUELTO"); }} opciones={materiales.map((x) => ({ valor: x.id, texto: x.nombre }))} />
          {m?.prensable && <OpcionesTarjeta columnas={2} valor={estado} onCambio={(v) => setEstado(v as string)} opciones={[{ valor: "SUELTO", texto: "Suelto" }, { valor: "PRENSADO", texto: "Prensado" }]} />}
          <CampoDinero etiqueta={`Precio por ${m?.unidad === "litros" ? "litro" : "kg"}`} valor={valor} onCambio={setValor} />
          <Entrada etiqueta="Fuente" value={fuente} onChange={(e) => setFuente(e.target.value)} placeholder="Ej.: ECA El Progreso, llamada telefónica" />
          <Entrada etiqueta="Fecha" type="date" max={hoy} value={fecha} onChange={(e) => setFecha(e.target.value)} />
        </div>
      </Modal>
    </>
  );
}
