"use client";
// 4F 사랑방: 공용 메모보드(포스트잇). 고정하면 맨 위로. 철거해도 공사 일지에서 원상복구.
// 사진: 메모당 1장(0012). 고르면 폰에서 바로 줄여 미리 보여 주고, 붙일 때 올린다. 포스트잇엔 썸네일, 누르면 큰 사진.
// 집게 묶음(0013): 묶을지는 사용자가 정한다 — ① "메모 묶기"로 골라 묶기 ② 사진 여러 장을 한 번에 붙일 때 "한 집게로 묶기".
//   보드에는 표지 한 장 + 뒤에 겹친 장 + 집게(이름·장수)만 보이고, 누르면 아래에서 판이 올라와 옆으로 넘겨 본다.
import { guestTabs, type Entry } from "./GuestBook";
import { useEffect, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Bundle, Memo } from "@/lib/types";
import { Who, colorOf } from "@/lib/who";
import { when } from "@/lib/when";
import { photoUrl, shrink, uploadPhoto } from "@/lib/photo";

// replies: 메모 아래에 붙인 인덱스 스티커(댓글). 같은 memos 테이블에 parent_id 로 저장 (0006)
export type Tab = { id: string | number; text: string; by: string; at: string; guest?: boolean }; // guest = 집들이 손님 인덱스(방명록 표, 색 없이 점선)
export type Note = { id: string | number; text: string; by: string; pinned: boolean; at: string; replies?: Tab[]; photo?: string | null };
export type Stack = { id: string; title: string | null; notes: Note[] }; // notes[0] = 표지
export type Picked = { big: Blob; thumb: Blob; preview: string };
export type Upload = { picked: Picked; caption: string };
export type Bundling = {
  onBundle: (ids: (string | number)[], title: string) => Promise<boolean>;
  onAddTo: (s: Stack, ids: (string | number)[]) => Promise<boolean>; // 고른 낱장을 기존 집게에 끼우기
  onUnbundle: (s: Stack) => void; onLeave: (n: Note) => void;
  onCover: (s: Stack, n: Note) => void; onRename: (s: Stack, title: string) => void;
};

const MAX_BATCH = 10; // 한 번에 고를 수 있는 사진 수

// 긴 메모는 6줄까지만 보이고 "더 보기"로 펼친다
const isLong = (t: string) => t.length > 110 || t.split("\n").length > 6;

// id 로 기울기를 고정 (새로고침해도 같은 각도)
const tilt = (id: string | number) => { let h = 0; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) | 0; return ((Math.abs(h) % 5) - 2) * 0.9; };
const paper = (by: string, members: string[]) => `color-mix(in srgb, ${colorOf(by, members)} 28%, #fffaf6)`;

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

type Acts = { // onPin·onRemove 가 없으면 구경 모드(집들이): 고정 표시만, 철거 없음
  onPin?: (n: Note) => void; onRemove?: (n: Note) => void; onPhoto: (base: string) => void;
  onReply?: (n: Note, text: string) => Promise<boolean> | boolean; onRemoveReply?: (t: Tab) => void;
};

// 포스트잇 한 장 (보드와 집게 판이 같이 쓴다). select 가 있으면 고르기 모드: 누르면 골라지고 안의 버튼은 잠긴다
function Postit({ n, members, acts, select }: { n: Note; members: string[]; acts: Acts; select?: { on: boolean; toggle: () => void } }) {
  const [wide, setWide] = useState(false);
  const body = (
    <div className={`relative flex min-h-32 flex-col rounded-sm p-3 pt-5 text-sm shadow-md ${select?.on ? "ring-4 ring-brick" : ""}`}
      style={{ background: paper(n.by, members) }}>
      {select
        ? <span className={`absolute -top-2 left-1/2 flex h-6 w-6 -translate-x-1/2 items-center justify-center rounded-full border-2 border-ink text-xs ${select.on ? "bg-brick text-white" : "bg-white"}`} aria-hidden>{select.on ? "✓" : ""}</span>
        : !acts.onPin ? (n.pinned && <span className="absolute -top-2 left-1/2 -translate-x-1/2 text-lg" aria-label="고정">📌</span>)
        : <button onClick={() => acts.onPin!(n)} aria-label={n.pinned ? "고정 해제" : "맨 위에 고정"} aria-pressed={n.pinned}
            className={`absolute -top-2 left-1/2 -translate-x-1/2 text-lg ${n.pinned ? "" : "opacity-30 hover:opacity-80"}`}>📌</button>}
      {n.photo && <Polaroid base={n.photo} onOpen={() => acts.onPhoto(n.photo!)} tilt={-tilt(n.id) * 1.5} />}
      {n.text && <p className={`flex-1 whitespace-pre-wrap break-words ${isLong(n.text) && !wide ? "line-clamp-6" : ""}`}><Linkify text={n.text} /></p>}
      {isLong(n.text) && <button onClick={() => setWide(!wide)} className="compact mt-1 self-start text-xs text-ink/50 underline">{wide ? "접기" : "더 보기"}</button>}
      {!!n.replies?.length && <Flags tabs={n.replies} members={members} onRemove={select ? undefined : acts.onRemoveReply} />}
      <div className="mt-2 flex items-end justify-between gap-1 text-xs text-ink/60">
        <span className="min-w-0"><Who name={n.by} members={members} /><br />{n.at}</span>
        {!select && acts.onRemove && <button onClick={() => acts.onRemove!(n)} className="shrink-0 text-m0 underline">철거</button>}</div>
    </div>
  );
  if (select) return (
    <button type="button" onClick={select.toggle} aria-pressed={select.on} aria-label={`${n.text || "사진 메모"} 고르기`} className="block w-full text-left">
      <div className="pointer-events-none">{body}</div>
    </button>
  );
  return <div className="flex flex-col">{body}{acts.onReply && <Tabs note={n} onReply={acts.onReply} />}</div>;
}

