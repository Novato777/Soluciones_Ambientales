import { Home, UtensilsCrossed, Building2, Store, Croissant, type LucideIcon } from "lucide-react";

/** Ícono según el tipo de cliente (para leer menos). */
export function iconoTipo(nombre: string): LucideIcon {
  const n = nombre.toLowerCase();
  if (n.includes("hogar") || n.includes("casa")) return Home;
  if (n.includes("panad") || n.includes("asadero")) return Croissant;
  if (n.includes("restaur") || n.includes("comida")) return UtensilsCrossed;
  if (n.includes("empresa") || n.includes("hotel") || n.includes("colegio")) return Building2;
  return Store;
}
