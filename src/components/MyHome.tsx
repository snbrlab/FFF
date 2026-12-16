"use client";
// 내 집(/me): 동네 로고 집을 누르면 오는 "내 방". 여행 집(3층 단면)과 다르게 방 하나 실내 + 가구 = 기능 (docs/ME_PLAN.md).
//   장식장 = 다녀온 집 · 창밖 = 이웃 · 일력 = 오늘(누르면 여행 간 날이 표시된 달력) · 책상: 노트 = 가계부(기간별 내 몫), 계산기 = 영수증 목록(정산 남은·끝난) · 저금통 = 송금 링크
//   현관: 우편함 = 청구서(내가 보낼 돈, 정산에서 저절로 — 편지는 다음 단계) · 현관문 = 로그아웃(동네로는 위 버튼) · 열쇠걸이 = 내 정보(기본 이름)
// 데이터: 내가 입주한 집·영수증(my_trips) + 아직 입주 안 한 옛 영수증(꽂이, 그 기기에서 고른 이름) → 집마다 trip_snapshot → src/lib/me.ts 로 계산. DB 변경 없음.
import Snow from "./Snow";
import { isXmas } from "@/lib/season";
import { PushBell } from "./PushToggle";
import { Mailbox, useMail } from "./Mail";
import { FriendsPane, balloonsOf, nameOf, useFriends } from "./Friends";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { anonClient, authClient, tripClient } from "@/lib/supabase";
import { nicknameOf, signOut, useSession } from "@/lib/auth";
import { krwOf, won, type Live } from "@/lib/money";
import { lookOf } from "@/lib/region";
import { syncShelf } from "@/lib/receipts";
import { SETTLE, addDays, duesOf, ledger, linesOf, neighborsOf, type Book, type BookPlace } from "@/lib/me";
import KakaoMap from "./KakaoMap";
import GoogleMap from "./GoogleMap";
import type { Place } from "@/lib/types";
import type { Expense, Trip } from "@/lib/types";
import { linesOf as rowsFor } from "./SettleDetail";
import Gate from "./Gate";
import { roofsOf } from "./RoofPaint";
import { ANIM, Bar, Hit, Model, Pig, Sheet, TAG, wood, woodDark } from "./MyRoom";

type Snap = { trip: Trip | null; expenses: Expense[]; places?: BookPlace[]; seats?: { slot: number; mine: boolean }[] };
type Open = null | "shelf" | "book" | "list" | "pay" | "friends" | "mail" | "keys" | "cal" | "map";
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; // 한국 시간 그대로 (toISOString 금지)
const TOUR = "cc:me:tour";
const colors = ["var(--color-m0)", "var(--color-m1)", "var(--color-m2)", "var(--color-m3)", "var(--color-m4)", "var(--color-m5)"];

// 불러오기: 내 집들 + 이 기기 영수증 → Book (금액은 원)
async function loadBooks(session: Session | null): Promise<Book[]> {
  const { data } = await anonClient().rpc("my_trips");
  // 입주한 집·영수증(영수증도 이름을 고르면 입주) + 아직 입주 안 한 옛 영수증은 꽂이에서 이 기기에서 고른 이름으로
  const houses = ((data ?? []) as { id: string }[]).map((t) => ({ id: t.id, nick: "" }));
  const seen = new Set(houses.map((h) => h.id));
  const receipts = syncShelf(session).filter((r) => !seen.has(r.id))
    .map((r) => ({ id: r.id, nick: (() => { try { return localStorage.getItem(`cc:nick:${r.id}`) ?? ""; } catch { return ""; } })() })).filter((r) => r.nick);
  const snaps = await Promise.all([...houses, ...receipts].map(async ({ id, nick }) => {
    const { data: s } = await tripClient(id).rpc("trip_snapshot");
    return { s: s as Snap | null, nick };
  }));
  const live: Live = snaps.some(({ s }) => s?.trip?.region && s.trip.region !== "kr")
    ? await fetch("/api/rates").then((r) => (r.ok ? r.json() : null)).catch(() => null) : null;
  return snaps.flatMap(({ s, nick }) => {
    const t = s?.trip; if (!t) return [];
    const slot = s!.seats?.find((x) => x.mine)?.slot, me = slot != null ? t.members[slot] : t.kind === "receipt" ? nick : "";
    if (!me) return [];
    return [{ id: t.id, kind: t.kind === "receipt" ? "receipt" : "house", name: t.name, start: t.start_date, end: t.end_date, region: t.region, members: t.members, me,
      exps: s!.expenses.map((e) => ({ id: e.id, title: e.title, krw: krwOf(e, t, live), paid_by: e.paid_by, paid_among: e.paid_among, split_among: e.split_among, day: e.day, category: e.category, updated_at: e.updated_at, kakao_id: e.kakao_id })),
      places: (s!.places ?? []).filter((p) => p.day >= 1 && p.lat != null && p.lng != null) } as Book];
  });
}

const link = (b: Book) => (b.kind === "receipt" ? `/r/${b.id}` : `/t/${b.id}`);
const icon = (b: Book) => (b.kind === "receipt" ? "🧾" : "🏠");
const zig = (
  <svg viewBox="0 0 100 6" preserveAspectRatio="none" className="block h-1.5 w-full" aria-hidden>
    <polygon points={`0,0 ${Array.from({ length: 41 }, (_, i) => `${i * 2.5},${i % 2 ? 6 : 0}`).join(" ")} 100,0`} fill="#fff" />
  </svg>);

// 클립 = 내가 만든 모임 목록 ("회사 동기", "대학 친구"). 영수증·여행 집 하나는 클립 하나에. 내 계정 정보(user_metadata.clips)에 저장 — DB 변경 없음
export type Clip = { id: string; name: string; ids: string[] };
type ClipOps = { clips: Clip[]; put: (bookId: string, clipId: string | null) => void; addTo: (bookId: string, name: string) => void };
// 집게(바인더 클립) 그림
const Binder = ({ className = "" }: { className?: string }) => (
  <svg viewBox="0 0 24 20" className={className} aria-hidden>
    <path d="M7 9 L5 2 M17 9 L19 2" stroke="#9aa0a6" strokeWidth="1.8" fill="none" strokeLinecap="round" />
    <path d="M3 9 H21 L18 18 H6 Z" fill="var(--color-ink)" /><rect x="3" y="8" width="18" height="2.4" rx="1" fill="#55524a" />
  </svg>);
// 클립 고르기: 칩 + 새 클립 + 빼기
function ClipPicker({ ops, cur, bookId }: { ops: ClipOps; cur: Clip | undefined; bookId: string }) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => { const n = draft?.trim(); setDraft(null); if (n) ops.addTo(bookId, n); }; // Enter·blur 둘 다 와도 draft 를 먼저 비워서 한 번만
  return (
    <span className="mt-2 flex flex-wrap items-center gap-1.5">
      <span className="text-ink/50">📎 클립</span>
      {ops.clips.map((c) => <button key={c.id} aria-pressed={cur?.id === c.id} onClick={() => ops.put(bookId, cur?.id === c.id ? null : c.id)}
        className={`compact rounded-full px-2.5 py-1 ring-1 ${cur?.id === c.id ? "bg-ink text-paper ring-ink" : "ring-ink/15"}`}>{c.name}</button>)}
      {draft === null
        ? <button onClick={() => setDraft("")} className="compact rounded-full px-2.5 py-1 text-ink/55 ring-1 ring-ink/25">＋ 새 클립</button>
        : <input autoFocus className="w-28 py-0.5 text-sm" placeholder="모임 이름" value={draft} onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) commit(); }} onBlur={commit} />}
    </span>);
}

// 영수증 한 장 (영수증 목록 · 우편함 청구서): 머리 = 집·날짜·내 상태, 펼치면 내 기준 세부내역(낸 돈 − 내 몫 ± 송금)
function ReceiptCard({ b, bill = false, ops, startOpen = false }: { b: Book; bill?: boolean; ops?: ClipOps; startOpen?: boolean }) {
  const cur = ops?.clips.find((c) => c.ids.includes(b.id));
  const [open, setOpen] = useState(startOpen), [clipping, setClipping] = useState(false);
  const dues = duesOf(b), net = dues.reduce((a, d) => a + d.amt, 0);
  const rows = rowsFor(b.me, b.exps.map((e) => ({ id: e.id, title: e.title, amount: e.krw, paid_by: e.paid_by, paid_among: e.paid_among, split_among: e.split_among, isSettle: e.category === SETTLE, at: e.updated_at })), b.members);
  return (
    <li className="relative">
      {/* 머리(펼치기)·📎·클립 칸은 서로 다른 버튼 — 버튼 안에 입력칸을 두면 Enter 가 카드까지 펼친다 */}
      <div className={`bg-white px-3 pb-2 pt-2.5 text-sm shadow-sm tabular-nums ${bill ? "ring-2 ring-brick/60" : "ring-1 ring-ink/10"}`}>
        {bill && <span className="absolute -right-1 -top-2 rotate-6 rounded border-2 border-brick bg-white px-1 text-[10px] text-brick">청구서</span>}
        <div className="flex items-start gap-1">
          <button onClick={() => setOpen(!open)} aria-expanded={open} className="block min-w-0 flex-1 text-left">
            <span className="flex items-center gap-2">
              <span>{icon(b)}</span>
              <span className="min-w-0 flex-1"><b className="block truncate">{b.name}</b><span className="text-xs text-ink/50">{b.start.slice(2).replaceAll("-", ".")} · 나는 {b.me}{cur && <> · 📎 {cur.name}</>}</span></span>
              <span className={net > 0 ? "text-m5" : net < 0 ? "text-brick" : "text-ink/45"}>{net > 0 ? `받을 ${won(net)}` : net < 0 ? `보낼 ${won(-net)}` : "정산 끝 ✓"}</span>
              <span className="text-xs text-ink/35">{open ? "▴" : "▾"}</span>
            </span>
            {dues.length > 0 && <span className="mt-1 block text-xs text-ink/55">{dues.map((d) => d.amt > 0 ? `${d.who} → 나 ${won(d.amt)}` : `나 → ${d.who} ${won(-d.amt)}`).join(" · ")}</span>}
          </button>
          {ops && <button onClick={() => setClipping(!clipping)} aria-label="클립에 끼우기" aria-pressed={clipping}
            className={`compact -mr-1 rounded-full px-1.5 py-1 ${clipping || cur ? "" : "opacity-40"}`}>📎</button>}
        </div>
        {ops && (clipping || open) && <ClipPicker ops={ops} cur={cur} bookId={b.id} />}
        {open && <div className="mt-2 border-t border-dashed border-ink/20 pt-2 text-xs">
          {rows.length ? rows.map((r) => <span key={r.id} className="flex justify-between gap-2 py-0.5"><span className="min-w-0 truncate text-ink/70">{r.label} <span className="text-ink/40">{r.detail}</span></span>
            <span className={`shrink-0 ${r.v < 0 ? "text-brick" : "text-m5"}`}>{r.v > 0 ? "+" : "−"}{won(Math.abs(r.v))}</span></span>) : <span className="block text-ink/40">나와 얽힌 지출이 없어요</span>}
          <span className="mt-1 flex justify-between border-t border-ink/15 pt-1"><span>합계</span><b>{net ? `${net > 0 ? "받을 돈" : "보낼 돈"} ${won(Math.abs(net))}` : "주고받을 돈 없음 ✓"}</b></span>
          <a href={link(b)} className="mt-1.5 block text-center text-ink/50 underline">{b.kind === "receipt" ? "그 영수증으로 가기" : "그 집 가계부로 가기"}</a>
        </div>}
      </div>
      {zig}
    </li>
  );
}