// 보드 위 집게 묶음: 표지 한 장 + 뒤에 겹친 장 + 집게(이름 · 장수). 누르면 펼친다
function StackCard({ s, members, onOpen }: { s: Stack; members: string[]; onOpen: () => void }) {
  const [cover, second, third] = s.notes;
  return (
    <button onClick={onOpen} aria-label={`집게 ${s.title ?? ""} ${s.notes.length}장 펼치기`} className="relative mt-2 block w-full text-left">
      {third && <i className="absolute inset-0 translate-x-3 translate-y-2.5 rotate-[4deg] rounded-sm shadow" style={{ background: paper(third.by, members) }} aria-hidden />}
      <i className="absolute inset-0 translate-x-1.5 translate-y-1 rotate-2 rounded-sm shadow" style={{ background: paper(second.by, members) }} aria-hidden />
      <div className="relative flex min-h-32 flex-col rounded-sm p-3 pt-6 text-sm shadow-md" style={{ background: paper(cover.by, members) }}>
        {cover.photo && (
          <span className="mb-2 block bg-white p-1 pb-3 shadow">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photoUrl(cover.photo, true)} alt="" loading="lazy" decoding="async" className="aspect-[4/3] w-full object-cover" />
          </span>)}
        {cover.text && <p className="line-clamp-4 whitespace-pre-wrap break-words">{cover.text}</p>}
        <span className="mt-2 text-xs text-ink/60"><Who name={cover.by} members={members} /></span>
      </div>
      {/* 집게 */}
      <span className="absolute -top-3 left-1/2 flex max-w-[90%] -translate-x-1/2 items-center gap-1 rounded-md bg-ink px-2 py-1 text-[11px] text-paper shadow">
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden>
          <path d="M3 9h10v4H3z" /><path d="M5 9 4 3m7 6 1-6" /></svg>
        <span className="truncate">{s.title ? `${s.title} · ` : ""}{s.notes.length}장</span>
      </span>
    </button>
  );
}

