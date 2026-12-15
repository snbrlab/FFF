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
    s.onerror = () => { sdk = null; reject(new Error("카카오맵 SDK 로드 실패 (JS 키/도메인 등록 확인)")); };
    document.head.appendChild(s);
  });
  return sdk;
}

// star: 사랑방 "가고 싶은 곳" 지도는 번호 대신 ★
// star 핀은 별표한 입주민 색(color), 고르면 커지고 잉크 테두리. 번호 핀은 고르면 벽돌색
export const pin = (n: number, on: boolean, star = false, color = "#d4a24c") => `<div style="background:${star ? color : on ? "#c05f58" : "#3e3b2f"};color:#fff;border-radius:50%;width:${on ? 34 : 26}px;height:${on ? 34 : 26}px;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:${on ? 15 : 13}px;border:${star && on ? "3px solid #3e3b2f" : "2px solid #fff"};box-shadow:0 1px 4px #0006">${star ? "★" : n}</div>`;

// sel: 목록에서 누른 장소 id → 그 핀을 크게 + 카라멜색 + 가운데로
// size: 기본(1F 일정)은 넓은 화면에서 높이를 고정하고 목록을 스크롤해도 옆에 붙어 따라온다(sticky, 층 머리 아래).
// 칸 높이를 꽉 채우게 하면 목록이 길 때 카카오맵이 처음 크기만 그려서 아래가 회색으로 비었다
// onPick: 핀을 누르면 그 장소 id 로 불린다 (가고 싶은 곳: 해당 카드로 스크롤)
// onView: 지도를 움직이고 멈출 때마다 "이 좌표가 지금 보이나" 함수를 준다 (내 집 지도: 보이는 곳 목록)
export default function KakaoMap({ places, sel, star = false, pinColor, onPick, onView, size = "h-[40dvh] min-h-56 w-full md:sticky md:top-24 md:h-[70vh] md:max-h-[640px] md:min-h-96" }: { places: Place[]; sel?: string | null; star?: boolean; pinColor?: (p: Place) => string; onPick?: (id: string) => void; onView?: (inView: (lat: number, lng: number) => boolean) => void; size?: string }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<any>(null);
  const objs = useRef<any[]>([]);
  const pins = useRef<{ id: string; o: any; pos: any; n: number; color: string }[]>([]);
  const bounds = useRef<any>(null); // 핀이 다 보이는 범위 (크기가 바뀌면 다시 맞춘다)
  const pickRef = useRef(onPick); pickRef.current = onPick;
  const viewRef = useRef(onView); viewRef.current = onView;
  // 핀 HTML 을 DOM 으로: 누르면 onPick
  const node = (html: string, id: string) => {
    const d = document.createElement("div"); d.innerHTML = html;
    if (pickRef.current) { d.style.cursor = "pointer"; d.onclick = () => pickRef.current?.(id); }
    return d;
  };
  // 터치 기기: 평소엔 지도를 잠가 페이지가 스크롤되게, 탭하면 조작 가능
  const [active, setActive] = useState(true);
  const [ready, setReady] = useState(0);
  useEffect(() => setActive(!matchMedia("(pointer: coarse)").matches), []);
  useEffect(() => { map.current?.setDraggable(active); map.current?.setZoomable(active); }, [active, ready]);
  // 지도 칸 크기가 바뀌면(화면 회전, 층 펼침 등) 카카오맵이 다시 그리게 → 빈 회색 영역 방지
  useEffect(() => {
    if (!el.current || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => { map.current?.relayout(); if (bounds.current) map.current?.setBounds(bounds.current); }); // 처음 그릴 때 크기가 덜 잡혀 너무 멀리 보이던 것도 여기서 맞춰짐
    ro.observe(el.current);
    return () => ro.disconnect();
  }, [ready]);

  // 폴링마다 새 배열이 오므로 좌표가 실제로 바뀔 때만 다시 그린다 (안 그러면 5초마다 지도 범위가 리셋됨)
  const pts = places.filter((p) => p.lat != null && p.lng != null && !p.google_id); // 카카오 지도에는 구글 장소를 올리지 않는다(구글 약관)
  const sig = JSON.stringify(pts.map((p) => [p.id, p.lat, p.lng, pinColor?.(p) ?? ""]));
  useEffect(() => {
    let dead = false;
    const list: [string, number, number, string][] = JSON.parse(sig);
    loadKakao().then((k) => {
      if (dead || !el.current) return;
      if (!map.current) {
        map.current = new k.maps.Map(el.current, { center: new k.maps.LatLng(37.5665, 126.978), level: 8 });
        k.maps.event.addListener(map.current, "idle", () => { const b = map.current.getBounds(); viewRef.current?.((la, ln) => b.contain(new k.maps.LatLng(la, ln))); });
      }
      objs.current.forEach((o) => o.setMap(null));
      pins.current = list.map(([id, lat, lng, color], i) => {
        const pos = new k.maps.LatLng(lat, lng);
        return { id, pos, n: i + 1, color, o: new k.maps.CustomOverlay({ map: map.current, position: pos, yAnchor: 1, clickable: true, content: node(pin(i + 1, false, star, color || undefined), id) }) };
      });
      objs.current = pins.current.map((p) => p.o);
      const ll = pins.current.map((p) => p.pos);
      if (ll.length > 1 && !star) objs.current.push(new k.maps.Polyline({ map: map.current, path: ll, strokeWeight: 3, strokeColor: "#c05f58", strokeOpacity: 0.7 }));
      bounds.current = null;
      if (ll.length) { const b = new k.maps.LatLngBounds(); ll.forEach((p) => b.extend(p)); bounds.current = b; map.current.setBounds(b); }
      setReady((r) => r + 1);
    }).catch((e) => { if (el.current) el.current.textContent = String(e.message); });
    return () => { dead = true; };
  }, [sig]);

  useEffect(() => {
    for (const p of pins.current) { p.o.setContent(node(pin(p.n, p.id === sel, star, p.color || undefined), p.id)); p.o.setZIndex(p.id === sel ? 10 : 1); }
    const s = pins.current.find((p) => p.id === sel);
    if (s) map.current?.panTo(s.pos);
  }, [sel, ready]);

  return (
    <div className={`relative ${size}`}>
      <div ref={el} className="h-full w-full rounded-2xl bg-ink/10 p-3 text-sm text-ink/55" />
      {!active && <button onClick={() => setActive(true)} className="absolute inset-0 flex items-end justify-center rounded-2xl bg-transparent pb-2 text-xs text-ink/60">탭하면 지도를 움직일 수 있어요</button>}
      {active && <button onClick={() => setActive(false)} className="absolute right-2 top-2 rounded-full bg-white/90 px-3 text-xs shadow md:hidden">지도 잠금</button>}
    </div>
  );
}
