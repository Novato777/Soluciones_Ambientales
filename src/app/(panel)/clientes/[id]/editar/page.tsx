import { notFound } from "next/navigation";
import { requerirUsuario } from "@/lib/sesion";
import { db } from "@/lib/db";
import { obtenerEmpresa } from "@/lib/datos";
import { mostrarCelular } from "@/lib/formato";
import { Encabezado } from "@/components/ui/basicos";
import { FormCliente } from "@/components/clientes/FormCliente";

export const metadata = { title: "Editar cliente" };

export default async function EditarCliente({ params }: { params: Promise<{ id: string }> }) {
  await requerirUsuario("clientes_editar");
  const id = Number((await params).id);
  const c = await db.cliente.findUnique({ where: { id }, include: { materiales: true } });
  if (!c) notFound();
  const [empresa, tipos, materiales, referentes] = await Promise.all([
    obtenerEmpresa(),
    db.tipoCliente.findMany({ where: { activo: true }, orderBy: { orden: "asc" } }),
    db.material.findMany({ orderBy: { orden: "asc" } }),
    db.cliente.findMany({ where: { archivado: false }, select: { id: true, nombre: true }, orderBy: { nombre: "asc" } }),
  ]);
  const inicial = {
    id: c.id, nombre: c.nombre, tipoClienteId: c.tipoClienteId, whatsapp: mostrarCelular(c.whatsapp).replace(/\s/g, ""), direccion: c.direccion, barrio: c.barrio, ciudad: c.ciudad,
    lat: c.lat, lng: c.lng, contacto: c.contacto, documento: c.documento, correo: c.correo, referencias: c.referencias, horario: c.horario, notas: c.notas,
    reconocimiento: c.reconocimiento as "DINERO" | "PUNTOS" | "NINGUNA", aceptaDirectorio: c.aceptaDirectorio, referidoPorId: c.referidoPorId,
    materiales: c.materiales.map((m) => ({ materialId: m.materialId, cantidadHabitual: m.cantidadHabitual, frecuenciaDias: m.frecuenciaDias })),
  };
  return (
    <>
      <Encabezado titulo={`Editar: ${c.nombre}`} volver={`/clientes/${c.id}`} migas={[{ texto: "Clientes", href: "/clientes" }, { texto: c.nombre, href: `/clientes/${c.id}` }, { texto: "Editar" }]} />
      <FormCliente inicial={inicial} tipos={tipos} materiales={materiales} ciudadBase={empresa.ciudadBase} base={{ lat: empresa.baseLat, lng: empresa.baseLng }} referentes={referentes} />
    </>
  );
}
