"use client";
import { WifiOff } from "lucide-react";
import { useEnLinea } from "../ui/ganchos";

export function AvisoSinConexion({ texto }: { texto?: string }) {
  const enLinea = useEnLinea();
  if (enLinea) return null;
  return (
    <div className="mb-4 flex items-center gap-2 rounded-[12px] border border-[#f2d9a2] bg-aviso-suave p-3 text-aviso-texto" role="status">
      <WifiOff className="size-5 shrink-0" aria-hidden />
      {texto ?? "Sin conexión. Algunas cosas, como el mapa y el clima, se mostrarán cuando vuelva el internet."}
    </div>
  );
}
