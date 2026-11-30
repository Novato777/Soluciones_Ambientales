"use server";
import { revalidatePath } from "next/cache";
import { db } from "../db";
import { iniciarSesion, requerirUsuario } from "../sesion";
import { registrarHistorial } from "../historial";
import { ENTIDADES } from "../entidades";
import { ErrorCampos, ErrorUsuario, recalcularEstimados } from "../operaciones/base";
import { normalizarCelular, MSG_CELULAR } from "../formato";
import { hashClave } from "../clave";
import { esHexValido } from "../color";
import { ejecutar, type Resultado } from "./resultado";
import { sembrarDemo } from "../demo/sembrar";

type Datos = Record<string, unknown>;


/** Valida y limpia los datos según la definición de la entidad. */
function limpiar(clave: string, datos: Datos, esNuevo: boolean) {
  const def = ENTIDADES[clave];
  if (!def) throw new ErrorUsuario("No se reconoce qué se quiere guardar.");
  const out: Datos = {};
  const errores: Record<string, string> = {};
  for (const c of def.campos) {
    let v = datos[c.nombre];
    const vacio = v === undefined || v === null || v === "";
    if (c.tipo === "clave") {
      if (vacio) {
        if (esNuevo) errores[c.nombre] = "Escribe una contraseña de mínimo 6 caracteres.";
        continue;
      }
      if (String(v).length < 6) errores[c.nombre] = "La contraseña debe tener mínimo 6 caracteres.";
      else out[c.nombre] = hashClave(String(v));
      continue;
    }
    if (vacio) {
      if (c.requerido) errores[c.nombre] = `Falta: ${c.etiqueta.toLowerCase()}.`;
      out[c.nombre] = c.tipo === "booleano" ? false : c.tipo === "texto" || c.tipo === "area" || c.tipo === "telefono" ? "" : null;
      continue;
    }
    switch (c.tipo) {
      case "numero":
      case "dinero": {
        const n = Number(String(v).replace(",", "."));
        if (!Number.isFinite(n) || n < 0) errores[c.nombre] = `${c.etiqueta}: escribe un número válido (sin letras).`;
        else out[c.nombre] = c.tipo === "dinero" || !c.decimales ? (c.nombre === "capacidadKg" || c.nombre.startsWith("capacidad") ? n : Math.round(n)) : n;
        break;
      }
      case "telefono": {
        const t = normalizarCelular(String(v));
        if (!t) errores[c.nombre] = MSG_CELULAR;
        else out[c.nombre] = t;
        break;
      }
      case "booleano":
        out[c.nombre] = v === true || v === "true" || v === "on";
        break;
      case "seleccion":
        if (c.opcionesDe) out[c.nombre] = Number(v);
        else if (c.opciones && !c.opciones.some((o) => o.valor === v)) errores[c.nombre] = `Elige una opción para ${c.etiqueta.toLowerCase()}.`;
        else out[c.nombre] = v;
        break;
      case "fecha":
        if (!/^\d{4}-\d{2}-\d{2}$/.test(String(v))) errores[c.nombre] = "Elige una fecha válida.";
        else out[c.nombre] = v;
        break;
      case "color":
        if (!esHexValido(String(v))) errores[c.nombre] = "Elige un color válido.";
        else out[c.nombre] = v;
        break;
      default:
        out[c.nombre] = String(v).trim().slice(0, c.tipo === "foto" ? 3_000_000 : 2000);
    }
  }
  if (clave === "aliado" && out.pin && !/^\d{4,6}$/.test(String(out.pin))) errores.pin = "El PIN debe tener de 4 a 6 números.";
  if (clave === "usuario" && out.correo && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(out.correo))) errores.correo = "Escribe un correo válido. Ejemplo: nombre@empresa.co";
  if (clave === "usuario" && out.correo) out.correo = String(out.correo).toLowerCase();
  if (Object.keys(errores).length) throw new ErrorCampos(errores);
  return out;
}

// El editor genérico usa los delegados de Prisma por nombre.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const delegado = (modelo: string) => (db as any)[modelo];

export async function guardarRegistro(clave: string, id: number | null, datos: Datos): Promise<Resultado<{ id: number }>> {
  return ejecutar(async () => {
    const u = await requerirUsuario("administrar");
    const def = ENTIDADES[clave];
    const data = limpiar(clave, datos, !id);
    const r = await db.$transaction(async (tx) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const d = (tx as any)[def.modelo];
      const reg = id ? await d.update({ where: { id }, data }) : await d.create({ data });
      await registrarHistorial(tx, u, id ? `Editó ${def.singular}` : `Creó ${def.singular}`, def.modelo, reg.id, String(data.nombre ?? data.placa ?? data.destino ?? ""));
      return reg;
    });
    revalidatePath("/", "layout");
    const femenino = /ción$|a$/.test(def.singular);
    return { mensaje: id ? "Cambios guardados." : `Listo, se agregó ${femenino ? "la" : "el"} ${def.singular}.`, datos: { id: r.id as number } };
  });
}

