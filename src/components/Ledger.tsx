"use client";
import { Who } from "@/lib/who";
import { useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Expense, Place, Trip } from "@/lib/types";
import { settle } from "@/lib/settle";

const won = (n: number) => n.toLocaleString("ko-KR") + "원";
const CATS = ["식비", "교통", "숙소", "입장/체험", "쇼핑", "기타"];

export default function Ledger({ db, trip, exps, places, nick, reload }: {
  db: SupabaseClient; trip: Trip; exps: Expense[]; places: Place[]; nick: string; reload: () => void;
}) {
  const blank = { title: "", amount: "", paid_by: nick, split: trip.members, category: "식비", place_id: "" };
  const [f, setF] = useState(blank);
  const [editing, setEditing] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const total = exps.reduce((a, e) => a + e.amount, 0);
  const transfers = settle(exps, trip.members);

  async function save() {
    const amount = Math.round(Number(f.amount));
    if (!f.title.trim() || !(amount >= 0) || f.split.length === 0) return setErr("항목, 금액, 같이 나눈 사람을 확인하세요");
    const row = { trip_id: trip.id, title: f.title.trim(), amount, paid_by: f.paid_by, split_among: f.split,
      category: f.category, place_id: f.place_id || null, updated_by: nick };
    const { error } = editing ? await db.from("expenses").update(row).eq("id", editing) : await db.from("expenses").insert(row);
    if (error) return setErr(error.message);
    setErr(""); setEditing(null); setF(blank); reload();
  }
  async function del(e: Expense) {
    if (!confirm(`'${e.title}' 삭제? (이력에서 되돌릴 수 있어요)`)) return;
    const { error } = await db.rpc("remove_row", { p_tbl: "expenses", p_id: e.id, p_actor: nick });
    if (error) setErr(error.message); else reload();
  }
  const edit = (e: Expense) => { setEditing(e.id); setF({ title: e.title, amount: String(e.amount), paid_by: e.paid_by,
    split: e.split_among, category: e.category ?? "기타", place_id: e.place_id ?? "" }); };

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2">
      <div className="space-y-3">
        <div className="rounded-2xl bg-white shadow-sm ring-1 ring-ink/5 p-3 text-sm space-y-1">
          <p>총 지출 <b>{won(total)}</b> · 1인당 평균 <b>{won(Math.round(total / trip.members.length))}</b></p>
          {transfers.length === 0 ? <p className="text-ink/40">정산할 내역이 없어요</p> :
            transfers.map((t, i) => <p key={i}><b>{t.from}</b> → <b>{t.to}</b> <span className="text-caramel">{won(t.amount)}</span></p>)}
        </div>
        <div className="space-y-2 rounded-2xl bg-white shadow-sm ring-1 ring-ink/5 p-3">
          <div className="flex gap-2">
            <input className="flex-1" placeholder="항목 (예: 점심)" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
            <input className="w-28" inputMode="numeric" placeholder="금액" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value.replace(/\D/g, "") })} />
          </div>
          <div className="flex gap-2 text-sm">
            <label>낸 사람 <select value={f.paid_by} onChange={(e) => setF({ ...f, paid_by: e.target.value })}>{trip.members.map((m) => <option key={m}>{m}</option>)}</select></label>
            <select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{CATS.map((c) => <option key={c}>{c}</option>)}</select>
            <select className="min-w-0 flex-1" value={f.place_id} onChange={(e) => setF({ ...f, place_id: e.target.value })}>
              <option value="">장소 연결 안 함</option>{places.map((p) => <option key={p.id} value={p.id}>{p.day}일차 {p.name}</option>)}</select>
          </div>
          <div className="flex flex-wrap gap-3 text-sm">같이 나눈 사람:
            {trip.members.map((m) => <label key={m}><input type="checkbox" checked={f.split.includes(m)}
              onChange={(e) => setF({ ...f, split: e.target.checked ? [...f.split, m] : f.split.filter((x) => x !== m) })} /> {m}</label>)}
          </div>
          {err && <p className="text-sm text-red-600">{err}</p>}
          <div className="flex gap-2">
            <button onClick={save} className="flex-1 rounded-lg bg-ink py-2 text-white">{editing ? "수정 저장" : "추가"}</button>
            {editing && <button onClick={() => { setEditing(null); setF(blank); }} className="rounded-lg bg-ink/10 px-3">취소</button>}
          </div>
        </div>
      </div>
      <ul className="space-y-2">
        {exps.map((e) => (
          <li key={e.id} className="rounded-2xl bg-white shadow-sm ring-1 ring-ink/5 p-3 text-sm">
            <div className="flex items-center gap-2"><b className="flex-1">{e.title}</b><b>{won(e.amount)}</b></div>
            <p className="text-xs text-ink/55"><Who name={e.paid_by} members={trip.members} /> 결제 · {e.split_among.length === trip.members.length ? "전원" : e.split_among.join(", ")} · {e.category}
              {e.place_id && ` · ${places.find((p) => p.id === e.place_id)?.name ?? ""}`}</p>
            <div className="mt-1 flex justify-between text-xs text-ink/40"><span><Who name={e.updated_by} members={trip.members} /></span>
              <span><button onClick={() => edit(e)} className="mr-3 underline">수정</button><button onClick={() => del(e)} className="text-red-600 underline">삭제</button></span></div>
          </li>
        ))}
        {exps.length === 0 && <p className="py-6 text-center text-sm text-ink/40">아직 쓴 돈이 없어요</p>}
      </ul>
    </div>
  );
}
