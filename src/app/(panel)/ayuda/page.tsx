import { BookOpen, ChevronDown, ExternalLink } from "lucide-react";
import { requerirUsuario } from "@/lib/sesion";
import { COMO_FUNCIONA, GLOSARIO } from "@/lib/textos";
import { Encabezado } from "@/components/ui/basicos";
import { BotonEnlace } from "@/components/ui/Boton";
import { VerRecorrido } from "@/components/panel/VerRecorrido";

export const metadata = { title: "Ayuda" };

const NOMBRES: Record<string, string> = {
  ACU: "ACU", NIT: "NIT", flete: "Flete", prensado: "Prensado / paca", merma: "Merma", cobrar: "Cuenta por cobrar", pagar: "Cuenta por pagar",
  ganancia_neta: "Ganancia neta", disposicion: "Disposición final", gestor: "Gestor", generador: "Generador", ECA: "ECA", SOAT: "SOAT",
};

export default async function Ayuda() {
  const u = await requerirUsuario();
  const claves = u.rol === "OPERARIO" ? ["operario"] : Object.keys(COMO_FUNCIONA).filter((k) => k !== "operario");
  return (
    <>
      <Encabezado titulo="Ayuda" subtitulo="Todo lo que necesitas para usar el sistema." />
      <div className="mb-5 flex flex-wrap gap-2">
        <VerRecorrido rol={u.rol} />
        {u.rol === "ADMIN" && <BotonEnlace href="/solicitar" externo variante="secundario" icono={<ExternalLink className="size-5" />}>Página de tus clientes</BotonEnlace>}
      </div>
      <h2 className="mb-2 px-1 text-xs font-bold tracking-wider text-texto-2 uppercase">¿Cómo funciona cada parte?</h2>
      {/* Acordeón: se toca el tema y se abre. Nada de leer todo de una vez. */}
      <ul className="mb-6 divide-y divide-borde overflow-hidden rounded-[18px] bg-superficie shadow-[0_2px_10px_rgba(20,40,30,0.06)]">
        {claves.map((k) => (
          <li key={k}>
            <details className="group">
              <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 font-semibold">
                <span className="flex-1">{COMO_FUNCIONA[k].titulo}</span>
                <ChevronDown className="size-5 shrink-0 text-texto-2 transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              <ol className="flex flex-col gap-3 px-4 pb-4">
                {COMO_FUNCIONA[k].pasos.map((p, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primario text-sm font-bold text-sobre-primario">{i + 1}</span>
                    <span className="pt-0.5 text-texto-2">{p}</span>
                  </li>
                ))}
              </ol>
            </details>
          </li>
        ))}
      </ul>
      <details className="group rounded-[18px] bg-superficie shadow-[0_2px_10px_rgba(20,40,30,0.06)]">
        <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 font-semibold">
          <BookOpen className="size-5 shrink-0 text-primario" aria-hidden /><span className="flex-1">Palabras que vas a ver</span>
          <ChevronDown className="size-5 shrink-0 text-texto-2 transition-transform group-open:rotate-180" aria-hidden />
        </summary>
        <dl className="grid gap-x-6 gap-y-3 px-4 pb-4 md:grid-cols-2">
          {Object.entries(GLOSARIO).map(([k, v]) => <div key={k}><dt className="font-semibold">{NOMBRES[k] ?? k}</dt><dd className="text-sm text-texto-2">{v}</dd></div>)}
        </dl>
      </details>
    </>
  );
}
