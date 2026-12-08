"use client";
// 영수증 디자인 견본 (가짜 데이터, DB 없음): 동네 구멍가게 · 계산대(영수증 끊기) · 영수증 한 장(진행 중 / 정산 끝)
import { useEffect, useState } from "react";
import Shop, { ShopKiosk, type Slip } from "@/components/Shop";
import Receipt, { type Item, type Sent } from "@/components/Receipt";
import { colorOf } from "@/lib/who";

const members = ["지수", "민호", "서연", "하늘"];
const recentPeople = ["지수", "민호", "서연", "하늘", "도윤", "유나"]; // 최근 영수증에서 같이한 사람 (이 기기 기억)
const first: Item[] = [
  { id: "a", time: "18:30", title: "육장 성수점", kakao_id: "1234567", amount: 96000, paid_by: "지수", split_among: members },
  { id: "b", time: "21:00", title: "2차 맥주", amount: 36000, paid_by: "민호", split_among: ["지수", "민호", "서연"] },
  { id: "c", time: "22:40", title: "택시", amount: 13500, paid_by: "서연", split_among: ["서연", "하늘"] },
  { id: "f", time: "23:10", title: "편의점 아이스크림", amount: 8000, paid_by: "하늘", split_among: ["하늘"], treat: true },
];
const done: Item[] = [
  { id: "d", time: "12:00", title: "케이크", amount: 42000, paid_by: "유나", split_among: ["유나", "도윤", "지수"] },
  { id: "e", time: "12:30", title: "브런치 카페", kakao_id: "7654321", amount: 66000, paid_by: "도윤", split_among: ["유나", "도윤", "지수"] },
];

function Counter({ onClose }: { onClose: () => void }) {
  const [picked, setPicked] = useState(["지수"]);
  const toggle = (n: string) => setPicked((p) => (p.includes(n) ? p.filter((x) => x !== n) : [...p, n]));
  return (
    <div className="rounded-xl border-2 border-ink">
      <div className="flex items-center justify-between rounded-t-[10px] bg-ink px-3 py-1.5 text-paper">
        <span className="font-title tracking-widest">계 산 대</span>
        <button onClick={onClose} aria-label="닫기" className="compact text-paper/70">✕</button>
      </div>
      <div className="space-y-3 p-3 text-sm">
        <label className="block">이름<input className="mt-1 w-full" defaultValue="12/7 모임" /></label>
        <label className="block">날짜<input type="date" className="mt-1 w-full" defaultValue="2026-12-07" /></label>
        <div>
          <p>같이한 사람 <span className="text-xs text-ink/45">(첫 번째가 나)</span></p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {picked.map((n) => <span key={n} className="inline-flex items-center gap-1 rounded bg-blush px-2 py-1">
              <i className="h-2.5 w-2.5 rounded-full" style={{ background: colorOf(n, picked) }} />{n}
              <button onClick={() => toggle(n)} aria-label={`${n} 빼기`} className="compact -mr-1 h-6 w-6 text-ink/40">✕</button></span>)}
          </div>
          <input className="mt-2 w-full" placeholder="이름 쓰고 엔터 (손님도 그냥 이름)" />
          <p className="mt-2 text-xs text-ink/45">최근에 같이한 사람</p>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {recentPeople.filter((n) => !picked.includes(n)).map((n) =>
              <button key={n} onClick={() => toggle(n)} className="compact rounded-full px-2.5 py-1 ring-1 ring-ink/15">＋ {n}</button>)}
          </div>
        </div>
        <button className="w-full rounded-xl bg-ink py-3 text-paper">영수증 끊기</button>
      </div>
    </div>
  );
}

export default function ReceiptLab() {
  const [on, setOn] = useState(false);
  useEffect(() => setOn(true), []);
  const [sent, setSent] = useState<Sent[]>([{ id: "s1", from: "하늘", to: "지수", amount: 24000, at: "12/8" }]);
  if (!on) return null;
  const slips: Slip[] = [
    { id: "r1", name: "12/7 회식", date: "2026-12-07", total: 145500, people: 4, left: 2 },
    { id: "r2", name: "유나 생일", date: "2026-12-03", total: 108000, people: 3, left: 0 },
    { id: "r3", name: "동네 밥", date: "2026-11-28", total: 54000, people: 3, left: 0 },
    { id: "r4", name: "팀 점심", date: "2026-11-21", total: 72000, people: 6, left: 1 },
    { id: "r5", name: "보드게임 카페", date: "2026-11-15", total: 36000, people: 4, left: 0 },
    { id: "r6", name: "한강 치킨", date: "2026-11-08", total: 48000, people: 3, left: 0 },
    { id: "r7", name: "동창 모임", date: "2026-11-01", total: 210000, people: 7, left: 0 },
  ];
  return (
    <main className="mx-auto max-w-xl px-4 pb-24 pt-[calc(env(safe-area-inset-top)+12px)]">
      <p className="mb-6 rounded bg-ink px-3 py-2 text-sm text-paper">견본 페이지 · 가짜 데이터라 저장되지 않아요</p>

      <h2 className="mb-3 border-b-2 border-ink pb-1 font-title text-xl">동네 · 로고 옆 작은 가게</h2>
      <div className="flex justify-center"><ShopKiosk left={2} /></div>
      <h2 className="mb-3 mt-10 border-b-2 border-ink pb-1 font-title text-xl">구멍가게 안 (/shop)</h2>
      <Shop slips={slips} counter={(close) => <Counter onClose={close} />} />

      <h2 className="mb-4 mt-12 border-b-2 border-ink pb-1 font-title text-xl">영수증 한 장 (진행 중)</h2>
      <Receipt id="8f3a2c1d-77b0-4e21-9c5a-1f0e2d3c4b5a" name="12/7 회식" date="2026-12-07" members={members} items={first} sent={sent}
        onAdd={() => alert("항목 적기 (견본)")}
        onSend={(t) => setSent((s) => [...s, { id: crypto.randomUUID(), ...t, at: "12/8" }])}
        log={["12/7 22:41 서연 — '택시' 13,500 적음", "12/7 21:05 민호 — '2차 맥주' 32,000 → 36,000", "12/8 09:12 하늘 — 하늘 → 지수 24,000 보냈어요"]} />

      <h2 className="mb-4 mt-12 border-b-2 border-ink pb-1 font-title text-xl">영수증 한 장 (정산 끝)</h2>
      <Receipt id="2b7e9d40-13aa-4c8f-b6e2-90d1c4a7f3e8" name="유나 생일" date="2026-12-03" members={["유나", "도윤", "지수"]} items={done}
        sent={[{ id: "x1", from: "지수", to: "도윤", amount: 36000, at: "12/3" }, { id: "x2", from: "도윤", to: "유나", amount: 6000, at: "12/4" }]} />
    </main>
  );
}
