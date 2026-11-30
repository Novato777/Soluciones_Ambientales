// Service worker de la app instalable.
// - Recibe notificaciones push aunque la app esté cerrada y la pantalla apagada.
// - Si la app está abierta, le avisa para que suene el sonido propio del sistema.
// - Guarda una página "sin conexión" para cuando no haya internet.
const VERSION = "eg-v2-1";
const OFFLINE = "/offline.html";

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(VERSION).then((c) => c.addAll([OFFLINE, "/sonidos/aviso.wav", "/iconos/icono-192.png", "/iconos/insignia-96.png"])).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

// Solo páginas: si no hay internet, se muestra la página "sin conexión". Todo lo demás va directo a la red.
self.addEventListener("fetch", (e) => {
  if (e.request.mode !== "navigate") return;
  e.respondWith(fetch(e.request).catch(() => caches.match(OFFLINE)));
});

self.addEventListener("push", (e) => {
  let d = {};
  try {
    d = e.data ? e.data.json() : {};
  } catch {
    d = { titulo: "Aviso", cuerpo: e.data ? e.data.text() : "" };
  }
  const titulo = d.titulo || "Nuevo aviso";
  const opciones = {
    body: d.cuerpo || "",
    icon: "/iconos/icono-192.png",
    badge: "/iconos/insignia-96.png",
    tag: d.etiqueta || undefined,
    renotify: !!d.etiqueta,
    requireInteraction: !!d.importante,
    vibrate: [180, 80, 180, 80, 400],
    silent: false,
    data: { url: d.url || "/inicio" },
  };
  e.waitUntil(
    Promise.all([
      self.registration.showNotification(titulo, opciones),
      // Si la app está abierta, que suene el sonido propio y muestre el aviso adentro.
      self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((cs) => cs.forEach((c) => c.postMessage({ tipo: "push", titulo, cuerpo: opciones.body, url: opciones.data.url }))),
    ]),
  );
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || "/inicio", self.location.origin).href;
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((cs) => {
      const abierta = cs.find((c) => c.url.startsWith(self.location.origin));
      if (abierta) {
        abierta.navigate(url).catch(() => {});
        return abierta.focus();
      }
      return self.clients.openWindow(url);
    }),
  );
});
