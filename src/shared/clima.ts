// Clima con Open-Meteo (gratis, sin llave). Si no hay internet, devuelve null.
export interface Clima {
  horas: { hora: string; temp: number; lluvia: number }[];
  diario: { fecha: string; lluviaMax: number; tempMax: number; tempMin: number; amanecer: string; atardecer: string }[];
}

export async function obtenerClima(lat: number, lng: number): Promise<Clima | null> {
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&hourly=temperature_2m,precipitation_probability&daily=precipitation_probability_max,temperature_2m_max,temperature_2m_min,sunrise,sunset&timezone=America%2FBogota&forecast_days=3`;
    const r = await fetch(url, { signal: AbortSignal.timeout(3000), next: { revalidate: 1800 } });
    if (!r.ok) return null;
    const j = await r.json();
    return {
      horas: (j.hourly.time as string[]).map((t, i) => ({ hora: t, temp: j.hourly.temperature_2m[i], lluvia: j.hourly.precipitation_probability[i] ?? 0 })),
      diario: (j.daily.time as string[]).map((t, i) => ({
        fecha: t, lluviaMax: j.daily.precipitation_probability_max[i] ?? 0, tempMax: j.daily.temperature_2m_max[i], tempMin: j.daily.temperature_2m_min[i],
        amanecer: j.daily.sunrise[i], atardecer: j.daily.sunset[i],
      })),
    };
  } catch {
    return null;
  }
}

/** "6:02 a. m." desde "2026-11-25T06:02" */
export function horaIso(iso: string): string {
  const [h, m] = iso.slice(11, 16).split(":").map(Number);
  const suf = h < 12 ? "a. m." : "p. m.";
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, "0")} ${suf}`;
}

/** Aviso sencillo: primera hora de trabajo (7 a. m. - 6 p. m.) con lluvia probable. */
export function avisoLluvia(c: Clima, fecha: string): string | null {
  const horas = c.horas.filter((h) => h.hora.startsWith(fecha) && Number(h.hora.slice(11, 13)) >= 7 && Number(h.hora.slice(11, 13)) <= 18);
  const lluviosa = horas.find((h) => h.lluvia >= 60);
  if (!lluviosa) return null;
  return `Probable lluvia a las ${horaIso(lluviosa.hora)} (${lluviosa.lluvia} %). Lleva carpa para el cartón.`;
}
