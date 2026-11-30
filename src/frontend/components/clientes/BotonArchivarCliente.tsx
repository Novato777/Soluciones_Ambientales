"use client";
import { useRouter } from "next/navigation";
import { Archive, ArchiveRestore } from "lucide-react";
import { archivarCliente } from "@/lib/acciones/clientes";
import { Boton } from "../ui/Boton";
import { useAvisos } from "../ui/Avisos";
import { useAccion } from "../ui/ganchos";

export function BotonArchivarCliente({ id, archivado, nombre }: { id: number; archivado: boolean; nombre: string }) {
  const router = useRouter();
  const { avisar, confirmar } = useAvisos();
  const { ejecutar, cargando } = useAccion(archivarCliente, { silencioso: true });
  return (
    <Boton
      variante="fantasma"
      className="rounded-full bg-superficie shadow-sm"
      aria-label={archivado ? "Recuperar cliente" : "Archivar cliente"}
      title={archivado ? "Recuperar" : "Archivar"}
      cargando={cargando}
      textoCargando="..."
      icono={archivado ? <ArchiveRestore className="size-5" /> : <Archive className="size-5" />}
      onClick={async () => {
        if (!archivado && !(await confirmar({ titulo: "¿Archivar este cliente?", mensaje: <>Vas a archivar a <b>{nombre}</b>. No se borra: lo puedes recuperar desde &quot;Archivados&quot;.</>, textoConfirmar: "Sí, archivar" }))) return;
        const r = await ejecutar(id, !archivado);
        if (!r?.ok) return;
        router.refresh();
        avisar(archivado ? "Recuperado." : "Archivado.", {
          deshacer: async () => {
            await archivarCliente(id, archivado);
            router.refresh();
          },
        });
      }}
    >
      <span className="hidden sm:inline">{archivado ? "Recuperar" : "Archivar"}</span>
    </Boton>
  );
}