// 가계부 기간: 기본 이번 달, 고르기(지난달 · 최근 3개월 · 올해 · 직접)
type Period = "month" | "last" | "3m" | "year" | "custom";
function range(p: Period, custom: [string, string]): [string, string] {
  const t = new Date(), y = t.getFullYear(), m = t.getMonth();
  if (p === "month") return [ymd(new Date(y, m, 1)), ymd(new Date(y, m + 1, 0))];
  if (p === "last") return [ymd(new Date(y, m - 1, 1)), ymd(new Date(y, m, 0))];
  if (p === "3m") return [ymd(new Date(y, m - 2, 1)), ymd(new Date(y, m + 1, 0))];
  if (p === "year") return [`${y}-01-01`, `${y}-12-31`];
  return custom[0] <= custom[1] ? custom : [custom[1], custom[0]];
}

// 가계부 = 스크랩북: 한 쪽 = 한 달(많으면 4장씩 나눠 여러 쪽), 그 달 영수증·여행 표를 테이프로 붙여 둔다. 최신 달부터 넘긴다.
// 책 오른쪽 인덱스 탭 = 달 고르기. 구멍가게 영수증은 감열지 영수증, 여행 집은 기차표 모양. 붙은 종이를 누르면 아래에 펼친 영수증, 📎 = 안 펼치고 클립만.
// 기간별 숫자(월별·친구랑 쓴 돈·어디에 썼나)는 [📊 통계]에서.
const PER = 4;
const tilt = (id: string) => ([...id].reduce((a, c) => a + c.charCodeAt(0), 0) % 7) - 3;
const ymLabel = (ym: string, long = false) => long ? `${ym.slice(0, 4)}년 ${+ym.slice(5)}월` : `${+ym.slice(5)}월`;
const mineOf = (b: Book) => linesOf(b).reduce((a, l) => a + l.mine, 0);
const netOf = (b: Book) => duesOf(b).reduce((a, d) => a + d.amt, 0);
const status = (net: number) => <span className={net > 0 ? "text-m5" : net < 0 ? "text-brick" : "text-ink/40"}>{net > 0 ? `받을 ${won(net)}` : net < 0 ? `보낼 ${won(-net)}` : "정산 끝 ✓"}</span>;
const dot = (x: string) => `${+x.slice(5, 7)}.${+x.slice(8)}`;
// 구멍가게 영수증: 흰 감열지 · 가게 이름 머리 · 점선 · 바코드 · 지그재그 아랫단
function Slip({ b }: { b: Book }) {
  return (<span className="block">
    <span className="block bg-white px-2.5 pb-2 pt-2 text-[12px] tabular-nums">
      <span className="block text-center text-[9px] tracking-[.3em] text-ink/40">구멍가게 영수증</span>
      <b className="mt-0.5 block truncate text-center text-sm">{b.name}</b>
      <span className="block text-center text-[10px] text-ink/45">{b.start.replaceAll("-", ".")}</span>
      <span className="mt-1.5 flex justify-between border-t border-dashed border-ink/25 pt-1"><span className="text-ink/50">내 몫</span><b>{won(mineOf(b))}</b></span>
      <span className="block text-right text-[10px]">{status(netOf(b))}</span>
      <span className="mt-1.5 block h-3" style={{ backgroundImage: "repeating-linear-gradient(90deg, var(--color-ink) 0 1px, transparent 1px 3px, var(--color-ink) 3px 5px, transparent 5px 6px)", opacity: .55 }} />
    </span>{zig}</span>);
}
// 여행 집: 크림색 기차표 · 지붕색 띠 · 양옆 홈 + 점선(떼는 곳)
function Ticket({ b }: { b: Book }) {
  const abroad = (b.region ?? "kr") !== "kr", nights = Math.round((Date.parse(b.end) - Date.parse(b.start)) / 864e5);
  return (<span className="relative block overflow-hidden rounded-md bg-[#fbf1dc] text-[12px] tabular-nums ring-1 ring-[#5a3e28]/20">
    <span className="flex items-center justify-between px-2.5 py-1 text-[10px] text-white" style={{ background: abroad ? "var(--color-m1)" : "var(--color-brick)" }}>
      <span>{abroad ? "✈ 해외 여행" : "🏠 여행"} · {nights ? `${nights}박` : "당일"}</span></span>
    <span className="block px-2.5 pt-1.5"><b className="block truncate text-sm">{b.name}</b>
      <span className="block text-[10px] text-ink/50">{dot(b.start)}{b.end !== b.start && ` → ${dot(b.end)}`} · {b.members.length}명</span></span>
    <span className="relative mx-2.5 mt-1.5 block border-t border-dashed border-[#5a3e28]/30">
      <span className="absolute -left-4 -top-1.5 h-3 w-3 rounded-full bg-[#fffdf7]" /><span className="absolute -right-4 -top-1.5 h-3 w-3 rounded-full bg-[#fffdf7]" /></span>
    <span className="flex justify-between px-2.5 pt-1"><span className="text-ink/50">내 몫</span><b>{won(mineOf(b))}</b></span>
    <span className="block px-2.5 pb-1.5 text-right text-[10px]">{status(netOf(b))}</span>
  </span>);
}
// 붙인 종이 하나: 테이프 + 기울기. 본문 = 펼치기 버튼, 📎 = 따로 버튼 (버튼 안에 버튼 X)
function Stuck({ b, ops, on, onOpen, onClip }: { b: Book; ops: ClipOps; on: boolean; onOpen: () => void; onClip: () => void }) {
  const cur = ops.clips.find((c) => c.ids.includes(b.id));
  return (
    <div className="relative" style={{ transform: `rotate(${tilt(b.id) * 0.9}deg)` }}>
      <span aria-hidden className="absolute -top-2 left-1/2 z-10 h-4 w-12 -translate-x-1/2 rotate-[-4deg] bg-[#e9dcae]/80 shadow-sm" />
      <button onClick={onOpen} aria-label={`${b.name} 펼치기`} className={`block w-full text-left drop-shadow-[0_2px_2px_rgba(62,59,47,.18)] ${on ? "outline outline-2 outline-offset-2 outline-ink/50" : ""}`}>
        {b.kind === "receipt" ? <Slip b={b} /> : <Ticket b={b} />}</button>
      <button onClick={onClip} aria-label={`${b.name} 클립에 끼우기`} className={`compact absolute -right-2 -top-2 z-20 flex h-7 w-7 items-center justify-center rounded-full bg-white text-sm shadow ring-1 ring-ink/15 ${cur ? "" : "opacity-60"}`}>📎</button>
      {cur && <span className="pointer-events-none absolute -bottom-2 left-1 z-10 max-w-[90%] truncate rounded-full bg-ink px-1.5 text-[9px] leading-4 text-paper">📎 {cur.name}</span>}
    </div>);
}

// 클립 뭉치: 같은 달·같은 클립 영수증 2장 이상 = 겹친 종이 + 위에 집게(이름·장수). 누르면 쪽 아래에 펼친다
type Item = { b: Book } | { clip: Clip; bs: Book[] };
function Pile({ clip, bs, on, onOpen }: { clip: Clip; bs: Book[]; on: boolean; onOpen: () => void }) {
  const top = bs[0];
  return (
    <div className="relative" style={{ transform: `rotate(${tilt(clip.id) * 0.6}deg)` }}>
      {/* 뒤에 겹친 장들 */}
      {bs.slice(1, 3).map((b, k) => <span key={b.id} aria-hidden className="absolute inset-0 rounded-sm bg-white shadow ring-1 ring-ink/10"
        style={{ transform: `translate(${(k + 1) * 4}px, ${(k + 1) * 4}px) rotate(${(k % 2 ? -1 : 1) * (k + 2)}deg)` }} />)}
      <button onClick={onOpen} aria-expanded={on} aria-label={`${clip.name} ${bs.length}장 펼치기`}
        className={`relative block w-full text-left drop-shadow-[0_2px_2px_rgba(62,59,47,.18)] ${on ? "outline outline-2 outline-offset-2 outline-ink/50" : ""}`}>
        {top.kind === "receipt" ? <Slip b={top} /> : <Ticket b={top} />}</button>
      <Binder className="pointer-events-none absolute -top-4 left-1/2 z-20 w-9 -translate-x-1/2 drop-shadow" />
      <span className="pointer-events-none absolute -bottom-2 left-1 z-20 max-w-[90%] truncate rounded-full bg-ink px-1.5 text-[10px] leading-4 text-paper">{clip.name} {bs.length}장</span>
    </div>);
}

