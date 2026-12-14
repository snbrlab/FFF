"use client";
// 내 집(/me) 디자인 견본 3 — 동네 로고 집을 누르면 들어오는 "내 방" 실내 (가짜 데이터).
// 여행 집(3층 단면·벽돌 지붕·층 머리)과 확실히 다르게: 방 하나를 들여다보는 그림(벽지·마루·가구), 나무색 틀.
//   장식장 = 다녀온 여행 집 모형(누르면 전체) · 책상 위 장부 = 관리비 장부 · 저금통 = 송금 정보 · 액자 = 이웃 · 문패 = 내 이름 · 현관문 = 나가기
import { useState, type ReactNode } from "react";
import { won } from "@/lib/money";
import { RoofShape } from "@/components/House";
import type { Look } from "@/lib/region";

type Trip = { name: string; look: Look; flag?: string; dates: string; color: string; total: number; mine: number; net: number };
const trips: Trip[] = [
  { name: "도쿄 3박", look: "jp", flag: "🇯🇵", dates: "26.1.10", color: "var(--color-m1)", total: 1184000, mine: 296000, net: -42500 },
  { name: "강릉 1박 2일", look: "kr", dates: "25.12.20", color: "var(--color-m0)", total: 243000, mine: 81000, net: 24000 },
  { name: "부산 당일치기", look: "kr", dates: "25.11.29", color: "var(--color-m2)", total: 96000, mine: 32000, net: 0 },
  { name: "세부 다이빙", look: "sea", flag: "🇵🇭", dates: "25.10.3", color: "var(--color-m3)", total: 1520000, mine: 380000, net: 0 },
  { name: "파리", look: "eu", flag: "🇫🇷", dates: "25.6.1", color: "var(--color-m4)", total: 3200000, mine: 800000, net: 0 },
  { name: "제주", look: "kr", dates: "25.4.12", color: "var(--color-m5)", total: 410000, mine: 102500, net: 0 },
  { name: "뉴욕", look: "us", flag: "🇺🇸", dates: "24.12.20", color: "var(--color-m1)", total: 2900000, mine: 725000, net: 0 },
  { name: "타이베이", look: "cn", flag: "🇹🇼", dates: "24.9.5", color: "var(--color-m0)", total: 880000, mine: 220000, net: 0 },
];
const neighbors = [
  { name: "민호", color: "var(--color-m1)", n: 5 }, { name: "서연", color: "var(--color-m2)", n: 3 },
  { name: "하늘", color: "var(--color-m3)", n: 2 }, { name: "유나", color: "var(--color-m4)", n: 1 },
];
type Open = null | "shelf" | "book" | "pay" | "friends" | "name" | "door";

// 집 모형 (장식장에 세워 두는 작은 집): 나라별 지붕 + 흰 몸통 + 문
function Model({ t, className = "" }: { t: Trip; className?: string }) {
  return (
    <svg viewBox="0 0 60 56" className={className} aria-hidden>
      {t.look === "kr" ? <polygon points="30,4 57,24 3,24" style={{ fill: "var(--color-brick)" }} />
        : <g transform="translate(2 4) scale(.56 .2)"><RoofShape look={t.look} /></g>}
      <rect x="9" y="24" width="42" height="28" rx="1.5" fill="#fff" style={{ stroke: "var(--color-ink)" }} strokeWidth="2.5" />
      <path d="M25 52V42a5 5 0 0 1 10 0v10z" style={{ fill: t.color }} />
      <rect x="3" y="52" width="54" height="3" rx="1" style={{ fill: "var(--color-ink)", opacity: .6 }} />
    </svg>
  );
}

