"use client";
// 로고 옆 전봇대: 맨 위 전단지 = 최신 동네 소식(릴리스 노트). 누르면 화면 아래에서 소식 판이 올라온다.
// 안 본 소식(맨 위 버전이 바뀜)이면 전단지에 NEW 스티커. 판을 열면 본 것으로 기억(cc:news:seen).
import { useEffect, useRef, useState } from "react";
import { NEWS } from "@/content/news";
import { KIND_STYLE } from "./Residents";

const SEEN = "cc:news:seen";
const md = (ymd: string) => { const [, m, d] = ymd.split("-").map(Number); return `${m}.${d}`; };

export default function NewsPole() {
  const latest = NEWS[0];
  const [fresh, setFresh] = useState(false);
  const [open, setOpen] = useState(false);
  const closeBtn = useRef<HTMLButtonElement>(null);
  useEffect(() => { try { setFresh(localStorage.getItem(SEEN) !== latest.v); } catch {} }, [latest.v]);

  // 판이 열려 있는 동안: Esc 로 닫기, 뒤 페이지 스크롤 막기, 닫기 버튼에 초점
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow; document.body.style.overflow = "hidden";
    closeBtn.current?.focus();
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [open]);

  function show() {
    setOpen(true); setFresh(false);
    try { localStorage.setItem(SEEN, latest.v); } catch {}
  }

  return (
    <>
      {/* 전봇대 + 전단지 (메인 로고 집 오른쪽, 집 높이에 맞춤) */}
      <div className="relative h-32 w-20 shrink-0 min-[360px]:h-40">
        <div className="absolute bottom-0 left-1/2 h-full w-2.5 -translate-x-1/2 rounded-t-sm bg-ink/75" aria-hidden />
        <div className="absolute left-1/2 top-2 h-1.5 w-12 -translate-x-1/2 rounded-sm bg-ink/75" aria-hidden />
        <button onClick={show} aria-label={`동네 소식 보기${fresh ? " (새 소식 있음)" : ""}: ${latest.title}`}
          className={`absolute left-0.5 top-7 w-[4.75rem] -rotate-3 bg-white px-1.5 pb-0 pt-2 text-left shadow-md ring-1 ring-ink/10 transition hover:rotate-0 ${fresh ? "" : "opacity-90"}`}>
          <i className="absolute -top-1.5 left-1/2 h-3 w-8 -translate-x-1/2 rotate-2 bg-m3/50" aria-hidden />
          <span className="block font-title text-[10px] leading-none text-brick">동네 소식</span>
          <span className="mt-0.5 block text-[10px] leading-tight text-ink/50">v{latest.v} · {md(latest.date)}</span>
          <span className="mt-0.5 line-clamp-2 block text-[11px] leading-tight">{latest.title}</span>
          {/* 뜯어 가는 조각 */}
          <span className="mt-1 flex border-t border-dashed border-ink/25" aria-hidden>
            {[0, 1, 2, 3, 4].map((i) => <i key={i} className="h-2.5 flex-1 border-r border-dashed border-ink/20 last:border-r-0" />)}
          </span>
          {fresh && <span className="absolute -right-2 -top-2 rounded-full bg-brick px-1.5 py-0.5 text-[9px] leading-none text-white shadow">NEW</span>}
        </button>
      </div>

      {/* 소식 판: 아래에서 올라온다 */}
      {open && (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-labelledby="news-title">
          <button className="absolute inset-0 h-full w-full cursor-default bg-ink/40" aria-label="닫기" tabIndex={-1} onClick={() => setOpen(false)} />
          <div className="sheet-up absolute inset-x-0 bottom-0 mx-auto max-h-[80dvh] max-w-2xl overflow-y-auto rounded-t-2xl bg-paper px-4 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] pt-2 shadow-2xl">
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-ink/20" aria-hidden />
            <div className="mb-4 flex items-center">
              <h2 id="news-title" className="flex-1 font-title text-xl">동네 소식</h2>
              <button ref={closeBtn} onClick={() => setOpen(false)} aria-label="동네 소식 닫기" className="compact flex h-9 w-9 items-center justify-center rounded-full text-ink/50 hover:bg-ink/10 hover:text-ink">✕</button>
            </div>
            <ol className="space-y-5">
              {NEWS.map((r) => (
                <li key={r.v} className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-ink/5">
                  <p className="mb-2 flex items-baseline gap-2">
                    <span className="font-title text-lg">v{r.v}</span>
                    <span className="text-sm">{r.title}</span>
                    <span className="ml-auto text-xs text-ink/45">{r.date.replaceAll("-", ".")}</span>
                  </p>
                  <ul className="space-y-1.5 text-sm">
                    {r.items.map(([k, t], i) => (
                      <li key={i} className="flex gap-2">
                        <span className={`h-fit shrink-0 rounded px-1.5 py-0.5 text-xs ${KIND_STYLE[k]}`}>{k}</span>
                        <span className="min-w-0">{t}</span>
                      </li>))}
                  </ul>
                </li>))}
            </ol>
          </div>
        </div>
      )}
    </>
  );
}
