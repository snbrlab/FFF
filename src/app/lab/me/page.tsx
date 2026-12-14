"use client";
// 내 집(/me) 디자인 견본 4 — 동네 로고 집을 누르면 오는 "내 방" (가짜 데이터).
// 방: 둥근 유리장(다녀온 집 모형) · 창밖 이웃집(이웃) · 냉장고 고지서(여행 집 + 구멍가게 영수증 정산) · 책상 위 정면 돼지 저금통(송금 정보)
// 방 밖 현관: 빨간 우편함(진짜 편지 — 이웃에게 쓰고 받기) · 문패 달린 현관문(나가기)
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
const neighbors = [
  { name: "민호", color: "var(--color-m1)", n: 5 }, { name: "서연", color: "var(--color-m2)", n: 3 },
  { name: "하늘", color: "var(--color-m3)", n: 2 }, { name: "유나", color: "var(--color-m4)", n: 1 },
];
const letters = [
  { from: "민호", color: "var(--color-m1)", at: "12/14", where: "강릉 1박 2일", text: "강릉 너무 재밌었다! 다음엔 속초 가자 🌊", read: false },
  { from: "서연", color: "var(--color-m2)", at: "12/2", where: "부산 당일치기", text: "사진 사랑방에 올려놨어~", read: true },
];
type Open = null | "shelf" | "bill" | "pay" | "friends" | "mail" | "write" | "name" | "door";

