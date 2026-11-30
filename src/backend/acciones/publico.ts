"use server";
import { notificar } from "../notificaciones";
// Acciones de las páginas públicas (sin iniciar sesión). Nunca devuelven datos
// de otros clientes ni detalles internos.
import { db } from "../db";
import { normalizarCelular, MSG_CELULAR } from "../formato";
import { hoy, fechaDe } from "../fechas";
import { cargarContexto, ErrorCampos, ErrorUsuario } from "../operaciones/base";
import { crearRecoleccion } from "../operaciones/recolecciones";
import { iniciarPortal, cerrarPortal } from "../sesion";
import { ejecutar, type Resultado } from "./resultado";

export interface ClienteConocido {
  nombre: string;
  direccion: string;
  barrio: string;
  ciudad: string;
  lat: number;
  lng: number;
  referencias: string;
  materiales: { materialId: number; cantidad: number }[];
}

export async function consultarNumero(telefono: string): Promise<Resultado<ClienteConocido | null>> {
  return ejecutar(async () => {
    const t = normalizarCelular(telefono);
    if (!t) throw new ErrorCampos({ whatsapp: MSG_CELULAR });
    const c = await db.cliente.findUnique({ where: { whatsapp: t }, include: { materiales: true } });
    if (!c || c.archivado) return { datos: null };
    return {
      datos: {
        nombre: c.nombre, direccion: c.direccion, barrio: c.barrio, ciudad: c.ciudad, lat: c.lat, lng: c.lng, referencias: c.referencias,
        materiales: c.materiales.map((m) => ({ materialId: m.materialId, cantidad: m.cantidadHabitual })),
      },
    };
  });
}

export interface SolicitudPublica {
  whatsapp: string;
  nombre: string;
  tipo: "HOGAR" | "COMIDA" | "NEGOCIO";
  items: { materialId: number; cantidad: number }[];
  direccion: string;
  barrio: string;
  referencias: string;
  lat: number;
  lng: number;
  fecha: string;
  franja: "MANANA" | "TARDE";
  comentarios: string;
  foto: string | null;
  sitioWeb: string; // campo trampa (honeypot): las personas no lo ven ni lo llenan
}

