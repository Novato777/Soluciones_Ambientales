"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Resultado } from "@/lib/acciones/resultado";
import { useAvisos } from "./Avisos";

/**
 * Ejecuta una acción del servidor evitando dobles clics (registros dobles)
 * y mostrando el mensaje de éxito o error en lenguaje sencillo.
 */
export function useAccion<A extends unknown[], T>(accion: (...a: A) => Promise<Resultado<T>>, opciones?: { silencioso?: boolean }) {
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [campos, setCampos] = useState<Record<string, string>>({});
  const enCurso = useRef(false);
  const { avisar } = useAvisos();

  const ejecutar = useCallback(
    async (...args: A): Promise<Resultado<T> | null> => {
      if (enCurso.current) return null;
      enCurso.current = true;
      setCargando(true);
      setError(null);
      try {
        const r = await accion(...args);
        if (!r.ok) {
          setError(r.error);
          setCampos(r.campos ?? {});
          if (!opciones?.silencioso) avisar(r.error, { tono: "error" });
        } else {
          setCampos({});
          if (r.mensaje && !opciones?.silencioso) avisar(r.mensaje);
        }
        return r;
      } catch {
        const msg = "Algo salió mal, inténtalo de nuevo. Revisa tu conexión a internet.";
        setError(msg);
        avisar(msg, { tono: "error" });
        return null;
      } finally {
        enCurso.current = false;
        setCargando(false);
      }
    },
    [accion, avisar, opciones?.silencioso],
  );

  return { ejecutar, cargando, error, campos, setError };
}

/** Avisa si la persona intenta salir con cambios sin guardar. */
export function useCambiosSinGuardar(hayCambios: boolean) {
  useEffect(() => {
    if (!hayCambios) return;
    const antes = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "Tienes cambios sin guardar. ¿Quieres salir de todas formas?";
    };
    const clic = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest("a");
      if (!a || a.target === "_blank" || !a.href || a.href.startsWith("javascript")) return;
      if (a.dataset.sinAviso !== undefined) return;
      if (!window.confirm("Tienes cambios sin guardar. ¿Quieres salir de todas formas?")) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", antes);
    document.addEventListener("click", clic, true);
    return () => {
      window.removeEventListener("beforeunload", antes);
      document.removeEventListener("click", clic, true);
    };
  }, [hayCambios]);
}

export function useEnLinea(): boolean {
  const [enLinea, setEnLinea] = useState(true);
  useEffect(() => {
    setEnLinea(navigator.onLine);
    const on = () => setEnLinea(true);
    const off = () => setEnLinea(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);
  return enLinea;
}
