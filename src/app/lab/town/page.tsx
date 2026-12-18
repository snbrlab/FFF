"use client";
// 동네 집 그림 견본 (12-18 "AI 티" 피드백): 지금 집 ↔ 새 집을 같은 데이터로 나란히.
// 12-18 두 톤 그림은 "창문 많아서 징그럽다"로 탈락 → 지금 그림체 그대로, 선 굵기 통일 · 폭 3단 · 문 앞 D-day(짐 가방)
// 이름 띠·카드 칸은 그대로. 🎨 ✕ 는 PC = 마우스 올리면 ⋯ / 폰 = 꾹 누르기 메뉴
import { useRef, useState } from "react";
import MiniHouse, { type Entry } from "@/components/MiniHouse";
import { matText } from "@/lib/presence";
import { tripDays } from "@/lib/when";

type Demo = Entry;
const ymd = (off: number) => { const d = new Date(); d.setDate(d.getDate() + off); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const TRIPS: Demo[] = [
  { id: "a1", name: "성수 저녁", start_date: ymd(12), end_date: ymd(12) },
  { id: "b22", name: "강릉 1박 2일", start_date: ymd(5), end_date: ymd(6) },
  { id: "c333", name: "부산 먹방", start_date: ymd(1), end_date: ymd(3) },
  { id: "d4444", name: "제주 한 달 살기", start_date: ymd(-2), end_date: ymd(9) },
  { id: "e5", name: "속초", start_date: ymd(30), end_date: ymd(31) },
  { id: "f66", name: "유럽 일주", start_date: ymd(20), end_date: ymd(33) },
];

const dday = (t: Entry) => { const [y, m, d] = t.start_date!.split("-").map(Number); const now = new Date(); return Math.round((new Date(y, m - 1, d).getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 864e5); };
const hash = (s: string) => [...s].reduce((a, c) => a + c.charCodeAt(0), 0);

// 짐 가방 (같은 선 굵기)
function Suitcase({ x, c }: { x: number; c: string }) {
  return <g transform={`translate(${x} 0)`}>
    <path d="M-2.5 79v-3h5v3" fill="none" stroke="var(--color-ink)" strokeWidth="2" strokeLinejoin="round" />
    <rect x="-6" y="79" width="12" height="11.5" rx="2" fill={c} stroke="var(--color-ink)" strokeWidth="2" />
  </g>;
}

// 정리한 집: 지금 그림체(삼각 지붕·창문·아치 문) 그대로, 모든 면에 같은 잉크 선(2.5, 둥근 모서리) · 폭 3단 · 문 앞 D-day
function NewHouse({ t }: { t: Entry }) {
  const days = tripDays({ start_date: t.start_date!, end_date: t.end_date! }), h = hash(t.id);
  const W = days === 1 ? 60 : days < 7 ? 84 : 104, x0 = (120 - W) / 2;
  const roof = `var(--color-m${h % 6})`, dark = `color-mix(in srgb, ${roof} 70%, black)`;
  const wins = days === 1 ? [x0 + 7] : days < 7 ? [x0 + 8, x0 + W - 25] : [x0 + 7, x0 + W - 50, x0 + W - 24]; // 창문 = 1·2·3 (사람 수와 무관)
  const doorX = days < 7 ? (days === 1 ? x0 + W - 22 : 52) : x0 + 31;
  const d = dday(t), during = d <= 0, L = { stroke: "var(--color-ink)", strokeWidth: 2.5, strokeLinejoin: "round" as const };
  return (
    <svg viewBox="0 0 120 100" className="w-full" role="img" aria-label={`${t.name} 집`}>
      <rect x={x0 + W - 22} y="16" width="10" height="24" style={{ fill: dark }} {...L} />
      <polygon points={`60,8 ${x0 + W + 7},47 ${x0 - 7},47`} style={{ fill: roof }} {...L} />
      <rect x={x0} y="47" width={W} height="44" fill="#fff" {...L} />
      {wins.map((x) => <rect key={x} x={x} y="56" width="17" height="14" rx="1.5" style={{ fill: "var(--color-blush)" }} {...L} />)}
      {during
        ? <><path d={`M${doorX} 91V71a8 8 0 0 1 16 0v20z`} fill="var(--color-ink)" {...L} /><path d={`M${doorX} 91V71l-5 2v20z`} style={{ fill: roof }} {...L} /></>
        : <path d={`M${doorX} 91V71a8 8 0 0 1 16 0v20z`} style={{ fill: roof }} {...L} />}
      {d === 1 && <circle cx={doorX + 8} cy="58" r="3" fill="#F3C969" {...L} strokeWidth={2} />}
      {d >= 1 && d <= 7 && <Suitcase x={doorX + 24} c="#F3C969" />}
      {d === 1 && <Suitcase x={doorX + 38 > x0 + W ? doorX - 10 : doorX + 38} c="var(--color-m1)" />}
    </svg>
  );
}

// 카드: 이름 띠 그대로, 메뉴는 PC ⋯(마우스 올림) / 폰 꾹 누르기
function Card({ t }: { t: Demo }) {
  const [menu, setMenu] = useState(false), timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined), held = useRef(false);
  const tag = matText({ start_date: t.start_date!, end_date: t.end_date! });
  return (
    <li className="group relative">
      <a href="#" onClick={(e) => { e.preventDefault(); if (held.current) held.current = false; }}
        onContextMenu={(e) => { e.preventDefault(); setMenu(true); }}
        onTouchStart={() => { held.current = false; timer.current = setTimeout(() => { held.current = true; setMenu(true); }, 450); }}
        onTouchMove={() => clearTimeout(timer.current)} onTouchEnd={() => clearTimeout(timer.current)}
        className="block select-none rounded-xl pb-1 [-webkit-touch-callout:none]">
        <NewHouse t={t} />
        <span className="mx-auto -mt-1 block w-[92%] rounded bg-ink px-2 py-1 text-center text-sm text-paper"><span className="block truncate">{t.name}</span></span>
        {tag && <span className="mt-1 block text-center text-xs text-brick">{tag}</span>}
      </a>
      <button aria-label={`${t.name} 메뉴`} onClick={() => setMenu(!menu)}
        className="compact absolute right-0 top-0 hidden h-8 w-8 items-center justify-center rounded-full text-ink/50 opacity-0 transition hover:bg-paper focus:opacity-100 group-hover:opacity-100 [@media(hover:hover)]:flex">
        <svg viewBox="0 0 20 20" className="h-4 w-4" fill="currentColor"><circle cx="4" cy="10" r="1.6" /><circle cx="10" cy="10" r="1.6" /><circle cx="16" cy="10" r="1.6" /></svg>
      </button>
      {menu && <>
        <div className="fixed inset-0 z-10" onClick={() => setMenu(false)} />
        <div className="absolute right-1 top-8 z-20 w-36 overflow-hidden rounded-lg bg-white text-sm shadow-lg ring-1 ring-ink/10">
          <button className="block w-full px-3 py-2 text-left hover:bg-blush/50" onClick={() => setMenu(false)}>지붕 꾸미기</button>
          <button className="block w-full px-3 py-2 text-left text-ink/60 hover:bg-blush/50" onClick={() => setMenu(false)}>동네에서 빼기</button>
        </div>
      </>}
    </li>
  );
}

export default function LabTown() {
  return (
    <main className="mx-auto max-w-md space-y-8 p-4 pb-16">
      <section>
        <h2 className="mb-1 font-title text-lg">지금</h2>
        <ul className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-x-4 gap-y-5">
          {TRIPS.map((t) => <MiniHouse key={t.id} t={t} onRemove={() => {}} onPaint={() => {}} href="#" />)}
        </ul>
      </section>
      <section>
        <h2 className="mb-1 font-title text-lg">정리한 집</h2>
        <p className="mb-3 text-xs text-ink/55">지금 그림체 그대로 · 선 굵기 하나로 · 폭 = 당일 · 1~6박 · 7일 이상 (창문 1·2·3) · 문 앞: D-7 가방 하나 · D-1 가방 둘 + 문등 · 여행 중 문 열림. PC 는 마우스 올리면 ⋯, 폰은 꾹 누르기</p>
        <ul className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-x-4 gap-y-5">
          {TRIPS.map((t) => <Card key={t.id} t={t} />)}
        </ul>
      </section>
    </main>
  );
}
