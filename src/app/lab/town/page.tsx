"use client";
// 동네 집 그림 견본 (12-18 "AI 티" 피드백): 지금 집 ↔ 정리한 집을 같은 데이터로 나란히.
// 정리한 집 = 지금 그림체(삼각 지붕·아치 문) 그대로, 모든 면에 같은 잉크 선(2) · 크기 3종(당일 좁은 집 / 1~6박 / 7일 이상 날개집) · 문 앞 D-day 짐 가방
// 창문은 세 집이 한 모양(아래 "창문 고르기"). 탈락: 두 톤·창문=인원("징그럽다"), 7일 이상 넓은 집·2층·곁채·2층 단독·상자집(git 기록)
// 이름 띠·카드 칸은 그대로. 🎨 ✕ 는 PC = 마우스 올리면 ⋯ / 폰 = 꾹 누르기 메뉴
import { useRef, useState } from "react";
import MiniHouse, { HouseArt, type Entry } from "@/components/MiniHouse";
import { matText } from "@/lib/presence";
import { tripDays } from "@/lib/when";

const ymd = (off: number) => { const d = new Date(); d.setDate(d.getDate() + off); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const TRIPS: Entry[] = [
  { id: "a1", name: "성수 저녁", start_date: ymd(12), end_date: ymd(12) },
  { id: "b22", name: "강릉 1박 2일", start_date: ymd(5), end_date: ymd(6) },
  { id: "c333", name: "부산 먹방", start_date: ymd(1), end_date: ymd(3) },
  { id: "d4444", name: "제주 한 달 살기", start_date: ymd(-2), end_date: ymd(9) },
  { id: "e5", name: "속초", start_date: ymd(30), end_date: ymd(31) },
  { id: "f66", name: "유럽 일주", start_date: ymd(20), end_date: ymd(33) },
];
const dday = (t: Entry) => { const [y, m, d] = t.start_date!.split("-").map(Number); const now = new Date(); return Math.round((new Date(y, m - 1, d).getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 864e5); };
const hash = (s: string) => [...s].reduce((a, c) => a + c.charCodeAt(0), 0);
const L = { stroke: "var(--color-ink)", strokeWidth: 2, strokeLinejoin: "round" as const };

// 창문 모양
type Win = "mix" | "arch-bar" | "arch" | "sill-shine" | "sill";
const WINS: [Win, string][] = [["mix", "큰 집만 아치 · 나머지 네모"], ["arch-bar", "아치 + 창살"], ["arch", "아치"], ["sill-shine", "창턱 + 빛"], ["sill", "창턱"]];
const WW = 13, wh = (st: Win) => (st.startsWith("arch") ? 17 : 14);
// 창 하나: (x, 아랫변 y) 기준
function Window({ x, bottom, st }: { x: number; bottom: number; st: Win }) {
  if (st === "mix") st = "arch"; // 큰 집(날개집)은 창살 없는 아치
  const h = wh(st), y = bottom - h, r = WW / 2, glass = { fill: "var(--color-blush)" };
  return <g>
    {st.startsWith("arch") ? <path d={`M${x} ${bottom}V${y + r}a${r} ${r} 0 0 1 ${WW} 0V${bottom}z`} style={glass} {...L} />
      : <rect x={x} y={y} width={WW} height={h} rx="1" style={glass} {...L} />}
    {st === "arch-bar" && <path d={`M${x + r} ${y + 1}V${bottom}`} stroke="var(--color-ink)" strokeWidth="1.3" />}
    {st === "sill-shine" && <path d={`M${x + 3} ${bottom - 4}l${WW * 0.45} ${-(h - 7)}`} stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />}
    {st.startsWith("sill") && <rect x={x - 2} y={bottom} width={WW + 4} height="2.6" rx=".8" fill="#fff" {...L} strokeWidth={1.6} />}
  </g>;
}

function Suitcase({ x, c }: { x: number; c: string }) {
  return <g transform={`translate(${x} 0)`}>
    <path d="M-2.5 79v-3h5v3" fill="none" stroke="var(--color-ink)" strokeWidth="1.7" strokeLinejoin="round" />
    <rect x="-6" y="79" width="12" height="11.5" rx="2" fill={c} stroke="var(--color-ink)" strokeWidth="1.7" />
  </g>;
}

// 집 한 채 (그림만). 당일 = 좁은 집 창 하나 · 1~6박 = 지금 집 창 둘 · 7일 이상 = 날개집(가운데 2층 + 처마 + 양옆 별채)
function NewHouse({ t, st }: { t: Entry; st: Win }) {
  const days = tripDays({ start_date: t.start_date!, end_date: t.end_date! }), h = hash(t.id);
  const roof = `var(--color-m${h % 6})`, dark = `color-mix(in srgb, ${roof} 70%, black)`;
  const d = dday(t), during = d <= 0;
  const door = (x: number, top: number) => during
    ? <><path d={`M${x} 91V${top}a8 8 0 0 1 16 0v${91 - top}z`} fill="var(--color-ink)" {...L} /><path d={`M${x} 91V${top}l-5 2v${91 - top}z`} style={{ fill: roof }} {...L} /></>
    : <path d={`M${x} 91V${top}a8 8 0 0 1 16 0v${91 - top}z`} style={{ fill: roof }} {...L} />;
  const bags = (a: number, b: number) => <>{d >= 1 && d <= 7 && <Suitcase x={a} c="#F3C969" />}{d === 1 && <Suitcase x={b} c="var(--color-m1)" />}</>;
  if (days >= 7) return (
    <svg viewBox="0 0 120 100" className="w-full" role="img" aria-label={`${t.name} 집`}>
      <rect x="5" y="65" width="26" height="26" fill="#fff" {...L} />
      <rect x="89" y="65" width="26" height="26" fill="#fff" {...L} />
      <polygon points="1,66 11,57 31,57 31,66" style={{ fill: dark }} {...L} />
      <polygon points="89,57 109,57 119,66 89,66" style={{ fill: dark }} {...L} />
      <polygon points="31,35 60,10 89,35 89,91 31,91" fill="#fff" {...L} />
      <polygon points="60,3 97,35 97,41 60,10 23,41 23,35" style={{ fill: roof }} {...L} />
      <Window x={40} bottom={50} st={st} /><Window x={67} bottom={50} st={st} />
      <polygon points="31,55 89,55 101,64 19,64" style={{ fill: roof }} {...L} />
      <Window x={11.5} bottom={86} st={st} /><Window x={95.5} bottom={86} st={st} /><Window x={65.5} bottom={86} st={st} />
      {door(38, 76)}
      {bags(60, 18)}
    </svg>
  );
  const day = days === 1, W = day ? 60 : 84, x0 = (120 - W) / 2, doorX = day ? x0 + W - 22 : 52;
  return (
    <svg viewBox="0 0 120 100" className="w-full" role="img" aria-label={`${t.name} 집`}>
      <rect x={x0 + W - 22} y="16" width="10" height="24" style={{ fill: dark }} {...L} />
      <polygon points={`60,8 ${x0 + W + 7},47 ${x0 - 7},47`} style={{ fill: roof }} {...L} />
      <rect x={x0} y="47" width={W} height="44" fill="#fff" {...L} />
      {st === "mix" // 작은 집은 지금 네모 창 그대로
        ? (day ? [x0 + 7] : [x0 + 8, x0 + W - 25]).map((x) => <rect key={x} x={x} y="56" width="17" height="14" rx="1.5" style={{ fill: "var(--color-blush)" }} {...L} />)
        : (day ? [x0 + 9] : [x0 + 10, x0 + W - 23]).map((x) => <Window key={x} x={x} bottom={72} st={st} />)}
      {door(doorX, 71)}
      {bags(doorX + 24, doorX + 38 > x0 + W ? doorX - 10 : doorX + 38)}
    </svg>
  );
}

// 카드: 이름 띠 그대로, 메뉴는 PC ⋯(마우스 올림) / 폰 꾹 누르기
function Card({ t, st }: { t: Entry; st: Win }) {
  const [menu, setMenu] = useState(false), timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const tag = matText({ start_date: t.start_date!, end_date: t.end_date! });
  return (
    <li className="group relative">
      <a href="#" onClick={(e) => e.preventDefault()} onContextMenu={(e) => { e.preventDefault(); setMenu(true); }}
        onTouchStart={() => { timer.current = setTimeout(() => setMenu(true), 450); }}
        onTouchMove={() => clearTimeout(timer.current)} onTouchEnd={() => clearTimeout(timer.current)}
        className="block select-none rounded-xl pb-1 [-webkit-touch-callout:none]">
        <NewHouse t={t} st={st} />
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
  const [st, setSt] = useState<Win>("mix");
  const trio = [TRIPS[0], TRIPS[1], TRIPS[5]]; // 당일 · 1박 · 7일 이상
  return (
    <main className="mx-auto max-w-md space-y-8 p-4 pb-16">
      <section>
        <h2 className="mb-1 font-title text-lg">실제 동네 집 (MiniHouse, 적용됨)</h2>
        <ul className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-x-4 gap-y-5">
          {TRIPS.map((t) => <MiniHouse key={t.id} t={t} onRemove={() => {}} onPaint={() => {}} href="#" />)}
        </ul>
      </section>
      <section>
        <h2 className="mb-1 font-title text-lg">선 비교</h2>
        <p className="mb-3 text-xs text-ink/55">지금 선 2 · 얇은 선 1.2 · 선 없음 (같은 집)</p>
        {([["지금 (선 2)", ""], ["얇은 선 (1.2)", "[&_svg_*]:[stroke-width:1.2px]"], ["선 없음", "[&_svg_*]:[stroke:none]"]] as const).map(([n, cls]) => (
          <div key={n} className={`mb-4 ${cls}`}>
            <p className="mb-1 text-sm text-ink/70">{n}</p>
            <ul className="grid grid-cols-[repeat(3,minmax(0,1fr))] gap-2">{[TRIPS[1], TRIPS[5], { id: "jpx", name: "도쿄", region: "jp", start_date: ymd(4), end_date: ymd(6) }, { id: "phx", name: "세부", region: "ph", start_date: ymd(2), end_date: ymd(5) }, { id: "mnx", name: "몽골", region: "mn", start_date: ymd(40), end_date: ymd(48) }, { id: "aex", name: "두바이", region: "ae", start_date: ymd(9), end_date: ymd(12) }].map((t) => <li key={t.id}><HouseArt t={t} /></li>)}</ul>
          </div>))}
      </section>
      <section>
        <h2 className="mb-1 font-title text-lg">해외 집 · 여행 기간별</h2>
        <p className="mb-3 text-xs text-ink/55">당일 · 1~6박 · 7일 이상</p>
        {([["jp", "일본"], ["cn", "중화권 (대만)"], ["eu", "유럽 (프랑스)"], ["us", "미국"], ["sea", "동남아 (필리핀)"], ["mn", "몽골"], ["me", "중동 (두바이)"]] as const).map(([lk, n]) => {
          const r = { jp: "jp", cn: "tw", eu: "fr", us: "us", sea: "ph", mn: "mn", me: "ae" }[lk];
          return <div key={lk} className="mb-4">
            <p className="mb-1 text-sm text-ink/70">{n}</p>
            <ul className="grid grid-cols-[repeat(3,minmax(0,1fr))] gap-2">{[[0, 0], [3, 5], [20, 33]].map(([a, b]) => (
              <li key={a}><HouseArt t={{ id: `${lk}${a}`, name: n, region: r, start_date: ymd(a), end_date: ymd(b) }} /></li>))}</ul>
          </div>;
        })}
      </section>
      <section>
        <h2 className="mb-1 font-title text-lg">정리한 집</h2>
        <div className="mb-3 flex flex-wrap gap-1.5">{WINS.map(([k, n]) => (
          <button key={k} onClick={() => setSt(k)} className={`compact rounded-full px-3 py-1 text-sm ${st === k ? "bg-ink text-paper" : "ring-1 ring-ink/15"}`}>{n}</button>))}</div>
        <ul className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-x-4 gap-y-5">
          {TRIPS.map((t) => <Card key={t.id} t={t} st={st} />)}
        </ul>
      </section>
      <section>
        <h2 className="mb-1 font-title text-lg">창문 고르기</h2>
        <p className="mb-3 text-xs text-ink/55">당일 · 1~6박 · 7일 이상이 같은 창</p>
        {WINS.map(([k, n]) => (
          <div key={k} className="mb-4">
            <p className="mb-1 text-sm text-ink/70">{n}</p>
            <ul className="grid grid-cols-[repeat(3,minmax(0,1fr))] gap-2">{trio.map((t) => <li key={t.id}><NewHouse t={t} st={k} /></li>)}</ul>
          </div>))}
      </section>
    </main>
  );
}
