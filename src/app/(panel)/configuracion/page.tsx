import Link from "next/link";
import { ChevronDown, ChevronRight, Sparkles } from "lucide-react";
import { GRUPOS_AJUSTES, SECCIONES } from "@/components/config/secciones";
import { requerirUsuario } from "@/lib/sesion";
import { Encabezado } from "@/components/ui/basicos";
import { PROXIMAMENTE } from "@/lib/textos";

export const metadata = { title: "Ajustes" };

export default async function Configuracion() {
  await requerirUsuario("administrar");
  return (
    <>
      <Encabezado titulo="Ajustes" subtitulo="Cambia cómo funciona tu sistema, sin tocar código." ayuda="configuracion" />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {GRUPOS_AJUSTES.map((g) => (
          <section key={g.titulo}>
            <h2 className="mb-2 px-1 text-xs font-bold tracking-wider text-texto-2 uppercase">{g.titulo}</h2>
            {/* Lista agrupada estilo app: una tarjeta, filas separadas por una línea. */}
            <ul className="divide-y divide-borde overflow-hidden rounded-[18px] bg-superficie shadow-[0_2px_10px_rgba(20,40,30,0.06)]">
              {g.claves.map((k) => SECCIONES.find((s) => s.clave === k)).filter((s) => !!s).map((s) => (
                <li key={s.clave}>
                  <Link href={s.href ?? `/configuracion/${s.clave}`} className="flex min-h-16 items-center gap-3 px-3 py-2.5 hover:bg-[#fafcf9] active:bg-fondo">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primario-suave text-primario"><s.icono className="size-5" aria-hidden /></span>
                    <span className="min-w-0 flex-1">
                      <b className="block leading-tight">{s.titulo}</b>
                      <span className="block truncate text-sm text-texto-2">{s.texto}</span>
                    </span>
                    <ChevronRight className="size-5 shrink-0 text-texto-2" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <details className="group mt-6 rounded-[18px] border border-dashed border-borde bg-superficie">
        <summary className="flex min-h-14 cursor-pointer list-none items-center gap-2 px-4 font-semibold">
          <Sparkles className="size-5 text-acento" aria-hidden /> <span className="flex-1">Lo que viene ({PROXIMAMENTE.length})</span>
          <ChevronDown className="size-5 transition-transform group-open:rotate-180" aria-hidden />
        </summary>
        <ul className="grid gap-2 px-3 pb-3 sm:grid-cols-2">
          {PROXIMAMENTE.map((p) => (
            <li key={p.titulo} className="rounded-[12px] bg-fondo p-3">
              <p className="font-semibold">{p.titulo}</p>
              <p className="text-sm text-texto-2">{p.texto}</p>
            </li>
          ))}
        </ul>
      </details>
    </>
  );
}
