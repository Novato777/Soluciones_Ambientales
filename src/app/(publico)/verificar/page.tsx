import { redirect } from "next/navigation";
import { BadgeCheck } from "lucide-react";
import { Tarjeta } from "@/components/ui/basicos";

export const metadata = { title: "Verificar certificado" };

async function ir(form: FormData) {
  "use server";
  const c = String(form.get("codigo") ?? "").trim().toUpperCase();
  if (c) redirect(`/verificar/${encodeURIComponent(c)}`);
}

export default function VerificarFormulario() {
  return (
    <Tarjeta className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">Verificar un certificado</h1>
      <p className="text-texto-2">Escanea el código QR del certificado o escribe el código corto que aparece debajo del QR.</p>
      <form action={ir} className="flex flex-col gap-3">
        <label className="flex flex-col gap-1.5 font-semibold">Código de verificación
          <input name="codigo" required placeholder="Ej.: KX2GJSNF" className="min-h-12 rounded-[10px] border border-[#c9cfc8] px-3 text-lg uppercase" />
        </label>
        <button className="flex min-h-14 items-center justify-center gap-2 rounded-[10px] bg-primario text-lg font-semibold text-sobre-primario"><BadgeCheck className="size-5" aria-hidden /> Verificar</button>
      </form>
    </Tarjeta>
  );
}
