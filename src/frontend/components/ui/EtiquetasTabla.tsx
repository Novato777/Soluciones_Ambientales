"use client";
import { useEffect, useRef } from "react";

/**
 * En celular las tablas se muestran como tarjetas: cada celda lleva el nombre de su columna.
 * Este componente copia el texto de los encabezados a cada celda (data-label) para que el CSS lo muestre.
 */
export function EtiquetasTabla() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const tabla = ref.current?.parentElement?.querySelector("table");
    if (!tabla) return;
    const poner = () => {
      const titulos = [...tabla.querySelectorAll("thead th")].map((th) => th.textContent?.trim() ?? "");
      tabla.querySelectorAll("tbody tr, tfoot tr").forEach((tr) => {
        [...tr.children].forEach((td, i) => td.setAttribute("data-label", titulos[i] ?? ""));
      });
    };
    poner();
    const obs = new MutationObserver(poner);
    obs.observe(tabla, { childList: true, subtree: true });
    return () => obs.disconnect();
  }, []);
  return <span ref={ref} hidden />;
}
