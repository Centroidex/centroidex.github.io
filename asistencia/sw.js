// Service worker mínimo: permite instalar la app y muestra un aviso si no hay conexión.
// No guarda nada en caché, así siempre se carga la versión más reciente.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.mode !== 'navigate') return;
  e.respondWith(fetch(e.request).catch(() => new Response(
    '<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<body style="margin:0;padding:28px 20px;font-family:system-ui,sans-serif;background:#eef1f5;color:#1f2a37">' +
    '<h2 style="font-weight:600">Sin conexión</h2><p>Conéctate a internet para registrar tu asistencia y vuelve a abrir la app.</p>',
    { headers: { 'Content-Type': 'text/html; charset=utf-8' } })));
});
