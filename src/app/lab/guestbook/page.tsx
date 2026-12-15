"use client";
// 방명록 견본: 닫힌 노트 · 펼친 노트(손님 쓰기) · 사랑방 포스트잇의 손님 인덱스. 가짜 데이터, 저장 안 됨
import { useState } from "react";
import GuestBook, { GuestCover, type Entry } from "@/components/GuestBook";
import { MemoBoard, type Note } from "@/components/Lounge";
import { Ground } from "@/components/House";

const M = ["지수", "민호", "서연"];
const E0: Entry[] = [
  { id: "1", name: "엄마", text: "재밌게 놀다 와~ 회 많이 먹고!", at: "2026-12-15T09:10:00Z" },
  { id: "2", name: "하늘", text: "사진 많이 찍어줘", at: "2026-12-15T08:00:00Z", memo: "준비물: 수영복" },
  { id: "3", name: "아빠", text: "운전 조심하고 도착하면 연락해라", at: "2026-12-14T22:00:00Z" },
];
const notes: Note[] = [
  { id: "a", text: "준비물: 수영복, 충전기", by: "민호", pinned: true, at: "10:00", replies: [{ id: "r1", text: "나 수건도 챙길게", by: "서연", at: "11:00" }, { id: "r2", text: "사진 많이 찍어줘", by: "하늘", at: "12:00", guest: true }] },
  { id: "b", text: "첫날 저녁 회 먹자", by: "지수", pinned: false, at: "11:30", replies: [{ id: "r3", text: "부럽다…", by: "지수", at: "12:10", guest: true }] },
];

export default function Lab() {
  const [es, setEs] = useState(E0), [open, setOpen] = useState(false);
  return (
    <main className="mx-auto max-w-md space-y-10 px-4 pb-24 pt-6">
      <section><p className="mb-3 text-sm text-ink/55">1. 닫힌 방명록 (현관 매트 바로 옆) — 누르면 아래에 펼쳐져요</p>
        <div className="h-24 border-x-[8px] border-b-[8px] border-ink bg-paper" /><Ground mat="D-5" side={<GuestCover count={es.length} onOpen={() => setOpen(!open)} />} />
        <div className="mt-4"><GuestBook open={open} onClose={() => setOpen(false)} entries={es} onSign={async () => null} /></div></section>
      <section><p className="mb-3 text-sm text-ink/55">2. 펼친 방명록 (손님 쓰기 칸)</p>
        <GuestBook entries={es} onSign={async (name, text) => { setEs([{ id: String(Date.now()), name, text, at: new Date().toISOString() }, ...es]); return null; }} /></section>
      <section><p className="mb-3 text-sm text-ink/55">3. 사랑방 포스트잇의 손님 인덱스 (흰 바탕·점선·&quot;손님&quot;, 손님이 &quot;지수&quot;라고 써도 지수 색이 아님)</p>
        <MemoBoard notes={notes} members={M} /></section>
    </main>);
}
