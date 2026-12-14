"use client";
// 내 집(/me) 디자인 견본 6 — 동네 로고 집을 누르면 오는 "내 방" (가짜 데이터). 다른 AI 의견 반영(12-14).
// 방: 둥근 유리장(다녀온 집 모형) · 창밖 이웃집(이웃) · 벽걸이 일력(오늘 날짜, 장식) · 빈티지 책상 = 가계부(장부·계산기·영수증 꽂이, 메모에 받을/보낼) · 정면 돼지 저금통(송금)
// 1층 현관: 왼쪽 35% 집 밖 마당(우편함: 편지 + 자동 청구서) | 갈색 외벽선 | 오른쪽 실내 현관(아치 현관문 = 동네로 · 열쇠걸이 = 내 정보 · 여행 가방)
// 누를 수 있는 가구만 살짝 움직인다(움직임 줄이기면 멈춤) + 숫자 딱지 + 첫 방문 손글씨 안내(가구 3개)
import { useState, type ReactNode } from "react";
import { won } from "@/lib/money";
import { RoofShape } from "@/components/House";
import type { Look } from "@/lib/region";

type Trip = { name: string; look: Look; flag?: string; dates: string; color: string };
const trips: Trip[] = [
  { name: "도쿄 3박", look: "jp", flag: "🇯🇵", dates: "26.1.10", color: "var(--color-m1)" },
  { name: "강릉 1박 2일", look: "kr", dates: "25.12.20", color: "var(--color-m0)" },
  { name: "부산 당일치기", look: "kr", dates: "25.11.29", color: "var(--color-m2)" },
  { name: "세부 다이빙", look: "sea", flag: "🇵🇭", dates: "25.10.3", color: "var(--color-m3)" },
  { name: "파리", look: "eu", flag: "🇫🇷", dates: "25.6.1", color: "var(--color-m4)" },
  { name: "제주", look: "kr", dates: "25.4.12", color: "var(--color-m5)" },
  { name: "뉴욕", look: "us", flag: "🇺🇸", dates: "24.12.20", color: "var(--color-m1)" },
];
// 정산: 여행 집 + 구멍가게 영수증을 한데. 사람별로 묶어 "누구에게 얼마"
type Due = { who: string; amt: number; from: string; kind: "house" | "receipt"; date: string; lines: [string, number, number][] }; // amt > 0 받을 돈, < 0 보낼 돈 · lines: [항목, 금액, 내 몫(+낸 돈 −몫)]
const dues: Due[] = [
  { who: "민호", amt: 21000, from: "강릉 1박 2일", kind: "house", date: "12.21", lines: [["점심 (내가 냄)", 45000, 30000], ["카페 (서연이 냄)", 18000, -6000], ["저녁 (민호가 냄)", 60000, -20000]] },
  { who: "하늘", amt: -42500, from: "도쿄 3박", kind: "house", date: "1.13", lines: [["호텔 (하늘이 냄)", 170000, -42500]] },
  { who: "도윤", amt: -14000, from: "12/7 회식", kind: "receipt", date: "12.7", lines: [["고깃집 (도윤이 냄)", 42000, -14000]] },
  { who: "유나", amt: 8000, from: "유나 생일", kind: "receipt", date: "12.3", lines: [["케이크 (내가 냄)", 24000, 16000], ["브런치 (유나가 냄)", 24000, -8000]] },
];
// 정산 끝난 영수증 (세부내역도 볼 수 있게)
const done: Due[] = [
  { who: "서연", amt: 0, from: "부산 당일치기", kind: "house", date: "11.29", lines: [["돼지국밥 (내가 냄)", 36000, 24000], ["KTX (서연이 냄)", 60000, -20000], ["서연 → 나 송금", 4000, -4000]] },
  { who: "민호", amt: 0, from: "11/21 팀 점심", kind: "receipt", date: "11.21", lines: [["칼국수 (민호가 냄)", 27000, -9000], ["나 → 민호 송금", 9000, 9000]] },
];
const neighbors = [
  { name: "민호", color: "var(--color-m1)", n: 5 }, { name: "서연", color: "var(--color-m2)", n: 3 },
  { name: "하늘", color: "var(--color-m3)", n: 2 }, { name: "유나", color: "var(--color-m4)", n: 1 },
];
const letters = [
  { from: "민호", color: "var(--color-m1)", at: "12/14", where: "강릉 1박 2일", text: "강릉 너무 재밌었다! 다음엔 속초 가자 🌊", read: false },
  { from: "서연", color: "var(--color-m2)", at: "12/2", where: "부산 당일치기", text: "사진 사랑방에 올려놨어~", read: true },
];
type Open = null | "shelf" | "book" | "pay" | "friends" | "mail" | "write" | "keys";
const months: [string, number][] = [["7월", 182000], ["8월", 96000], ["9월", 410000], ["10월", 380000], ["11월", 128000], ["12월", 324000]];
const byFriend: [string, string, number, number][] = [["민호", "var(--color-m1)", 213000, 5], ["서연", "var(--color-m2)", 141000, 3], ["하늘", "var(--color-m3)", 296000, 2], ["유나", "var(--color-m4)", 40000, 1]];
const byCat: [string, number][] = [["식비", 268000], ["숙소", 220000], ["교통", 105000], ["입장/체험", 61000], ["모임 🧾", 46000]];
const ANIM = `
@keyframes wig { 0%,100% { transform: rotate(0) } 50% { transform: rotate(-12deg) } }
@keyframes sway { 0%,100% { transform: rotate(-4deg) } 50% { transform: rotate(3deg) } }
@keyframes glint { 0%,70%,100% { opacity: 0 } 80% { opacity: 1 } }
@media (prefers-reduced-motion: no-preference) {
  .a-wig { animation: wig 2.4s ease-in-out infinite; transform-origin: 0 100%; }
  .a-sway { animation: sway 3.2s ease-in-out infinite; transform-origin: 50% 0; }
  .a-glint { animation: glint 2.8s ease-in-out infinite; }
}`;
// 막대 한 줄 (가계부 판)
const Bar = ({ label, v, max, color = "var(--color-m2)", note }: { label: ReactNode; v: number; max: number; color?: string; note?: string }) => (
  <li className="grid grid-cols-[4.5rem_minmax(0,1fr)_auto] items-center gap-2 text-sm">
    <span className="truncate">{label}</span>
    <span className="h-3 rounded-full bg-ink/10"><span className="block h-3 rounded-full" style={{ width: `${(v / max) * 100}%`, background: color }} /></span>
    <span className="tabular-nums text-xs">{won(v)}{note && <span className="ml-1 text-ink/45">{note}</span>}</span>
  </li>);

