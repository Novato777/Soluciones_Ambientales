import {
  Palette, Recycle, Users, Bell, MessageCircle, UserCog, Wallet, Warehouse, Truck, FileBadge, Award, QrCode, RotateCcw, History,
} from "lucide-react";

export const SECCIONES = [
  { clave: "identidad", titulo: "Identidad de la empresa", texto: "Nombre, logo, colores y WhatsApp.", icono: Palette },
  { clave: "materiales", titulo: "Materiales", texto: "Precios, puntos y frecuencia.", icono: Recycle },
  { clave: "tipos-cliente", titulo: "Tipos de cliente", texto: "Hogar, restaurante, hotel…", icono: Users },
  { clave: "recordatorios", titulo: "Recordatorios", texto: "Cada cuánto y cuándo avisar.", icono: Bell },
  { clave: "mensajes", titulo: "Mensajes de WhatsApp", texto: "Los textos que se envían.", icono: MessageCircle },
  { clave: "usuarios", titulo: "Usuarios y conductores", texto: "Crear accesos con correo y contraseña.", icono: UserCog },
  { clave: "dinero", titulo: "Cuentas de dinero", texto: "Caja, Nequi, banco y categorías.", icono: Wallet },
  { clave: "operacion", titulo: "Bodega y equipos", texto: "Ubicaciones, prensa y combustible.", icono: Warehouse },
  { clave: "transporte", titulo: "Vehículos y fletes", texto: "Placas, SOAT y tarifas.", icono: Truck, href: "/transporte" },
  { clave: "certificados", titulo: "Certificados", texto: "Texto, firma y consecutivo.", icono: FileBadge },
  { clave: "puntos", titulo: "Puntos Verdes", texto: "Niveles y bonos.", icono: Award },
  { clave: "enlace", titulo: "Enlace y código QR", texto: "Para que los clientes pidan solos.", icono: QrCode },
  { clave: "historial", titulo: "Historial de cambios", texto: "Quién cambió qué.", icono: History },
  { clave: "demo", titulo: "Datos de demostración", texto: "Volver a los datos de ejemplo.", icono: RotateCcw },
];

/** Grupos para la pantalla de Ajustes (más fácil de encontrar). */
export const GRUPOS_AJUSTES: { titulo: string; claves: string[] }[] = [
  { titulo: "Tu empresa", claves: ["identidad", "enlace", "usuarios", "certificados"] },
  { titulo: "Clientes y avisos", claves: ["materiales", "tipos-cliente", "recordatorios", "mensajes", "puntos"] },
  { titulo: "Bodega, vehículos y dinero", claves: ["operacion", "transporte", "dinero"] },
  { titulo: "Sistema", claves: ["historial", "demo"] },
];
