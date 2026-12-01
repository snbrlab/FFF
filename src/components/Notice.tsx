"use client";
// 관리사무소 방송: 운영자가 notices 표(0011)에 넣은 공지를 한 줄 전광판으로 흘려 보낸다. 게시 중인 공지가 없으면 아무것도 안 그린다.
// ✕ 로 닫으면 그 공지만 이 기기에서 안 보인다(새 공지는 다시 보임). 마우스를 올리거나 키보드로 들어가면 멈춘다.
// 모션 줄이기 설정이면 움직이지 않고 한 줄로 줄여서 보여 준다(globals.css). 0011 적용 전이면 조용히 안 보인다.
import { useEffect, useState } from "react";
import { anonClient } from "@/lib/supabase";

const CLOSED = "cc:notice:closed";

export default function Notice() {
  const [items, setItems] = useState<{ id: number; text: string }[]>([]);
  useEffect(() => {
    let closed: number[] = [];
    try { closed = JSON.parse(localStorage.getItem(CLOSED) ?? "[]"); } catch {}
    anonClient().from("notices").select("id,text").order("starts_at", { ascending: false }).limit(5)
      .then(({ data }) => setItems(((data ?? []) as { id: number; text: string }[]).filter((n) => !closed.includes(n.id))));
  }, []);
  if (!items.length) return null;

  const text = items.map((n) => n.text.replace(/\s+/g, " ").trim()).join("   ·   ");
  const secs = Math.max(16, Math.round(text.length * 0.45)); // 글자 수에 비례: 읽을 수 있는 속도
  const close = () => {
    try {
      const prev: number[] = JSON.parse(localStorage.getItem(CLOSED) ?? "[]");
      localStorage.setItem(CLOSED, JSON.stringify([...new Set([...prev, ...items.map((n) => n.id)])].slice(-50)));
    } catch {}
    setItems([]);
  };
  return (
    <div role="region" aria-label={`관리사무소 방송: ${text}`} title={text} tabIndex={0}
      className="notice mb-3 flex items-stretch overflow-hidden rounded-lg bg-ink text-paper shadow-sm">
      <span className="flex shrink-0 items-center gap-1.5 bg-m3 px-3 text-xs text-ink">
        <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M3 8v4h3l6 4V4L6 8H3z" /><path d="M15 7.5a3.5 3.5 0 0 1 0 5" /></svg>
        관리사무소
      </span>
      <div className="min-w-0 flex-1 overflow-hidden" aria-hidden>
        <div className="notice-track flex w-max whitespace-nowrap py-2 text-sm" style={{ ["--dur" as string]: `${secs}s` }}>
          <span className="min-w-[100vw] px-8">{text}</span>
          <span className="min-w-[100vw] px-8">{text}</span>
        </div>
      </div>
      <button onClick={close} aria-label="이 방송 닫기" title="이 방송 닫기" className="compact flex w-9 shrink-0 items-center justify-center text-paper/60 hover:text-paper">✕</button>
    </div>
  );
}
