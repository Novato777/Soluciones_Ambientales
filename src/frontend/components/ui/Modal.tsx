"use client";
import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import clsx from "clsx";

/** Ventana emergente accesible. En celular sale desde abajo y ocupa el ancho. */
export function Modal({ abierto, onCerrar, titulo, children, pie, ancho = "md" }: {
  abierto: boolean;
  onCerrar: () => void;
  titulo: string;
  children: ReactNode;
  pie?: ReactNode;
  ancho?: "md" | "lg";
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!abierto) return;
    const anterior = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && onCerrar();
    document.addEventListener("keydown", tecla);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", tecla);
      document.body.style.overflow = "";
      anterior?.focus?.();
    };
  }, [abierto, onCerrar]);
  if (!abierto) return null;
  return (
    <div className="fixed inset-0 z-[1000] flex items-end justify-center bg-black/40 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onCerrar()}>
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        className={clsx("animar-subir flex max-h-[92dvh] w-full flex-col rounded-t-[24px] bg-superficie pb-[env(safe-area-inset-bottom)] shadow-xl outline-none sm:animate-none sm:rounded-[20px]", ancho === "lg" ? "sm:max-w-2xl" : "sm:max-w-lg")}
      >
        <span className="mx-auto mt-2 h-1.5 w-12 rounded-full bg-borde sm:hidden" aria-hidden />
        <div className="flex items-center justify-between gap-3 border-b border-borde px-5 py-2 sm:py-3">
          <h2 className="text-xl font-semibold">{titulo}</h2>
          <button type="button" onClick={onCerrar} className="flex size-11 items-center justify-center rounded-full hover:bg-fondo" aria-label="Cerrar">
            <X className="size-6" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {pie && <div className="flex flex-wrap justify-end gap-2 border-t border-borde px-5 py-3">{pie}</div>}
      </div>
    </div>
  );
}
