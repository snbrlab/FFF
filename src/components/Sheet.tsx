"use client";
// 아래에서 올라오는 판 (동네 소식·구멍가게). 열려 있는 동안 Esc 로 닫기, 뒤 페이지 스크롤 막기, 닫기 버튼에 초점
import { useEffect, useId, useRef, type ReactNode } from "react";

export default function Sheet({ title, onClose, children }: { title: ReactNode; onClose: () => void; children: ReactNode }) {
  const closeBtn = useRef<HTMLButtonElement>(null), id = useId();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow; document.body.style.overflow = "hidden";
    closeBtn.current?.focus();
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-labelledby={id}>
      <button className="absolute inset-0 h-full w-full cursor-default bg-ink/40" aria-label="닫기" tabIndex={-1} onClick={onClose} />
      <div className="sheet-up absolute inset-x-0 bottom-0 mx-auto max-h-[85dvh] max-w-2xl overflow-y-auto rounded-t-2xl bg-paper px-4 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] pt-2 shadow-2xl">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-ink/20" aria-hidden />
        <div className="mb-4 flex items-center">
          <h2 id={id} className="flex-1 font-title text-xl">{title}</h2>
          <button ref={closeBtn} onClick={onClose} aria-label="닫기" className="compact flex h-9 w-9 items-center justify-center rounded-full text-ink/50 hover:bg-ink/10 hover:text-ink">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}