export async function cambiarActivo(clave: string, id: number, activo: boolean): Promise<Resultado> {
  return ejecutar(async () => {
    const u = await requerirUsuario("administrar");
    const def = ENTIDADES[clave];
    if (!def?.campoActivo) throw new ErrorUsuario("Esto no se puede archivar.");
    if (clave === "usuario" && id === u.id && !activo) throw new ErrorUsuario("No puedes desactivar tu propio usuario.");
    await delegado(def.modelo).update({ where: { id }, data: { activo } });
    await registrarHistorial(db, u, activo ? `Recuperó ${def.singular}` : `Archivó ${def.singular}`, def.modelo, id);
    revalidatePath("/", "layout");
    return { mensaje: activo ? "Recuperado." : "Archivado." };
  });
}

// ---------------- Identidad de la empresa ----------------

export async function guardarIdentidad(d: {
  nombre: string; nit: string; direccion: string; ciudadBase: string; baseLat: number; baseLng: number; whatsapp: string; correo: string;
  representante: string; inscripcionGestor: string; colorPrimario: string; colorAcento: string; logoUrl: string | null;
}): Promise<Resultado> {
  return ejecutar(async () => {
    const u = await requerirUsuario("administrar");
    const campos: Record<string, string> = {};
    if (!d.nombre.trim()) campos.nombre = "Escribe el nombre de la empresa.";
    if (!d.ciudadBase.trim()) campos.ciudadBase = "Escribe la ciudad base.";
    const wa = normalizarCelular(d.whatsapp);
    if (!wa) campos.whatsapp = MSG_CELULAR;
    if (!esHexValido(d.colorPrimario)) campos.colorPrimario = "Elige un color principal válido.";
    if (!esHexValido(d.colorAcento)) campos.colorAcento = "Elige un color de acento válido.";
    if (!Number.isFinite(d.baseLat) || !Number.isFinite(d.baseLng)) campos.base = "Marca en el mapa desde dónde salen los vehículos.";
    if (Object.keys(campos).length) throw new ErrorCampos(campos);
    await db.empresa.update({
      where: { id: 1 },
      data: { ...d, nombre: d.nombre.trim(), whatsapp: wa!, logoUrl: d.logoUrl || null },
    });
    await registrarHistorial(db, u, "Cambió la identidad de la empresa", "Empresa", 1);
    revalidatePath("/", "layout");
    return { mensaje: "Listo. Los cambios ya se ven en todo el sistema." };
  });
}

// ---------------- Materiales ----------------

export async function guardarMaterial(id: number | null, d: {
  nombre: string; icono: string; color: string; unidad: string; factorKgPorLitro: number | null; precioCompra: number; puntosPorUnidad: number;
  frecuenciaDias: number; factorAgua: number; factorCO2: number; prensable: boolean; activo: boolean;
}): Promise<Resultado> {
  return ejecutar(async () => {
    const u = await requerirUsuario("administrar");
    if (!d.nombre.trim()) throw new ErrorUsuario("Escribe el nombre del material.");
    if (!esHexValido(d.color)) throw new ErrorUsuario("Elige un color válido.");
    if (!(d.frecuenciaDias > 0)) throw new ErrorUsuario("La frecuencia debe ser de al menos 1 día.");
    if (id) {
      const m = await db.material.findUniqueOrThrow({ where: { id } });
      if (m.proximamente && d.activo) throw new ErrorUsuario("Este material está marcado como \"Próximamente\" y se activará en una versión futura.");
      await db.material.update({ where: { id }, data: { ...d, nombre: d.nombre.trim() } });
    } else {
      const clave = d.nombre.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").slice(0, 30) + "-" + Date.now().toString(36);
      await db.material.create({ data: { ...d, clave, orden: 50 } });
    }
    await recalcularEstimados(db);
    await registrarHistorial(db, u, id ? "Editó material" : "Creó material", "Material", id, d.nombre);
    revalidatePath("/", "layout");
    return { mensaje: "Material guardado." };
  });
}

// ---------------- Mensajes, recordatorios, certificados y puntos ----------------

export async function guardarPlantilla(clave: string, texto: string): Promise<Resultado> {
  return ejecutar(async () => {
    const u = await requerirUsuario("administrar");
    if (texto.trim().length < 10) throw new ErrorUsuario("El mensaje es muy corto. Escribe al menos una frase.");
    await db.plantillaMensaje.update({ where: { clave }, data: { texto: texto.trim() } });
    await registrarHistorial(db, u, "Editó plantilla de mensaje", "PlantillaMensaje", null, clave);
    return { mensaje: "Mensaje guardado." };
  });
}

