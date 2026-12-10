"use client";
// 영수증 한 장 (하루 모임 정산). 종이: 머리(이름·날짜·참석자) · 항목(시간·무엇/어디·금액·낸 사람·나눈 사람) · 합계 · 정산(보냈어요) · 고친 기록 · 바코드 · 아래 지그재그.
// 계산은 집 가계부와 같은 settle.ts, 송금 기록도 같은 모양(category "정산" 행: 보낸 사람 paid_by → 받은 사람 split_among[0]).
import type { ReactNode } from "react";
import { settle } from "@/lib/settle";
import { colorOf } from "@/lib/who";
import { won } from "@/lib/money";

export type Item = { id: string; time?: string | null; title: string; kakao_id?: string | null; amount: number; paid_by: string; split_among: string[]; treat?: boolean }; // treat = 쏜 항목(낸 사람 혼자 부담)
export const TREAT = "쏨"; // 쏜 항목은 expenses.category 로 표시 (split_among = [낸 사람]이라 정산에서 저절로 빠진다)
// 주어: 받침 있으면 "이", 없으면 "가" (언니가 · 지민이), "나"·"저"는 "내가"·"제가"
export const subj = (name: string) => {
  if (name === "나" || name === "저") return name === "나" ? "내가" : "제가";
  const c = name.charCodeAt(name.length - 1);
  return name + (c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 ? "이" : "가");
};
export type Sent = { id: string; from: string; to: string; amount: number; at: string };

const Dot = ({ c }: { c: string }) => <i className="inline-block h-2 w-2 shrink-0 rounded-full" style={{ background: c }} />;
const Cut = () => <div className="my-3 border-t-2 border-dashed border-ink/20" aria-hidden />;

// 아래 지그재그 (종이를 뜯은 자국)
function Zigzag() {
  const n = 24, pts = Array.from({ length: n * 2 + 1 }, (_, i) => `${(i * 100) / (n * 2)},${i % 2 ? 10 : 0}`).join(" ");
  return <svg viewBox="0 0 100 10" preserveAspectRatio="none" className="block h-2.5 w-full" aria-hidden><polygon points={`0,0 ${pts} 100,0`} fill="#fff" /></svg>;
}
// 바코드 장식: 영수증 id 글자로 막대 굵기를 정한다
function Barcode({ id }: { id: string }) {
  const bars = [...id.replace(/-/g, "")].slice(0, 28).map((ch) => 1 + (parseInt(ch, 16) % 3));
  return (
    <div className="mt-1 flex flex-col items-center" aria-hidden>
      <div className="flex h-9 items-stretch gap-[2px]">{bars.map((w, i) => <i key={i} className="bg-ink/80" style={{ width: w }} />)}</div>
      <span className="mt-1 text-[10px] tracking-[0.3em] text-ink/40">{id.slice(0, 8).toUpperCase()}</span>
    </div>
  );
}

