"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronRight, Save, Search } from "lucide-react";
import { crearRecoleccionManual } from "@/lib/acciones/recolecciones";
import { calcularGananciaEstimada } from "@/lib/servicios/ganancia";
import type { MaterialBasico, PrecioVigente } from "@/lib/servicios/precios";
import { fechaCorta, nombreDia, relativo } from "@/lib/fechas";
import { dinero } from "@/lib/formato";
import { Boton } from "../ui/Boton";
import { Tarjeta } from "../ui/basicos";
import { AreaTexto, Contador, OpcionesTarjeta, Selector } from "../ui/campos";
import { useAccion, useCambiosSinGuardar } from "../ui/ganchos";
import { IconoMaterial } from "../ui/MaterialIcono";
import { useEnvioWhatsApp } from "../ui/EnviarWhatsApp";
import type { OpcionesProgramar } from "./Programar";

interface ClienteOpcion {
  id: number;
  nombre: string;
  barrio: string;
  reconocimiento: string;
  materiales: { materialId: number; cantidadHabitual: number }[];
}

type Mat = MaterialBasico & { icono: string; color: string; activo: boolean };

export function FormNuevaRecoleccion({ clientes, materiales, precios, opciones, clienteInicial }: { clientes: ClienteOpcion[]; materiales: Mat[]; precios: PrecioVigente[]; opciones: OpcionesProgramar; clienteInicial: number | null }) {
  const router = useRouter();
  const [busca, setBusca] = useState("");
  const [clienteId, setClienteId] = useState<number | null>(clienteInicial);
  const cliente = clientes.find((c) => c.id === clienteId) ?? null;
  const [items, setItems] = useState<Record<number, number>>(() => Object.fromEntries((cliente?.materiales ?? []).map((m) => [m.materialId, m.cantidadHabitual])));
  const [fecha, setFecha] = useState<string>(opciones.dias[0] ?? "sin");
  const [franja, setFranja] = useState<"MANANA" | "TARDE">("MANANA");
  const veh0 = opciones.vehiculos[0];
  const [vehiculoId, setVehiculoId] = useState<number | null>(veh0?.id ?? null);
  const [operarioId, setOperarioId] = useState<number | null>(veh0?.conductorId ?? opciones.operarios[0]?.id ?? null);
  const [comentarios, setComentarios] = useState("");
  const [error, setError] = useState<string | null>(null);
  const { ejecutar, cargando } = useAccion(crearRecoleccionManual);
  const { abrir, modal } = useEnvioWhatsApp(() => router.push("/recolecciones"));
  useCambiosSinGuardar(!!clienteId && !cargando);

  const elegir = (c: ClienteOpcion) => {
    setClienteId(c.id);
    setItems(Object.fromEntries(c.materiales.map((m) => [m.materialId, m.cantidadHabitual])));
    setError(null);
  };
  const lista = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return (q ? clientes.filter((c) => c.nombre.toLowerCase().includes(q) || c.barrio.toLowerCase().includes(q)) : clientes).slice(0, 8);
  }, [busca, clientes]);
  const estimado = calcularGananciaEstimada({
    items: Object.entries(items).map(([id, cantidad]) => ({ materialId: Number(id), cantidad })),
    materiales, precios, pagaEnDinero: cliente?.reconocimiento === "DINERO",
  });
  const activos = materiales.filter((m) => m.activo);

  const guardar = async () => {
    if (!clienteId) return setError("Elige el cliente.");
    const its = Object.entries(items).map(([id, c]) => ({ materialId: Number(id), cantidad: c })).filter((i) => i.cantidad > 0);
    if (!its.length) return setError("Escribe la cantidad aproximada de al menos un material.");
    if (fecha !== "sin" && !operarioId) return setError("Elige el operario.");
    const r = await ejecutar({ clienteId, items: its, fecha: fecha === "sin" ? null : fecha, franja: fecha === "sin" ? null : franja, operarioId: fecha === "sin" ? null : operarioId, vehiculoId: fecha === "sin" ? null : vehiculoId, comentarios });
    if (r?.ok && r.datos) {
      if (r.datos.mensaje) abrir({ ...r.datos.mensaje, titulo: "¿Enviar confirmación por WhatsApp?" });
      else router.push(`/recolecciones/${r.datos.id}`);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_320px]">
      <div className="flex flex-col gap-5">
        <Tarjeta className="flex flex-col gap-3">
          <Paso n={1} titulo="¿Para qué cliente?" listo={!!cliente} />
          {cliente ? (
            <div className="flex items-center gap-3 rounded-[16px] border-2 border-primario bg-primario-suave p-3">
              <Inicial nombre={cliente.nombre} fuerte />
              <span className="min-w-0 flex-1"><b className="block truncate text-lg leading-tight">{cliente.nombre}</b><span className="block truncate text-texto-2">{cliente.barrio}</span></span>
              <Boton variante="secundario" className="rounded-full" onClick={() => setClienteId(null)}>Cambiar</Boton>
            </div>
          ) : (
            <>
              <label className="relative">
                <span className="sr-only">Buscar cliente</span>
                <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-texto-2" aria-hidden />
                <input type="search" enterKeyHint="search" className="min-h-12 w-full rounded-full border border-borde bg-fondo pr-4 pl-11" placeholder="Nombre o barrio" value={busca} onChange={(e) => setBusca(e.target.value)} />
              </label>
              <ul className="flex flex-col divide-y divide-borde">
                {lista.map((c) => (
                  <li key={c.id}>
                    <button type="button" onClick={() => elegir(c)} className="flex min-h-14 w-full items-center gap-3 rounded-[12px] px-1 py-2 text-left hover:bg-fondo active:bg-fondo">
                      <Inicial nombre={c.nombre} />
                      <span className="min-w-0 flex-1"><b className="block truncate">{c.nombre}</b><span className="block truncate text-sm text-texto-2">{c.barrio}</span></span>
                      <ChevronRight className="size-5 shrink-0 text-texto-2" aria-hidden />
                    </button>
                  </li>
                ))}
                {lista.length === 0 && <li className="p-3 text-texto-2">No encontramos ese cliente. <a className="font-semibold underline" href="/clientes/nuevo">Créalo aquí</a>.</li>}
              </ul>
            </>
          )}
        </Tarjeta>
        {cliente && (
          <>
            <Tarjeta className="flex flex-col gap-4">
              <Paso n={2} titulo="¿Qué va a entregar?" detalle="Aproximado, se corrige al recoger." listo={Object.values(items).some((v) => v > 0)} />
              {activos.map((m) => (
                <div key={m.id} className="flex items-center gap-3">
                  <IconoMaterial material={m} />
                  <div className="flex-1"><Contador etiqueta={m.nombre} unidad={m.unidad} paso={m.unidad === "litros" ? 5 : 10} valor={items[m.id] ?? 0} onCambio={(v) => setItems((x) => ({ ...x, [m.id]: v }))} /></div>
                </div>
              ))}
            </Tarjeta>
            <Tarjeta className="flex flex-col gap-4">
              <Paso n={3} titulo="¿Cuándo?" listo={fecha !== "sin"} />
              <OpcionesTarjeta columnas={3} valor={fecha} onCambio={(v) => setFecha(v as string)}
                opciones={[...opciones.dias.slice(0, 5).map((d) => ({ valor: d, texto: `${nombreDia(d)} ${fechaCorta(d).replace(/ \d{4}$/, "")}`.replace(/^./, (c) => c.toUpperCase()), detalle: relativo(d) })), { valor: "sin", texto: "Aún no sé", detalle: "Queda en Nuevas" }]} />
              {fecha !== "sin" && (
                <>
                  <OpcionesTarjeta etiqueta="Franja" columnas={3} valor={franja} onCambio={(v) => setFranja(v as "MANANA" | "TARDE")} opciones={[{ valor: "MANANA", texto: "Mañana", detalle: "8 a 12" }, { valor: "TARDE", texto: "Tarde", detalle: "2 a 6" }]} />
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Selector etiqueta="Vehículo" value={String(vehiculoId ?? "")} vacio="Sin vehículo" onChange={(e) => { const id = e.target.value ? Number(e.target.value) : null; setVehiculoId(id); const c = opciones.vehiculos.find((v) => v.id === id)?.conductorId; if (c) setOperarioId(c); }} opciones={opciones.vehiculos.map((v) => ({ valor: v.id, texto: `${v.placa} · ${v.tipo}` }))} />
                    <Selector etiqueta="Operario" value={String(operarioId ?? "")} vacio="Elige el operario" onChange={(e) => setOperarioId(e.target.value ? Number(e.target.value) : null)} opciones={opciones.operarios.map((o) => ({ valor: o.id, texto: o.nombre }))} />
                  </div>
                </>
              )}
              <AreaTexto etiqueta="Comentarios" opcional value={comentarios} onChange={(e) => setComentarios(e.target.value)} />
            </Tarjeta>
          </>
        )}
      </div>
      <div className="lg:sticky lg:top-20 lg:self-start">
        {cliente ? (
          <>
            <Tarjeta className="flex flex-col gap-1">
              <p className="text-sm font-semibold text-texto-2">Te deja aprox.</p>
              <p className={`cifra text-[32px] leading-tight font-bold ${estimado.ganancia >= 0 ? "text-exito" : "text-peligro"}`}>{dinero(estimado.ganancia)}</p>
              <dl className="mt-2 flex flex-col gap-1 border-t border-borde pt-2 text-[15px]">
                <div className="flex justify-between"><dt className="text-texto-2">Vale el material</dt><dd className="cifra font-semibold">{dinero(estimado.valor)}</dd></div>
                <div className="flex justify-between"><dt className="text-texto-2">Pago al cliente</dt><dd className="cifra font-semibold">− {dinero(estimado.pagoCliente)}</dd></div>
              </dl>
              <p className="mt-1 text-sm text-texto-2">El transporte se suma al armar la ruta.</p>
            </Tarjeta>
            {error && <p className="mt-3 rounded-[12px] bg-peligro-suave p-3 font-semibold text-peligro-texto" role="alert">{error}</p>}
            <Boton className="mt-3 rounded-full" tamano="xl" ancho cargando={cargando} onClick={guardar} icono={<Save className="size-5" />}>Guardar recolección</Boton>
          </>
        ) : (
          <p className="hidden rounded-[18px] border border-dashed border-borde p-5 text-center text-texto-2 lg:block">Elige un cliente para ver cuánto te deja esta recolección.</p>
        )}
      </div>
      {modal}
    </div>
  );
}

/** Título de cada paso con su número en un círculo (se pone en verde con ✓ cuando ya está listo). */
function Paso({ n, titulo, detalle, listo }: { n: number; titulo: string; detalle?: string; listo?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <span className={`flex size-9 shrink-0 items-center justify-center rounded-full font-bold ${listo ? "bg-primario text-sobre-primario" : "bg-primario-suave text-primario-oscuro"}`}>
        {listo ? <Check className="size-5" strokeWidth={3} aria-hidden /> : n}
      </span>
      <div className="min-w-0">
        <h2 className="text-lg leading-tight font-bold sm:text-xl">{titulo}</h2>
        {detalle && <p className="text-sm text-texto-2">{detalle}</p>}
      </div>
    </div>
  );
}

/** Círculo con la inicial del cliente. */
function Inicial({ nombre, fuerte }: { nombre: string; fuerte?: boolean }) {
  return (
    <span className={`flex size-11 shrink-0 items-center justify-center rounded-full text-lg font-bold ${fuerte ? "bg-primario text-sobre-primario" : "bg-fondo text-primario-oscuro"}`} aria-hidden>
      {nombre.trim().charAt(0).toUpperCase()}
    </span>
  );
}
