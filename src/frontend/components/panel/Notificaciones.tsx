"use client";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BellRing, BellOff, Download, Volume2, Send, Smartphone, CheckCircle2 } from "lucide-react";
import { guardarSuscripcion, quitarSuscripcion, probarNotificacion, llavePublica } from "@/lib/acciones/notificaciones";
import { useAvisos } from "../ui/Avisos";
import { Boton } from "../ui/Boton";
import { Tarjeta } from "../ui/basicos";

/** Sonido propio del sistema (se oye cuando la app está abierta o en segundo plano reciente). */
export function sonarAviso() {
  try {
    const a = new Audio("/sonidos/aviso.wav");
    a.volume = 1;
    void a.play().catch(() => {});
    navigator.vibrate?.([180, 80, 180, 80, 400]);
  } catch {
    /* sin sonido */
  }
}

function base64AUint8(b64: string) {
  const relleno = "=".repeat((4 - (b64.length % 4)) % 4);
  const s = atob((b64 + relleno).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}

/** Registra el service worker y, si llega un aviso con la app abierta, suena y lo muestra. */
export function RegistrarApp() {
  const { avisar } = useAvisos();
  const router = useRouter();
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {});
    const alMensaje = (e: MessageEvent) => {
      if (e.data?.tipo !== "push") return;
      sonarAviso();
      avisar(`${e.data.titulo}: ${e.data.cuerpo}`, { tono: "info", duracion: 8000 });
      router.refresh();
    };
    navigator.serviceWorker.addEventListener("message", alMensaje);
    return () => navigator.serviceWorker.removeEventListener("message", alMensaje);
  }, [avisar, router]);
  return null;
}

type Estado = "cargando" | "no-soporta" | "bloqueado" | "inactivo" | "activo";

interface EventoInstalar extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
}

/** Tarjeta para instalar la app y activar notificaciones (en "Más"). */
export function ActivarNotificaciones() {
  const { avisar } = useAvisos();
  const [estado, setEstado] = useState<Estado>("cargando");
  const [ocupado, setOcupado] = useState(false);
  const [instalar, setInstalar] = useState<EventoInstalar | null>(null);
  const [instalada, setInstalada] = useState(false);
  const [esIOS, setEsIOS] = useState(false);

  const revisar = useCallback(async () => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return setEstado("no-soporta");
    if (Notification.permission === "denied") return setEstado("bloqueado");
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    setEstado(sub && Notification.permission === "granted" ? "activo" : "inactivo");
  }, []);

  useEffect(() => {
    void revisar();
    setInstalada(window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true);
    setEsIOS(/iphone|ipad|ipod/i.test(navigator.userAgent));
    const antes = (e: Event) => {
      e.preventDefault();
      setInstalar(e as EventoInstalar);
    };
    window.addEventListener("beforeinstallprompt", antes);
    return () => window.removeEventListener("beforeinstallprompt", antes);
  }, [revisar]);

  const activar = async () => {
    setOcupado(true);
    try {
      const permiso = await Notification.requestPermission();
      if (permiso !== "granted") {
        setEstado(permiso === "denied" ? "bloqueado" : "inactivo");
        return;
      }
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const llave = await llavePublica();
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64AUint8(llave) }));
      const r = await guardarSuscripcion(JSON.parse(JSON.stringify(sub)));
      if (!r.ok) throw new Error(r.error);
      setEstado("activo");
      sonarAviso();
      avisar("Notificaciones activadas en este celular.");
    } catch {
      avisar("No se pudieron activar. Abre el sistema con https o desde la app instalada e inténtalo de nuevo.", { tono: "error" });
    } finally {
      setOcupado(false);
    }
  };

  const desactivar = async () => {
    setOcupado(true);
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    if (sub) {
      await quitarSuscripcion(sub.endpoint);
      await sub.unsubscribe();
    }
    setEstado("inactivo");
    setOcupado(false);
  };

  const probar = async () => {
    setOcupado(true);
    const r = await probarNotificacion();
    avisar(r.ok ? (r.mensaje ?? "Prueba enviada.") : r.error, { tono: r.ok ? "exito" : "error" });
    setOcupado(false);
  };

  return (
    <Tarjeta className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <span className={`flex size-12 shrink-0 items-center justify-center rounded-full ${estado === "activo" ? "bg-exito-suave text-exito" : "bg-fondo text-texto-2"}`}>
          {estado === "activo" ? <BellRing className="size-6" aria-hidden /> : <BellOff className="size-6" aria-hidden />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-bold">{estado === "activo" ? "Activadas en este celular" : estado === "bloqueado" ? "Bloqueadas" : estado === "no-soporta" ? "No disponibles aquí" : "Desactivadas"}</p>
          <p className="text-sm text-texto-2">
            {estado === "bloqueado" ? "Permítelas en los ajustes del navegador (candado junto a la dirección)." :
              estado === "no-soporta" ? (esIOS ? "En iPhone: primero instala la app (Compartir → Agregar a inicio)." : "Este navegador no permite notificaciones.") :
              "Pedidos nuevos y rutas, aunque la pantalla esté apagada."}
          </p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {estado === "activo" ? (
          <>
            <Boton variante="secundario" icono={<Send className="size-5" />} onClick={probar} cargando={ocupado} textoCargando="Enviando...">Probar</Boton>
            <Boton variante="secundario" icono={<BellOff className="size-5" />} onClick={desactivar} disabled={ocupado}>Apagar</Boton>
          </>
        ) : (
          <Boton className="col-span-2" icono={<BellRing className="size-5" />} onClick={activar} cargando={ocupado} textoCargando="Activando..." disabled={estado === "no-soporta" || estado === "bloqueado" || estado === "cargando"}>Activar notificaciones</Boton>
        )}
        <Boton variante="fantasma" icono={<Volume2 className="size-5" />} onClick={sonarAviso}>Oír sonido</Boton>
        {instalada ? (
          <span className="flex min-h-11 items-center justify-center gap-1.5 text-sm font-semibold text-exito"><CheckCircle2 className="size-5" aria-hidden /> App instalada</span>
        ) : instalar ? (
          <Boton variante="fantasma" icono={<Download className="size-5" />} onClick={async () => { await instalar.prompt(); const c = await instalar.userChoice; if (c.outcome === "accepted") setInstalada(true); setInstalar(null); }}>Instalar app</Boton>
        ) : (
          <span className="flex min-h-11 items-center justify-center gap-1.5 text-center text-xs text-texto-2"><Smartphone className="size-4 shrink-0" aria-hidden /> {esIOS ? "Compartir → Agregar a inicio" : "Menú ⋮ → Instalar app"}</span>
        )}
      </div>
    </Tarjeta>
  );
}
