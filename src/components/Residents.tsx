"use client";
// 3F 입주민: 호실 문(301~304) + 공사 일지(편집이력 한 줄 로그, 원상복구)
import { useState, type ReactNode } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Hist } from "@/lib/types";
import { colorOf, unitOf } from "@/lib/who";
import { when } from "@/lib/when";
import { fmt } from "@/lib/money";
import { Door } from "./House";
import type { Here } from "@/lib/presence";

export type Kind = "신축" | "보수" | "철거";
export const KIND: Record<Hist["op"], Kind> = { INSERT: "신축", UPDATE: "보수", DELETE: "철거" };
export const KIND_STYLE: Record<Kind, string> = { 신축: "bg-m2/30 text-ink", 보수: "bg-m1/25 text-ink", 철거: "bg-m0/20 text-m0" };

const LABEL: Record<string, string> = { day: "일차", pos: "순서", name: "이름", time: "시간", memo: "메모", address: "주소",
  title: "항목", amount: "금액", paid_by: "낸 사람", paid_among: "낸 사람(여럿)", split_among: "나눈 사람", category: "분류", place_id: "장소", text: "내용", currency: "통화" };
const show = (v: unknown) => (v == null || v === "" ? "없음" : Array.isArray(v) ? v.join(", ") : String(v));
const cut = (s: unknown, n = 20) => { const t = String(s ?? ""); return t.length > n ? t.slice(0, n) + "…" : t; };

// starred: 지금 별표돼 있는 장소의 카카오 id → 일정에 들어온 장소가 별표에서 온 것인지 알아본다
export function describe(h: Hist, starred?: Set<string>): string {
  const r = (h.new ?? h.old)!;
  if ((h.tbl as string) === "rooms") { // 호실 바꾸기(0026): old = {a, b, an, bn}
    const o = h.old as { a: number; b: number; an: string; bn: string };
    return `호실 바꾸기: ${o.an} ${301 + o.a}→${301 + o.b}호 · ${o.bn} ${301 + o.b}→${301 + o.a}호`;
  }
  if (h.tbl === "memo_bundles") { // 사랑방 집게: 만들기 · 이름 바꾸기 · 풀기 (표지 바꾸기는 이력에 없음)
    const name = (t: unknown) => (t ? `'${t}'` : "이름 없는");
    if (h.op === "INSERT") return `사랑방 메모를 집게 ${name(r.title)}(으)로 묶기`;
    if (h.op === "DELETE") return `사랑방 집게 ${name(r.title)} 풀기`;
    return h.old!.title !== h.new!.title ? `사랑방 집게 이름 바꾸기 (${name(h.old!.title)} → ${name(h.new!.title)})` : "";
  }
  if (h.tbl === "expenses" && r.category === "정산") // 송금 기록
    return `송금 ${r.paid_by} → ${(r.split_among as string[])[0]} ${Number(r.amount).toLocaleString("ko-KR")}원 ${h.op === "DELETE" ? "기록 취소" : h.op === "INSERT" ? "완료" : "수정"}`;
  if (h.tbl === "places") { // 0일차 = 사랑방 "가고 싶은 곳"
    const o = h.old?.day as number | undefined, n = h.new?.day as number | undefined;
    if (h.op === "INSERT" && n === 0) return `★ '${r.name}' 가고 싶은 곳에 별표`;
    if (h.op === "DELETE" && o === 0) return `★ '${r.name}' 별표 빼기`;
    // 일정에 넣기 = 별표는 두고 n일차에 복사(INSERT). 같은 카카오 장소가 별표돼 있으면 별표에서 온 것
    // 일정 메모(장소 사이 메모): 좌표·장소 id 없는 줄, 글은 name 에
    if (r.lat == null && !r.kakao_id && !r.google_id && (n ?? o)! >= 1) {
      if (h.op === "INSERT") return `일정 메모 '${cut(r.name)}' ${n}일차에 추가`;
      if (h.op === "DELETE") return `일정 메모 '${cut(r.name)}' 삭제`;
    }
    if (h.op === "INSERT" && n! >= 1) return starred?.has(String(r.kakao_id ?? r.google_id)) ? `★ '${r.name}' ${n}일차 일정에 넣기` : `장소 '${r.name}' ${n}일차에 추가`;
  }
  const memoLabel = r.text ? `'${cut(r.text)}'` : ""; // 사진만 있는 메모는 글이 없다
  const what = h.tbl === "places" ? (r.lat == null && !r.kakao_id && !r.google_id ? `일정 메모 '${cut(r.name)}'` : `장소 '${r.name}'`) : h.tbl === "expenses" ? `지출 '${r.title}'` : (r.parent_id ? `사랑방 인덱스 '${cut(r.text)}'` : `사랑방 ${r.photo ? "사진 " : ""}메모 ${memoLabel}`.trimEnd());
  if (h.op === "INSERT") return `${what} ${h.tbl === "memos" ? (r.parent_id ? "붙이기" : "게시") : "추가"}`;
  if (h.op === "DELETE") return `${what} 삭제`;
  const changed = Object.keys(h.new!).filter((k) => JSON.stringify(h.new![k]) !== JSON.stringify(h.old![k]));
  if (changed.includes("pinned")) return `${what} ${h.new!.pinned ? "고정" : "고정 해제"}`;
  const diffs = changed.filter((k) => LABEL[k]).map((k) => k === "pos" ? "순서 변경" : k === "amount" ? `금액 ${fmt(Number(h.old!.amount), String(h.old!.currency ?? "KRW"))} → ${fmt(Number(h.new!.amount), String(h.new!.currency ?? "KRW"))}`
    : `${LABEL[k]} ${show(k === "text" ? cut(h.old![k]) : h.old![k])} → ${show(k === "text" ? cut(h.new![k]) : h.new![k])}`);
  if (!diffs.length) return ""; // 보여 줄 변경이 없는 수정(예: 처음 넣은 사람만 바뀜) → 목록에서 숨김
  return `${what} 수정 (${diffs.join(", ")})`;
}

