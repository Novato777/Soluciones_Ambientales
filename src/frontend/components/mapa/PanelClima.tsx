"use client";
import { useEffect, useState } from "react";
import { CloudRain, Sun, Sunrise, Sunset, Thermometer, WifiOff } from "lucide-react";
import { Tarjeta } from "../ui/basicos";

interface Datos {
  horas: { hora: string; temp: number; lluvia: number }[];
  amanecer: string;
  atardecer: string;
}

const h12 = (iso: string) => {
  const [h, m] = iso.slice(11, 16).split(":").map(Number);
  return `${h % 12 === 0 ? 12 : h % 12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "a. m." : "p. m."}`;
};

/** Clima de la zona para el día de la ruta (Open-Meteo, sin llave). */
export function PanelClima({ lat, lng, fecha, picoPlaca }: { lat: number; lng: number; fecha: string; picoPlaca?: string }) {
  const [datos, setDatos] = useState<Datos | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let vivo = true;
    setError(false);
    fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&hourly=temperature_2m,precipitation_probability&daily=sunrise,sunset&timezone=America%2FBogota&start_date=${fecha}&end_date=${fecha}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((j) => {
        if (!vivo) return;
        setDatos({
          horas: (j.hourly.time as string[]).map((t, i) => ({ hora: t, temp: j.hourly.temperature_2m[i], lluvia: j.hourly.precipitation_probability[i] ?? 0 })).filter((x) => { const h = Number(x.hora.slice(11, 13)); return h >= 6 && h <= 18; }),
          amanecer: j.daily.sunrise[0], atardecer: j.daily.sunset[0],
        });
      })
      .catch(() => vivo && setError(true));
    return () => { vivo = false; };
  }, [lat, lng, fecha]);

  const lluviosa = datos?.horas.find((h) => h.lluvia >= 60 && Number(h.hora.slice(11, 13)) >= 7);
  return (
    <Tarjeta className="flex flex-col gap-3">
      <h3 className="font-semibold">Clima en la ruta</h3>
      {error ? (
        <p className="flex items-center gap-2 text-texto-2"><WifiOff className="size-5" aria-hidden /> Sin conexión. El clima se mostrará cuando vuelva el internet.</p>
      ) : !datos ? (
        <p className="text-texto-2">Cargando el clima...</p>
      ) : (
        <>
          {lluviosa ? (
            <p className="flex items-start gap-2 rounded-[10px] bg-info-suave p-3 text-[#1f4f9e]"><CloudRain className="size-5 shrink-0" aria-hidden /> Probable lluvia a las {h12(lluviosa.hora)} ({lluviosa.lluvia} %). Lleva carpa para el cartón.</p>
          ) : (
            <p className="flex items-center gap-2 rounded-[10px] bg-exito-suave p-3 text-[#14663b]"><Sun className="size-5" aria-hidden /> No se espera lluvia fuerte durante la jornada.</p>
          )}
          <div className="flex flex-wrap gap-4 text-sm">
            <span className="flex items-center gap-1"><Thermometer className="size-4" aria-hidden /> {Math.round(Math.min(...datos.horas.map((h) => h.temp)))}° a {Math.round(Math.max(...datos.horas.map((h) => h.temp)))}°C</span>
            <span className="flex items-center gap-1"><Sunrise className="size-4" aria-hidden /> Amanece {h12(datos.amanecer)}</span>
            <span className="flex items-center gap-1"><Sunset className="size-4" aria-hidden /> Oscurece {h12(datos.atardecer)}</span>
          </div>
          <ul className="grid grid-cols-4 gap-1 text-center text-sm sm:grid-cols-7" aria-label="Probabilidad de lluvia por hora">
            {datos.horas.filter((_, i) => i % 2 === 1).map((h) => (
              <li key={h.hora} className={`rounded-[8px] p-1 ${h.lluvia >= 60 ? "bg-info-suave font-semibold" : "bg-fondo"}`}>
                <span className="block text-texto-2">{h12(h.hora)}</span>
                <span className="block">{h.lluvia} %</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {picoPlaca && <p className="border-t border-borde pt-2 text-sm text-texto-2"><b>Pico y placa:</b> {picoPlaca}</p>}
    </Tarjeta>
  );
}
