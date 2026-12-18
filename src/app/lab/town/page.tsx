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
    <path d="M-2.5 79v-3h5v3" fill="none" stroke="var(--color-ink)" strokeWidth="1.7" strokeLinejoin="round" />
    <rect x="-6" y="79" width="12" height="11.5" rx="2" fill={c} stroke="var(--color-ink)" strokeWidth="1.7" />
  </g>;
}

// 정리한 집: 지금 그림체(삼각 지붕·창문·아치 문) 그대로, 모든 면에 같은 잉크 선(2, 둥근 모서리) · 폭 3단 · 문 앞 D-day
type Long = "wide" | "tall" | "wing" | "house2" | "c1" | "c2" | "c3" | "d" | "e" | "e1" | "e2" | "e3";
function NewHouse({ t, long = "e" }: { t: Entry; long?: Long }) {
  const days = tripDays({ start_date: t.start_date!, end_date: t.end_date! }), h = hash(t.id);
  if (days >= 7 && long !== "wide") return <LongHouse t={t} kind={long} />;
  const W = days === 1 ? 60 : days < 7 ? 84 : 104, x0 = (120 - W) / 2;
  const roof = `var(--color-m${h % 6})`, dark = `color-mix(in srgb, ${roof} 70%, black)`;
  const wins = days === 1 ? [x0 + 7] : days < 7 ? [x0 + 8, x0 + W - 25] : [x0 + 7, x0 + W - 50, x0 + W - 24]; // 창문 = 1·2·3 (사람 수와 무관)
  const doorX = days < 7 ? (days === 1 ? x0 + W - 22 : 52) : x0 + 31;
  const d = dday(t), during = d <= 0, L = { stroke: "var(--color-ink)", strokeWidth: 2, strokeLinejoin: "round" as const };
  return (
    <svg viewBox="0 0 120 100" className="w-full" role="img" aria-label={`${t.name} 집`}>
      <rect x={x0 + W - 22} y="16" width="10" height="24" style={{ fill: dark }} {...L} />
      <polygon points={`60,8 ${x0 + W + 7},47 ${x0 - 7},47`} style={{ fill: roof }} {...L} />
      <rect x={x0} y="47" width={W} height="44" fill="#fff" {...L} />
      {wins.map((x) => <rect key={x} x={x} y="56" width="17" height="14" rx="1.5" style={{ fill: "var(--color-blush)" }} {...L} />)}
      {during
        ? <><path d={`M${doorX} 91V71a8 8 0 0 1 16 0v20z`} fill="var(--color-ink)" {...L} /><path d={`M${doorX} 91V71l-5 2v20z`} style={{ fill: roof }} {...L} /></>
        : <path d={`M${doorX} 91V71a8 8 0 0 1 16 0v20z`} style={{ fill: roof }} {...L} />}
      {d >= 1 && d <= 7 && <Suitcase x={doorX + 24} c="#F3C969" />}
      {d === 1 && <Suitcase x={doorX + 38 > x0 + W ? doorX - 10 : doorX + 38} c="var(--color-m1)" />}
    </svg>
  );
}

