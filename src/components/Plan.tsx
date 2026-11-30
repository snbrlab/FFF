"use client";
import { Who } from "@/lib/who";
import { useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Place, Trip } from "@/lib/types";
import KakaoMap, { loadKakao } from "./KakaoMap";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Hit = { id: string; place_name: string; address_name: string; road_address_name: string; x: string; y: string };

const kakaoLink = (p: Place) => `https://map.kakao.com/link/to/${encodeURIComponent(p.name)},${p.lat},${p.lng}`;

export default function Plan({ db, trip, places, nick, reload, days }: {
  db: SupabaseClient; trip: Trip; places: Place[]; nick: string; reload: () => void; days: number;
}) {
  const [day, setDay] = useState(1);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [err, setErr] = useState("");
  const list = places.filter((p) => p.day === day).sort((a, b) => a.pos - b.pos);

  async function search() {
    if (!q.trim()) return;
    try {
      const k = await loadKakao();
      new k.maps.services.Places().keywordSearch(q, (r: Hit[], status: string) =>
        setHits(status === k.maps.services.Status.OK ? r : []));
    } catch (e) { setErr((e as Error).message); }
  }
  async function add(h: Hit) {
    const { error } = await db.from("places").insert({
      trip_id: trip.id, day, pos: (list.at(-1)?.pos ?? -1) + 1, name: h.place_name,
      address: h.road_address_name || h.address_name, lat: +h.y, lng: +h.x, kakao_id: h.id, updated_by: nick });
    if (error) return setErr(error.message);
    setHits([]); setQ(""); reload();
  }
  async function patch(p: Place, v: Partial<Place>) {
    const { error } = await db.from("places").update({ ...v, updated_by: nick }).eq("id", p.id);
    if (error) setErr(error.message); else reload();
  }
  async function move(i: number, d: -1 | 1) {
    const a = list[i], b = list[i + d]; if (!b) return;
    await patch(a, { pos: b.pos }); await patch(b, { pos: a.pos }); // 둘 다 이력에 남는다
  }
  async function del(p: Place) {
    if (!confirm(`'${p.name}' 삭제? (이력에서 되돌릴 수 있어요)`)) return;
    const { error } = await db.rpc("remove_row", { p_tbl: "places", p_id: p.id, p_actor: nick });
    if (error) setErr(error.message); else reload();
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2">
      <div className="space-y-3">
        <div className="flex gap-1 overflow-x-auto">
          {Array.from({ length: days }, (_, i) => i + 1).map((d) => (
            <button key={d} onClick={() => setDay(d)}
              className={`rounded-full px-4 py-1.5 text-sm font-medium whitespace-nowrap ${d === day ? "bg-ink text-white" : "bg-ink/10"}`}>{d}일차</button>
          ))}
        </div>
        <div className="flex gap-2">
          <input className="min-w-0 flex-1" placeholder="장소 검색 (예: 성수 카페)" value={q}
            onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && search()} />
          <button onClick={search} className="rounded-lg bg-ink px-3 text-white">검색</button>
        </div>
        {err && <p className="text-sm text-red-600">{err}</p>}
        {hits.length > 0 && (
          <ul className="max-h-56 overflow-y-auto rounded-xl bg-white shadow-sm ring-1 ring-ink/5">
            {hits.map((h) => (
              <li key={h.id}><button onClick={() => add(h)} className="w-full border-b px-3 py-2 text-left text-sm hover:bg-caramel/10">
                <b>{h.place_name}</b> <span className="text-ink/55">{h.road_address_name || h.address_name}</span></button></li>
            ))}
          </ul>
        )}
        <ol className="space-y-2">
          {list.map((p, i) => (
            <li key={p.id} className="rounded-2xl bg-white shadow-sm ring-1 ring-ink/5 p-3">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-bold text-white">{i + 1}</span>
                <b className="flex-1">{p.name}</b>
                <button onClick={() => move(i, -1)} disabled={i === 0} aria-label="위로">↑</button>
                <button onClick={() => move(i, 1)} disabled={i === list.length - 1} aria-label="아래로">↓</button>
                <button onClick={() => del(p)} className="text-red-600" aria-label="삭제">✕</button>
              </div>
              <p className="ml-8 text-xs text-ink/55">{p.address}</p>
              <div className="ml-8 mt-2 flex gap-2">
                <input type="time" className="w-36 shrink-0" defaultValue={p.time ?? ""} onBlur={(e) => e.target.value !== (p.time ?? "") && patch(p, { time: e.target.value || null })} />
                <input className="flex-1" placeholder="메모" defaultValue={p.memo ?? ""} onBlur={(e) => e.target.value !== (p.memo ?? "") && patch(p, { memo: e.target.value || null })} />
              </div>
              <div className="ml-8 mt-1 flex justify-between text-xs text-ink/40">
                <span><Who name={p.updated_by} members={trip.members} /> · {new Date(p.updated_at).toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })}</span>
                {p.lat != null && <a href={kakaoLink(p)} target="_blank" className="text-caramel underline">카카오맵 길찾기</a>}
              </div>
            </li>
          ))}
          {list.length === 0 && <p className="py-6 text-center text-sm text-ink/40">{day}일차에 갈 곳을 검색해서 추가하세요</p>}
        </ol>
      </div>
      <KakaoMap places={list} />
    </div>
  );
}