function Hit({ label, onClick, className, children }: { label: string; onClick: () => void; className: string; children: ReactNode }) {
  return (
    <button onClick={onClick} aria-label={label} className={`group absolute ${className}`}>
      {children}
      <span className="pointer-events-none absolute left-1/2 top-full z-10 mt-1 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#5a3e28] px-2 py-0.5 text-[10px] text-[#f6e8d8]">{label}</span>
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

const status = (t: Trip) => t.net > 0 ? <span className="text-m5">받을 돈 {won(t.net)}</span> : t.net < 0 ? <span className="text-brick">보낼 돈 {won(-t.net)}</span> : <span className="text-ink/45">정산 끝 ✓</span>;

function Book() {
  const [page, setPage] = useState(0), last = trips.length + 1, t = trips[page - 1];
  const mine = trips.reduce((a, b) => a + b.mine, 0), get = trips.reduce((a, b) => a + Math.max(0, b.net), 0), send = trips.reduce((a, b) => a + Math.max(0, -b.net), 0);
  return (
    <div>
      <div className="relative mx-auto aspect-[3/4] w-full max-w-[17rem]">
        <div className="absolute inset-0 translate-x-1.5 translate-y-1.5 rounded-r-lg bg-white/70 shadow" aria-hidden />
        {page === 0 ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center rounded-r-lg border-l-[14px] border-[#4f5a3a] bg-m2 text-white shadow-lg">
            <span className="text-xs tracking-[0.4em] opacity-80">MY HOME</span><span className="mt-2 font-title text-3xl">관리비 장부</span>
            <span className="mt-1 text-sm opacity-90">지수네 · 집 {trips.length}곳</span>
          </div>
        ) : (
          <div className="absolute inset-0 rounded-r-lg border-l-[14px] border-[#d9c3a3] bg-white p-4 shadow-lg tabular-nums"
            style={{ backgroundImage: "repeating-linear-gradient(transparent 0 27px, rgba(62,59,47,.08) 27px 28px)" }}>
            {t ? <>
              <Model t={t} className="mx-auto w-16" />
              <p className="mt-1 text-center text-lg">{t.flag && `${t.flag} `}{t.name}</p><p className="text-center text-xs text-ink/50">{t.dates}</p>
              <div className="absolute inset-x-4 bottom-4 space-y-1 border-t-2 border-ink pt-2 text-sm">
                <p className="flex justify-between"><span>총 지출</span><span>{won(t.total)}</span></p>
                <p className="flex justify-between"><span>내 몫</span><b>{won(t.mine)}</b></p>
                <p className="flex justify-between"><span>정산</span>{status(t)}</p>
              </div>
            </> : <>
              <p className="text-lg">합계</p><p className="text-xs text-ink/50">집 {trips.length}곳</p>
              <div className="mt-6 space-y-2 text-sm">
                <p className="flex justify-between"><span>내 몫 합계</span><b>{won(mine)}</b></p>
                <p className="flex justify-between text-m5"><span>받을 돈</span><span>{won(get)}</span></p>
                <p className="flex justify-between text-brick"><span>보낼 돈</span><span>{won(send)}</span></p>
              </div>
            </>}
          </div>)}
      </div>
      <div className="mt-4 flex items-center justify-between">
        <button disabled={page === 0} onClick={() => setPage(page - 1)} className="rounded-full px-4 py-2 ring-1 ring-ink/20">‹ 앞장</button>
        <span className="text-sm text-ink/50">{page === 0 ? "표지" : page === last ? "합계" : `${page} / ${trips.length}`}</span>
        <button disabled={page === last} onClick={() => setPage(page + 1)} className="rounded-full px-4 py-2 ring-1 ring-ink/20">넘기기 ›</button>
      </div>
    </div>
  );
}

export default function MeLab() {
  const [open, setOpen] = useState<Open>(null);
  const [name, setName] = useState("지수");
  const [pay, setPay] = useState("https://qr.kakaopay.com/FXXXXXXXX");
  const close = () => setOpen(null);
  const owe = trips.filter((t) => t.net !== 0).length;
  const wood = "#a87b50", woodDark = "#5a3e28";
  return (
    <main className="mx-auto min-h-dvh max-w-md bg-[#f6ece2] px-3 pb-24 pt-[calc(env(safe-area-inset-top)+12px)]">
      <p className="mb-4 rounded bg-ink px-3 py-2 text-sm text-paper">견본 · 동네 로고 집을 누르면 오는 "내 집" (가짜 데이터)</p>
      <nav className="mb-3 flex items-center justify-between">
        <span className="compact rounded-full bg-ink/10 px-3 py-1.5 text-sm">← 동네로</span>
        {/* 내 집은 문패가 제목: 여행 집의 벽돌 지붕 대신 나무 문패 */}
        <span className="rotate-[-2deg] rounded-md border-2 px-4 py-1 font-title text-xl text-[#f6e8d8] shadow" style={{ background: wood, borderColor: woodDark }}>{name}네</span>
        <span className="w-16" />
      </nav>

      {/* 방 하나: 나무 틀 + 벽지 + 마루 */}
      <section className="relative aspect-[4/5] w-full overflow-hidden rounded-[28px] border-[10px] shadow-inner" style={{ borderColor: woodDark }} aria-label="내 방">
        <div className="absolute inset-0" style={{ background: "repeating-linear-gradient(90deg, #efe2cf 0 18px, #e9d9c2 18px 20px)" }} aria-hidden />
        <div className="absolute inset-x-0 bottom-0 h-[24%]" style={{ background: `repeating-linear-gradient(90deg, #c89a6c 0 44px, ${wood} 44px 46px)`, borderTop: `6px solid ${woodDark}` }} aria-hidden />
        <div className="absolute bottom-[5%] left-[34%] h-[10%] w-[44%] rounded-[50%] bg-m2/40" aria-hidden />
        {/* 창문 */}
        <div className="absolute left-[38%] top-[8%] h-[20%] w-[26%] rounded-sm border-[5px] bg-[#cfe3ea]" style={{ borderColor: woodDark }} aria-hidden>
          <div className="absolute inset-y-0 left-1/2 w-1 -translate-x-1/2" style={{ background: woodDark }} />
        </div>
        {/* 천장 등 */}
        <div className="absolute left-[50%] top-0 h-[6%] w-px bg-ink/60" aria-hidden /><div className="absolute left-[46.5%] top-[6%] h-[3%] w-[7%] rounded-t-full bg-m3" aria-hidden />

        {/* 장식장: 유리문 진열장, 3단 × 3칸 = 최근 9채. 더 있으면 +n */}
        <Hit label={`장식장 · 다녀온 집 ${trips.length}`} onClick={() => setOpen("shelf")} className="bottom-[20%] left-[4%] h-[58%] w-[30%]">
          <span className="absolute inset-0 rounded-t-md border-[5px]" style={{ background: wood, borderColor: woodDark }} />
          <span className="absolute inset-[7%] rounded-sm bg-[#f3e9dc]/90 ring-2 ring-white/60" />
          {[0, 1, 2].map((r) => <span key={r} className="absolute inset-x-[7%] h-[3%]" style={{ top: `${7 + (r + 1) * 28.5}%`, background: woodDark }} />)}
          {trips.slice(0, 9).map((t, i) => (
            <span key={t.name} className="absolute w-[26%]" style={{ left: `${9 + (i % 3) * 28}%`, top: `${12 + Math.floor(i / 3) * 28.5}%` }}><Model t={t} className="w-full" /></span>))}
          {trips.length > 9 && <span className="absolute bottom-[3%] right-[8%] rounded-full bg-brick px-1.5 text-[10px] text-white">+{trips.length - 9}</span>}
        </Hit>

        {/* 액자 = 이웃 */}
        <Hit label={`이웃 ${neighbors.length}명`} onClick={() => setOpen("friends")} className="right-[5%] top-[9%] h-[18%] w-[26%]">
          {neighbors.slice(0, 3).map((n, i) => (
            <span key={n.name} className="absolute block rounded-sm border-[3px] bg-white p-0.5" style={{ borderColor: woodDark, width: "46%", left: `${[0, 52, 26][i]}%`, top: `${[0, 6, 52][i]}%`, transform: `rotate(${[-4, 3, -1][i]}deg)` }}>
              <span className="flex aspect-square items-center justify-center font-title text-[11px] text-white" style={{ background: n.color }}>{n.name.slice(0, 1)}</span>
            </span>))}
        </Hit>

        {/* 책상 + 장부 + 저금통 */}
        <span className="absolute bottom-[24%] right-[5%] h-[14%] w-[40%]" aria-hidden>
          <span className="absolute inset-x-0 top-0 h-[22%] rounded-sm" style={{ background: wood, border: `3px solid ${woodDark}` }} />
          <span className="absolute bottom-0 left-[8%] top-[20%] w-2" style={{ background: woodDark }} /><span className="absolute bottom-0 right-[8%] top-[20%] w-2" style={{ background: woodDark }} />
        </span>
        <Hit label="관리비 장부" onClick={() => setOpen("book")} className="bottom-[37.5%] right-[29%] h-[9%] w-[11%]">
          <span className="absolute inset-0 rounded-sm border-2 border-ink bg-m2" /><span className="absolute inset-y-0 left-0 w-1.5 bg-[#4f5a3a]" />
          {owe > 0 && <span className="absolute -top-2 right-1 h-3 w-1.5 bg-brick" />}
        </Hit>
        <Hit label="저금통 · 송금" onClick={() => setOpen("pay")} className="bottom-[37.5%] right-[9%] w-[16%]">
          <svg viewBox="0 0 40 28" className="w-full" aria-hidden>
            <ellipse cx="20" cy="16" rx="15" ry="10" fill="#f2b8c6" stroke="var(--color-ink)" strokeWidth="2" /><rect x="17" y="5" width="7" height="2" rx="1" fill="var(--color-ink)" />
            <circle cx="30" cy="13" r="1.5" fill="var(--color-ink)" /><ellipse cx="35" cy="17" rx="3" ry="2.5" fill="#f2b8c6" stroke="var(--color-ink)" strokeWidth="1.5" />
            <rect x="10" y="24" width="3" height="4" fill="var(--color-ink)" /><rect x="26" y="24" width="3" height="4" fill="var(--color-ink)" />
          </svg>
        </Hit>

        {/* 화분 (장식) */}
        <span className="absolute bottom-[22%] left-[37%] w-[9%]" aria-hidden>
          <span className="mx-auto block h-6 w-full rounded-t-full bg-m5" /><span className="mx-auto block h-4 w-[70%] rounded-b bg-brick" />
        </span>
      </section>

      {/* 방 아래: 현관 줄 (문패 고치기 · 나가기) */}
      <div className="mt-4 flex items-center justify-center gap-3 text-sm">
        <button onClick={() => setOpen("name")} className="rounded-full px-3 py-1.5 ring-1 ring-ink/20">🪵 문패 고치기</button>
        <button onClick={() => setOpen("door")} className="rounded-full px-3 py-1.5 ring-1 ring-ink/20">🚪 나가기</button>
      </div>
      <p className="mt-2 text-center text-xs text-ink/45">● 카카오 · 지수짱</p>

      {open === "shelf" && <Sheet title={`장식장 · 다녀온 집 ${trips.length}채`} onClose={close}>
        <p className="mb-3 text-xs text-ink/50">다녀온 여행은 동네에서 여기로 옮겨 와요. 누르면 그 집으로 들어가요</p>
        <ul className="grid grid-cols-3 gap-x-3 gap-y-4">
          {trips.map((t) => (
            <li key={t.name} className="text-center">
              <Model t={t} className="mx-auto w-full max-w-[5.5rem]" />
              <p className="mt-1 truncate text-sm">{t.flag && `${t.flag} `}{t.name}</p>
              <p className="text-[11px] text-ink/45">{t.dates}</p><p className="text-[11px]">{status(t)}</p>
            </li>))}
        </ul>
      </Sheet>}
      {open === "book" && <Sheet title="관리비 장부" onClose={close}><Book /></Sheet>}
      {open === "pay" && <Sheet title="저금통 · 송금 정보" onClose={close}>
        <p className="mb-3 text-xs text-ink/50">적어 두면 📨 정산 요청 글에 "나에게 보내기"가 붙어요 (내가 받을 돈이 있을 때만)</p>
        <label className="block text-sm">카카오페이 송금 링크<input className="mt-1 w-full" placeholder="https://qr.kakaopay.com/…" value={pay} onChange={(e) => setPay(e.target.value)} /></label>
        <p className="mt-1 text-[11px] text-ink/45">카카오페이 앱 → 송금 → 송금코드(QR) → 링크 복사</p>
      </Sheet>}
      {open === "friends" && <Sheet title={`이웃 ${neighbors.length}명`} onClose={close}>
        <p className="mb-3 text-xs text-ink/50">같은 집에서 지낸 사람들이 저절로 걸려요. 자주 본 순</p>
        <div className="grid grid-cols-2 gap-4">{neighbors.map((n, i) => (
          <div key={n.name} className="rounded-sm border-4 bg-white p-2 text-center" style={{ borderColor: woodDark, transform: `rotate(${[-2, 2, 1.5, -1.5][i % 4]}deg)` }}>
            <div className="flex aspect-[4/3] items-center justify-center font-title text-3xl text-white" style={{ background: n.color }}>{n.name.slice(0, 1)}</div>
            <p className="mt-2">{n.name}</p><p className="text-[11px] text-ink/50">같이 간 집 {n.n}곳</p>
          </div>))}</div>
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
