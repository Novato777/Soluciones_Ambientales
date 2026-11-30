import { requerirUsuario } from "@/lib/sesion";
import { db } from "@/lib/db";
import { obtenerEmpresa } from "@/lib/datos";
import { Encabezado } from "@/components/ui/basicos";
import { FormCliente } from "@/components/clientes/FormCliente";

export const metadata = { title: "Nuevo cliente" };

export default async function NuevoCliente() {
  await requerirUsuario("clientes_editar");
  const [empresa, tipos, materiales, referentes] = await Promise.all([
    obtenerEmpresa(),
    db.tipoCliente.findMany({ where: { activo: true }, orderBy: { orden: "asc" } }),
    db.material.findMany({ orderBy: { orden: "asc" } }),
    db.cliente.findMany({ where: { archivado: false }, select: { id: true, nombre: true }, orderBy: { nombre: "asc" } }),
  ]);
  return (
    <>
      <Encabezado titulo="Nuevo cliente" volver="/clientes" migas={[{ texto: "Clientes", href: "/clientes" }, { texto: "Nuevo cliente" }]} />
      <FormCliente inicial={null} tipos={tipos} materiales={materiales} ciudadBase={empresa.ciudadBase} base={{ lat: empresa.baseLat, lng: empresa.baseLng }} referentes={referentes} />
    </>
  );
}