function Ledger({ books: allBooks, ops }: { books: Book[]; ops: ClipOps }) {
  const [sel, setSel] = useState<string | null>(null); // 고른 클립 (null = 전체)
  const [i, setI] = useState<number | null>(null), [dir, setDir] = useState(1);
  const [openId, setOpenId] = useState<string | null>(null), [clipId, setClipId] = useState<string | null>(null), [pileId, setPileId] = useState<string | null>(null);
  const [stats, setStats] = useState(false);
  const [p, setP] = useState<Period>("month");
  const clip = ops.clips.find((c) => c.id === sel);
  const books = useMemo(() => (clip ? allBooks.filter((b) => clip.ids.includes(b.id)) : allBooks), [allBooks, clip]);
  // 쪽 = 한 달(시작일 기준) 4자리씩, 최신 달부터. 붙일 것 = 내 몫이 있거나 주고받을 돈이 있는 것.
  // "전체"에서는 같은 달·같은 클립 2장 이상을 뭉치 한 자리로(클립을 고른 보기에선 다 같은 클립이라 낱장)
  const pages = useMemo(() => {
    const bs = books.filter((b) => linesOf(b).length || duesOf(b).length).sort((a, b) => b.start.localeCompare(a.start));
    const out: { ym: string; items: Item[]; bs: Book[]; part: number; parts: number }[] = [];
    for (const ym of [...new Set(bs.map((b) => b.start.slice(0, 7)))]) {
      const m = bs.filter((b) => b.start.startsWith(ym)), items: Item[] = [], done = new Set<string>();
      for (const b of m) {
        if (done.has(b.id)) continue;
        const c = sel ? undefined : ops.clips.find((x) => x.ids.includes(b.id)), same = c ? m.filter((x) => c.ids.includes(x.id)) : [b];
        same.forEach((x) => done.add(x.id));
        items.push(c && same.length > 1 ? { clip: c, bs: same } : { b });
      }
      const parts = Math.ceil(items.length / PER);
      for (let k = 0; k < parts; k++) { const its = items.slice(k * PER, k * PER + PER); out.push({ ym, items: its, bs: its.flatMap((x) => ("b" in x ? [x.b] : x.bs)), part: k + 1, parts }); }
    }
    return out;
  }, [books, ops.clips, sel]);
  const months = [...new Set(pages.map((x) => x.ym))];
  // 처음 펼치는 쪽 = 이번 달(없으면 오늘 이전 가장 가까운 달, 전부 앞날이면 가장 가까운 앞날). 앞날 쪽은 ← 쪽에
  const nowYm = ymd(new Date()).slice(0, 7), past = pages.findIndex((x) => x.ym <= nowYm);
  const at = Math.min(i ?? (past < 0 ? pages.length - 1 : past), Math.max(0, pages.length - 1)), pg = pages[at];
  const turn = (j: number) => { if (j >= 0 && j < pages.length && j !== at) { setDir(j > at ? 1 : -1); setI(j); setOpenId(null); setClipId(null); setPileId(null); } };
  const go = (d: number) => turn(at + d);
  const thisYear = String(new Date().getFullYear());
  const touch = useRef(0);
  const t = new Date();
  const [custom, setCustom] = useState<[string, string]>([ymd(new Date(t.getFullYear(), t.getMonth() - 5, 1)), ymd(t)]);
  const [from, to] = range(p, custom);
  const lines = useMemo(() => books.flatMap(linesOf), [books]);
  const L = useMemo(() => ledger(lines, from, to), [lines, from, to]);
  const inRange = lines.filter((l) => l.date >= from && l.date <= to).sort((a, b) => b.date.localeCompare(a.date));
  const chip = (k: Period, label: string) => <button key={k} onClick={() => setP(k)} className={`compact rounded-full px-3 py-1 text-sm ring-1 ${p === k ? "bg-ink text-paper ring-ink" : "ring-ink/15"}`}>{label}</button>;
  const maxM = Math.max(1, ...L.byMonth.map((x) => x[1]));
  const pick = (id: string | null) => { setSel(id); setI(null); };
  return (
    <div>
      {/* 클립(모임 목록)별로 보기 */}
      <div className="mb-3 flex flex-wrap items-center gap-1.5">
        <button onClick={() => pick(null)} className={`compact rounded-full px-3 py-1 text-sm ring-1 ${!sel ? "bg-m2 text-ink ring-m2" : "ring-ink/15"}`}>전체</button>
        {ops.clips.map((c) => <button key={c.id} onClick={() => pick(c.id)} className={`compact inline-flex items-center gap-1 rounded-full py-1 pl-1.5 pr-3 text-sm ring-1 ${sel === c.id ? "bg-m2 text-ink ring-m2" : "ring-ink/15"}`}>
          <Binder className="w-4" />{c.name}<span className="text-xs text-ink/45">{c.ids.filter((id) => allBooks.some((b) => b.id === id)).length}</span></button>)}
        <button onClick={() => setStats(!stats)} className={`compact ml-auto rounded-full px-3 py-1 text-sm ring-1 ${stats ? "bg-ink text-paper ring-ink" : "ring-ink/20"}`}>📊 통계</button>
      </div>

      {stats ? <div className="rounded-xl bg-white p-3 ring-1 ring-ink/10">
        <div className="flex flex-wrap gap-1.5">{chip("month", "이번 달")}{chip("last", "지난달")}{chip("3m", "최근 3개월")}{chip("year", "올해")}{chip("custom", "직접")}</div>
        {p === "custom" && <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 text-sm">
          <input type="date" aria-label="시작" value={custom[0]} onChange={(e) => setCustom([e.target.value, custom[1]])} /><span>~</span>
          <input type="date" aria-label="끝" value={custom[1]} onChange={(e) => setCustom([custom[0], e.target.value])} /></div>}
        <p className="mt-3 text-xs text-ink/50">{from.replaceAll("-", ".")} ~ {to.replaceAll("-", ".")}{clip ? ` · 📎 ${clip.name}` : ""} · 내 몫</p>
        <p className="text-3xl tabular-nums">{won(L.total)}</p>
        {L.byMonth.length > 1 && <div className="mt-3 flex h-24 items-end gap-1.5">{L.byMonth.map(([k, v]) => (
          <div key={k} className="flex min-w-0 flex-1 flex-col items-center gap-1">
            <span className="w-full rounded-t bg-m2" style={{ height: `${(v / maxM) * 76}px` }} title={won(v)} /><span className="text-[10px] text-ink/55">{+k.slice(5)}월</span></div>))}</div>}
        <h3 className="mb-2 mt-3 font-title text-lg">친구랑 쓴 돈 <span className="text-sm text-ink/45">· 같이 있을 때 내 몫</span></h3>
        <ul className="space-y-2">{L.byFriend.map(([n, v, k], j) => <Bar key={n} label={n} v={v} max={L.byFriend[0][1]} color={colors[j % 6]} note={`${k}곳`} />)}</ul>
        {!L.byFriend.length && <p className="text-sm text-ink/40">없어요</p>}
        <p className="mt-1 text-[11px] text-ink/45">셋이 같이 쓴 건 두 친구 모두에게 들어가요</p>
        <h3 className="mb-2 mt-5 font-title text-lg">어디에 썼나</h3>
        <ul className="space-y-2">{L.byCat.map(([c, v]) => <Bar key={c} label={c} v={v} max={L.byCat[0][1]} />)}</ul>
        <details className="mt-4"><summary className="cursor-pointer text-sm text-ink/60">항목 {inRange.length}개</summary>
          <ul className="mt-2 divide-y divide-ink/10 text-sm">{inRange.map((l) => (
            <li key={l.book.id + l.id} className="flex items-center gap-2 py-1.5"><span className="w-10 shrink-0 text-xs text-ink/45">{+l.date.slice(5, 7)}.{+l.date.slice(8)}</span>
              <span className="min-w-0 flex-1 truncate">{l.title}<span className="block truncate text-xs text-ink/45">{icon(l.book)} {l.book.name}</span></span><span className="tabular-nums">{won(l.mine)}</span></li>))}</ul></details>
      </div>
      : pg ? <>
        {/* 책: 왼쪽 가죽 등 + 겹친 종이 단면 + 한 쪽 + 오른쪽 달 인덱스 탭 */}
        <div className="relative pr-10" onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
          onTouchEnd={(e) => { const dx = e.changedTouches[0].clientX - touch.current; if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1); }}>
          <nav aria-label="달 고르기" className="absolute bottom-3 right-0 top-3 flex w-11 flex-col gap-1 overflow-y-auto">
            {months.map((ym, k) => { const on = pg.ym === ym; return (
              <button key={ym} onClick={() => turn(pages.findIndex((x) => x.ym === ym))} aria-current={on ? "page" : undefined}
                className={`compact shrink-0 rounded-r-md py-1.5 pl-2.5 text-left text-[11px] leading-tight shadow-sm ring-1 ring-ink/10 transition ${on ? "w-11 bg-[#fffdf7] font-bold" : "w-9 opacity-90"}`}
                style={on ? undefined : { background: colors[k % 6] }}>
                {ym.slice(0, 4) !== thisYear && <span className="block text-[9px] opacity-80">&apos;{ym.slice(2, 4)}</span>}{ymLabel(ym)}</button>); })}
          </nav>
          {at < pages.length - 1 && <span aria-hidden className="absolute bottom-1 left-3 right-9 top-1 rounded-r-md bg-[#f3ead9] shadow ring-1 ring-ink/10" />}
          <div className="relative flex overflow-hidden rounded-r-md shadow-md ring-1 ring-ink/15">
            <span aria-hidden className="w-3 shrink-0" style={{ background: `linear-gradient(90deg, ${woodDark}, #7a5638 60%, #d9c8ad)` }} />
            <div key={pg.ym + pg.part} className={`min-h-[25rem] min-w-0 flex-1 bg-[#fffdf7] px-3 pb-4 pt-3 ${dir > 0 ? "a-flip" : "a-flipb"}`}>
              <p className="flex items-baseline justify-between gap-2"><span className="font-title text-xl">{ymLabel(pg.ym, true)}{pg.parts > 1 && <span className="ml-1 text-xs text-ink/45">{pg.part}/{pg.parts}</span>}</span>
                <span className="text-xs text-ink/50">내 몫 <b className="text-sm text-ink">{won(pages.filter((x) => x.ym === pg.ym).flatMap((x) => x.bs).reduce((a, b) => a + mineOf(b), 0))}</b></span></p>
              <div className="mt-4 grid grid-cols-2 gap-x-3 gap-y-5">
                {pg.items.map((x) => "b" in x
                  ? <Stuck key={x.b.id} b={x.b} ops={ops} on={openId === x.b.id}
                      onOpen={() => { setOpenId(openId === x.b.id ? null : x.b.id); setClipId(null); setPileId(null); }} onClip={() => { setClipId(clipId === x.b.id ? null : x.b.id); setOpenId(null); }} />
                  : <Pile key={x.clip.id} clip={x.clip} bs={x.bs} on={pileId === x.clip.id} onOpen={() => { setPileId(pileId === x.clip.id ? null : x.clip.id); setOpenId(null); setClipId(null); }} />)}
              </div>
              {/* 펼친 뭉치: 그 달 그 클립 영수증을 낱장으로 (누르면 아래에 펼친 영수증, 📎 로 빼기·옮기기) */}
              {pileId && (() => { const x = pg.items.find((y) => "clip" in y && y.clip.id === pileId) as { clip: Clip; bs: Book[] } | undefined; return x && (
                <div className="mt-5 rounded-md border-2 border-dashed border-ink/15 p-2 pt-4">
                  <p className="mb-3 flex justify-between text-xs text-ink/55"><span>{x.clip.name} · {ymLabel(pg.ym)} {x.bs.length}장</span><button onClick={() => setPileId(null)} className="compact underline">집게 닫기</button></p>
                  <div className="grid grid-cols-2 gap-x-3 gap-y-5">{x.bs.map((b) => <Stuck key={b.id} b={b} ops={ops} on={openId === b.id}
                    onOpen={() => { setOpenId(openId === b.id ? null : b.id); setClipId(null); }} onClip={() => { setClipId(clipId === b.id ? null : b.id); setOpenId(null); }} />)}</div>
                </div>); })()}
            </div>
          </div>
        </div>
        {clipId && (() => { const b = pg.bs.find((x) => x.id === clipId); return b && (
          <div className="mt-3 rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-ink/10"><p className="flex justify-between text-xs text-ink/55"><span>{icon(b)} {b.name} 끼울 클립</span><button onClick={() => setClipId(null)} className="underline">닫기</button></p>
            <ClipPicker ops={ops} cur={ops.clips.find((c) => c.ids.includes(b.id))} bookId={b.id} /></div>); })()}
        {openId && (() => { const b = pg.bs.find((x) => x.id === openId); return b && (
          <div className="mt-3"><p className="mb-1 flex justify-between text-xs text-ink/55"><span>펼친 영수증</span><button onClick={() => setOpenId(null)} className="underline">접기</button></p>
            <ul><ReceiptCard key={b.id} b={b} ops={ops} startOpen /></ul></div>); })()}
        <div className="mt-3 flex items-center justify-between text-sm">
          <button onClick={() => go(-1)} disabled={at === 0} className="compact rounded-full px-3 py-1.5 ring-1 ring-ink/20 disabled:opacity-30">← 이후</button>
          <span className="text-xs text-ink/50">{at + 1} / {pages.length}쪽</span>
          <button onClick={() => go(1)} disabled={at >= pages.length - 1} className="compact rounded-full px-3 py-1.5 ring-1 ring-ink/20 disabled:opacity-30">이전 →</button>
        </div>
      </> : <p className="py-10 text-center text-sm text-ink/45">{clip ? "이 클립엔 아직 붙인 영수증이 없어요" : "아직 붙인 영수증이 없어요"}</p>}
    </div>
  );
}