// 펼친 집게: 아래에서 올라오는 판, 옆으로 넘겨 보기. 표지 바꾸기 · 한 장 빼기 · 이름 · 집게 풀기
function StackSheet({ s, members, acts, bundling, onClose }: { s: Stack; members: string[]; acts: Acts; bundling?: Bundling; onClose: () => void }) { // bundling 없음 = 구경
  const [title, setTitle] = useState(s.title ?? "");
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", k);
    const prev = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", k); document.body.style.overflow = prev; };
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={`집게 ${s.title ?? ""}`}>
      <button className="absolute inset-0 h-full w-full cursor-default bg-ink/40" aria-label="닫기" tabIndex={-1} onClick={onClose} />
      <div className="sheet-up absolute inset-x-0 bottom-0 mx-auto max-h-[88dvh] max-w-2xl overflow-y-auto rounded-t-2xl bg-paper px-4 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] pt-2 shadow-2xl">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-ink/20" aria-hidden />
        <div className="mb-2 flex items-center gap-2">
          {bundling ? <input className="min-w-0 flex-1" maxLength={20} placeholder="집게 이름 (선택)" aria-label="집게 이름" value={title} onChange={(e) => setTitle(e.target.value)} />
            : <b className="min-w-0 flex-1">{s.title ?? "집게"}</b>}
          {bundling && title.trim() !== (s.title ?? "") && <button onClick={() => bundling.onRename(s, title.trim())} className="shrink-0 rounded-lg bg-ink px-3 text-xs text-paper">이름 저장</button>}
          <button onClick={onClose} aria-label="닫기" className="compact flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink/50 hover:bg-ink/10">✕</button>
        </div>
        <p className="mb-3 flex text-xs text-ink/50"><span className="flex-1">{s.notes.length}장 · 옆으로 넘겨 보세요</span>
          {bundling && <button onClick={() => bundling.onUnbundle(s)} className="underline">집게 풀기</button>}</p>
        <ul className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-3 pt-3">
          {s.notes.map((n, i) => (
            <li key={n.id} className="w-[78%] max-w-xs shrink-0 snap-center">
              <Postit n={n} members={members} acts={acts} />
              {bundling && <div className="mt-2 flex gap-3 text-xs text-ink/60">
                {i === 0 ? <span>표지</span> : <button onClick={() => bundling.onCover(s, n)} className="underline">맨 앞으로</button>}
                <button onClick={() => bundling.onLeave(n)} className="underline">묶음에서 빼기</button>
              </div>}
            </li>))}
        </ul>
      </div>
    </div>
  );
}

