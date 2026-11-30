"use client";
// 4F 사랑방: 공용 메모보드(포스트잇). 고정하면 맨 위로. 철거해도 공사 일지에서 원상복구.
import { useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Memo } from "@/lib/types";
import { Who, colorOf } from "@/lib/who";
import { when } from "@/lib/when";

// replies: 메모 아래에 붙인 인덱스 스티커(댓글). 같은 memos 테이블에 parent_id 로 저장 (0006)
export type Tab = { id: string | number; text: string; by: string; at: string };
export type Note = { id: string | number; text: string; by: string; pinned: boolean; at: string; replies?: Tab[] };

// id 로 기울기를 고정 (새로고침해도 같은 각도)
const tilt = (id: string | number) => { let h = 0; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) | 0; return ((Math.abs(h) % 5) - 2) * 0.9; };

// 메모 속 주소에 링크 걸기: http(s)://… 또는 www.… . 문장 끝 마침표·괄호는 링크에서 뺀다
const URL_RE = /((?:https?:\/\/|www\.)[^\s<]+)/g;
export function Linkify({ text }: { text: string }) {
  return <>{text.split(URL_RE).map((part, i) => {
    if (i % 2 === 0) return part; // split 의 홀수 칸이 매치된 주소
    const tail = part.match(/[.,!?)\]}'"]+$/)?.[0] ?? "";
    const url = tail ? part.slice(0, -tail.length) : part;
    return <span key={i}><a href={url.startsWith("www.") ? `https://${url}` : url} target="_blank" rel="noopener noreferrer"
      className="break-all text-brick underline underline-offset-2">{url}</a>{tail}</span>;
  })}</>;
}

export function MemoBoard({ notes, members, onPost, onPin, onRemove, onReply, onRemoveReply, err }: {
  notes: Note[]; members: string[]; onPost: (text: string) => Promise<boolean> | boolean;
  onPin: (n: Note) => void; onRemove: (n: Note) => void; err?: string;
  onReply?: (n: Note, text: string) => Promise<boolean> | boolean; onRemoveReply?: (t: Tab) => void;
}) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  async function post() {
    const t = text.trim(); if (!t || busy) return;
    setBusy(true);
    if (await onPost(t)) setText("");
    setBusy(false);
  }
  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <textarea className="min-w-0 flex-1 resize-none" rows={2} maxLength={1000} placeholder="다 같이 볼 메모를 붙여요 (공지, 준비물, 먹고 싶은 것…)"
          value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && (e.metaKey || e.ctrlKey) && post()} />
        <button onClick={post} disabled={busy || !text.trim()} className="rounded-lg bg-ink px-4 text-white">붙이기</button></div>
      {err && <p className="text-sm text-m0">{err}</p>}
      <ul className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-3 md:grid-cols-3">
        {[...notes].sort((a, b) => +b.pinned - +a.pinned).map((n) => (
          <li key={n.id} className="flex flex-col" style={{ transform: `rotate(${tilt(n.id)}deg)` }}>
            <div className="relative flex min-h-32 flex-1 flex-col rounded-sm p-3 pt-5 text-sm shadow-md"
              style={{ background: `color-mix(in srgb, ${colorOf(n.by, members)} 28%, #fffaf6)` }}>
              <button onClick={() => onPin(n)} aria-label={n.pinned ? "고정 해제" : "맨 위에 고정"} aria-pressed={n.pinned}
                className={`absolute -top-2 left-1/2 -translate-x-1/2 text-lg ${n.pinned ? "" : "opacity-30 hover:opacity-80"}`}>📌</button>
              <p className="flex-1 whitespace-pre-wrap break-words"><Linkify text={n.text} /></p>
              <div className="mt-2 flex items-end justify-between gap-1 text-xs text-ink/60">
                <span className="min-w-0"><Who name={n.by} members={members} /><br />{n.at}</span>
                <button onClick={() => onRemove(n)} className="shrink-0 text-m0 underline">철거</button></div>
            </div>
            {onReply && <Tabs note={n} members={members} onReply={onReply} onRemove={onRemoveReply} />}
          </li>))}
        {notes.length === 0 && <p className="col-span-full py-6 text-center text-sm text-ink/40">비어 있어요. 첫 메모를 붙여 보세요</p>}
      </ul>
    </div>
  );
}

