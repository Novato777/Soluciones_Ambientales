"use client";
import Link from "next/link";
import { Truck } from "lucide-react";
import { useConductores, estadoSenal } from "./useConductores";
import { Barra } from "../ui/basicos";

/** Lista corta de conductores: señal en vivo, avance de la ruta y siguiente parada. */
export function ConductoresEnVivo() {
  const conductores = useConductores();
  if (!conductores) return <div className="h-24 animate-pulse rounded-[18px] bg-superficie" aria-label="Cargando conductores" />;
  if (!conductores.length) return <p className="rounded-[18px] bg-superficie p-4 text-texto-2">No hay conductores creados.</p>;
  return (
    <ul className="flex flex-col gap-2">
      {conductores.map((c) => {
        const s = estadoSenal(c.hace);
        return (
          <li key={c.id}>
            <Link href="/mapa" className="flex items-center gap-3 rounded-[18px] bg-superficie p-3 shadow-[0_2px_10px_rgba(20,40,30,0.06)]">
              <span className="relative flex size-12 shrink-0 items-center justify-center rounded-full bg-primario-suave text-primario">
                <Truck className="size-6" aria-hidden />
                <span className={`absolute right-0 bottom-0 size-3.5 rounded-full ring-2 ring-white ${s.enVivo ? "bg-exito" : "bg-[#b8c0ba]"}`} aria-hidden />
                {s.enVivo && <span className="latido absolute right-0 bottom-0 size-3.5 rounded-full bg-exito" aria-hidden />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-2">
                  <b className="truncate">{c.nombre.split(" ").slice(0, 2).join(" ")}</b>
                  <span className={`shrink-0 text-xs font-bold ${s.enVivo ? "text-exito" : "text-texto-2"}`}>{s.texto}</span>
                </span>
                {c.paradas > 0 ? (
                  <>
                    <Barra valor={c.hechas} max={c.paradas} etiqueta={`${c.hechas} de ${c.paradas} paradas`} />
                    <span className="block truncate text-xs text-texto-2">{c.hechas}/{c.paradas} paradas{c.siguiente ? ` · sigue: ${c.siguiente}` : " · terminó"}{c.velocidad ? ` · ${Math.round(c.velocidad)} km/h` : ""}</span>
                  </>
                ) : <span className="block text-xs text-texto-2">Sin ruta hoy{c.placa ? ` · ${c.placa}` : ""}</span>}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
