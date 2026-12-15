"use client";
// 해외 집 지도 (구글). KakaoMap 과 같은 props·같은 핀·같은 잠금 동작. 스크립트는 해외 집에서만 불러온다.
// 과금 = 지도 불러오기 횟수 → 지도 인스턴스는 한 번만 만들고 폴링 때는 핀만 다시 그린다.
import { useEffect, useRef, useState } from "react";
import type { Place } from "@/lib/types";
import { centerOf } from "@/lib/region";
import { pin } from "./KakaoMap";

/* eslint-disable @typescript-eslint/no-explicit-any */
declare global { interface Window { google: any; __gmReady?: () => void } }

let sdk: Promise<any> | null = null;
export function loadGoogle(): Promise<any> {
  sdk ??= new Promise((resolve, reject) => {
    window.__gmReady = () => resolve(window.google);
    const s = document.createElement("script");
    s.src = `https://maps.googleapis.com/maps/api/js?key=${process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY}&v=weekly&loading=async&libraries=marker,places&language=ko&callback=__gmReady`;
    s.async = true;
    s.onerror = () => { sdk = null; reject(new Error("구글 지도 로드 실패 (키·웹사이트 제한 확인)")); };
    document.head.appendChild(s);
  });
  return sdk;
}

// 구글 장소 검색 → Finder 공통 결과. 받는 필드는 이 4개로 고정 (늘면 요금 등급이 오른다)
export async function searchGoogle(q: string, region: string) {
  const g = await loadGoogle();
  const { Place } = await g.maps.importLibrary("places");
  const { places } = await Place.searchByText({ textQuery: q, fields: ["id", "displayName", "formattedAddress", "location"], language: "ko", region, maxResultCount: 10 });
  return (places as any[]).map((p) => ({ key: p.id as string, ids: { google_id: p.id as string }, name: p.displayName as string,
    address: (p.formattedAddress ?? "") as string, lat: p.location.lat() as number, lng: p.location.lng() as number }));
}

export default function GoogleMap({ places, sel, star = false, pinColor, onPick, onView, region, size = "h-[40dvh] min-h-56 w-full md:sticky md:top-24 md:h-[70vh] md:max-h-[640px] md:min-h-96" }: { places: Place[]; sel?: string | null; star?: boolean; pinColor?: (p: Place) => string; onPick?: (id: string) => void; onView?: (inView: (lat: number, lng: number) => boolean) => void; region: string; size?: string }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<any>(null);
  const objs = useRef<any[]>([]);
  const pins = useRef<{ id: string; o: any; pos: { lat: number; lng: number }; n: number; color: string }[]>([]);
  const bounds = useRef<any>(null);
  const pickRef = useRef(onPick); pickRef.current = onPick;
  const viewRef = useRef(onView); viewRef.current = onView;
  const node = (html: string) => { const d = document.createElement("div"); d.innerHTML = html; return d.firstElementChild as HTMLElement; };
  const [active, setActive] = useState(true);
  const [ready, setReady] = useState(0);
  useEffect(() => setActive(!matchMedia("(pointer: coarse)").matches), []);
  useEffect(() => { map.current?.setOptions({ gestureHandling: active ? "greedy" : "none" }); }, [active, ready]);
  useEffect(() => {
    if (!el.current || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => { if (bounds.current) map.current?.fitBounds(bounds.current, 40); });
    ro.observe(el.current);
    return () => ro.disconnect();
  }, [ready]);

  // 구글 지도에는 구글에서 찾은 장소만 (카카오 장소는 목록에만 — 서로의 장소 정보를 다른 지도에 올리지 않는다)
  const pts = places.filter((p) => p.lat != null && p.lng != null && !p.kakao_id);
  const sig = JSON.stringify(pts.map((p) => [p.id, p.lat, p.lng, pinColor?.(p) ?? ""]));
  useEffect(() => {
    let dead = false;
    const list: [string, number, number, string][] = JSON.parse(sig);
    loadGoogle().then(async (g) => {
      const { AdvancedMarkerElement } = await g.maps.importLibrary("marker");
      if (dead || !el.current) return;
      const [lat, lng, zoom] = centerOf(region);
      if (!map.current) {
        map.current = new g.maps.Map(el.current, { center: { lat, lng }, zoom, mapId: process.env.NEXT_PUBLIC_GOOGLE_MAP_ID,
          disableDefaultUI: true, zoomControl: true, clickableIcons: false });
        map.current.addListener("idle", () => { const b = map.current.getBounds(); if (b) viewRef.current?.((la, ln) => b.contains({ lat: la, lng: ln })); });
      }
      objs.current.forEach((o) => (o.map = null, o.setMap?.(null)));
      pins.current = list.map(([id, lat, lng, color], i) => {
        const pos = { lat, lng };
        const o = new AdvancedMarkerElement({ map: map.current, position: pos, content: node(pin(i + 1, false, star, color || undefined)), gmpClickable: !!pickRef.current });
        o.addListener("gmp-click", () => pickRef.current?.(id));
        return { id, pos, n: i + 1, color, o };
      });
      objs.current = pins.current.map((p) => p.o);
      if (list.length > 1 && !star) objs.current.push(new g.maps.Polyline({ map: map.current, path: pins.current.map((p) => p.pos), strokeWeight: 3, strokeColor: "#c05f58", strokeOpacity: 0.7 }));
      bounds.current = null;
      if (list.length === 1) { map.current.setCenter(pins.current[0].pos); map.current.setZoom(15); }
      else if (list.length) { const b = new g.maps.LatLngBounds(); pins.current.forEach((p) => b.extend(p.pos)); bounds.current = b; map.current.fitBounds(b, 40); }
      setReady((r) => r + 1);
    }).catch((e) => { if (el.current) { el.current.style.padding = "12px"; el.current.textContent = String(e.message); } });
    return () => { dead = true; };
  }, [sig, region, star]);

  useEffect(() => {
    for (const p of pins.current) { p.o.content = node(pin(p.n, p.id === sel, star, p.color || undefined)); p.o.zIndex = p.id === sel ? 10 : 1; }
    const s = pins.current.find((p) => p.id === sel);
    if (s) map.current?.panTo(s.pos);
  }, [sel, ready, star]);

  return (
    <div className={`relative ${size}`}>
      <div ref={el} className="h-full w-full overflow-hidden rounded-2xl bg-ink/10 text-sm text-ink/55" />
      {!active && <button onClick={() => setActive(true)} className="absolute inset-0 flex items-end justify-center rounded-2xl bg-transparent pb-2 text-xs text-ink/60">탭하면 지도를 움직일 수 있어요</button>}
      {active && <button onClick={() => setActive(false)} className="absolute right-2 top-2 rounded-full bg-white/90 px-3 text-xs shadow md:hidden">지도 잠금</button>}
    </div>
  );
}
