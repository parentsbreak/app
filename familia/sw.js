// Service worker de la app de madres (28/12/2026): igual que ninera/sw.js, con su propio alcance (familia/) y su propia
// suscripción. Solo recibe avisos: sin listener de 'fetch' a propósito (el porqué, en ninera/sw.js).
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

// Payload: {id, titulo, mensaje, url}. Los íconos están un nivel arriba.
self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch (e) { data = {}; }
  const titulo = data.titulo || 'Parents’ Break';
  const opciones = {
    body: data.mensaje || '',
    icon: '../icon-192.png',
    badge: '../icon-192.png',
    tag: data.id || (titulo + Date.now()),
    data: { url: data.url || './' },
  };
  event.waitUntil(self.registration.showNotification(titulo, opciones));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  // Contra el alcance (familia/), y siempre en una ventana nueva: los dos porqués, en ninera/sw.js.
  const rutaCruda = (event.notification.data && event.notification.data.url) || './';
  const url = new URL(rutaCruda, self.registration.scope).href;
  event.waitUntil(self.clients.openWindow(url));
});
