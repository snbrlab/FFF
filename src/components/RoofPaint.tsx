"use client";
// 국내 집 지붕 꾸미기: 색 + 무늬(단색·땡땡이·줄무늬·체크). bobyak 돗자리 꾸미기와 같은 방식(무늬 버튼 줄 + 색 견본).
// 내 계정 정보 user_metadata.roofs = { [집 id]: { c: 색, p: 무늬 } } — 나만 보는 꾸미기(동네·장식장), DB 변경 없음.
import { useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { authClient } from "@/lib/supabase";

export type Pat = "solid" | "dots" | "stripe" | "check";
export type Paint = { c: string; p: Pat };
export type Roofs = Record<string, Paint>;
export const PALETTE = ["#C05F58", "#6A7F9C", "#9C9A6B", "#D4A24C", "#A7798F", "#5F8F86", "#E59AA8", "#3E5A7A"];
const PATS: [Pat, string][] = [["solid", "단색"], ["dots", "⚪ 땡땡이"], ["stripe", "줄무늬"], ["check", "체크"]];

export const roofsOf = (s: Session | null) => ((s?.user.user_metadata ?? {}) as { roofs?: Roofs }).roofs ?? {};
export const saveRoofs = (roofs: Roofs) => authClient().auth.updateUser({ data: { roofs } });

// svg <defs> 안에 넣을 무늬. fill 은 url(#id) (단색이면 색 그대로)
export function PaintDef({ id, paint }: { id: string; paint: Paint }) {
  const { c, p } = paint, w = "#fff";
  if (p === "solid") return null;
  return (
    <pattern id={id} width="10" height="10" patternUnits="userSpaceOnUse" patternTransform={p === "stripe" ? "rotate(35)" : undefined}>
      <rect width="10" height="10" fill={c} />
      {p === "dots" && <><circle cx="2.5" cy="2.5" r="1.6" fill={w} opacity=".7" /><circle cx="7.5" cy="7.5" r="1.6" fill={w} opacity=".7" /></>}
      {p === "stripe" && <rect width="4" height="10" fill={w} opacity=".45" />}
      {p === "check" && <><rect width="5" height="10" fill={w} opacity=".3" /><rect width="10" height="5" fill={w} opacity=".3" /></>}
    </pattern>);
}
export const paintFill = (id: string, paint: Paint) => (paint.p === "solid" ? paint.c : `url(#${id})`);

// 꾸미기 판 내용: 미리보기 지붕 + 무늬 버튼 + 색 견본. 바꾸면 바로 저장(onChange)
export function RoofPicker({ paint, onChange }: { paint: Paint; onChange: (p: Paint) => void }) {
  const [cur, setCur] = useState(paint);
  const set = (p: Paint) => { setCur(p); onChange(p); };
  return (
    <div>
      <svg viewBox="0 0 120 60" className="mx-auto mb-4 w-40" aria-hidden>
        <defs><PaintDef id="roof-preview" paint={cur} /></defs>
        <polygon points="60,6 116,50 4,50" fill={paintFill("roof-preview", cur)} stroke="var(--color-ink)" strokeWidth="2" strokeLinejoin="round" />
      </svg>
      <div className="mb-3 grid grid-cols-4 gap-1.5">{PATS.map(([p, label]) => (
        <button key={p} onClick={() => set({ ...cur, p })} aria-pressed={cur.p === p}
          className={`compact rounded-xl px-1 py-2 text-sm ring-2 ${cur.p === p ? "bg-blush ring-brick" : "bg-white ring-ink/10"}`}>{label}</button>))}</div>
      <div className="flex flex-wrap justify-center gap-2">{PALETTE.map((c) => (
        <button key={c} onClick={() => set({ ...cur, c })} aria-label={`색 ${c}`} aria-pressed={cur.c === c}
          className={`compact h-9 w-9 rounded-full ${cur.c === c ? "ring-2 ring-ink ring-offset-2" : ""}`} style={{ background: c }} />))}</div>
      <p className="mt-3 text-center text-xs text-ink/45">나만 보는 꾸미기예요 (동네·장식장)</p>
    </div>);
}
