import { requerirUsuario } from "@/lib/sesion";
import { Encabezado } from "@/components/ui/basicos";
import { FormComprador } from "@/components/comercio/FormComprador";

export const metadata = { title: "Nuevo comprador" };

export default async function NuevoComprador() {
  await requerirUsuario("administrar");
  return (
    <>
      <Encabezado titulo="Nuevo comprador" volver="/comercio?vista=compradores" migas={[{ texto: "Ventas", href: "/comercio" }, { texto: "Compradores", href: "/comercio?vista=compradores" }, { texto: "Nuevo" }]} />
      <FormComprador inicial={null} />
    </>
  );
}
