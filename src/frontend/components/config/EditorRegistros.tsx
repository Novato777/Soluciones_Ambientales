"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Archive, ArchiveRestore, Pencil, Plus, Inbox } from "lucide-react";
import { ENTIDADES, type DefCampo } from "@/lib/entidades";
import { guardarRegistro, cambiarActivo } from "@/lib/acciones/configuracion";
import { dinero, mostrarCelular, numero } from "@/lib/formato";
import { fechaCorta } from "@/lib/fechas";
import { Boton } from "../ui/Boton";
import { Modal } from "../ui/Modal";
import { Chip, EstadoVacio } from "../ui/basicos";
import { CampoDinero, CampoFoto, CampoNumero, CampoTelefono, Entrada, AreaTexto, Selector, Interruptor } from "../ui/campos";
import { useAccion, useCambiosSinGuardar } from "../ui/ganchos";
import { useAvisos } from "../ui/Avisos";

type Registro = Record<string, unknown> & { id: number };

export function EditorRegistros({ clave, registros, opciones = {}, titulo, sinTitulo, abrirNuevo }: {
  clave: string;
  abrirNuevo?: boolean; // abre el formulario de "Agregar" apenas carga (desde el botón Crear)
  registros: Registro[];
  opciones?: Record<string, { valor: string; texto: string }[]>;
  titulo?: string;
  sinTitulo?: boolean;
}) {
  const def = ENTIDADES[clave];
  const router = useRouter();
  const { avisar } = useAvisos();
  const [editando, setEditando] = useState<Registro | null | "nuevo">(abrirNuevo ? "nuevo" : null);
  const [verArchivados, setVerArchivados] = useState(false);
  const archivar = useAccion(cambiarActivo, { silencioso: true });

  const activos = registros.filter((r) => !def.campoActivo || r.activo !== false);
  const archivados = registros.filter((r) => def.campoActivo && r.activo === false);
  const lista = verArchivados ? archivados : activos;
  const enLista = def.campos.filter((c) => c.enLista);

  const valorTexto = (c: DefCampo, v: unknown): string => {
    if (v === null || v === undefined || v === "") return "—";
    if (c.tipo === "dinero") return dinero(Number(v));
    if (c.tipo === "numero") return numero(Number(v));
    if (c.tipo === "telefono") return mostrarCelular(String(v));
    if (c.tipo === "fecha") return fechaCorta(String(v));
    if (c.tipo === "booleano") return v ? "Sí" : "No";
    if (c.tipo === "seleccion") {
      const ops = c.opcionesDe ? opciones[c.opcionesDe] : c.opciones;
      return ops?.find((o) => String(o.valor) === String(v))?.texto ?? String(v);
    }
    return String(v);
  };

  const onArchivar = async (r: Registro, activo: boolean) => {
    const res = await archivar.ejecutar(clave, r.id, activo);
    if (res?.ok) {
      router.refresh();
      avisar(activo ? "Recuperado." : "Archivado.", {
        deshacer: async () => {
          await cambiarActivo(clave, r.id, !activo);
          router.refresh();
        },
      });
    } else if (res) avisar(res.error, { tono: "error" });
  };

  return (
    <section className="mb-8">
      {!sinTitulo && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-semibold">{titulo ?? def.titulo}</h2>
          <div className="flex flex-wrap gap-2">
            {def.campoActivo && archivados.length > 0 && (
              <Boton variante="fantasma" onClick={() => setVerArchivados((v) => !v)} icono={<Archive className="size-5" />}>
                {verArchivados ? "Ver activos" : `Archivados (${archivados.length})`}
              </Boton>
            )}
            <Boton onClick={() => setEditando("nuevo")} icono={<Plus className="size-5" />}>Agregar {def.singular}</Boton>
          </div>
        </div>
      )}
      {lista.length === 0 ? (
        <EstadoVacio icono={Inbox} titulo={verArchivados ? "No hay nada archivado" : def.vacio} accion={!verArchivados && <Boton onClick={() => setEditando("nuevo")} icono={<Plus className="size-5" />}>Agregar {def.singular}</Boton>} />
      ) : (
        <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
          {lista.map((r) => (
            <li key={r.id} className="flex flex-col gap-2 rounded-[12px] border border-borde bg-superficie p-4">
              <div className="flex items-start justify-between gap-2">
                <p className="text-lg font-semibold">{valorTexto(enLista[0], r[enLista[0].nombre])}</p>
                {verArchivados && <Chip tono="neutro">Archivado</Chip>}
              </div>
              <dl className="grid grid-cols-1 gap-x-4 gap-y-0.5 text-sm min-[420px]:grid-cols-2">
                {enLista.slice(1).map((c) => (
                  <div key={c.nombre} className="flex gap-1">
                    <dt className="text-texto-2">{c.etiqueta}:</dt>
                    <dd className="font-semibold">{valorTexto(c, r[c.nombre])}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-1 flex flex-wrap gap-2">
                {!verArchivados && <Boton variante="secundario" onClick={() => setEditando(r)} icono={<Pencil className="size-4" />}>Editar</Boton>}
                {def.campoActivo && (
                  <Boton variante="fantasma" onClick={() => onArchivar(r, verArchivados)} icono={verArchivados ? <ArchiveRestore className="size-4" /> : <Archive className="size-4" />}>
                    {verArchivados ? "Recuperar" : "Archivar"}
                  </Boton>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {editando && (
        <FormRegistro
          clave={clave}
          inicial={editando === "nuevo" ? null : editando}
          opciones={opciones}
          onCerrar={() => setEditando(null)}
          onGuardado={() => {
            setEditando(null);
            router.refresh();
          }}
        />
      )}
    </section>
  );
}

function FormRegistro({ clave, inicial, opciones, onCerrar, onGuardado }: { clave: string; inicial: Registro | null; opciones: Record<string, { valor: string; texto: string }[]>; onCerrar: () => void; onGuardado: () => void }) {
  const def = ENTIDADES[clave];
  const [datos, setDatos] = useState<Record<string, unknown>>(() => {
    const d: Record<string, unknown> = {};
    for (const c of def.campos) d[c.nombre] = inicial ? (c.tipo === "clave" ? "" : inicial[c.nombre] ?? "") : (c.porDefecto ?? (c.tipo === "booleano" ? false : ""));
    return d;
  });
  const [cambios, setCambios] = useState(false);
  const { ejecutar, cargando, campos } = useAccion(guardarRegistro);
  useCambiosSinGuardar(cambios);
  const set = (k: string, v: unknown) => {
    setDatos((d) => ({ ...d, [k]: v }));
    setCambios(true);
  };
  const guardar = async () => {
    const r = await ejecutar(clave, inicial?.id ?? null, datos);
    if (r?.ok) {
      setCambios(false);
      onGuardado();
    }
  };
  const cerrar = () => {
    if (cambios && !window.confirm("Tienes cambios sin guardar. ¿Quieres salir de todas formas?")) return;
    onCerrar();
  };

  return (
    <Modal
      abierto
      onCerrar={cerrar}
      titulo={inicial ? `Editar ${def.singular}` : `Agregar ${def.singular}`}
      pie={
        <>
          <Boton variante="secundario" onClick={cerrar}>Cancelar</Boton>
          <Boton onClick={guardar} cargando={cargando}>Guardar</Boton>
        </>
      }
    >
      <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); guardar(); }}>
        {def.campos.map((c) => {
          const v = datos[c.nombre];
          const err = campos[c.nombre];
          const comun = { etiqueta: c.etiqueta, ayuda: c.ayuda, error: err, opcional: !c.requerido && c.tipo !== "booleano" };
          switch (c.tipo) {
            case "dinero":
              return <CampoDinero key={c.nombre} {...comun} valor={v === "" || v === null ? null : Number(v)} onCambio={(x) => set(c.nombre, x)} />;
            case "numero":
              return <CampoNumero key={c.nombre} {...comun} decimales={c.decimales} valor={v === "" || v === null ? null : Number(v)} onCambio={(x) => set(c.nombre, x)} />;
            case "telefono":
              return <CampoTelefono key={c.nombre} {...comun} valor={String(v ?? "")} onCambio={(x) => set(c.nombre, x)} />;
            case "booleano":
              return <Interruptor key={c.nombre} etiqueta={c.etiqueta} ayuda={c.ayuda} valor={!!v} onCambio={(x) => set(c.nombre, x)} />;
            case "seleccion":
              return <Selector key={c.nombre} {...comun} value={String(v ?? "")} onChange={(e) => set(c.nombre, e.target.value)} vacio={c.requerido ? "Elige una opción" : "Ninguno"} opciones={(c.opcionesDe ? opciones[c.opcionesDe] : c.opciones) ?? []} />;
            case "fecha":
              return <Entrada key={c.nombre} {...comun} type="date" value={String(v ?? "")} onChange={(e) => set(c.nombre, e.target.value)} />;
            case "area":
              return <AreaTexto key={c.nombre} {...comun} value={String(v ?? "")} onChange={(e) => set(c.nombre, e.target.value)} />;
            case "foto":
              return <CampoFoto key={c.nombre} etiqueta={c.etiqueta} valor={v ? String(v) : null} onCambio={(x) => set(c.nombre, x)} />;
            case "clave":
              return <Entrada key={c.nombre} {...comun} type="password" autoComplete="new-password" opcional={!!inicial} value={String(v ?? "")} onChange={(e) => set(c.nombre, e.target.value)} />;
            default:
              return <Entrada key={c.nombre} {...comun} value={String(v ?? "")} onChange={(e) => set(c.nombre, e.target.value)} />;
          }
        })}
        <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
      </form>
    </Modal>
  );
}