// 지도: 다녀온(시작한) 집들의 장소를 집 색 ★ 핀으로. 국내 = 카카오 지도(카카오에서 찾은 곳), 세계 = 구글 지도(구글에서 찾은 곳 — 지도마다
// 그 지도의 장소만 올린다, 약관). 지도를 움직이고 멈추면 아래 목록이 "지금 보이는 곳"만으로 줄어든다 → 확대하면 그 동네에서 간 곳. 줄 누르면 그 핀으로
type MapKind = "kr" | "world";
// 영수증 항목의 📍 카카오 가게 → 좌표: 저장된 건 가게 번호뿐이라 /api/kakao/place 로 찾고 이 기기에 기억(cc:kspot:<번호>, 한 번만 묻는다)
type Spot = { lat: number; lng: number; address: string };
function useSpots(ids: string[]) {
  const [spots, setSpots] = useState<Record<string, Spot>>({});
  const key = ids.join(",");
  useEffect(() => {
    let dead = false;
    const got: Record<string, Spot> = {}, miss: string[] = [];
    for (const id of key ? key.split(",") : []) { try { const c = localStorage.getItem(`cc:kspot:${id}`); if (c) got[id] = JSON.parse(c); else miss.push(id); } catch { miss.push(id); } }
    setSpots(got);
    Promise.all(miss.map((id) => fetch(`/api/kakao/place?q=${id}`).then((r) => (r.ok ? r.json() : null)).catch(() => null))).then((rs) => {
      if (dead) return;
      const more: Record<string, Spot> = {};
      rs.forEach((r, i) => { if (r?.lat) { more[miss[i]] = { lat: r.lat, lng: r.lng, address: r.address ?? "" }; try { localStorage.setItem(`cc:kspot:${miss[i]}`, JSON.stringify(more[miss[i]])); } catch {} } });
      if (Object.keys(more).length) setSpots((s) => ({ ...s, ...more }));
    });
    return () => { dead = true; };
  }, [key]);
  return spots;
}

function PlaceMap({ books, kind, setKind }: { books: Book[]; kind: MapKind; setKind: (k: MapKind) => void }) {
  const today = ymd(new Date());
  // 집 = 일정에 넣은 장소, 영수증 = 📍 가게를 고른 항목 (둘 다 "고른 곳"만, 글자로만 적은 건 위치를 몰라 빠짐)
  const shopIds = [...new Set(books.filter((b) => b.kind === "receipt").flatMap((b) => b.exps.filter((e) => e.kakao_id && e.category !== SETTLE).map((e) => e.kakao_id!)))].sort();
  const spots = useSpots(shopIds);
  const placesOf = (b: Book): BookPlace[] => b.kind === "receipt"
    ? b.exps.filter((e) => e.kakao_id && spots[e.kakao_id] && e.category !== SETTLE).map((e) => ({ id: `r-${e.id}`, name: e.title, address: spots[e.kakao_id!].address, lat: spots[e.kakao_id!].lat, lng: spots[e.kakao_id!].lng, day: 1, kakao_id: e.kakao_id }))
    : b.places ?? [];
  const gone = books.map((b) => ({ ...b, places: placesOf(b) })).filter((b) => b.start <= today && b.places.length).sort((a, b) => b.start.localeCompare(a.start));
  const all = gone.flatMap((b, i) => b.places.map((p) => ({ p, b, color: colors[i % 6], date: addDays(b.start, p.day - 1) })));
  const pick = (k: MapKind) => all.filter((x) => (k === "kr" ? !x.p.google_id : !!x.p.google_id));
  const shown = pick(kind);
  const [view, setView] = useState<{ f: (lat: number, lng: number) => boolean } | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const seen = view ? shown.filter((x) => view.f(x.p.lat, x.p.lng)) : shown;
  const groups = gone.map((b) => ({ b, xs: seen.filter((x) => x.b === b) })).filter((g) => g.xs.length);
  const colorOf = new Map(shown.map((x) => [x.p.id, x.color]));
  const props = { places: shown.map((x) => x.p as unknown as Place), star: true, sel, onPick: setSel, pinColor: (p: Place) => colorOf.get(p.id) ?? "#c05f58",
    onView: (f: (lat: number, lng: number) => boolean) => setView({ f }), size: "h-[42dvh] min-h-56 w-full" };
  return (
    <div>
      <div className="mb-3 grid grid-cols-2 gap-1.5 rounded-full bg-white p-1 ring-1 ring-ink/10">
        {(["kr", "world"] as const).map((k) => <button key={k} onClick={() => { setKind(k); setView(null); setSel(null); }} aria-pressed={kind === k}
          className={`compact rounded-full py-1.5 text-sm ${kind === k ? "bg-ink text-paper" : "text-ink/60"}`}>{k === "kr" ? "🇰🇷 국내" : "🌏 세계"} {pick(k).length}곳</button>)}
      </div>
      {kind === "kr" ? <KakaoMap key="kr" {...props} /> : <GoogleMap key="world" region="world" {...props} />}
      <p className="mt-3 text-xs text-ink/50">{view && seen.length < shown.length ? `지도에 보이는 곳 ${seen.length}곳 · 확대하면 그 동네만` : `다녀온 곳 ${shown.length}곳 · 지도를 확대하면 그 동네만 추려져요`}</p>
      <ul className="mt-2 space-y-3">{groups.map(({ b, xs }) => (
        <li key={b.id}><a href={link(b)} className="flex items-center gap-1.5 text-sm"><i className="h-2.5 w-2.5 rounded-full" style={{ background: xs[0].color }} /><b>{icon(b)} {b.name}</b>
          <span className="text-xs text-ink/45">{b.start.slice(2).replaceAll("-", ".")}</span></a>
          <ul className="mt-1 divide-y divide-ink/10 rounded-xl bg-white text-sm ring-1 ring-ink/10">{xs.map((x) => (
            <li key={x.p.id}><button onClick={() => setSel(x.p.id)} className={`flex w-full items-center gap-2 px-3 py-2 text-left ${sel === x.p.id ? "bg-blush/60" : ""}`}>
              <span className="w-10 shrink-0 text-xs text-ink/45">{+x.date.slice(5, 7)}.{+x.date.slice(8)}</span>
              <span className="min-w-0 flex-1"><span className="block truncate">{x.p.name}</span>{x.p.address && <span className="block truncate text-xs text-ink/45">{x.p.address}</span>}</span></button></li>))}</ul>
        </li>))}</ul>
      {shown.length > 0 && !seen.length && <p className="py-4 text-center text-sm text-ink/40">이 근처엔 다녀온 곳이 없어요. 지도를 줄여 보세요</p>}
      {!shown.length && <p className="py-6 text-center text-sm text-ink/40">{kind === "kr" ? "아직 국내 일정에 넣은 장소가 없어요" : "아직 해외 일정에 넣은 장소가 없어요"}</p>}
    </div>);
}

