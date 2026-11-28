/* NexoQX: no Cache Storage, IndexedDB, background sync or request persistence.
   Only same-origin document navigations receive a generic offline fallback.
   API, authentication, POST and all other requests remain browser-controlled. */
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || request.mode !== 'navigate' || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || /(?:auth|signin|signout|login|logout|callback)/i.test(url.pathname)) return;
  event.respondWith(fetch(request).catch(() => new Response(`<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>NEXO QX · Sin conexión</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#071A38;color:#fff;font:16px/1.6 system-ui}main{max-width:420px;padding:28px}h1{color:#70D9F9}button{background:#1269ED;border:0;border-radius:12px;color:white;padding:14px 24px;font:inherit;cursor:pointer}</style></head><body><main><h1>NEXO QX</h1><h2>No tienes conexión</h2><p>Conéctate a internet para consultar disponibilidad y gestionar tus reservas. No se ha enviado ninguna reserva desde esta pantalla.</p><button onclick="location.reload()">Reintentar</button></main></body></html>`, {status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})));
});
