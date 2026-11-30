"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import clsx from "clsx";
import {
  X, Check, Phone, MessageCircle, Navigation, LocateFixed, Volume2, VolumeX, ArrowUp, CornerUpLeft, CornerUpRight, ArrowUpLeft, ArrowUpRight, RotateCcw, RefreshCw, Flag, MapPin,
  ChevronUp, ChevronDown, CircleCheck, TriangleAlert, Loader2, Eye, List, House,
} from "lucide-react";
import { useConductores, estadoSenal } from "../mapa/useConductores";
import { useRouter } from "next/navigation";
import { Boton } from "../ui/Boton";
import { useAccion } from "../ui/ganchos";
import { terminarMiRuta } from "@/lib/acciones/transporte";
import { instruccion, iconoGiro, textoDistancia, textoMinutos, metros, distanciaALinea, type PasoOsrm, type IconoGiro } from "@/lib/navegacion";
import { enlacesGoogleMaps, enlaceWaze } from "@/lib/servicios/ruta";
import { enlaceWhatsApp } from "@/lib/servicios/mensajes";

const MapaNavegacion = dynamic(() => import("../mapa/MapaNavegacion").then((m) => m.MapaNavegacion), {
  ssr: false,
  loading: () => <div className="flex h-full items-center justify-center bg-fondo text-texto-2">Cargando mapa...</div>,
});

export interface ParadaRuta {
  id: number;
  cliente: string;
  direccion: string;
  barrio: string;
  referencias: string;
  whatsapp: string;
  lat: number;
  lng: number;
  materiales: string;
}

interface Posicion {
  lat: number;
  lng: number;
  rumbo: number | null;
  velocidad: number | null; // km/h
  precision: number;
}

interface RutaCalculada {
  linea: [number, number][];
  pasos: (PasoOsrm & { tramo: number })[];
  tramos: { distance: number; duration: number }[];
  creadaEn: number;
}

const ICONO_GIRO: Record<IconoGiro, typeof ArrowUp> = {
  izquierda: CornerUpLeft,
  derecha: CornerUpRight,
  "leve-izquierda": ArrowUpLeft,
  "leve-derecha": ArrowUpRight,
  derecho: ArrowUp,
  retorno: RotateCcw,
  glorieta: RefreshCw,
  llegada: Flag,
  salida: ArrowUp,
};

function hablar(texto: string) {
  try {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(texto);
    u.lang = "es-CO";
    u.rate = 1;
    window.speechSynthesis.speak(u);
  } catch {
    /* sin voz */
  }
}

/**
 * Navegación en vivo para el conductor, como Waze o Google Maps:
 * sigue el GPS, dibuja la ruta por calles hasta todas las paradas, dice el siguiente giro
 * y reporta la ubicación al administrador.
 */