// 메모 아래 인덱스 스티커들: 왼쪽 끝이 쓴 사람 색인 작고 길쭉한 띠. 맨 아래 "+ 인덱스"로 붙인다
function Tabs({ note, members, onReply, onRemove }: {
  note: Note; members: string[]; onReply: (n: Note, text: string) => Promise<boolean> | boolean; onRemove?: (t: Tab) => void;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  async function send() {
    const t = text.trim(); if (!t) return;
    if (await onReply(note, t)) { setText(""); setOpen(false); }
  }
  return (
    <div className="mt-1 flex flex-col items-start gap-1 pl-2">
      {(note.replies ?? []).map((t, i) => (
        <div key={t.id} title={`${t.by} · ${t.at}`} className={`flex max-w-[92%] items-stretch text-xs shadow-sm ${i % 2 ? "ml-2" : ""}`}>
          <i className="w-1.5 shrink-0 rounded-l-sm" style={{ background: colorOf(t.by, members) }} aria-hidden />
          <span className="min-w-0 break-words px-2 py-1" style={{ background: `color-mix(in srgb, ${colorOf(t.by, members)} 18%, #fffaf6)` }}>
            <span className="mr-1 text-[10px] text-ink/50">{t.by}</span><Linkify text={t.text} />
          </span>
          {onRemove && <button onClick={() => onRemove(t)} aria-label="인덱스 떼기" className="compact w-6 shrink-0 bg-white/60 text-ink/35 hover:text-m0">×</button>}
        </div>))}
      {open ? (
        <div className="flex w-[92%] items-stretch text-xs shadow-sm">
          <input autoFocus maxLength={60} placeholder="짧게 한마디" value={text} onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") send(); if (e.key === "Escape") setOpen(false); }}
            className="!min-h-0 min-w-0 flex-1 !rounded-none !rounded-l-sm !px-2 !py-1" />
          <button onClick={send} disabled={!text.trim()} className="compact shrink-0 rounded-r-sm bg-ink px-2 text-paper">붙이기</button>
        </div>
      ) : (
        <button onClick={() => setOpen(true)} className="compact rounded-sm border border-dashed border-ink/25 px-2 py-0.5 text-[11px] text-ink/45 hover:text-ink">+ 인덱스</button>
      )}
    </div>
  );
}

export default function Lounge({ db, tripId, memos, nick, members, reload }: {
  db: SupabaseClient; tripId: string; memos: Memo[]; nick: string; members: string[]; reload: () => void;
}) {
  const [err, setErr] = useState("");
  const done = (error: { message: string } | null) => { setErr(error?.message ?? ""); if (!error) reload(); return !error; };
  // 인덱스(댓글) = parent_id 가 있는 메모. 원래 메모가 철거되면 인덱스는 숨는다 (원상복구하면 다시 보임)
  const tabsOf = (id: string): Tab[] => memos.filter((m) => m.parent_id === id)
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map((m) => ({ id: m.id, text: m.text, by: m.created_by, at: when(m.created_at) }));
  const notes: Note[] = memos.filter((m) => !m.parent_id)
    .map((m) => ({ id: m.id, text: m.text, by: m.created_by, pinned: m.pinned, at: when(m.created_at), replies: tabsOf(m.id) }));
  return (
    <MemoBoard notes={notes} members={members} err={err}
      onReply={async (n, text) => done((await db.from("memos").insert({ trip_id: tripId, text, created_by: nick, updated_by: nick, parent_id: n.id })).error)}
      onRemoveReply={async (t) => {
        if (!confirm(`'${t.text}' 인덱스를 뗄까요? (공사 일지에서 원상복구할 수 있어요)`)) return;
        done((await db.rpc("remove_row", { p_tbl: "memos", p_id: t.id, p_actor: nick })).error);
      }}
      onPost={async (text) => done((await db.from("memos").insert({ trip_id: tripId, text, created_by: nick, updated_by: nick })).error)}
      onPin={async (n) => done((await db.from("memos").update({ pinned: !n.pinned, updated_by: nick }).eq("id", n.id)).error)}
      onRemove={async (n) => {
        if (!confirm("이 메모를 철거할까요? (공사 일지에서 원상복구할 수 있어요)")) return;
        done((await db.rpc("remove_row", { p_tbl: "memos", p_id: n.id, p_actor: nick })).error);
      }} />
  );
}
