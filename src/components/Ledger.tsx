"use client";
// 2F 가계부: 지출 + 정산(화면에서 계산).
// 송금 완료는 category "정산" 인 expenses 행으로 남긴다: 보낸 사람이 paid_by, 받은 사람이 split_among=[받은 사람].
// → 잔액 계산에 그대로 들어가 남은 송금이 줄어들고, 공사 일지·원상복구도 공짜로 따라온다.
import { Who, colorOf, unitOf } from "@/lib/who";
import { useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Expense, Place, Trip } from "@/lib/types";
import { settle, type Transfer } from "@/lib/settle";
import { dayDate, tripDays, todayDay } from "@/lib/when";

const won = (n: number) => n.toLocaleString("ko-KR") + "원";
const CATS = ["식비", "교통", "숙소", "입장/체험", "쇼핑", "기타"];
export const SETTLE = "정산";

export default function Ledger({ db, trip, exps, places, nick, reload }: {
  db: SupabaseClient; trip: Trip; exps: Expense[]; places: Place[]; nick: string; reload: () => void;
}) {
  const days = tripDays(trip);
  const blank = { title: "", amount: "", paid_by: nick, split: trip.members, category: "식비", place_id: "", day: todayDay(trip) };
  const [f, setF] = useState(blank);
  const [editing, setEditing] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const [showSettle, setShowSettle] = useState(false); // 모바일에서 번잡하지 않게 평소엔 접어 둠
  const spends = exps.filter((e) => e.category !== SETTLE);
  const paid = exps.filter((e) => e.category === SETTLE);
  const total = spends.reduce((a, e) => a + e.amount, 0);
  const transfers = settle(exps, trip.members);
  // day: 0 = 여행 준비(출발 전 예약·예매), null = 날짜 없음(예전 기록)
  const label = (d: number | null) => (d == null ? "날짜 없음" : d === 0 ? "여행 준비" : `${d}일차 · ${dayDate(trip, d)}`);

  async function save() {
    const amount = Math.round(Number(f.amount));
    if (!f.title.trim() || !(amount >= 0) || f.split.length === 0) return setErr("항목, 금액, 같이 나눈 사람을 확인하세요");
    const row = { trip_id: trip.id, title: f.title.trim(), amount, paid_by: f.paid_by, split_among: f.split,
      category: f.category, place_id: f.place_id || null, day: f.day, updated_by: nick };
    const { error } = editing ? await db.from("expenses").update(row).eq("id", editing) : await db.from("expenses").insert(row);
    if (error) return setErr(error.message);
    setErr(""); setEditing(null); setF({ ...blank, day: f.day }); reload();
  }
  async function del(e: Expense) {
    const what = e.category === SETTLE ? `${e.paid_by} → ${e.split_among[0]} ${won(e.amount)} 송금 기록` : `'${e.title}'`;
    if (!confirm(`${what}을(를) 철거할까요? (공사 일지에서 원상복구할 수 있어요)`)) return;
    const { error } = await db.rpc("remove_row", { p_tbl: "expenses", p_id: e.id, p_actor: nick });
    if (error) setErr(error.message); else reload();
  }
  async function sent(t: Transfer) {
    if (!confirm(`${unitOf(t.from, trip.members)}호 ${t.from} → ${unitOf(t.to, trip.members)}호 ${t.to} ${won(t.amount)}, 보냈나요?`)) return;
    const { error } = await db.from("expenses").insert({ trip_id: trip.id, title: `${t.from} → ${t.to} 송금`, amount: t.amount,
      paid_by: t.from, split_among: [t.to], category: SETTLE, day: todayDay(trip), updated_by: nick });
    if (error) setErr(error.message); else reload();
  }
  const edit = (e: Expense) => { setEditing(e.id); setF({ title: e.title, amount: String(e.amount), paid_by: e.paid_by,
    split: e.split_among, category: e.category ?? "기타", place_id: e.place_id ?? "", day: e.day ?? 1 }); };

  // 날짜별로 묶어서 (최근 일차가 위)
  const groups = [...new Set(spends.map((e) => e.day ?? -1))].sort((a, b) => b - a) // 최근 일차 → 여행 준비 → 날짜 없음
    .map((d) => ({ d, items: spends.filter((e) => (e.day ?? -1) === d) }));

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2">
      <div className="space-y-3">
        {/* 정산: 평소엔 한 줄 요약, 누르면 펼침 */}
        <div className="rounded-2xl bg-white text-sm shadow-sm ring-1 ring-ink/5">
          <button onClick={() => setShowSettle(!showSettle)} aria-expanded={showSettle} className="flex w-full items-center gap-2 p-3 text-left">
            <span className="min-w-0 flex-1">총 지출 <b>{won(total)}</b>
              <span className={`block text-xs ${transfers.length ? "text-brick" : paid.length ? "text-m2" : "text-ink/40"}`}>
                {transfers.length ? `정산 · 송금 ${transfers.length}건 남음` : paid.length ? "정산 끝 🎉" : "정산할 내역이 없어요"}</span></span>
            <span className="shrink-0 rounded-full bg-blush/70 px-3 py-1 text-xs">{showSettle ? "접기 ▴" : "정산 보기 ▾"}</span>
          </button>
          {showSettle && <div className="space-y-2 border-t border-dashed border-ink/15 p-3">
          <p className="text-xs text-ink/55">1인당 평균 {won(Math.round(total / trip.members.length))}</p>
          {transfers.length > 0 ? <>
            <p className="text-xs text-ink/55">이렇게 보내면 끝나요. 보냈으면 눌러 주세요</p>
            <ul className="space-y-1.5">
              {transfers.map((t) => (
                <li key={t.from + t.to} className="flex items-center gap-2">
                  <span className="min-w-0 flex-1"><Who name={t.from} members={trip.members} unit /> → <Who name={t.to} members={trip.members} unit /> <span className="text-brick">{won(t.amount)}</span></span>
                  <button onClick={() => sent(t)} className="shrink-0 rounded-full bg-ink px-3 py-1 text-xs text-paper">보냈어요</button>
                </li>))}
            </ul>
          </> : <p className={paid.length ? "text-m2" : "text-ink/40"}>{paid.length ? "정산 끝! 서로 주고받을 돈이 없어요 🎉" : "정산할 내역이 없어요"}</p>}
          {paid.length > 0 && <details className="pt-1 text-xs text-ink/55">
            <summary className="cursor-pointer">송금 기록 {paid.length}건</summary>
            <ul className="mt-1 space-y-1">{paid.map((e) => (
              <li key={e.id} className="flex items-center gap-2">
                <span className="text-m2">✓</span>
                <span className="min-w-0 flex-1"><Who name={e.paid_by} members={trip.members} /> → <Who name={e.split_among[0]} members={trip.members} /> {won(e.amount)}</span>
                <button onClick={() => del(e)} className="shrink-0 text-m0 underline">취소</button>
              </li>))}</ul>
          </details>}
          </div>}
        </div>

        {/* 입력 */}
        <div className="space-y-4 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-ink/5">
          <div className="grid grid-cols-[minmax(0,1fr)_8rem] gap-2">
            <input className="min-w-0" placeholder="항목 (예: 점심)" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
            <div className="relative">
              <input className="w-full pr-8 text-right" inputMode="numeric" placeholder="금액" aria-label="금액(원)"
                value={f.amount ? Number(f.amount).toLocaleString("ko-KR") : ""} onChange={(e) => setF({ ...f, amount: e.target.value.replace(/\D/g, "") })} />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-ink/45">원</span>
            </div>
          </div>
          <Field label="언제">
            {Array.from({ length: days + 1 }, (_, i) => i).map((d) => (
              <button key={d} onClick={() => setF({ ...f, day: d })} aria-pressed={f.day === d}
                className={`rounded-full px-3 py-1.5 text-sm ring-1 ${f.day === d ? "bg-ink text-paper ring-ink" : "bg-white text-ink/60 ring-ink/15"}`}>
                {d === 0 ? "여행 준비" : <>{d}일차 <span className="opacity-60">{dayDate(trip, d)}</span></>}</button>))}
          </Field>
          <Field label="낸 사람">
            {trip.members.map((m) => <Chip key={m} name={m} members={trip.members} on={f.paid_by === m} onClick={() => setF({ ...f, paid_by: m })} />)}
          </Field>
          <Field label={`같이 나눈 사람 · ${f.split.length}명${f.amount && f.split.length ? ` · 1인 ${won(Math.floor(Number(f.amount) / f.split.length))}` : ""}`}
            extra={<button onClick={() => setF({ ...f, split: f.split.length === trip.members.length ? [] : trip.members })} className="text-xs text-ink/50 underline">
              {f.split.length === trip.members.length ? "모두 빼기" : "전원"}</button>}>
            {trip.members.map((m) => <Chip key={m} name={m} members={trip.members} on={f.split.includes(m)}
              onClick={() => setF({ ...f, split: f.split.includes(m) ? f.split.filter((x) => x !== m) : [...f.split, m] })} />)}
          </Field>
          <Field label="분류">
            {CATS.map((c) => <button key={c} onClick={() => setF({ ...f, category: c })} aria-pressed={f.category === c}
              className={`rounded-full px-3 py-1.5 text-sm ring-1 ${f.category === c ? "bg-ink text-paper ring-ink" : "bg-white text-ink/60 ring-ink/15"}`}>{c}</button>)}
          </Field>
          {places.length > 0 && <label className="block text-xs text-ink/55">어디서 썼나요? (선택)
            <select className="mt-1 w-full text-sm" value={f.place_id} onChange={(e) => setF({ ...f, place_id: e.target.value })}>
              <option value="">장소 연결 안 함</option>{places.filter((p) => p.day >= 1).map((p) => <option key={p.id} value={p.id}>{p.day}일차 {p.name}</option>)}</select></label>}
          {err && <p className="text-sm text-m0">{err}</p>}
          <div className="flex gap-2">
            <button onClick={save} className="flex-1 rounded-xl bg-ink py-3 text-paper">{editing ? "수정 저장" : "추가"}</button>
            {editing && <button onClick={() => { setEditing(null); setF(blank); }} className="rounded-xl bg-ink/10 px-4">취소</button>}
          </div>
        </div>
      </div>

      {/* 지출 목록: 날짜별 */}
      <div className="space-y-4">
        {groups.map(({ d, items }) => (
          <section key={d}>
            <h3 className="mb-1.5 flex justify-between px-1 text-xs text-ink/55">
              <span>{label(d < 0 ? null : d)}</span><span>{won(items.reduce((a, e) => a + e.amount, 0))}</span></h3>
            <ul className="space-y-2">{items.map((e) => (
              <li key={e.id} className="rounded-2xl bg-white p-3 text-sm shadow-sm ring-1 ring-ink/5">
                <div className="flex items-center gap-2"><b className="min-w-0 flex-1 truncate">{e.title}</b><b>{won(e.amount)}</b></div>
                <p className="text-xs text-ink/55"><Who name={e.paid_by} members={trip.members} unit /> 결제 · {e.split_among.length === trip.members.length ? "전원" : e.split_among.join(", ")} · {e.category}
                  {e.place_id && ` · ${places.find((p) => p.id === e.place_id)?.name ?? ""}`}</p>
                <div className="mt-1 flex justify-between text-xs text-ink/40"><span>마지막 공사 <Who name={e.updated_by} members={trip.members} unit /></span>
                  <span><button onClick={() => edit(e)} className="mr-3 underline">수정</button><button onClick={() => del(e)} className="text-m0 underline">철거</button></span></div>
              </li>))}</ul>
          </section>
        ))}
        {spends.length === 0 && <p className="py-6 text-center text-sm text-ink/40">아직 쓴 돈이 없어요</p>}
      </div>
    </div>
  );
}

function Field({ label, extra, children }: { label: string; extra?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between text-xs text-ink/55"><span>{label}</span>{extra}</div>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}

// 입주민 칩: 켜지면 그 사람 색으로 물든다
function Chip({ name, members, on, onClick }: { name: string; members: string[]; on: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} aria-pressed={on}
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm ring-1 transition ${on ? "text-ink ring-ink/40" : "bg-white text-ink/40 ring-ink/10"}`}
      style={on ? { background: `color-mix(in srgb, ${colorOf(name, members)} 30%, white)` } : undefined}>
      <i className="h-2.5 w-2.5 rounded-full" style={{ background: colorOf(name, members), opacity: on ? 1 : 0.35 }} />{name}
    </button>
  );
}
