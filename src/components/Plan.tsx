"use client";
// 1F 일정: 날짜별 장소 목록 + 카카오맵. 폰에서는 지도가 위, 장소 이름을 누르면 지도 핀 강조.
import { dayDate, dayWeek } from "@/lib/when";
import { Who } from "@/lib/who";
import { Fragment, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Place, Trip } from "@/lib/types";
import KakaoMap, { loadKakao } from "./KakaoMap";
import GoogleMap, { searchGoogle } from "./GoogleMap";
import { isAbroad } from "@/lib/region";

// 검색 결과 (카카오·구글 공통). ids 는 그대로 places 에 넣는다: 장소는 kakao_id 또는 google_id 중 하나
export type Hit = { key: string; ids: { kakao_id?: string; google_id?: string }; name: string; address: string; lat: number; lng: number };
type KakaoHit = { id: string; place_name: string; address_name: string; road_address_name: string; x: string; y: string };
// 같은 장소 판단용 키
export const placeKey = (p: Pick<Place, "kakao_id" | "google_id">) => p.kakao_id ?? p.google_id ?? null;
// 이 집 지도(국내=카카오, 해외=구글)가 아닌 다른 지도에서 찾은 장소 (지역을 바꾼 집): 목록에만 보인다
export const otherMap = (p: Place, trip: Trip) => (isAbroad(trip.region) ? !!p.kakao_id : !!p.google_id);

// 집 지역에 맞는 지도
export function TripMap(props: { trip: Trip; places: Place[]; sel?: string | null; star?: boolean; pinColor?: (p: Place) => string; onPick?: (id: string) => void; size?: string }) {
  const { trip, ...rest } = props;
  return isAbroad(trip.region) ? <GoogleMap {...rest} region={trip.region!} /> : <KakaoMap {...rest} />;
}

const kakaoLink = (p: Place) => `https://map.kakao.com/link/to/${encodeURIComponent(p.name)},${p.lat},${p.lng}`;
export const GAP = 1024;
// 정렬된 list 의 idx 번째 자리에 들어갈 pos. 앞뒤 사이에 틈이 없으면 null
function posAt(list: Place[], idx: number): number | null {
  const prev = list[idx - 1]?.pos, next = list[idx]?.pos;
  if (prev == null && next == null) return GAP;
  if (prev == null) return next! - GAP;
  if (next == null) return prev + GAP;
  return next - prev >= 2 ? Math.floor((prev + next) / 2) : null;
}
const card = "rounded-2xl bg-white p-3 shadow-sm ring-1 ring-ink/5";