// 공사 일지 한 줄: ● 14:02  301호 나 [보수] 장소 '…' 시간 수정 (11:30 → 12:00)  원상복구
export function LogRow({ who, members, kind, text, at, onUndo }: {
  who: string; members: string[]; kind: Kind; text: string; at: string; onUndo?: () => void;
}) {
  return (
    <li className="flex items-center gap-x-2 py-2 text-sm">
      <i className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: colorOf(who, members) }} aria-hidden />
      {/* 날짜·시간은 두 줄로 좁게 (오늘이면 시간만). 내용 칸을 넓히려고 */}
      <span className="w-9 shrink-0 text-center text-[11px] leading-tight tabular-nums text-ink/40">
        {at.split(" ").map((x, i) => <span key={i} className="block">{x}</span>)}
      </span>
      <span className="min-w-0 flex-1 break-words">
        <b>{unitOf(who, members)}호 {who}</b>
        <span className={`mx-1.5 rounded px-1.5 py-0.5 text-xs ${KIND_STYLE[kind]}`}>{kind}</span>
        {text}
      </span>
      {onUndo && (
        <button onClick={onUndo} aria-label="원상복구" title="원상복구" className="compact flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink/50 hover:bg-ink/10 hover:text-ink">
          <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M7.5 4 3.5 8l4 4M3.5 8H12a4.5 4.5 0 0 1 0 9H8" /></svg>
        </button>
      )}
    </li>
  );
}

