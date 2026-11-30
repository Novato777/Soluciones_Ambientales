import { redirect } from "next/navigation";
import { Search } from "lucide-react";
import { Tarjeta } from "@/components/ui/basicos";

export const metadata = { title: "Consultar mi solicitud" };

async function buscar(form: FormData) {
  "use server";
  const c = String(form.get("codigo") ?? "").trim().toUpperCase().replace(/^RC-?/, "RC-").replace(/^(\d+)$/, "RC-$1");
  if (c) redirect(`/seguimiento/${encodeURIComponent(c)}`);
}

export default function ConsultarSolicitud() {
  return (
    <Tarjeta className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">Consultar mi solicitud</h1>
      <form action={buscar} className="flex flex-col gap-3">
        <label className="flex flex-col gap-1.5 font-semibold">
          Código de tu solicitud
          <input name="codigo" required placeholder="Ej.: RC-1043" className="min-h-12 rounded-[10px] border border-[#c9cfc8] px-3 text-lg uppercase" />
          <span className="text-sm font-normal text-texto-2">Lo recibiste al pedir la recolección.</span>
        </label>
        <button className="flex min-h-14 items-center justify-center gap-2 rounded-[10px] bg-primario text-lg font-semibold text-sobre-primario"><Search className="size-5" aria-hidden /> Consultar</button>
      </form>
    </Tarjeta>
  );
}