// 달력: 여행 간 날(집 = 시작~끝, 영수증 = 그날)을 색 띠로. 달 넘기기, 아래에 그 달의 집·영수증
function Calendar({ books }: { books: Book[] }) {
  const t = new Date(), [ym, setYm] = useState<[number, number]>([t.getFullYear(), t.getMonth()]);
  const [y, m] = ym, first = new Date(y, m, 1), days = new Date(y, m + 1, 0).getDate(), lead = first.getDay();
  const mFrom = ymd(first), mTo = ymd(new Date(y, m, days)), td = ymd(t);
  const inMonth = books.filter((b) => b.start <= mTo && b.end >= mFrom).sort((a, b) => a.start.localeCompare(b.start));
  const colorOf = (b: Book) => colors[books.indexOf(b) % 6];
  const go = (d: number) => setYm(([yy, mm]) => (mm + d < 0 ? [yy - 1, 11] : mm + d > 11 ? [yy + 1, 0] : [yy, mm + d]));
  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <button onClick={() => go(-1)} aria-label="지난달" className="rounded-full px-3 py-1 ring-1 ring-ink/20">‹</button>
        <span className="font-title text-xl">{y}. {m + 1}월</span>
        <button onClick={() => go(1)} aria-label="다음 달" className="rounded-full px-3 py-1 ring-1 ring-ink/20">›</button>
      </div>
      <div className="grid grid-cols-7 overflow-hidden rounded-xl bg-white text-center ring-1 ring-ink/10">
        {"일월화수목금토".split("").map((d, i) => <span key={d} className={`py-1 text-xs ${i === 0 ? "text-brick" : "text-ink/50"}`}>{d}</span>)}
        {Array.from({ length: lead }, (_, i) => <span key={`e${i}`} className="border-t border-ink/5" />)}
        {Array.from({ length: days }, (_, i) => {
          const d = ymd(new Date(y, m, i + 1)), on = inMonth.filter((b) => b.start <= d && b.end >= d), dow = (lead + i) % 7;
          return (
            <span key={d} className="relative min-h-14 border-t border-ink/5 px-0.5 pt-1">
              <span className={`mx-auto flex h-6 w-6 items-center justify-center rounded-full text-xs ${d === td ? "bg-ink text-paper" : dow === 0 ? "text-brick" : ""}`}>{i + 1}</span>
              {on.slice(0, 2).map((b) => <span key={b.id} className={`mt-0.5 block h-2 ${b.start === d ? "rounded-l-full" : ""} ${b.end === d ? "rounded-r-full" : ""}`} style={{ background: colorOf(b) }} title={b.name} />)}
              {on.length > 2 && <span className="block text-[9px] text-ink/50">+{on.length - 2}</span>}
            </span>);
        })}
      </div>
      <ul className="mt-4 space-y-2">{inMonth.map((b) => (
        <li key={b.id}><a href={link(b)} className="flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-ink/10">
          <i className="h-3 w-3 shrink-0 rounded-full" style={{ background: colorOf(b) }} />
          <span className="min-w-0 flex-1 truncate">{icon(b)} {b.name}</span>
          <span className="shrink-0 text-xs text-ink/50">{+b.start.slice(5, 7)}.{+b.start.slice(8)}{b.end !== b.start && ` ~ ${+b.end.slice(5, 7)}.${+b.end.slice(8)}`}</span></a></li>))}
        {!inMonth.length && <li className="py-4 text-center text-sm text-ink/40">이 달엔 다녀온 곳이 없어요</li>}</ul>
    </div>
  );
}

