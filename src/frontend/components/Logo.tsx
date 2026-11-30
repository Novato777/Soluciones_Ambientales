import clsx from "clsx";

/** Logo por defecto (hoja + gota) que toma los colores de la marca. */
export function LogoPorDefecto({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden>
      <rect width="48" height="48" rx="12" fill="var(--primario)" />
      <path d="M12 30c0-10 8-17 22-18-1 13-8 21-17 21-2 0-3.5-.5-5-1.5" fill="#fff" opacity=".95" />
      <path d="M14 34c4-6 9-10 16-14" stroke="var(--primario)" strokeWidth="2.2" strokeLinecap="round" fill="none" />
      <path d="M34 25c2.6 3.3 4 5.8 4 7.6a4 4 0 0 1-8 0c0-1.8 1.4-4.3 4-7.6z" fill="var(--acento)" />
    </svg>
  );
}

export function Logo({ url, nombre, className }: { url?: string | null; nombre: string; className?: string }) {
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt={`Logo de ${nombre}`} className={clsx("object-contain", className)} />;
  }
  return <LogoPorDefecto className={className} />;
}

export function Marca({ url, nombre, sufijo = true, claro, compacta }: { url?: string | null; nombre: string; sufijo?: boolean; claro?: boolean; compacta?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <Logo url={url} nombre={nombre} className={clsx("shrink-0 rounded-[10px]", compacta ? "size-9 md:size-10" : "size-10")} />
      <span className={clsx("leading-tight", claro && "text-white")}>
        <span className={clsx("block font-bold", compacta ? "max-w-[9.5rem] truncate text-base md:max-w-none md:text-lg" : "text-lg")}>{nombre}</span>
        {sufijo && <span className={clsx("block text-sm", claro ? "text-white/80" : "text-texto-2", compacta && "hidden md:block")}>Gestión</span>}
      </span>
    </span>
  );
}