// onEdit: 항목을 누르면 고치기 · form: "＋ 항목 적기" 자리에 펼칠 입력 칸 · people: 참석자 줄 뒤에 붙일 것(＋ 사람)
// onDetail: 송금 금액을 누르면 세부내용 · onAsk: 정산 요청 보내기
export default function Receipt({ id, name, date, members, items, sent, log = [], onSend, onAdd, onEdit, onDetail, onAsk, form, people, stamp = true }: {
  id: string; name: string; date: string; members: string[]; items: Item[]; sent: Sent[]; log?: ReactNode[];
  onSend?: (t: { from: string; to: string; amount: number }) => void; onAdd?: () => void; onEdit?: (it: Item) => void;
  onDetail?: (t: { from: string; to: string; amount: number }) => void; onAsk?: (left: { from: string; to: string; amount: number }[]) => void;
  form?: ReactNode; people?: ReactNode; stamp?: boolean;
}) {
  const total = items.reduce((a, e) => a + e.amount, 0), treated = items.reduce((a, e) => a + (e.treat ? e.amount : 0), 0);
  const left = settle([...items, ...sent.map((s) => ({ amount: s.amount, paid_by: s.from, split_among: [s.to] }))], members);
  const done = total > 0 && left.length === 0;
  const d = new Date(date + "T00:00:00");
  const sorted = [...items].sort((a, b) => (a.time ?? "99").localeCompare(b.time ?? "99"));
  return (
    <article className="relative mx-auto w-full max-w-sm drop-shadow-[0_3px_6px_rgba(62,59,47,.18)]">
      <div className="rounded-t-sm bg-white px-5 pb-3 pt-5 tabular-nums">
        {/* 머리 */}
        <header className="text-center">
          <p className="font-title text-2xl tracking-[0.25em]">3F RECEIPT</p>
          <p className="text-[11px] tracking-widest text-ink/45">3F 구멍가게 · 하루 정산</p>
          <h2 className="mt-2 text-lg">{name}</h2>
          <p className="text-sm text-ink/55">{`${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()} (${"일월화수목금토"[d.getDay()]})`}</p>
          <p className="mt-2 flex flex-wrap justify-center gap-x-2.5 gap-y-1 text-sm">
            {members.map((m) => <span key={m} className="inline-flex items-center gap-1"><Dot c={colorOf(m, members)} />{m}</span>)}
            {people}
          </p>
        </header>
        <Cut />

        {/* 항목 */}
        <ul className="space-y-2.5">
          {sorted.map((e) => (
            <li key={e.id} className={onEdit ? "-mx-2 cursor-pointer rounded px-2 hover:bg-ink/5" : ""} onClick={onEdit ? () => onEdit(e) : undefined}>
              <div className="flex items-baseline gap-2">
                <span className="w-10 shrink-0 text-xs text-ink/45">{e.time?.slice(0, 5) ?? ""}</span>
                <span className="min-w-0 truncate">{e.kakao_id
                  ? <a href={`https://place.map.kakao.com/${e.kakao_id}`} target="_blank" rel="noreferrer" onClick={(ev) => ev.stopPropagation()} className="underline decoration-ink/25 underline-offset-2">📍{e.title}</a>
                  : e.title}</span>
                <span className="mx-1 min-w-4 flex-1 translate-y-[-3px] border-b-2 border-dotted border-ink/20" aria-hidden />
                <span className="shrink-0">{e.amount.toLocaleString("ko-KR")}</span>
              </div>
              <p className="ml-12 flex items-center gap-1 text-xs text-ink/50">
                <Dot c={colorOf(e.paid_by, members)} />{e.treat ? <span className="text-brick">🎉 {subj(e.paid_by)} 쐈어요</span>
                  : <>{e.paid_by} 냄 · {e.split_among.length === members.length ? `${members.length}명 모두` : e.split_among.join("·")}</>}
              </p>
            </li>))}
        </ul>
        {!items.length && !form && <p className="py-2 text-center text-sm text-ink/40">아직 적은 항목이 없어요</p>}
        {form ?? (onAdd && <button onClick={onAdd} className="mt-3 w-full rounded-lg border-2 border-dashed border-ink/20 py-2 text-sm text-ink/60">＋ 항목 적기</button>)}
        <Cut />

        {/* 합계 */}
        <div className="flex items-baseline justify-between text-lg"><span>합계</span><span>{won(total)}</span></div>
        <p className="text-right text-xs text-ink/45">{items.length}건{treated ? ` · 쏜 것 ${won(treated)}` : ""} · 나눈 것 1인당 약 {won(Math.round((total - treated) / Math.max(1, members.length) / 100) * 100)}</p>
        <Cut />

        {/* 정산 */}
        <p className="mb-1.5 text-sm text-ink/55">정산 {left.length ? `· ${left.length}건 남음` : ""}</p>
        <ul className="space-y-1.5 text-sm">
          {left.map((t) => (
            <li key={t.from + t.to} className="flex items-center gap-2">
              <span className="h-4 w-4 shrink-0 rounded-sm border-2 border-ink/30" aria-hidden />
              <span className="inline-flex min-w-0 flex-1 items-center gap-1"><Dot c={colorOf(t.from, members)} />{t.from} → <Dot c={colorOf(t.to, members)} />{t.to}</span>
              {onDetail ? <button onClick={() => onDetail(t)} title="어떻게 나온 금액인지 보기" className="compact underline decoration-ink/25 underline-offset-2">{t.amount.toLocaleString("ko-KR")}</button>
                : <span>{t.amount.toLocaleString("ko-KR")}</span>}
              {onSend && <button onClick={() => onSend(t)} className="compact rounded-full bg-ink px-2.5 py-1 text-xs text-paper">보냈어요</button>}
            </li>))}
          {sent.map((s) => (
            <li key={s.id} className="flex items-center gap-2 text-ink/45">
              <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-sm bg-ink/70 text-[10px] text-white" aria-hidden>✓</span>
              <span className="min-w-0 flex-1 line-through decoration-ink/30">{s.from} → {s.to}</span>
              <span>{s.amount.toLocaleString("ko-KR")}</span><span className="text-[11px]">{s.at}</span>
            </li>))}
          {!left.length && !sent.length && <li className="text-ink/40">정산할 게 없어요</li>}
        </ul>
        {onAsk && left.length > 0 && <button onClick={() => onAsk(left)} className="mt-2.5 w-full rounded-lg bg-blush py-2 text-sm">📨 정산 요청 보내기</button>}

        {/* 고친 기록 */}
        {log.length > 0 && <details className="mt-3 text-xs text-ink/55">
          <summary className="cursor-pointer">고친 기록 {log.length}건</summary>
          <ul className="mt-1.5 space-y-1 border-l-2 border-ink/10 pl-2">{log.map((l, i) => <li key={i}>{l}</li>)}</ul>
        </details>}
        <Cut />
        <Barcode id={id} />
        <p className="mt-1 text-center text-[11px] text-ink/40">고마워요, 또 만나요!</p>
      </div>
      <Zigzag />
      {/* 정산이 다 끝나면 도장 */}
      {done && stamp && <div className="pointer-events-none absolute right-5 top-24 rotate-[-14deg] rounded-full border-[3px] border-brick px-3 py-2 text-center font-title text-lg leading-tight text-brick opacity-80">정산<br />끝</div>}
    </article>
  );
}
