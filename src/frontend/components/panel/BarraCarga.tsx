"use client";
import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * Barra delgada arriba que aparece apenas se toca un enlace interno y se va cuando la pantalla nueva llega.
 * Así el usuario sabe que el sistema sí recibió el toque aunque el internet esté lento.
 */
export function BarraCarga() {
  const pathname = usePathname();
  const params = useSearchParams();
  const [activa, setActiva] = useState(false);

  // Llegó la pantalla nueva: ocultar.
  useEffect(() => setActiva(false), [pathname, params]);

  useEffect(() => {
    let seguro: ReturnType<typeof setTimeout> | undefined;
    const clic = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a || !a.href || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.search === location.search) return;
      setActiva(true);
      clearTimeout(seguro);
      seguro = setTimeout(() => setActiva(false), 20000);
    };
    document.addEventListener("click", clic, true);
    return () => {
      document.removeEventListener("click", clic, true);
      clearTimeout(seguro);
    };
  }, []);

  if (!activa) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[2000] h-1" role="progressbar" aria-label="Cargando">
      <div className="barra-carga h-full bg-primario shadow-[0_0_8px_rgba(27,122,75,0.6)]" />
    </div>
  );
}

/** Cierra los menús desplegables (avisos, usuario) al tocar fuera, al abrir otro o al cambiar de pantalla. */
export function CerrarDesplegables() {
  const pathname = usePathname();
  useEffect(() => {
    document.querySelectorAll<HTMLDetailsElement>("details[data-desplegable][open]").forEach((d) => (d.open = false));
  }, [pathname]);
  useEffect(() => {
    const clic = (e: MouseEvent) => {
      const dentro = (e.target as Element | null)?.closest?.("details[data-desplegable]");
      document.querySelectorAll<HTMLDetailsElement>("details[data-desplegable][open]").forEach((d) => {
        // Tocar un enlace dentro del menú también lo cierra.
        if (d !== dentro || (e.target as Element).closest("a")) d.open = false;
      });
    };
    document.addEventListener("click", clic);
    return () => document.removeEventListener("click", clic);
  }, []);
  return null;
}
