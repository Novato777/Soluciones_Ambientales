import { requerirUsuario } from "@/lib/sesion";
import { db } from "@/lib/db";
import { hoy } from "@/lib/fechas";
import { Encabezado } from "@/components/ui/basicos";
import { FormMovimiento } from "@/components/dinero/FormulariosDinero";

export const metadata = { title: "Registrar dinero" };

export default async function NuevoMovimiento({ searchParams }: { searchParams: Promise<{ tipo?: string }> }) {
  await requerirUsuario("dinero_editar");
  const tipo = (await searchParams).tipo === "ENTRADA" ? "ENTRADA" : "SALIDA";
  const [categorias, cuentas] = await Promise.all([
    db.categoriaDinero.findMany({ where: { activo: true }, orderBy: { id: "asc" } }),
    db.cuenta.findMany({ where: { activo: true }, orderBy: { id: "asc" } }),
  ]);
  return (
    <>
      <Encabezado titulo={tipo === "ENTRADA" ? "Entró dinero" : "Salió dinero"} subtitulo="Las ventas, los pagos a clientes y los gastos de transporte se registran solos. Aquí va lo demás." volver="/dinero" migas={[{ texto: "Dinero", href: "/dinero" }, { texto: "Registrar" }]} />
      <FormMovimiento tipo={tipo} hoy={hoy()} categorias={categorias.map((c) => ({ id: c.id, nombre: c.nombre, tipo: c.tipo }))} cuentas={cuentas.map((c) => ({ id: c.id, nombre: c.nombre }))} />
    </>
  );
}
