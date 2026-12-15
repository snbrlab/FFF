"use client";
// 디자인 견본 (12-15 "AI스럽다" 피드백): 같은 영수증 화면을 두 방향으로. 고르면 그 부품을 앱 전체에 퍼뜨린다.
// A 종이·도장 — 손으로 만든 느낌 끝까지 / B 공사장 — 앱 말투(공사개요·신축·보수·철거)를 그림으로
import { useState, type ReactNode } from "react";

const ITEMS = [
  { t: "고깃집", a: 84000, by: "지수" },
  { t: "카페", a: 18000, by: "서연" },
  { t: "택시", a: 12600, by: "민호" },
];
const LEFT = [{ f: "민호", to: "지수", a: 25400 }, { f: "서연", to: "지수", a: 20000 }];
const won = (n: number) => n.toLocaleString("ko-KR");
const total = ITEMS.reduce((s, x) => s + x.a, 0);

// 손으로 그은 듯 삐뚤한 테두리: 글자는 그대로, 테두리만 흔든다
const Wobble = () => (
  <svg width="0" height="0" className="absolute">
    <filter id="wob"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="7" /><feDisplacementMap in="SourceGraphic" scale="2.6" /></filter>
    <filter id="ink"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="1" seed="2" result="n" /><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.6 1.1" result="m" /><feComposite in="SourceGraphic" in2="m" operator="in" /></filter>
  </svg>);
const Line = ({ c = "var(--color-ink)", w = 1.6, r = 6, className = "" }: { c?: string; w?: number; r?: number; className?: string }) => (
  <span aria-hidden className={`pointer-events-none absolute inset-0 ${className}`} style={{ border: `${w}px solid ${c}`, borderRadius: r, filter: "url(#wob)" }} />);
const NOISE = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.8' numOctaves='3'/%3E%3CfeColorMatrix values='0 0 0 0 .3 0 0 0 0 .25 0 0 0 0 .2 0 0 0 .09 0'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)'/%3E%3C/svg%3E\")";

// ───────── A. 종이·도장 ─────────
const RED = "#c2412f";
const Seal = ({ n }: { n: string }) => ( // 이름 = 동그란 인장 (색 점 대신)
  <span className="relative inline-grid h-7 w-7 shrink-0 place-items-center rounded-full text-[13px] leading-none" style={{ color: RED, background: "#c2412f14", transform: `rotate(${(n.charCodeAt(0) % 7) - 3}deg)` }}>
    <span aria-hidden className="absolute inset-0 rounded-full" style={{ boxShadow: `inset 0 0 0 1.8px ${RED}`, filter: "url(#ink)" }} />{n[0]}</span>);
const Tape = ({ className = "" }: { className?: string }) => (
  <span aria-hidden className={`absolute h-6 w-20 ${className}`} style={{ background: "rgba(236,214,160,.75)", clipPath: "polygon(3% 0,97% 4%,100% 50%,96% 100%,2% 96%,0 50%)" }} />);
