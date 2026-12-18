// 동네의 작은 집 한 채 (첫 화면 · /lab/overseas · /lab/town)
// 12-18 정리: 모든 면에 같은 잉크 선(2) · 크기 3종(당일 좁은 집 창 하나 / 1~6박 창 둘 / 7일 이상 날개집 = 가운데 2층 + 처마 + 양옆 별채, 창살 없는 아치 창)
// 나라 지붕 8종: 국내·일본·중화권·유럽·미국·동남아(밝은 볏짚 + 모래톱·물결) · 12-18 몽골 게르(창 없음·주황 나무문·벽돌 띠, 7일 이상 = 게르 캠프 세 채) · 중동 돔(금빛 돔·청록 난간·뾰족 아치 창)
// 해외 집 = 국내와 같은 크기 3종 + 나라 지붕(ForeignRoof, 같은 선 굵기, 몸체에 맞춰 늘이고 줄임)
// 색: 벽 미색 #FFFAF3 · 문·굴뚝·별채 지붕 = 지붕색 + 잉크 · 짐 가방·선물은 팔레트 색
// 문 앞: D-7~D-2 짐 가방 하나 · D-1 둘 · 여행 중 문 열림 / 놀러 간 집은 선물 상자. 🎨 ✕ 대신 ⋯ 메뉴(PC 마우스 올림·오른쪽 클릭 / 폰 꾹 누르기)
import { useRef, useState } from "react";
import { matText } from "@/lib/presence";
import { ROOF } from "@/components/House";
import { flagOf, isAbroad, lookOf, type Look } from "@/lib/region";
import { tripDays } from "@/lib/when";
import { PaintDef, paintFill, type Paint } from "@/components/RoofPaint";

export type Entry = { id: string; name: string; start_date?: string; end_date?: string; region?: string };

const L = { stroke: "var(--color-ink)", strokeWidth: 2, strokeLinejoin: "round" as const };
// 색 (12-18 다듬기): 벽 = 따뜻한 미색(살구 바탕과 어울리게) · 어두운 칸(문·굴뚝·별채 지붕) = 지붕색 + 잉크(검정 대신) · 소품은 팔레트 색만
const WALL = "#FFFAF3";
const deep = (c: string) => `color-mix(in srgb, ${c} 68%, var(--color-ink))`;
const ddayOf = (ymd: string) => { const [y, m, d] = ymd.split("-").map(Number); const n = new Date(); return Math.round((new Date(y, m - 1, d).getTime() - new Date(n.getFullYear(), n.getMonth(), n.getDate()).getTime()) / 864e5); };
const sq = (x: number) => <rect key={x} x={x} y="56" width="17" height="14" rx="1.5" style={{ fill: "var(--color-blush)" }} {...L} />;
const arch = (x: number, bottom: number) => <path key={`${x}-${bottom}`} d={`M${x} ${bottom}V${bottom - 10.5}a6.5 6.5 0 0 1 13 0V${bottom}z`} style={{ fill: "var(--color-blush)" }} {...L} />;
function Bag({ x, c }: { x: number; c: string }) {
  return <g transform={`translate(${x} 0)`} aria-hidden>
    <path d="M-2.5 79v-3h5v3" fill="none" stroke="var(--color-ink)" strokeWidth="1.7" strokeLinejoin="round" />
    <rect x="-6" y="79" width="12" height="11.5" rx="2" fill={c} stroke="var(--color-ink)" strokeWidth="1.7" />
  </g>;
}
function Gift({ x }: { x: number }) {
  return <g transform={`translate(${x} 85)`} aria-hidden>
    <rect x="-8" y="-4" width="16" height="11" rx="1" fill="var(--color-brick)" stroke="var(--color-ink)" strokeWidth="1.7" />
    <rect x="-9" y="-7" width="18" height="4.5" rx="1" fill="var(--color-brick)" stroke="var(--color-ink)" strokeWidth="1.7" />
    <rect x="-1.6" y="-7" width="3.2" height="14" fill="var(--color-m3)" />
    <path d="M0 -7 C-6 -13 -9 -8 -4 -7Z M0 -7 C6 -13 9 -8 4 -7Z" fill="var(--color-m3)" stroke="var(--color-ink)" strokeWidth="1.2" />
  </g>;
}

