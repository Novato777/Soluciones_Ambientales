// servicioDeMensajes: capa única para enviar mensajes.
// Hoy usa enlaces "clic para chatear" (wa.me) sin costo. En el futuro se puede
// cambiar a la API oficial de WhatsApp Business implementando la misma interfaz,
// sin tocar las pantallas.

export interface MensajeSaliente {
  telefono: string; // +57XXXXXXXXXX
  texto: string;
}

export interface ResultadoEnvio {
  /** Si el proveedor necesita que la persona abra un enlace (wa.me). */
  enlace?: string;
  /** Si el proveedor envía solo (API oficial). */
  enviado?: boolean;
}

export interface ProveedorMensajes {
  nombre: string;
  preparar(m: MensajeSaliente): ResultadoEnvio;
}

export const proveedorEnlaceWhatsApp: ProveedorMensajes = {
  nombre: "WHATSAPP_ENLACE",
  preparar(m) {
    return { enlace: enlaceWhatsApp(m.telefono, m.texto) };
  },
};

export function enlaceWhatsApp(telefono: string, texto?: string): string {
  const numero = (telefono || "").replace(/\D/g, "");
  const conPais = numero.length === 10 ? `57${numero}` : numero;
  return `https://wa.me/${conPais}${texto ? `?text=${encodeURIComponent(texto)}` : ""}`;
}

export const servicioDeMensajes = {
  proveedor: proveedorEnlaceWhatsApp as ProveedorMensajes,
  preparar(m: MensajeSaliente): ResultadoEnvio {
    return this.proveedor.preparar(m);
  },
};
