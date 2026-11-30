import {
  House, ClipboardList, Map, Bell, Users, Award, FileBadge, Warehouse, ShoppingCart, Truck, Wallet, Settings, CircleHelp, Ellipsis, Navigation, Receipt, UserCog,
  type LucideIcon,
} from "lucide-react";

// Menús del sistema (se usan en el servidor y en el navegador).
// Nombres de una o dos palabras + ícono + color: se entienden sin leer mucho.
export interface ItemMenu {
  href: string;
  texto: string;
  icono: LucideIcon;
  color?: string; // color del círculo en la cuadrícula de "Más"
  cuenta?: number;
}

export const MENU_ADMIN: { grupo: string; items: ItemMenu[] }[] = [
  { grupo: "Día a día", items: [
    { href: "/inicio", texto: "Inicio", icono: House, color: "#1b7a4b" },
    { href: "/recolecciones", texto: "Pedidos", icono: ClipboardList, color: "#d98e04" },
    { href: "/mapa", texto: "Mapa y rutas", icono: Map, color: "#2a7ab8" },
    { href: "/recordatorios", texto: "Recordar", icono: Bell, color: "#c2410c" },
  ] },
  { grupo: "Clientes", items: [
    { href: "/clientes", texto: "Clientes", icono: Users, color: "#1b7a4b" },
    { href: "/puntos", texto: "Puntos", icono: Award, color: "#8e5bd6" },
    { href: "/certificados", texto: "Certificados", icono: FileBadge, color: "#2f6fdb" },
  ] },
  { grupo: "Negocio", items: [
    { href: "/inventario", texto: "Bodega", icono: Warehouse, color: "#7a5a3a" },
    { href: "/comercio", texto: "Ventas", icono: ShoppingCart, color: "#1e9e5a" },
    { href: "/transporte", texto: "Vehículos", icono: Truck, color: "#475569" },
    { href: "/dinero", texto: "Dinero", icono: Wallet, color: "#0f8a6a" },
  ] },
  { grupo: "Ajustes", items: [
    { href: "/configuracion/usuarios", texto: "Usuarios", icono: UserCog, color: "#475569" },
    { href: "/configuracion", texto: "Ajustes", icono: Settings, color: "#5e6b63" },
    { href: "/ayuda", texto: "Ayuda", icono: CircleHelp, color: "#2f6fdb" },
  ] },
];

/** Menú inferior del celular. El botón central va en medio (lo pone Navegacion). */
export const INFERIOR_ADMIN: ItemMenu[] = [
  { href: "/inicio", texto: "Inicio", icono: House },
  { href: "/recolecciones", texto: "Pedidos", icono: ClipboardList },
  { href: "/mapa", texto: "Rutas", icono: Map },
  { href: "/mas", texto: "Más", icono: Ellipsis },
];

export const INFERIOR_OPERARIO: ItemMenu[] = [
  { href: "/inicio", texto: "Hoy", icono: House },
  { href: "/clientes", texto: "Clientes", icono: Users },
  { href: "/gastos", texto: "Gastos", icono: Receipt },
  { href: "/mas", texto: "Más", icono: Ellipsis },
];

export const CENTRAL_OPERARIO = { href: "/ruta", texto: "Navegar", icono: Navigation };
