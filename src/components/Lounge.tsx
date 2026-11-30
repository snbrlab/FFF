"use client";
// 4F 사랑방: 공용 메모보드(포스트잇). 고정하면 맨 위로. 철거해도 공사 일지에서 원상복구.
import { useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Memo } from "@/lib/types";
import { Who, colorOf } from "@/lib/who";
import { when } from "@/lib/when";

export type Note = { id: string | number; text: string; by: string; pinned: boolean; at: string };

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

export function MemoBoard({ notes, members, onPost, onPin, onRemove, err }: {
  notes: Note[]; members: string[]; onPost: (text: string) => Promise<boolean> | boolean;
  onPin: (n: Note) => void; onRemove: (n: Note) => void; err?: string;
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
          <li key={n.id} className="relative flex min-h-32 flex-col rounded-sm p-3 pt-5 text-sm shadow-md"
            style={{ background: `color-mix(in srgb, ${colorOf(n.by, members)} 28%, #fffaf6)`, transform: `rotate(${tilt(n.id)}deg)` }}>
            <button onClick={() => onPin(n)} aria-label={n.pinned ? "고정 해제" : "맨 위에 고정"} aria-pressed={n.pinned}
              className={`absolute -top-2 left-1/2 -translate-x-1/2 text-lg ${n.pinned ? "" : "opacity-30 hover:opacity-80"}`}>📌</button>
            <p className="flex-1 whitespace-pre-wrap break-words"><Linkify text={n.text} /></p>
            <div className="mt-2 flex items-end justify-between gap-1 text-xs text-ink/60">
              <span className="min-w-0"><Who name={n.by} members={members} /><br />{n.at}</span>
              <button onClick={() => onRemove(n)} className="shrink-0 text-m0 underline">철거</button></div>
          </li>))}
        {notes.length === 0 && <p className="col-span-full py-6 text-center text-sm text-ink/40">비어 있어요. 첫 메모를 붙여 보세요</p>}
      </ul>
    </div>
  );
}

export default function Lounge({ db, tripId, memos, nick, members, reload }: {
  db: SupabaseClient; tripId: string; memos: Memo[]; nick: string; members: string[]; reload: () => void;
}) {
  const [err, setErr] = useState("");
  const done = (error: { message: string } | null) => { setErr(error?.message ?? ""); if (!error) reload(); return !error; };
  const notes: Note[] = memos.map((m) => ({ id: m.id, text: m.text, by: m.created_by, pinned: m.pinned, at: when(m.created_at) }));
  return (
    <MemoBoard notes={notes} members={members} err={err}
      onPost={async (text) => done((await db.from("memos").insert({ trip_id: tripId, text, created_by: nick, updated_by: nick })).error)}
      onPin={async (n) => done((await db.from("memos").update({ pinned: !n.pinned, updated_by: nick }).eq("id", n.id)).error)}
      onRemove={async (n) => {
        if (!confirm("이 메모를 철거할까요? (공사 일지에서 원상복구할 수 있어요)")) return;
        done((await db.rpc("remove_row", { p_tbl: "memos", p_id: n.id, p_actor: nick })).error);
      }} />
  );
}
