"use client";
import "leaflet/dist/leaflet.css";
import "leaflet.markercluster/dist/MarkerCluster.css";
import "leaflet.markercluster/dist/MarkerCluster.Default.css";
import L from "leaflet";
import "leaflet.markercluster";
import { useEffect, useMemo, useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MapContainer, Marker, Polyline, TileLayer, useMap, useMapEvents } from "react-leaflet";
import { Factory, Home, Recycle, Truck } from "lucide-react";
import { ICONOS } from "../ui/MaterialIcono";
import { useConductores, estadoSenal } from "./useConductores";

export interface PuntoMapa {
  id: string | number;
  lat: number;
  lng: number;
  color: string;
  icono?: string; // clave de ícono de material, "base" o "comprador"
  numero?: number;
  titulo: string;
  html?: string; // contenido de la tarjeta al tocar el punto
  hecho?: boolean;
}

function iconoDe(p: PuntoMapa): L.DivIcon {
  const I = p.icono === "base" ? Home : p.icono === "comprador" ? Factory : (p.icono && ICONOS[p.icono]) || Recycle;
  const interior = p.numero !== undefined
    ? `<span style="font-weight:700;font-size:15px;color:${p.hecho ? "#1F2A24" : "#fff"}">${p.hecho ? "✓" : p.numero}</span>`
    : renderToStaticMarkup(<I size={18} color="#fff" strokeWidth={2.4} />);
  const fondo = p.hecho ? "#E3F5EA" : p.color;
  const forma = p.icono === "comprador" ? "border-radius:8px" : "border-radius:50%";
  return L.divIcon({
    className: "marcador-eg",
    html: `<div style="width:34px;height:34px;${forma};background:${fondo};border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center">${interior}</div>`,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
    popupAnchor: [0, -16],
  });
}

