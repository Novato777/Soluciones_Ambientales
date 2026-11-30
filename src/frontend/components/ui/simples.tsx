"use client";
// Piezas pequeñas para que todas las pantallas se vean y se usen igual (V3 "a prueba de tontos").
import Link from "next/link";
import clsx from "clsx";
import { Children, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown, Ellipsis } from "lucide-react";

/**
 * Fila horizontal que se desliza con el dedo. Si hay más cosas a un lado,
 * el borde se desvanece para que se note que se puede deslizar.
 */
export function Deslizable({ children, className, etiqueta }: { children: ReactNode; className?: string; etiqueta?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [bordes, setBordes] = useState({ izq: false, der: false });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const medir = () => setBordes({ izq: el.scrollLeft > 4, der: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
    medir();
    // Deja visible el elemento activo (ej.: la pestaña elegida que estaba fuera de la pantalla).
    const activo = el.querySelector<HTMLElement>("[aria-current='page'],[aria-pressed='true']");
    if (activo && (activo.offsetLeft + activo.offsetWidth > el.clientWidth)) el.scrollLeft = activo.offsetLeft - 16;
    medir();
    el.addEventListener("scroll", medir, { passive: true });
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", medir);
      ro.disconnect();
    };
  }, []);
  const mascara = bordes.izq && bordes.der
    ? "linear-gradient(to right, transparent, black 28px, black calc(100% - 40px), transparent)"
    : bordes.der ? "linear-gradient(to right, black calc(100% - 40px), transparent)"
    : bordes.izq ? "linear-gradient(to right, transparent, black 28px)" : undefined;
  return (
    <div ref={ref} aria-label={etiqueta} className={clsx("sin-barra flex gap-2 overflow-x-auto", className)} style={{ maskImage: mascara, WebkitMaskImage: mascara }}>
      {children}
    </div>
  );
}

/** Muestra solo los primeros N elementos y un botón "Ver N más". */
export function ListaCorta({ children, mostrar = 10, className, como: Comp = "ul", textoMas = "Ver" }: { children: ReactNode; mostrar?: number; className?: string; como?: "ul" | "div"; textoMas?: string }) {
  const items = Children.toArray(children);
  const [todos, setTodos] = useState(false);
  const visibles = todos ? items : items.slice(0, mostrar);
  const resto = items.length - mostrar;
  return (
    <>
      <Comp className={className}>{visibles}</Comp>
      {!todos && resto > 0 && (
        <button type="button" onClick={() => setTodos(true)} className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-borde bg-superficie font-semibold text-primario-oscuro">
          <ChevronDown className="size-5" aria-hidden /> {textoMas} {resto} más
        </button>
      )}
    </>
  );
}

export interface AccionMenu {
  href: string;
  texto: string;
  icono?: ReactNode;
  externo?: boolean;
}

/** Botón "⋯" con las acciones que se usan poco. Así arriba solo queda la acción principal. */
export function MasAcciones({ acciones, etiqueta = "Más opciones" }: { acciones: AccionMenu[]; etiqueta?: string }) {
  const [abierto, setAbierto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: Event) => { if (!ref.current?.contains(e.target as Node)) setAbierto(false); };
    document.addEventListener("pointerdown", fuera);
    return () => document.removeEventListener("pointerdown", fuera);
  }, [abierto]);
  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setAbierto((v) => !v)} aria-label={etiqueta} aria-expanded={abierto} title={etiqueta}
        className="flex size-11 items-center justify-center rounded-full bg-superficie text-texto shadow-sm hover:bg-fondo">
        <Ellipsis className="size-6" aria-hidden />
      </button>
      {abierto && (
        <div className="absolute top-full right-0 z-[750] mt-2 w-64 rounded-[18px] border border-borde bg-superficie p-1.5 shadow-xl">
          {acciones.map((a) => {
            const cont = <>{a.icono && <span className="shrink-0 text-primario [&_svg]:size-5" aria-hidden>{a.icono}</span>}<span className="flex-1">{a.texto}</span></>;
            const cls = "flex min-h-12 items-center gap-3 rounded-[12px] px-3 font-semibold hover:bg-fondo active:bg-fondo";
            return a.externo
              ? <a key={a.href} href={a.href} target="_blank" rel="noopener noreferrer" className={cls} onClick={() => setAbierto(false)}>{cont}</a>
              : <Link key={a.href} href={a.href} className={cls} onClick={() => setAbierto(false)}>{cont}</Link>;
          })}
        </div>
      )}
    </div>
  );
}
