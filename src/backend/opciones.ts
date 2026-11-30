// Opciones que se repiten en varios formularios (solo servidor).
import "server-only";
import { db } from "./db";
import { obtenerEmpresa } from "./datos";
import { proximosHabiles, reglasDesde, hoy, esDiaHabil } from "./fechas";

export async function opcionesProgramar() {
  const [operarios, vehiculos, empresa] = await Promise.all([
    db.usuario.findMany({ where: { rol: "OPERARIO", activo: true }, select: { id: true, nombre: true }, orderBy: { nombre: "asc" } }),
    db.vehiculo.findMany({ where: { activo: true }, select: { id: true, placa: true, tipo: true, conductorId: true }, orderBy: { id: "asc" } }),
    obtenerEmpresa(),
  ]);
  const reglas = reglasDesde(empresa.diasSinRecoleccion, empresa.usarFestivos);
  const H = hoy();
  const dias = [...(esDiaHabil(H, reglas) ? [H] : []), ...proximosHabiles(10, reglas)];
  return { operarios, vehiculos, dias };
}