export async function enviarSolicitud(d: SolicitudPublica): Promise<Resultado<{ codigo: string }>> {
  return ejecutar(async () => {
    if (d.sitioWeb) throw new ErrorUsuario("No pudimos recibir la solicitud. Escríbenos por WhatsApp.");
    const t = normalizarCelular(d.whatsapp);
    if (!t) throw new ErrorCampos({ whatsapp: MSG_CELULAR });
    const items = d.items.filter((i) => i.cantidad > 0);
    if (!items.length) throw new ErrorUsuario("Elige al menos un material y su cantidad aproximada.");
    if (d.direccion.trim().length < 3) throw new ErrorCampos({ direccion: "Escribe tu dirección. Ejemplo: Carrera 7 # 19-42" });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.fecha) || d.fecha < hoy()) throw new ErrorUsuario("Elige el día para la recolección.");
    const empresa = await db.empresa.findUniqueOrThrow({ where: { id: 1 } });

    let cliente = await db.cliente.findUnique({ where: { whatsapp: t } });
    if (cliente) {
      const inicio = new Date(`${hoy()}T00:00:00-05:00`);
      const deHoy = await db.recoleccion.count({ where: { clienteId: cliente.id, origen: "ENLACE", creadoEn: { gte: inicio } } });
      if (deHoy >= empresa.limiteSolicitudesDia) throw new ErrorUsuario("Ya recibimos tus solicitudes de hoy. Si necesitas cambiar algo, escríbenos por WhatsApp.");
      const abierta = await db.recoleccion.findFirst({ where: { clienteId: cliente.id, estado: { in: ["NUEVA", "PROGRAMADA"] }, origen: "ENLACE" } });
      if (abierta && fechaDe(abierta.creadoEn) === hoy()) throw new ErrorUsuario(`Ya tienes una solicitud en curso (código ${abierta.codigo}). Puedes ver su estado en la página de seguimiento.`);
    }

    const codigo = await db.$transaction(async (tx) => {
      if (!cliente) {
        if (d.nombre.trim().length < 2) throw new ErrorCampos({ nombre: "Escribe tu nombre o el nombre de tu negocio." });
        const nombreTipo = d.tipo === "HOGAR" ? "Hogar" : d.tipo === "COMIDA" ? "Restaurante" : "Empresa";
        const tipo = (await tx.tipoCliente.findFirst({ where: { nombre: nombreTipo, activo: true } })) ?? (await tx.tipoCliente.findFirstOrThrow({ where: { activo: true } }));
        cliente = await tx.cliente.create({
          data: {
            nombre: d.nombre.trim().slice(0, 120), tipoClienteId: tipo.id, whatsapp: t, direccion: d.direccion.trim().slice(0, 200), barrio: d.barrio.trim().slice(0, 80),
            ciudad: empresa.ciudadBase, lat: d.lat, lng: d.lng, referencias: d.referencias.trim().slice(0, 200), reconocimiento: tipo.reconocimientoPorDefecto,
            notas: "Se registró desde el enlace para pedir recolección.",
            materiales: { create: items.map((i) => ({ materialId: i.materialId, cantidadHabitual: i.cantidad })) },
          },
        });
      } else if (d.direccion.trim() && d.direccion.trim() !== cliente.direccion) {
        // Si el cliente cambió la dirección, se deja anotado para que el equipo la revise.
        d.comentarios = `${d.comentarios}\nDirección indicada en esta solicitud: ${d.direccion.trim()} ${d.barrio.trim()} (${d.referencias.trim()})`.trim();
      }
      const ctx = await cargarContexto(tx);
      const r = await crearRecoleccion(tx, ctx, {
        clienteId: cliente.id, origen: "ENLACE", items, fechaSolicitada: d.fecha, franjaSolicitada: d.franja, comentarios: d.comentarios.slice(0, 600),
        fotoSolicitud: d.foto && d.foto.startsWith("data:image/") && d.foto.length < 2_500_000 ? d.foto : null,
      }, null);
      return r.codigo;
    });
    notificar({ rol: "ADMIN" }, { titulo: "📥 Pedido nuevo", cuerpo: `${cliente!.nombre} pidió una recolección (${codigo}).`, url: "/recolecciones", etiqueta: "pedidos", importante: true });
    return { datos: { codigo } };
  });
}

// ---------------- Portal del cliente ----------------

export async function pedirCodigoPortal(telefono: string): Promise<Resultado> {
  return ejecutar(async () => {
    const t = normalizarCelular(telefono);
    if (!t) throw new ErrorCampos({ whatsapp: MSG_CELULAR });
    // No se revela si el número existe o no.
    return { mensaje: "Si tu número está registrado, te enviaremos un código de 6 números por WhatsApp." };
  });
}

export async function entrarPortal(telefono: string, codigo: string): Promise<Resultado> {
  return ejecutar(async () => {
    const t = normalizarCelular(telefono);
    if (!t) throw new ErrorCampos({ whatsapp: MSG_CELULAR });
    const c = await db.cliente.findUnique({ where: { whatsapp: t } });
    const empresa = await db.empresa.findUniqueOrThrow({ where: { id: 1 } });
    const valido = c && !c.archivado && (codigo === empresa.codigoDemoPortal || (c.portalCodigo === codigo && c.portalCodigoExpira && c.portalCodigoExpira > new Date()));
    if (!valido) throw new ErrorUsuario("El número o el código no coinciden. Revisa e inténtalo de nuevo.");
    await db.cliente.update({ where: { id: c!.id }, data: { portalCodigo: null, portalCodigoExpira: null } });
    await iniciarPortal(c!.id);
    return {};
  });
}

export async function salirPortal(): Promise<void> {
  await cerrarPortal();
}
