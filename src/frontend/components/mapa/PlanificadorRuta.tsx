"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import clsx from "clsx";
import {
  ArrowDown, ArrowUp, Send, Plus, Check, Truck, Home, LocateFixed, Flag, Route as RouteIcon, Clock, Fuel, Package, Search, CalendarDays, Settings2, Inbox, ChevronDown, CloudSun, Eye,
} from "lucide-react";
import { guardarRuta, agregarParadaRuta } from "@/lib/acciones/transporte";
import { ordenarRuta, resumirRuta, distanciaRecorrido, enlacesGoogleMaps, type Punto } from "@/lib/servicios/ruta";
import { fechaCorta, horaDeMinutos, sumarDias } from "@/lib/fechas";
import { dinero, numero, escaparHtml as esc } from "@/lib/formato";
import { FRANJAS } from "@/lib/constantes";
import { Boton } from "../ui/Boton";
import { Barra, EstadoVacio } from "../ui/basicos";
import { Modal } from "../ui/Modal";
import { useAccion } from "../ui/ganchos";
import { useAvisos } from "../ui/Avisos";
import { MapaGeneral, type PuntoMapa } from ".";
import { PanelClima } from "./PanelClima";

export interface ParadaPlan {
  id: number;
  codigo: string;
  cliente: string;
  barrio: string;
  lat: number;
  lng: number;
  franja: string | null;
  estado: string;
  kg: number;
  color: string;
  icono: string;
  vehiculoId: number | null;
  operarioId: number | null;
  ordenEnRuta: number | null;
}

interface Operario {
  id: number;
  nombre: string;
  ubicacion: { lat: number; lng: number; minutos: number } | null;
}

type Desde = "conductor" | "base" | "yo";

const chip = (activo: boolean) =>
  clsx("flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-4 font-semibold whitespace-nowrap transition-colors", activo ? "bg-primario text-sobre-primario shadow-sm" : "border border-borde bg-superficie text-texto");

/**
 * Ruta del día en 3 pasos: (1) día y conductor, (2) tocar las paradas, (3) enviar.
 * El orden se calcula solo cada vez que cambia algo: sale desde donde está el conductor
 * y pasa por todas las paradas, de la más cercana a la más lejana.
 */
