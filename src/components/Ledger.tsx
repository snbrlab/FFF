"use client";
// 2F 가계부: 지출 + 정산(화면에서 계산).
// 송금 완료는 category "정산" 인 expenses 행으로 남긴다: 보낸 사람이 paid_by, 받은 사람이 split_among=[받은 사람].
// → 잔액 계산에 그대로 들어가 남은 송금이 줄어들고, 공사 일지·원상복구도 공짜로 따라온다.
import { Who, colorOf } from "@/lib/who";
import { useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Expense, Place, Trip } from "@/lib/types";
import { rounds, settle, type Transfer } from "@/lib/settle";
import SettleDetail, { askToSettle } from "./SettleDetail";
import { dayDate, tripDays, todayDay } from "@/lib/when";
import { digits, fmt, fromMinor, krwOf, rateOf, toMinor, won, type Live } from "@/lib/money";
import { isAbroad } from "@/lib/region";
const CATS = ["식비", "교통", "숙소", "입장/체험", "쇼핑", "기타"];
export const SETTLE = "정산";

// live: 최신 환율 (해외 집만). 지출은 통화별 금액으로 적고, 합계·정산·송금은 원으로
export default function Ledger({ db, trip, exps, places, nick, reload, live }: {
  db: SupabaseClient; trip: Trip; exps: Expense[]; places: Place[]; nick: string; reload: () => void; live: Live;
}) {
  const days = tripDays(trip);
  const abroad = isAbroad(trip.region);
  const blank = { title: "", amount: "", cur: abroad ? trip.currency ?? "USD" : "KRW", paid_by: nick, split: trip.members, category: "식비", place_id: "", day: todayDay(trip) };
  const [f, setF] = useState(blank);
  const [editing, setEditing] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const [showSettle, setShowSettle] = useState(false);
  const [detail, setDetail] = useState<Transfer | null>(null); // 송금 금액을 누르면 세부내용
  const [asked, setAsked] = useState(""); // 모바일에서 번잡하지 않게 평소엔 접어 둠
  const spends = exps.filter((e) => e.category !== SETTLE);
  const paid = exps.filter((e) => e.category === SETTLE);
  const krw = (e: Expense) => krwOf(e, trip, live);
  const total = spends.reduce((a, e) => a + krw(e), 0);
  const transfers = settle(exps.map((e) => ({ ...e, amount: krw(e) })), trip.members);
  // 중간 정산: 송금으로 모두 0 이 된 시각들(1차·2차…). 지출마다 몇 차에 정산됐는지, 아니면 아직인지
  const cps = rounds(exps.map((e) => ({ ...e, amount: krw(e), at: e.updated_at, isSettle: e.category === SETTLE })), trip.members);
  const roundOf = (e: Expense) => cps.findIndex((t) => e.updated_at <= t) + 1; // 0 = 아직 정산 전
  const md = (iso: string) => { const d = new Date(iso); return `${d.getMonth() + 1}/${d.getDate()}`; };
  const fresh = cps.length ? spends.filter((e) => !roundOf(e)).length : 0; // 마지막 정산 뒤 새 지출
  const rows = exps.map((e) => ({ id: e.id, title: e.title, amount: krw(e), paid_by: e.paid_by, split_among: e.split_among, isSettle: e.category === SETTLE, at: e.updated_at }));
  const cpLabel = `${cps.length}차 정산(${cps.length ? md(cps.at(-1)!) : ""})`;
  // 통화 칩: 현지 통화 · 이 집에서 쓴 통화 · 원 · 달러
  const curs = abroad ? [...new Set([trip.currency ?? "USD", ...spends.map((e) => e.currency ?? "KRW"), "KRW", "USD"])] : [];
  // day: 0 = 여행 준비(출발 전 예약·예매), null = 날짜 없음(예전 기록)
  const label = (d: number | null) => (d == null ? "날짜 없음" : d === 0 ? "여행 준비" : `${d}일차 · ${dayDate(trip, d)}`);

  async function save() {
    const amount = toMinor(f.amount, f.cur);
    if (!f.title.trim() || !(amount >= 0) || f.split.length === 0) return setErr("항목, 금액, 같이 나눈 사람을 확인하세요");
    const row = { trip_id: trip.id, title: f.title.trim(), amount, ...(abroad ? { currency: f.cur } : {}), paid_by: f.paid_by, split_among: f.split,
      category: f.category, place_id: f.place_id || null, day: f.day, updated_by: nick };
    const { error } = editing ? await db.from("expenses").update(row).eq("id", editing) : await db.from("expenses").insert(row);
    if (error) return setErr(error.message);
    setErr(""); setEditing(null); setF({ ...blank, day: f.day }); reload();
  }
  async function del(e: Expense) {
    const what = e.category === SETTLE ? `${e.paid_by} → ${e.split_among[0]} ${won(e.amount)} 송금 기록` : `'${e.title}' ${fmt(e.amount, e.currency)}`;
    if (!confirm(`${what}을(를) 철거할까요? (공사 일지에서 원상복구할 수 있어요)`)) return;
    const { error } = await db.rpc("remove_row", { p_tbl: "expenses", p_id: e.id, p_actor: nick });
    if (error) setErr(error.message); else reload();
  }
  async function sent(t: Transfer) {
    if (!confirm(`${t.from} → ${t.to} ${won(t.amount)}, 보냈나요?`)) return;
    const { error } = await db.from("expenses").insert({ trip_id: trip.id, title: `${t.from} → ${t.to} 송금`, amount: t.amount,
      paid_by: t.from, split_among: [t.to], category: SETTLE, day: todayDay(trip), updated_by: nick });
    if (error) setErr(error.message); else reload();
  }
  const edit = (e: Expense) => { setEditing(e.id); setF({ title: e.title, amount: String(fromMinor(e.amount, e.currency ?? "KRW")), cur: e.currency ?? "KRW", paid_by: e.paid_by,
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
                {transfers.length ? `${cps.length ? `${cps.length}차 정산(${md(cps.at(-1)!)}) 뒤 새 지출 ${fresh}건 · ` : "정산 · "}송금 ${transfers.length}건 남음`
                  : paid.length ? `${cps.length > 1 ? `${cps.length}차 ` : ""}정산 끝 🎉` : "정산할 내역이 없어요"}</span></span>
            <span className="shrink-0 rounded-full bg-blush/70 px-3 py-1 text-xs">{showSettle ? "접기 ▴" : "정산 보기 ▾"}</span>
          </button>
          {showSettle && <div className="space-y-2 border-t border-dashed border-ink/15 p-3">
          <p className="text-xs text-ink/55">1인당 평균 {won(Math.round(total / trip.members.length))}</p>
          {transfers.length > 0 ? <>
            <p className="text-xs text-ink/55">{cps.length ? `${cps.length}차 정산(${md(cps.at(-1)!)}) 뒤에 생긴 것만 보내면 돼요. ` : "이렇게 보내면 끝나요. "}보냈으면 눌러 주세요</p>
            <ul className="space-y-1.5">
              {transfers.map((t) => (
                <li key={t.from + t.to} className="flex items-center gap-2">
                  <button onClick={() => setDetail(t)} title="어떻게 나온 금액인지 보기" className="compact min-w-0 flex-1 text-left">
                    <Who name={t.from} members={trip.members} /> → <Who name={t.to} members={trip.members} /> <span className="text-brick underline decoration-brick/30 underline-offset-2">{won(t.amount)}</span> <span className="text-xs text-ink/40">ⓘ</span></button>
                  <button onClick={() => sent(t)} className="shrink-0 rounded-full bg-ink px-3 py-1 text-xs text-paper">보냈어요</button>
                </li>))}
            </ul>
            <button onClick={async () => { const r = await askToSettle(trip.name, transfers, cps.length ? `${cpLabel} 뒤에 새로 쓴 것만이에요` : "", nick); if (r) { setAsked(r === "sent" ? "보냈어요" : "복사했어요 · 카톡에 붙여 넣어 주세요"); setTimeout(() => setAsked(""), 2500); } }}
              className="w-full rounded-xl bg-blush py-2 text-sm">📨 정산 요청 보내기{asked && ` · ${asked}`}</button>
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

        {abroad && <Rates db={db} trip={trip} live={live} nick={nick} reload={reload}
          used={[...new Set([trip.currency ?? "USD", ...spends.map((e) => e.currency ?? "KRW")])].filter((c) => c !== "KRW")} />}

        {/* 입력 */}
        <div className="space-y-4 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-ink/5">
          <div className="grid grid-cols-[minmax(0,1fr)_8rem] gap-2">
            <input className="min-w-0" placeholder="항목 (예: 점심)" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
            <div className="relative">
              {/* 소수 있는 통화(달러·페소)는 소수점까지 그대로, 없는 통화(원·엔)는 천 단위 쉼표 */}
              <input className="w-full pr-12 text-right" inputMode={digits(f.cur) ? "decimal" : "numeric"} placeholder="금액" aria-label={`금액(${f.cur})`}
                value={!f.amount ? "" : digits(f.cur) ? f.amount : Number(f.amount).toLocaleString("ko-KR")}
                onChange={(e) => setF({ ...f, amount: digits(f.cur) ? e.target.value.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1") : e.target.value.replace(/\D/g, "") })} />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-ink/45">{f.cur === "KRW" ? "원" : f.cur}</span>
            </div>
          </div>
          {abroad && <Field label="통화">
            {curs.map((c) => <button key={c} onClick={() => setF({ ...f, cur: c, amount: digits(c) ? f.amount : f.amount.split(".")[0] })} aria-pressed={f.cur === c}
              className={`rounded-full px-3 py-1.5 text-sm ring-1 ${f.cur === c ? "bg-ink text-paper ring-ink" : "bg-white text-ink/60 ring-ink/15"}`}>{curName(c)}</button>)}
            <select aria-label="다른 통화" value="" onChange={(e) => e.target.value && setF({ ...f, cur: e.target.value })} className="w-28 text-sm">
              <option value="">다른 통화…</option>
              {Object.keys(live?.rates ?? {}).filter((c) => !curs.includes(c)).sort().map((c) => <option key={c} value={c}>{c} {curName(c)}</option>)}</select>
          </Field>}
          <Field label="언제">
            {Array.from({ length: days + 1 }, (_, i) => i).map((d) => (
              <button key={d} onClick={() => setF({ ...f, day: d })} aria-pressed={f.day === d}
                className={`rounded-full px-3 py-1.5 text-sm ring-1 ${f.day === d ? "bg-ink text-paper ring-ink" : "bg-white text-ink/60 ring-ink/15"}`}>
                {d === 0 ? "여행 준비" : <>{d}일차 <span className="opacity-60">{dayDate(trip, d)}</span></>}</button>))}
          </Field>
          <Field label="낸 사람">
            {trip.members.map((m) => <Chip key={m} name={m} members={trip.members} on={f.paid_by === m} onClick={() => setF({ ...f, paid_by: m })} />)}
          </Field>
          <Field label={`같이 나눈 사람 · ${f.split.length}명${f.amount && f.split.length ? ` · 1인 ${fmt(Math.floor(toMinor(f.amount, f.cur) / f.split.length), f.cur)}` : ""}`}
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
              <span>{label(d < 0 ? null : d)}</span><span>{won(items.reduce((a, e) => a + krw(e), 0))}</span></h3>
            <ul className="space-y-2">{items.map((e) => (
              <li key={e.id} className={`rounded-2xl p-3 text-sm shadow-sm ring-1 ring-ink/5 ${roundOf(e) ? "bg-white/55 text-ink/60" : "bg-white"}`}>
                <div className="flex items-center gap-2"><b className="min-w-0 flex-1 truncate">{e.title}</b>
                  {roundOf(e) > 0 ? <span className="shrink-0 rounded-full bg-m2/30 px-2 py-0.5 text-[11px] text-ink">✓ {roundOf(e)}차 정산</span>
                    : cps.length > 0 && <span className="shrink-0 rounded-full bg-brick/15 px-2 py-0.5 text-[11px] text-brick">정산 전</span>}
                  <span className="shrink-0 text-right"><b>{fmt(e.amount, e.currency)}</b>
                    {(e.currency ?? "KRW") !== "KRW" && <span className="block text-xs text-ink/50">{rateOf(e.currency!, trip, live) == null ? "환율 없음" : `≈ ${won(krw(e))}`}</span>}</span></div>
                <p className="text-xs text-ink/55"><Who name={e.paid_by} members={trip.members} /> 결제 · {e.split_among.length === trip.members.length ? "전원" : e.split_among.join(", ")} · {e.category}
                  {e.place_id && ` · ${places.find((p) => p.id === e.place_id)?.name ?? ""}`}</p>
                <div className="mt-1 flex justify-between text-xs text-ink/40"><span>마지막 공사 <Who name={e.updated_by} members={trip.members} /></span>
                  <span><button onClick={() => edit(e)} className="mr-3 underline">수정</button><button onClick={() => del(e)} className="text-m0 underline">철거</button></span></div>
              </li>))}</ul>
          </section>
        ))}
        {spends.length === 0 && <p className="py-6 text-center text-sm text-ink/40">아직 쓴 돈이 없어요</p>}
      </div>
      {detail && <SettleDetail t={detail} rows={rows} members={trip.members} cp={cps.at(-1) ?? null} cpLabel={cpLabel} onClose={() => setDetail(null)} />}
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

// 통화 한글 이름 (필리핀 페소 → "페소"는 아니고 Intl 이름 그대로)
const curName = (c: string) => (c === "KRW" ? "원" : `${new Intl.DisplayNames(["ko"], { type: "currency" }).of(c) ?? c}`);
const rateText = (r: number) => r.toLocaleString("ko-KR", { maximumSignificantDigits: 4 }) + "원";

// 환율 줄 (해외 집): 여행 중엔 최신(하루 1번) 값을 따라가고, "환율 고정"이나 직접 고치면 그 값으로 멈춘다 (trips.rates).
function Rates({ db, trip, live, nick, used, reload }: { db: SupabaseClient; trip: Trip; live: Live; nick: string; used: string[]; reload: () => void }) {
  const [edit, setEdit] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const fixed = trip.rates ?? {};
  const today = new Date().toLocaleDateString("sv-SE"); // 기기 날짜 YYYY-MM-DD
  async function put(next: typeof fixed | null) {
    const { error } = await db.from("trips").update({ rates: next }).eq("id", trip.id);
    if (error) setErr(error.message); else { setErr(""); reload(); }
  }
  const fixAll = () => { // 아직 안 고정된 통화를 지금 최신 값으로
    const add = Object.fromEntries(used.filter((c) => !fixed[c] && live?.rates[c]).map((c) => [c, { r: live!.rates[c], by: nick, at: today }]));
    if (Object.keys(add).length && confirm("지금 환율로 고정할까요? 정산이 이 환율로 계산되고, 더 안 바뀌어요")) put({ ...fixed, ...add });
  };
  const unfixed = used.filter((c) => !fixed[c]);
  return (
    <div className="rounded-2xl bg-white p-3 text-sm shadow-sm ring-1 ring-ink/5">
      <div className="mb-1 flex items-center gap-2 text-xs text-ink/55">
        <span className="flex-1">환율 · 정산은 원으로 해요{unfixed.length > 0 && " · 고정 전이라 매일 바뀌어요"}</span>
        {unfixed.length > 0 && live && <button onClick={fixAll} className="compact shrink-0 rounded-full bg-ink px-3 py-1 text-paper">환율 고정</button>}
        {unfixed.length === 0 && Object.keys(fixed).length > 0 && live &&
          <button onClick={() => confirm("고정을 풀고 최신 환율을 따라갈까요?") && put(null)} className="compact shrink-0 underline">고정 풀기</button>}
      </div>
      <ul className="space-y-1">{used.map((c) => {
        const r = rateOf(c, trip, live), f = fixed[c];
        return (
          <li key={c} className="flex flex-wrap items-center gap-x-2">
            <span className="w-24 shrink-0">1 {c} =</span>
            {edit === c ? (
              <input autoFocus inputMode="decimal" defaultValue={r ?? ""} aria-label={`1 ${c} 은 몇 원`} className="w-28"
                onBlur={(e) => { setEdit(null); const v = Number(e.target.value); if (v > 0 && v !== r) put({ ...fixed, [c]: { r: v, by: nick, at: today } }); }}
                onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape") setEdit(null); }} />
            ) : (
              <button onClick={() => setEdit(c)} className="compact rounded-full bg-blush/60 px-2.5 py-0.5 tabular-nums" aria-label={`${c} 환율 고치기`}>{r == null ? "적어 주세요" : rateText(r)}</button>
            )}
            <span className="text-[11px] text-ink/45">{f ? `고정 · ${f.by} ${f.at.slice(5).replace("-", ".")}` : live?.rates[c] ? "최신" : ""}</span>
          </li>);
      })}</ul>
      {err && <p className="mt-1 text-xs text-m0">{err}</p>}
      <p className="mt-1.5 text-[11px] text-ink/40">최신 환율: <a href="https://www.exchangerate-api.com" target="_blank" rel="noreferrer" className="underline">Rates By Exchange Rate API</a> (하루 1번)</p>
    </div>
  );
}