export function MemoBoard({ notes, stacks = [], members, onPost, onPin, onRemove, onReply, onRemoveReply, err, photos = false, bundling }: {
  notes: Note[]; stacks?: Stack[]; members: string[]; photos?: boolean; bundling?: Bundling; err?: string;
  onPost?: (text: string, uploads?: Upload[], bundle?: { title: string } | null) => Promise<boolean> | boolean; // 없으면 구경 모드: 붙이기 칸 없음
  onPin?: (n: Note) => void; onRemove?: (n: Note) => void;
  onReply?: (n: Note, text: string) => Promise<boolean> | boolean; onRemoveReply?: (t: Tab) => void;
}) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [shrinking, setShrinking] = useState(0);
  const [pickErr, setPickErr] = useState("");
  const [together, setTogether] = useState(true); // 여러 장이면 한 집게로 묶기(기본)
  const [newTitle, setNewTitle] = useState("");
  const [view, setView] = useState<string | null>(null); // 크게 보는 사진(경로)
  const [selecting, setSelecting] = useState(false);
  const [sel, setSel] = useState<(string | number)[]>([]);
  const [selTitle, setSelTitle] = useState("");
  const [openStack, setOpenStack] = useState<string | null>(null);
  const acts: Acts = { onPin, onRemove, onReply, onRemoveReply, onPhoto: setView };

  // 사진 고르기: 한 장씩 줄여서 미리보기에 쌓는다 (한 번에 최대 10장)
  async function pick(files: FileList | null) {
    const list = [...(files ?? [])].slice(0, MAX_BATCH - uploads.length);
    if (!list.length) return;
    setPickErr(""); setShrinking(list.length);
    for (const f of list) {
      try { const r = await shrink(f); setUploads((u) => [...u, { picked: { ...r, preview: URL.createObjectURL(r.thumb) }, caption: "" }]); }
      catch (e) { setPickErr((e as Error).message); }
      setShrinking((x) => x - 1);
    }
    if ((files?.length ?? 0) > list.length) setPickErr(`사진은 한 번에 ${MAX_BATCH}장까지예요`);
  }
  const dropUpload = (i: number) => setUploads((u) => { URL.revokeObjectURL(u[i].picked.preview); return u.filter((_, j) => j !== i); });
  async function post() {
    const t = text.trim(); if ((!t && !uploads.length) || busy) return;
    setBusy(true);
    if (await onPost!(t, uploads, uploads.length > 1 && together ? { title: newTitle.trim() } : null)) {
      setText(""); setNewTitle(""); uploads.forEach((u) => URL.revokeObjectURL(u.picked.preview)); setUploads([]);
    }
    setBusy(false);
  }
  async function bundleSelected() {
    if (!bundling || sel.length < 2) return;
    if (await bundling.onBundle(sel, selTitle.trim())) { setSelecting(false); setSel([]); setSelTitle(""); }
  }
  async function addTo(s: Stack) {
    if (!bundling || !sel.length) return;
    if (await bundling.onAddTo(s, sel)) { setSelecting(false); setSel([]); setSelTitle(""); }
  }

  // 보드에 놓을 것: 낱장 + 집게. 고정된 것(집게는 한 장이라도 고정이면) 먼저, 그다음 최신순
  const stackOf = new Map<string | number, Stack>();
  for (const s of stacks) for (const n of s.notes) stackOf.set(n.id, s);
  const seen = new Set<string>();
  const items: ({ kind: "note"; n: Note } | { kind: "stack"; s: Stack })[] = [];
  for (const n of notes) {
    const s = stackOf.get(n.id);
    if (!s) items.push({ kind: "note", n });
    else if (!seen.has(s.id)) { seen.add(s.id); items.push({ kind: "stack", s }); }
  }
  const pinned = (x: (typeof items)[number]) => (x.kind === "note" ? x.n.pinned : x.s.notes.some((n) => n.pinned));
  const sorted = items.map((x, i) => ({ x, i })).sort((a, b) => +pinned(b.x) - +pinned(a.x) || a.i - b.i).map(({ x }) => x);
  const singles = items.filter((x) => x.kind === "note").length;
  const open = stacks.find((s) => s.id === openStack);

  // 꾹 눌러 겹치기: 낱장을 0.45초 누르고 있으면 들려서 손가락을 따라온다 → 다른 낱장 위에 놓으면 둘을 새 집게로(놓은 자리 메모가 표지),
  // 집게 위에 놓으면 그 집게에 끼운다. 들리기 전에 움직이면(스크롤) 취소.
  // 아이폰: 스크롤 여부를 첫 touchmove 에서 정하므로 보드에 처음부터 non-passive touchmove 를 달아 두고, 들린 동안만 막는다(터치는 터치 이벤트, 마우스는 포인터 이벤트)
  const [lift, setLift] = useState<{ n: Note; x: number; y: number } | null>(null);
  const [over, setOver] = useState<string | null>(null); // 놓을 자리 "n:<id>" | "s:<id>"
  const liftRef = useRef<{ n: Note; x: number; y: number } | null>(null), overRef = useRef<string | null>(null);
  const press = useRef<{ x: number; y: number; t: number } | null>(null);
  const board = useRef<HTMLUListElement>(null);
  const live = useRef({ notes, stacks, bundling, selecting }); live.current = { notes, stacks, bundling, selecting };
  const cancelPress = () => { if (press.current) { clearTimeout(press.current.t); press.current = null; } };
  const startPress = (x: number, y: number, n: Note) => {
    if (!live.current.bundling || live.current.selecting) return;
    cancelPress();
    press.current = { x, y, t: window.setTimeout(() => { press.current = null; liftRef.current = { n, x, y }; setLift(liftRef.current); navigator.vibrate?.(15); }, 450) };
  };
  // 움직임: 들리기 전이면 8px 넘으면 취소(스크롤), 들렸으면 따라가고 놓을 자리 표시 → true(=스크롤 막기)
  const moveTo = (x: number, y: number) => {
    const p = press.current;
    if (p) { if (Math.hypot(x - p.x, y - p.y) > 8) cancelPress(); return false; }
    if (!liftRef.current) return false;
    liftRef.current = { ...liftRef.current, x, y }; setLift(liftRef.current);
    const o = (document.elementFromPoint(x, y)?.closest("[data-drop]") as HTMLElement | null)?.dataset.drop ?? null;
    overRef.current = o; setOver(o);
    return true;
  };
  const finish = (drop: boolean) => {
    cancelPress();
    const l = liftRef.current, tgt = overRef.current, b = live.current.bundling;
    liftRef.current = null; overRef.current = null; setLift(null); setOver(null);
    if (!drop || !l || !tgt || !b) return;
    const id = tgt.slice(2);
    if (tgt[0] === "n" && id !== String(l.n.id)) b.onBundle([id, l.n.id], "");
    if (tgt[0] === "s") { const st = live.current.stacks.find((x) => x.id === id); if (st) b.onAddTo(st, [l.n.id]); }
  };
  useEffect(() => {
    const el = board.current; if (!el) return;
    const noteAt = (t: EventTarget | null) => { const id = ((t as Element | null)?.closest?.("[data-drop^='n:']") as HTMLElement | null)?.dataset.drop?.slice(2); return live.current.notes.find((n) => String(n.id) === id); };
    const ts = (e: TouchEvent) => { const n = noteAt(e.target); if (n && e.touches.length === 1) startPress(e.touches[0].clientX, e.touches[0].clientY, n); };
    const tm = (e: TouchEvent) => { if (moveTo(e.touches[0].clientX, e.touches[0].clientY)) e.preventDefault(); };
    const te = () => finish(true), tc = () => finish(false);
    const pd = (e: PointerEvent) => { if (e.pointerType === "touch" || e.button > 0) return; const n = noteAt(e.target); if (n) startPress(e.clientX, e.clientY, n); };
    const pm = (e: PointerEvent) => { if (e.pointerType !== "touch") moveTo(e.clientX, e.clientY); };
    const pu = (e: PointerEvent) => { if (e.pointerType !== "touch") finish(true); };
    el.addEventListener("touchstart", ts, { passive: true }); el.addEventListener("touchmove", tm, { passive: false });
    el.addEventListener("touchend", te); el.addEventListener("touchcancel", tc); el.addEventListener("pointerdown", pd);
    window.addEventListener("pointermove", pm); window.addEventListener("pointerup", pu);
    return () => {
      el.removeEventListener("touchstart", ts); el.removeEventListener("touchmove", tm); el.removeEventListener("touchend", te); el.removeEventListener("touchcancel", tc); el.removeEventListener("pointerdown", pd);
      window.removeEventListener("pointermove", pm); window.removeEventListener("pointerup", pu);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const dropRing = (key: string) => (over === key ? "rounded-sm ring-4 ring-brick ring-offset-2" : "");

  return (
    <div className="space-y-4">
      {onPost && <div className="flex gap-2">
        <textarea className="min-w-0 flex-1 resize-none" rows={2} maxLength={1000}
          placeholder={uploads.length > 1 ? "첫 장에 쓸 글 (선택)" : "다 같이 볼 메모를 붙여요 (공지, 준비물, 먹고 싶은 것…)"}
          value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && (e.metaKey || e.ctrlKey) && post()} />
        {photos && (
          <label className="flex w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-blush text-lg hover:bg-blush/70" title="사진 붙이기 (메모당 1장, 여러 장 고르면 한 장씩)" aria-label="사진 붙이기">
            <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => { pick(e.target.files); e.target.value = ""; }} />📷</label>)}
        <button onClick={post} disabled={busy || shrinking > 0 || (!text.trim() && !uploads.length)} className="rounded-lg bg-ink px-4 text-white">
          {busy ? (uploads.length ? "올리는 중…" : "붙이는 중…") : "붙이기"}</button></div>}

      {/* 붙일 사진 미리보기: 사진마다 메모 한 장. 둘째 장부터는 한 줄 설명을 따로 달 수 있다 */}
      {(shrinking > 0 || uploads.length > 0) && (
        <div className="space-y-2 rounded-lg bg-white/60 p-2 text-xs text-ink/60">
          <ul className="flex gap-2 overflow-x-auto pb-1">
            {uploads.map((u, i) => (
              <li key={u.picked.preview} className="w-24 shrink-0">
                <div className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={u.picked.preview} alt={`붙일 사진 ${i + 1}`} className="h-20 w-24 rounded object-cover shadow-sm" />
                  <button onClick={() => dropUpload(i)} aria-label={`${i + 1}번 사진 빼기`} className="compact absolute right-0.5 top-0.5 flex h-6 w-6 items-center justify-center rounded-full bg-paper/90 text-ink">✕</button>
                </div>
                {i > 0 && <input className="!min-h-0 mt-1 w-full !px-1.5 !py-1 text-xs" maxLength={200} placeholder="설명 (선택)" aria-label={`${i + 1}번 사진 설명`}
                  value={u.caption} onChange={(e) => setUploads((x) => x.map((y, j) => (j === i ? { ...y, caption: e.target.value } : y)))} />}
              </li>))}
            {shrinking > 0 && <li className="flex h-20 w-24 shrink-0 items-center justify-center rounded bg-ink/5">줄이는 중…</li>}
          </ul>
          <p>사진마다 메모 한 장 · 폰에서 줄여서 올려요({Math.round(uploads.reduce((a, u) => a + u.picked.big.size + u.picked.thumb.size, 0) / 1024)}KB) · 위치 정보는 지워져요</p>
          {uploads.length > 1 && bundling && (
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-1.5"><input type="checkbox" checked={together} onChange={(e) => setTogether(e.target.checked)} />한 집게로 묶어서 붙이기</label>
              {together && <input className="!min-h-0 min-w-0 flex-1 !py-1 text-xs" maxLength={20} placeholder="집게 이름 (선택)" aria-label="집게 이름" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} />}
            </div>)}
        </div>)}

      {(err || pickErr) && <p className="text-sm text-m0">{err || pickErr}</p>}

      {/* 묶기(고르기 모드) */}
      {/* 낱장 2장 이상(새 집게) 또는 낱장 1장 + 기존 집게(끼우기)일 때 */}
      {bundling && (singles >= 2 || (singles >= 1 && stacks.length > 0)) && (selecting ? (
        <div className="sticky top-[calc(env(safe-area-inset-top)+5.5rem)] z-10 flex flex-wrap items-center gap-2 rounded-lg bg-ink p-2 text-sm text-paper shadow-md">
          <span className="shrink-0">{sel.length}장 골랐어요</span>
          <input className="!min-h-0 min-w-0 flex-1 !py-1 text-sm text-ink" maxLength={20} placeholder="집게 이름 (선택)" aria-label="집게 이름" value={selTitle} onChange={(e) => setSelTitle(e.target.value)} />
          <button onClick={bundleSelected} disabled={sel.length < 2} className="rounded-lg bg-m3 px-3 py-1 text-ink">집게로 묶기</button>
          <button onClick={() => { setSelecting(false); setSel([]); }} className="rounded-lg px-2 py-1 underline">취소</button>
          {stacks.length > 0 && <span className="w-full text-xs text-paper/70">{sel.length ? "기존 집게를 누르면 거기에 끼워요" : "메모를 고른 뒤 기존 집게를 누르면 거기에 끼워요"}</span>}
        </div>
      ) : (
        <button onClick={() => setSelecting(true)} className="compact rounded-full border border-dashed border-ink/30 px-3 py-1 text-xs text-ink/60 hover:text-ink">📎 메모 묶기</button>
      ))}

      {/* items-start: 같은 줄의 긴 메모 높이에 맞춰 다른 포스트잇이 늘어나지 않게 */}
      <ul ref={board} className="grid grid-cols-[repeat(2,minmax(0,1fr))] items-start gap-3 md:grid-cols-3">
        {sorted.map((x) => x.kind === "note" ? (
          <li key={x.n.id} style={{ transform: `rotate(${tilt(x.n.id)}deg)` }} data-drop={`n:${x.n.id}`}
            onContextMenu={(e) => bundling && e.preventDefault()}
            className={`select-none [-webkit-touch-callout:none] ${lift?.n.id === x.n.id ? "opacity-30" : ""} ${dropRing(`n:${x.n.id}`)}`}>
            <Postit n={x.n} members={members} acts={acts}
              select={selecting ? { on: sel.includes(x.n.id), toggle: () => setSel((s) => (s.includes(x.n.id) ? s.filter((y) => y !== x.n.id) : [...s, x.n.id])) } : undefined} />
          </li>
        ) : (
          <li key={x.s.id} style={{ transform: `rotate(${tilt(x.s.id)}deg)` }} data-drop={`s:${x.s.id}`}
            className={`${selecting ? (sel.length ? "rounded-sm ring-2 ring-m3 ring-offset-2" : "opacity-40") : ""} ${dropRing(`s:${x.s.id}`)}`}>
            <StackCard s={x.s} members={members} onOpen={() => (selecting ? addTo(x.s) : setOpenStack(x.s.id))} />
          </li>
        ))}
        {notes.length === 0 && <p className="col-span-full py-6 text-center text-sm text-ink/40">비어 있어요. 첫 메모를 붙여 보세요</p>}
      </ul>
      {/* 들린 메모: 손가락을 따라오는 작은 포스트잇 + 안내 한 줄 */}
      {lift && <>
        <div className="pointer-events-none fixed z-50 w-28 rotate-6 rounded-sm p-2 text-xs shadow-2xl" style={{ left: lift.x, top: lift.y, transform: "translate(-50%, -70%) rotate(6deg)", background: paper(lift.n.by, members) }}>
          <p className="line-clamp-3 whitespace-pre-wrap break-words">{lift.n.text || "사진"}</p></div>
        <p className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+1rem)] z-50 mx-auto w-fit rounded-full bg-ink px-4 py-2 text-sm text-paper shadow-lg">다른 메모나 집게 위에 놓으면 묶여요</p>
      </>}
      {open && <StackSheet s={open} members={members} acts={acts} bundling={bundling} onClose={() => setOpenStack(null)} />}
      {view && <PhotoView base={view} onClose={() => setView(null)} />}
    </div>
  );
}

