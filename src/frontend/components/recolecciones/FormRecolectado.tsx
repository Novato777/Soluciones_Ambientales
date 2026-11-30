"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CircleCheck, FileBadge, Plus, Save, Droplets, Award, CalendarClock, Warehouse } from "lucide-react";
import { guardarRecolectada, type ResumenGuardado } from "@/lib/acciones/recolecciones";
import { MEDIOS_PAGO } from "@/lib/constantes";
import { dinero, numero } from "@/lib/formato";
import { Boton, BotonEnlace } from "../ui/Boton";
import { Tarjeta } from "../ui/basicos";
import { CampoFoto, Contador, Entrada, Interruptor, OpcionesTarjeta } from "../ui/campos";
import { useAccion, useCambiosSinGuardar } from "../ui/ganchos";
import { IconoMaterial } from "../ui/MaterialIcono";
import { BotonWhatsApp } from "../ui/EnviarWhatsApp";

interface Mat {
  id: number;
  nombre: string;
  unidad: string;
  icono: string;
  color: string;
  precioCompra: number;
  prensable: boolean;
  activo: boolean;
}

export function FormRecolectado({ recoleccion, materiales, siguiente, esAdmin, yaRecolectada = false }: {
  recoleccion: { id: number; codigo: string; cliente: string; reconocimiento: string; items: { materialId: number; cantidadEstimada: number }[] };
  materiales: Mat[];
  siguiente: string;
  esAdmin: boolean;
  /** Ya estaba guardada (por ejemplo, al volver con "atrás"): no se deja guardar otra vez. */
  yaRecolectada?: boolean;
}) {
  const router = useRouter();
  const [items, setItems] = useState(recoleccion.items.map((i) => ({ materialId: i.materialId, cantidad: i.cantidadEstimada, estadoMaterial: "SUELTO" })));
  const [medio, setMedio] = useState("EFECTIVO");
  const [foto, setFoto] = useState<string | null>(null);
  const [entregadoPor, setEntregadoPor] = useState("");
  const [listo, setListo] = useState(true);
  const [agregar, setAgregar] = useState(false);
  const [hecho, setHecho] = useState<ResumenGuardado | null>(null);
  const { ejecutar, cargando, error } = useAccion(guardarRecolectada);
  useCambiosSinGuardar(!hecho);
  const mat = (id: number) => materiales.find((m) => m.id === id)!;
  const pagaDinero = recoleccion.reconocimiento === "DINERO";
  const pago = pagaDinero ? Math.round(items.reduce((a, i) => a + i.cantidad * mat(i.materialId).precioCompra, 0)) : 0;
  const set = (k: number, cambio: Partial<(typeof items)[number]>) => setItems((xs) => xs.map((x, i) => (i === k ? { ...x, ...cambio } : x)));

  if (yaRecolectada && !hecho) {
    return (
      <div className="flex flex-col gap-4">
        <Tarjeta destacada className="flex flex-col items-center gap-2 py-6 text-center">
          <CircleCheck className="size-14 text-exito" aria-hidden />
          <h2 className="text-2xl font-bold">Esta recolección ya está guardada</h2>
        </Tarjeta>
        <BotonEnlace href={siguiente} tamano="xl" ancho icono={<ArrowRight className="size-6" />}>{esAdmin ? "Volver" : "Siguiente parada"}</BotonEnlace>
        <BotonEnlace href={`/recolecciones/${recoleccion.id}`} variante="secundario" tamano="xl" ancho>Ver detalle</BotonEnlace>
      </div>
    );
  }

  if (hecho) {
    return (
      <div className="flex flex-col gap-4">
        <Tarjeta destacada className="flex flex-col items-center gap-2 py-6 text-center">
          <CircleCheck className="size-14 text-exito" aria-hidden />
          <h2 className="text-2xl font-bold">¡Recolección guardada!</h2>
          <p className="text-lg">{hecho.cliente}: {hecho.textoCantidades}.</p>
        </Tarjeta>
        <Tarjeta>
          <h3 className="mb-2 font-semibold">Esto pasó solo:</h3>
          <ul className="flex flex-col gap-2">
            <li className="flex gap-2"><Warehouse className="size-5 shrink-0 text-primario" aria-hidden /> Subió el inventario con {hecho.textoCantidades}.</li>
            {hecho.pagoCliente > 0 && <li className="flex gap-2"><CircleCheck className="size-5 shrink-0 text-primario" aria-hidden /> {medio === "PENDIENTE" ? `Quedó pendiente pagarle ${dinero(hecho.pagoCliente)} al cliente.` : `Se registró el pago de ${dinero(hecho.pagoCliente)} al cliente.`}</li>}
            {hecho.puntos > 0 && <li className="flex gap-2"><Award className="size-5 shrink-0 text-acento" aria-hidden /> Se sumaron {hecho.puntos} puntos a {hecho.cliente} (saldo: {hecho.saldoPuntos}).</li>}
            {hecho.agua > 0 && <li className="flex gap-2"><Droplets className="size-5 shrink-0 text-agua" aria-hidden /> Protegió aprox. {numero(hecho.agua, 0)} litros de agua.</li>}
            {hecho.proximaTexto && <li className="flex gap-2"><CalendarClock className="size-5 shrink-0 text-primario" aria-hidden /> Próxima recolección: {hecho.proximaTexto}.</li>}
          </ul>
        </Tarjeta>
        <BotonWhatsApp mensaje={hecho.agradecimiento} texto="Enviar agradecimiento por WhatsApp" tamano="xl" ancho titulo="Agradecimiento por WhatsApp" />
        {hecho.ofrecerCertificado && esAdmin && (
          <BotonEnlace href={`/certificados/nuevo?cliente=${hecho.clienteId}&recoleccion=${hecho.recoleccionId}`} variante="acento" tamano="xl" ancho icono={<FileBadge className="size-6" />}>Generar certificado</BotonEnlace>
        )}
        {hecho.ofrecerCertificado && !esAdmin && <p className="text-center text-texto-2">El administrador podrá generar el certificado de este negocio.</p>}
        <BotonEnlace href={siguiente} variante="secundario" tamano="xl" ancho icono={<ArrowRight className="size-6" />}>Siguiente parada</BotonEnlace>
      </div>
    );
  }

  const disponibles = materiales.filter((m) => m.activo && !items.some((i) => i.materialId === m.id));

  return (
    <form className="flex flex-col gap-4" onSubmit={async (e) => {
      e.preventDefault();
      const r = await ejecutar({ recoleccionId: recoleccion.id, items, medioPago: pago > 0 ? medio : "EFECTIVO", fotoUrl: foto, entregadoPor, materialListo: listo });
      if (r?.ok && r.datos) { setHecho(r.datos); router.refresh(); window.scrollTo({ top: 0 }); }
    }}>
      <Tarjeta className="flex flex-col gap-5">
        <h2 className="text-xl font-semibold">¿Cuánto recogiste?</h2>
        {items.map((it, k) => {
          const m = mat(it.materialId);
          return (
            <div key={it.materialId} className="flex flex-col gap-2">
              <div className="flex items-center gap-2"><IconoMaterial material={m} /><span className="font-semibold">{m.nombre}</span></div>
              <Contador grande etiqueta={`Cantidad real de ${m.nombre.toLowerCase()}`} unidad={m.unidad} paso={m.unidad === "litros" ? 1 : 5} valor={it.cantidad} onCambio={(v) => set(k, { cantidad: v })} />
              {m.prensable && (
                <OpcionesTarjeta columnas={2} valor={it.estadoMaterial} onCambio={(v) => set(k, { estadoMaterial: v as string })} opciones={[{ valor: "SUELTO", texto: "Suelto" }, { valor: "PRENSADO", texto: "Prensado" }]} />
              )}
            </div>
          );
        })}
        {disponibles.length > 0 && (agregar ? (
          <OpcionesTarjeta etiqueta="¿Qué otro material entregó?" columnas={2} valor={null} onCambio={(v) => { setItems((xs) => [...xs, { materialId: v as number, cantidad: 0, estadoMaterial: "SUELTO" }]); setAgregar(false); }}
            opciones={disponibles.map((m) => ({ valor: m.id, texto: m.nombre, icono: <IconoMaterial material={m} tamano="sm" /> }))} />
        ) : (
          <Boton variante="secundario" onClick={() => setAgregar(true)} icono={<Plus className="size-5" />}>Entregó otro material</Boton>
        ))}
      </Tarjeta>
      {pago > 0 && (
        <Tarjeta className="flex flex-col gap-3">
          <h2 className="text-xl font-semibold">Pago al cliente: <span className="cifra">{dinero(pago)}</span></h2>
          <p className="text-texto-2">Se calcula solo con la cantidad real.</p>
          <OpcionesTarjeta columnas={1} valor={medio} onCambio={(v) => setMedio(v as string)} opciones={Object.entries(MEDIOS_PAGO).map(([valor, texto]) => ({ valor, texto }))} />
        </Tarjeta>
      )}
      <Tarjeta className="flex flex-col gap-4">
        <Interruptor etiqueta="El cliente tenía el material listo" valor={listo} onCambio={setListo} ayuda="Suma para el bono de cliente puntual." />
        <Entrada etiqueta="¿Quién entregó?" opcional value={entregadoPor} onChange={(e) => setEntregadoPor(e.target.value)} />
        <CampoFoto etiqueta="Foto" valor={foto} onCambio={setFoto} />
      </Tarjeta>
      {error && <p className="font-semibold text-peligro-texto" role="alert">{error}</p>}
      <Boton type="submit" tamano="xl" ancho cargando={cargando} icono={<Save className="size-6" />}>Guardar recolección</Boton>
    </form>
  );
}
