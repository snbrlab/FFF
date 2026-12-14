"use client";
// 우리집(/me) 디자인 견본 — 가짜 데이터. 문패(나) · 관리비 고지서(내 집들 합산) · 송금 정보 · 로그아웃
import { useState } from "react";
import { won } from "@/lib/money";

type Bill = { name: string; flag?: string; dates: string; unit: string; color: string; total: number; mine: number; net: number }; // net: + 받을 돈, − 보낼 돈
const bills: Bill[] = [
  { name: "강릉 1박 2일", dates: "12.20 – 12.21", unit: "301호 지수", color: "var(--color-m0)", total: 243000, mine: 81000, net: 24000 },
  { name: "도쿄 3박", flag: "🇯🇵", dates: "1.10 – 1.13", unit: "302호 지수", color: "var(--color-m1)", total: 1184000, mine: 296000, net: -42500 },
  { name: "부산 당일치기", dates: "11.29", unit: "303호 지수", color: "var(--color-m2)", total: 96000, mine: 32000, net: 0 },
];

function Zigzag({ top = false }: { top?: boolean }) {
  const n = 24, pts = Array.from({ length: n * 2 + 1 }, (_, i) => `${(i * 100) / (n * 2)},${i % 2 ? 10 : 0}`).join(" ");
  return <svg viewBox="0 0 100 10" preserveAspectRatio="none" className={`block h-2.5 w-full ${top ? "rotate-180" : ""}`} aria-hidden><polygon points={`0,0 ${pts} 100,0`} fill="#fff" /></svg>;
}