// 나라 지붕 (처마 y=47, 몸체 x 18~102). 무늬 줄은 얇게
const thin = { stroke: "var(--color-ink)", strokeOpacity: 0.35, strokeWidth: 1.2 };
function ForeignRoof({ look }: { look: Exclude<Look, "kr"> }) {
  const fill = { fill: ROOF[look].fill };
  if (look === "jp") return <g>
    <path d="M42 16H78C82 31 93 40 112 43V49H8V43C27 40 38 31 42 16Z" style={fill} {...L} />
    <rect x="38" y="11" width="44" height="6" rx="2" style={fill} {...L} />
    <path d="M38 30H82M24 39H96" fill="none" {...thin} />
  </g>;
  if (look === "cn") return <g>
    <path d="M34 19H86C89 34 99 41 113 36L106 49H14L7 36C21 41 31 34 34 19Z" style={fill} {...L} />
    <rect x="30" y="13" width="60" height="6.5" rx="1.5" style={{ fill: "var(--color-brick)" }} {...L} />
    <path d="M30 30H90M22 40H98" fill="none" {...thin} />
  </g>;
  if (look === "eu") return <g>
    <rect x="80" y="8" width="9" height="16" style={{ fill: deep("var(--color-m1)") }} {...L} />
    <path d="M30 14H90L105 49H15Z" style={fill} {...L} />
    <rect x="27" y="10" width="66" height="5" rx="1" style={{ fill: "var(--color-ink)" }} {...L} />
    <path d="M52 41V30L60 24L68 30V41Z" fill={WALL} {...L} />
    <rect x="55.5" y="31" width="9" height="8" rx="1" style={{ fill: "var(--color-blush)" }} {...L} strokeWidth={1.6} />
  </g>;
  if (look === "us") return <g>
    <path d="M38 9H82L99 27L110 49H10L21 27Z" style={fill} {...L} />
    <path d="M23 29H97" fill="none" {...thin} />
    <circle cx="60" cy="27" r="6.5" style={{ fill: "var(--color-blush)" }} {...L} />
    <path d="M60 20.5V33.5M53.5 27H66.5" stroke="var(--color-ink)" strokeWidth="1.2" />
  </g>;
  if (look === "mn") return <g>
    <path d="M12 49C16 33 36 22 60 19C84 22 104 33 108 49Z" style={fill} {...L} />
    <path d="M15 44C21 34 38 26 60 24C82 26 99 34 105 44" fill="none" stroke="var(--color-brick)" strokeWidth="3" strokeLinecap="round" />
    <rect x="51" y="13" width="18" height="7" rx="2" style={{ fill: "var(--color-m3)" }} {...L} />
  </g>;
  if (look === "me") return <g>
    <path d="M60 13V22" stroke="var(--color-ink)" strokeWidth="2" strokeLinecap="round" />
    <circle cx="60" cy="12" r="2.2" style={fill} {...L} strokeWidth={1.6} />
    <path d="M45 40C45 28 52 22 60 21C68 22 75 28 75 40Z" style={fill} {...L} />
    <rect x="14" y="39" width="92" height="9" rx="1" style={{ fill: "var(--color-m5)" }} {...L} />
  </g>;
  return <g>
    <path d="M110 91C109 70 110 50 106 34" fill="none" stroke="var(--color-ink)" strokeWidth="2" strokeLinecap="round" />
    <path d="M106 33C99 25 92 26 88 32C94 29 100 30 106 33ZM106 33C112 25 117 26 119 31C115 29 111 30 106 33ZM106 33C104 23 99 19 94 19C99 23 103 27 106 33Z" style={{ fill: "var(--color-m5)" }} {...L} strokeWidth={1.6} />
    <path d="M60 6L112 47L106 51L100 47L94 51L88 47L82 51L76 47L70 51L64 47L58 51L52 47L46 51L40 47L34 51L28 47L22 51L16 47L8 47Z" style={fill} {...L} />
    <path d="M60 10V47M48 18L40 47M72 18L80 47M36 28L28 47M84 28L92 47" fill="none" {...thin} />
  </g>;
}