// 포스트잇에 테이프로 붙인 폴라로이드(썸네일만 받는다). 정리돼서 없어진 사진이면 자리만 남긴다
function Polaroid({ base, onOpen, tilt }: { base: string; onOpen: () => void; tilt: number }) {
  const [gone, setGone] = useState(false);
  return (
    <button onClick={onOpen} disabled={gone} aria-label="사진 크게 보기" className="relative mb-2 block w-full bg-white p-1 pb-3 shadow" style={{ transform: `rotate(${tilt}deg)` }}>
      <i className="absolute -top-1.5 left-1/2 h-3 w-8 -translate-x-1/2 -rotate-3 bg-m3/40" aria-hidden />
      {gone ? <span className="flex aspect-[4/3] items-center justify-center bg-ink/5 text-[11px] text-ink/40">정리된 사진</span>
        // eslint-disable-next-line @next/next/no-img-element
        : <img src={photoUrl(base, true)} alt="" loading="lazy" decoding="async" onError={() => setGone(true)} className="aspect-[4/3] w-full object-cover" />}
    </button>
  );
}

// 크게 보기: 이때만 큰 사진을 받는다. 바깥·✕·Esc 로 닫기
function PhotoView({ base, onClose }: { base: string; onClose: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", k); return () => document.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-ink/80 p-3" role="dialog" aria-modal="true" aria-label="사진 크게 보기" onClick={onClose}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={photoUrl(base)} alt="" className="max-h-[88dvh] max-w-full rounded bg-white p-1.5 pb-6 shadow-2xl" onClick={(e) => e.stopPropagation()} />
      <button onClick={onClose} aria-label="닫기" className="compact absolute right-3 top-[calc(env(safe-area-inset-top)+0.75rem)] flex h-10 w-10 items-center justify-center rounded-full bg-paper/90 text-ink">✕</button>
    </div>
  );
}