export function PlanificadorRuta({ fecha, hoy, paradas, vehiculos, operarios, clientes, base, factor, precioGalon, picoPlaca }: {
  fecha: string;
  hoy: string;
  paradas: ParadaPlan[];
  vehiculos: { id: number; placa: string; tipo: string; kmPorGalon: number; capacidadKg: number; conductorId: number | null }[];
  operarios: Operario[];
  clientes: { id: number; nombre: string; barrio: string }[];
  base: Punto;
  factor: number;
  precioGalon: number;
  picoPlaca: string;
}) {
  const router = useRouter();
  const { avisar } = useAvisos();
  // Por defecto, el conductor que ya tiene más paradas ese día (si no, el primero).
  const [operarioId, setOperarioId] = useState<number | null>(() => {
    const cuenta = (id: number) => paradas.filter((p) => p.operarioId === id && p.estado !== "NUEVA" && p.estado !== "RECOLECTADA").length;
    return [...operarios].sort((x, y) => cuenta(y.id) - cuenta(x.id))[0]?.id ?? null;
  });
  const op = operarios.find((o) => o.id === operarioId) ?? null;
  const vehDelConductor = (id: number | null) => vehiculos.find((v) => v.conductorId === id)?.id ?? vehiculos[0]?.id;
  const [vehiculoId, setVehiculoId] = useState<number | undefined>(vehDelConductor(operarioId));
  const veh = vehiculos.find((v) => v.id === vehiculoId);
  const [desde, setDesde] = useState<Desde>(op?.ubicacion && fecha === hoy ? "conductor" : "base");
  const [miPos, setMiPos] = useState<Punto | null>(null);
  const [volverBase, setVolverBase] = useState(false);
  const [salida, setSalida] = useState("07:30");
  const [verAjustes, setVerAjustes] = useState(false);
  const [buscar, setBuscar] = useState<string | null>(null);

  const programadas = paradas.filter((p) => p.estado !== "NUEVA");
  const pendientes = programadas.filter((p) => p.estado !== "RECOLECTADA");
  const hechas = programadas.filter((p) => p.estado === "RECOLECTADA");
  const nuevas = paradas.filter((p) => p.estado === "NUEVA");
  const inicialSel = (opId: number | null) => pendientes.filter((p) => p.operarioId === null || p.operarioId === opId).map((p) => p.id);
  const [sel, setSel] = useState<number[]>(() => inicialSel(operarioId));
  const [ordenManual, setOrdenManual] = useState<number[] | null>(null);

  const inicio: Punto = desde === "conductor" && op?.ubicacion ? op.ubicacion : desde === "yo" && miPos ? miPos : base;
  const fin: Punto | null = volverBase ? base : null;
  const candidatas = paradas.filter((p) => sel.includes(p.id));
  const claveSel = [...sel].sort().join(",");
  const ordenAuto = useMemo(
    () => ordenarRuta(inicio, candidatas, factor, fin).map((p) => p.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [claveSel, inicio.lat, inicio.lng, volverBase, factor],
  );
  const usarManual = ordenManual && ordenManual.length === sel.length && ordenManual.every((id) => sel.includes(id));
  const orden = usarManual ? ordenManual! : ordenAuto;
  const elegidas = orden.map((id) => paradas.find((p) => p.id === id)!).filter(Boolean);

  const [hh, mm] = salida.split(":").map(Number);
  const resumen = resumirRuta({ base: inicio, paradas: elegidas, factor, kmPorGalon: veh?.kmPorGalon ?? 30, precioGalon, salidaMin: hh * 60 + mm, fin });
  const ordenOriginal = [...candidatas].sort((a, b) => (FRANJAS[a.franja ?? "MANANA"]?.inicioMin ?? 0) - (FRANJAS[b.franja ?? "MANANA"]?.inicioMin ?? 0) || a.id - b.id);
  const kmOriginal = Math.round(distanciaRecorrido(inicio, ordenOriginal, factor, fin ?? false) * 10) / 10;

  // Recorrido por calles con OSRM (si hay internet). Si falla, líneas rectas.
  const [lineaCalles, setLineaCalles] = useState<[number, number][] | null>(null);
  const [kmCalles, setKmCalles] = useState<number | null>(null);
  const [minCalles, setMinCalles] = useState<number | null>(null);
  const claveRuta = `${inicio.lat},${inicio.lng}|${orden.join(",")}|${volverBase}`;
  useEffect(() => {
    setLineaCalles(null);
    setKmCalles(null);
    setMinCalles(null);
    if (!elegidas.length || !navigator.onLine) return;
    const pts = [inicio, ...elegidas, ...(fin ? [fin] : [])].map((p) => `${p.lng},${p.lat}`).join(";");
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 8000);
    fetch(`https://router.project-osrm.org/route/v1/driving/${pts}?overview=full&geometries=geojson`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((j) => {
        const ruta = j.routes?.[0];
        if (!ruta) return;
        setLineaCalles(ruta.geometry.coordinates.map(([lng, lat]: [number, number]) => [lat, lng]));
        setKmCalles(Math.round((ruta.distance / 1000) * 10) / 10);
        setMinCalles(Math.round(ruta.duration / 60 + elegidas.length * 12));
      })
      .catch(() => {})
      .finally(() => clearTimeout(t));
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [claveRuta]);

  const km = kmCalles ?? resumen.km;
  const minutos = minCalles ?? resumen.minutos;
  const galones = veh?.kmPorGalon ? km / veh.kmPorGalon : 0;
  const costo = Math.round(galones * precioGalon);
  const carga = elegidas.reduce((a, p) => a + p.kg, 0);
  const ahorro = Math.max(0, Math.round((kmOriginal - resumen.km) * 10) / 10);

  const puntos: PuntoMapa[] = useMemo(() => [
    desde === "base" ? { id: "base", lat: base.lat, lng: base.lng, color: "#145C39", icono: "base", titulo: "Base" }
      : { id: "inicio", lat: inicio.lat, lng: inicio.lng, color: "#2a7ab8", icono: "base", titulo: "Salida", html: "<b>Aquí empieza la ruta</b>" },
    ...(fin && desde !== "base" ? [{ id: "base", lat: base.lat, lng: base.lng, color: "#145C39", icono: "base", titulo: "Base" }] : []),
    ...elegidas.map((p, i) => ({ id: p.id, lat: p.lat, lng: p.lng, color: p.franja === "TARDE" ? "#2a78d6" : "#1B7A4B", numero: i + 1, titulo: `${i + 1}. ${p.cliente}`, html: `<b>${i + 1}. ${esc(p.cliente)}</b><br>${esc(p.barrio)}` })),
    ...hechas.map((p) => ({ id: p.id, lat: p.lat, lng: p.lng, color: "#1B7A4B", numero: 0, hecho: true, titulo: `${p.cliente} (hecha)` })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
  ], [claveRuta, desde]);
  const linea = lineaCalles ?? [[inicio.lat, inicio.lng] as [number, number], ...elegidas.map((p) => [p.lat, p.lng] as [number, number]), ...(fin ? [[fin.lat, fin.lng] as [number, number]] : [])];

  const mover = (id: number, delta: number) => {
    const o = [...orden];
    const i = o.indexOf(id);
    const j = i + delta;
    if (j < 0 || j >= o.length) return;
    [o[i], o[j]] = [o[j], o[i]];
    setOrdenManual(o);
  };
  const alternar = (id: number) => {
    setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
    setOrdenManual(null);
  };
  const elegirConductor = (id: number) => {
    setOperarioId(id);
    setVehiculoId(vehDelConductor(id));
    setSel(inicialSel(id));
    setOrdenManual(null);
    const o = operarios.find((x) => x.id === id);
    if (desde === "conductor" && !o?.ubicacion) setDesde("base");
  };
  const usarMiUbicacion = () => {
    if (!navigator.geolocation) return avisar("Este celular no permite usar la ubicación.", { tono: "error" });
    navigator.geolocation.getCurrentPosition(
      (p) => { setMiPos({ lat: p.coords.latitude, lng: p.coords.longitude }); setDesde("yo"); },
      () => avisar("Permite la ubicación para salir desde donde estás.", { tono: "error" }),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const { ejecutar, cargando } = useAccion(guardarRuta);
  const agregar = useAccion(agregarParadaRuta);
  const enviar = async () => {
    if (!operarioId || !vehiculoId) return;
    const r = await ejecutar({
      fecha, vehiculoId, operarioId, paradas: elegidas.map((p) => p.id), km, kmOrdenOriginal: kmOriginal, minutos, galones: Math.round(galones * 10) / 10, costo, horaSalida: salida,
      inicio: desde === "base" ? null : inicio, terminaEnBase: volverBase,
    });
    if (r?.ok) {
      setEnviadaA(operarioId);
      router.refresh();
    }
  };
  const [enviadaA, setEnviadaA] = useState<number | null>(null);
  const tramos = enlacesGoogleMaps(inicio, elegidas);
  const filtrados = buscar === null ? [] : clientes.filter((c) => `${c.nombre} ${c.barrio}`.toLowerCase().includes(buscar.toLowerCase())).slice(0, 40);
  const manana = sumarDias(hoy, 1);

  return (
    <div className="flex flex-col gap-3 pb-24 md:pb-0">
      {/* Paso 1: día y conductor */}
      <section className="flex flex-col gap-2 rounded-[18px] bg-superficie p-3 shadow-[0_2px_10px_rgba(20,40,30,0.06)]">
        <div className="sin-barra flex gap-2 overflow-x-auto">
          <button type="button" className={chip(fecha === hoy)} onClick={() => router.push("/mapa/ruta")}>Hoy</button>
          <button type="button" className={chip(fecha === manana)} onClick={() => router.push(`/mapa/ruta?fecha=${manana}`)}>Mañana</button>
          <label className={clsx(chip(fecha !== hoy && fecha !== manana), "relative")}>
            <CalendarDays className="size-5" aria-hidden />{fecha !== hoy && fecha !== manana ? fechaCorta(fecha) : "Otro día"}
            <input type="date" value={fecha} min={hoy} onChange={(e) => e.target.value && router.push(`/mapa/ruta?fecha=${e.target.value}`)} className="absolute inset-0 opacity-0" aria-label="Elegir otro día" />
          </label>
        </div>
        <div className="sin-barra flex gap-2 overflow-x-auto" role="radiogroup" aria-label="Conductor">
          {operarios.map((o) => (
            <button key={o.id} type="button" role="radio" aria-checked={o.id === operarioId} className={chip(o.id === operarioId)} onClick={() => elegirConductor(o.id)}>
              <Truck className="size-5" aria-hidden />{o.nombre.split(" ")[0]}
              {o.ubicacion && <span className={clsx("size-2.5 rounded-full", o.id === operarioId ? "bg-white" : "bg-exito")} aria-label="con señal" />}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => setVerAjustes((v) => !v)} aria-expanded={verAjustes} className="flex min-h-11 items-center gap-2 rounded-[12px] bg-fondo px-3 text-left text-sm">
          <Settings2 className="size-5 shrink-0 text-primario" aria-hidden />
          <span className="min-w-0 flex-1 truncate">
            <b>Sale:</b> {desde === "conductor" ? `donde está ${op?.nombre.split(" ")[0]}` : desde === "yo" ? "mi ubicación" : "la base"} · <b>Termina:</b> {volverBase ? "en la base" : "última parada"}
          </span>
          <ChevronDown className={clsx("size-5 shrink-0 transition-transform", verAjustes && "rotate-180")} aria-hidden />
        </button>
        {verAjustes && (
          <div className="flex flex-col gap-2 rounded-[12px] border border-borde p-3">
            <p className="text-sm font-semibold text-texto-2">¿Desde dónde sale?</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={chip(desde === "conductor")} disabled={!op?.ubicacion} onClick={() => setDesde("conductor")} title={op?.ubicacion ? "" : "El conductor no ha compartido su ubicación en la última hora"}>
                <Truck className="size-5" aria-hidden /> Conductor {op?.ubicacion ? `(hace ${op.ubicacion.minutos} min)` : "(sin señal)"}
              </button>
              <button type="button" className={chip(desde === "base")} onClick={() => setDesde("base")}><Home className="size-5" aria-hidden /> Base</button>
              <button type="button" className={chip(desde === "yo")} onClick={usarMiUbicacion}><LocateFixed className="size-5" aria-hidden /> Mi ubicación</button>
            </div>
            <p className="text-sm font-semibold text-texto-2">¿Dónde termina?</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={chip(!volverBase)} onClick={() => setVolverBase(false)}><Flag className="size-5" aria-hidden /> Última parada</button>
              <button type="button" className={chip(volverBase)} onClick={() => setVolverBase(true)}><Home className="size-5" aria-hidden /> Volver a la base</button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1 text-sm font-semibold text-texto-2">Vehículo
                <select value={vehiculoId} onChange={(e) => setVehiculoId(Number(e.target.value))} className="min-h-11 rounded-[10px] border border-borde bg-superficie px-2 text-base text-texto">
                  {vehiculos.map((v) => <option key={v.id} value={v.id}>{v.placa}</option>)}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm font-semibold text-texto-2">Hora de salida
                <input type="time" value={salida} onChange={(e) => setSalida(e.target.value || "07:30")} className="min-h-11 rounded-[10px] border border-borde bg-superficie px-2 text-base text-texto" />
              </label>
            </div>
          </div>
        )}
      </section>

      {paradas.length === 0 && (
        <EstadoVacio icono={RouteIcon} titulo="No hay paradas para este día" texto="Agrega clientes a la ruta con el botón de abajo."
          accion={<Boton icono={<Plus className="size-5" />} onClick={() => setBuscar("")}>Agregar cliente</Boton>} />
      )}

      {paradas.length > 0 && (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-[1fr_420px]">
          <div className="flex min-w-0 flex-col gap-3 lg:order-2">
            {/* Mapa + resumen */}
            <MapaGeneral puntos={puntos} linea={linea} centro={[inicio.lat, inicio.lng]} alto="min(46dvh, 520px)" conductores />
            <div className="grid grid-cols-4 gap-1 rounded-[18px] bg-superficie p-2 text-center shadow-[0_2px_10px_rgba(20,40,30,0.06)]">
              <p className="flex flex-col items-center"><RouteIcon className="size-5 text-primario" aria-label="Distancia" /><b className="cifra">{numero(km)} km</b></p>
              <p className="flex flex-col items-center"><Clock className="size-5 text-primario" aria-label="Tiempo" /><b className="cifra">{Math.floor(minutos / 60)}h {minutos % 60}m</b></p>
              <p className="flex flex-col items-center"><Fuel className="size-5 text-acento" aria-label="Combustible" /><b className="cifra">{dinero(costo)}</b></p>
              <p className="flex flex-col items-center"><Package className={clsx("size-5", veh && carga > veh.capacidadKg ? "text-peligro" : "text-primario")} aria-label="Carga" /><b className="cifra">{numero(carga, 0)} kg</b></p>
              {veh && <div className="col-span-4 px-2 pt-1"><Barra valor={carga} max={veh.capacidadKg || 1} color={carga > veh.capacidadKg ? "var(--color-peligro)" : undefined} etiqueta="Carga del vehículo" /></div>}
            </div>
            {veh && carga > veh.capacidadKg && <p className="rounded-[12px] bg-peligro-suave p-3 text-sm font-semibold text-peligro-texto">La carga pasa de {numero(veh.capacidadKg, 0)} kg. Quita paradas o cambia el vehículo.</p>}
            {ahorro > 0.4 && !usarManual && <p className="rounded-[12px] bg-exito-suave p-3 text-sm font-semibold text-[#14663b]">✓ Ruta más corta: ahorras {numero(ahorro)} km.</p>}
            <details className="rounded-[16px] bg-superficie p-3 shadow-[0_2px_10px_rgba(20,40,30,0.06)]">
              <summary className="flex cursor-pointer list-none items-center gap-2 font-semibold"><CloudSun className="size-5 text-agua" aria-hidden /> Clima y pico y placa</summary>
              <div className="mt-3"><PanelClima lat={base.lat} lng={base.lng} fecha={fecha} picoPlaca={picoPlaca} /></div>
            </details>
          </div>

          {/* Paso 2: paradas (tocar para quitar o poner) */}
          <div className="flex min-w-0 flex-col gap-2 lg:order-1">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-bold">Paradas <span className="text-texto-2">({elegidas.length})</span></h2>
              <Boton variante="secundario" icono={<Plus className="size-5" />} onClick={() => setBuscar("")}>Cliente</Boton>
            </div>
            <ol className="flex flex-col gap-2">
              {elegidas.map((p, i) => (
                <li key={p.id} className="flex items-center gap-2 rounded-[16px] border border-borde bg-superficie p-2">
                  <button type="button" onClick={() => alternar(p.id)} className="flex min-w-0 flex-1 items-center gap-2 text-left" aria-label={`Quitar ${p.cliente} de la ruta`}>
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primario font-bold text-sobre-primario">{i + 1}</span>
                    <span className="min-w-0">
                      <b className="block truncate">{p.cliente}</b>
                      <span className="block truncate text-sm text-texto-2">{horaDeMinutos(resumen.llegadas[i] ?? 0)} · {p.barrio}{p.estado === "NUEVA" ? " · pedido nuevo" : ""}</span>
                    </span>
                  </button>
                  <div className="flex shrink-0">
                    <button type="button" aria-label={`Subir ${p.cliente}`} onClick={() => mover(p.id, -1)} disabled={i === 0} className="flex size-10 items-center justify-center rounded-full hover:bg-fondo disabled:opacity-30"><ArrowUp className="size-5" /></button>
                    <button type="button" aria-label={`Bajar ${p.cliente}`} onClick={() => mover(p.id, 1)} disabled={i === elegidas.length - 1} className="flex size-10 items-center justify-center rounded-full hover:bg-fondo disabled:opacity-30"><ArrowDown className="size-5" /></button>
                  </div>
                </li>
              ))}
            </ol>
            {pendientes.filter((p) => !sel.includes(p.id)).length > 0 && (
              <>
                <p className="mt-1 text-sm font-semibold text-texto-2">Fuera de la ruta · toca para agregar</p>
                <ul className="flex flex-col gap-2">
                  {pendientes.filter((p) => !sel.includes(p.id)).map((p) => (
                    <li key={p.id}>
                      <button type="button" onClick={() => alternar(p.id)} className="flex w-full items-center gap-2 rounded-[16px] border border-dashed border-borde bg-superficie/60 p-2 text-left">
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-fondo text-texto-2"><Plus className="size-5" aria-hidden /></span>
                        <span className="min-w-0"><b className="block truncate">{p.cliente}</b><span className="text-sm text-texto-2">{p.barrio}{p.operarioId && p.operarioId !== operarioId ? " · de otro conductor" : ""}</span></span>
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {nuevas.filter((p) => !sel.includes(p.id)).length > 0 && (
              <details className="rounded-[16px] border border-[#f3dca6] bg-acento-suave p-3">
                <summary className="flex cursor-pointer list-none items-center gap-2 font-semibold text-[#7a5200]"><Inbox className="size-5" aria-hidden /> Pedidos sin programar ({nuevas.filter((p) => !sel.includes(p.id)).length})</summary>
                <ul className="mt-2 flex flex-col gap-2">
                  {nuevas.filter((p) => !sel.includes(p.id)).map((p) => (
                    <li key={p.id}>
                      <button type="button" onClick={() => alternar(p.id)} className="flex w-full items-center gap-2 rounded-[12px] bg-superficie p-2 text-left">
                        <Plus className="size-5 shrink-0 text-primario" aria-hidden /><span className="min-w-0 truncate"><b>{p.cliente}</b> · {p.barrio}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </details>
            )}
            {hechas.length > 0 && <p className="flex items-center gap-1.5 text-sm text-texto-2"><Check className="size-4 text-exito" aria-hidden /> {hechas.length} ya recolectadas hoy</p>}
            {tramos.length > 0 && (
              <p className="flex flex-wrap gap-x-3 text-sm">
                {tramos.map((t, i) => <a key={i} href={t} target="_blank" rel="noopener noreferrer" className="font-semibold text-primario-oscuro underline">Ver en Google Maps{tramos.length > 1 ? ` (${i + 1}/${tramos.length})` : ""}</a>)}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Paso 3: enviar (fijo abajo en el celular) */}
      {paradas.length > 0 && (
        <div className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+68px)] z-[850] px-3 pb-2 md:static md:px-0 md:pb-0">
          <Boton tamano="xl" ancho cargando={cargando} textoCargando="Enviando..." disabled={!elegidas.length || !operarioId || !vehiculoId} icono={<Send className="size-6" />} onClick={enviar}
            className="shadow-[0_6px_18px_rgba(20,60,40,0.3)]">
            {!elegidas.length ? "Toca las paradas para armar la ruta" : !vehiculoId ? "Falta elegir el vehículo" : <>Enviar ruta a {op?.nombre.split(" ")[0] ?? "conductor"} · {elegidas.length} paradas</>}
          </Boton>
          {enviadaA !== null && enviadaA === operarioId && (
            <div className="animar-subir mt-2 flex items-center gap-2 rounded-full bg-superficie p-1.5 pl-4 shadow-[0_6px_18px_rgba(20,60,40,0.2)]">
              <span className="min-w-0 flex-1 truncate text-sm font-semibold">✅ Ya la tiene {op?.nombre.split(" ")[0]}</span>
              {fecha === hoy && <Link href={`/ruta?conductor=${enviadaA}`} className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-info px-4 font-bold text-white">
                <Eye className="size-5" aria-hidden /> Ver ruta
              </Link>}
            </div>
          )}
        </div>
      )}

      <Modal abierto={buscar !== null} onCerrar={() => setBuscar(null)} titulo="Agregar cliente a la ruta">
        <label className="relative mb-3 block">
          <span className="sr-only">Buscar cliente</span>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-texto-2" aria-hidden />
          <input autoFocus value={buscar ?? ""} onChange={(e) => setBuscar(e.target.value)} placeholder="Nombre o barrio" className="min-h-12 w-full rounded-full border border-borde bg-fondo pr-3 pl-10" />
        </label>
        <ul className="flex flex-col gap-1">
          {filtrados.map((c) => {
            const ya = paradas.some((p) => p.cliente === c.nombre && sel.includes(p.id));
            return (
              <li key={c.id}>
                <button type="button" disabled={ya || agregar.cargando} className="flex min-h-12 w-full items-center gap-3 rounded-[12px] px-2 text-left hover:bg-fondo disabled:opacity-50"
                  onClick={async () => {
                    const r = await agregar.ejecutar({ clienteId: c.id, fecha, operarioId, vehiculoId: vehiculoId ?? null });
                    if (r?.ok && r.datos) {
                      setSel((s) => [...s, r.datos!.id]);
                      setOrdenManual(null);
                      setBuscar(null);
                      router.refresh();
                    }
                  }}>
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primario-suave text-primario">{ya ? <Check className="size-5" /> : <Plus className="size-5" />}</span>
                  <span className="min-w-0"><b className="block truncate">{c.nombre}</b><span className="text-sm text-texto-2">{c.barrio}</span></span>
                </button>
              </li>
            );
          })}
          {filtrados.length === 0 && <li className="p-3 text-center text-texto-2">No hay clientes con ese nombre.</li>}
        </ul>
      </Modal>
    </div>
  );
}