// 영수증 한 장 (영수증 모음 · 자동 청구서 공용): 접힌 모양 = 누가 누구에게 얼마, 누르면 세부 항목
function Slip({ d, open, onToggle, bill = false }: { d: Due; open: boolean; onToggle: () => void; bill?: boolean }) {
  return (
    <li className="relative">
      <button onClick={onToggle} className={`block w-full bg-white px-3 pb-2 pt-2.5 text-left text-sm shadow-sm ${bill ? "ring-2 ring-brick/60" : "ring-1 ring-ink/10"}`}>
        {bill && <span className="absolute -right-1 -top-2 rotate-6 rounded border-2 border-brick bg-white px-1 text-[10px] text-brick">청구서</span>}
        <span className="flex items-center gap-2">
          <span>{d.kind === "house" ? "🏠" : "🧾"}</span>
          <span className="min-w-0 flex-1"><b>{d.amt > 0 ? `${d.who} → 나` : `나 → ${d.who}`}</b><span className="block truncate text-xs text-ink/50">{d.from} · {d.date}</span></span>
          <span className={`tabular-nums ${d.amt > 0 ? "text-m5" : "text-brick"}`}>{won(Math.abs(d.amt))}</span>
          <span className="text-xs text-ink/35">{open ? "▴" : "▾"}</span>
        </span>
        {open && <span className="mt-2 block border-t border-dashed border-ink/20 pt-2 text-xs tabular-nums">
          {d.lines.map(([t, a, v]) => <span key={t} className="flex justify-between py-0.5"><span className="text-ink/70">{t} · {won(a)}</span><span className={v < 0 ? "text-brick" : "text-m5"}>{v > 0 ? "+" : "−"}{won(Math.abs(v))}</span></span>)}
          <span className="mt-1 flex justify-between border-t border-ink/15 pt-1"><span>합계</span><b>{d.amt > 0 ? "받을 돈" : "보낼 돈"} {won(Math.abs(d.amt))}</b></span>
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
  const close = () => setOpen(null);
  const get = dues.filter((d) => d.amt > 0).reduce((a, d) => a + d.amt, 0), send = dues.filter((d) => d.amt < 0).reduce((a, d) => a - d.amt, 0);
  const unread = letters.filter((l) => !l.read).length + dues.filter((d) => d.amt < 0).length; // 깃발: 새 편지 + 청구서(보낼 돈)
  return (
    <main className="mx-auto min-h-dvh max-w-md bg-[#f6ece2] px-3 pb-24 pt-[calc(env(safe-area-inset-top)+12px)]">
      <p className="mb-4 rounded bg-ink px-3 py-2 text-sm text-paper">견본 · 동네 로고 집을 누르면 오는 "내 집" (가짜 데이터)</p>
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

        {/* 창문 = 창밖 이웃집 (자주 본 이웃일수록 가깝게 = 크게) */}
        <Hit label={`창밖 이웃 ${neighbors.length}`} onClick={() => setOpen("friends")} className="left-[33%] top-[6%] h-[25%] w-[36%]">
          <span className="absolute inset-0 overflow-hidden rounded-t-[40%] border-[5px] bg-[#cfe3ea]" style={{ borderColor: woodDark }}>
            <span className="absolute inset-x-0 bottom-0 h-[22%] bg-[#b8cf9c]" />
            {neighbors.map((n, i) => {
              const s = 30 - i * 5;
              return <svg key={n.name} viewBox="0 0 20 18" className="absolute" style={{ width: `${s}%`, left: `${[6, 60, 34, 82][i]}%`, bottom: `${12 + i * 4}%` }} aria-hidden>
                <polygon points="10,1 19,8 1,8" style={{ fill: n.color }} /><rect x="3" y="8" width="14" height="9" fill="#fff" stroke="var(--color-ink)" strokeWidth="1" />
                <rect x="8.5" y="11.5" width="3" height="3" fill="#f2c96b" /></svg>;
            })}
          </span>
          <span className="absolute inset-y-[5px] left-1/2 w-1 -translate-x-1/2" style={{ background: woodDark }} />
        </Hit>

        {/* 둥근 나무 유리장: 다리·윗장식·칸 조명·유리 반사, 모형 아래 이름표 */}
        <Hit label={`장식장 · 다녀온 집 ${trips.length}`} onClick={() => setOpen("shelf")} className="bottom-[20%] left-[4%] h-[60%] w-[30%]">
          <span className="absolute inset-x-0 bottom-[3%] top-0 rounded-t-[999px] border-[5px]" style={{ background: wood, borderColor: woodDark }} />
          <span className="absolute inset-x-[10%] bottom-[7%] top-[9%] overflow-hidden rounded-t-[999px] bg-[#fbf4ea]" style={{ boxShadow: "inset 0 0 0 2px #fff" }}>
            {[0, 1, 2].map((r) => <span key={r} className="absolute inset-x-0 h-[2.5%]" style={{ top: `${30 + r * 24}%`, background: woodDark }} />)}
            {[0, 1, 2].map((r) => <span key={r} className="absolute left-1/2 h-[10%] w-[60%] -translate-x-1/2 rounded-[50%] bg-[#f2c96b]/25" style={{ top: `${10 + r * 24}%` }} />)}
            {trips.slice(0, 6).map((t, i) => (
              <span key={t.name} className="absolute w-[40%]" style={{ left: `${8 + (i % 2) * 46}%`, top: `${13 + Math.floor(i / 2) * 24}%` }}><Model t={t} className="w-full" /></span>))}
            <span className="absolute -left-[20%] top-0 h-[140%] w-[14%] rotate-[25deg] bg-white/50" />
          </span>
          <span className="absolute -bottom-0 left-[10%] h-[4%] w-[8%]" style={{ background: woodDark }} /><span className="absolute -bottom-0 right-[10%] h-[4%] w-[8%]" style={{ background: woodDark }} />
          {trips.length > 6 && <span className="absolute bottom-[9%] right-[12%] rounded-full bg-brick px-1.5 text-[10px] text-white">+{trips.length - 6}</span>}
        </Hit>

        {/* 냉장고 = 영수증 모음: 문에 자석으로 영수증들을 붙여 둠. 맨 위 장에 받을 돈·보낼 돈 */}
        <Hit label={`영수증 모음 ${dues.length}장`} onClick={() => setOpen("bill")} className="bottom-[20%] right-[4%] h-[54%] w-[27%]">
          <span className="absolute inset-0 rounded-xl border-[3px] border-ink bg-[#f4f1ea]" />
          <span className="absolute inset-x-0 top-[30%] h-[3px] bg-ink" />
          <span className="absolute right-[8%] top-[10%] h-[12%] w-[5%] rounded bg-ink/60" /><span className="absolute right-[8%] top-[40%] h-[16%] w-[5%] rounded bg-ink/60" />
          {[[-8, 8, 8], [6, 30, 14], [-3, 14, 28]].map(([r, l, t], i) => (
            <span key={i} className="absolute h-[30%] w-[48%] bg-white shadow-sm ring-1 ring-ink/10" style={{ left: `${l}%`, top: `${34 + t}%`, transform: `rotate(${r}deg)` }}>
              <i className="absolute -top-1 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rounded-full" style={{ background: ["var(--color-m3)", "var(--color-m1)", "var(--color-brick)"][i] }} />
              {i === 2 && <span className="block pt-1.5 text-center leading-tight"><span className="block text-[8px] text-m5">받을 {Math.round(get / 1000)}천</span><span className="block text-[8px] text-brick">보낼 {Math.round(send / 1000)}천</span></span>}
            </span>))}
          <span className="absolute bottom-0 left-[12%] h-[3%] w-[12%] bg-ink" /><span className="absolute bottom-0 right-[12%] h-[3%] w-[12%] bg-ink" />
        </Hit>

        {/* 작은 탁자 + 정면 돼지 저금통 */}
        <span className="absolute bottom-[21.5%] left-[40%] h-[11%] w-[22%]" aria-hidden>
          <span className="absolute inset-x-0 top-0 h-[22%] rounded-sm" style={{ background: wood, border: `3px solid ${woodDark}` }} />
          <span className="absolute bottom-0 left-[12%] top-[20%] w-1.5" style={{ background: woodDark }} /><span className="absolute bottom-0 right-[12%] top-[20%] w-1.5" style={{ background: woodDark }} />
        </span>
        <Hit label="저금통 · 송금" onClick={() => setOpen("pay")} className="bottom-[31.5%] left-[43%] w-[16%]"><Pig className="w-full" /></Hit>
      </section>

      {/* 방 밖 현관: 벽돌 벽 + 바닥 하나에 우편함 · 문패 · 큰 현관문(문틀·채광창·발판)이 같은 땅을 딛고 선다 */}
      <section className="relative h-44 rounded-b-[28px] border-[10px] border-t-[6px]" style={{ borderColor: woodDark, background: "repeating-linear-gradient(0deg, #dcc9ae 0 18px, #cfb998 18px 20px)" }} aria-label="현관">
        <div className="absolute inset-x-0 bottom-0 h-6 border-t-4 bg-[#b7a98f]" style={{ borderColor: woodDark }} aria-hidden />
        {/* 현관문: 가운데, 나무 문틀 + 위 반원 채광창 + 판넬 + 손잡이 + 발판 */}
        <button onClick={() => setOpen("door")} aria-label="현관문 · 나가기" className="absolute bottom-6 left-1/2 h-[80%] w-[34%] -translate-x-1/2">
          <span className="absolute inset-0 rounded-t-[999px] border-[6px] bg-m5" style={{ borderColor: wood }} />
          <span className="absolute inset-x-[16%] top-[7%] h-[22%] rounded-t-[999px] border-[3px] bg-[#cfe3ea]" style={{ borderColor: woodDark }} />
          <span className="absolute inset-x-[18%] top-[36%] h-[24%] rounded-sm border-2 border-ink/25" /><span className="absolute inset-x-[18%] top-[64%] h-[24%] rounded-sm border-2 border-ink/25" />
          <span className="absolute right-[12%] top-[56%] h-3 w-3 rounded-full bg-m3 ring-2 ring-ink/40" />
          <span className="absolute -bottom-1.5 left-1/2 h-2 w-[120%] -translate-x-1/2 rounded-sm bg-m4/80" />
        </button>
        <span className="absolute left-1/2 top-1 h-3 w-3 -translate-x-[-260%] rounded-full bg-[#f2c96b] shadow-[0_0_10px_3px_#f2c96b88]" aria-hidden />
        {/* 문패: 문 오른쪽 벽 */}
        <button onClick={() => setOpen("name")} aria-label="문패 고치기" className="absolute right-[9%] top-[26%] rotate-[-3deg] rounded-md border-2 px-2 py-1 font-title text-sm text-[#f6e8d8] shadow" style={{ background: wood, borderColor: woodDark }}>{name}네</button>
        {/* 우편함: 문 왼쪽, 같은 땅 */}
        <button onClick={() => setOpen("mail")} aria-label={`우편함 · 편지 ${letters.length}${unread ? `, 새 편지 ${unread}` : ""}`} className="absolute bottom-6 left-[9%] w-[16%]">
          <svg viewBox="0 0 40 80" className="w-full" aria-hidden>
            <rect x="17" y="30" width="6" height="50" fill={woodDark} />
            <path d="M4 34V16a16 16 0 0 1 32 0v18z" fill="var(--color-brick)" stroke="var(--color-ink)" strokeWidth="2.5" />
            <rect x="9" y="20" width="22" height="3" rx="1.5" fill="var(--color-ink)" opacity=".55" />
            <rect x="35" y={unread ? 2 : 16} width="2.5" height="16" fill="var(--color-ink)" />
            <rect x="37.5" y={unread ? 2 : 16} width="2.5" height="8" fill={unread ? "var(--color-m3)" : "#bbb"} />
          </svg>
          {unread > 0 && <span className="absolute -left-1 top-0 rounded-full bg-brick px-1.5 text-[10px] text-white">{unread}</span>}
        </button>
        <span className="pointer-events-none absolute bottom-0.5 left-[9%] w-[16%] text-center text-[10px] text-ink/70">우편함</span>
        <span className="pointer-events-none absolute bottom-0.5 left-1/2 -translate-x-1/2 text-[10px] text-ink/70">현관 · 나가기</span>
      </section>
      <p className="mt-2 text-center text-xs text-ink/45">● 카카오 · 지수짱</p>

      {open === "bill" && <Sheet title="영수증 모음" onClose={close}>
        <div className="grid grid-cols-2 gap-2 text-center">
          <div className="rounded-xl bg-white p-3 ring-1 ring-ink/10"><p className="text-xs text-ink/50">받을 돈</p><p className="text-2xl text-m5">{won(get)}</p></div>
          <div className="rounded-xl bg-white p-3 ring-1 ring-ink/10"><p className="text-xs text-ink/50">보낼 돈</p><p className="text-2xl text-brick">{won(send)}</p></div>
        </div>
        <p className="mb-2 mt-5 text-sm text-ink/60">정산이 남은 영수증 · 🏠 여행 집 + 🧾 구멍가게 · 눌러서 세부내용</p>
        <ul className="space-y-3">{dues.map((d) => <Slip key={d.who + d.from} d={d} open={openSlip === d.who + d.from} onToggle={() => setOpenSlip(openSlip === d.who + d.from ? null : d.who + d.from)} />)}</ul>
      </Sheet>}
      {open === "mail" && <Sheet title={`우편함 · 편지 ${letters.length}통`} onClose={close}>
        {dues.some((d) => d.amt < 0) && <>
          <p className="mb-2 text-sm text-ink/60">청구서 · 내가 보낼 돈 (정산에서 저절로)</p>
          <ul className="mb-5 space-y-3">{dues.filter((d) => d.amt < 0).map((d) => <Slip key={d.who + d.from} bill d={d} open={openSlip === "m" + d.who + d.from} onToggle={() => setOpenSlip(openSlip === "m" + d.who + d.from ? null : "m" + d.who + d.from)} />)}</ul>
          <p className="mb-2 text-sm text-ink/60">편지</p></>}
        <ul className="space-y-3">{letters.map((l) => (
          <li key={l.from + l.at} className="relative rounded-sm bg-white p-3 text-sm shadow ring-1 ring-ink/10" style={{ backgroundImage: "repeating-linear-gradient(transparent 0 23px, rgba(62,59,47,.07) 23px 24px)" }}>
            {!l.read && <span className="absolute -right-1.5 -top-1.5 rounded-full bg-brick px-1.5 text-[10px] text-white">새 편지</span>}
            <p className="flex justify-between text-xs text-ink/50"><span><i className="mr-1 inline-block h-2 w-2 rounded-full" style={{ background: l.color }} />{l.from}이 · {l.where}</span><span>{l.at}</span></p>
            <p className="mt-1.5 leading-6">{l.text}</p>
          </li>))}</ul>
        <button onClick={() => setOpen("write")} className="mt-4 w-full rounded-xl bg-ink py-3 text-paper">✉️ 편지 쓰기</button>
        <p className="mt-2 text-center text-[11px] text-ink/45">같은 집에서 지낸 이웃(로그인한 사람)에게만 보낼 수 있어요</p>
      </Sheet>}
      {open === "write" && <Sheet title="편지 쓰기" onClose={close}>
        <p className="mb-1.5 text-sm">받는 이웃</p>
        <div className="mb-3 flex flex-wrap gap-1.5">{neighbors.map((n) => (
          <button key={n.name} onClick={() => setTo(n.name)} className={`compact rounded-full px-3 py-1 text-sm ring-1 ${to === n.name ? "bg-ink text-paper ring-ink" : "ring-ink/15"}`}>{n.name}</button>))}</div>
        <textarea rows={5} className="w-full rounded-sm bg-white p-3 leading-6" placeholder={`${to}에게…`}
          style={{ backgroundImage: "repeating-linear-gradient(transparent 0 23px, rgba(62,59,47,.07) 23px 24px)" }} />
        <button className="mt-3 w-full rounded-xl bg-brick py-3 text-white">우체통에 넣기</button>
      </Sheet>}
      {open === "friends" && <Sheet title={`창밖 이웃 ${neighbors.length}명`} onClose={close}>
        <p className="mb-3 text-xs text-ink/50">같은 집에서 지낸 사람들이 저절로 이웃이 돼요. 자주 본 순</p>
        <ul className="space-y-2">{neighbors.map((n) => (
          <li key={n.name} className="flex items-center gap-3 rounded-xl bg-white px-3 py-2 ring-1 ring-ink/10">
            <svg viewBox="0 0 20 18" className="w-9 shrink-0" aria-hidden><polygon points="10,1 19,8 1,8" style={{ fill: n.color }} /><rect x="3" y="8" width="14" height="9" fill="#fff" stroke="var(--color-ink)" strokeWidth="1" /></svg>
            <span className="min-w-0 flex-1">{n.name}<span className="block text-xs text-ink/50">같이 간 집 {n.n}곳</span></span>
            <button onClick={() => { setTo(n.name); setOpen("write"); }} className="compact rounded-full px-3 py-1 text-sm ring-1 ring-ink/15">✉️ 편지</button>
          </li>))}</ul>
      </Sheet>}
      {open === "shelf" && <Sheet title={`장식장 · 다녀온 집 ${trips.length}채`} onClose={close}>
        <p className="mb-3 text-xs text-ink/50">다녀온 여행은 동네에서 여기로 옮겨 와요. 누르면 그 집으로 들어가요</p>
        <ul className="grid grid-cols-3 gap-x-3 gap-y-4">{trips.map((t) => (
          <li key={t.name} className="text-center"><Model t={t} className="mx-auto w-full max-w-[5.5rem]" />
            <p className="mt-1 truncate text-sm">{t.flag && `${t.flag} `}{t.name}</p><p className="text-[11px] text-ink/45">{t.dates}</p></li>))}</ul>
      </Sheet>}
      {open === "pay" && <Sheet title="돼지 저금통 · 송금 정보" onClose={close}>
        <Pig className="mx-auto mb-3 w-24" />
        <p className="mb-3 text-xs text-ink/50">적어 두면 📨 정산 요청 글에 "나에게 보내기"가 붙어요 (내가 받을 돈이 있을 때만)</p>
        <label className="block text-sm">카카오페이 송금 링크<input className="mt-1 w-full" placeholder="https://qr.kakaopay.com/…" value={pay} onChange={(e) => setPay(e.target.value)} /></label>
      </Sheet>}
      {open === "name" && <Sheet title="문패" onClose={close}>
        <label className="block text-sm">내 기본 이름<input autoFocus className="mt-1.5 w-full" value={name} onChange={(e) => setName(e.target.value)} /></label>
        <p className="mt-2 text-xs text-ink/50">새 집·영수증을 만들 때 "첫 번째 = 나" 칸에 자동으로 들어가요</p>
      </Sheet>}
      {open === "door" && <Sheet title="현관" onClose={close}>
        <button className="w-full rounded-xl py-3 ring-1 ring-ink/20">동네로 나가기</button>
        <button className="mt-2 w-full rounded-xl bg-ink py-3 text-paper">로그아웃</button>
      </Sheet>}
    </main>
  );
}
