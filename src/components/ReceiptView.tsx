"use client";
// 영수증 화면 /r/<id>: 하루 모임 정산. 데이터는 집과 같은 표·같은 불러오기(fetchSnap), 그림은 Receipt(종이 한 장).
// 보기는 이름 없이 바로. 고치거나 [보냈어요]를 누를 때 처음 한 번 "누구세요?"(참석자 칩) → 이 기기에 기억(cc:nick:<id>, 집과 같은 열쇠).
import { LinkPals } from "./Friends";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { tripClient } from "@/lib/supabase";
import type { Expense, Hist, Trip } from "@/lib/types";
import { won } from "@/lib/money";
import { when } from "@/lib/when";
import { colorOf } from "@/lib/who";
import { rounds, settle } from "@/lib/settle";
import Receipt, { TREAT, subj, type Item, type Sent } from "./Receipt";
import { fetchSnap } from "./TripView";
import { SETTLE } from "./Ledger";
import { LINK_HINT, isKakaoLink, searchKakao, type Hit } from "./Plan";
import { describe } from "./Residents";
import Invite from "./Invite";
import SettleDetail, { OweCard, askToSettle } from "./SettleDetail";
import type { Transfer } from "@/lib/settle";
import { forgetReceipt, rememberReceipt, rememberPeople, type ReceiptEntry } from "@/lib/receipts";
import { useSession } from "@/lib/auth";

const md = (iso: string) => { const d = new Date(iso); return `${d.getMonth() + 1}/${d.getDate()}`; };

type Form = { id: string | null; time: string; title: string; kakao_id: string | null; amount: string; paid_by: string; split: string[]; treat: boolean };

