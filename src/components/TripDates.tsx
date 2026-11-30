"use client";
// 여행 날짜 바꾸기. 장소·지출은 "n일차"로 저장되므로 시작일을 옮기면 일정이 통째로 같이 옮겨진다.
// 줄일 때 잘려 나갈 일차에 장소·지출이 있으면 막는다 (안 그러면 화면에서 사라짐). trips 는 공사 일지에 남지 않는다.
import { useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Expense, Place, Trip } from "@/lib/types";
import { tripDays } from "@/lib/when";

export default function TripDates({ db, trip, places, exps, reload }: {
  db: SupabaseClient; trip: Trip; places: Place[]; exps: Expense[]; reload: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [start, setStart] = useState(trip.start_date);
  const [end, setEnd] = useState(trip.end_date);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  function show() { setStart(trip.start_date); setEnd(trip.end_date); setErr(""); setOpen(true); }
  async function save() {
    if (!start || !end || end < start) return setErr("시작일이 종료일보다 늦어요");
    const days = tripDays({ start_date: start, end_date: end });
    const used = [...places.map((p) => p.day), ...exps.map((e) => e.day ?? 0)].filter((d) => d > days);
    if (used.length) {
      const ds = [...new Set(used)].sort((a, b) => a - b).join("·");
      return setErr(`${ds}일차에 장소나 지출이 있어요. ${days}일로 줄이려면 먼저 다른 날로 옮기거나 지워 주세요`);
    }
    setBusy(true);
    const { error } = await db.from("trips").update({ start_date: start, end_date: end }).eq("id", trip.id);
    setBusy(false);
    if (error) return setErr(error.message);
    setOpen(false); reload();
  }

  if (!open) return <button className="underline" onClick={show}>날짜 바꾸기</button>;
  return (
    <div className="basis-full rounded-xl bg-white p-3 text-sm text-ink shadow-sm ring-1 ring-ink/10">
      <p className="mb-2 text-xs text-ink/55">시작일을 옮기면 일정이 통째로 같이 옮겨져요 (1일차 = 새 시작일)</p>
      <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-2">
        <input type="date" className="min-w-0" aria-label="시작일" value={start} onChange={(e) => { setStart(e.target.value); if (end < e.target.value) setEnd(e.target.value); }} />
        <input type="date" className="min-w-0" aria-label="종료일" value={end} min={start} onChange={(e) => setEnd(e.target.value)} />
      </div>
      {err && <p className="mt-2 text-xs text-m0">{err}</p>}
      <div className="mt-2 flex justify-end gap-2">
        <button onClick={() => setOpen(false)} className="rounded-lg bg-ink/10 px-3 py-1.5 text-xs">취소</button>
        <button onClick={save} disabled={busy} className="rounded-lg bg-ink px-3 py-1.5 text-xs text-paper">{busy ? "바꾸는 중…" : "저장"}</button>
      </div>
    </div>
  );
}
