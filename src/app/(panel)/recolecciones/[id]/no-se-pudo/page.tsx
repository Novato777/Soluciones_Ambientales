import { notFound } from "next/navigation";
import { requerirUsuario } from "@/lib/sesion";
import { db } from "@/lib/db";
import { opcionesProgramar } from "@/lib/opciones";
import { Encabezado } from "@/components/ui/basicos";
import { FormNoSePudo } from "@/components/recolecciones/FormNoSePudo";

export const metadata = { title: "No se pudo" };

export default async function NoSePudo({ params }: { params: Promise<{ id: string }> }) {
  const u = await requerirUsuario("operacion");
  const id = Number((await params).id);
  const r = await db.recoleccion.findUnique({ where: { id }, include: { cliente: true } });
  if (!r || (u.rol !== "ADMIN" && r.operarioId !== u.id)) notFound();
  const { dias } = await opcionesProgramar();
  return (
    <div className="mx-auto max-w-xl">
      <Encabezado titulo="No se pudo recoger" subtitulo={`${r.cliente.nombre} · ${r.codigo}`} volver={u.rol === "ADMIN" ? `/recolecciones/${id}` : "/ruta"} />
      <FormNoSePudo id={r.id} dias={dias} franjaActual={r.franja} siguiente={u.rol === "ADMIN" ? `/recolecciones/${id}` : "/ruta"} />
    </div>
  );
}
