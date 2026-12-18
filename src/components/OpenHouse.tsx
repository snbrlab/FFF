"use client";
// 집들이 /w/<코드>: 로그인 없이 구경만. 입주민이 고른 층만 보인다(visit_house, 0021). 입력칸·수정·철거 버튼 없음.
// 편집 화면(Plan·Ledger·Residents)은 건드리지 않고 같은 부품(House·MemoBoard·Doors·LogRow·TripMap·settle)으로 읽기 전용만 따로 그린다.
import { useCallback, useEffect, useMemo, useState } from "react";
import { anonClient } from "@/lib/supabase";
import type { Bundle, Expense, Hist, Memo, Place, Trip } from "@/lib/types";
import House, { type FloorDef, type FloorKey } from "./House";
import { MemoBoard, type Note, type Stack } from "./Lounge";
import { Doors, KIND, LogBook, LogRow, describe, groupMoves } from "./Residents";
import { TripMap, isNote } from "./Plan";
import { SETTLE, payerLabel } from "./Ledger";
import { POT_IN, potOf, settle } from "@/lib/settle";
import { fmt, krwOf, useLiveRates, won } from "@/lib/money";
import { dayDate, dayWeek, tripDays, when } from "@/lib/when";
import { flagOf, isAbroad, lookOf } from "@/lib/region";
import { matText } from "@/lib/presence";
import { Who } from "@/lib/who";
import GuestBook, { GuestCover, guestTabs, type Entry } from "./GuestBook";
import { useSession } from "@/lib/auth";
import { forgetVisit, rememberVisit } from "@/lib/visits";

type Visit = { floors: FloorKey[]; trip: Omit<Trip, "id">; places: Place[]; expenses: Expense[]; memos: (Memo & { has_photo?: boolean })[]; bundles: Bundle[]; history: Hist[] };

export default function OpenHouse({ code }: { code: string }) {
  const [v, setV] = useState<Visit | null | undefined>(undefined);
  const [guests, setGuests] = useState<Entry[]>([]), [gbOpen, setGbOpen] = useState(false); // 방명록(0022)
  const loadGuests = useCallback(() => anonClient().rpc("guestbook_by_code", { p_code: code }).then(({ data, error }) => { if (!error && Array.isArray(data)) setGuests(data as Entry[]); }), [code]);
  useEffect(() => {
    const load = () => { anonClient().rpc("visit_house", { p_code: code }).then(({ data, error }) => { if (!error) setV((data as Visit) ?? null); }); loadGuests(); };
    load();
    const i = setInterval(() => !document.hidden && load(), 15000); // 구경이라 느긋하게
    return () => clearInterval(i);
  }, [code, loadGuests]);
  // 손님 쓰기: 방명록 한 줄 또는 사랑방 메모에 인덱스(memo). 실패면 안내 문구
  const sign = async (name: string, text: string, memo?: string) => {
    const { error } = await anonClient().rpc("sign_guestbook", { p_code: code, p_name: name, p_text: text, ...(memo ? { p_memo: memo } : {}) });
    if (error) return error.code === "P0002" ? "닫힌 집들이예요" : error.code === "54000" ? "방명록이 가득 찼어요" : "못 남겼어요. 잠시 뒤 다시 해 주세요";
    loadGuests(); return null;
  };
  const live = useLiveRates(!!v && isAbroad(v.trip.region));
  // 놀러 간 집: 열 때마다 동네 "놀러 간 집" 줄 맨 앞으로(로그인했으면 계정에도), 닫힌 집들이면 뺀다
  const { session } = useSession();
  useEffect(() => {
    if (v) rememberVisit({ code, name: v.trip.name, start_date: v.trip.start_date, end_date: v.trip.end_date, region: v.trip.region }, session);
    else if (v === null) forgetVisit(code, session);
  }, [v, code, session]);

  if (v === undefined) return <p className="p-10 text-center text-ink/50">집들이 가는 중…</p>;
  if (v === null) return (
    <main className="p-10 text-center"><p className="text-ink/60">닫힌 집들이예요. 초대한 친구에게 새 링크를 받아 주세요.</p>
      <a href="/" className="mt-4 inline-block underline">3F 둘러보기</a></main>);

  const trip = { ...v.trip, id: "" } as Trip, members = trip.members;
  const sub = `${trip.start_date.slice(5).replace("-", ".")} ~ ${trip.end_date.slice(5).replace("-", ".")}`;
  const order: FloorKey[] = ["4F", "3F", "2F", "1F"];
  const floors = order.filter((k) => v.floors.includes(k)).map((k): FloorDef => {
    if (k === "4F") return { k, name: "사랑방", summary: `메모 ${v.memos.filter((m) => !m.parent_id).length}장 · ★ ${v.places.filter((p) => p.day === 0).length}곳`, body: <Lounge4F v={v} guests={guests} sign={sign} /> };
    if (k === "3F") return { k, name: "입주민", summary: `입주민 ${members.length}명 · 기록 ${v.history.filter((h) => describe(h)).length}건`, body: <Residents3F v={v} /> };
    if (k === "2F") return { k, name: "가계부", summary: `총 ${won(v.expenses.filter((e) => e.category !== SETTLE && e.category !== POT_IN).reduce((a, e) => a + krwOf(e, trip, live), 0))}`, body: <Ledger2F v={v} trip={trip} live={live} /> };
    return { k, name: "일정", summary: `${v.places.filter((p) => p.day >= 1 && !isNote(p)).length}곳 · ${tripDays(trip)}일`, body: <Plan1F v={v} trip={trip} /> };
  });
  return (
    <House title={trip.name} subtitle={sub} look={lookOf(trip.region)} flag={isAbroad(trip.region) ? flagOf(trip.region!) : undefined}
      floors={floors} members={members} me="" mat={matText(trip)} first={[floors[0].k]}
      side={<GuestCover count={guests.filter((g) => !g.memo_id).length} onOpen={() => setGbOpen(!gbOpen)} />}
      top={
        // 동네로 나가기(집 화면과 같은 버튼). 로그인 안 한 손님은 동네 대신 로그인 화면이 나온다
        <div className="mb-3 flex items-center gap-2">
          <a href="/" title="우리 동네로 나가기" className="flex shrink-0 items-center gap-1.5 rounded-full bg-blush px-3 py-1.5 text-sm text-ink transition hover:bg-blush/70">
            <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M5 17V4.5A1.5 1.5 0 0 1 6.5 3h7A1.5 1.5 0 0 1 15 4.5V17M3 17h14" /><circle cx="12" cy="10.5" r=".8" fill="currentColor" /></svg>
            동네로 나가기</a>
          <p className="ml-auto text-right text-xs text-ink/55">집들이 구경 중<br />고칠 수는 없어요</p>
        </div>}
      footer={<><div className="mt-4"><GuestBook open={gbOpen} onClose={() => setGbOpen(false)} entries={guests.filter((g) => !g.memo_id)} onSign={(n, t) => sign(n, t)} /></div>
        {!gbOpen && <p className="mt-3 text-center text-sm"><button onClick={() => setGbOpen(true)} className="underline decoration-ink/30 underline-offset-4">현관 옆 방명록에 한마디 남기기</button></p>}
        <p className="mt-5 text-center text-xs text-ink/45"><a href="/" className="underline">3F</a> : 친구의 친구는 친구다!</p></>} />
  );
}