// 공사 일지 묶음: 제목 줄을 누르면 접고 편다 (기본은 접힘. 길어지면 모바일에서 번잡해서)
export function LogBook({ count, children }: { count: number; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(!open)} aria-expanded={open} className="mb-2 flex w-full items-center gap-2 text-left">
        <h2 className="font-title text-lg">공사 일지</h2>
        <span className="text-xs text-ink/50">{count}건</span>
        <span className="ml-auto rounded-full bg-blush/70 px-3 py-1 text-xs">{open ? "접기 ▴" : "펼치기 ▾"}</span>
      </button>
      {open && <ul className="divide-y divide-ink/10 rounded-2xl bg-white px-3 shadow-sm ring-1 ring-ink/5">
        {children}
        {count === 0 && <li className="py-6 text-center text-sm text-ink/40">아직 공사 기록이 없어요</li>}
      </ul>}
    </>
  );
}

// 같은 사람이 같은 장소의 순서(pos)만 10분 안에 연달아 바꾼 기록은 한 줄로 묶는다 (↑↓ 여러 번 → "순서 변경 ×7").
// list 는 최근 것이 위. h = 묶음의 가장 최근 기록(보여 줄 시각), first = 가장 오래된 기록(원상복구 대상)
const onlyPos = (h: Hist) => h.op === "UPDATE" && h.tbl === "places" &&
  Object.keys(h.new!).every((k) => ["pos", "updated_at", "updated_by", "created_by"].includes(k) || JSON.stringify(h.new![k]) === JSON.stringify(h.old![k]));
export function groupMoves(list: Hist[]): { h: Hist; first: Hist; n: number }[] {
  const out: { h: Hist; first: Hist; n: number }[] = [];
  for (const h of list) {
    const g = out.at(-1);
    if (g && onlyPos(h) && onlyPos(g.first) && g.first.row_id === h.row_id && g.first.actor === h.actor
      && Date.parse(g.first.at) - Date.parse(h.at) < 10 * 60e3) { g.first = h; g.n++; continue; }
    out.push({ h, first: h, n: 1 });
  }
  return out;
}

// 호실 문들. 문마다 그 입주민의 신축/보수/철거 횟수
export function Doors({ members, me, kinds, here }: { members: string[]; me: string; kinds: { who: string; kind: Kind }[]; here?: (m: string) => Here }) {
  return (
    <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-3 md:grid-cols-4">
      {members.map((m) => {
        const n = (k: Kind) => kinds.filter((h) => h.who === m && h.kind === k).length;
        return <Door key={m} name={m} members={members} me={me} here={here?.(m)}>
          <span className="mt-1 block text-[11px] leading-tight text-ink/60">신축 {n("신축")} · 보수 {n("보수")} · 철거 {n("철거")}</span>
        </Door>;
      })}
    </div>
  );
}

export default function Residents({ db, hist, nick, reload, members, here, starred }: { db: SupabaseClient; hist: Hist[]; nick: string; reload: () => void; members: string[]; here?: (m: string) => Here; starred?: Set<string> }) {
  const shown = hist.filter((h) => describe(h) !== ""); // 의미 없는 수정 기록은 빼고 보여 준다
  const rows = groupMoves(shown);
  // 원상복구: 묶인 순서 변경이면 묶음의 가장 오래된 기록을 되돌린다 → 옮기기 전 자리로 한 번에
  async function revert(h: Hist, n = 1) {
    if (!confirm(`${unitOf(h.actor, members)}호 ${h.actor}의 [${KIND[h.op]}]${n > 1 ? ` ${n}번` : ""}을 원상복구할까요?`)) return;
    const { error } = await db.rpc("revert_history", { p_id: h.id, p_actor: nick });
    if (error) alert(error.message); else reload();
  }
  return (
    <div className="space-y-5">
      <Doors members={members} me={nick} here={here} kinds={shown.map((h) => ({ who: h.actor, kind: KIND[h.op] }))} />
      <section>
        <LogBook count={rows.length}>
          {rows.map(({ h, first, n }) => <LogRow key={h.id} who={h.actor} members={members} kind={KIND[h.op]}
            text={describe(h, starred) + (n > 1 ? ` ×${n}` : "")} at={when(h.at)} onUndo={h.tbl === "memo_bundles" || (h.tbl as string) === "rooms" ? undefined : () => revert(first, n)} />)}
        </LogBook>
      </section>
    </div>
  );
}
