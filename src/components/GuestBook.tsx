"use client";
// 방명록: 집들이 손님이 남긴 글을 한 권에 모은다 (메모에 붙인 손님 인덱스도 "○○ 메모에"로 같이). 이모지 없이 선 그림.
// 닫힘 = GuestCover(현관 매트 옆 받침대 위 노트), 펼침 = GuestBook(줄 노트 한 쪽에 PER 줄, 옆으로 넘김). onSign 이 있으면 손님 쓰기 칸, onRemove 가 있으면 입주민 지우기.
import { useState } from "react";
import { when } from "@/lib/when";

export type Entry = { id: string; name: string; text: string; at: string; memo?: string | null; memo_id?: string | null }; // memo = 붙인 메모 첫 줄(인덱스였으면)
// 사랑방 손님 인덱스: 메모마다 방명록 중 그 메모에 붙인 것 (guest = 색 없이 점선)
export const guestTabs = (es: Entry[], memoId: string) => es.filter((e) => e.memo_id === memoId).map((e) => ({ id: e.id, text: e.text, by: e.name, at: when(e.at), guest: true as const, ts: e.at }));
const PER = 5;
const NAME = "cc:guest-name"; // 손님 이름은 기기에 기억

const Rings = ({ n = 9 }: { n?: number }) => ( // 스프링
  <div className="absolute inset-x-4 -top-2.5 flex justify-between" aria-hidden>
    {Array.from({ length: n }, (_, i) => <i key={i} className="h-5 w-2.5 rounded-full border-2 border-ink/70 bg-paper" />)}
  </div>);

// 닫힌 방명록: 현관 매트 바로 옆 땅 위에 선 작은 받침대 + 노트 (House 의 Ground side 자리). 누르면 집 아래에 펼친 노트(GuestBook)
export function GuestCover({ count, onOpen }: { count: number; onOpen: () => void }) {
  return (
    <button onClick={onOpen} aria-label={`방명록 ${count}장 펼치기`} title="방명록" className="compact group flex flex-col items-center">
      <span className="relative block h-9 w-12 -rotate-3 rounded-[2px] bg-ink pt-1.5 shadow transition group-hover:-rotate-1">
        <span className="absolute inset-y-0 left-1 w-px bg-paper/25" aria-hidden />
        <span className="mx-auto block w-9 rounded-[1px] bg-paper py-0.5 text-center text-[9px] leading-tight">방명록<span className="block text-ink/55">{count}</span></span>
      </span>
      <span className="block h-1 w-14 rounded-sm bg-[#9a7b5a]" aria-hidden />
      <span className="flex w-10 justify-between" aria-hidden><i className="h-2 w-1 bg-[#7d6146]" /><i className="h-2 w-1 bg-[#7d6146]" /></span>
    </button>);
}

// 펼친 방명록 (open 일 때만). onClose = 덮기
export default function GuestBook({ entries, onSign, onRemove, open = true, onClose }: {
  entries: Entry[]; onSign?: (name: string, text: string) => Promise<string | null>; onRemove?: (e: Entry) => void; open?: boolean; onClose?: () => void;
}) {
  const [page, setPage] = useState(0);
  const [name, setName] = useState(() => { try { return localStorage.getItem(NAME) ?? ""; } catch { return ""; } });
  const [text, setText] = useState(""), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const pages = Math.max(1, Math.ceil(entries.length / PER)), cur = entries.slice(page * PER, page * PER + PER);

  async function sign() {
    if (!name.trim() || !text.trim() || busy) return setErr(!name.trim() ? "이름을 적어 주세요" : "");
    setBusy(true);
    const e = await onSign!(name.trim(), text.trim());
    setBusy(false);
    if (e) return setErr(e);
    try { localStorage.setItem(NAME, name.trim()); } catch {}
    setText(""); setErr(""); setPage(0);
  }

  if (!open) return null;
  return (
    <div className="relative mx-auto mt-3 max-w-sm">
      <Rings />
      <div className="rounded-sm bg-[#fffdf6] px-4 pb-4 pt-6 shadow-md"
        style={{ backgroundImage: "linear-gradient(90deg, transparent 2.1rem, #e8a9a1 2.1rem, #e8a9a1 calc(2.1rem + 1px), transparent calc(2.1rem + 1px)), repeating-linear-gradient(transparent 0 27px, #d9e1ea 27px 28px)" }}>
        <div className="mb-1 flex items-baseline justify-between pl-7"><b className="font-title text-xl">방명록</b>
          {onClose && <button onClick={onClose} className="compact text-xs text-ink/50 underline">덮기</button>}</div>
        {entries.length === 0 && <p className="py-6 pl-7 text-sm text-ink/45">아직 아무도 안 남겼어요{onSign ? ". 첫 줄을 남겨 주세요" : ""}</p>}
        <ul className="pl-7">{cur.map((e) => (
          <li key={e.id} className="border-b border-transparent py-1.5 text-[15px] leading-7">
            {e.memo && <span className="block text-[11px] leading-4 text-ink/45">&lsquo;{e.memo}&rsquo; 메모에</span>}
            <span className="whitespace-pre-wrap break-words">{e.text}</span>
            <span className="flex items-center justify-end gap-2 text-sm text-ink/60">— {e.name} <span className="text-[11px] text-ink/40">{when(e.at)}</span>
              {onRemove && <button onClick={() => onRemove(e)} className="compact text-[11px] text-m0/70 underline">지우기</button>}</span>
          </li>))}</ul>
        {pages > 1 && <div className="mt-1 flex items-center justify-between pl-7 text-xs text-ink/55">
          <button disabled={page === 0} onClick={() => setPage(page - 1)} className="compact underline">← 앞쪽</button>
          <span>{page + 1} / {pages}</span>
          <button disabled={page >= pages - 1} onClick={() => setPage(page + 1)} className="compact underline">뒤쪽 →</button></div>}
        {onSign && <div className="mt-3 space-y-1.5 border-t border-dashed border-ink/20 pl-7 pt-3">
          {/* 밑줄만 있는 칸 (노트에 쓰는 느낌) */}
          <input className="!min-h-0 w-full !rounded-none !border-0 !border-b !border-ink/30 !bg-transparent !px-0 !py-1" maxLength={300} placeholder="한마디 남기기"
            value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) sign(); }} />
          <div className="flex items-center gap-2">
            <span className="text-sm text-ink/55">—</span>
            <input className="!min-h-0 w-28 !rounded-none !border-0 !border-b !border-ink/30 !bg-transparent !px-0 !py-1" maxLength={20} placeholder="이름" value={name} onChange={(e) => setName(e.target.value)} />
            <button onClick={sign} disabled={busy} className="ml-auto rounded-sm bg-ink px-4 py-1.5 text-sm text-paper">{busy ? "적는 중…" : "남기기"}</button></div>
          {err && <p className="text-xs text-m0">{err}</p>}
        </div>}
      </div>
    </div>);
}
