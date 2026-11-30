import { notFound } from "next/navigation";
import { requerirUsuario } from "@/lib/sesion";
import { db } from "@/lib/db";
import { obtenerEmpresa, urlBase } from "@/lib/datos";
import { fechaHora } from "@/lib/fechas";
import { Encabezado, Tabla } from "@/components/ui/basicos";
import { EditorRegistros } from "@/components/config/EditorRegistros";
import { SECCIONES } from "@/components/config/secciones";
import {
  FormIdentidad, EditorMateriales, AjustesRecordatorios, EditorPlantillas, AjustesCertificados, AjustesPuntos, AjustesOperacion, EnlaceSolicitud, ReiniciarDemo,
} from "@/components/config/Formularios";

export default async function SeccionConfiguracion({ params, searchParams }: { params: Promise<{ seccion: string }>; searchParams: Promise<{ nuevo?: string }> }) {
  await requerirUsuario("administrar");
  const { seccion } = await params;
  const abrirNuevo = (await searchParams).nuevo === "1";
  const s = SECCIONES.find((x) => x.clave === seccion);
  if (!s) notFound();
  const empresa = await obtenerEmpresa();
  const migas = [{ texto: "Configuración", href: "/configuracion" }, { texto: s.titulo }];

  let contenido: React.ReactNode = null;
  switch (seccion) {
    case "identidad":
      contenido = <FormIdentidad empresa={empresa} />;
      break;
    case "materiales":
      contenido = <EditorMateriales materiales={await db.material.findMany({ orderBy: { orden: "asc" } })} />;
      break;
    case "tipos-cliente":
      contenido = <EditorRegistros clave="tipoCliente" registros={await db.tipoCliente.findMany({ orderBy: { orden: "asc" } })} />;
      break;
    case "recordatorios":
      contenido = (
        <AjustesRecordatorios
          empresa={empresa}
          tipos={await db.tipoCliente.findMany({ where: { activo: true }, orderBy: { orden: "asc" } })}
          materiales={await db.material.findMany({ orderBy: { orden: "asc" } })}
          frecuencias={await db.frecuenciaDefecto.findMany()}
        />
      );
      break;
    case "mensajes":
      contenido = <EditorPlantillas plantillas={await db.plantillaMensaje.findMany({ orderBy: { id: "asc" } })} empresa={empresa.nombre} />;
      break;
    case "usuarios": {
      const usuarios = await db.usuario.findMany({ orderBy: { id: "asc" }, select: { id: true, nombre: true, cargo: true, correo: true, rol: true, whatsapp: true, activo: true } });
      contenido = <EditorRegistros clave="usuario" registros={usuarios} abrirNuevo={abrirNuevo} />;
      break;
    }
    case "dinero":
      contenido = (
        <>
          <EditorRegistros clave="cuenta" registros={await db.cuenta.findMany({ orderBy: { id: "asc" } })} />
          <EditorRegistros clave="categoria" registros={await db.categoriaDinero.findMany({ orderBy: [{ tipo: "asc" }, { id: "asc" }] })} />
        </>
      );
      break;
    case "operacion":
      contenido = (
        <>
          <EditorRegistros clave="ubicacion" registros={await db.ubicacionInventario.findMany({ orderBy: { id: "asc" } })} />
          <EditorRegistros clave="equipo" registros={await db.equipo.findMany({ orderBy: { id: "asc" } })} />
          <AjustesOperacion empresa={empresa} />
        </>
      );
      break;
    case "certificados":
      contenido = <AjustesCertificados empresa={empresa} />;
      break;
    case "puntos":
      contenido = <AjustesPuntos empresa={empresa} materiales={await db.material.findMany({ orderBy: { orden: "asc" } })} />;
      break;
    case "enlace":
      contenido = <EnlaceSolicitud url={`${await urlBase()}/solicitar`} empresa={empresa.nombre} whatsapp={empresa.whatsapp} />;
      break;
    case "demo":
      contenido = <ReiniciarDemo />;
      break;
    case "historial": {
      const h = await db.historial.findMany({ orderBy: { fecha: "desc" }, take: 200 });
      contenido = (
        <Tabla>
          <thead><tr><th>Cuándo</th><th>Quién</th><th>Qué hizo</th><th>Detalle</th></tr></thead>
          <tbody>
            {h.map((x) => (
              <tr key={x.id}><td className="whitespace-nowrap">{fechaHora(x.fecha)}</td><td>{x.usuario}</td><td className="font-semibold">{x.accion}</td><td className="text-texto-2">{x.detalle}</td></tr>
            ))}
          </tbody>
        </Tabla>
      );
      break;
    }
  }

  return (
    <>
      <Encabezado titulo={s.titulo} subtitulo={s.texto} volver="/configuracion" migas={migas} />
      {contenido}
    </>
  );
}
