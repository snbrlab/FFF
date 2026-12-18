// 푸시 알림 받기 (0027). 알림을 누르면 그 집·우편함으로. 캐시는 안 한다(화면은 늘 최신)
self.addEventListener("push", (e) => {
  let d = { title: "3F", body: "새 쪽지가 왔어요", url: "/me" };
  try { d = { ...d, ...e.data.json() }; } catch {}
  e.waitUntil(self.registration.showNotification(d.title, { body: d.body, icon: "/icon-192.png", badge: "/icon-192.png", tag: d.tag, data: { url: d.url } }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.url ?? "/", self.location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((cs) => {
    const c = cs[0];
    if (c) return c.navigate(url).then((w) => (w ?? c).focus());
    return self.clients.openWindow(url);
  }));
});