function Lounge4F({ v, guests, sign }: { v: Visit; guests: Entry[]; sign: (name: string, text: string, memo?: string) => Promise<string | null> }) {
  const members = v.trip.members;
  const { notes, stacks } = useMemo(() => {
    const tabs = (id: string) => v.memos.filter((m) => m.parent_id === id).sort((a, b) => a.created_at.localeCompare(b.created_at)).map((m) => ({ id: m.id, text: m.text, by: m.created_by, at: when(m.created_at) }));
    const top = v.memos.filter((m) => !m.parent_id);
    // 사진은 집들이에 안 보낸다(경로에 집 id) → 자리만
    const notes: Note[] = top.map((m) => ({ id: m.id, text: m.has_photo ? `📷 사진${m.text ? `\n${m.text}` : ""}` : m.text, by: m.created_by, pinned: m.pinned, at: when(m.created_at), replies: [...tabs(m.id), ...guestTabs(guests, m.id)] }));
    const stacks: Stack[] = v.bundles.flatMap((b) => {
      const ms = top.filter((m) => m.bundle_id === b.id).sort((x, y) => +(y.id === b.cover_id) - +(x.id === b.cover_id) || x.created_at.localeCompare(y.created_at));
      return ms.length >= 2 ? [{ id: b.id, title: b.title, notes: ms.map((m) => notes.find((n) => n.id === m.id)!) }] : [];
    });
    return { notes, stacks };
  }, [v, guests]);
  const wishes = v.places.filter((p) => p.day === 0);
  return (
    <div className="space-y-8">
      {notes.length ? <MemoBoard notes={notes} stacks={stacks} members={members} onReply={async (n, text) => {
        // 손님 인덱스: 이름은 방명록과 같은 기억(cc:guest-name), 없으면 한 번 묻는다
        let name = ""; try { name = localStorage.getItem("cc:guest-name") ?? ""; } catch {}
        if (!name) { name = (prompt("손님 이름을 적어 주세요 (인덱스에 '손님 ○○'로 보여요)") ?? "").trim().slice(0, 20); if (!name) return false; try { localStorage.setItem("cc:guest-name", name); } catch {} }
        const e = await sign(name, text, String(n.id)); if (e) alert(e); return !e;
      }} /> : <p className="py-4 text-center text-sm text-ink/40">아직 메모가 없어요</p>}
      <section><p className="mb-2 font-title text-lg">★ 가고 싶은 곳 {wishes.length}곳</p>
        <ul className="space-y-1 text-sm">{wishes.map((p) => <li key={p.id}>★ {p.name} <span className="text-xs text-ink/45">{p.address}</span></li>)}</ul></section>
    </div>);
}

