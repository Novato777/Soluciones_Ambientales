import Link from "next/link";
import clsx from "clsx";
import { Loader2 } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";

export type Variante = "primario" | "secundario" | "acento" | "peligro" | "fantasma" | "whatsapp";
export type Tamano = "md" | "lg" | "xl";

export function claseBoton(variante: Variante = "primario", tamano: Tamano = "md", ancho = false) {
  return clsx(
    "inline-flex items-center justify-center gap-2 rounded-[10px] py-1.5 text-center leading-tight font-semibold transition-colors select-none",
    "disabled:opacity-60 disabled:cursor-not-allowed",
    tamano === "md" && "min-h-11 px-4 text-base",
    tamano === "lg" && "min-h-12 px-5 text-base",
    tamano === "xl" && "min-h-14 px-6 text-lg",
    ancho && "w-full",
    variante === "primario" && "bg-primario text-sobre-primario hover:bg-primario-oscuro shadow-sm",
    variante === "secundario" && "bg-superficie text-texto border border-borde hover:bg-fondo",
    variante === "acento" && "bg-acento text-sobre-acento hover:brightness-95 shadow-sm",
    variante === "peligro" && "bg-peligro text-white hover:brightness-95",
    variante === "fantasma" && "text-primario-oscuro hover:bg-primario-suave",
    variante === "whatsapp" && "bg-[#1DA851] text-white hover:bg-[#178a43] shadow-sm",
  );
}

type Props = ComponentProps<"button"> & {
  variante?: Variante;
  tamano?: Tamano;
  ancho?: boolean;
  icono?: ReactNode;
  cargando?: boolean;
  textoCargando?: string;
};

export function Boton({ variante, tamano, ancho, icono, cargando, textoCargando = "Guardando...", className, children, disabled, type = "button", ...rest }: Props) {
  return (
    <button type={type} className={clsx(claseBoton(variante, tamano, ancho), className)} disabled={disabled || cargando} aria-busy={cargando} {...rest}>
      {cargando ? <Loader2 className="size-5 animate-spin" aria-hidden /> : icono}
      <span>{cargando ? textoCargando : children}</span>
    </button>
  );
}

type PropsEnlace = Omit<ComponentProps<typeof Link>, "className"> & {
  variante?: Variante;
  tamano?: Tamano;
  ancho?: boolean;
  icono?: ReactNode;
  className?: string;
  externo?: boolean;
};

export function BotonEnlace({ variante, tamano, ancho, icono, className, children, externo, ...rest }: PropsEnlace) {
  const cls = clsx(claseBoton(variante, tamano, ancho), className);
  if (externo) {
    return (
      <a href={String(rest.href)} target="_blank" rel="noopener noreferrer" className={cls}>
        {icono}
        <span>{children}</span>
      </a>
    );
  }
  return (
    <Link className={cls} {...rest}>
      {icono}
      <span>{children}</span>
    </Link>
  );
}
