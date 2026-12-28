const prefix = "em-study:" + self.registration.scope + ":",
  V = prefix + "1b5d971b94c3",
  list = ["./", "./index.html", "./guide.pdf", "./answers.html", "./review.html", "./em-offline.html"];
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(V)
      .then((c) => c.addAll(list))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(names.filter((x) => x.startsWith(prefix) && x !== V).map((x) => caches.delete(x))),
      )
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (
    e.request.method !== "GET" ||
    u.origin !== location.origin ||
    !list.some((x) => new URL(x, self.registration.scope).pathname === u.pathname)
  )
    return;
  e.respondWith(
    fetch(e.request)
      .then((response) => {
        if (response.ok && !response.redirected) {
          const backup = response.clone();
          caches
            .open(V)
            .then((cache) => cache.put(u.pathname, backup))
            .catch(() => {});
        }
        return response;
      })
      .catch(() => caches.open(V).then((c) => c.match(u.pathname, { ignoreSearch: true }))),
  );
});
