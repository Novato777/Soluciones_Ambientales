import { BellOff, MessageSquareText } from "lucide-react";
import { requerirUsuario } from "@/lib/sesion";
import { obtenerMateriales } from "@/lib/datos";
import { paraAvisarHoy, recordatoriosAgrupados } from "@/lib/consultas";
import { diferenciaDias, hoy } from "@/lib/fechas";
import { Encabezado, EstadoVacio, Pestanas } from "@/components/ui/basicos";
import { MasAcciones } from "@/components/ui/simples";
import { ListaRecordatorios, type FilaRecordatorio } from "@/components/recordatorios/ListaRecordatorios";

export const metadata = { title: "Recordatorios" };

export default async function Recordatorios({ searchParams }: { searchParams: Promise<{ vista?: string }> }) {
  const u = await requerirUsuario("administrar");
  const vista = (await searchParams).vista ?? "hoy";
  const H = hoy();
  const [grupos, materiales] = await Promise.all([recordatoriosAgrupados(), obtenerMateriales()]);
  const { hoy: rHoy, vencidos } = paraAvisarHoy(grupos);
  const aFila = (g: (typeof grupos)[number]): FilaRecordatorio => ({
    clave: g.clave, ids: g.ids, clienteId: g.clienteId, cliente: g.cliente, tipoCliente: g.tipoCliente, whatsapp: g.whatsapp, proximaFecha: g.proximaFecha, estado: g.estado,
    enviadoEn: g.enviadoEn?.toISOString() ?? null, semaforo: { tono: g.semaforo.tono, texto: g.semaforo.texto, tocaAvisar: g.semaforo.tocaAvisar },
    programada: g.programada, materiales: g.materialIds.map((id) => materiales.find((m) => m.id === id)!).filter(Boolean).map((m) => ({ nombre: m.nombre, icono: m.icono, color: m.color })),
  });
  const listas: Record<string, typeof grupos> = {
    hoy: [...vencidos, ...rHoy],
    semana: grupos.filter((g) => g.estado === "PENDIENTE" && diferenciaDias(H, g.proximaFecha) <= 7),
    todos: grupos.filter((g) => g.estado !== "ENVIADO"),
    enviados: grupos.filter((g) => g.estado === "ENVIADO").sort((a, b) => (b.enviadoEn?.getTime() ?? 0) - (a.enviadoEn?.getTime() ?? 0)),
  };
  const lista = listas[vista] ?? listas.hoy;
  return (
    <>
      <Encabezado titulo="Recordar" subtitulo="Que ningún cliente se quede sin su recolección." ayuda="recordatorios" acciones={<MasAcciones acciones={[{ href: "/configuracion/mensajes", texto: "Editar mensajes", icono: <MessageSquareText /> }]} />} />
      <Pestanas activa={vista} items={[
        { clave: "hoy", texto: "Hoy", href: "/recordatorios", cuenta: listas.hoy.length },
        { clave: "semana", texto: "Esta semana", href: "/recordatorios?vista=semana", cuenta: listas.semana.length },
        { clave: "todos", texto: "Todos", href: "/recordatorios?vista=todos" },
        { clave: "enviados", texto: "Enviados", href: "/recordatorios?vista=enviados" },
      ]} />
      {lista.length === 0 ? (
        <EstadoVacio icono={BellOff} titulo={vista === "hoy" ? "¡Al día! Hoy no toca enviar recordatorios" : "No hay recordatorios en esta lista"} texto="Los recordatorios se crean solos cada vez que se recoge material." />
      ) : (
        <ListaRecordatorios filas={lista.map(aFila)} puedeCrear={u.rol === "ADMIN"} lote={vista === "hoy" ? listas.hoy.filter((g) => g.estado === "PENDIENTE").map(aFila) : []} />
      )}
    </>
  );
}