// 영수증 한 장 (영수증 모음 · 자동 청구서 공용): 접힌 모양 = 누가 누구에게 얼마, 누르면 세부 항목
function Slip({ d, open, onToggle, bill = false }: { d: Due; open: boolean; onToggle: () => void; bill?: boolean }) {
  return (
    <li className="relative">
      <button onClick={onToggle} className={`block w-full bg-white px-3 pb-2 pt-2.5 text-left text-sm shadow-sm ${bill ? "ring-2 ring-brick/60" : "ring-1 ring-ink/10"}`}>
        {bill && <span className="absolute -right-1 -top-2 rotate-6 rounded border-2 border-brick bg-white px-1 text-[10px] text-brick">청구서</span>}
        <span className="flex items-center gap-2">
          <span>{d.kind === "house" ? "🏠" : "🧾"}</span>
          <span className="min-w-0 flex-1"><b>{d.amt === 0 ? `${d.who}${(d.who.charCodeAt(d.who.length - 1) - 0xac00) % 28 ? "과" : "와"} 정산` : d.amt > 0 ? `${d.who} → 나` : `나 → ${d.who}`}</b><span className="block truncate text-xs text-ink/50">{d.from} · {d.date}</span></span>
          <span className={`tabular-nums ${d.amt > 0 ? "text-m5" : d.amt < 0 ? "text-brick" : "text-ink/45"}`}>{d.amt ? won(Math.abs(d.amt)) : "정산 끝 ✓"}</span>
          <span className="text-xs text-ink/35">{open ? "▴" : "▾"}</span>
        </span>
        {open && <span className="mt-2 block border-t border-dashed border-ink/20 pt-2 text-xs tabular-nums">
          {d.lines.map(([t, a, v]) => <span key={t} className="flex justify-between py-0.5"><span className="text-ink/70">{t} · {won(a)}</span><span className={v < 0 ? "text-brick" : "text-m5"}>{v > 0 ? "+" : "−"}{won(Math.abs(v))}</span></span>)}
          <span className="mt-1 flex justify-between border-t border-ink/15 pt-1"><span>합계</span><b>{d.amt === 0 ? "주고받을 돈 없음 ✓" : `${d.amt > 0 ? "받을 돈" : "보낼 돈"} ${won(Math.abs(d.amt))}`}</b></span>
          <span className="mt-1.5 block text-center text-ink/45 underline">{d.kind === "house" ? "그 집 가계부로 가기" : "그 영수증으로 가기"}</span>
        </span>}
      </button>
      <svg viewBox="0 0 100 6" preserveAspectRatio="none" className="block h-1.5 w-full" aria-hidden>
        <polygon points={`0,0 ${Array.from({ length: 41 }, (_, i) => `${i * 2.5},${i % 2 ? 6 : 0}`).join(" ")} 100,0`} fill="#fff" />
      </svg>
    </li>
  );
}
const wood = "#a87b50", woodDark = "#5a3e28";

