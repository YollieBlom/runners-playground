/* =====================================================================
   THE RUNNERS PLAYGROUND — APP HELPER (service worker)
   Lets the installed Playground app appear in Android's share menu.
   When a runner shares a Strava picture to Playground, this catches it,
   keeps it on the phone for a moment and opens the Run Diary, which
   reads the distance, pace and time off the picture.
   Nothing is uploaded anywhere. Must stay in the top folder of the repo.
   (Push reminders use their own worker in push/onesignal/.)
   ===================================================================== */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method === 'POST' && url.origin === location.origin && url.pathname === '/share-target') {
    e.respondWith(takeShare(e.request));
  }
  /* everything else goes to the internet as normal */
});

async function takeShare(request) {
  try {
    const form = await request.formData();
    const file = form.getAll('image').find(f => f && typeof f !== 'string' && f.size > 0);
    const cache = await caches.open('trp-share');
    await cache.delete('/shared/image');
    if (file) await cache.put('/shared/image', new Response(file, { headers: { 'Content-Type': file.type || 'image/png' } }));
    const meta = { title: form.get('title') || '', text: form.get('text') || '', url: form.get('url') || '', at: Date.now() };
    await cache.put('/shared/meta', new Response(JSON.stringify(meta), { headers: { 'Content-Type': 'application/json' } }));
    return Response.redirect('/?shared=1#diary', 303);
  } catch (err) {
    return Response.redirect('/?shared=error#diary', 303);
  }
}
