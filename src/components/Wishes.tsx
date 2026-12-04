"use client";
// 4F 사랑방 "가고 싶은 곳": 검색해서 ★ 스크랩 → 지도에 별표. 일정과는 별개 목록이라 일정에 넣어도 별표는 남는다.
// 저장은 places 의 day = 0 (0003_wishlist.sql). 일정에 넣기 = 같은 장소를 n일차에 복사.
import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Place, Trip } from "@/lib/types";
import { Who, colorOf } from "@/lib/who";
import { dayDate } from "@/lib/when";
import { Extra, Finder, GAP, TripMap, otherMap, placeKey, type Hit } from "./Plan";

const LIST_SHOW = 6; // 2열이라 짝수
// 별표한 사람 (0007 전 데이터·실패 대비로 마지막 고친 사람)
const starBy = (p: Place) => p.created_by ?? p.updated_by;

export default function Wishes({ db, trip, places, nick, reload, days }: {
  db: SupabaseClient; trip: Trip; places: Place[]; nick: string; reload: () => void; days: number;
}) {
  const [sel, setSel] = useState<string | null>(null);
  const [err, setErr] = useState("");
  // 지도·목록 접기 (브라우저에 기억). 목록은 최근 LIST_SHOW 곳까지만, 나머지는 "더 보기"
  const [view, setView] = useState({ map: true, list: true });
  const [more, setMore] = useState(false);
  const [picking, setPicking] = useState<string | null>(null); // "→ 일정"을 펼친 카드
  useEffect(() => { try { const v = JSON.parse(localStorage.getItem("fff:wishes:view") ?? "null"); if (v) setView(v); } catch {} }, []);
  const toggle = (k: "map" | "list") => setView((v) => { const n = { ...v, [k]: !v[k] }; try { localStorage.setItem("fff:wishes:view", JSON.stringify(n)); } catch {} return n; });
  const wishes = places.filter((p) => p.day === 0).sort((a, b) => b.pos - a.pos); // 최근 스크랩이 위
  const done = (error: { message: string } | null) => { setErr(error?.message ?? ""); if (!error) reload(); };

  async function star(h: Hit) {
    if (wishes.some((p) => placeKey(p) === h.key)) return setErr(`'${h.name}'은(는) 이미 별표했어요`); // 일정에 있어도 별표는 따로 가능
    done((await db.from("places").insert({ trip_id: trip.id, day: 0, pos: (wishes[0]?.pos ?? 0) + GAP, name: h.name,
      address: h.address, lat: h.lat, lng: h.lng, ...h.ids, created_by: nick, updated_by: nick })).error);
  }
  async function unstar(p: Place) {
    if (!confirm(`'${p.name}' 별표를 뺄까요? (공사 일지에서 원상복구할 수 있어요)`)) return;
    done((await db.rpc("remove_row", { p_tbl: "places", p_id: p.id, p_actor: nick })).error);
  }
  async function toDay(p: Place, d: number) { // 그날 일정 맨 끝에 복사 (별표는 그대로)
    if (places.some((x) => x.day === d && same(x, p))) return setErr(`'${p.name}'은(는) 이미 ${d}일차 일정에 있어요`);
    const last = Math.max(0, ...places.filter((x) => x.day === d).map((x) => x.pos));
    const { lat, lng, name, address, kakao_id, google_id, memo } = p; // 별표에 적은 메모도 같이 가져간다
    done((await db.from("places").insert({ trip_id: trip.id, day: d, pos: last + GAP, name, address, lat, lng, kakao_id, ...(google_id ? { google_id } : {}), memo, created_by: nick, updated_by: nick })).error);
  }
  // 이 별표 장소가 들어간 일정 일차들
  // 같은 장소 = 카카오/구글 장소 id 가 같을 때 (장소는 모두 검색으로 넣으므로 id 가 있다. 이름은 동명 지점이 있어 쓰지 않는다)
  const same = (x: Place, p: Place) => !!placeKey(x) && placeKey(x) === placeKey(p);
  const inDays = (p: Place) => [...new Set(places.filter((x) => x.day >= 1 && same(x, p)).map((x) => x.day))].sort((a, b) => a - b);

  // 지도 핀을 누르면: 그 카드 강조 + (접혀 있으면 펼치고) 카드로 스크롤
  function pickFromMap(id: string) {
    setSel(id);
    if (wishes.findIndex((p) => p.id === id) >= LIST_SHOW) setMore(true);
    setTimeout(() => document.getElementById(`wish-${id}`)?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "nearest" }), 50);
  }

  const search = (
    <div className="space-y-2">
      <Finder region={trip.region} onPick={star} placeholder={`가고 싶은 곳 검색해서 별표 (예: ${trip.region && trip.region !== "kr" ? "현지 카페" : "강릉 카페"})`} />
      {err && <p className="text-sm text-m0">{err}</p>}
    </div>
  );

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {/* 제목은 한 줄로(줄바꿈 금지), 설명은 아래 줄 → 좁은 화면에서 버튼과 부딪혀 잘리지 않게 */}
        <h2 className="min-w-0 flex-1"><span className="whitespace-nowrap font-title text-lg">★ 가고 싶은 곳 <span className="text-sm text-ink/50">{wishes.length}곳</span></span>
          <span className="block text-xs text-ink/50">별표해 두고 같이 골라요</span></h2>
        {wishes.length > 0 && (["map", "list"] as const).map((k) => (
          <button key={k} onClick={() => toggle(k)} aria-pressed={view[k]}
            className={`compact shrink-0 rounded-full px-3 py-1 text-xs ${view[k] ? "bg-ink text-paper" : "bg-ink/10 text-ink/60"}`}>
            {k === "map" ? "지도" : "목록"} {view[k] ? "▴" : "▾"}</button>))}
      </div>
      {/* 배치: 지도(폭 전체) → 검색 → 카드(넓은 화면 2열). 지도 핀을 누르면 그 카드로 */}
      {wishes.length > 0 && view.map && (
        <TripMap trip={trip} places={wishes} sel={sel} star size="h-64 w-full md:h-96" pinColor={(p) => colorOf(starBy(p), trip.members)} onPick={pickFromMap} />
      )}
      {search}
      {wishes.length > 0 && view.list && <div>
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-2 sm:grid-cols-2">
          {(more ? wishes : wishes.slice(0, LIST_SHOW)).map((p) => {
            const ds = inDays(p);
            return (
              /* 1줄 = ★ 이름·주소(말줄임) 별표한 사람, 2줄 = 메모·이미 들어간 일차·→ 일정, 펼치면 일차 칩 */
              <li key={p.id} id={`wish-${p.id}`} className={`scroll-mt-24 rounded-xl bg-white px-2.5 py-2 text-sm shadow-sm ring-1 ${sel === p.id ? "ring-2 ring-brick" : "ring-ink/5"}`}>
                <div className="flex items-center gap-1.5">
                  <button onClick={() => unstar(p)} aria-label="별표 빼기" title="별표 빼기" className="compact h-7 w-7 shrink-0 rounded-full text-lg leading-none hover:bg-ink/5" style={{ color: colorOf(starBy(p), trip.members) }}>★</button>
                  <button onClick={() => setSel(sel === p.id ? null : p.id)} className="compact min-w-0 flex-1 text-left leading-tight">
                    <b className="block truncate">{p.name}</b><span className="block truncate text-[11px] text-ink/50">{p.address}</span></button>
                  <span className="shrink-0 text-[11px] text-ink/45"><Who name={starBy(p)} members={trip.members} /></span>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5 pl-8 text-xs">
                  <Extra kind="memo" value={p.memo} onSave={async (v) => done((await db.from("places").update({ memo: v, updated_by: nick }).eq("id", p.id)).error)} />
                  {ds.length > 0 && <span className="shrink-0 whitespace-nowrap rounded-full bg-m2/30 px-2 py-1 text-ink">✓ {ds.join("·")}일차</span>}
                  {otherMap(p, trip) && <span className="text-[11px] text-ink/45">다른 지도에서 찾은 곳</span>}
                  {/* 카카오맵 장소 페이지(사진·리뷰·영업시간). 카카오 id 가 없으면 지도 위치. 구글 장소는 링크 없음(결정 12-04) */}
                  {!p.google_id && <a href={p.kakao_id ? `https://place.map.kakao.com/${p.kakao_id}` : `https://map.kakao.com/link/map/${encodeURIComponent(p.name)},${p.lat},${p.lng}`}
                    target="_blank" rel="noreferrer" className="ml-auto shrink-0 text-brick underline">카카오맵</a>}
                  <button onClick={() => setPicking(picking === p.id ? null : p.id)} aria-expanded={picking === p.id}
                    className={`compact ${p.google_id ? "ml-auto " : ""}shrink-0 rounded-full px-2.5 py-1 ${picking === p.id ? "bg-ink text-paper" : "bg-ink/5 text-ink/70 hover:bg-ink/10"}`}>→ 일정</button>
                </div>
                {picking === p.id && <div className="mt-2 flex flex-wrap gap-1 pl-8">
                  {Array.from({ length: days }, (_, i) => i + 1).map((d) => (
                    <button key={d} disabled={ds.includes(d)} onClick={() => { toDay(p, d); setPicking(null); }}
                      className="compact rounded-full bg-blush/70 px-2.5 py-1 text-xs hover:bg-blush disabled:bg-m2/20 disabled:opacity-100 disabled:text-ink/45">
                      {d}일차 <span className="text-ink/50">{dayDate(trip, d)}</span>{ds.includes(d) && " ✓"}</button>))}
                </div>}
              </li>);
          })}
        </ul>
        {wishes.length > LIST_SHOW && <button onClick={() => setMore(!more)} className="compact mt-2 w-full rounded-xl bg-ink/5 py-2 text-xs text-ink/60">
          {more ? "접기 ▴" : `${wishes.length - LIST_SHOW}곳 더 보기 ▾`}</button>}
      </div>}
    </section>
  );
}
