"use client";
// 집 관리: 입주민 추가. 새 사람은 맨 뒤 호실(예: 5번째 → 305호)을 받고, 이미 있는 사람의 호실·색은 안 바뀐다.
// 이름 바꾸기·내보내기는 일부러 없다: 장소·지출·메모에 이름이 그대로 적혀 있어서, 바꾸면 기록이 끊긴다.
// trips 는 공사 일지에 남지 않는다. ponytail: 동시에 두 명이 추가하면 마지막 저장이 이김 (4명 규모에서는 무시)
import { useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Trip } from "@/lib/types";

const MAX = 12; // trips.members 의 DB 제약과 같다 (0001_init.sql)

export default function AddMembers({ db, trip, reload }: { db: SupabaseClient; trip: Trip; reload: () => void }) {
  const [draft, setDraft] = useState("");
  const [err, setErr] = useState("");
  const [done, setDone] = useState("");
  const [busy, setBusy] = useState(false);
  const n = trip.members.length;

  async function add() {
    const name = draft.trim();
    if (!name) return;
    setDone("");
    if (/[,\s]/.test(name)) return setErr("이름에는 띄어쓰기나 쉼표를 쓸 수 없어요");
    if (name.length > 12) return setErr("이름은 12글자까지예요");
    if (trip.members.includes(name)) return setErr(`${name}님은 이미 입주해 있어요`);
    if (n >= MAX) return setErr(`입주민은 ${MAX}명까지예요`);
    setBusy(true);
    const { error } = await db.from("trips").update({ members: [...trip.members, name] }).eq("id", trip.id);
    setBusy(false);
    if (error) return setErr(error.message);
    setErr(""); setDraft(""); setDone(`${name}님이 ${301 + n}호에 입주했어요`); reload();
  }

  return (
    <div className="rounded-xl bg-white p-3 text-sm text-ink shadow-sm ring-1 ring-ink/10">
      <p className="mb-2 text-ink/60">입주민 추가 <span className="text-ink/40">· 지금 {n}명(최대 {MAX}) · 새 사람은 {n < MAX ? `${301 + n}호` : "—"}</span></p>
      <p className="mb-2 text-xs text-ink/45">이미 적은 지출의 "나눈 사람"에는 저절로 안 들어가요</p>
      <div className="flex gap-2">
        <input className="min-w-0 flex-1" placeholder="새 입주민 이름" aria-label="새 입주민 이름" value={draft} maxLength={12} disabled={n >= MAX}
          onChange={(e) => { setDraft(e.target.value); setErr(""); }}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); add(); } }} />
        <button onClick={add} disabled={busy || !draft.trim() || n >= MAX} className="shrink-0 rounded-lg bg-ink px-4 text-paper">{busy ? "추가 중…" : "입주"}</button>
      </div>
      {err && <p className="mt-2 text-xs text-m0">{err}</p>}
      {done && <p className="mt-2 text-xs text-ink/70">{done}</p>}
    </div>
  );
}