// 메모에 꽂힌 인덱스 플래그: 메모 위 부분은 반투명(아래 포스트잇 색이 비침)이고 글씨를 쓴다.
// 오른쪽 가장자리 밖으로 쓴 사람 색의 진한 끝이 삐져나온다. 메모 안 아래쪽(이름 줄 위)에 쌓인다
function Flags({ tabs, members, onRemove }: { tabs: Tab[]; members: string[]; onRemove?: (t: Tab) => void }) {
  return (
    <div className="-mr-5 mt-2 flex flex-col items-end gap-1">
      {tabs.map((t, i) => {
        // 손님 인덱스는 입주민 색을 안 쓴다(이름이 같아도 사칭 안 되게): 흰 바탕 + 점선 + 줄무늬 끝 + "손님"
        const c = t.guest ? "repeating-linear-gradient(45deg, #b9b2a6 0 3px, #fff 3px 6px)" : colorOf(t.by, members);
        return (
          <div key={t.id} title={`${t.guest ? "손님 " : ""}${t.by} · ${t.at}`} className="flex max-w-[94%] items-stretch text-[11px] leading-snug text-ink"
            style={{ marginRight: i % 2 ? 2 : 0 }}>
            <span className={`flex min-w-0 items-start gap-1 rounded-l-[2px] py-0.5 pl-1.5 pr-1 ${t.guest ? "border border-r-0 border-dashed border-ink/30" : ""}`}
              style={{ background: t.guest ? "rgb(255 255 255 / .8)" : `color-mix(in srgb, ${c} 32%, transparent)` }}>
              <span className="min-w-0 break-words"><span className="mr-1 text-[10px] text-ink/50">{t.guest && "손님 "}{t.by}</span><Linkify text={t.text} /></span>
              {onRemove && <button onClick={() => onRemove(t)} aria-label="인덱스 떼기" className="compact -my-0.5 h-5 w-4 shrink-0 text-ink/35 hover:text-m0">×</button>}
            </span>
            <i className="w-2.5 shrink-0 rounded-r-[2px] shadow-[1px_1px_1px_rgb(0_0_0/0.15)]" style={{ background: c }} aria-hidden />
          </div>);
      })}
    </div>
  );
}

