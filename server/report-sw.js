const key = "folio-reporter-7",
  shell = ["/report", "/manifest.webmanifest", "/report.svg"];
self.addEventListener("install", (e) =>
  e.waitUntil(caches.open(key).then((c) => c.addAll(shell))),
);
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (
    e.request.method === "GET" &&
    u.origin === location.origin &&
    shell.includes(u.pathname) &&
    !u.search
  )
    e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
});
