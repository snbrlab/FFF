"use client";
// 여행지 고르기: 국내(기본) · 자주 가는 나라 칩 · 다른 나라 목록. 집 짓기 공사 개요와 집 관리에서 쓴다.
import { useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Place, Trip } from "@/lib/types";
import { FREQUENT, countries, currencyOf, flagOf, isAbroad, nameOf } from "@/lib/region";

export function RegionPick({ value, onChange }: { value: string; onChange: (r: string) => void }) {
  const chip = (r: string) => (
    <button key={r} type="button" onClick={() => onChange(r)} aria-pressed={value === r}
      className={`compact rounded-full px-2.5 py-1 text-sm ring-1 ${value === r ? "bg-ink text-paper ring-ink" : "bg-white text-ink/70 ring-ink/15"}`}>
      {r === "kr" ? "국내" : `${flagOf(r)} ${nameOf(r)}`}</button>);
  const other = !["kr", ...FREQUENT].includes(value);
  return (
    <div className="flex flex-wrap gap-1.5">
      {["kr", ...FREQUENT].map(chip)}
      {other && chip(value)}
      <select aria-label="다른 나라" value="" onChange={(e) => e.target.value && onChange(e.target.value)} className="w-32 text-sm">
        <option value="">다른 나라…</option>
        {countries().map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
      </select>
    </div>
  );
}

// 집 관리: 여행지 바꾸기. 국내 ↔ 해외면 지도가 바뀌어서, 다른 지도에서 찾은 장소는 목록에만 남는다(구글 약관: 구글 장소는 구글 지도 위에서만)
// 현지 통화는 지출이 아직 없을 때만 따라 바꾼다 (이미 적은 지출의 통화는 그대로)
export default function TripRegion({ db, trip, places, hasSpends, reload }: { db: SupabaseClient; trip: Trip; places: Place[]; hasSpends: boolean; reload: () => void }) {
  const cur = trip.region ?? "kr";
  const [r, setR] = useState(cur);
  const [err, setErr] = useState("");
  const toAbroad = isAbroad(r);
  const lost = r === cur || toAbroad === isAbroad(cur) ? 0 : places.filter((p) => (toAbroad ? p.kakao_id : p.google_id)).length;
  async function save() {
    if (lost && !confirm(`장소 ${lost}곳은 다른 지도에서 찾은 곳이라 지도에 안 보이고 목록에만 남아요. 바꿀까요?`)) return;
    const { error } = await db.from("trips").update({ region: r, ...(hasSpends ? {} : { currency: currencyOf(r) }) }).eq("id", trip.id);
    if (error) setErr(error.message); else { setErr(""); reload(); }
  }
  return (
    <div className="rounded-xl bg-white p-3 text-sm text-ink shadow-sm ring-1 ring-ink/10">
      <p className="mb-2 text-xs text-ink/55">여행지: <b>{cur === "kr" ? "국내 (카카오 지도)" : `${flagOf(cur)} ${nameOf(cur)} (구글 지도)`}</b></p>
      <RegionPick value={r} onChange={setR} />
      {r !== cur && <div className="mt-2 flex items-center gap-2">
        <span className="min-w-0 flex-1 text-xs text-ink/55">{lost ? `장소 ${lost}곳은 지도에서 빠지고 목록에만 남아요` : "집 모양과 지도가 바뀌어요"}</span>
        <button onClick={save} className="shrink-0 rounded-lg bg-ink px-4 py-1.5 text-paper">바꾸기</button></div>}
      {err && <p className="mt-2 text-xs text-m0">{err}</p>}
    </div>
  );
}
