"use client";
// Los mapas solo se cargan en el navegador (Leaflet no funciona en el servidor).
import dynamic from "next/dynamic";

const Cargando = () => <div className="flex h-full min-h-48 items-center justify-center rounded-[12px] border border-borde bg-fondo text-texto-2">Cargando mapa...</div>;

export const MapaGeneral = dynamic(() => import("./MapaLeaflet").then((m) => m.MapaGeneral), { ssr: false, loading: Cargando });
export const MapaSelector = dynamic(() => import("./MapaLeaflet").then((m) => m.MapaSelector), { ssr: false, loading: Cargando });
export type { PuntoMapa } from "./MapaLeaflet";