export default function ReceiptView({ id }: { id: string }) {
  const db = useMemo(() => tripClient(id), [id]);
  const [trip, setTrip] = useState<Trip | null | undefined>(undefined);
  const [exps, setExps] = useState<Expense[]>([]);
  const [hist, setHist] = useState<Hist[]>([]);
  const [nick, setNick] = useState("");
  const [asking, setAsking] = useState<((who: string) => void) | null>(null); // 이름을 고르면 이어서 할 일
  const [f, setF] = useState<Form | null>(null);
  const [hits, setHits] = useState<Hit[] | "busy" | null>(null); // 📍 카카오 가게 찾기 결과 ("무엇/어디" 칸 글자로 찾는다)
  const [adding, setAdding] = useState<string | null>(null); // ＋ 사람 입력
  const [err, setErr] = useState("");
  const [detail, setDetail] = useState<Transfer | null>(null);
  const { session } = useSession(); // 로그인했으면 꽂이를 계정에도 둔다
  const [seats, setSeats] = useState<{ slot: number; mine: boolean }[] | undefined>(undefined); // 호실(0018). 로그인했으면 이름 고르기 = 그 이름 칸에 입주 → 친구·다른 기기
  const key = `cc:nick:${id}`;
  const [askedLink] = useState(() => typeof location !== "undefined" && location.hash === "#settle"); // 정산 요청 링크로 왔을 때만 맨 위 송금 카드

  const load = useCallback(async () => {
    const s = await fetchSnap(db);
    if (!s) return;
    if (s.trip && s.trip.kind !== "receipt") return location.replace(`/t/${id}`); // 집 링크를 /r 로 연 경우
    setTrip(s.trip); setExps(s.expenses); setHist(s.history); setSeats(s.seats);
    if (!s.trip) return forgetReceipt(id, session); // 찢긴 영수증은 꽂이에서도 뺀다
    // 꽂이에 기억: 동네 구멍가게에 보인다 (로그인했으면 계정에도 → 다른 기기·앱에서도)
    const spends = s.expenses.filter((e) => e.category !== SETTLE);
    const entry: ReceiptEntry = { id, name: s.trip.name, date: s.trip.start_date, total: spends.reduce((a, e) => a + e.amount, 0), people: s.trip.members.length,
      left: settle(s.expenses, s.trip.members).length };
    rememberReceipt(entry, session);
    rememberPeople(s.trip.members);
  }, [db, id, session]);
  useEffect(() => { try { setNick(localStorage.getItem(key) ?? ""); } catch {} }, [key]);
  useEffect(() => { load(); const i = setInterval(() => !document.hidden && load(), 5000); return () => clearInterval(i); }, [load]);
  // 로그인 + 이 기기에서 예전에 고른 이름이 비어 있으면 조용히 입주 (옛 영수증도 계정으로 이어지게). 집의 옛 이름 옮기기와 같은 방식.
  // 이미 입주했으면 같은 칸을 한 번 더 → 꽂이 ✕ 로 숨겼던 것(hide_trip)이 다시 열면 돌아온다 (꽂이에 다시 꽂히는 것과 같이)
  const tried = useRef(false);
  useEffect(() => {
    if (!session || !trip || !seats || tried.current) return;
    tried.current = true;
    const mine = seats.find((x) => x.mine)?.slot;
    if (mine != null) { db.rpc("claim_seat", { p_trip: id, p_slot: mine }).then(() => {}); return; }
    const i = trip.members.indexOf(nick);
    if (i >= 0 && !seats.some((x) => x.slot === i)) db.rpc("claim_seat", { p_trip: id, p_slot: i }).then(() => load());
  }, [session, trip, seats, nick, db, id, load]);

  if (trip === undefined) return <p className="p-10 text-center text-ink/50">영수증 꺼내는 중…</p>;
  if (trip === null) return <main className="p-10 text-center"><p className="text-ink/60">없는 영수증이에요. 링크를 다시 확인해 주세요.</p><a href="/" className="mt-4 inline-block underline">동네로</a></main>;

  const members = trip.members;
  // 내 이름: 입주했으면 그 호실(어느 기기든), 아니면 이 기기에 기억한 이름. 그 이름 칸에 다른 계정이 들어갔으면 다시 묻는다
  const seated = session && seats !== undefined; // 로그인 + 0018 → 이름 고르기 = 입주
  const mySlot = seats?.find((x) => x.mine)?.slot;
  const takenByOther = (i: number) => !!seats?.some((x) => x.slot === i && !x.mine);
  const me = seated && mySlot != null ? members[mySlot] ?? "" : members.includes(nick) && !(seated && takenByOther(members.indexOf(nick))) ? nick : "";
  // 고치는 일은 이름을 먼저: 없으면 "누구세요?"를 띄우고, 고르면 이어서 한다
  const act = (fn: (who: string) => void) => (me ? fn(me) : setAsking(() => fn));
  const pick = async (m: string) => {
    if (seated) {
      const { error } = await db.rpc("claim_seat", { p_trip: id, p_slot: members.indexOf(m) });
      if (error) return setErr(error.code === "23505" ? `'${m}'은(는) 다른 친구가 고른 이름이에요` : error.message);
      load();
    }
    try { localStorage.setItem(key, m); } catch {} setNick(m); setErr(""); const next = asking; setAsking(null); next?.(m);
  };
  const unpick = async () => {
    if (seated && mySlot != null) await db.rpc("release_seat", { p_trip: id, p_slot: mySlot });
    try { localStorage.removeItem(key); } catch {} setNick(""); load();
  };

  const items: Item[] = exps.filter((e) => e.category !== SETTLE).map((e) => ({ ...e, treat: e.category === TREAT }));
  // 맨 위 송금 카드: 정산 요청(0025 settle_asked_at) 뒤, 그 뒤로 정산이 다 끝나기 전까지. 0025 전이면 정산 요청 링크로 왔을 때만
  const lastRound = rounds(exps.map((e) => ({ ...e, at: e.updated_at, isSettle: e.category === SETTLE })), members).at(-1);
  const showOwe = trip.settle_asked_at ? !lastRound || trip.settle_asked_at > lastRound : askedLink;
  const sent: Sent[] = exps.filter((e) => e.category === SETTLE).map((e) => ({ id: e.id, from: e.paid_by, to: e.split_among[0], amount: e.amount, at: md(e.updated_at) }));
  const done = (error: { message: string } | null) => { if (error) setErr(error.message); else { setErr(""); load(); } };

  const blank = (who: string): Form => ({ id: null, time: "", title: "", kakao_id: null, amount: "", paid_by: who, split: members, treat: false });
  async function save(who: string) {
    if (!f) return;
    const amount = Math.round(Number(f.amount.replace(/[^\d]/g, "")));
    if (!f.title.trim() || !amount) return setErr("무엇/어디와 금액을 적어 주세요");
    if (!f.treat && !f.split.length) return setErr("나눈 사람을 한 명 이상 골라 주세요");
    const row = { trip_id: id, title: f.title.trim(), amount, paid_by: f.paid_by, split_among: f.treat ? [f.paid_by] : f.split, category: f.treat ? TREAT : null,
      time: f.time || null, kakao_id: f.kakao_id, day: 1, updated_by: who };
    const { error } = f.id ? await db.from("expenses").update(row).eq("id", f.id) : await db.from("expenses").insert(row);
    if (!error) setF(null);
    done(error);
  }
  async function remove(who: string) {
    if (!f?.id || !confirm(`'${f.title}' 항목을 지울까요? (고친 기록에서 되돌릴 수 있어요)`)) return;
    const { error } = await db.rpc("remove_row", { p_tbl: "expenses", p_id: f.id, p_actor: who });
    if (!error) setF(null);
    done(error);
  }
  async function send(t: { from: string; to: string; amount: number }, who: string) {
    if (!confirm(`${t.from} → ${t.to} ${won(t.amount)}, 보냈나요?`)) return;
    done((await db.from("expenses").insert({ trip_id: id, title: `${t.from} → ${t.to} 송금`, amount: t.amount, paid_by: t.from, split_among: [t.to],
      category: SETTLE, day: 1, updated_by: who })).error);
  }
  // 찢기: 같이한 사람 모두에게서 사라진다(되돌릴 수 없음). 꽂이에서만 빼려면 구멍가게 꽂이의 ✕
  async function tear() {
    if (!confirm(`'${trip!.name}' 영수증을 찢을까요?\n같이한 사람 모두에게서 사라지고, 되돌릴 수 없어요.\n(내 꽂이에서만 빼려면 구멍가게 꽂이의 ✕)`)) return;
    const { data, error } = await db.from("trips").delete().eq("id", id).select("id");
    if (error || !data?.length) return setErr(error?.message ?? "아직 찢을 수 없어요 (준비 중)");
    await forgetReceipt(id, session);
    location.href = "/shop";
  }
  async function addPerson() {
    const n = adding?.trim();
    if (!n) return setAdding(null);
    if (members.includes(n)) return setErr("이미 있는 이름이에요");
    if (members.length >= 12) return setErr("12명까지예요");
    const { error } = await db.from("trips").update({ members: [...members, n] }).eq("id", id);
    if (!error) setAdding(null);
    done(error);
  }
  const undo = (h: Hist) => act(async (who) => {
    if (!confirm(`'${describe(h)}' 을(를) 되돌릴까요?`)) return;
    done((await db.rpc("revert_history", { p_id: h.id, p_actor: who })).error);
  });

  const log = hist.filter((h) => h.tbl === "expenses" && describe(h)).map((h) => (
    <span key={h.id} className="flex items-start gap-1.5">
      <i className="mt-1 h-2 w-2 shrink-0 rounded-full" style={{ background: colorOf(h.actor, members) }} />
      <span className="min-w-0 flex-1"><span className="text-ink/40">{when(h.at)}</span> {h.actor} · {describe(h).replace("지출 ", "")}</span>
      <button onClick={() => undo(h)} className="compact shrink-0 text-ink/40 underline">되돌리기</button>
    </span>));

  const chip = (on: boolean, m: string, onClick: () => void) => (
    <button key={m} type="button" onClick={onClick} aria-pressed={on}
      className={`compact inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-sm ring-1 ${on ? "bg-ink text-paper ring-ink" : "ring-ink/15"}`}>
      <i className="h-2 w-2 rounded-full" style={{ background: colorOf(m, members) }} />{m}</button>);

  const form = f && (
    <div className="mt-3 space-y-2.5 rounded-lg bg-paper/70 p-3 text-sm" onClick={(e) => e.stopPropagation()}>
      {/* 무엇/어디 한 칸: 적은 글자로 바로 카카오 가게 찾기 → 고르면 이름이 채워지고 📍 연결 */}
      <div>
        <input className="w-full" placeholder="무엇/어디 (예: 고깃집, 택시)" value={f.title} onChange={(e) => { setF({ ...f, title: e.target.value, kakao_id: null }); setHits(null); }} />
        {f.kakao_id
          ? <p className="mt-1 flex items-center gap-1 text-xs text-ink/55">📍 카카오 가게로 연결됨 <button type="button" className="compact underline" onClick={() => setF({ ...f, kakao_id: null })}>풀기</button></p>
          : f.title.trim().length > 0 && hits === null &&
            <button type="button" onClick={async () => { setHits("busy"); try { setHits(await searchKakao(f.title.trim())); } catch { setHits([]); setErr("카카오 검색을 못 했어요. 글자로만 적어도 돼요"); } }}
              className="compact mt-1 text-xs text-ink/55 underline decoration-ink/25 underline-offset-2">📍 {isKakaoLink(f.title) ? "카카오맵 링크에서 가게 가져오기" : <>카카오에서 &apos;{f.title.trim()}&apos; 찾기</>}</button>}
        {hits === "busy" && <p className="mt-1 text-xs text-ink/45">찾는 중…</p>}
        {Array.isArray(hits) && (
          <ul className="mt-1.5 max-h-48 overflow-y-auto rounded-lg bg-white ring-1 ring-ink/10">
            {hits.slice(0, 8).map((h) => (
              <li key={h.key}><button type="button" onClick={() => { setF({ ...f, title: h.name, kakao_id: h.ids.kakao_id ?? null }); setHits(null); }}
                className="w-full border-b border-ink/5 px-3 py-2 text-left hover:bg-brick/10"><b>{h.name}</b> <span className="text-xs text-ink/50">{h.address}</span></button></li>))}
            {hits.length === 0 && <li className="px-3 py-2 text-ink/40">찾은 가게가 없어요 · 글자로만 적어도 돼요<span className="mt-0.5 block text-xs">{isKakaoLink(f.title) ? "링크에서 가게를 못 읽었어요" : LINK_HINT}</span></li>}
            <li><button type="button" onClick={() => setHits(null)} className="compact w-full py-1.5 text-xs text-ink/45">닫기</button></li>
          </ul>)}
      </div>
      {/* 시간(선택) · 금액 한 줄 */}
      <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-2">
        <input type="time" aria-label="시간 (선택)" className="min-w-0" value={f.time} onChange={(e) => setF({ ...f, time: e.target.value })} />
        <input inputMode="numeric" className="min-w-0 text-right text-lg tabular-nums" placeholder="금액 (원)" value={f.amount}
          onChange={(e) => { const d = e.target.value.replace(/[^\d]/g, ""); setF({ ...f, amount: d ? Number(d).toLocaleString("ko-KR") : "" }); }} />
      </div>
      <div><p className="mb-1 text-xs text-ink/50">낸 사람</p><div className="flex flex-wrap gap-1.5">{members.map((m) => chip(f.paid_by === m, m, () => setF({ ...f, paid_by: m })))}</div></div>
      {/* 쏜다: 낸 사람 혼자 부담 → 정산에서 빠진다 (밥은 나누고 커피는 언니가 사 준 날) */}
      <button type="button" onClick={() => setF({ ...f, treat: !f.treat })} aria-pressed={f.treat}
        className={`compact w-full rounded-lg py-2 text-sm ring-1 ${f.treat ? "bg-brick text-white ring-brick" : "bg-white text-ink/70 ring-ink/15"}`}>
        🎉 {subj(f.paid_by)} 쏜다{f.treat ? " ✓" : ""}</button>
      {f.treat
        ? <p className="text-center text-xs text-ink/50">{subj(f.paid_by)} 혼자 내서 정산에서 빠져요</p>
        : <div><p className="mb-1 flex justify-between text-xs text-ink/50"><span>나눈 사람 · {f.split.length}명</span>
          <button type="button" className="compact underline" onClick={() => setF({ ...f, split: f.split.length === members.length ? [] : members })}>{f.split.length === members.length ? "모두 빼기" : "모두"}</button></p>
          <div className="flex flex-wrap gap-1.5">{members.map((m) => chip(f.split.includes(m), m, () => setF({ ...f, split: f.split.includes(m) ? f.split.filter((x) => x !== m) : [...f.split, m] })))}</div></div>}
      <div className="flex gap-2 pt-1">
        {f.id && <button type="button" onClick={() => act(remove)} className="rounded-lg px-3 py-2 text-m0">지우기</button>}
        <button type="button" onClick={() => { setF(null); setHits(null); }} className="ml-auto rounded-lg px-3 py-2 text-ink/60">취소</button>
        <button type="button" onClick={() => act(save)} className="rounded-lg bg-ink px-5 py-2 text-paper">{f.id ? "고치기" : "적기"}</button>
      </div>
    </div>);

  return (
    <main className="mx-auto max-w-md px-3 pb-24 pt-[calc(env(safe-area-inset-top)+12px)]">
      <nav className="mb-4 flex items-center justify-between">
        <a href="/" className="compact rounded-full bg-ink/10 px-3 py-1.5 text-sm">← 동네로</a>
        <Invite title={trip.name} text="정산 영수증입니다" />
      </nav>
      {err && <p className="mb-3 rounded bg-m0/15 px-3 py-2 text-sm text-m0">{err}</p>}
      {asking && (
        <div className="mb-4 rounded-xl border-2 border-ink bg-white p-3 text-center">
          <p className="mb-2">누구세요? <span className="text-xs text-ink/50">({seated ? "한 번 고르면 내 계정에 기억해요" : "이 기기에서 한 번만"})</span></p>
          <div className="flex flex-wrap justify-center gap-1.5">{members.map((m, i) => seated && takenByOther(i)
            ? <span key={m} className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-sm text-ink/35 ring-1 ring-ink/10" title="다른 친구가 고른 이름">🔒 {m}</span>
            : chip(false, m, () => pick(m)))}</div>
          <button onClick={() => setAsking(null)} className="compact mt-2 text-xs text-ink/50 underline">그냥 볼게요</button>
        </div>)}
      {/* 내가 보낼 돈: 정산 요청 링크로 왔을 때 맨 위 카드에서 바로 [보냈어요] */}
      {me && showOwe && <OweCard owes={settle([...items, ...sent.map((x) => ({ amount: x.amount, paid_by: x.from, split_among: [x.to] }))], members).filter((t) => t.from === me)} onSent={(t) => act((who) => send(t, who))} />}
      <Receipt id={id} name={trip.name} date={trip.start_date} members={members} items={items} sent={sent} log={log}
        onDetail={setDetail}
        onAsk={async (left) => { const r = await askToSettle(trip.name, left, "", me); if (r) { db.rpc("ask_settle").then(() => load()); db.rpc("send_bills", { p_names: [...new Set(left.map((t) => t.from))] }).then(() => {}); } if (r === "copied") setErr("정산 요청을 복사했어요 · 카톡에 붙여 넣어 주세요"); }}
        onAdd={() => act((who) => { setErr(""); setHits(null); setF(blank(who)); })}
        onEdit={(e) => act(() => { setErr(""); setHits(null); const x = exps.find((y) => y.id === e.id)!;
          setF({ id: x.id, time: x.time?.slice(0, 5) ?? "", title: x.title, kakao_id: x.kakao_id ?? null, amount: x.amount.toLocaleString("ko-KR"), paid_by: x.paid_by, split: x.category === TREAT ? members : x.split_among, treat: x.category === TREAT }); })}
        onSend={(t) => act((who) => send(t, who))}
        form={form}
        people={adding === null
          ? <button onClick={() => act(() => setAdding(""))} className="compact rounded-full px-1.5 text-ink/40 ring-1 ring-ink/15" aria-label="사람 더하기" title="늦게 온 사람 더하기">＋</button>
          : <input autoFocus className="w-24 py-0.5 text-sm" placeholder="이름" value={adding} onChange={(e) => setAdding(e.target.value)} onBlur={addPerson}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) addPerson(); }} />} />
      <p className="mt-6 text-center">
        <button onClick={tear} className="compact text-xs text-m0/80 underline decoration-m0/30 underline-offset-2">영수증 찢기</button></p>
      {detail && <SettleDetail t={detail} members={members} cp={null} cpLabel="" onClose={() => setDetail(null)}
        rows={exps.map((e) => ({ id: e.id, title: e.title, amount: e.amount, paid_by: e.paid_by, split_among: e.split_among, isSettle: e.category === SETTLE, at: e.updated_at }))} />}
      {me && <p className="mt-4 text-center text-xs text-ink/45">{seated ? "나는" : "이 기기에서는"} <b>{me}</b>(으)로 적어요 · <button className="underline" onClick={unpick}>바꾸기</button></p>}
      {/* 내가 입주한 영수증: 빈 이름 칸에 친구 연결 (0024) */}
      {seated && mySlot != null && seats && <LinkPals tripId={id} members={members} taken={seats.map((x) => x.slot)} onDone={load} />}
      {/* 로그인했는데 아직 이름을 안 고른 영수증(정산이 끝나 고칠 일이 없는 옛 영수증 등): 여기서 바로 골라 입주 → 마이페이지 가계부·지도에 들어간다 */}
      {!me && seated && !asking && <div className="mt-5 rounded-xl bg-white/70 p-3 text-center ring-1 ring-ink/10">
        <p className="mb-2 text-xs text-ink/55">나는 누구예요? 고르면 마이페이지 가계부에 들어가요</p>
        <div className="flex flex-wrap justify-center gap-1.5">{members.map((m, i) => takenByOther(i)
          ? <span key={m} className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-sm text-ink/35 ring-1 ring-ink/10" title="다른 친구가 고른 이름">🔒 {m}</span>
          : chip(false, m, () => pick(m)))}</div>
      </div>}
    </main>
  );
}