function Model({ t, className = "" }: { t: Trip; className?: string }) {
  return (
    <svg viewBox="0 0 60 56" className={className} aria-hidden>
      {t.look === "kr" ? <polygon points="30,4 57,24 3,24" style={{ fill: "var(--color-brick)" }} />
        : <g transform="translate(2 4) scale(.56 .2)"><RoofShape look={t.look} /></g>}
      <rect x="9" y="24" width="42" height="28" rx="1.5" fill="#fff" style={{ stroke: "var(--color-ink)" }} strokeWidth="2.5" />
      <path d="M25 52V42a5 5 0 0 1 10 0v10z" style={{ fill: t.color }} />
    </svg>
  );
}

// 정면 돼지 저금통: 동그란 몸, 세모 귀, 가운데 코(콧구멍 둘), 볼터치, 머리 위 동전 구멍 + 들어가는 동전
function Pig({ className = "" }: { className?: string }) {
  const pink = "#f4b6c2", deep = "#e48fa1", ink = "var(--color-ink)";
  return (
    <svg viewBox="0 0 64 60" className={className} aria-hidden>
      <circle cx="32" cy="4" r="4" fill="#e8c15a" stroke={ink} strokeWidth="1.5" />
      <path d="M14 18 L12 4 L25 12 Z" fill={deep} stroke={ink} strokeWidth="2" strokeLinejoin="round" />
      <path d="M50 18 L52 4 L39 12 Z" fill={deep} stroke={ink} strokeWidth="2" strokeLinejoin="round" />
      <ellipse cx="32" cy="32" rx="24" ry="21" fill={pink} stroke={ink} strokeWidth="2.2" />
      <rect x="26" y="11.5" width="12" height="2.6" rx="1.3" fill={ink} />
      <circle cx="23" cy="27" r="2.2" fill={ink} /><circle cx="41" cy="27" r="2.2" fill={ink} />
      <ellipse cx="17" cy="35" rx="4" ry="2.5" fill={deep} opacity=".55" /><ellipse cx="47" cy="35" rx="4" ry="2.5" fill={deep} opacity=".55" />
      <ellipse cx="32" cy="36" rx="9" ry="6.5" fill={deep} stroke={ink} strokeWidth="2" />
      <ellipse cx="28.5" cy="36" rx="1.6" ry="2.2" fill={ink} /><ellipse cx="35.5" cy="36" rx="1.6" ry="2.2" fill={ink} />
      <rect x="17" y="49" width="8" height="8" rx="3" fill={deep} stroke={ink} strokeWidth="2" /><rect x="39" y="49" width="8" height="8" rx="3" fill={deep} stroke={ink} strokeWidth="2" />
    </svg>
  );
}

function Hit({ label, onClick, className, children, badge }: { label: string; onClick: () => void; className: string; children: ReactNode; badge?: ReactNode }) {
  return (
    <button onClick={onClick} aria-label={label} className={`group absolute ${className}`}>
      {children}{badge}
      <span className="pointer-events-none absolute left-1/2 top-full z-10 mt-1 -translate-x-1/2 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] text-[#f6e8d8]" style={{ background: woodDark }}>{label}</span>
    </button>
  );
}

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true">
      <button className="absolute inset-0 h-full w-full cursor-default bg-ink/40" aria-label="닫기" tabIndex={-1} onClick={onClose} />
      <div className="sheet-up absolute inset-x-0 bottom-0 mx-auto max-h-[88dvh] max-w-md overflow-y-auto rounded-t-2xl bg-[#f6ece2] px-4 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] pt-2 shadow-2xl">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-ink/20" aria-hidden />
        <div className="mb-4 flex items-center"><h2 className="flex-1 font-title text-xl">{title}</h2>
          <button onClick={onClose} aria-label="닫기" className="compact flex h-9 w-9 items-center justify-center rounded-full text-ink/50">✕</button></div>
        {children}
      </div>
    </div>
  );
}