// 메모 아래 "+ 인덱스": 누르면 한 줄 입력
function Tabs({ note, onReply }: { note: Note; onReply: (n: Note, text: string) => Promise<boolean> | boolean }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  async function send() {
    const t = text.trim(); if (!t) return;
    if (await onReply(note, t)) { setText(""); setOpen(false); }
  }
  return (
    <div className="mt-1.5 flex flex-col items-start pl-1">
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

export default function Lounge({ db, tripId, memos, bundles = [], nick, members, reload, guests = [], onRemoveGuest }: {
  db: SupabaseClient; tripId: string; memos: Memo[]; bundles?: Bundle[]; nick: string; members: string[]; reload: () => void;
  guests?: Entry[]; onRemoveGuest?: (id: string) => void; // 집들이 손님 인덱스(방명록 0022)
}) {
  const [err, setErr] = useState("");
  const done = (error: { message: string } | null) => { setErr(error?.message ?? ""); if (!error) reload(); return !error; };
  // 인덱스(댓글) = parent_id 가 있는 메모. 원래 메모가 철거되면 인덱스는 숨는다 (원상복구하면 다시 보임)
  const tabsOf = (id: string): Tab[] => memos.filter((m) => m.parent_id === id)
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map((m) => ({ id: m.id, text: m.text, by: m.created_by, at: when(m.created_at) }));
  const top = memos.filter((m) => !m.parent_id);
  const notes: Note[] = top.map((m) => ({ id: m.id, text: m.text, by: m.created_by, pinned: m.pinned, at: when(m.created_at), replies: [...tabsOf(m.id), ...guestTabs(guests, m.id)], photo: m.photo }));
  // 집게: 묶음마다 남은 메모가 두 장 이상일 때만 집게로 보인다(한 장만 남으면 낱장). 표지 먼저, 나머지는 붙인 순서
  const stacks: Stack[] = bundles.flatMap((b) => {
    const ms = top.filter((m) => m.bundle_id === b.id)
      .sort((x, y) => +(y.id === b.cover_id) - +(x.id === b.cover_id) || x.created_at.localeCompare(y.created_at));
    return ms.length >= 2 ? [{ id: b.id, title: b.title, notes: ms.map((m) => notes.find((n) => n.id === m.id)!) }] : [];
  });

  // 사진이 있으면 먼저 올리고(실패하면 메모도 안 붙임) 사진마다 메모 한 장. 여러 장 + 묶기면 집게로
  async function post(text: string, uploads: Upload[] = [], bundle?: { title: string } | null) {
    const photos: string[] = [];
    for (const u of uploads) { try { photos.push(await uploadPhoto(tripId, u.picked)); } catch (e) { setErr((e as Error).message); return false; } }
    const rows = uploads.length
      ? uploads.map((u, i) => ({ trip_id: tripId, text: i === 0 ? text : u.caption.trim(), photo: photos[i], created_by: nick, updated_by: nick }))
      : [{ trip_id: tripId, text, photo: null, created_by: nick, updated_by: nick }];
    const { data, error } = await db.from("memos").insert(rows).select("id");
    if (error) return done(error);
    if (bundle && data && data.length > 1)
      return done((await db.rpc("bundle_memos", { p_ids: data.map((d) => d.id), p_title: bundle.title || null, p_actor: nick })).error);
    return done(null);
  }
  const bundling: Bundling = {
    onBundle: async (ids, title) => done((await db.rpc("bundle_memos", { p_ids: ids, p_title: title || null, p_actor: nick })).error),
    onUnbundle: async (s) => {
      if (!confirm(`집게${s.title ? ` '${s.title}'` : ""}를 풀까요? 메모는 낱장으로 돌아가요`)) return;
      done((await db.rpc("unbundle", { p_id: s.id, p_actor: nick })).error);
    },
    onAddTo: async (s, ids) => done((await db.from("memos").update({ bundle_id: s.id, updated_by: nick }).in("id", ids.map(String))).error),
    onLeave: async (n) => done((await db.from("memos").update({ bundle_id: null, updated_by: nick }).eq("id", n.id)).error),
    onCover: async (s, n) => done((await db.from("memo_bundles").update({ cover_id: n.id, updated_by: nick }).eq("id", s.id)).error),
    onRename: async (s, title) => done((await db.from("memo_bundles").update({ title: title || null, updated_by: nick }).eq("id", s.id)).error),
  };
  return (
    <MemoBoard notes={notes} stacks={stacks} members={members} err={err} photos bundling={bundling} onPost={post}
      onReply={async (n, text) => done((await db.from("memos").insert({ trip_id: tripId, text, created_by: nick, updated_by: nick, parent_id: n.id })).error)}
      onRemoveReply={async (t) => {
        if (t.guest) { if (confirm(`손님 ${t.by}의 '${t.text}' 인덱스를 뗄까요? (방명록에서도 지워져요)`)) onRemoveGuest?.(String(t.id)); return; }
        if (!confirm(`'${t.text}' 인덱스를 뗄까요? (공사 일지에서 원상복구할 수 있어요)`)) return;
        done((await db.rpc("remove_row", { p_tbl: "memos", p_id: t.id, p_actor: nick })).error);
      }}
      onPin={async (n) => done((await db.from("memos").update({ pinned: !n.pinned, updated_by: nick }).eq("id", n.id)).error)}
      onRemove={async (n) => {
        if (!confirm("이 메모를 철거할까요? (공사 일지에서 원상복구할 수 있어요)")) return;
        done((await db.rpc("remove_row", { p_tbl: "memos", p_id: n.id, p_actor: nick })).error);
      }} />
  );
}