export async function guardarAjustesRecordatorios(d: { diasAvisoDefecto: number; diasSinRecoleccion: number[]; usarFestivos: boolean; frecuencias: { tipoClienteId: number; materialId: number; dias: number | null }[] }): Promise<Resultado> {
  return ejecutar(async () => {
    const u = await requerirUsuario("administrar");
    if (!(d.diasAvisoDefecto >= 0 && d.diasAvisoDefecto <= 7)) throw new ErrorUsuario("Los días de aviso deben estar entre 0 y 7.");
    await db.$transaction(async (tx) => {
      await tx.empresa.update({ where: { id: 1 }, data: { diasAvisoDefecto: d.diasAvisoDefecto, diasSinRecoleccion: d.diasSinRecoleccion.join(","), usarFestivos: d.usarFestivos } });
      for (const f of d.frecuencias) {
        const where = { tipoClienteId_materialId: { tipoClienteId: f.tipoClienteId, materialId: f.materialId } };
        if (!f.dias) await tx.frecuenciaDefecto.deleteMany({ where: { tipoClienteId: f.tipoClienteId, materialId: f.materialId } });
        else await tx.frecuenciaDefecto.upsert({ where, create: { tipoClienteId: f.tipoClienteId, materialId: f.materialId, dias: f.dias }, update: { dias: f.dias } });
      }
      await tx.recordatorio.updateMany({ where: { estado: "PENDIENTE" }, data: { diasAviso: d.diasAvisoDefecto } });
      await registrarHistorial(tx, u, "Cambió ajustes de recordatorios", "Empresa", 1);
    });
    revalidatePath("/", "layout");
    return { mensaje: "Ajustes de recordatorios guardados." };
  });
}

export async function guardarAjustesCertificados(d: { plantillaCertificado: string; piePaginaCertificado: string; responsableCertificados: string; cargoResponsable: string; consecutivoInicial: number; firmaUrl: string | null; inscripcionGestor: string }): Promise<Resultado> {
  return ejecutar(async () => {
    const u = await requerirUsuario("administrar");
    if (d.plantillaCertificado.trim().length < 30) throw new ErrorUsuario("El texto principal del certificado es muy corto.");
    if (!(d.consecutivoInicial >= 1)) throw new ErrorUsuario("El consecutivo inicial debe ser 1 o más.");
    await db.empresa.update({ where: { id: 1 }, data: d });
    await registrarHistorial(db, u, "Cambió la plantilla de certificados", "Empresa", 1);
    return { mensaje: "Plantilla de certificados guardada." };
  });
}

export async function guardarAjustesPuntos(d: { programaPuntos: string; nivelesJson: string; bonoPrimera: number; bonoPuntual: number; vecesPuntual: number; bonoReferido: number; vencimientoPuntosMeses: number; puntos: { id: number; puntosPorUnidad: number }[] }): Promise<Resultado> {
  return ejecutar(async () => {
    const u = await requerirUsuario("administrar");
    if (!d.programaPuntos.trim()) throw new ErrorUsuario("Escribe el nombre del programa de puntos.");
    const { puntos, ...resto } = d;
    await db.$transaction(async (tx) => {
      await tx.empresa.update({ where: { id: 1 }, data: resto });
      for (const p of puntos) await tx.material.update({ where: { id: p.id }, data: { puntosPorUnidad: p.puntosPorUnidad } });
      await registrarHistorial(tx, u, "Cambió ajustes de Puntos Verdes", "Empresa", 1);
    });
    revalidatePath("/", "layout");
    return { mensaje: "Ajustes de puntos guardados." };
  });
}

export async function guardarAjustesOperacion(d: { precioGalon: number; factorCalle: number; picoPlacaTexto: string; fuentesPreciosTexto: string; limiteSolicitudesDia: number }): Promise<Resultado> {
  return ejecutar(async () => {
    const u = await requerirUsuario("administrar");
    if (!(d.precioGalon > 0)) throw new ErrorUsuario("Escribe el precio del galón.");
    if (!(d.factorCalle >= 1 && d.factorCalle <= 3)) throw new ErrorUsuario("El factor de calle debe estar entre 1 y 3 (recomendado 1,3).");
    await db.empresa.update({ where: { id: 1 }, data: d });
    await registrarHistorial(db, u, "Cambió ajustes de operación", "Empresa", 1);
    revalidatePath("/", "layout");
    return { mensaje: "Ajustes guardados." };
  });
}

export async function reiniciarDemo(): Promise<Resultado> {
  return ejecutar(async () => {
    await requerirUsuario("administrar");
    await sembrarDemo(db);
    // Los usuarios se crean de nuevo: se vuelve a entrar como el administrador de la demo.
    const admin = await db.usuario.findUnique({ where: { correo: "admin@demo.co" } });
    if (admin) await iniciarSesion(admin.id);
    revalidatePath("/", "layout");
    return { mensaje: "Listo. Se cargaron de nuevo los datos de demostración." };
  });
}