export function NavegacionEnVivo({ paradas, hechas, total, base, volverBase, terminada = false, vista = null }: {
  paradas: ParadaRuta[];
  hechas: number;
  total: number;
  base: { lat: number; lng: number };
  volverBase: boolean;
  /** El conductor ya marcó "Terminar ruta" hoy. Mientras no, al cerrar la última parada sigue el regreso a la base. */
  terminada?: boolean;
  /** El administrador viendo la ruta de un conductor: no usa su propio GPS, sigue el del conductor. */
  vista?: { id: number; nombre: string; ubicacion: { lat: number; lng: number; minutos: number } | null } | null;
}) {
  const desdeServidor = vista?.ubicacion ?? null;
  const [pos, setPos] = useState<Posicion | null>(() =>
    vista ? { lat: desdeServidor?.lat ?? base.lat, lng: desdeServidor?.lng ?? base.lng, rumbo: null, velocidad: null, precision: desdeServidor ? 20 : 9999 } : null);
  const [senal, setSenal] = useState<string>(() => (desdeServidor ? estadoSenal(desdeServidor.minutos * 60).texto : "Sin señal: desde la base"));
  // Tarjeta de la parada: grande o mínima (para ver más mapa mientras maneja). Se recuerda en el celular.
  const [mini, setMini] = useState(false);
  const [sinGps, setSinGps] = useState(false);
  const [errorGps, setErrorGps] = useState<string | null>(null);
  const [ruta, setRuta] = useState<RutaCalculada | null>(null);
  const [calculando, setCalculando] = useState(false);
  const [paso, setPaso] = useState(1);
  const [seguir, setSeguir] = useState(true);
  const [voz, setVoz] = useState(true);
  const [verLista, setVerLista] = useState(false);
  const [primeraId, setPrimeraId] = useState<number | null>(null);
  const ultimoEnvio = useRef(0);
  const ultimoCalculo = useRef(0);
  const dicho = useRef<string>("");

  // El conductor puede elegir ir primero a otra parada (por ejemplo, si un cliente no está).
  const orden = useMemo(() => {
    if (!primeraId) return paradas;
    const p = paradas.find((x) => x.id === primeraId);
    return p ? [p, ...paradas.filter((x) => x.id !== primeraId)] : paradas;
  }, [paradas, primeraId]);
  const actual = orden[0] ?? null;
  // Todas las paradas cerradas pero la ruta no se ha terminado: el mapa sigue con el regreso a la base.
  const regreso = !actual && total > 0 && !terminada;
  const meta = actual ?? (regreso ? { id: -1, cliente: "la base", lat: base.lat, lng: base.lng } : null);
  const router = useRouter();
  const terminar = useAccion(terminarMiRuta);

  useEffect(() => {
    setVoz(!vista && localStorage.getItem("eg-voz") !== "0");
    setMini(localStorage.getItem("eg-tarjeta-mini") === "1");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cambiarMini = (v: boolean) => {
    setMini(v);
    if (v) setVerLista(false);
    localStorage.setItem("eg-tarjeta-mini", v ? "1" : "0");
  };

  // Administrador: seguir la ubicación que envía el celular del conductor (cada 15 s).
  const enVivo = useConductores(15, !!vista);
  useEffect(() => {
    if (!vista || !enVivo) return;
    const c = enVivo.find((x) => x.id === vista.id);
    if (!c) return;
    if (c.lat !== null && c.lng !== null) {
      setSenal(estadoSenal(c.hace).texto);
      const lat = c.lat, lng = c.lng;
      setPos((ant) => (ant && ant.lat === lat && ant.lng === lng ? ant : { lat, lng, rumbo: c.rumbo ?? ant?.rumbo ?? null, velocidad: c.velocidad ?? null, precision: 20 }));
    }
  }, [enVivo, vista]);

  // Sin GPS a los 10 s (por ejemplo en un computador): ofrecer ver la ruta desde la base.
  useEffect(() => {
    if (vista || pos) return;
    const t = setTimeout(() => setSinGps(true), 10_000);
    return () => clearTimeout(t);
  }, [vista, pos]);

  // GPS: seguir la posición y reportarla al servidor cada 10 s.
  useEffect(() => {
    if (vista) return;
    if (!("geolocation" in navigator)) {
      setErrorGps("Este celular no tiene GPS disponible.");
      return;
    }
    const id = navigator.geolocation.watchPosition(
      (p) => {
        const nueva: Posicion = {
          lat: p.coords.latitude,
          lng: p.coords.longitude,
          rumbo: p.coords.heading !== null && !Number.isNaN(p.coords.heading) && (p.coords.speed ?? 0) > 0.8 ? p.coords.heading : null,
          velocidad: p.coords.speed !== null ? p.coords.speed * 3.6 : null,
          precision: p.coords.accuracy,
        };
        setPos((ant) => ({ ...nueva, rumbo: nueva.rumbo ?? ant?.rumbo ?? null }));
        setErrorGps(null);
        if (Date.now() - ultimoEnvio.current > 10_000) {
          ultimoEnvio.current = Date.now();
          void fetch("/api/ubicacion", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(nueva), keepalive: true }).catch(() => {});
        }
      },
      (e) => setErrorGps(e.code === e.PERMISSION_DENIED ? "Permite la ubicación para navegar y que la oficina vea dónde vas." : "Buscando señal de GPS..."),
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 20000 },
    );
    return () => navigator.geolocation.clearWatch(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Mantener la pantalla encendida mientras navega.
  useEffect(() => {
    if (vista) return;
    let candado: { release: () => Promise<void> } | null = null;
    const pedir = async () => {
      try {
        candado = await (navigator as unknown as { wakeLock?: { request: (t: string) => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request("screen") ?? null;
      } catch {
        /* no soportado */
      }
    };
    void pedir();
    const vis = () => document.visibilityState === "visible" && void pedir();
    document.addEventListener("visibilitychange", vis);
    return () => {
      document.removeEventListener("visibilitychange", vis);
      void candado?.release().catch(() => {});
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const destinos = useMemo(() => [...orden, ...(volverBase || regreso ? [{ ...base, id: -1 }] : [])], [orden, volverBase, regreso, base]);
  const claveDestinos = destinos.map((d) => d.id).join(",");

  const calcular = useCallback(async (desde: Posicion) => {
    if (!destinos.length) return;
    ultimoCalculo.current = Date.now();
    setCalculando(true);
    try {
      const pts = [desde, ...destinos].map((p) => `${p.lng.toFixed(6)},${p.lat.toFixed(6)}`).join(";");
      const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${pts}?overview=full&geometries=geojson&steps=true`);
      const j = await r.json();
      const rt = j.routes?.[0];
      if (!rt) throw new Error("sin ruta");
      setRuta({
        linea: rt.geometry.coordinates.map(([lng, lat]: [number, number]) => [lat, lng]),
        pasos: rt.legs.flatMap((leg: { steps: PasoOsrm[] }, tramo: number) => leg.steps.map((s) => ({ ...s, tramo }))),
        tramos: rt.legs.map((l: { distance: number; duration: number }) => ({ distance: l.distance, duration: l.duration })),
        creadaEn: Date.now(),
      });
      setPaso(1);
    } catch {
      // Sin internet o sin servicio: línea recta a las paradas.
      setRuta({ linea: [[desde.lat, desde.lng], ...destinos.map((d) => [d.lat, d.lng] as [number, number])], pasos: [], tramos: [], creadaEn: Date.now() });
    } finally {
      setCalculando(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [claveDestinos]);

  // Primera ruta apenas haya GPS, y de nuevo si cambian las paradas.
  const hayPos = !!pos;
  useEffect(() => {
    if (pos) void calcular(pos);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hayPos, claveDestinos]);

  // Avanzar de paso al pasar cada giro, y recalcular si se desvía de la ruta.
  useEffect(() => {
    if (!pos || !ruta) return;
    const pasos = ruta.pasos;
    let i = paso;
    while (i < pasos.length - 1 && metros(pos, { lat: pasos[i].maneuver.location[1], lng: pasos[i].maneuver.location[0] }) < 30) i++;
    if (i !== paso) setPaso(i);
    const fuera = distanciaALinea(pos, ruta.linea);
    if (fuera > 70 && pos.precision < 50 && Date.now() - ultimoCalculo.current > 15_000) void calcular(pos);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pos]);

  const pasoActual = ruta?.pasos[paso] ?? null;
  const distGiro = pos && pasoActual ? metros(pos, { lat: pasoActual.maneuver.location[1], lng: pasoActual.maneuver.location[0] }) : null;
  const enTramo = (pasoActual?.tramo ?? 0) === 0;
  const restante = useMemo(() => {
    if (!ruta || !pos || !meta) return null;
    if (!ruta.pasos.length) return { m: metros(pos, meta) * 1.3, s: (metros(pos, meta) * 1.3) / 7 };
    if (!enTramo) return { m: 0, s: 0 };
    const resto = ruta.pasos.filter((p, i) => p.tramo === 0 && i >= paso);
    return { m: (distGiro ?? 0) + resto.reduce((a, p) => a + p.distance, 0), s: resto.reduce((a, p) => a + p.duration, 0) + (distGiro ?? 0) / 8 };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ruta, pos, meta?.id, paso, distGiro, enTramo]);
  const llegando = !!(pos && meta && metros(pos, meta) < 60);

  // Voz: anuncia el próximo giro una vez lejos y otra vez cuando está cerca.
  useEffect(() => {
    if (!voz || !pasoActual || distGiro === null) return;
    const texto = instruccion(pasoActual);
    const lejos = `${paso}-lejos`;
    const cerca = `${paso}-cerca`;
    if (distGiro < 70 && dicho.current !== cerca) {
      dicho.current = cerca;
      hablar(texto);
    } else if (distGiro >= 70 && dicho.current !== lejos && dicho.current !== cerca) {
      dicho.current = lejos;
      hablar(`En ${textoDistancia(distGiro).replace("m", "metros").replace("km", "kilómetros")}, ${texto.charAt(0).toLowerCase()}${texto.slice(1)}`);
    }
  }, [voz, paso, pasoActual, distGiro]);

  // Al llegar, la tarjeta se abre sola para tener a mano "Recolectado".
  useEffect(() => {
    if (llegando && meta) {
      setMini(false);
      if (vista) return;
      navigator.vibrate?.([300, 120, 300]);
      if (voz) hablar(`Llegaste a ${meta.cliente}`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [llegando, meta?.id]);

  const cambiarVoz = () => {
    setVoz((v) => {
      localStorage.setItem("eg-voz", v ? "0" : "1");
      if (v) window.speechSynthesis?.cancel();
      return !v;
    });
  };

  const IconoPaso = pasoActual ? ICONO_GIRO[iconoGiro(pasoActual)] : Navigation;
  const googleMaps = enlacesGoogleMaps(null, orden);
  const salir = vista ? "/mapa?vista=rutas" : "/inicio";

  const terminarRuta = async () => {
    if (!llegando && !window.confirm("Todavía no llegas a la base. ¿Terminar la ruta de todas formas?")) return;
    const r = await terminar.ejecutar();
    if (r?.ok) router.refresh();
  };

  // ---------- Ruta terminada o sin ruta ----------
  if (!meta) {
    return (
      <div className="fixed inset-0 z-[950] flex flex-col items-center justify-center gap-4 bg-fondo p-6 text-center">
        <CircleCheck className="size-20 text-exito" aria-hidden />
        <h1 className="text-2xl font-bold">{vista ? (total ? `${vista.nombre} terminó la ruta` : `${vista.nombre} no tiene ruta hoy`) : total ? "¡Terminaste la ruta!" : "Hoy no tienes ruta"}</h1>
        <p className="text-texto-2">{total ? `${hechas} de ${total} paradas cerradas.${vista ? "" : " Buen trabajo."}` : vista ? "Ármale una en Rutas → Armar ruta." : "Cuando la oficina te envíe una ruta, te llegará una notificación."}</p>
        <Link href={salir} className="flex min-h-14 items-center justify-center rounded-full bg-primario px-8 text-lg font-bold text-sobre-primario">{vista ? "Volver a rutas" : "Volver al inicio"}</Link>
      </div>
    );
  }

  const numeroActual = hechas + 1;

  return (
    <div className="fixed inset-0 z-[950] flex flex-col bg-fondo">
      {/* Mapa a pantalla completa */}
      <div className="absolute inset-0">
        <MapaNavegacion
          pos={pos ? [pos.lat, pos.lng] : null}
          rumbo={pos?.rumbo ?? null}
          linea={ruta?.linea ?? []}
          centro={[meta.lat, meta.lng]}
          seguir={seguir}
          onSoltar={() => setSeguir(false)}
          paradas={[
            ...orden.map((p, i) => ({ id: p.id, lat: p.lat, lng: p.lng, numero: numeroActual + i, actual: i === 0 })),
            ...(regreso ? [{ id: -1, lat: base.lat, lng: base.lng, numero: "🏠", actual: true }] : []),
          ]}
        />
      </div>

      {/* Siguiente giro */}
      <div className="relative z-[960] px-3 pt-[calc(env(safe-area-inset-top)+10px)]">
        <div className="flex items-stretch gap-2">
          <Link href={salir} aria-label="Salir de la navegación" className="flex size-14 shrink-0 items-center justify-center rounded-[18px] bg-superficie shadow-lg"><X className="size-7" /></Link>
          <div className="flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-[18px] bg-[#145C39] px-3 py-2 text-white shadow-lg" role="status" aria-live="polite">
            {sinGps && !pos ? (
              <button type="button" onClick={() => setPos({ lat: base.lat, lng: base.lng, rumbo: null, velocidad: null, precision: 9999 })} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                <House className="size-8 shrink-0" aria-hidden />
                <span className="min-w-0"><b className="block leading-tight">No llega el GPS</b><span className="block text-sm leading-tight underline">Ver la ruta desde la base</span></span>
              </button>
            ) : errorGps && !pos ? (
              <><TriangleAlert className="size-8 shrink-0" aria-hidden /><span className="text-sm font-semibold">{errorGps}</span></>
            ) : !pos || (calculando && !ruta) ? (
              <><Loader2 className="size-8 shrink-0 animate-spin" aria-hidden /><span className="font-semibold">{pos ? "Calculando la ruta..." : "Buscando tu ubicación..."}</span></>
            ) : llegando ? (
              <><MapPin className="size-9 shrink-0" aria-hidden /><span className="text-lg leading-tight font-bold">Llegaste a {meta.cliente}</span></>
            ) : pasoActual ? (
              <>
                <IconoPaso className="size-10 shrink-0" strokeWidth={2.6} aria-hidden />
                <span className="min-w-0">
                  <b className="block text-2xl leading-none">{textoDistancia(distGiro ?? 0)}</b>
                  <span className="block truncate text-base leading-tight">{instruccion(pasoActual)}</span>
                </span>
              </>
            ) : (
              <><Navigation className="size-8 shrink-0" aria-hidden /><span className="font-semibold">Sigue la línea azul hasta {regreso ? "la base" : `la parada ${numeroActual}`}</span></>
            )}
          </div>
        </div>
      </div>

      {vista && (
        <div className="relative z-[960] mt-2 flex justify-center px-3">
          <span className="flex max-w-full items-center gap-2 rounded-full bg-superficie px-4 py-2 text-sm font-semibold shadow-lg">
            <Eye className="size-4 shrink-0 text-info" aria-hidden />
            <span className="truncate">Ruta de {vista.nombre}</span>
            <span className={clsx("shrink-0 rounded-full px-2 py-0.5 text-xs", senal === "En vivo" ? "bg-exito text-white" : "bg-fondo text-texto-2")}>{senal}</span>
          </span>
        </div>
      )}

      {/* Botones flotantes */}
      <div className="relative z-[960] mt-auto flex flex-col items-end gap-2 px-3 pb-2">
        <button type="button" onClick={cambiarVoz} aria-label={voz ? "Silenciar voz" : "Activar voz"} className="flex size-12 items-center justify-center rounded-full bg-superficie shadow-lg">
          {voz ? <Volume2 className="size-6" /> : <VolumeX className="size-6 text-texto-2" />}
        </button>
        {!seguir && (
          <button type="button" onClick={() => setSeguir(true)} className="flex min-h-12 items-center gap-2 rounded-full bg-superficie px-4 font-bold text-info shadow-lg">
            <LocateFixed className="size-6" aria-hidden /> Centrar
          </button>
        )}
      </div>

      {/* Tarjeta: regreso a la base, o la parada actual (en celular abajo; en computador flota a la izquierda; se minimiza con la flecha). */}
      {regreso ? (
        <section className="animar-subir relative z-[960] rounded-t-[26px] bg-superficie px-4 pt-4 pb-[calc(env(safe-area-inset-bottom)+14px)] shadow-[0_-6px_24px_rgba(0,0,0,0.15)] md:absolute md:bottom-4 md:left-4 md:w-[400px] md:rounded-[26px] md:pb-4">
          <div className="flex items-center gap-3">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-exito text-white"><CircleCheck className="size-7" aria-hidden /></span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-texto-2 uppercase">{hechas} de {total} paradas listas{restante && !llegando ? ` · ${textoDistancia(restante.m)} · ${textoMinutos(restante.s)}` : ""}</p>
              <h1 className="text-xl leading-tight font-bold">{llegando ? "Llegaste a la base" : "Regreso a la base"}</h1>
            </div>
          </div>
          {vista ? (
            <p className="mt-3 text-sm text-texto-2">{vista.nombre} cerró todas las paradas. La ruta se termina cuando él la marque al llegar.</p>
          ) : (
            <Boton tamano="xl" ancho className="mt-3" variante={llegando ? "primario" : "secundario"} cargando={terminar.cargando} textoCargando="Terminando..." icono={<Flag className="size-6" />} onClick={terminarRuta}>
              Terminar ruta
            </Boton>
          )}
        </section>
      ) : (
      <section className="animar-subir relative z-[960] rounded-t-[26px] bg-superficie px-4 pt-1 pb-[calc(env(safe-area-inset-bottom)+14px)] shadow-[0_-6px_24px_rgba(0,0,0,0.15)] md:absolute md:bottom-4 md:left-4 md:w-[400px] md:rounded-[26px] md:pb-4">
        <button type="button" onClick={() => cambiarMini(!mini)} className="mx-auto flex h-8 w-full items-center justify-center" aria-label={mini ? "Mostrar la parada" : "Ocultar la parada"} aria-expanded={!mini}>
          <span className="flex items-center rounded-full bg-fondo px-5 py-0.5 text-texto-2">
            {mini ? <ChevronUp className="size-6" /> : <ChevronDown className="size-6" />}
          </span>
        </button>
        {mini ? (
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => cambiarMini(false)} className="flex min-w-0 flex-1 items-center gap-3 text-left" aria-label={`Parada ${numeroActual}: ${actual.cliente}. Mostrar detalles`}>
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-acento text-lg font-extrabold text-white">{numeroActual}</span>
              <span className="min-w-0">
                <b className="block truncate text-lg leading-tight">{actual.cliente}</b>
                <span className="block truncate text-sm text-texto-2">
                  {restante && enTramo && !llegando ? `${textoDistancia(restante.m)} · ${textoMinutos(restante.s)}` : `Parada ${numeroActual} de ${total}`}
                </span>
              </span>
            </button>
            <Link href={`/recolecciones/${actual.id}/recolectar`} aria-label="Recolectado" className={clsx("flex size-12 shrink-0 items-center justify-center rounded-full text-sobre-primario shadow-sm", llegando ? "bg-exito" : "bg-primario")}>
              <Check className="size-6" aria-hidden />
            </Link>
          </div>
        ) : (
          <>
            <div className="flex items-start gap-3">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-acento text-xl font-extrabold text-white">{numeroActual}</span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-texto-2 uppercase">Parada {numeroActual} de {total}{restante && enTramo && !llegando ? ` · ${textoDistancia(restante.m)} · ${textoMinutos(restante.s)}` : ""}</p>
                <h1 className="truncate text-xl leading-tight font-bold">{actual.cliente}</h1>
                <p className="truncate text-sm text-texto-2">{actual.direccion} · {actual.barrio}</p>
                {actual.referencias && <p className="truncate text-sm text-texto-2">📍 {actual.referencias}</p>}
                <p className="truncate text-sm">{actual.materiales}</p>
              </div>
              {orden.length > 1 && (
                <button type="button" onClick={() => setVerLista((v) => !v)} aria-label={verLista ? "Ocultar paradas" : "Ver todas las paradas"} aria-expanded={verLista}
                  className={clsx("flex size-11 shrink-0 items-center justify-center rounded-full", verLista ? "bg-primario text-sobre-primario" : "bg-fondo")}>
                  <List className="size-6" aria-hidden />
                </button>
              )}
            </div>
            <div className="mt-3 grid grid-cols-4 gap-2">
              <a href={`tel:${actual.whatsapp}`} className="flex flex-col items-center gap-0.5 text-xs font-semibold" aria-label={`Llamar a ${actual.cliente}`}>
                <span className="flex size-12 items-center justify-center rounded-full bg-fondo"><Phone className="size-6" aria-hidden /></span>Llamar
              </a>
              <a href={enlaceWhatsApp(actual.whatsapp)} target="_blank" rel="noopener noreferrer" className="flex flex-col items-center gap-0.5 text-xs font-semibold">
                <span className="flex size-12 items-center justify-center rounded-full bg-[#1DA851] text-white"><MessageCircle className="size-6" aria-hidden /></span>WhatsApp
              </a>
              <a href={enlaceWaze(actual)} target="_blank" rel="noopener noreferrer" className="flex flex-col items-center gap-0.5 text-xs font-semibold">
                <span className="flex size-12 items-center justify-center rounded-full bg-[#33ccff] text-white"><Navigation className="size-6" aria-hidden /></span>Waze
              </a>
              <a href={googleMaps[0]} target="_blank" rel="noopener noreferrer" className="flex flex-col items-center gap-0.5 text-xs font-semibold">
                <span className="flex size-12 items-center justify-center rounded-full bg-info-suave text-info"><MapPin className="size-6" aria-hidden /></span>G. Maps
              </a>
            </div>
            <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
              <Link href={`/recolecciones/${actual.id}/recolectar`} className={clsx("flex min-h-14 items-center justify-center gap-2 rounded-full text-lg font-bold text-sobre-primario shadow-sm", llegando ? "bg-exito" : "bg-primario")}>
                <Check className="size-6" aria-hidden /> Recolectado
              </Link>
              <Link href={`/recolecciones/${actual.id}/no-se-pudo`} className="flex min-h-14 items-center justify-center gap-1.5 rounded-full border border-borde px-5 font-bold" aria-label="No se pudo recoger">
                <X className="size-6" aria-hidden /> No
              </Link>
            </div>
            {verLista && (
              <ol className="mt-3 flex max-h-[38dvh] flex-col gap-1 overflow-y-auto border-t border-borde pt-2">
                {orden.map((p, i) => (
                  <li key={p.id}>
                    <button type="button" onClick={() => { setPrimeraId(p.id); setVerLista(false); setSeguir(true); }} disabled={i === 0}
                      className="flex min-h-12 w-full items-center gap-3 rounded-[12px] px-2 text-left hover:bg-fondo disabled:bg-acento-suave">
                      <span className={clsx("flex size-8 shrink-0 items-center justify-center rounded-full font-bold text-white", i === 0 ? "bg-acento" : "bg-primario")}>{numeroActual + i}</span>
                      <span className="min-w-0 flex-1"><b className="block truncate">{p.cliente}</b><span className="block truncate text-sm text-texto-2">{p.barrio}</span></span>
                      {i > 0 && <span className="shrink-0 text-xs font-semibold text-primario">Ir primero</span>}
                    </button>
                  </li>
                ))}
              </ol>
            )}
          </>
        )}
      </section>
      )}
    </div>
  );
}