function Ajustar({ puntos, linea }: { puntos: PuntoMapa[]; linea?: [number, number][] }) {
  const map = useMap();
  const clave = puntos.map((p) => `${p.lat},${p.lng}`).join("|") + (linea?.length ?? 0);
  useEffect(() => {
    // Los compradores lejanos (otras ciudades) no cuentan para el zoom inicial.
    const cercanos = puntos.some((p) => p.icono !== "comprador") ? puntos.filter((p) => p.icono !== "comprador") : puntos;
    const todos: [number, number][] = [...cercanos.map((p) => [p.lat, p.lng] as [number, number]), ...(linea ?? [])];
    if (todos.length > 1) map.fitBounds(L.latLngBounds(todos), { padding: [30, 30], maxZoom: 15, animate: false });
    else if (todos.length === 1) map.setView(todos[0], 15, { animate: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave]);
  return null;
}

function Agrupados({ puntos, agrupar }: { puntos: PuntoMapa[]; agrupar: boolean }) {
  const map = useMap();
  useEffect(() => {
    const capa = agrupar ? L.markerClusterGroup({ showCoverageOnHover: false, maxClusterRadius: 45 }) : L.layerGroup();
    for (const p of puntos) {
      const m = L.marker([p.lat, p.lng], { icon: iconoDe(p), title: p.titulo, alt: p.titulo, keyboard: true });
      if (p.html) m.bindPopup(p.html, { maxWidth: 280 });
      capa.addLayer(m);
    }
    map.addLayer(capa);
    return () => {
      map.removeLayer(capa);
    };
  }, [map, puntos, agrupar]);
  return null;
}

/** Ícono del vehículo: camión verde con anillo que late si la señal está en vivo. */
export function iconoVehiculo(nombre: string, enVivo: boolean): L.DivIcon {
  const camion = renderToStaticMarkup(<Truck size={20} color="#fff" strokeWidth={2.4} />);
  const pulso = enVivo ? `<span class="latido" style="position:absolute;inset:0;border-radius:50%;background:#1e9e5a"></span>` : "";
  return L.divIcon({
    className: "marcador-eg",
    html: `<div style="position:relative;width:42px;height:42px">${pulso}<div style="position:relative;width:42px;height:42px;border-radius:50%;background:${enVivo ? "#145C39" : "#7b867f"};border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.4);display:flex;align-items:center;justify-content:center">${camion}</div>` +
      `<span style="position:absolute;top:44px;left:50%;transform:translateX(-50%);white-space:nowrap;background:#fff;border-radius:999px;padding:1px 8px;font-size:12px;font-weight:700;box-shadow:0 1px 3px rgba(0,0,0,.3)">${nombre.replace(/[<>&"]/g, "")}</span></div>`,
    iconSize: [42, 42],
    iconAnchor: [21, 21],
  });
}

function CapaConductores() {
  const conductores = useConductores();
  return (
    <>
      {(conductores ?? []).filter((c) => c.lat !== null && c.lng !== null && c.hace !== null && c.hace < 12 * 3600).map((c) => {
        const s = estadoSenal(c.hace);
        return <Marker key={c.id} position={[c.lat!, c.lng!]} icon={iconoVehiculo(c.nombre.split(" ")[0], s.enVivo)} zIndexOffset={1000} title={`${c.nombre} · ${s.texto}`} />;
      })}
    </>
  );
}

function AvisoTeselas({ onError }: { onError: () => void }) {
  useMapEvents({ tileerror: onError } as L.LeafletEventHandlerFnMap);
  return null;
}

function SinConexion() {
  return (
    <div className="absolute inset-0 z-[500] flex items-center justify-center bg-fondo/90 p-6 text-center font-semibold text-texto-2">
      Sin conexión. El mapa se mostrará cuando vuelva el internet.
    </div>
  );
}

export function MapaGeneral({ puntos, centro, alto = 420, agrupar = false, linea, ajustar = true, conductores = false }: { puntos: PuntoMapa[]; centro: [number, number]; alto?: number | string; agrupar?: boolean; linea?: [number, number][]; ajustar?: boolean; conductores?: boolean }) {
  const [errores, setErrores] = useState(0);
  const [enLinea, setEnLinea] = useState(true);
  useEffect(() => {
    setEnLinea(navigator.onLine);
    const on = () => { setEnLinea(true); setErrores(0); };
    const off = () => setEnLinea(false);
    addEventListener("online", on);
    addEventListener("offline", off);
    return () => { removeEventListener("online", on); removeEventListener("offline", off); };
  }, []);
  const estables = useMemo(() => puntos, [puntos]);
  return (
    <div className="relative z-0 overflow-hidden rounded-[18px] border border-borde" style={{ height: alto }}>
      <MapContainer center={centro} zoom={13} style={{ height: "100%", width: "100%" }} scrollWheelZoom>
        <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <AvisoTeselas onError={() => setErrores((e) => e + 1)} />
        <Agrupados puntos={estables} agrupar={agrupar} />
        {linea && linea.length > 1 && <Polyline positions={linea} pathOptions={{ color: "#1B7A4B", weight: 5, opacity: 0.8 }} />}
        {ajustar && <Ajustar puntos={estables} linea={linea} />}
        {conductores && <CapaConductores />}
      </MapContainer>
      {(!enLinea || errores > 8) && <SinConexion />}
    </div>
  );
}

function Clic({ onClic }: { onClic: (lat: number, lng: number) => void }) {
  useMapEvents({ click: (e) => onClic(e.latlng.lat, e.latlng.lng) });
  return null;
}

function Centrar({ lat, lng }: { lat: number; lng: number }) {
  const map = useMap();
  useEffect(() => {
    map.setView([lat, lng], Math.max(map.getZoom(), 15));
  }, [map, lat, lng]);
  return null;
}

/** Mapa para elegir un punto: se toca el mapa o se arrastra el pin. */
export function MapaSelector({ lat, lng, onCambio, alto = 280, color = "#1B7A4B" }: { lat: number; lng: number; onCambio: (lat: number, lng: number) => void; alto?: number; color?: string }) {
  const icono = useMemo(() => iconoDe({ id: "sel", lat, lng, color, icono: "base", titulo: "" }), [color, lat, lng]);
  const [enLinea, setEnLinea] = useState(true);
  useEffect(() => setEnLinea(navigator.onLine), []);
  return (
    <div className="relative overflow-hidden rounded-[12px] border border-borde" style={{ height: alto }}>
      <MapContainer center={[lat, lng]} zoom={15} style={{ height: "100%", width: "100%" }}>
        <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <Centrar lat={lat} lng={lng} />
        <Clic onClic={onCambio} />
        <Marker
          position={[lat, lng]}
          icon={icono}
          draggable
          eventHandlers={{ dragend: (e) => { const p = (e.target as L.Marker).getLatLng(); onCambio(p.lat, p.lng); } }}
        />
      </MapContainer>
      {!enLinea && <SinConexion />}
    </div>
  );
}