// 집 그림만
export function HouseArt({ t, paint, gift }: { t: Entry; paint?: Paint; gift?: boolean }) {
  const hue = [...t.id].reduce((a, c) => a + c.charCodeAt(0), 0) % 6, pid = `rp-${t.id}`;
  const base = paint?.c ?? `var(--color-m${hue})`, roof = paint ? paintFill(pid, paint) : base, dark = deep(base);
  const look = lookOf(t.region);
  const days = t.start_date && t.end_date ? tripDays({ start_date: t.start_date, end_date: t.end_date }) : 2;
  const d = t.start_date ? ddayOf(t.start_date) : 99, during = d <= 0 && !!t.end_date && ddayOf(t.end_date) >= 0;
  const door = (x: number, top: number) => during
    ? <><path d={`M${x} 91V${top}a8 8 0 0 1 16 0v${91 - top}z`} fill="var(--color-ink)" {...L} /><path d={`M${x} 91V${top}l-5 2v${91 - top}z`} style={{ fill: base }} {...L} /></>
    : <path d={`M${x} 91V${top}a8 8 0 0 1 16 0v${91 - top}z`} style={{ fill: dark }} {...L} />;
  const front = (a: number, b: number) => gift ? <Gift x={a + 2} /> : <>{d >= 1 && d <= 7 && <Bag x={a} c="var(--color-m3)" />}{d === 1 && <Bag x={b} c="var(--color-m1)" />}</>;
  const defs = paint && <defs><PaintDef id={pid} paint={paint} /></defs>;

  // 해외 집: 국내와 같은 크기 3종 + 나라 지붕(ForeignRoof 는 1~6박 몸체 기준 → 폭·높이를 맞춰 늘이고 줄임, 선 굵기는 그대로)
  if (look !== "kr") {
    const fill = ROOF[look].fill, fdark = deep(fill);
    // 나라 지붕은 1~6박 몸체 기준 그림 → 가로세로 같은 비율로 줄여 곡선이 찌그러지지 않게 (선 굵기는 그대로)
    const fit = (cx: number, eave: number, k: number) => <g transform={`translate(${cx} ${eave}) scale(${k}) translate(-60 -47)`} className="[&_*]:[vector-effect:non-scaling-stroke]"><ForeignRoof look={look} /></g>;
    // 나라별 포인트 하나: 일본 장지 미닫이문 · 중화권 붉은 문 + 처마 등 · 유럽 덧창 · 미국 문 위 차양 (동남아는 야자수)
    const fdoor = (x: number, top: number) => look === "mn"
      ? (during ? <rect x={x} y={top - 4} width="16" height={95 - top} fill="var(--color-ink)" {...L} />
        : <g><rect x={x} y={top - 4} width="16" height={95 - top} style={{ fill: "var(--color-m3)" }} {...L} /><rect x={x + 3} y={top} width="10" height={87 - top} fill="none" stroke="var(--color-ink)" strokeWidth="1.3" /></g>)
      : look === "jp"
      ? <g>{during ? <rect x={x} y={top - 6} width="16" height={97 - top} fill="var(--color-ink)" {...L} />
          : <><rect x={x} y={top - 6} width="16" height={97 - top} fill="#FBF3E6" {...L} />
            <path d={`M${x + 8} ${top - 6}V91M${x} ${top + 4}H${x + 16}M${x} ${top + 14}H${x + 16}`} stroke="var(--color-ink)" strokeWidth="1.2" /></>}</g>
      : look === "cn" ? (during ? door(x, top) : <path d={`M${x} 91V${top}a8 8 0 0 1 16 0v${91 - top}z`} style={{ fill: "var(--color-brick)" }} {...L} />)
      : <>{door(x, top)}{look === "us" && top <= 71 && <polygon points={`${x - 4},${top - 9} ${x + 20},${top - 9} ${x + 16},${top - 15} ${x},${top - 15}`} style={{ fill }} {...L} />}</>;
    // 동남아: 집 아래 모래톱 + 물결 한 줄 (해변 느낌, 카드 칸은 그대로) · 중동: 뾰족 아치 창 · 몽골: 창 없이 주황 나무문
    const beach = look === "sea" && <g aria-hidden><path d="M2 93C24 86 96 86 118 93V96H2Z" fill="#F3E1B6" {...L} strokeWidth={1.6} />
      <path d="M4 98.5q4-2.5 8 0t8 0t8 0M92 98.5q4-2.5 8 0t8 0t8 0" fill="none" stroke="var(--color-m1)" strokeWidth="1.5" strokeLinecap="round" /></g>;
    const pointed = (x: number, bottom: number) => <path key={x} d={`M${x} ${bottom}V${bottom - 9}Q${x} ${bottom - 15} ${x + 6.5} ${bottom - 18}Q${x + 13} ${bottom - 15} ${x + 13} ${bottom - 9}V${bottom}Z`} style={{ fill: "var(--color-blush)" }} {...L} />;
    const lanterns = (xs: number[], y: number) => look === "cn" && xs.map((x) => <g key={x}><path d={`M${x} ${y - 5}v3`} stroke="var(--color-ink)" strokeWidth="1.4" /><ellipse cx={x} cy={y + 1.5} rx="3.6" ry="4.2" style={{ fill: "var(--color-brick)" }} {...L} strokeWidth={1.6} /></g>);
    const shut = (xs: number[]) => look === "eu" && xs.map((x) => <g key={`s${x}`}><rect x={x - 5} y="56" width="4" height="14" rx=".8" style={{ fill }} {...L} strokeWidth={1.6} /><rect x={x + 18} y="56" width="4" height="14" rx=".8" style={{ fill }} {...L} strokeWidth={1.6} /></g>);
    // 몽골 7일 이상 = 게르 캠프(작은 게르 둘 + 가운데 큰 게르). 게르 한 채: 둥근 벽 + 천막 지붕 + 벽돌 띠 + 천창
    const ger = (cx: number, w: number, top: number) => <g key={cx}>
      <rect x={cx - w / 2} y={top} width={w} height={91 - top} rx="3" fill={WALL} {...L} />
      <path d={`M${cx - w / 2} ${top + (91 - top) * 0.32}H${cx + w / 2}`} stroke="var(--color-brick)" strokeWidth="2.6" />
      <path d={`M${cx - w / 2 - 4} ${top + 2}C${cx - w / 2} ${top - w * 0.2} ${cx - w * 0.2} ${top - w * 0.33} ${cx} ${top - w * 0.35}C${cx + w * 0.2} ${top - w * 0.33} ${cx + w / 2} ${top - w * 0.2} ${cx + w / 2 + 4} ${top + 2}Z`} style={{ fill }} {...L} />
      <rect x={cx - w * 0.1} y={top - w * 0.35 - 5} width={w * 0.2} height="5.5" rx="1.5" style={{ fill: "var(--color-m3)" }} {...L} strokeWidth={1.6} />
    </g>;
    if (days >= 7 && look === "mn") return (
      <svg viewBox="0 0 120 100" className="w-full" role="img" aria-label={`${t.name} 집`}>
        {ger(19, 28, 70)}{ger(101, 28, 70)}
        {ger(60, 56, 54)}
        {fdoor(52, 72)}
        {front(80, 30)}
      </svg>
    );
    if (days >= 7) return ( // 날개집: 가운데 2층 + 나라 지붕, 층 사이 처마·양옆 별채는 나라 색
      <svg viewBox="0 0 120 100" className="w-full" role="img" aria-label={`${t.name} 집`}>
        {beach}
        <rect x="5" y="65" width="26" height="26" fill={WALL} {...L} />
        <rect x="89" y="65" width="26" height="26" fill={WALL} {...L} />
        <polygon points="1,66 11,57 31,57 31,66" style={{ fill: fdark }} {...L} />
        <polygon points="89,57 109,57 119,66 89,66" style={{ fill: fdark }} {...L} />
        <rect x="31" y="32" width="58" height="59" fill={WALL} {...L} />
        {fit(60, 33, 0.72)}
        {look === "me" ? <>{pointed(40, 53)}{pointed(67, 53)}</> : look !== "mn" && <>{arch(40, 53)}{arch(67, 53)}</>}
        <polygon points="31,55 89,55 101,64 19,64" style={{ fill }} {...L} />
        {look === "me" ? <>{pointed(11.5, 86)}{pointed(95.5, 86)}{pointed(65.5, 86)}</> : look !== "mn" && <>{arch(11.5, 86)}{arch(95.5, 86)}{arch(65.5, 86)}</>}
        {fdoor(38, 76)}
        {lanterns([7.5, 112.5], 70)}
        {front(60, 18)}
      </svg>
    );
    const day = days === 1, x0 = day ? 30 : 18, W = day ? 60 : 84, k = day ? 0.76 : 1, wins = day ? [x0 + 7] : [26, 77], dx = day ? x0 + W - 22 : 52;
    return (
      <svg viewBox="0 0 120 100" className="w-full" role="img" aria-label={`${t.name} 집`}>
        {beach}
        {look !== "sea" && fit(60, 47, k)}
        <rect x={x0} y="47" width={W} height="44" rx={look === "mn" ? 3 : 0} fill={WALL} {...L} />
        {look === "mn" && <path d={`M${x0} 60H${x0 + W}`} stroke="var(--color-brick)" strokeWidth="3" />}
        {look === "sea" && fit(60, 47, k)}{/* 초가 술 장식은 벽 위로 늘어진다 */}
        {shut(wins)}{look === "me" ? wins.map((x) => pointed(x + 2, 72)) : look !== "mn" && wins.map(sq)}
        {fdoor(dx, 71)}
        {lanterns(day ? [x0 + 2, x0 + W - 2] : [x0 + 1, x0 + W - 1], 52)}
        {front(day ? dx + 24 : 80, day ? x0 + W - 32 : 93)}
      </svg>
    );
  }
  if (days >= 7) return (
    <svg viewBox="0 0 120 100" className="w-full" role="img" aria-label={`${t.name} 집`}>
      {defs}
      <rect x="5" y="65" width="26" height="26" fill={WALL} {...L} />
      <rect x="89" y="65" width="26" height="26" fill={WALL} {...L} />
      <polygon points="1,66 11,57 31,57 31,66" style={{ fill: dark }} {...L} />
      <polygon points="89,57 109,57 119,66 89,66" style={{ fill: dark }} {...L} />
      <polygon points="31,35 60,10 89,35 89,91 31,91" fill={WALL} {...L} />
      <polygon points="60,3 97,35 97,41 60,10 23,41 23,35" style={{ fill: roof }} {...L} />
      {arch(40, 50)}{arch(67, 50)}
      <polygon points="31,55 89,55 101,64 19,64" style={{ fill: roof }} {...L} />
      {arch(11.5, 86)}{arch(95.5, 86)}{arch(65.5, 86)}
      {door(38, 76)}
      {front(60, 18)}
    </svg>
  );
  const day = days === 1, W = day ? 60 : 84, x0 = (120 - W) / 2, doorX = day ? x0 + W - 22 : 52;
  return (
    <svg viewBox="0 0 120 100" className="w-full" role="img" aria-label={`${t.name} 집`}>
      {defs}
      <rect x={x0 + W - 22} y="16" width="10" height="24" style={{ fill: dark }} {...L} />
      <polygon points={`60,8 ${x0 + W + 7},47 ${x0 - 7},47`} style={{ fill: roof }} {...L} />
      <rect x={x0} y="47" width={W} height="44" fill={WALL} {...L} />
      {(day ? [x0 + 7] : [x0 + 8, x0 + W - 25]).map(sq)}
      {door(doorX, 71)}
      {front(doorX + 24, doorX + 38 > x0 + W ? doorX - 10 : doorX + 38)}
    </svg>
  );
}