export default function Plan({ db, trip, places, nick, reload, days }: {
  db: SupabaseClient; trip: Trip; places: Place[]; nick: string; reload: () => void; days: number;
}) {
  const [day, setDay] = useState(1);
  const [sel, setSel] = useState<string | null>(null);
  const [pending, setPending] = useState<Hit | null>(null); // 검색에서 고른 장소. 넣을 자리를 고르는 중
  const [err, setErr] = useState("");
  const list = places.filter((p) => p.day === day).sort((a, b) => a.pos - b.pos);

  // 순서 번호 사이에 틈을 둬서, 끼워 넣기·이동이 장소 하나만 고치면 되게 (공사 일지 한 줄)
  async function posFor(others: Place[], idx: number) {
    let pos = posAt(others, idx);
    if (pos == null) { // 틈이 다 찼으면 한 번 다시 벌린다
      others = others.map((p, i) => ({ ...p, pos: (i + 1) * GAP }));
      await Promise.all(others.map((p) => db.from("places").update({ pos: p.pos, updated_by: nick }).eq("id", p.id)));
      pos = posAt(others, idx)!;
    }
    return pos;
  }
  // 고르면: 목록이 비었으면 바로 넣고, 아니면 "어디에 넣을까요?" 자리 고르기
  const pick = (h: Hit) => (list.length ? setPending(h) : add(h, 0));
  async function add(h: Hit, idx: number) {
    const { error } = await db.from("places").insert({
      trip_id: trip.id, day, pos: await posFor(list, idx), name: h.name,
      address: h.address, lat: h.lat, lng: h.lng, ...h.ids, created_by: nick, updated_by: nick });
    if (error) return setErr(error.message);
    setErr(""); setPending(null); reload();
  }
  async function patch(p: Place, v: Partial<Place>) {
    const { error } = await db.from("places").update({ ...v, updated_by: nick }).eq("id", p.id);
    if (error) setErr(error.message); else reload();
  }
  async function move(i: number, d: -1 | 1) {
    if (!list[i + d]) return;
    patch(list[i], { pos: await posFor(list.filter((_, j) => j !== i), i + d) });
  }
  // 시간 적힌 장소를 시간순으로 (시간 없는 장소는 원래 순서대로 뒤에)
  const byTime = [...list].sort((a, b) => (a.time ?? "99") < (b.time ?? "99") ? -1 : (a.time ?? "99") > (b.time ?? "99") ? 1 : a.pos - b.pos);
  const outOfOrder = list.filter((p) => p.time).length >= 2 && byTime.some((p, i) => p.id !== list[i].id);
  async function sortByTime() {
    await Promise.all(byTime.map((p, i) => (i + 1) * GAP !== p.pos && db.from("places").update({ pos: (i + 1) * GAP, updated_by: nick }).eq("id", p.id)));
    reload();
  }
  async function del(p: Place) {
    if (!confirm(`'${p.name}'을(를) 철거할까요? (공사 일지에서 원상복구할 수 있어요)`)) return;
    const { error } = await db.rpc("remove_row", { p_tbl: "places", p_id: p.id, p_actor: nick });
    if (error) setErr(error.message); else reload();
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2">
      <div className="space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {Array.from({ length: days }, (_, i) => i + 1).map((d) => (
            <button key={d} onClick={() => { setDay(d); setSel(null); setPending(null); }}
              className={`whitespace-nowrap rounded-2xl px-3.5 py-1 text-sm leading-tight ${d === day ? "bg-ink text-paper" : "bg-ink/10"}`}>
              {d}일차<span className="block text-[11px] opacity-60">{dayDate(trip, d)} ({dayWeek(trip, d)})</span></button>
          ))}
        </div>
        {pending ? (
          <div className="flex items-center gap-2 rounded-xl bg-blush p-2.5 text-sm">
            <span className="min-w-0 flex-1"><b>{pending.name}</b><span className="block text-xs text-ink/60">넣을 자리를 아래에서 골라 주세요</span></span>
            <button onClick={() => add(pending, list.length)} className="shrink-0 rounded-full bg-ink px-3 py-1 text-xs text-paper">맨 끝에</button>
            <button onClick={() => setPending(null)} className="shrink-0 px-1 text-xs text-ink/60 underline">취소</button>
          </div>
        ) : <Finder region={trip.region} onPick={pick} />}
        {err && <p className="text-sm text-m0">{err}</p>}
        {outOfOrder && <button onClick={sortByTime} className="w-full rounded-xl bg-blush/70 py-2 text-sm">🕒 시간순으로 정렬하기</button>}
        <ol className="space-y-2">
          {list.map((p, i) => (<Fragment key={p.id}>
            {pending && <Gap onClick={() => add(pending, i)} />}
            <li className={`${card} flex gap-2 ${sel === p.id ? "ring-2 ring-brick" : ""}`}>
              {/* 왼쪽 세로 줄: 번호 + 위/아래 (이름 줄을 가리지 않게) */}
              <div className="flex w-7 shrink-0 flex-col items-center gap-0.5">
                <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs text-white ${sel === p.id ? "bg-brick" : "bg-ink"}`}>{i + 1}</span>
                {list.length > 1 && <>
                  <button onClick={() => move(i, -1)} disabled={i === 0} aria-label="위로" className="compact h-7 w-7 rounded-full text-sm text-ink/50 hover:bg-ink/5">↑</button>
                  <button onClick={() => move(i, 1)} disabled={i === list.length - 1} aria-label="아래로" className="compact h-7 w-7 rounded-full text-sm text-ink/50 hover:bg-ink/5">↓</button>
                </>}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-start gap-1">
                  <button onClick={() => setSel(sel === p.id ? null : p.id)} className="compact min-w-0 flex-1 break-words pt-0.5 text-left"><b>{p.name}</b></button>
                  <button onClick={() => del(p)} className="compact -mr-1 -mt-0.5 h-7 w-7 shrink-0 rounded-full text-m0/70 hover:bg-m0/10" aria-label="철거">✕</button>
                </div>
                <p className="text-xs text-ink/55">{p.address}</p>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <Extra kind="time" value={p.time} onSave={(v) => patch(p, { time: v })} />
                  <Extra kind="memo" value={p.memo} onSave={(v) => patch(p, { memo: v })} />
                </div>
                <div className="mt-1.5 flex justify-between gap-2 text-xs text-ink/40">
                  <span>마지막 공사 <Who name={p.updated_by} members={trip.members} /></span>
                  {otherMap(p, trip) && <span className="shrink-0">다른 지도에서 찾은 곳 · 지도에 안 보여요</span>}
                  {p.lat != null && !p.google_id && !isAbroad(trip.region) && <a href={kakaoLink(p)} target="_blank" rel="noreferrer" className="shrink-0 text-brick underline">카카오맵 길찾기</a>}
                </div>
              </div>
            </li>
          </Fragment>))}
          {pending && list.length > 0 && <Gap onClick={() => add(pending, list.length)} />}
          {list.length === 0 && <p className="py-6 text-center text-sm text-ink/40">{day}일차({dayDate(trip, day)} {dayWeek(trip, day)}요일)에 갈 곳을 검색해서 추가하세요</p>}
        </ol>
      </div>
      <div className="order-first md:order-none"><TripMap trip={trip} places={list} sel={sel} /></div>
    </div>
  );
}

// 시간·메모: 비어 있으면 "+ 시간" 버튼만, 누르면 입력창. 값이 있으면 칩으로 보이고 누르면 고친다.
export function Extra({ kind, value, onSave }: { kind: "time" | "memo"; value: string | null; onSave: (v: string | null) => void }) {
  const [open, setOpen] = useState(false);
  const label = kind === "time" ? "시간" : "메모";
  if (open) {
    const done = (v: string) => { setOpen(false); if (v.trim() !== (value ?? "")) onSave(v.trim() || null); };
    return (
      <input autoFocus type={kind === "time" ? "time" : "text"} placeholder={label} defaultValue={value ?? ""}
        className={kind === "time" ? "w-36" : "min-w-0 flex-1 basis-40"}
        onBlur={(e) => done(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape") setOpen(false); }} />
    );
  }
  if (!value) return (
    <button onClick={() => setOpen(true)} className="compact rounded-full border border-dashed border-ink/25 px-2.5 py-1 text-xs text-ink/45 hover:text-ink">+ {label}</button>
  );
  return (
    <button onClick={() => setOpen(true)} aria-label={`${label} 고치기`}
      className={`compact rounded-full px-2.5 py-1 text-left text-sm ${kind === "time" ? "bg-ink text-paper tabular-nums" : "min-w-0 max-w-full break-words bg-blush/70 text-ink"}`}>
      {kind === "time" ? "🕒 " : ""}{value}
    </button>
  );
}

export const isKakaoLink = (q: string) => /kko\.to\/|map\.kakao\.com|^\s*\d{6,}\s*$/.test(q);
export const LINK_HINT = "못 찾으면 카카오맵 앱에서 [공유 → 링크 복사] 한 주소를 붙여 넣어 보세요";
// 카카오 장소 검색 (영수증 항목 📍 도 같이 쓴다)
export async function searchKakao(q: string): Promise<Hit[]> {
  // 카카오맵 공유 링크(또는 장소 번호)를 붙였으면 그 장소 하나 (키워드 검색에 안 나오는 가게용, /api/kakao/place)
  if (isKakaoLink(q)) {
    const r = await fetch(`/api/kakao/place?q=${encodeURIComponent(q)}`);
    if (!r.ok) return [];
    const p = await r.json();
    return [{ key: p.id, ids: { kakao_id: p.id }, name: p.name, address: p.address, lat: +p.lat, lng: +p.lng }];
  }
  const k = await loadKakao();
  return new Promise((ok) => new k.maps.services.Places().keywordSearch(q, (r: KakaoHit[], status: string) => ok(status === k.maps.services.Status.OK
    ? r.map((h) => ({ key: h.id, ids: { kakao_id: h.id }, name: h.place_name, address: h.road_address_name || h.address_name, lat: +h.y, lng: +h.x })) : [])));
}

// 장소 검색 (국내 = 카카오, 해외 = 구글). 결과를 누르면 onPick. 구글은 검색 버튼 1번 = 과금 1건 → 입력 중엔 안 부른다
export function Finder({ region, onPick, onClose, autoFocus, placeholder }: { region?: string; onPick: (h: Hit) => void; onClose?: () => void; autoFocus?: boolean; placeholder?: string }) {
  placeholder ??= isAbroad(region) ? "장소 검색 (예: 도쿄 라멘)" : "장소 검색 (예: 강릉 순두부)";
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[] | null>(null);
  const [err, setErr] = useState("");
  async function search() {
    if (!q.trim()) return;
    try {
      setErr("");
      if (isAbroad(region)) return setHits(await searchGoogle(q, region!));
      setHits(await searchKakao(q));
    } catch (e) { setErr((e as Error).message); }
  }
  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <input autoFocus={autoFocus} className="min-w-0 flex-1" placeholder={placeholder} value={q}
          onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") search(); if (e.key === "Escape") onClose?.(); }} />
        <button onClick={search} className="rounded-lg bg-ink px-3 text-white">검색</button>
        {onClose && <button onClick={onClose} className="rounded-lg bg-ink/10 px-3" aria-label="닫기">✕</button>}
      </div>
      {err && <p className="text-sm text-m0">{err}</p>}
      {hits && (
        <ul className="max-h-56 overflow-y-auto rounded-xl bg-white shadow-sm ring-1 ring-ink/5">
          {hits.map((h) => (
            <li key={h.key}><button onClick={() => { onPick(h); setHits(null); setQ(""); }} className="w-full border-b border-ink/5 px-3 py-2 text-left text-sm hover:bg-brick/10">
              <b>{h.name}</b> <span className="text-ink/55">{h.address}</span></button></li>
          ))}
          {hits.length === 0 && <li className="px-3 py-2 text-sm text-ink/40">검색 결과가 없어요{!isAbroad(region) && <span className="mt-0.5 block text-xs">{isKakaoLink(q) ? "링크에서 장소를 못 읽었어요. 가게 이름으로 찾아보거나 링크를 다시 복사해 주세요" : LINK_HINT}</span>}</li>}
        </ul>
      )}
    </div>
  );
}

// 넣을 자리 고르기 중에만 카드 사이에 나타나는 자리
function Gap({ onClick }: { onClick: () => void }) {
  return (
    <li>
      <button onClick={onClick} className="w-full rounded-xl border-2 border-dashed border-brick/50 bg-brick/5 py-2 text-sm text-brick hover:bg-brick/10">↓ 여기에 넣기</button>
    </li>
  );
}