function Residents3F({ v }: { v: Visit }) {
  const members = v.trip.members, shown = v.history.filter((h) => describe(h) !== "");
  return (
    <div className="space-y-5">
      <Doors members={members} me="" kinds={shown.map((h) => ({ who: h.actor, kind: KIND[h.op] }))} />
      <LogBook count={shown.length}>
        {groupMoves(shown).map(({ h, n }) => <LogRow key={h.id} who={h.actor} members={members} kind={KIND[h.op]} text={describe(h) + (n > 1 ? ` ×${n}` : "")} at={when(h.at)} />)}
      </LogBook>
    </div>);
}

function Ledger2F({ v, trip, live }: { v: Visit; trip: Trip; live: ReturnType<typeof useLiveRates> }) {
  const krw = (e: Expense) => krwOf(e, trip, live), members = trip.members;
  const spends = v.expenses.filter((e) => e.category !== SETTLE && e.category !== POT_IN);
  const left = settle(v.expenses.map((e) => ({ ...e, amount: krw(e) })), members);
  const pot = potOf(v.expenses.map((e) => ({ ...e, amount: krw(e) })));
  return (
    <div className="space-y-3 text-sm">
      <div className="rounded-2xl bg-white p-3 shadow-sm ring-1 ring-ink/5">
        총 지출 <b>{won(spends.reduce((a, e) => a + krw(e), 0))}</b> · 1인 평균 {won(Math.round(spends.reduce((a, e) => a + krw(e), 0) / members.length))}
        {left.length ? <ul className="mt-2 space-y-1 text-xs">{left.map((t) => <li key={t.from + t.to}><Who name={t.from} members={members} /> → <Who name={t.to} members={members} /> {won(t.amount)}</li>)}</ul>
          : spends.length > 0 && <p className="mt-1 text-xs text-m2">정산 끝 🎉</p>}
      </div>
      {(pot.put > 0 || pot.used > 0) && <p className="rounded-2xl bg-white p-3 shadow-sm ring-1 ring-ink/5">💰 공금 <b>{won(pot.left)}</b> 남음 <span className="text-xs text-ink/55">· 걷은 돈 {won(pot.put)} · 쓴 돈 {won(pot.used)}</span></p>}
      <ul className="space-y-2">{spends.map((e) => (
        <li key={e.id} className="rounded-2xl bg-white p-3 shadow-sm ring-1 ring-ink/5">
          <div className="flex gap-2"><b className="min-w-0 flex-1 truncate">{e.title}</b><b>{fmt(e.amount, e.currency)}</b></div>
          <p className="text-xs text-ink/55">{payerLabel(e, members)} 결제 · {e.split_among.length === members.length ? "전원" : e.split_among.join(", ")} · {e.category}
            {e.day ? ` · ${e.day}일차` : ""}</p>
        </li>))}</ul>
    </div>);
}

function Plan1F({ v, trip }: { v: Visit; trip: Trip }) {
  const days = tripDays(trip), [day, setDay] = useState(1), [sel, setSel] = useState<string | null>(null);
  const list = v.places.filter((p) => p.day === day).sort((a, b) => a.pos - b.pos);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2">
      <TripMap trip={trip} places={list} sel={sel} onPick={setSel} />
      <div className="space-y-3">
        <div className="flex flex-wrap gap-1.5">{Array.from({ length: days }, (_, i) => i + 1).map((d) => (
          <button key={d} onClick={() => { setDay(d); setSel(null); }} className={`whitespace-nowrap rounded-2xl px-3.5 py-1 text-sm leading-tight ${d === day ? "bg-ink text-paper" : "bg-ink/10"}`}>
            {d}일차<span className="block text-[11px] opacity-60">{dayDate(trip, d)} ({dayWeek(trip, d)})</span></button>))}</div>
        <ol className="space-y-2">{list.map((p) => isNote(p) ? (
          <li key={p.id} className="relative ml-4 border-l-[3px] border-dotted border-brick/70 py-1 pl-4 text-sm text-ink/90"><i className="absolute -left-[7px] top-[0.6rem] h-2.5 w-2.5 rounded-full border-2 border-brick bg-paper" aria-hidden /><span className="whitespace-pre-wrap break-words">{p.name}</span>{p.time && <span className="ml-1 text-xs text-ink/55">{p.time.slice(0, 5)}</span>}</li>
        ) : (
          <li key={p.id}><button onClick={() => setSel(p.id)} className={`flex w-full gap-3 rounded-2xl bg-white p-3 text-left text-sm shadow-sm ring-1 ${sel === p.id ? "ring-brick" : "ring-ink/5"}`}>
            <span className="font-title text-lg text-ink/50">{list.filter((x) => !isNote(x)).indexOf(p) + 1}</span>
            <span className="min-w-0 flex-1"><b>{p.name}</b>{p.time && <span className="ml-1 text-xs text-ink/55">{p.time.slice(0, 5)}</span>}
              <span className="block text-xs text-ink/45">{p.address}</span>{p.memo && <span className="block text-xs text-ink/60">{p.memo}</span>}</span></button></li>))}
          {!list.length && <p className="py-6 text-center text-sm text-ink/40">{day}일차 일정은 아직 비어 있어요</p>}</ol>
      </div>
    </div>);
}
