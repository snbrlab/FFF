"use client";
// 푸시 알림 켜기 (0027): 이 폰을 알림 받을 곳으로 등록. 아이폰은 iOS 16.4+ 홈 화면 앱에서만, 허락 창은 버튼을 눌러야 뜬다.
// 켜져 있으면 열 때마다 구독을 다시 저장(주소가 바뀌는 일이 있어서)
import { useEffect, useState } from "react";
import { anonClient } from "@/lib/supabase";

const KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";
const bytes = (b64: string) => { const s = atob((b64 + "=".repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from(s, (c) => c.charCodeAt(0)); };
type St = "loading" | "unsupported" | "home" | "denied" | "off" | "on";

async function save(reg: ServiceWorkerRegistration) {
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(KEY) }));
  const j = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
  const { error } = await anonClient().rpc("save_push", { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth });
  if (error) throw error;
}

export default function PushToggle() {
  const [st, setSt] = useState<St>("loading"), [err, setErr] = useState("");
  useEffect(() => {
    const ok = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window && !!KEY;
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent), standalone = matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone;
    if (!ok) return setSt(ios && !standalone ? "home" : "unsupported");
    if (Notification.permission === "denied") return setSt("denied");
    navigator.serviceWorker.register("/sw.js").then(async (reg) => {
      const sub = await reg.pushManager.getSubscription();
      if (sub && Notification.permission === "granted") { setSt("on"); save(reg).catch(() => {}); } else setSt("off");
    }).catch(() => setSt("unsupported"));
  }, []);
  async function on() {
    setErr("");
    try {
      const reg = await navigator.serviceWorker.register("/sw.js");
      const p = await Notification.requestPermission();
      if (p !== "granted") return setSt(p === "denied" ? "denied" : "off");
      await save(reg); setSt("on");
    } catch (e) { setErr((e as Error).message); }
  }
  async function off() {
    const reg = await navigator.serviceWorker.getRegistration("/sw.js"), sub = await reg?.pushManager.getSubscription();
    if (sub) { await anonClient().rpc("drop_push", { p_endpoint: sub.endpoint }); await sub.unsubscribe(); }
    setSt("off");
  }
  if (st === "loading") return null;
  return (
    <div className="mb-4 rounded-xl bg-white p-3 text-sm ring-1 ring-ink/10">
      <p className="text-ink/60">알림 <span className="text-ink/40">· 호실 바꾸기 · 정산 요청 · 방명록이 오면 폰으로</span></p>
      <div className="mt-2">
        {st === "on" ? <p className="flex items-center gap-2">이 폰으로 알림을 받고 있어요 <button onClick={off} className="compact text-xs text-ink/50 underline">끄기</button></p>
          : st === "off" ? <button onClick={on} className="rounded-full bg-ink px-4 py-1.5 text-paper">알림 받기</button>
          : <p className="text-xs text-ink/50">{st === "home" ? "아이폰은 홈 화면에 추가한 3F 앱에서 켤 수 있어요 (iOS 16.4 이상)" : st === "denied" ? "알림이 막혀 있어요. 설정 → 알림에서 3F 를 허락해 주세요" : "이 브라우저는 알림을 못 받아요"}</p>}
      </div>
      {err && <p className="mt-1 text-xs text-m0">{err}</p>}
    </div>);
}