// 7일 이상 집: A 2층(폭은 1~6박과 같고 한 층 더) / B 곁채(1~6박보다 작은 본채 + 낮은 지붕 별채)
function LongHouse({ t, kind }: { t: Entry; kind: Exclude<Long, "wide"> }) {
  const h = hash(t.id), roof = `var(--color-m${h % 6})`, dark = `color-mix(in srgb, ${roof} 70%, black)`;
  const d = dday(t), during = d <= 0, L = { stroke: "var(--color-ink)", strokeWidth: 2, strokeLinejoin: "round" as const };
  const win = (x: number, y: number) => <rect key={`${x}-${y}`} x={x} y={y} width="17" height="14" rx="1.5" style={{ fill: "var(--color-blush)" }} {...L} />;
  const door = (x: number, top = 71) => during
    ? <><path d={`M${x} 91V${top}a8 8 0 0 1 16 0v${91 - top}z`} fill="var(--color-ink)" {...L} /><path d={`M${x} 91V${top}l-5 2v${91 - top}z`} style={{ fill: roof }} {...L} /></>
    : <path d={`M${x} 91V${top}a8 8 0 0 1 16 0v${91 - top}z`} style={{ fill: roof }} {...L} />;
  // C 2층 단독주택(12-18 사용자 참고 그림): 좁은 2층(박공 지붕·창문 하나)을 가운데 얹고, 층 사이에 1층 폭 전체 처마 지붕, 1층은 문 + 창문 하나
  const pane = (x: number, y: number, w: number, hh: number) => <g key={`p${x}-${y}`}>
    <rect x={x} y={y} width={w} height={hh} rx="1.5" style={{ fill: "var(--color-blush)" }} {...L} />
    <path d={`M${x + w / 2} ${y}v${hh}M${x} ${y + hh / 2}h${w}`} stroke="var(--color-ink)" strokeWidth="1.4" /></g>;
  // D 2층 상자집(12-18 사용자 참고 그림 3): 위아래 같은 폭 · 층 사이 띠 · 가로로 긴 창(2층 둘, 1층 넓은 창 하나) + 문
  const wide = (x: number, y: number, w: number, n: number) => <g key={`w${x}-${y}`}>
    <rect x={x} y={y} width={w} height="11" rx="1.5" style={{ fill: "var(--color-blush)" }} {...L} />
    {Array.from({ length: n - 1 }, (_, i) => <path key={i} d={`M${x + (w / n) * (i + 1)} ${y}v11`} stroke="var(--color-ink)" strokeWidth="1.4" />)}</g>;
  // E 양날개 집(12-18 사용자 참고 그림 4): 가운데 높은 2층(V자 지붕 띠·세로 창 둘) + 층 사이 처마 + 양옆 낮은 별채(창 하나씩)
  // 창문 모양: 0 = 지금 네모 / 1 = 아치(문과 맞춤) / 2 = 창턱 + 빛 빗금 / 3 = 가는 십자 창살 + 창턱. 크기는 한 가지(w×h)
  const pretty = (x: number, y: number, w: number, h: number, st: number) => {
    const glass = { fill: "var(--color-blush)" }, r = w / 2;
    return <g key={`e${x}-${y}`}>
      {st === 1 ? <path d={`M${x} ${y + h}V${y + r}a${r} ${r} 0 0 1 ${w} 0V${y + h}z`} style={glass} {...L} />
        : <rect x={x} y={y} width={w} height={h} rx={st ? 1 : 1.5} style={glass} {...L} />}
      {st === 1 && <path d={`M${x + r} ${y + 1}V${y + h}`} stroke="var(--color-ink)" strokeWidth="1.3" />}
      {st === 2 && <path d={`M${x + 3} ${y + h - 4}l${w * 0.45} ${-(h - 7)}`} stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />}
      {st === 3 && <path d={`M${x + r} ${y}V${y + h}M${x} ${y + h / 2}H${x + w}`} stroke="var(--color-ink)" strokeWidth="1.2" />}
      {(st === 2 || st === 3) && <rect x={x - 2} y={y + h} width={w + 4} height="2.6" rx=".8" fill="#fff" {...L} strokeWidth={1.6} />}
    </g>;
  };
  if (kind === "e" || kind === "e1" || kind === "e2" || kind === "e3") { const st = kind === "e" ? 0 : Number(kind[1]); const ww = 13, wh = st === 1 ? 17 : 14; return (
    <svg viewBox="0 0 120 100" className="w-full" role="img" aria-label={`${t.name} 집`}>
      <rect x="5" y="65" width="26" height="26" fill="#fff" {...L} />
      <rect x="89" y="65" width="26" height="26" fill="#fff" {...L} />
      <polygon points="1,66 11,57 31,57 31,66" style={{ fill: dark }} {...L} />
      <polygon points="89,57 109,57 119,66 89,66" style={{ fill: dark }} {...L} />
      <polygon points="31,35 60,10 89,35 89,91 31,91" fill="#fff" {...L} />
      <polygon points="60,3 97,35 97,41 60,10 23,41 23,35" style={{ fill: roof }} {...L} />
      {st === 0 ? <><rect x="39" y="34" width="15" height="19" rx="1.5" style={{ fill: "var(--color-blush)" }} {...L} /><rect x="66" y="34" width="15" height="19" rx="1.5" style={{ fill: "var(--color-blush)" }} {...L} /></>
        : <>{pretty(40, 52 - wh - 2, ww, wh, st)}{pretty(67, 52 - wh - 2, ww, wh, st)}</>}
      <polygon points="31,55 89,55 101,64 19,64" style={{ fill: roof }} {...L} />
      {st === 0 ? <><rect x="11" y="71" width="14" height="10" rx="1.5" style={{ fill: "var(--color-blush)" }} {...L} /><rect x="95" y="71" width="14" height="10" rx="1.5" style={{ fill: "var(--color-blush)" }} {...L} /><rect x="62" y="70" width="20" height="13" rx="1.5" style={{ fill: "var(--color-blush)" }} {...L} /></>
        : <>{pretty(11.5, 86 - wh, ww, wh, st)}{pretty(95.5, 86 - wh, ww, wh, st)}{pretty(65.5, 86 - wh, ww, wh, st)}</>}
      {door(38, 76)}
      {d >= 1 && d <= 7 && <Suitcase x={60} c="#F3C969" />}
      {d === 1 && <Suitcase x={18} c="var(--color-m1)" />}
    </svg>
  ); }
  if (kind === "d") return (
    <svg viewBox="0 0 120 100" className="w-full" role="img" aria-label={`${t.name} 집`}>
      <rect x="74" y="9" width="9" height="18" style={{ fill: dark }} {...L} />
      <rect x="27" y="30" width="66" height="61" fill="#fff" {...L} />
      <polygon points="60,4 102,31 18,31" style={{ fill: roof }} {...L} />
      <rect x="27" y="58" width="66" height="4" style={{ fill: dark }} {...L} />
      {wide(33, 39, 23, 2)}{wide(64, 39, 23, 2)}
      {wide(33, 70, 30, 3)}
      {door(71, 74)}
      {d >= 1 && d <= 7 && <Suitcase x={63} c="#F3C969" />}
      {d === 1 && <Suitcase x={50} c="var(--color-m1)" />}
    </svg>
  );
  if (kind === "c1" || kind === "c2" || kind === "c3") return (
    <svg viewBox="0 0 120 100" className="w-full" role="img" aria-label={`${t.name} 집`}>
      <rect x="18" y="60" width="84" height="31" fill="#fff" {...L} />
      <rect x="66" y="7" width="9" height="18" style={{ fill: dark }} {...L} />
      <rect x="27" y="27" width="54" height="24" fill="#fff" {...L} />
      <polygon points="54,3 92,28 16,28" style={{ fill: roof }} {...L} />
      <polygon points="22,48 98,48 111,61 9,61" style={{ fill: roof }} {...L} />
      {kind === "c1" && <>{pane(44, 31, 20, 15)}{pane(68, 67, 20, 15)}{door(34, 76)}</>}
      {kind === "c2" && <>{win(35, 33)}{win(57, 33)}{win(70, 69)}{door(34, 76)}</>}
      {kind === "c3" && <>{win(58, 33)}{win(26, 69)}{door(76, 76)}</>}
    </svg>
  );
  if (kind === "house2") return (
    <svg viewBox="0 0 120 100" className="w-full" role="img" aria-label={`${t.name} 집`}>
      <rect x="18" y="60" width="84" height="31" fill="#fff" {...L} />
      <rect x="66" y="7" width="9" height="18" style={{ fill: dark }} {...L} />
      <rect x="27" y="27" width="54" height="24" fill="#fff" {...L} />
      <polygon points="54,3 92,28 16,28" style={{ fill: roof }} {...L} />
      <polygon points="22,48 98,48 111,61 9,61" style={{ fill: roof }} {...L} />
      {win(45.5, 32)}
      {win(70, 69)}
      {door(34, 76)}
      {d >= 1 && d <= 7 && <Suitcase x={58} c="#F3C969" />}
      {d === 1 && <Suitcase x={26} c="var(--color-m1)" />}
    </svg>
  );
  if (kind === "tall") return (
    <svg viewBox="0 0 120 100" className="w-full" role="img" aria-label={`${t.name} 집`}>
      <rect x="80" y="6" width="10" height="22" style={{ fill: dark }} {...L} />
      <polygon points="60,2 109,34 11,34" style={{ fill: roof }} {...L} />
      <rect x="18" y="34" width="84" height="57" fill="#fff" {...L} />
      {win(26, 42)}{win(77, 42)}{win(26, 70)}{win(77, 70)}
      {door(52)}
      {d >= 1 && d <= 7 && <Suitcase x={46} c="#F3C969" />}
      {d === 1 && <Suitcase x={33} c="var(--color-m1)" />}
    </svg>
  );
  return (
    <svg viewBox="0 0 120 100" className="w-full" role="img" aria-label={`${t.name} 집`}>
      <rect x="56" y="16" width="10" height="22" style={{ fill: dark }} {...L} />
      <polygon points="44,8 87,47 1,47" style={{ fill: roof }} {...L} />
      <rect x="8" y="47" width="72" height="44" fill="#fff" {...L} />
      {win(16, 56)}
      {door(50)}
      <rect x="80" y="62" width="32" height="29" fill="#fff" {...L} />
      <polygon points="96,48 117,62 75,62" style={{ fill: dark }} {...L} />
      {win(88, 70)}
      {d >= 1 && d <= 7 && <Suitcase x={42} c="#F3C969" />}
      {d === 1 && <Suitcase x={29} c="var(--color-m1)" />}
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
        <p className="mb-3 text-xs text-ink/55">지금 그림체 그대로 · 선 굵기 하나로 · 폭 = 당일 · 1~6박 · 7일 이상 (창문 1·2·3) · 문 앞: D-7 가방 하나 · D-1 가방 둘 · 여행 중 문 열림. PC 는 마우스 올리면 ⋯, 폰은 꾹 누르기</p>
        <ul className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-x-4 gap-y-5">
          {TRIPS.map((t) => <Card key={t.id} t={t} />)}
        </ul>
      </section>
      <section>
        <h2 className="mb-1 font-title text-lg">7일 이상 집 고르기</h2>
        <p className="mb-3 text-xs text-ink/55">E 양날개 집 창문: 지금 · ① 아치 · ② 창턱 + 빛 · ③ 십자 창살 + 창턱 (크기 하나로)</p>
        {TRIPS.filter((t) => tripDays({ start_date: t.start_date!, end_date: t.end_date! }) >= 7).map((t) => (
          <ul key={t.id} className="mb-4 grid grid-cols-[repeat(2,minmax(0,1fr))] gap-3">
            {(["e", "e1", "e2", "e3"] as const).map((k) => <li key={k}><NewHouse t={t} long={k} />
              <span className="block text-center text-xs text-ink/60">{({ e: "E 지금 창", e1: "① 아치 창", e2: "② 창턱 + 빛", e3: "③ 십자 창살 + 창턱" } as Record<string, string>)[k]} · {t.name}</span></li>)}
          </ul>))}
      </section>
    </main>
  );
}
