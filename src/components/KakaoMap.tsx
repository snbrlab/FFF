"use client";
import { useEffect, useRef, useState } from "react";
import type { Place } from "@/lib/types";

/* eslint-disable @typescript-eslint/no-explicit-any */
declare global { interface Window { kakao: any } }

let sdk: Promise<any> | null = null;
export function loadKakao(): Promise<any> {
  sdk ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${process.env.NEXT_PUBLIC_KAKAO_JS_KEY}&libraries=services&autoload=false`;
    s.onload = () => window.kakao.maps.load(() => resolve(window.kakao));
    s.onerror = () => reject(new Error("카카오맵 SDK 로드 실패 (JS 키/도메인 등록 확인)"));
    document.head.appendChild(s);
  });
  return sdk;
}

export default function KakaoMap({ places }: { places: Place[] }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<any>(null);
  const objs = useRef<any[]>([]);
  // 터치 기기: 평소엔 지도를 잠가 페이지가 스크롤되게, 탭하면 조작 가능
  const [active, setActive] = useState(true);
  useEffect(() => setActive(!matchMedia("(pointer: coarse)").matches), []);
  useEffect(() => { map.current?.setDraggable(active); map.current?.setZoomable(active); }, [active]);

  useEffect(() => {
    let dead = false;
    loadKakao().then((k) => {
      if (dead || !el.current) return;
      map.current ??= new k.maps.Map(el.current, { center: new k.maps.LatLng(37.5665, 126.978), level: 8 });
      objs.current.forEach((o) => o.setMap(null));
      const pts = places.filter((p) => p.lat != null && p.lng != null);
      const ll = pts.map((p) => new k.maps.LatLng(p.lat, p.lng));
      objs.current = ll.map((pos, i) => new k.maps.CustomOverlay({
        map: map.current, position: pos, yAnchor: 1,
        content: `<div style="background:#33241b;color:#fff;border-radius:50%;width:26px;height:26px;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:13px;border:2px solid #fff;box-shadow:0 1px 4px #0006">${i + 1}</div>`,
      }));
      if (ll.length > 1) objs.current.push(new k.maps.Polyline({ map: map.current, path: ll, strokeWeight: 3, strokeColor: "#b0682f", strokeOpacity: 0.7 }));
      if (ll.length) { const b = new k.maps.LatLngBounds(); ll.forEach((p) => b.extend(p)); map.current.setBounds(b); }
    }).catch((e) => { if (el.current) el.current.textContent = String(e.message); });
    return () => { dead = true; };
  }, [places]);

  return (
    <div className="relative h-[40dvh] min-h-56 w-full md:h-full md:min-h-96">
      <div ref={el} className="h-full w-full rounded-2xl bg-ink/10 p-3 text-sm text-ink/55" />
      {!active && <button onClick={() => setActive(true)} className="absolute inset-0 rounded-2xl bg-transparent text-xs text-ink/60 [align-items:flex-end] flex justify-center pb-2">탭하면 지도를 움직일 수 있어요</button>}
      {active && <button onClick={() => setActive(false)} className="absolute right-2 top-2 rounded-full bg-white/90 px-3 text-xs shadow md:hidden">지도 잠금</button>}
    </div>
  );
}
