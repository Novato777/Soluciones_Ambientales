// Sin "use client": se puede usar desde el servidor (con íconos) y desde el navegador.
import Link from "next/link";
import type { ItemMenu } from "./menu";

type Icono = Pick<ItemMenu, "href" | "texto" | "icono" | "color" | "cuenta">;

/** Cuadrícula de íconos redondos (estilo app): se entiende sin leer. */
export function CuadriculaIconos({ items, onElegir }: { items: Icono[]; onElegir?: () => void }) {
  return (
    <ul className="grid grid-cols-3 gap-x-2 gap-y-4 min-[420px]:grid-cols-4 lg:grid-cols-6">
      {items.map((i) => (
        <li key={i.href}>
          <Link href={i.href} onClick={onElegir} className="flex flex-col items-center gap-1.5 rounded-[16px] p-1 text-center text-sm leading-tight font-semibold">
            <span className="relative flex size-16 items-center justify-center rounded-[20px]" style={{ background: `${i.color ?? "#1b7a4b"}1c`, color: i.color ?? "#1b7a4b" }}>
              <i.icono className="size-8" strokeWidth={2} aria-hidden />
              {!!i.cuenta && <span className="absolute -top-1 -right-1 flex min-w-6 items-center justify-center rounded-full bg-peligro px-1.5 text-xs font-bold text-white ring-2 ring-white">{i.cuenta}</span>}
            </span>
            {i.texto}
          </Link>
        </li>
      ))}
    </ul>
  );
}