function Stamp({ children, done }: { children: ReactNode; done?: boolean }) { // 보냈어요 = 고무도장
  return (
    <button className="compact relative -rotate-3 px-2.5 py-0.5 font-title text-sm tracking-wider" style={{ color: done ? "#fff" : RED, background: done ? RED : "transparent" }}>
      <Line c={RED} w={2} r={3} />{children}</button>);
}
const Envelope = () => (
  <svg viewBox="0 0 28 20" className="h-5 w-7" aria-hidden><g fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" style={{ filter: "url(#wob)" }}><path d="M2 3 L26 2.5 L26.5 18 L1.5 18.5 Z" /><path d="M2 3.5 L14 11 L26 3" /></g></svg>);

function PaperA() {
  const [sent, setSent] = useState<string[]>([]);
  return (
    <div className="min-h-full px-4 pb-16 pt-6" style={{ background: `${NOISE}, #efe4d6` }}>
      <nav className="mb-6 flex items-center justify-between text-[15px]">
        <a className="underline decoration-ink/30 decoration-wavy underline-offset-4">← 동네로</a>
        <a className="flex items-center gap-1.5"><Envelope />초대장</a>
      </nav>
      <div className="relative mx-auto max-w-sm -rotate-[0.8deg] bg-[#fffdf8] px-6 pb-8 pt-9 shadow-[0_1px_0_#0001,0_12px_24px_-12px_#5a3a2050]" style={{ backgroundImage: NOISE }}>
        <Tape className="-top-3 left-1/2 -translate-x-1/2 rotate-2" />
        <p className="text-sm text-ink/50">12월 10일 수요일 · 성수</p>
        <h1 className="mt-1 font-title text-[34px] leading-tight">성수 저녁</h1>
        <p className="mt-3 flex items-center gap-1.5">{["지수", "민호", "서연"].map((m) => <Seal key={m} n={m} />)}<button className="compact ml-1 text-sm text-ink/50 underline decoration-dotted underline-offset-4">+ 늦게 온 사람</button></p>

        <ul className="mt-7 space-y-4">{ITEMS.map((x) => (
          <li key={x.t} className="flex items-baseline gap-2">
            <Seal n={x.by} />
            <span className="text-[17px]">{x.t}</span>
            <span className="flex-1 translate-y-[-4px] border-b border-dashed border-ink/25" />
            <span className="font-title text-xl tabular-nums">{won(x.a)}</span>
          </li>))}</ul>
        <button className="compact mt-4 w-full border-b-[1.5px] border-ink/40 pb-1 text-left text-[15px] text-ink/50">+ 적기</button>

        <div className="mt-8 flex items-end justify-between">
          <span className="text-sm">합계</span>
          <span className="font-title text-[44px] leading-none tabular-nums">{won(total)}<span className="ml-1 text-lg">원</span></span>
        </div>
        <p className="mt-1 text-right text-sm text-ink/50">한 사람 {won(Math.round(total / 3))}</p>

        <div className="relative mt-8 pt-6">
          <svg viewBox="0 0 300 6" preserveAspectRatio="none" className="absolute inset-x-0 top-0 h-1.5 w-full" aria-hidden><path d="M0 3 Q 10 0 20 3 T 40 3 T 60 3 T 80 3 T 100 3 T 120 3 T 140 3 T 160 3 T 180 3 T 200 3 T 220 3 T 240 3 T 260 3 T 280 3 T 300 3" fill="none" stroke="var(--color-ink)" strokeOpacity=".35" strokeWidth="1.2" /></svg>
          <p className="mb-3 font-title text-lg">아직 보낼 돈</p>
          <ul className="space-y-3">{LEFT.map((t) => {
            const done = sent.includes(t.f);
            return (
              <li key={t.f} className={`flex items-center gap-2 ${done ? "opacity-45" : ""}`}>
                <Seal n={t.f} /><span className="text-ink/40">→</span><Seal n={t.to} />
                <span className={`ml-auto font-title text-xl tabular-nums ${done ? "line-through" : ""}`}>{won(t.a)}</span>
                <span onClick={() => setSent(done ? sent.filter((s) => s !== t.f) : [...sent, t.f])}><Stamp done={done}>{done ? "보냄" : "보냈어요"}</Stamp></span>
              </li>);
          })}</ul>
        </div>

        {/* 정산 요청 = 우표 */}
        <button className="mx-auto mt-9 flex rotate-2 p-[5px]" style={{ background: "radial-gradient(circle, transparent 3px, #f3d9c9 3.5px) -5px -5px / 10px 10px" }}>
          <span className="flex items-center gap-2 border border-dashed bg-[#f3d9c9] px-5 py-3 text-[15px]" style={{ borderColor: RED, color: "var(--color-ink)" }}><Envelope />정산 요청 부치기</span></button>
      </div>
      <p className="mt-6 text-center text-sm text-ink/50">나는 <b className="font-normal underline decoration-wavy">지수</b> · <button className="compact underline">바꾸기</button></p>
    </div>);
}

// ───────── B. 공사장 ─────────
const Y = "#f2c230", K = "#1f1d18", BLUE = "#2b4c7e";
const Label = ({ children, y }: { children: ReactNode; y?: boolean }) => ( // 라벨기 테이프
  <span className="inline-block px-1.5 py-px font-title text-[13px] tracking-[.08em]" style={{ background: y ? Y : K, color: y ? K : "#fff" }}>{children}</span>);
const Hazard = ({ className = "" }: { className?: string }) => (
  <div aria-hidden className={`h-3 ${className}`} style={{ background: `repeating-linear-gradient(-45deg, ${Y} 0 10px, ${K} 10px 20px)` }} />);
const Box = ({ k, v }: { k: string; v: ReactNode }) => (
  <div className="border-r-2 border-[#1f1d18] px-2 py-1.5 last:border-r-0"><p className="text-[11px] text-ink/60">{k}</p><p className="font-title text-lg leading-tight">{v}</p></div>);

function SiteB() {
  const [sent, setSent] = useState<string[]>([]);
  return (
    <div className="min-h-full px-4 pb-16 pt-6" style={{ background: `linear-gradient(#2b4c7e14 1px, transparent 1px) 0 0 / 18px 18px, linear-gradient(90deg, #2b4c7e14 1px, transparent 1px) 0 0 / 18px 18px, #f4f1ea` }}>
      <nav className="mb-5 flex items-center justify-between">
        <button className="compact border-2 border-[#1f1d18] bg-white px-3 py-1.5 text-sm">← 동네</button>
        <button className="compact flex items-center gap-1.5 border-2 border-[#1f1d18] px-3 py-1.5 text-sm" style={{ background: Y }}>초대장 보내기</button>
      </nav>
      <div className="mx-auto max-w-sm border-[3px] border-[#1f1d18] bg-white">
        <Hazard />
        <div className="flex items-start justify-between px-4 pb-3 pt-4">
          <div><Label>작업 전표 No.0042</Label><h1 className="mt-2 font-title text-[32px] leading-none">성수 저녁</h1></div>
          <span className="mt-1 grid h-14 w-14 rotate-6 place-items-center rounded-full border-[3px] text-center font-title text-[11px] leading-tight" style={{ borderColor: BLUE, color: BLUE }}>정산<br />중</span>
        </div>
        <div className="grid grid-cols-3 border-y-2 border-[#1f1d18]">
          <Box k="날짜" v="12.10" /><Box k="인원" v="3명" /><Box k="1인" v={won(Math.round(total / 3))} />
        </div>
        <table className="w-full text-[15px]">
          <tbody>{ITEMS.map((x, i) => (
            <tr key={x.t} className="border-b border-[#1f1d18]/20">
              <td className="w-8 py-2.5 pl-4 font-title text-ink/40">{String(i + 1).padStart(2, "0")}</td>
              <td className="py-2.5">{x.t}</td>
              <td className="py-2.5"><Label y>{x.by}</Label></td>
              <td className="py-2.5 pr-4 text-right font-title text-lg tabular-nums">{won(x.a)}</td>
            </tr>))}</tbody>
        </table>
        <button className="compact w-full border-b-2 border-[#1f1d18] py-2.5 text-[15px]" style={{ color: BLUE }}>＋ 항목 추가</button>
        <div className="flex items-baseline justify-between px-4 py-4">
          <Label>합계</Label><span className="font-title text-[42px] leading-none tabular-nums">{won(total)}</span>
        </div>
        <div className="border-t-2 border-[#1f1d18] px-4 py-3">
          <p className="mb-2 text-sm"><Label y>남은 송금 {LEFT.length - sent.length}</Label></p>
          {LEFT.map((t) => {
            const done = sent.includes(t.f);
            return (
              <div key={t.f} className="flex items-center gap-2 py-1.5">
                <span className={done ? "text-ink/35 line-through" : ""}>{t.f} → {t.to}</span>
                <span className={`ml-auto font-title text-lg tabular-nums ${done ? "text-ink/35" : ""}`}>{won(t.a)}</span>
                <button onClick={() => setSent(done ? sent.filter((s) => s !== t.f) : [...sent, t.f])}
                  className="compact border-2 border-[#1f1d18] px-2 py-0.5 text-sm" style={{ background: done ? "#fff" : K, color: done ? K : "#fff" }}>{done ? "완료 ✓" : "보냈음"}</button>
              </div>);
          })}
        </div>
        <button className="w-full border-t-[3px] border-[#1f1d18] py-3.5 font-title text-lg tracking-wider" style={{ background: Y }}>정산 요청 →</button>
      </div>
      <p className="mt-5 text-center text-sm">작업자 <Label>지수</Label> <button className="compact ml-1 underline">바꾸기</button></p>
    </div>);
}

export default function DesignLab() {
  const [v, setV] = useState<"A" | "B">("A");
  return (
    <main className="mx-auto min-h-dvh max-w-md">
      <Wobble />
      <div className="sticky top-0 z-10 flex gap-1 bg-ink p-1.5 text-sm text-paper">
        {([["A", "A 종이·도장"], ["B", "B 공사장"]] as const).map(([k, l]) => (
          <button key={k} onClick={() => setV(k)} className={`compact flex-1 py-1.5 ${v === k ? "bg-paper text-ink" : ""}`}>{l}</button>))}
      </div>
      {v === "A" ? <PaperA /> : <SiteB />}
    </main>);
}
