import { Droplet, Package, FileText, Milk, CupSoda, Wine, Cog, Leaf, Recycle, type LucideIcon } from "lucide-react";
import clsx from "clsx";

export const ICONOS: Record<string, LucideIcon> = {
  gota: Droplet,
  caja: Package,
  papel: FileText,
  botella: Milk,
  envase: CupSoda,
  copa: Wine,
  tuerca: Cog,
  hoja: Leaf,
};

export const NOMBRES_ICONO: Record<string, string> = {
  gota: "Gota", caja: "Caja", papel: "Hoja de papel", botella: "Botella", envase: "Envase", copa: "Copa / frasco", tuerca: "Tuerca", hoja: "Hoja",
};

interface MatMin {
  nombre: string;
  icono: string;
  color: string;
}

export function IconoMaterial({ material, tamano = "md" }: { material: MatMin; tamano?: "sm" | "md" | "lg" }) {
  const I = ICONOS[material.icono] ?? Recycle;
  return (
    <span
      className={clsx("inline-flex shrink-0 items-center justify-center rounded-full", tamano === "sm" ? "size-7" : tamano === "lg" ? "size-12" : "size-9")}
      style={{ background: `${material.color}22`, color: material.color }}
      aria-hidden
    >
      <I className={tamano === "sm" ? "size-4" : tamano === "lg" ? "size-7" : "size-5"} strokeWidth={2.2} />
    </span>
  );
}

/** Siempre color + ícono + nombre (sección 4.3). */
export function ChipMaterial({ material, texto }: { material: MatMin; texto?: string }) {
  const I = ICONOS[material.icono] ?? Recycle;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-sm font-semibold whitespace-nowrap" style={{ borderColor: `${material.color}66`, background: `${material.color}14`, color: "#1F2A24" }}>
      <I className="size-4" style={{ color: material.color }} aria-hidden strokeWidth={2.4} />
      {texto ?? material.nombre}
    </span>
  );
}
