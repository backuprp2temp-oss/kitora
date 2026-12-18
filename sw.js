// Minimal service worker for the Kitora tools. Tool pages register this
// scope so the offline-capable interface is installable; it stays
// network-only (no fetch handler, no cache) so mirrored pages and vendor
// assets are never served stale.
self.addEventListener('install', () => {
  self.skipWaiting()
})
self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim())
})
