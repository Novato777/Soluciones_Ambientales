"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";

/** Buscador que filtra mientras se escribe (sin botón "Buscar"). Guarda el texto en la dirección (?q=). */
export function BuscadorInstantaneo({ placeholder = "Buscar...", parametro = "q" }: { placeholder?: string; parametro?: string }) {
  const router = useRouter();
  const ruta = usePathname();
  const sp = useSearchParams();
  const [texto, setTexto] = useState(sp.get(parametro) ?? "");
  const primera = useRef(true);
  useEffect(() => {
    if (primera.current) {
      primera.current = false;
      return;
    }
    const t = setTimeout(() => {
      const p = new URLSearchParams(sp.toString());
      if (texto.trim()) p.set(parametro, texto.trim());
      else p.delete(parametro);
      router.replace(`${ruta}${p.size ? `?${p}` : ""}`, { scroll: false });
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [texto]);
  return (
    <label className="relative block">
      <span className="sr-only">{placeholder}</span>
      <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-texto-2" aria-hidden />
      <input type="search" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={placeholder} enterKeyHint="search"
        className="min-h-12 w-full rounded-full border border-borde bg-superficie pr-12 pl-11 shadow-[0_2px_10px_rgba(20,40,30,0.05)] [&::-webkit-search-cancel-button]:hidden" />
      {texto && (
        <button type="button" onClick={() => setTexto("")} aria-label="Borrar búsqueda" className="absolute top-1/2 right-1.5 flex size-9 -translate-y-1/2 items-center justify-center rounded-full bg-fondo">
          <X className="size-5" />
        </button>
      )}
    </label>
  );
}