// 카드 한 칸: 집 + 이름 띠 + D-day. 메뉴(지붕 꾸미기·빼기)는 PC ⋯ / 폰 꾹 누르기
// gift = 놀러 간 집(집들이 링크 /w/<코드>로, href): 문 앞에 선물 상자
export default function MiniHouse({ t, onRemove, paint, onPaint, href, gift }: { t: Entry; onRemove: () => void; paint?: Paint; onPaint?: () => void; href?: string; gift?: boolean }) {
  const [menu, setMenu] = useState(false), timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined), held = useRef(false);
  const tag = t.start_date && t.end_date ? matText({ start_date: t.start_date, end_date: t.end_date }) : "";
  const canPaint = !!onPaint && lookOf(t.region) === "kr";
  const stop = () => clearTimeout(timer.current);
  return (
    <li className="group relative">
      <a href={href ?? `/t/${t.id}`} onClick={(e) => { if (held.current) { e.preventDefault(); held.current = false; } }}
        onContextMenu={(e) => { e.preventDefault(); setMenu(true); }}
        onTouchStart={() => { held.current = false; timer.current = setTimeout(() => { held.current = true; setMenu(true); }, 450); }}
        onTouchMove={stop} onTouchEnd={stop} onTouchCancel={stop}
        className="block select-none rounded-xl pb-1 transition [-webkit-touch-callout:none] hover:-translate-y-0.5">
        <HouseArt t={t} paint={paint} gift={gift} />
        <span className="mx-auto -mt-1 block w-[92%] rounded bg-ink px-2 py-1 text-center text-sm text-paper"><span className="block truncate">{isAbroad(t.region) && `${flagOf(t.region!)} `}{t.name}</span></span>
        {tag && <span className="mt-1 block text-center text-xs text-brick">{tag}</span>}
      </a>
      <button aria-label={`${t.name} 메뉴`} onClick={() => setMenu(!menu)}
        className="compact absolute right-0 top-0 hidden h-8 w-8 items-center justify-center rounded-full text-ink/50 opacity-0 transition hover:bg-paper focus:opacity-100 group-hover:opacity-100 [@media(hover:hover)]:flex">
        <svg viewBox="0 0 20 20" className="h-4 w-4" fill="currentColor" aria-hidden><circle cx="4" cy="10" r="1.6" /><circle cx="10" cy="10" r="1.6" /><circle cx="16" cy="10" r="1.6" /></svg>
      </button>
      {menu && <>
        <div className="fixed inset-0 z-10" onClick={() => setMenu(false)} />
        <div role="menu" className="absolute right-1 top-8 z-20 w-36 overflow-hidden rounded-lg bg-white text-sm shadow-lg ring-1 ring-ink/10">
          {canPaint && <button role="menuitem" className="block w-full px-3 py-2 text-left hover:bg-blush/50" onClick={() => { setMenu(false); onPaint!(); }}>지붕 꾸미기</button>}
          <button role="menuitem" title="동네 목록에서만 빼요 (집은 그대로)" className="block w-full px-3 py-2 text-left text-ink/60 hover:bg-blush/50" onClick={() => { setMenu(false); onRemove(); }}>{gift ? "목록에서 빼기" : "동네에서 빼기"}</button>
        </div>
      </>}
    </li>
  );
}
