"use client";
// 초대장 버튼: 폰(터치 기기)에서는 공유 창(카톡 등)을 바로 열고, 웹(마우스)에서는 링크를 복사한다.
// (PC 크롬/윈도우는 navigator.share 가 있어도 메일 창이 뜨며 버벅여서 터치 기기에서만 쓴다) 보내면 작은 새가 편지를 물고 날아간다.
import { useState } from "react";

export default function Invite({ title, text = "같이 여행 일정 짜요" }: { title: string; text?: string }) {
  const [state, setState] = useState<"idle" | "sent" | "copied">("idle");
  const [n, setN] = useState(0); // 새 애니메이션을 매번 다시 시작하려고 key 로 쓴다

  async function send() {
    const url = location.href;
    const canShare = typeof navigator.share === "function" && matchMedia("(pointer: coarse)").matches;
    try {
      if (canShare) await navigator.share({ title: "3F 초대장", text: `${title} — ${text}`, url });
      else await navigator.clipboard.writeText(url);
      setState(canShare ? "sent" : "copied");
    } catch (e) {
      if ((e as Error).name === "AbortError") return; // 공유 창을 닫았을 뿐
      try { await navigator.clipboard.writeText(url); setState("copied"); } catch { return; }
    }
    setN((x) => x + 1);
    setTimeout(() => setState("idle"), 2200);
  }

  return (
    <button onClick={send} aria-label="초대장 보내기" title="이 집 링크를 친구에게 보내요"
      className="compact relative flex items-center gap-1.5 rounded-full bg-blush px-3 py-1.5 text-sm text-ink transition hover:bg-blush/70">
      {/* 봉투: 뒷면 봉인 도장은 벽돌색 */}
      <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" aria-hidden>
        <rect x="2" y="4.5" width="16" height="11" rx="1.8" /><path d="M2.5 5.5 10 11.5l7.5-6" />
        <circle cx="10" cy="11.5" r="2" style={{ fill: "var(--color-brick)", stroke: "none" }} /></svg>
      <span aria-live="polite">{state === "sent" ? "보냈어요!" : state === "copied" ? "링크 복사됨" : "초대장"}</span>
      {state !== "idle" && (
        <svg key={n} viewBox="0 0 30 24" className="bird-fly pointer-events-none absolute -top-2 left-2 h-6 w-8" aria-hidden>
          <ellipse cx="13" cy="11" rx="8" ry="5.5" style={{ fill: "var(--color-ink)" }} />
          <circle cx="22" cy="7" r="3.6" style={{ fill: "var(--color-ink)" }} />
          <path d="M25 6.5l4 1.5-4 1.2z" style={{ fill: "var(--color-m3)" }} />
          <path d="M8 9c2-6 8-6 10-3-3 0-6 2-7 5z" style={{ fill: "var(--color-paper)", opacity: .35 }} />
          <path d="M6 11l-5-3 1 5z" style={{ fill: "var(--color-ink)" }} />
          <rect x="9" y="15" width="9" height="6" rx="1" style={{ fill: "var(--color-brick)" }} />
          <path d="M9.5 15.8 13.5 19l4-3.2" fill="none" stroke="#fff" strokeWidth=".9" /></svg>)}
    </button>
  );
}