export default function MeLab() {
  const [name, setName] = useState("지수");
  const [pay, setPay] = useState("https://qr.kakaopay.com/FXXXXXXXX");
  const [bank, setBank] = useState("카카오뱅크 3333-01-1234567");
  const toGet = bills.reduce((a, b) => a + Math.max(0, b.net), 0), toSend = bills.reduce((a, b) => a + Math.max(0, -b.net), 0);
  const mine = bills.reduce((a, b) => a + b.mine, 0);
  return (
    <main className="mx-auto max-w-md px-3 pb-24 pt-[calc(env(safe-area-inset-top)+12px)]">
      <p className="mb-4 rounded bg-ink px-3 py-2 text-sm text-paper">견본 페이지 · 가짜 데이터라 저장되지 않아요</p>
      <nav className="mb-4"><span className="compact rounded-full bg-ink/10 px-3 py-1.5 text-sm">← 동네로</span></nav>

      {/* 우리집 지붕 + 문패 */}
      <section className="text-center">
        <svg viewBox="0 0 200 70" className="mx-auto w-56" aria-hidden>
          <polygon points="100,4 196,66 4,66" style={{ fill: "var(--color-brick)" }} />
          <rect x="146" y="14" width="14" height="30" style={{ fill: "color-mix(in srgb, var(--color-brick) 70%, black)" }} />
          <text x="100" y="54" textAnchor="middle" fontSize="22" fill="#fff" className="font-title">우리집</text>
        </svg>
        <div className="mx-auto -mt-1 w-[13.5rem] border-x-4 border-b-4 border-ink bg-white px-4 pb-4 pt-3">
          {/* 문패: 나무판 느낌 */}
          <div className="mx-auto w-fit rotate-[-1.5deg] rounded-md border-2 border-ink bg-[#e9d3b4] px-4 py-1.5 shadow-sm">
            <p className="text-[10px] tracking-[0.3em] text-ink/55">문패</p>
            <p className="font-title text-2xl leading-none">{name || "?"}</p>
          </div>
          <p className="mt-2 text-xs text-ink/45">● 카카오 · 지수짱</p>
        </div>
        <div className="mx-auto h-2 w-64 rounded-sm bg-m2/50" aria-hidden />
      </section>

      <section className="mt-6 rounded-xl bg-white p-4 text-sm shadow-sm ring-1 ring-ink/10">
        <label className="block">내 기본 이름 <span className="text-xs text-ink/45">· 새 집·영수증을 만들 때 "첫 번째 = 나" 칸에 자동으로</span>
          <input className="mt-1.5 w-full" value={name} onChange={(e) => setName(e.target.value)} /></label>
      </section>

      {/* 관리비 고지서 */}
      <section className="mt-8 drop-shadow-[0_3px_6px_rgba(62,59,47,.15)]">
        <Zigzag top />
        <div className="bg-white px-5 py-4 tabular-nums">
          <div className="flex items-baseline justify-between border-b-2 border-ink pb-2">
            <h2 className="font-title text-xl">관리비 고지서</h2><span className="text-xs text-ink/50">우리집 · 내가 입주한 집 {bills.length}곳</span>
          </div>
          <ul className="divide-y divide-dashed divide-ink/15">
            {bills.map((b) => (
              <li key={b.name} className="py-3">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="min-w-0 truncate"><i className="mr-1.5 inline-block h-2 w-2 rounded-full align-middle" style={{ background: b.color }} />{b.flag && `${b.flag} `}{b.name}</span>
                  <span className={`shrink-0 text-sm ${b.net > 0 ? "text-m5" : b.net < 0 ? "text-brick" : "text-ink/45"}`}>
                    {b.net > 0 ? `받을 돈 ${won(b.net)}` : b.net < 0 ? `보낼 돈 ${won(-b.net)}` : "정산 끝 ✓"}</span>
                </div>
                <p className="mt-0.5 flex justify-between text-xs text-ink/50"><span>{b.dates} · {b.unit}</span><span>총 {won(b.total)} · 내 몫 {won(b.mine)}</span></p>
              </li>))}
          </ul>
          <div className="mt-2 space-y-1 border-t-2 border-ink pt-3 text-sm">
            <p className="flex justify-between"><span>내 몫 합계</span><b>{won(mine)}</b></p>
            <p className="flex justify-between text-m5"><span>받을 돈</span><span>{won(toGet)}</span></p>
            <p className="flex justify-between text-brick"><span>보낼 돈</span><span>{won(toSend)}</span></p>
          </div>
          <p className="mt-3 text-center text-[11px] text-ink/40">해외 집은 원으로 바꾼 금액 · 영수증(구멍가게)은 아직 안 들어가요</p>
        </div>
        <Zigzag />
      </section>

      {/* 송금 정보 */}
      <section className="mt-8 rounded-xl bg-white p-4 text-sm shadow-sm ring-1 ring-ink/10">
        <h2 className="font-title text-lg">송금 정보 <span className="text-xs text-ink/45">(선택)</span></h2>
        <p className="mb-3 text-xs text-ink/50">적어 두면 📨 정산 요청 글에 "나에게 보내기"가 붙어요. 집 안의 친구들만 봐요</p>
        <label className="block">카카오페이 송금 링크<input className="mt-1 w-full" placeholder="https://qr.kakaopay.com/…" value={pay} onChange={(e) => setPay(e.target.value)} /></label>
        <p className="mt-1 text-[11px] text-ink/45">카카오페이 앱 → 송금 → 송금코드(QR) → 링크 복사</p>
        <label className="mt-3 block">계좌<input className="mt-1 w-full" placeholder="은행 계좌번호" value={bank} onChange={(e) => setBank(e.target.value)} /></label>
        <div className="mt-3 rounded-lg bg-paper p-3 text-xs leading-relaxed text-ink/70">
          <p className="mb-1 text-ink/45">정산 요청 글 미리보기</p>
          [강릉 1박 2일] 정산 부탁해요 🙏<br />· 민호 → {name} 21,000원<br />· 서연 → {name} 3,000원<br />
          {(pay || bank) && <>💸 {name}에게 보내기: {pay || bank}<br /></>}보내고 나서 여기서 [보냈어요] 눌러 주세요
        </div>
      </section>

      <div className="mt-8 flex justify-center gap-4 text-sm text-ink/55">
        <button className="underline">로그아웃</button>
        <span className="text-ink/30">탈퇴 (준비 중)</span>
      </div>
    </main>
  );
}
