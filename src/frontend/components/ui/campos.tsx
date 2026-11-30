"use client";
// Campos de formulario "a prueba de tontos": etiquetas claras, ayudas,
// formato automático y mensajes que dicen cómo arreglar el error.
import { useId, useState, type ReactNode, type ComponentProps } from "react";
import clsx from "clsx";
import { Camera, Check, Minus, Plus, X, CircleAlert } from "lucide-react";
import { dinero, mostrarCelular, soloDigitos } from "@/lib/formato";

const claseEntrada = (error?: string | null) =>
  clsx(
    "min-h-12 w-full rounded-[10px] border bg-superficie px-3 text-base text-texto placeholder:text-[#8a958e]",
    error ? "border-peligro ring-1 ring-peligro" : "border-[#c9cfc8] focus:border-primario",
  );

export function Campo({ etiqueta, ayuda, error, opcional, children, htmlFor }: { etiqueta: string; ayuda?: ReactNode; error?: string | null; opcional?: boolean; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="font-semibold">
        {etiqueta} {opcional && <span className="font-normal text-texto-2">(opcional)</span>}
      </label>
      {children}
      {error ? (
        <p className="flex items-start gap-1.5 text-sm font-semibold text-peligro-texto" role="alert">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> {error}
        </p>
      ) : (
        ayuda && <p className="text-sm text-texto-2">{ayuda}</p>
      )}
    </div>
  );
}

type BaseProps = { etiqueta: string; ayuda?: ReactNode; error?: string | null; opcional?: boolean };

export function Entrada({ etiqueta, ayuda, error, opcional, className, ...rest }: BaseProps & ComponentProps<"input">) {
  const id = useId();
  return (
    <Campo etiqueta={etiqueta} ayuda={ayuda} error={error} opcional={opcional} htmlFor={id}>
      <input id={id} className={clsx(claseEntrada(error), className)} aria-invalid={!!error} {...rest} />
    </Campo>
  );
}

export function AreaTexto({ etiqueta, ayuda, error, opcional, ...rest }: BaseProps & ComponentProps<"textarea">) {
  const id = useId();
  return (
    <Campo etiqueta={etiqueta} ayuda={ayuda} error={error} opcional={opcional} htmlFor={id}>
      <textarea id={id} rows={3} className={clsx(claseEntrada(error), "py-2")} aria-invalid={!!error} {...rest} />
    </Campo>
  );
}

export function Selector({ etiqueta, ayuda, error, opcional, opciones, vacio, ...rest }: BaseProps & ComponentProps<"select"> & { opciones: { valor: string | number; texto: string }[]; vacio?: string }) {
  const id = useId();
  return (
    <Campo etiqueta={etiqueta} ayuda={ayuda} error={error} opcional={opcional} htmlFor={id}>
      <select id={id} className={claseEntrada(error)} aria-invalid={!!error} {...rest}>
        {vacio !== undefined && <option value="">{vacio}</option>}
        {opciones.map((o) => (
          <option key={o.valor} value={o.valor}>{o.texto}</option>
        ))}
      </select>
    </Campo>
  );
}

/** Dinero: se escribe solo con números y se ve como $ 1.250.000 mientras se escribe. */
export function CampoDinero({ etiqueta, ayuda, error, opcional, valor, onCambio, placeholder, disabled }: BaseProps & { valor: number | null; onCambio: (v: number | null) => void; placeholder?: string; disabled?: boolean }) {
  const id = useId();
  return (
    <Campo etiqueta={etiqueta} ayuda={ayuda} error={error} opcional={opcional} htmlFor={id}>
      <input
        id={id}
        inputMode="numeric"
        autoComplete="off"
        className={clsx(claseEntrada(error), "cifra")}
        value={valor === null || Number.isNaN(valor) ? "" : dinero(valor)}
        placeholder={placeholder ?? "$ 0"}
        disabled={disabled}
        aria-invalid={!!error}
        onChange={(e) => {
          const d = soloDigitos(e.target.value).slice(0, 12);
          onCambio(d === "" ? null : Number(d));
        }}
      />
    </Campo>
  );
}

