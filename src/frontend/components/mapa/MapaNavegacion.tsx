"use client";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useMemo } from "react";
import { MapContainer, Marker, Polyline, TileLayer, useMap, useMapEvents } from "react-leaflet";

export interface ParadaNav {
  id: number;
  lat: number;
  lng: number;
  numero: number | string; // "🏠" para la base
  actual: boolean;
}

function iconoParada(p: ParadaNav) {
  const t = p.actual ? 40 : 30;
  return L.divIcon({
    className: "marcador-eg",
    html: `<div style="width:${t}px;height:${t}px;border-radius:50%;background:${p.actual ? "#E8A317" : "#1B7A4B"};border:3px solid #fff;box-shadow:0 1px 5px rgba(0,0,0,.4);display:flex;align-items:center;justify-content:center;color:#fff;font-weight:800;font-size:${p.actual ? 18 : 14}px">${p.numero}</div>`,
    iconSize: [t, t],
    iconAnchor: [t / 2, t / 2],
  });
}

/** Flecha azul del vehículo, girada según el rumbo. */
function iconoYo(rumbo: number | null) {
  const flecha = rumbo === null
    ? `<div style="width:22px;height:22px;border-radius:50%;background:#2f6fdb;border:4px solid #fff;box-shadow:0 0 0 6px rgba(47,111,219,.25)"></div>`
    : `<svg width="44" height="44" viewBox="0 0 44 44" style="transform:rotate(${rumbo}deg)"><circle cx="22" cy="22" r="20" fill="rgba(47,111,219,.18)"/><path d="M22 6 L34 34 L22 27 L10 34 Z" fill="#2f6fdb" stroke="#fff" stroke-width="3" stroke-linejoin="round"/></svg>`;
  return L.divIcon({ className: "marcador-eg", html: flecha, iconSize: [44, 44], iconAnchor: [22, 22] });
}

function Seguir({ pos, seguir, onSoltar }: { pos: [number, number] | null; seguir: boolean; onSoltar: () => void }) {
  const map = useMap();
  useMapEvents({ dragstart: onSoltar });
  useEffect(() => {
    // Sin animación: Leaflet falla si la pantalla se cierra a mitad de un desplazamiento animado.
    if (pos && seguir) map.setView(pos, Math.max(map.getZoom(), 16), { animate: false });
  }, [map, pos, seguir]);
  return null;
}

function Encuadrar({ puntos, activo }: { puntos: [number, number][]; activo: boolean }) {
  const map = useMap();
  const clave = puntos.map((p) => p.join(",")).join("|");
  useEffect(() => {
    if (!activo || puntos.length === 0) return;
    if (puntos.length === 1) map.setView(puntos[0], 15, { animate: false });
    else map.fitBounds(L.latLngBounds(puntos), { padding: [40, 40], maxZoom: 16, animate: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave, activo]);
  return null;
}

export function MapaNavegacion({ pos, rumbo, linea, paradas, seguir, onSoltar, centro }: {
  pos: [number, number] | null;
  rumbo: number | null;
  linea: [number, number][];
  paradas: ParadaNav[];
  seguir: boolean;
  onSoltar: () => void;
  centro: [number, number];
}) {
  const yo = useMemo(() => iconoYo(rumbo), [rumbo]);
  return (
    <MapContainer center={pos ?? centro} zoom={16} zoomControl={false} style={{ height: "100%", width: "100%" }}>
      <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      {linea.length > 1 && <Polyline positions={linea} pathOptions={{ color: "#1d4ed8", weight: 8, opacity: 0.85 }} />}
      {paradas.map((p) => <Marker key={p.id} position={[p.lat, p.lng]} icon={iconoParada(p)} zIndexOffset={p.actual ? 500 : 0} />)}
      {pos && <Marker position={pos} icon={yo} zIndexOffset={1000} />}
      <Seguir pos={pos} seguir={seguir} onSoltar={onSoltar} />
      <Encuadrar puntos={[...(pos ? [pos] : []), ...paradas.map((p) => [p.lat, p.lng] as [number, number])]} activo={!pos} />
    </MapContainer>
  );
}
