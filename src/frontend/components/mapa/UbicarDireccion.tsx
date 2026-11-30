"use client";
import { useState } from "react";
import { LocateFixed, MapPin } from "lucide-react";
import { Boton } from "../ui/Boton";
import { MapaSelector } from ".";

/** Dirección -> mapa: busca en OpenStreetMap (Nominatim), usa el GPS o se toca el mapa. */
export function UbicarDireccion({ direccion, ciudad, lat, lng, onCambio, conGps }: { direccion: string; ciudad: string; lat: number; lng: number; onCambio: (lat: number, lng: number) => void; conGps?: boolean }) {
  const [estado, setEstado] = useState<string | null>(null);
  const [buscando, setBuscando] = useState(false);

  const buscar = async () => {
    if (!direccion.trim()) {
      setEstado("Escribe primero la dirección.");
      return;
    }
    if (!navigator.onLine) {
      setEstado("Sin conexión. Toca el mapa en el lugar correcto cuando vuelva el internet.");
      return;
    }
    setBuscando(true);
    setEstado(null);
    try {
      const q = encodeURIComponent(`${direccion}, ${ciudad}, Colombia`);
      const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=co&q=${q}`, { headers: { "Accept-Language": "es" } });
      const j = await r.json();
      if (j[0]) {
        onCambio(Number(j[0].lat), Number(j[0].lon));
        setEstado("Encontramos la dirección. Si el pin no quedó exacto, arrástralo o toca el lugar correcto.");
      } else {
        setEstado("No encontramos esa dirección. Toca el mapa en el lugar correcto.");
      }
    } catch {
      setEstado("No pudimos buscar la dirección. Toca el mapa en el lugar correcto.");
    } finally {
      setBuscando(false);
    }
  };

  const gps = () => {
    if (!navigator.geolocation) {
      setEstado("Tu celular no permite usar la ubicación. Toca el mapa en el lugar correcto.");
      return;
    }
    setBuscando(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        onCambio(p.coords.latitude, p.coords.longitude);
        setEstado("Listo, usamos tu ubicación actual. Puedes mover el pin si hace falta.");
        setBuscando(false);
      },
      () => {
        setEstado("No pudimos obtener tu ubicación. Revisa el permiso o toca el mapa.");
        setBuscando(false);
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  return (
    <div className="flex flex-col gap-2">
      {/* Botones grandes a todo el ancho: lo más fácil primero (si está en el lugar, un toque y listo). */}
      <div className={conGps ? "grid grid-cols-1 gap-2 sm:grid-cols-2" : "flex flex-wrap gap-2"}>
        {conGps && <Boton variante="acento" tamano="lg" ancho={conGps} className="rounded-full" onClick={gps} icono={<LocateFixed className="size-5" />}>Usar mi ubicación actual</Boton>}
        <Boton variante="secundario" tamano={conGps ? "lg" : "md"} ancho={conGps} className={conGps ? "rounded-full" : undefined} onClick={buscar} cargando={buscando} textoCargando="Buscando..." icono={<MapPin className="size-5" />}>{conGps ? "Buscar en el mapa" : "Ubicar en el mapa"}</Boton>
      </div>
      {estado && <p className="rounded-[12px] bg-fondo p-2.5 text-texto-2" role="status">{estado}</p>}
      <MapaSelector lat={lat} lng={lng} onCambio={onCambio} />
      <p className="text-texto-2">Si el punto quedó mal, toca el mapa donde es tu casa.</p>
    </div>
  );
}