/** Cantidad con coma decimal: "12,5". */
export function CampoNumero({ etiqueta, ayuda, error, opcional, valor, onCambio, unidad, decimales = true }: BaseProps & { valor: number | null; onCambio: (v: number | null) => void; unidad?: string; decimales?: boolean }) {
  const id = useId();
  const fmt = (v: number | null) => (v === null ? "" : String(v).replace(".", ","));
  const [texto, setTexto] = useState(fmt(valor));
  // Si el valor cambia desde afuera, se refleja en el campo.
  const leido = texto === "" ? null : Number(texto.replace(",", "."));
  const mostrado = leido === valor ? texto : fmt(valor);
  return (
    <Campo etiqueta={etiqueta} ayuda={ayuda} error={error} opcional={opcional} htmlFor={id}>
      <div className="relative">
        <input
          id={id}
          inputMode={decimales ? "decimal" : "numeric"}
          autoComplete="off"
          className={clsx(claseEntrada(error), "cifra", unidad && "pr-20")}
          value={mostrado}
          aria-invalid={!!error}
          onChange={(e) => {
            let t = e.target.value.replace(/\./g, ",").replace(decimales ? /[^\d,]/g : /\D/g, "");
            const partes = t.split(",");
            if (partes.length > 2) t = partes[0] + "," + partes.slice(1).join("");
            t = t.slice(0, 10);
            setTexto(t);
            const n = Number(t.replace(",", "."));
            onCambio(t === "" || Number.isNaN(n) ? null : n);
          }}
        />
        {unidad && <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-texto-2">{unidad}</span>}
      </div>
    </Campo>
  );
}

/** WhatsApp: 10 números; se muestra 300 123 4567. */
export function CampoTelefono({ etiqueta, ayuda, error, opcional, valor, onCambio, onBlur, autoFocus }: BaseProps & { valor: string; onCambio: (v: string) => void; onBlur?: () => void; autoFocus?: boolean }) {
  const id = useId();
  return (
    <Campo etiqueta={etiqueta} ayuda={ayuda ?? "10 números. Ejemplo: 300 123 4567"} error={error} opcional={opcional} htmlFor={id}>
      <input
        id={id}
        type="tel"
        inputMode="numeric"
        autoComplete="tel-national"
        autoFocus={autoFocus}
        className={clsx(claseEntrada(error), "cifra text-lg")}
        placeholder="300 123 4567"
        value={mostrarCelular(valor)}
        aria-invalid={!!error}
        onBlur={onBlur}
        onChange={(e) => {
          let d = soloDigitos(e.target.value);
          if (d.length > 10 && d.startsWith("57")) d = d.slice(2);
          onCambio(d.slice(0, 10));
        }}
      />
    </Campo>
  );
}

/** Botones + / - grandes con el número en el medio. */
export function Contador({ etiqueta, valor, onCambio, paso = 1, min = 0, unidad, ayuda, grande }: { etiqueta: string; valor: number; onCambio: (v: number) => void; paso?: number; min?: number; unidad?: string; ayuda?: ReactNode; grande?: boolean }) {
  const id = useId();
  const [texto, setTexto] = useState<string | null>(null);
  const tam = grande ? "size-14" : "size-12";
  const redondear = (n: number) => Math.round(n * 10) / 10;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-semibold">{etiqueta}</label>
      <div className="flex items-center gap-2">
        <button type="button" className={clsx(tam, "flex shrink-0 items-center justify-center rounded-[10px] border border-borde bg-superficie hover:bg-fondo")} aria-label={`Quitar ${paso}`} onClick={() => onCambio(Math.max(min, redondear(valor - paso)))}>
          <Minus className="size-6" />
        </button>
        <div className="relative flex-1">
          <input
            id={id}
            inputMode="decimal"
            className={clsx(claseEntrada(), "cifra text-center text-xl font-semibold", grande && "min-h-14", unidad && "pr-16")}
            value={texto ?? String(valor).replace(".", ",")}
            onFocus={(e) => e.target.select()}
            onChange={(e) => {
              const t = e.target.value.replace(/\./g, ",").replace(/[^\d,]/g, "").slice(0, 8);
              setTexto(t);
              const n = Number(t.replace(",", "."));
              if (!Number.isNaN(n)) onCambio(Math.max(min, n));
            }}
            onBlur={() => setTexto(null)}
          />
          {unidad && <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-texto-2">{unidad}</span>}
        </div>
        <button type="button" className={clsx(tam, "flex shrink-0 items-center justify-center rounded-[10px] bg-primario text-sobre-primario hover:bg-primario-oscuro")} aria-label={`Sumar ${paso}`} onClick={() => onCambio(redondear(valor + paso))}>
          <Plus className="size-6" />
        </button>
      </div>
      {ayuda && <p className="text-sm text-texto-2">{ayuda}</p>}
    </div>
  );
}

/** Tarjetas grandes seleccionables (en vez de escribir texto). */
export function OpcionesTarjeta<T extends string | number>({ etiqueta, opciones, valor, onCambio, multiple, columnas = 2, error }: {
  etiqueta?: string;
  opciones: { valor: T; texto: string; detalle?: string; icono?: ReactNode; desactivado?: boolean }[];
  valor: T | T[] | null;
  onCambio: (v: T | T[]) => void;
  multiple?: boolean;
  columnas?: 1 | 2 | 3 | 4;
  error?: string | null;
}) {
  const esta = (v: T) => (Array.isArray(valor) ? valor.includes(v) : valor === v);
  return (
    <fieldset className="flex flex-col gap-1.5">
      {etiqueta && <legend className="mb-1.5 font-semibold">{etiqueta}</legend>}
      <div className={clsx("grid gap-2", columnas === 1 && "grid-cols-1", columnas === 2 && "grid-cols-1 min-[400px]:grid-cols-2", columnas === 3 && "grid-cols-2 sm:grid-cols-3", columnas === 4 && "grid-cols-2 sm:grid-cols-4")}>
        {opciones.map((o) => {
          const sel = esta(o.valor);
          return (
            <button
              key={String(o.valor)}
              type="button"
              disabled={o.desactivado}
              aria-pressed={sel}
              onClick={() => {
                if (multiple) {
                  const arr = Array.isArray(valor) ? valor : [];
                  onCambio(sel ? arr.filter((x) => x !== o.valor) : [...arr, o.valor]);
                } else onCambio(o.valor);
              }}
              className={clsx(
                "relative flex min-h-14 items-center gap-3 rounded-[12px] border-2 px-3 py-2 text-left transition-colors",
                sel ? "border-primario bg-primario-suave" : "border-borde bg-superficie hover:border-[#b9c2bb]",
                o.desactivado && "opacity-50",
              )}
            >
              {o.icono}
              <span className="flex min-w-0 flex-col">
                <span className="font-semibold">{o.texto}</span>
                {o.detalle && <span className="text-sm text-texto-2">{o.detalle}</span>}
              </span>
              {sel && (
                <span className="ml-auto flex size-6 shrink-0 items-center justify-center rounded-full bg-primario text-sobre-primario">
                  <Check className="size-4" aria-hidden />
                </span>
              )}
            </button>
          );
        })}
      </div>
      {error && <p className="text-sm font-semibold text-peligro-texto" role="alert">{error}</p>}
    </fieldset>
  );
}

/** Reduce una imagen a máximo 1000 px y la convierte a JPEG liviano. */
export async function comprimirImagen(archivo: File, max = 1000, calidad = 0.72): Promise<string> {
  const url = URL.createObjectURL(archivo);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = url;
    });
    const escala = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * escala);
    c.height = Math.round(img.height * escala);
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", calidad);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function CampoFoto({ etiqueta, valor, onCambio, ayuda, opcional = true }: { etiqueta: string; valor: string | null; onCambio: (v: string | null) => void; ayuda?: string; opcional?: boolean }) {
  const id = useId();
  const [error, setError] = useState<string | null>(null);
  return (
    <Campo etiqueta={etiqueta} opcional={opcional} ayuda={ayuda} error={error}>
      {valor ? (
        <div className="relative w-fit">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={valor} alt="Foto cargada" className="max-h-48 rounded-[10px] border border-borde" />
          <button type="button" onClick={() => onCambio(null)} className="absolute top-1 right-1 flex size-10 items-center justify-center rounded-full bg-black/60 text-white" aria-label="Quitar foto">
            <X className="size-5" />
          </button>
        </div>
      ) : (
        <label htmlFor={id} className="flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-[10px] border-2 border-dashed border-[#c9cfc8] bg-superficie px-4 font-semibold text-primario-oscuro hover:bg-primario-suave">
          <Camera className="size-5" aria-hidden /> Tomar o subir foto
        </label>
      )}
      <input
        id={id}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          if (!f.type.startsWith("image/")) {
            setError("Ese archivo no es una foto. Elige una imagen (JPG o PNG).");
            return;
          }
          setError(null);
          try {
            onCambio(await comprimirImagen(f));
          } catch {
            setError("No pudimos leer esa foto. Intenta con otra.");
          }
        }}
      />
    </Campo>
  );
}

/** Barra de progreso de un formulario por pasos: "Paso 2 de 4". */
export function Progreso({ paso, total, titulos }: { paso: number; total: number; titulos?: string[] }) {
  return (
    <div className="mb-5">
      <div className="mb-2 flex items-center justify-between text-sm font-semibold text-texto-2">
        <span>Paso {paso} de {total}</span>
        {titulos && <span className="text-texto">{titulos[paso - 1]}</span>}
      </div>
      <div className="flex gap-1.5" aria-hidden>
        {Array.from({ length: total }, (_, i) => (
          <div key={i} className={clsx("h-2 flex-1 rounded-full", i < paso ? "bg-primario" : "bg-borde")} />
        ))}
      </div>
    </div>
  );
}

export function Interruptor({ etiqueta, valor, onCambio, ayuda }: { etiqueta: string; valor: boolean; onCambio: (v: boolean) => void; ayuda?: string }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-3">
      <input type="checkbox" className="mt-1 size-6 shrink-0 accent-[var(--primario)]" checked={valor} onChange={(e) => onCambio(e.target.checked)} />
      <span>
        <span className="font-semibold">{etiqueta}</span>
        {ayuda && <span className="block text-sm text-texto-2">{ayuda}</span>}
      </span>
    </label>
  );
}