// demo: /lab/me 견본용 가짜 데이터 (로그인·DB 없이 같은 화면) — 저장은 안 된다
export default function MyHome({ demo }: { demo?: Book[] }) {
  const { session: real, ready: realReady, err } = useSession();
  const session = demo ? ({ user: { user_metadata: { nickname: "지수짱", home_name: "지수" } } } as unknown as Session) : real, ready = demo ? true : realReady;
  const [books, setBooks] = useState<Book[] | null>(null);
  const [open, setOpen] = useState<Open>(null);
  useEffect(() => { if (location.hash === "#mail") setOpen("mail"); }, []); // 쪽지 알림을 누르면 /me#mail → 우편함
  const [tab, setTab] = useState<"left" | "done">("left");
  const [tour, setTour] = useState(false);
  const meta = (session?.user.user_metadata ?? {}) as { home_name?: string; pay_link?: string; clips?: Clip[] };
  const roofs = roofsOf(session); // 동네에서 꾸민 지붕 → 장식장 모형에도
  // 벽에 붙인 지도: 국내/세계 중 고른 것(계정에 기억, 처음엔 국내)
  const [mapKind, setMapKind] = useState<MapKind | null>(null);
  const kind: MapKind = mapKind ?? ((session?.user.user_metadata as { map?: MapKind } | undefined)?.map ?? "kr");
  const chooseMap = (k: MapKind) => { setMapKind(k); if (!demo) authClient().auth.updateUser({ data: { map: k } }); };
  const [clips, setClips] = useState<Clip[]>([]);
  useEffect(() => { if (meta.clips) setClips(meta.clips); }, [meta.clips]);
  const [name, setName] = useState(""), [pay, setPay] = useState(""), [saved, setSaved] = useState("");
  useEffect(() => { setName(meta.home_name ?? ""); setPay(meta.pay_link ?? ""); }, [meta.home_name, meta.pay_link]);
  useEffect(() => { if (demo) setBooks(demo); else if (real) loadBooks(real).then(setBooks); }, [real, demo]);
  useEffect(() => { try { if (!localStorage.getItem(TOUR)) setTour(true); } catch {} }, []);
  const fs = useFriends(session, !!demo); // 훅은 아래 조건부 반환보다 앞에
  const [xmas, setXmas] = useState(false); // 크리스마스 철: 창밖 눈 · 트리 인형
  const [dance, setDance] = useState(false); // 트리 인형 춤
  useEffect(() => setXmas(isXmas()), []);
  const mail = useMail(demo ? undefined : session?.user.id); // 우편함 쪽지(0026)
  if (!ready) return null;
  if (!session) return <Gate err={err} />;

  const all = books ?? [];
  const today = new Date(), td = ymd(today);
  const past = all.filter((b) => b.kind === "house" && b.end < td).sort((a, b) => b.start.localeCompare(a.start)); // 장식장: 다녀온 집
  const dues = all.flatMap(duesOf);
  const get = dues.filter((d) => d.amt > 0).reduce((a, d) => a + d.amt, 0), send = dues.filter((d) => d.amt < 0).reduce((a, d) => a - d.amt, 0);
  // 메모용: 같은 사람은 합쳐서 (받을·보낼 따로), 큰 것부터
  const todo = [...dues.reduce((m, d) => m.set(`${d.who}${d.amt > 0}`, { who: d.who, amt: (m.get(`${d.who}${d.amt > 0}`)?.amt ?? 0) + d.amt }), new Map<string, { who: string; amt: number }>()).values()]
    .sort((a, b) => Math.abs(b.amt) - Math.abs(a.amt));
  const short = (n: number) => (n >= 10000 ? `${Math.round(n / 1000) / 10}만` : `${n.toLocaleString("ko-KR")}원`);
  const leftBooks = all.filter((b) => duesOf(b).length), doneBooks = all.filter((b) => !duesOf(b).length && linesOf(b).length);
  const billBooks = all.filter((b) => duesOf(b).some((d) => d.amt < 0));
  const neighbors = neighborsOf(all);
  // 창밖: 친구(계정, 0023) — 그룹은 한 다발. 0023 전·견본이면 예전처럼 이름 기준 이웃
  const balloons = fs.friends ? balloonsOf(fs) : neighbors.slice(0, 5).map(([n]) => ({ key: n, n: 1, label: n }));
  const winCount = fs.friends ? fs.friends.filter((f) => !fs.hidden_friends.includes(f.id)).length : neighbors.length, winWho = fs.friends ? "친구" : "이웃";
  const close = () => setOpen(null);
  const endTour = () => { setTour(false); try { localStorage.setItem(TOUR, "1"); } catch {} };
  const save = async (data: Record<string, string>) => {
    if (demo) { setSaved("견본이라 저장 안 해요"); setTimeout(() => setSaved(""), 2000); return; }
    const { error } = await authClient().auth.updateUser({ data });
    setSaved(error ? error.message : "저장했어요"); setTimeout(() => setSaved(""), 2000);
  };
  // 클립: 고치면 바로 계정 정보에 저장 (견본은 화면에만)
  const saveClips = (next: Clip[]) => { setClips(next); if (!demo) authClient().auth.updateUser({ data: { clips: next } }); };
  // 영수증 하나는 클립 하나: 끼우면 다른 클립에서 빠진다. 같은 이름 클립이 있으면 그걸 쓴다
  const move = (list: Clip[], bookId: string, clipId: string | null) =>
    list.map((c) => ({ ...c, ids: c.ids.filter((x) => x !== bookId) })).map((c) => (c.id === clipId ? { ...c, ids: [...c.ids, bookId] } : c));
  const ops: ClipOps = {
    clips,
    put: (bookId, clipId) => saveClips(move(clips, bookId, clipId)),
    addTo: (bookId, name) => {
      const found = clips.find((c) => c.name === name), next = found ? clips : [...clips, { id: crypto.randomUUID().slice(0, 8), name, ids: [] }];
      saveClips(move(next, bookId, (found ?? next.at(-1)!).id));
    },
  };
  // 현관문 = 로그아웃 (동네로는 위 "← 동네로")
  const logout = async () => {
    if (!confirm("이 기기에서 로그아웃할까요? 다시 카카오로 들어오면 내 집들이 그대로 있어요")) return;
    if (demo) return;
    await signOut(); location.href = "/";
  };
  const badge = (n: number) => n > 0 && <span className="absolute -right-1.5 -top-1.5 z-10 min-w-5 rounded-full bg-brick px-1.5 text-center text-[10px] leading-5 text-white shadow">{n}</span>;
  const title = (meta.home_name || nicknameOf(session) || "우리") + "네";
  const pane = (t: string, k: Open, body: ReactNode) => open === k && <Sheet title={t} onClose={close}>{body}</Sheet>;

  return (
    <main className="mx-auto min-h-dvh max-w-md bg-[#f6ece2] px-3 pb-24 pt-[calc(env(safe-area-inset-top)+12px)]">
      <style>{ANIM}</style>
      <nav className="mb-3 flex items-center justify-between">
        <a href="/" className="compact rounded-full bg-ink/10 px-3 py-1.5 text-sm">← 동네로</a>
        {/* 문패 = 흰 도자기 타원 + 벽돌 테(로고 지붕과 같은 색) + 나사 두 개 (12-16) */}
        <span className="relative inline-flex items-center justify-center px-7 py-1.5" style={{ background: "radial-gradient(ellipse at 40% 30%, #fff, #f1ece4)", borderRadius: "50%", boxShadow: "0 2px 0 #c9c1b4, 0 4px 10px rgba(62,59,47,.18)", border: "3px solid #c05f58" }}>
          <span aria-hidden className="pointer-events-none absolute inset-[4px] rounded-[50%] border border-[#c05f58]/50" />
          <i aria-hidden className="absolute left-2 top-1/2 h-1.5 w-1.5 -translate-y-1/2 rounded-full bg-[#b9b2a6] ring-1 ring-[#8a8378]" />
          <i aria-hidden className="absolute right-2 top-1/2 h-1.5 w-1.5 -translate-y-1/2 rounded-full bg-[#b9b2a6] ring-1 ring-[#8a8378]" />
          <span className="font-title text-xl tracking-wide text-[#8e3b35]">{title}</span>
        </span>
        <span className="w-16" />
      </nav>

      {/* 방 */}
      <section className="relative aspect-[4/5] w-full overflow-hidden rounded-t-[28px] border-[10px] border-b-0" style={{ borderColor: woodDark }} aria-label="내 방">
        <div className="absolute inset-0" style={{ background: "repeating-linear-gradient(90deg, #efe2cf 0 18px, #e9d9c2 18px 20px)" }} aria-hidden />
        <div className="absolute inset-x-0 bottom-0 h-[22%]" style={{ background: `repeating-linear-gradient(90deg, #c89a6c 0 44px, ${wood} 44px 46px)`, borderTop: `6px solid ${woodDark}` }} aria-hidden />
        <div className="absolute bottom-[5%] left-[30%] h-[9%] w-[42%] rounded-[50%] bg-m2/40" aria-hidden />
        {/* 크리스마스 철(12/1~1/1): 러그 위 트리 인형 (사용자가 준 그림을 앱 색감으로: 올리브·벽돌·머스터드·슬레이트). 누르면 춤 */}
        {xmas && <button onClick={() => { setDance(false); requestAnimationFrame(() => setDance(true)); }} onAnimationEnd={() => setDance(false)} aria-label="트리 인형 (누르면 춤춰요)"
          className={`absolute bottom-[4%] left-[39%] z-20 w-[18%] ${dance ? "a-dance" : ""}`}>{/* z-20: 책상·가구보다 앞 */}
          <svg viewBox="0 0 240 330" className="w-full drop-shadow" aria-hidden>
          <rect x="85" y="250" width="20" height="30" rx="5" fill="#6b8558" /><rect x="135" y="250" width="20" height="30" rx="5" fill="#6b8558" />
          <path d="M70 290C70 274 110 274 110 290Z" fill="#c05f58" /><path d="M130 290C130 274 170 274 170 290Z" fill="#c05f58" />
          <path d="M55 175L185 175L205 245Q180 260 155 245Q120 260 85 245Q60 260 35 245Z" fill="#7f9a6a" stroke="#3e3b2f" strokeWidth="2" strokeOpacity=".35" />
          <path d="M70 125L170 125L190 185Q165 200 140 185Q120 200 100 185Q75 200 50 185Z" fill="#8fa877" stroke="#3e3b2f" strokeWidth="2" strokeOpacity=".35" />
          <path d="M95 70L145 70L175 130Q150 145 120 135Q90 145 65 130Z" fill="#a1b88a" stroke="#3e3b2f" strokeWidth="2" strokeOpacity=".35" />
          <circle cx="65" cy="170" r="5" fill="#c05f58" /><circle cx="175" cy="170" r="5" fill="#d4a24c" /><circle cx="70" cy="225" r="5.5" fill="#d4a24c" /><circle cx="170" cy="225" r="5.5" fill="#c05f58" />
          {[[92, 65, 56, "#c05f58"], [96, 55, 48, "#b0524c"], [100, 45, 40, "#c05f58"], [104, 35, 32, "#b0524c"], [108, 25, 24, "#c05f58"], [112, 15, 16, "#b0524c"]].map(([x, y, w, c]) =>
            <rect key={y as number} x={x as number} y={y as number} width={w as number} height="10" rx="5" fill={c as string} />)}
          <circle cx="120" cy="10" r="6" fill="#d4a24c" />
          {[[106, 107, 97.5, 114.5], [134, 133, 125.5, 142.5]].map(([cx, px, x1, x2]) => <g key={cx}>
            <ellipse cx={cx} cy="98" rx="8.5" ry="10.5" fill="#fffdf6" /><circle cx={px} cy="102" r="4" fill="#3e3b2f" />
            <path d={`M${x1} 98A8.5 10.5 0 0 1 ${x2} 98Z`} fill="#6a7f9c" /><line x1={x1} y1="98" x2={x2} y2="98" stroke="#3e3b2f" strokeWidth="1.5" />
            <ellipse cx={cx} cy="98" rx="8.5" ry="10.5" fill="none" stroke="#3e3b2f" strokeWidth="1.2" /></g>)}
          <circle cx="120" cy="116" r="8.5" fill="#b0524c" />
          <path d="M65 150Q50 180 85 190" fill="none" stroke="#6b8558" strokeWidth="14" strokeLinecap="round" />
          <path d="M175 150Q190 180 155 190" fill="none" stroke="#6b8558" strokeWidth="14" strokeLinecap="round" />
          <path d="M120 123L120 135L112 200C110 215 96 213 98 197L101 185" fill="none" stroke="#c4922f" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
          <ellipse cx="100" cy="183" rx="8.5" ry="4" transform="rotate(-15 100 183)" fill="#d4a24c" />
          <rect x="80" y="177" width="28" height="22" rx="11" transform="rotate(-15 94 188)" fill="#c05f58" />
          <rect x="115" y="180" width="32" height="22" rx="11" transform="rotate(10 131 191)" fill="#b0524c" />
          </svg>
        </button>}

        <Hit label={`창밖 ${winWho} ${winCount}`} onClick={() => setOpen("friends")} className="left-[34%] top-[6%] h-[24%] w-[32%]">
          <span className="absolute inset-0 overflow-hidden rounded-t-[40%] border-[5px] bg-[#cfe3ea]" style={{ borderColor: woodDark }}>
            <span className="absolute inset-x-0 bottom-0 h-[22%] bg-[#b8cf9c]" />
            {/* 창밖 = 이웃 색 풍선이 둥실 떠오름 (뾰족 지붕 여행 집과 헷갈리지 않게). 이웃 수만큼(최대 5), 모션 줄이기면 그 자리에 */}
            <span className="absolute left-[14%] top-[14%] h-[9%] w-[26%] rounded-full bg-white/80" /><span className="absolute right-[10%] top-[30%] h-[7%] w-[20%] rounded-full bg-white/70" />
            {xmas && <><Snow count={16} big={0.8} /><span className="absolute inset-x-0 bottom-0 h-[24%] bg-white/90" /></>}
            {balloons.map((x, i) => x.n > 1
              // 그룹 = 다발: 풍선 셋(인원 2명이면 둘)이 실 한 점에 모인다
              ? <svg key={x.key} viewBox="0 0 36 48" className="a-float absolute" aria-label={`${x.label} 다발`}
                  style={{ width: `${26 - (i % 3) * 2}%`, left: `${[6, 52, 30, 70, 18][i]}%`, bottom: `${[12, 28, 4, 18, 36][i]}%`, animationDelay: `${-i * 2.3}s`, animationDuration: `${12 + (i % 3) * 2}s` }}>
                  {[[9, 13], [27, 13], [18, 7]].slice(0, Math.min(3, x.n)).map(([cx, cy], k) => <g key={k}>
                    <path d={`M${cx} ${cy + 11} L18 40`} stroke="var(--color-ink)" strokeWidth=".7" opacity=".6" />
                    <ellipse cx={cx} cy={cy} rx="7.5" ry="9.5" style={{ fill: colors[(i + k + 1) % 6] }} stroke="var(--color-ink)" strokeWidth=".8" />
                    <ellipse cx={cx - 3} cy={cy - 4} rx="1.6" ry="2.6" fill="#fff" opacity=".5" /></g>)}
                  <path d="M18 40 Q16 44 18 48" fill="none" stroke="var(--color-ink)" strokeWidth=".8" opacity=".6" />
                </svg>
              : <svg key={x.key} viewBox="0 0 20 40" className="a-float absolute" aria-hidden
                style={{ width: `${17 - (i % 3) * 2}%`, left: `${[10, 58, 34, 76, 22][i]}%`, bottom: `${[14, 30, 6, 20, 40][i]}%`, animationDelay: `${-i * 2.3}s`, animationDuration: `${10 + (i % 3) * 2}s` }}>
                <path d="M10 26 Q8 32 11 36 T10 40" fill="none" stroke="var(--color-ink)" strokeWidth=".8" opacity=".6" />
                <ellipse cx="10" cy="13" rx="8.5" ry="11" style={{ fill: colors[(i + 1) % 6] }} stroke="var(--color-ink)" strokeWidth=".9" />
                <path d="M8.5 24.5 h3 l-1.5 2 z" style={{ fill: colors[(i + 1) % 6] }} />
                <ellipse cx="6.5" cy="8" rx="2" ry="3.2" fill="#fff" opacity=".55" />
              </svg>)}
          </span>
          <span className="absolute inset-y-[5px] left-1/2 w-1 -translate-x-1/2" style={{ background: woodDark }} />
        </Hit>

        {/* 일력: 오늘 → 누르면 여행 간 날이 표시된 달력 */}
        <Hit label="달력" onClick={() => setOpen("cal")} className="right-[8%] top-[8%] w-[20%]">
          <span className="block rotate-[2deg] rounded-sm bg-white text-center shadow ring-1 ring-ink/15" aria-label={`오늘 ${today.getMonth() + 1}월 ${today.getDate()}일`}>
            <span className="absolute -top-2 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full bg-ink" />
            <span className="block rounded-t-sm bg-brick py-0.5 text-[10px] text-white">{today.getMonth() + 1}월</span>
            <span className={`block font-title text-3xl leading-tight ${today.getDay() === 0 ? "text-brick" : ""}`}>{today.getDate()}</span>
            <span className="block pb-1 text-[10px] text-ink/50">{"일월화수목금토"[today.getDay()]}요일</span>
          </span>
        </Hit>

        {/* 벽 지도: 접힌 종이 지도 + 핀 → 누르면 다녀온 곳 지도(국내/세계 택1) */}
        <Hit label={`${kind === "kr" ? "국내" : "세계"} 지도`} onClick={() => setOpen("map")} className="right-[6%] top-[31%] h-[8.5%] w-[19%]">
          <svg viewBox="0 0 84 52" className="h-full w-full rotate-[-3deg] drop-shadow" aria-hidden>
            {[0, 1, 2].map((i) => <rect key={i} x={i * 28} y="0" width="28" height="52" fill={i % 2 ? "#e7dcc0" : "#f3ead2"} />)}
            <path d={kind === "kr" ? "M40 6c6 2 8 8 7 14s3 10 1 16-6 10-10 9-5-8-7-12 1-9-1-14 4-15 10-13z" : "M8 14c8-6 18-4 22 2s-2 12 4 16-6 12-14 8-16-18-12-26zM46 10c10-4 26 0 30 8s-6 16-14 14-8 10-14 6-12-22-2-28z"}
              fill="#b8cf9c" stroke="#7c9a68" strokeWidth="1" />
            <path d="M14 40 Q30 30 42 34 T72 18" fill="none" stroke="var(--color-brick)" strokeWidth="1.5" strokeDasharray="3 2.5" />
            {[[14, 40], [42, 34], [72, 18]].map(([x, y], i) => <g key={i}><circle cx={x} cy={y - 4} r="3.2" fill="var(--color-brick)" stroke="#fff" strokeWidth="1" /><path d={`M${x} ${y}l-1.6-2.6h3.2z`} fill="var(--color-brick)" /></g>)}
            <rect x="0.5" y="0.5" width="83" height="51" fill="none" stroke="#5a3e28" strokeOpacity=".35" />
          </svg>
          <span className="absolute -top-1.5 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full bg-brick shadow" />
        </Hit>

        <Hit label={`장식장 · 다녀온 집 ${past.length}`} onClick={() => setOpen("shelf")} className="bottom-[20%] left-[4%] h-[60%] w-[29%]">
          <span className="absolute inset-x-0 bottom-[3%] top-0 rounded-t-[999px] border-[5px]" style={{ background: wood, borderColor: woodDark }} />
          <span className="absolute inset-x-[10%] bottom-[7%] top-[9%] overflow-hidden rounded-t-[999px] bg-[#fbf4ea]" style={{ boxShadow: "inset 0 0 0 2px #fff" }}>
            {[0, 1, 2].map((r) => <span key={r} className="absolute inset-x-0 h-[2.5%]" style={{ top: `${30 + r * 24}%`, background: woodDark }} />)}
            {[0, 1, 2].map((r) => <span key={r} className="absolute left-1/2 h-[10%] w-[60%] -translate-x-1/2 rounded-[50%] bg-[#f2c96b]/25" style={{ top: `${10 + r * 24}%` }} />)}
            {past.slice(0, 6).map((b, i) => (
              <span key={b.id} className="absolute w-[40%]" style={{ left: `${8 + (i % 2) * 46}%`, top: `${13 + Math.floor(i / 2) * 24}%` }}><Model t={{ id: b.id, look: lookOf(b.region), color: colors[i % 6], paint: roofs[b.id] }} className="w-full" /></span>))}
            <span className="a-glint absolute -left-[20%] top-0 h-[140%] w-[14%] rotate-[25deg] bg-white/60" />
          </span>
          <span className="absolute bottom-0 left-[10%] h-[4%] w-[8%]" style={{ background: woodDark }} /><span className="absolute bottom-0 right-[10%] h-[4%] w-[8%]" style={{ background: woodDark }} />
          {past.length > 6 && <span className="absolute bottom-[9%] right-[12%] rounded-full bg-brick px-1.5 text-[10px] text-white">+{past.length - 6}</span>}
        </Hit>

        {/* 책상 (그림) */}
        <span className="absolute bottom-[20%] right-[4%] h-[34%] w-[56%]" aria-hidden>
          <span className="absolute inset-x-0 top-[46%] h-[9%] rounded-sm" style={{ background: wood, border: `3px solid ${woodDark}` }} />
          <span className="absolute right-[6%] top-[55%] h-[30%] w-[36%] rounded-b-sm" style={{ background: wood, border: `3px solid ${woodDark}`, borderTop: 0 }}><span className="absolute inset-x-[30%] top-[40%] h-1 rounded bg-m3" /></span>
          <span className="absolute bottom-0 left-[6%] top-[55%] w-2" style={{ background: woodDark }} /><span className="absolute bottom-0 right-[6%] top-[85%] w-2" style={{ background: woodDark }} />
          {/* 할 일 메모: 누구한테 받고 누구한테 보낼지 (큰 것부터 두 줄) */}
          <span className="absolute -top-[10%] left-[2%] w-[48%] rotate-[-3deg] bg-[#fbf0d0] px-1.5 py-1 text-left shadow ring-1 ring-ink/10">
            <i className="absolute -top-1 left-1/2 h-2 w-6 -translate-x-1/2 rotate-2 bg-m2/50" />
            {todo.length ? todo.slice(0, 2).map((d, i) => (
              <span key={i} className="block truncate text-[9px] leading-snug text-ink/80">□ {d.who} <b className={d.amt > 0 ? "text-m5" : "text-brick"}>{short(Math.abs(d.amt))}</b> {d.amt > 0 ? "받기" : "보내기"}</span>))
              : <span className="block text-[9px] leading-snug text-ink/60">정산할 거 없음 ✓</span>}
            {todo.length > 2 && <span className="block text-right text-[8px] text-ink/45">외 {todo.length - 2}건</span>}
          </span>
        </span>
        {/* 노트 = 가계부 */}
        <Hit label="가계부 노트" onClick={() => setOpen("book")} className="bottom-[38.5%] right-[38%] h-[8%] w-[20%]">
          <span className="absolute inset-0 skew-x-[-8deg] rounded-sm border-2 border-ink bg-white" style={{ backgroundImage: "repeating-linear-gradient(transparent 0 5px, rgba(62,59,47,.12) 5px 6px)" }}><span className="absolute inset-y-0 left-1/2 w-px bg-ink/40" /></span>
        </Hit>
        {/* 계산기 + 영수증 꽂이 = 영수증 목록(정산) */}
        <Hit label="계산기 · 영수증" onClick={() => setOpen("list")} className="bottom-[38.5%] right-[18%] h-[13%] w-[16%]" badge={badge(leftBooks.length)}>
          <span className="absolute bottom-0 left-0 h-[62%] w-[50%] rounded-sm border-2 border-ink bg-m1/80">
            <span className="absolute inset-x-[15%] top-[12%] h-[22%] bg-[#d8e6c4]" />
            <span className="absolute inset-x-[15%] bottom-[12%] top-[42%]" style={{ backgroundImage: "radial-gradient(circle, #fff 1.2px, transparent 1.5px)", backgroundSize: "33% 33%" }} /></span>
          <span className="absolute bottom-0 right-[18%] h-full w-[4%] bg-ink/70" />
          <span className="a-sway absolute right-[2%] top-[18%] h-[45%] w-[38%] bg-white shadow-sm ring-1 ring-ink/15" />
          <span className="absolute bottom-0 right-[6%] h-[5%] w-[30%] rounded bg-ink" />
        </Hit>
        <Hit label="저금통" onClick={() => setOpen("pay")} className="bottom-[37.8%] right-[5%] w-[12%]">
          {/* 책상 위에 앉은 그림자 (svg 아래 여백만큼 내려 발이 상판에 닿게) */}
          <span aria-hidden className="absolute -bottom-[2px] left-[12%] h-[10%] w-[76%] rounded-[50%] bg-ink/25" />
          <Pig className="relative w-full" /><span className="a-glint absolute -top-1 left-[45%] h-2 w-2 rotate-45 bg-[#fff6c4]" />
        </Hit>
        {tour && <button onClick={endTour} aria-label="안내 닫기" className="absolute inset-0 z-30 bg-ink/50 text-left text-lg text-[#fdf1b8]">
          <span className="absolute right-[6%] top-[30%] rotate-2 text-right">노트는 가계부, 계산기는<br />영수증·정산 ↓</span>
          <span className="absolute bottom-[3%] left-[5%] -rotate-2">↑ 다녀온 집은 장식장에 모여요</span>
        </button>}
      </section>

      {/* 1층 현관: 왼쪽 집 밖 마당(우편함) | 외벽선 | 실내 현관(현관문·열쇠걸이·여행 가방) */}
      <section className="relative h-48 overflow-hidden rounded-b-[28px] border-[10px] border-t-[6px]" style={{ borderColor: woodDark }} aria-label="현관">
        <div className="absolute inset-y-0 left-0 w-[35%] bg-[#d6e7ee]" aria-hidden />
        <div className="absolute bottom-0 left-0 h-9 w-[35%] bg-[#b8cf9c]" aria-hidden />
        {[0, 1, 2].map((i) => <span key={i} className="absolute h-2 w-6 rounded-full bg-[#cfc6b4]" style={{ left: `${8 + i * 9}%`, bottom: `${10 + (i % 2) * 6}px` }} aria-hidden />)}
        <span className="absolute bottom-8 left-[24%] w-[8%]" aria-hidden><span className="block h-5 rounded-t-full bg-m5" /><span className="mx-auto block h-3 w-[70%] rounded-b bg-brick" /></span>
        <div className="absolute inset-y-0 left-[35%] w-2" style={{ background: woodDark }} aria-hidden />
        <div className="absolute inset-y-0 left-[calc(35%+8px)] right-0" style={{ background: "repeating-linear-gradient(90deg, #efe2cf 0 18px, #e9d9c2 18px 20px)" }} aria-hidden />
        <div className="absolute bottom-0 left-[calc(35%+8px)] right-0 h-9" style={{ background: `repeating-linear-gradient(90deg, #c89a6c 0 44px, ${wood} 44px 46px)`, borderTop: `4px solid ${woodDark}` }} aria-hidden />
        <Hit label="우편함" onClick={() => setOpen("mail")} className="bottom-9 left-[6%] w-[13%]" badge={badge(billBooks.length + mail.unread)}>
          <svg viewBox="0 0 40 80" className="w-full" aria-hidden>
            <rect x="17" y="30" width="6" height="50" fill={woodDark} />
            <path d="M4 34V16a16 16 0 0 1 32 0v18z" fill="var(--color-brick)" stroke="var(--color-ink)" strokeWidth="2.5" />
            <rect x="9" y="20" width="22" height="3" rx="1.5" fill="var(--color-ink)" opacity=".55" />
            <g className={billBooks.length || mail.unread ? "a-wig" : ""} style={{ transformBox: "fill-box" }}><rect x="35" y={billBooks.length || mail.unread ? 2 : 16} width="2.5" height="16" fill="var(--color-ink)" />
              <rect x="37.5" y={billBooks.length || mail.unread ? 2 : 16} width="2.5" height="8" fill={billBooks.length || mail.unread ? "var(--color-m3)" : "#bbb"} /></g>
          </svg>
        </Hit>
        <button onClick={logout} aria-label="현관문 · 로그아웃" className="group absolute bottom-9 left-[50%] h-[68%] w-[22%]">
          <span className="absolute inset-0 rounded-t-[999px] border-[6px] bg-m5" style={{ borderColor: wood }} />
          <span className="absolute inset-x-[16%] top-[7%] h-[22%] rounded-t-[999px] border-[3px] bg-[#cfe3ea]" style={{ borderColor: woodDark }} />
          <span className="absolute inset-x-[18%] top-[38%] h-[22%] rounded-sm border-2 border-ink/25" /><span className="absolute inset-x-[18%] top-[66%] h-[22%] rounded-sm border-2 border-ink/25" />
          <span className="absolute right-[12%] top-[58%] h-3 w-3 rounded-full bg-m3 ring-2 ring-ink/40" />
          <span className={`absolute left-1/2 top-full mt-1 -translate-x-1/2 ${TAG}`}>로그아웃</span>
        </button>
        <Hit label="내 열쇠" onClick={() => setOpen("keys")} className="right-[8%] top-[6%] w-[14%]">
          <span className="block h-2.5 rounded-sm" style={{ background: wood, border: `2px solid ${woodDark}` }} />
          <span className="flex justify-around">{["var(--color-m3)", "var(--color-m1)"].map((c, i) => (
            <svg key={i} viewBox="0 0 14 26" className={`w-[38%] ${i === 0 ? "a-sway" : ""}`} aria-hidden><line x1="7" y1="0" x2="7" y2="5" stroke="var(--color-ink)" strokeWidth="1.5" />
              <circle cx="7" cy="10" r="4.5" fill="none" stroke={c} strokeWidth="2.6" /><rect x="5.7" y="14" width="2.6" height="11" fill={c} /><rect x="8" y="20" width="3.5" height="2" fill={c} /></svg>))}</span>
        </Hit>
        <span className="absolute bottom-9 right-[9%] h-[26%] w-[9%]" aria-hidden>
          <span className="absolute left-1/2 top-0 h-[16%] w-[46%] -translate-x-1/2 rounded-t-md border-[3px] border-b-0 border-ink" />
          <span className="absolute inset-x-0 bottom-[6%] top-[14%] overflow-hidden rounded-md border-[3px] border-ink bg-m3">
            {/* 캐리어 세로 줄(골) 셋 + 가운데 가로 띠 */}
            {[25, 50, 75].map((x) => <span key={x} className="absolute inset-y-[8%] w-[3px] -translate-x-1/2 rounded-full bg-ink/35" style={{ left: `${x}%` }} />)}
            <span className="absolute inset-x-0 top-[46%] h-[10%] bg-brick/70" />
          </span>
          {/* 바퀴 */}
          <span className="absolute bottom-0 left-[14%] h-[9%] w-[18%] rounded-full bg-ink" /><span className="absolute bottom-0 right-[14%] h-[9%] w-[18%] rounded-full bg-ink" />
        </span>
        {tour && <button onClick={endTour} aria-label="안내 닫기" className="absolute inset-0 z-30 bg-ink/50 text-left text-lg text-[#fdf1b8]">
          <span className="absolute left-[22%] top-[22%] -rotate-2">← 보낼 돈 청구서는 우편함으로</span>
          <span className="absolute bottom-3 right-[8%] rounded-full bg-[#fdf1b8] px-3 py-1 text-sm text-ink">알겠어요</span>
        </button>}
      </section>
      <p className="mt-2 text-center text-xs text-ink/45">{books === null ? "집들을 불러오는 중…" : `● 카카오 · ${nicknameOf(session) || "로그인됨"}`}</p>

      {pane("가계부", "book", <Ledger books={all} ops={ops} />)}
      {pane("달력", "cal", <Calendar books={all} />)}
      {pane("다녀온 곳 지도", "map", <PlaceMap books={all} kind={kind} setKind={chooseMap} />)}
      {pane("영수증 목록", "list", <>
        <div className="grid grid-cols-2 gap-2 text-center">
          <div className="rounded-xl bg-white p-3 ring-1 ring-ink/10"><p className="text-xs text-ink/50">받을 돈</p><p className="text-2xl text-m5">{won(get)}</p></div>
          <div className="rounded-xl bg-white p-3 ring-1 ring-ink/10"><p className="text-xs text-ink/50">보낼 돈</p><p className="text-2xl text-brick">{won(send)}</p></div>
        </div>
        <div className="mt-4 grid grid-cols-2 rounded-full bg-white p-1 ring-1 ring-ink/15">
          {([["left", `정산 남은 ${leftBooks.length}`], ["done", `정산 끝 ${doneBooks.length}`]] as const).map(([k, l]) =>
            <button key={k} onClick={() => setTab(k)} className={`compact rounded-full py-1.5 text-sm ${tab === k ? "bg-ink text-paper" : "text-ink/60"}`}>{l}</button>)}
        </div>
        <ul className="mt-4 space-y-3">{(tab === "left" ? leftBooks : doneBooks).map((b) => <ReceiptCard key={b.id} b={b} ops={ops} />)}</ul>
        {!(tab === "left" ? leftBooks : doneBooks).length && <p className="py-6 text-center text-sm text-ink/40">{tab === "left" ? "정산 남은 영수증이 없어요 🎉" : "아직 정산 끝난 영수증이 없어요"}</p>}
        <p className="mt-4 text-center text-[11px] text-ink/45">눌러서 세부내역 · 🏠 여행 집 + 이 폰의 구멍가게 영수증 🧾</p>
      </>)}
      {pane("우편함", "mail", <Mailbox mail={mail.mail ?? []} reload={mail.reload} bell={demo ? undefined : <PushBell />}
        names={Object.fromEntries((fs.friends ?? []).map((f) => [f.id, nameOf(f, fs.aliases)]))}
        pals={(fs.friends ?? []).filter((f) => !fs.hidden_friends.includes(f.id)).map((f) => ({ id: f.id, label: nameOf(f, fs.aliases) }))}
        billCount={billBooks.length} bills={<>
          <p className="mb-2 text-xs text-ink/50">내가 보낼 돈 (정산에서 저절로)</p>
          <ul className="space-y-3">{billBooks.map((b) => <ReceiptCard key={b.id} b={b} bill />)}</ul>
          {!billBooks.length && <p className="py-4 text-center text-sm text-ink/40">보낼 돈이 없어요 ✓</p>}</>} />)}
      {pane(`장식장 · 다녀온 집 ${past.length}채`, "shelf", <>
        <p className="mb-3 text-xs text-ink/50">다녀온 여행은 동네에서 여기로 옮겨 와요. 누르면 그 집으로 들어가요</p>
        <ul className="grid grid-cols-3 gap-x-3 gap-y-4">{past.map((b, i) => (
          <li key={b.id} className="text-center"><a href={link(b)}><Model t={{ id: b.id, look: lookOf(b.region), color: colors[i % 6], paint: roofs[b.id] }} className="mx-auto w-full max-w-[5.5rem]" />
            <p className="mt-1 truncate text-sm">{b.name}</p><p className="text-[11px] text-ink/45">{b.start.slice(2).replaceAll("-", ".")}</p></a></li>))}</ul>
        {!past.length && <p className="py-6 text-center text-sm text-ink/40">아직 다녀온 집이 없어요</p>}
      </>)}
      {fs.friends ? pane(`창밖 친구 ${winCount}명`, "friends", <FriendsPane st={fs} colors={colors} names={neighbors} flags={new Set((mail.mail ?? []).filter((l) => l.kind === "letter" && !l.read && l.body.from_friend).map((l) => l.body.from_friend!))} />) : pane(`창밖 이웃 ${neighbors.length}명`, "friends", <>
        <p className="mb-3 text-xs text-ink/50">같은 집·영수증에 있던 사람들이 저절로 이웃이 돼요. 자주 본 순 (이름 기준)</p>
        <ul className="space-y-2">{neighbors.map(([n, k], i) => (
          <li key={n} className="flex items-center gap-3 rounded-xl bg-white px-3 py-2 ring-1 ring-ink/10">
            <svg viewBox="0 0 20 18" className="w-9 shrink-0" aria-hidden><polygon points="10,1 19,8 1,8" style={{ fill: colors[(i + 1) % 6] }} /><rect x="3" y="8" width="14" height="9" fill="#fff" stroke="var(--color-ink)" strokeWidth="1" /></svg>
            <span className="min-w-0 flex-1">{n}<span className="block text-xs text-ink/50">같이 간 곳 {k}곳</span></span>
          </li>))}</ul>
        {!neighbors.length && <p className="py-6 text-center text-sm text-ink/40">아직 이웃이 없어요</p>}
      </>)}
      {pane("돼지 저금통 · 송금 정보", "pay", <>
        <Pig className="mx-auto mb-3 w-24" />
        <p className="mb-3 text-xs text-ink/50">적어 두면 📨 정산 요청 글에 "나에게 보내기"가 붙어요 (내가 받을 돈이 있을 때만)</p>
        <label className="block text-sm">카카오페이 송금 링크<input className="mt-1 w-full" placeholder="https://qr.kakaopay.com/…" value={pay} onChange={(e) => setPay(e.target.value)} /></label>
        <p className="mt-1 text-[11px] text-ink/45">카카오페이 앱 → 송금 → 송금코드(QR) → 링크 복사</p>
        <button onClick={() => save({ pay_link: pay.trim() })} className="mt-3 w-full rounded-xl bg-ink py-3 text-paper">저장 {saved && `· ${saved}`}</button>
      </>)}
      {pane("열쇠걸이 · 내 정보", "keys", <>
        <label className="block text-sm">내 기본 이름<input className="mt-1.5 w-full" placeholder={nicknameOf(session)} value={name} onChange={(e) => setName(e.target.value)} /></label>
        <p className="mt-1 text-xs text-ink/50">새 집·영수증을 만들 때 "첫 번째 = 나" 칸에 자동으로 들어가요</p>
        <button onClick={() => save({ home_name: name.trim() })} className="mt-3 w-full rounded-xl bg-ink py-3 text-paper">저장 {saved && `· ${saved}`}</button>
        <p className="mt-6 text-sm text-ink/60">● 카카오 · {nicknameOf(session) || "로그인됨"}</p>
        <p className="mt-1 text-xs text-ink/45">로그아웃은 현관문을 눌러요</p>
      </>)}
    </main>
  );
}