export default function MeLab() {
  const [open, setOpen] = useState<Open>(null);
  const [name, setName] = useState("지수");
  const [pay, setPay] = useState("https://qr.kakaopay.com/FXXXXXXXX");
  const [to, setTo] = useState("민호");
  const [openSlip, setOpenSlip] = useState<string | null>(null);
  const [tour, setTour] = useState(true); // 첫 방문 손글씨 안내 (실제로는 이 기기에서 한 번만)
  const close = () => setOpen(null);
  const get = dues.filter((d) => d.amt > 0).reduce((a, d) => a + d.amt, 0), send = dues.filter((d) => d.amt < 0).reduce((a, d) => a - d.amt, 0);
  const bills = dues.filter((d) => d.amt < 0).length, unread = letters.filter((l) => !l.read).length;
  const thisMonth = months.at(-1)![1], lastMonth = months.at(-2)![1];
  const today = new Date(); // 한국 시간: 브라우저 날짜 그대로 (toISOString 안 씀)
  const badge = (n: number) => n > 0 && <span className="absolute -right-1.5 -top-1.5 z-10 min-w-5 rounded-full bg-brick px-1.5 text-center text-[10px] leading-5 text-white shadow">{n}</span>;
  return (
    <main className="mx-auto min-h-dvh max-w-md bg-[#f6ece2] px-3 pb-24 pt-[calc(env(safe-area-inset-top)+12px)]">
      <style>{ANIM}</style>
      <p className="mb-4 rounded bg-ink px-3 py-2 text-sm text-paper">견본 6 · 가구를 눌러 보세요 (가짜 데이터) · <button className="underline" onClick={() => setTour(true)}>집들이 안내 다시</button></p>
      <nav className="mb-3 flex items-center justify-between">
        <span className="compact rounded-full bg-ink/10 px-3 py-1.5 text-sm">← 동네로</span>
        <span className="rotate-[-2deg] rounded-md border-2 px-4 py-1 font-title text-xl text-[#f6e8d8] shadow" style={{ background: wood, borderColor: woodDark }}>{name}네</span>
        <span className="w-16" />
      </nav>

      {/* 방 */}
      <section className="relative aspect-[4/5] w-full overflow-hidden rounded-t-[28px] border-[10px] border-b-0" style={{ borderColor: woodDark }} aria-label="내 방">
        <div className="absolute inset-0" style={{ background: "repeating-linear-gradient(90deg, #efe2cf 0 18px, #e9d9c2 18px 20px)" }} aria-hidden />
        <div className="absolute inset-x-0 bottom-0 h-[22%]" style={{ background: `repeating-linear-gradient(90deg, #c89a6c 0 44px, ${wood} 44px 46px)`, borderTop: `6px solid ${woodDark}` }} aria-hidden />
        <div className="absolute bottom-[5%] left-[30%] h-[9%] w-[42%] rounded-[50%] bg-m2/40" aria-hidden />

        {/* 창밖 이웃집 */}
        <Hit label={`창밖 이웃 ${neighbors.length}`} onClick={() => setOpen("friends")} className="left-[34%] top-[6%] h-[24%] w-[32%]">
          <span className="absolute inset-0 overflow-hidden rounded-t-[40%] border-[5px] bg-[#cfe3ea]" style={{ borderColor: woodDark }}>
            <span className="absolute inset-x-0 bottom-0 h-[22%] bg-[#b8cf9c]" />
            {neighbors.map((n, i) => (
              <svg key={n.name} viewBox="0 0 20 18" className="absolute" style={{ width: `${30 - i * 5}%`, left: `${[6, 60, 34, 82][i]}%`, bottom: `${12 + i * 4}%` }} aria-hidden>
                <polygon points="10,1 19,8 1,8" style={{ fill: n.color }} /><rect x="3" y="8" width="14" height="9" fill="#fff" stroke="var(--color-ink)" strokeWidth="1" />
                <rect x="8.5" y="11.5" width="3" height="3" fill="#f2c96b" className={i === 0 ? "a-glint" : ""} /></svg>))}
          </span>
          <span className="absolute inset-y-[5px] left-1/2 w-1 -translate-x-1/2" style={{ background: woodDark }} />
        </Hit>

        {/* 벽걸이 일력: 오늘 날짜 (장식 — 가계부는 아래 책상에서) */}
        <span className="absolute right-[8%] top-[8%] w-[20%] rotate-[2deg] rounded-sm bg-white text-center shadow ring-1 ring-ink/15" aria-label={`오늘 ${today.getMonth() + 1}월 ${today.getDate()}일`}>
          <span className="absolute -top-2 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full bg-ink" />
          <span className="block rounded-t-sm bg-brick py-0.5 text-[10px] text-white">{today.getMonth() + 1}월</span>
          <span className={`block font-title text-3xl leading-tight ${today.getDay() === 0 ? "text-brick" : ""}`}>{today.getDate()}</span>
          <span className="block pb-1 text-[10px] text-ink/50">{"일월화수목금토"[today.getDay()]}요일</span>
          <span className="block h-1 border-t border-dashed border-ink/20" />
        </span>

        {/* 둥근 나무 유리장 */}
        <Hit label={`장식장 · 다녀온 집 ${trips.length}`} onClick={() => setOpen("shelf")} className="bottom-[20%] left-[4%] h-[60%] w-[29%]">
          <span className="absolute inset-x-0 bottom-[3%] top-0 rounded-t-[999px] border-[5px]" style={{ background: wood, borderColor: woodDark }} />
          <span className="absolute inset-x-[10%] bottom-[7%] top-[9%] overflow-hidden rounded-t-[999px] bg-[#fbf4ea]" style={{ boxShadow: "inset 0 0 0 2px #fff" }}>
            {[0, 1, 2].map((r) => <span key={r} className="absolute inset-x-0 h-[2.5%]" style={{ top: `${30 + r * 24}%`, background: woodDark }} />)}
            {[0, 1, 2].map((r) => <span key={r} className="absolute left-1/2 h-[10%] w-[60%] -translate-x-1/2 rounded-[50%] bg-[#f2c96b]/25" style={{ top: `${10 + r * 24}%` }} />)}
            {trips.slice(0, 6).map((t, i) => (
              <span key={t.name} className="absolute w-[40%]" style={{ left: `${8 + (i % 2) * 46}%`, top: `${13 + Math.floor(i / 2) * 24}%` }}><Model t={t} className="w-full" /></span>))}
            <span className="a-glint absolute -left-[20%] top-0 h-[140%] w-[14%] rotate-[25deg] bg-white/60" />
          </span>
          <span className="absolute bottom-0 left-[10%] h-[4%] w-[8%]" style={{ background: woodDark }} /><span className="absolute bottom-0 right-[10%] h-[4%] w-[8%]" style={{ background: woodDark }} />
          {trips.length > 6 && <span className="absolute bottom-[9%] right-[12%] rounded-full bg-brick px-1.5 text-[10px] text-white">+{trips.length - 6}</span>}
        </Hit>

        {/* 빈티지 책상 = 가계부: 장부 · 계산기 · 영수증 꽂이 · 메모(받을/보낼) · 저금통 */}
        <Hit label="가계부 책상" onClick={() => setOpen("book")} className="bottom-[20%] right-[4%] h-[34%] w-[56%]" badge={badge(dues.length)}>
          {/* 책상: 상판 + 서랍 + 다리 */}
          <span className="absolute inset-x-0 top-[46%] h-[9%] rounded-sm" style={{ background: wood, border: `3px solid ${woodDark}` }} />
          <span className="absolute right-[6%] top-[55%] h-[30%] w-[36%] rounded-b-sm" style={{ background: wood, border: `3px solid ${woodDark}`, borderTop: 0 }}>
            <span className="absolute inset-x-[30%] top-[40%] h-1 rounded bg-m3" /></span>
          <span className="absolute bottom-0 left-[6%] top-[55%] w-2" style={{ background: woodDark }} /><span className="absolute bottom-0 right-[6%] top-[85%] w-2" style={{ background: woodDark }} />
          {/* 장부(펼친 공책) */}
          <span className="absolute bottom-[54%] left-[4%] h-[22%] w-[34%] skew-x-[-8deg] rounded-sm border-2 border-ink bg-white" style={{ backgroundImage: "repeating-linear-gradient(transparent 0 5px, rgba(62,59,47,.12) 5px 6px)" }}>
            <span className="absolute inset-y-0 left-1/2 w-px bg-ink/40" /></span>
          {/* 계산기 */}
          <span className="absolute bottom-[54%] left-[41%] h-[24%] w-[14%] rounded-sm border-2 border-ink bg-m1/80">
            <span className="absolute inset-x-[15%] top-[12%] h-[22%] bg-[#d8e6c4]" />
            <span className="absolute inset-x-[15%] bottom-[12%] top-[42%]" style={{ backgroundImage: "radial-gradient(circle, #fff 1.2px, transparent 1.5px)", backgroundSize: "33% 33%" }} /></span>
          {/* 영수증 꽂이(송곳) + 살랑이는 영수증 */}
          <span className="absolute bottom-[54%] left-[60%] h-[40%] w-[1.5%] bg-ink/70" />
          <span className="a-sway absolute bottom-[66%] left-[55%] h-[20%] w-[12%] bg-white shadow-sm ring-1 ring-ink/15" />
          <span className="absolute bottom-[54%] left-[56%] h-[2%] w-[10%] rounded bg-ink" />
          {/* 메모: 받을/보낼 */}
          <span className="absolute -top-[6%] left-[2%] w-[44%] rotate-[-3deg] bg-[#fdf1b8] px-1 py-1 text-left shadow ring-1 ring-ink/10">
            <span className="block text-[9px] leading-tight text-m5">받을 {Math.round(get / 1000)}천</span>
            <span className="block text-[9px] leading-tight text-brick">보낼 {Math.round(send / 1000)}천</span>
          </span>
        </Hit>
        {/* 저금통: 책상 오른쪽 위 */}
        <Hit label="저금통" onClick={() => setOpen("pay")} className="bottom-[39.5%] right-[7%] w-[13%]">
          <Pig className="w-full" /><span className="a-glint absolute -top-1 left-[45%] h-2 w-2 rotate-45 bg-[#fff6c4]" />
        </Hit>
        {/* 첫 방문 안내 (방): 그림 위에 바로 — 화살표가 장식장·책상을 가리킨다 */}
        {tour && <button onClick={() => setTour(false)} aria-label="안내 닫기" className="absolute inset-0 z-30 bg-ink/50 text-left text-lg text-[#fdf1b8]">
          <span className="absolute bottom-[3%] left-[5%] -rotate-2">↑ 다녀온 집은 장식장에 모여요</span>
          <span className="absolute right-[6%] top-[27%] rotate-2 text-right">쓴 돈·정산은<br />가계부 책상 ↓</span>
        </button>}
      </section>

      {/* 1층 현관: 왼쪽 35% = 집 밖 마당(하늘·잔디·돌길·우편함·화분), 갈색 외벽선, 오른쪽 65% = 실내 현관(현관문·열쇠걸이·여행 가방) */}
      <section className="relative h-48 overflow-hidden rounded-b-[28px] border-[10px] border-t-[6px]" style={{ borderColor: woodDark }} aria-label="현관">
        {/* 밖 */}
        <div className="absolute inset-y-0 left-0 w-[35%] bg-[#d6e7ee]" aria-hidden />
        <div className="absolute bottom-0 left-0 h-9 w-[35%] bg-[#b8cf9c]" aria-hidden />
        {[0, 1, 2].map((i) => <span key={i} className="absolute h-2 w-6 rounded-full bg-[#cfc6b4]" style={{ left: `${8 + i * 9}%`, bottom: `${10 + (i % 2) * 6}px` }} aria-hidden />)}
        <span className="absolute bottom-8 left-[24%] w-[8%]" aria-hidden><span className="block h-5 rounded-t-full bg-m5" /><span className="mx-auto block h-3 w-[70%] rounded-b bg-brick" /></span>
        {/* 외벽선 */}
        <div className="absolute inset-y-0 left-[35%] w-2" style={{ background: woodDark }} aria-hidden />
        {/* 안 */}
        <div className="absolute inset-y-0 left-[calc(35%+8px)] right-0" style={{ background: "repeating-linear-gradient(90deg, #efe2cf 0 18px, #e9d9c2 18px 20px)" }} aria-hidden />
        <div className="absolute bottom-0 left-[calc(35%+8px)] right-0 h-9" style={{ background: `repeating-linear-gradient(90deg, #c89a6c 0 44px, ${wood} 44px 46px)`, borderTop: `4px solid ${woodDark}` }} aria-hidden />

        {/* 우편함 (마당) */}
        <Hit label="우편함" onClick={() => setOpen("mail")} className="bottom-9 left-[6%] w-[13%]" badge={badge(unread + bills)}>
          <svg viewBox="0 0 40 80" className="w-full" aria-hidden>
            <rect x="17" y="30" width="6" height="50" fill={woodDark} />
            <path d="M4 34V16a16 16 0 0 1 32 0v18z" fill="var(--color-brick)" stroke="var(--color-ink)" strokeWidth="2.5" />
            <rect x="9" y="20" width="22" height="3" rx="1.5" fill="var(--color-ink)" opacity=".55" />
            <g className={unread + bills ? "a-wig" : ""} style={{ transformBox: "fill-box" }}><rect x="35" y={unread + bills ? 2 : 16} width="2.5" height="16" fill="var(--color-ink)" />
              <rect x="37.5" y={unread + bills ? 2 : 16} width="2.5" height="8" fill={unread + bills ? "var(--color-m3)" : "#bbb"} /></g>
          </svg>
        </Hit>
        {/* 현관문 (실내, 오른쪽 영역 가운데) */}
        <Hit label="동네로 나가기" onClick={() => setOpen(null)} className="bottom-9 left-[50%] h-[68%] w-[22%]">
          <span className="absolute inset-0 rounded-t-[999px] border-[6px] bg-m5" style={{ borderColor: wood }} />
          <span className="absolute inset-x-[16%] top-[7%] h-[22%] rounded-t-[999px] border-[3px] bg-[#cfe3ea]" style={{ borderColor: woodDark }} />
          <span className="absolute inset-x-[18%] top-[38%] h-[22%] rounded-sm border-2 border-ink/25" /><span className="absolute inset-x-[18%] top-[66%] h-[22%] rounded-sm border-2 border-ink/25" />
          <span className="absolute right-[12%] top-[58%] h-3 w-3 rounded-full bg-m3 ring-2 ring-ink/40" />
        </Hit>
        {/* 열쇠걸이 (문 오른쪽 벽) = 내 정보 */}
        <Hit label="내 열쇠" onClick={() => setOpen("keys")} className="right-[8%] top-[6%] w-[14%]">
          <span className="block h-2.5 rounded-sm" style={{ background: wood, border: `2px solid ${woodDark}` }} />
          <span className="flex justify-around">
            {["var(--color-m3)", "var(--color-m1)"].map((c, i) => (
              <svg key={i} viewBox="0 0 14 26" className={`w-[38%] ${i === 0 ? "a-sway" : ""}`} aria-hidden><line x1="7" y1="0" x2="7" y2="5" stroke="var(--color-ink)" strokeWidth="1.5" />
                <circle cx="7" cy="10" r="4.5" fill="none" stroke={c} strokeWidth="2.6" /><rect x="5.7" y="14" width="2.6" height="11" fill={c} /><rect x="8" y="20" width="3.5" height="2" fill={c} /></svg>))}
          </span>
        </Hit>
        {/* 여행 가방 (장식): 언제든 동네로 나갈 준비 */}
        <span className="absolute bottom-9 right-[9%] h-[26%] w-[9%]" aria-hidden>
          <span className="absolute left-1/2 top-0 h-[16%] w-[46%] -translate-x-1/2 rounded-t-md border-[3px] border-b-0 border-ink" />
          <span className="absolute inset-x-0 bottom-0 top-[14%] rounded-md border-[3px] border-ink bg-m3" />
          <span className="absolute inset-y-[24%] left-[30%] w-1 bg-ink/40" /><span className="absolute inset-y-[24%] right-[30%] w-1 bg-ink/40" />
        </span>
        {/* 첫 방문 안내 (현관): 우편함 */}
        {tour && <button onClick={() => setTour(false)} aria-label="안내 닫기" className="absolute inset-0 z-30 bg-ink/50 text-left text-lg text-[#fdf1b8]">
          <span className="absolute left-[22%] top-[22%] -rotate-2">← 편지·청구서는 우편함으로</span>
          <span className="absolute bottom-3 right-[8%] rounded-full bg-[#fdf1b8] px-3 py-1 text-sm text-ink">알겠어요</span>
        </button>}
      </section>
      <p className="mt-2 text-center text-xs text-ink/45">● 카카오 · 지수짱</p>

      {open === "book" && <Sheet title="가계부" onClose={close}>
        <div className="grid grid-cols-2 gap-2 text-center">
          <div className="rounded-xl bg-white p-3 ring-1 ring-ink/10"><p className="text-xs text-ink/50">받을 돈</p><p className="text-2xl text-m5">{won(get)}</p></div>
          <div className="rounded-xl bg-white p-3 ring-1 ring-ink/10"><p className="text-xs text-ink/50">보낼 돈</p><p className="text-2xl text-brick">{won(send)}</p></div>
        </div>
        <h3 className="mb-2 mt-6 font-title text-lg">정산 남은 영수증</h3>
        <ul className="space-y-3">{dues.map((d) => <Slip key={d.who + d.from} d={d} open={openSlip === d.who + d.from} onToggle={() => setOpenSlip(openSlip === d.who + d.from ? null : d.who + d.from)} />)}</ul>
        <details className="mt-4">
          <summary className="cursor-pointer text-sm text-ink/60">정산 끝난 영수증 {done.length}장 · 눌러서 펼치기</summary>
          <ul className="mt-3 space-y-3">{done.map((d) => <Slip key={d.who + d.from} d={d} open={openSlip === "d" + d.from} onToggle={() => setOpenSlip(openSlip === "d" + d.from ? null : "d" + d.from)} />)}</ul>
        </details>
        <h3 className="mb-1 mt-7 font-title text-lg">이번 달 쓴 돈 <span className="text-sm text-ink/45">· 내 몫</span></h3>
        <p className="text-3xl tabular-nums">{won(thisMonth)} <span className="text-sm text-brick">지난달보다 +{won(thisMonth - lastMonth)}</span></p>
        <div className="mt-3 flex h-28 items-end gap-2">{months.map(([m, v]) => (
          <div key={m} className="flex flex-1 flex-col items-center gap-1">
            <span className="w-full rounded-t" style={{ height: `${(v / Math.max(...months.map((x) => x[1]))) * 90}px`, background: m === "12월" ? "var(--color-brick)" : "var(--color-m2)" }} />
            <span className="text-[10px] text-ink/55">{m}</span></div>))}</div>
        <h3 className="mb-2 mt-7 font-title text-lg">친구랑 쓴 돈 <span className="text-sm text-ink/45">· 같이 있을 때 내 몫</span></h3>
        <ul className="space-y-2">{byFriend.map(([n, c, v, k]) => <Bar key={n} label={<><i className="mr-1 inline-block h-2 w-2 rounded-full" style={{ background: c }} />{n}</>} v={v} max={Math.max(...byFriend.map((x) => x[2]))} color={c} note={`${k}번`} />)}</ul>
        <p className="mt-1 text-[11px] text-ink/45">셋이 같이 쓴 건 두 친구 모두에게 들어가요 (합이 총액보다 클 수 있어요)</p>
        <h3 className="mb-2 mt-7 font-title text-lg">어디에 썼나</h3>
        <ul className="space-y-2">{byCat.map(([c, v]) => <Bar key={c} label={c} v={v} max={byCat[0][1]} />)}</ul>
        <p className="mt-4 text-center text-[11px] text-ink/45">최근 12개월 · 여행 집 🏠 + 구멍가게 영수증 🧾 · 해외는 원으로</p>
      </Sheet>}
      {open === "mail" && <Sheet title="우편함" onClose={close}>
        {bills > 0 && <><p className="mb-2 text-sm text-ink/60">청구서 · 내가 보낼 돈 (정산에서 저절로)</p>
          <ul className="mb-5 space-y-3">{dues.filter((d) => d.amt < 0).map((d) => <Slip key={d.who + d.from} bill d={d} open={openSlip === "m" + d.who + d.from} onToggle={() => setOpenSlip(openSlip === "m" + d.who + d.from ? null : "m" + d.who + d.from)} />)}</ul></>}
        <p className="mb-2 text-sm text-ink/60">편지</p>
        <ul className="space-y-3">{letters.map((l) => (
          <li key={l.from + l.at} className="relative rounded-sm bg-white p-3 text-sm shadow ring-1 ring-ink/10" style={{ backgroundImage: "repeating-linear-gradient(transparent 0 23px, rgba(62,59,47,.07) 23px 24px)" }}>
            {!l.read && <span className="absolute -right-1.5 -top-1.5 rounded-full bg-brick px-1.5 text-[10px] text-white">새 편지</span>}
            <p className="flex justify-between text-xs text-ink/50"><span><i className="mr-1 inline-block h-2 w-2 rounded-full" style={{ background: l.color }} />{l.from} · {l.where}</span><span>{l.at}</span></p>
            <p className="mt-1.5 leading-6">{l.text}</p>
          </li>))}</ul>
        <button onClick={() => setOpen("write")} className="mt-4 w-full rounded-xl bg-ink py-3 text-paper">✉️ 편지 쓰기</button>
      </Sheet>}
      {open === "write" && <Sheet title="편지 쓰기" onClose={close}>
        <p className="mb-1.5 text-sm">받는 이웃</p>
        <div className="mb-3 flex flex-wrap gap-1.5">{neighbors.map((n) => (
          <button key={n.name} onClick={() => setTo(n.name)} className={`compact rounded-full px-3 py-1 text-sm ring-1 ${to === n.name ? "bg-ink text-paper ring-ink" : "ring-ink/15"}`}>{n.name}</button>))}</div>
        <textarea rows={5} className="w-full rounded-sm bg-white p-3 leading-6" placeholder={`${to}에게…`} style={{ backgroundImage: "repeating-linear-gradient(transparent 0 23px, rgba(62,59,47,.07) 23px 24px)" }} />
        <button className="mt-3 w-full rounded-xl bg-brick py-3 text-white">우체통에 넣기</button>
      </Sheet>}
      {open === "friends" && <Sheet title={`창밖 이웃 ${neighbors.length}명`} onClose={close}>
        <ul className="space-y-2">{neighbors.map((n) => (
          <li key={n.name} className="flex items-center gap-3 rounded-xl bg-white px-3 py-2 ring-1 ring-ink/10">
            <svg viewBox="0 0 20 18" className="w-9 shrink-0" aria-hidden><polygon points="10,1 19,8 1,8" style={{ fill: n.color }} /><rect x="3" y="8" width="14" height="9" fill="#fff" stroke="var(--color-ink)" strokeWidth="1" /></svg>
            <span className="min-w-0 flex-1">{n.name}<span className="block text-xs text-ink/50">같이 간 집 {n.n}곳</span></span>
            <button onClick={() => { setTo(n.name); setOpen("write"); }} className="compact rounded-full px-3 py-1 text-sm ring-1 ring-ink/15">✉️ 편지</button>
          </li>))}</ul>
      </Sheet>}
      {open === "shelf" && <Sheet title={`장식장 · 다녀온 집 ${trips.length}채`} onClose={close}>
        <ul className="grid grid-cols-3 gap-x-3 gap-y-4">{trips.map((t) => (
          <li key={t.name} className="text-center"><Model t={t} className="mx-auto w-full max-w-[5.5rem]" />
            <p className="mt-1 truncate text-sm">{t.flag && `${t.flag} `}{t.name}</p><p className="text-[11px] text-ink/45">{t.dates}</p></li>))}</ul>
      </Sheet>}
      {open === "pay" && <Sheet title="돼지 저금통 · 송금 정보" onClose={close}>
        <Pig className="mx-auto mb-3 w-24" />
        <p className="mb-3 text-xs text-ink/50">적어 두면 📨 정산 요청 글에 "나에게 보내기"가 붙어요 (내가 받을 돈이 있을 때만)</p>
        <label className="block text-sm">카카오페이 송금 링크<input className="mt-1 w-full" placeholder="https://qr.kakaopay.com/…" value={pay} onChange={(e) => setPay(e.target.value)} /></label>
      </Sheet>}
      {open === "keys" && <Sheet title="열쇠걸이 · 내 정보" onClose={close}>
        <label className="block text-sm">내 기본 이름 (문패)<input className="mt-1.5 w-full" value={name} onChange={(e) => setName(e.target.value)} /></label>
        <p className="mt-2 text-xs text-ink/50">새 집·영수증을 만들 때 "첫 번째 = 나" 칸에 자동으로 들어가요</p>
        <p className="mt-5 text-sm text-ink/60">● 카카오 · 지수짱</p>
        <button className="mt-2 w-full rounded-xl bg-ink py-3 text-paper">로그아웃</button>
      </Sheet>}
    </main>
  );
}
