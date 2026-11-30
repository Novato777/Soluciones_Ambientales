"use client";
import { useEffect, useState } from "react";
import type { ConductorEnVivo } from "@/app/api/ubicacion/route";

export type { ConductorEnVivo };

/** Consulta cada 15 s dónde van los conductores (solo mientras la pantalla está visible). */
export function useConductores(cadaSeg = 15, activo = true) {
  const [conductores, setConductores] = useState<ConductorEnVivo[] | null>(null);
  useEffect(() => {
    if (!activo) return;
    let vivo = true;
    const traer = async () => {
      if (document.hidden) return;
      try {
        const r = await fetch("/api/ubicacion", { cache: "no-store" });
        const j = await r.json();
        if (vivo && j.ok) setConductores(j.conductores);
      } catch {
        /* sin internet: se intenta en la próxima vuelta */
      }
    };
    void traer();
    const t = setInterval(traer, cadaSeg * 1000);
    const vis = () => !document.hidden && void traer();
    document.addEventListener("visibilitychange", vis);
    return () => {
      vivo = false;
      clearInterval(t);
      document.removeEventListener("visibilitychange", vis);
    };
  }, [cadaSeg, activo]);
  return conductores;
}

/** "En vivo", "Hace 5 min", "Sin señal". */
export function estadoSenal(hace: number | null): { texto: string; enVivo: boolean } {
  if (hace === null) return { texto: "Sin señal hoy", enVivo: false };
  if (hace < 120) return { texto: "En vivo", enVivo: true };
  if (hace < 3600) return { texto: `Hace ${Math.round(hace / 60)} min`, enVivo: false };
  if (hace < 86400) return { texto: `Hace ${Math.round(hace / 3600)} h`, enVivo: false };
  return { texto: "Sin señal hoy", enVivo: false };
}
