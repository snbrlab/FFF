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
  // 주소가 바뀌었으면 이 폰의 옛 주소는 지운다(안 지우면 옛 주소도 살아 있어서 알림이 두 번 온다)
  let old: string | null = null;
  try { old = localStorage.getItem(EP); localStorage.setItem(EP, j.endpoint); } catch {}
  if (old && old !== j.endpoint) await anonClient().rpc("drop_push", { p_endpoint: old });
}
const EP = "cc:push:ep";

// 알림 상태·켜기·끄기 (우편함 종과 첫 화면 안내가 같이 쓴다)
export function usePush() {
  const [st, setSt] = useState<St>("loading"), [err, setErr] = useState("");
  useEffect(() => {
    const ok = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window && !!KEY;
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent), standalone = matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone;
    if (ios && !standalone) return setSt("home"); // 아이폰 사파리: 홈 화면 앱에서만 된다
    if (!ok) return setSt("unsupported");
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
  return { st, err, on, off };
}

// 첫 화면(동네) 안내: 아이폰 사파리면 "홈 화면에 추가" 순서, 알림을 켤 수 있으면 [알림 받기]. [나중에] 누르면 다시 안 뜬다(우편함에서 켤 수 있음)
const LATER = "cc:push:later";
export function PushPrompt() {
  const { st, err, on } = usePush();
  const [later, setLater] = useState(true);
  useEffect(() => { try { setLater(!!localStorage.getItem(LATER)); } catch {} }, []);
  if (later || !(st === "home" || st === "off")) return null;
  const close = () => { setLater(true); try { localStorage.setItem(LATER, "1"); } catch {} };
  return (
    <div className="mx-auto mt-4 max-w-sm rounded-2xl bg-white p-4 text-sm shadow-md ring-1 ring-ink/10">
      {st === "home" ? <>
        <p className="font-title text-lg">홈 화면에 3F 를 놓아 주세요</p>
        <p className="mt-1 text-ink/60">앱처럼 바로 열리고, 쪽지·딩동 알림도 받을 수 있어요</p>
        <ol className="mt-3 space-y-1.5 text-ink/80">
          <li>1. 사파리 아래 <b>공유</b> 버튼 <svg viewBox="0 0 20 20" className="inline h-4 w-4 align-[-2px]" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-label="공유 아이콘"><path d="M10 13V3M6.5 6.5 10 3l3.5 3.5M5 9H4v8h12V9h-1" /></svg> 누르기</li>
          <li>2. 아래로 내려서 <b>홈 화면에 추가</b></li>
          <li>3. 홈 화면의 <b>3F</b> 로 열어서 로그인 → 우편함에서 알림 받기</li>
        </ol>
        <p className="mt-2 text-xs text-ink/45">iOS 16.4 이상에서 알림이 와요</p>
      </> : <>
        <p className="font-title text-lg">알림 받을까요?</p>
        <p className="mt-1 text-ink/60">친구 쪽지, 정산 요청, 방명록, 사랑방 새 글이 오면 폰으로 알려 드려요</p>
        <button onClick={on} className="mt-3 w-full rounded-xl bg-ink py-2.5 text-paper">알림 받기</button>
      </>}
      {err && <p className="mt-2 text-xs text-m0">{err}</p>}
      <button onClick={close} className="compact mt-2 w-full text-xs text-ink/45 underline">나중에 (우편함에서 켤 수 있어요)</button>
    </div>);
}

// 우편함 오른쪽 위 작은 종: 켜져 있으면 🔔(누르면 끄기), 꺼져 있으면 "알림 켜기", 켤 수 없으면 🔕(누르면 이유)
export function PushBell() {
  const { st, err, on, off } = usePush();
  if (st === "loading") return null;
  const why = st === "home" ? "아이폰은 홈 화면에 추가한 3F 앱에서 알림을 켤 수 있어요 (iOS 16.4 이상)" : st === "denied" ? "알림이 막혀 있어요. 설정 → 알림에서 3F 를 허락해 주세요" : "이 브라우저는 알림을 못 받아요";
  if (st === "on") return <button onClick={() => confirm("이 폰 알림을 끌까요?") && off()} title="알림 켜짐 · 누르면 끄기" aria-label="알림 켜짐" className="compact shrink-0 rounded-full bg-white px-2.5 py-1.5 text-sm ring-1 ring-ink/10">🔔</button>;
  if (st === "off") return <button onClick={on} title={err || "알림 켜기"} className="compact shrink-0 rounded-full bg-m3 px-3 py-1.5 text-sm text-ink">🔔 켜기</button>;
  return <button onClick={() => alert(why)} title={why} aria-label="알림 꺼짐" className="compact shrink-0 rounded-full bg-white px-2.5 py-1.5 text-sm text-ink/40 ring-1 ring-ink/10">🔕</button>;
}
