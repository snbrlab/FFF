"use client";
import { Who } from "@/lib/who";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Hist } from "@/lib/types";

const LABEL: Record<string, string> = { day: "일차", pos: "순서", name: "이름", time: "시간", memo: "메모", address: "주소",
  title: "항목", amount: "금액", paid_by: "낸 사람", split_among: "나눈 사람", category: "분류", place_id: "장소" };
const show = (v: unknown) => (v == null || v === "" ? "없음" : Array.isArray(v) ? v.join(", ") : String(v));

function describe(h: Hist): string {
  const r = (h.new ?? h.old)!;
  const what = h.tbl === "places" ? `장소 '${r.name}'` : `지출 '${r.title}'`;
  if (h.op === "INSERT") return `${what} 추가`;
  if (h.op === "DELETE") return `${what} 삭제`;
  const diffs = Object.keys(h.new!).filter((k) => LABEL[k] && JSON.stringify(h.new![k]) !== JSON.stringify(h.old![k]))
    .map((k) => `${LABEL[k]}: ${show(h.old![k])} → ${show(h.new![k])}`);
  return `${what} 수정 (${diffs.join(", ")})`;
}

export default function History({ db, hist, nick, reload, members }: { db: SupabaseClient; hist: Hist[]; nick: string; reload: () => void; members: string[] }) {
  async function revert(h: Hist) {
    if (!confirm("이 변경을 되돌릴까요?")) return;
    const { error } = await db.rpc("revert_history", { p_id: h.id, p_actor: nick });
    if (error) alert(error.message); else reload();
  }
  return (
    <ul className="mx-auto max-w-2xl space-y-2">
      {hist.map((h) => (
        <li key={h.id} className="flex items-start gap-2 rounded-2xl bg-white shadow-sm ring-1 ring-ink/5 p-3 text-sm">
          <div className="flex-1"><p><Who name={h.actor} members={members} /> · {describe(h)}</p>
            <p className="text-xs text-ink/40">{new Date(h.at).toLocaleString("ko-KR")}</p></div>
          <button onClick={() => revert(h)} className="shrink-0 rounded-lg bg-ink/5 px-2 py-1 text-xs">되돌리기</button>
        </li>
      ))}
      {hist.length === 0 && <p className="py-6 text-center text-sm text-ink/40">아직 편집 이력이 없어요</p>}
    </ul>
  );
}
