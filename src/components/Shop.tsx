"use client";
// 동네 구멍가게: 골목 끝 작은 가게. 계산대 = [영수증 끊기], 옆 꽂이(스파이크)에 끊은 영수증이 꽂힌다.
// 꽂이는 송곳에 꽂힌 영수증 다발(정산 남은 장은 살구색 가장자리), 누르면 펼쳐서 목록. 집(새 집 짓기)과 섞지 않는다.
import { useState, type ReactNode } from "react";

export type Slip = { id: string; name: string; date: string; total: number; people: number; left: number };

const awning = { background: "repeating-linear-gradient(90deg, var(--color-brick) 0 22px, #fff 22px 44px)" };

const tilt = (id: string) => ([...id].reduce((a, c) => a + c.charCodeAt(0), 0) % 9) - 4; // 장마다 조금씩 다르게 기울기(-4~4도)
const status = (s: Slip) => (s.left ? <span className="text-brick">정산 {s.left}건 남음</span> : <span className="text-ink/45">정산 끝 ✓</span>);
const day = (d: string) => d.slice(5).replace("-", "/");

// 다발: 위에서부터 최대 6장을 겹쳐 쌓고, 송곳이 가운데 위를 뚫고 나온다. 맨 위 장만 글자가 보이고 나머지는 가장자리만.
function Bundle({ slips, onOpen }: { slips: Slip[]; onOpen: () => void }) {
  const pile = slips.slice(0, 6), top = pile[0], left = slips.filter((s) => s.left).length;
  return (
    <button onClick={onOpen} aria-label={`영수증 꽂이 ${slips.length}장 펼치기`} className="relative mx-auto mt-4 block w-full max-w-xs pt-9" style={{ height: 9 * 4 + 92 + pile.length * 7 }}>
      {/* 송곳 (다발 위로 나온 끝) */}
      <span className="absolute left-1/2 top-0 z-20 h-12 w-1 -translate-x-1/2 rounded-t-full bg-gradient-to-b from-ink/30 to-ink/70" aria-hidden />
      {/* 아래 장들: 뒤에서부터, 아래로 조금씩 밀리고 기울어서 가장자리가 보인다 */}
      {pile.slice(1).reverse().map((s, i, arr) => {
        const k = arr.length - i; // 맨 위에서 몇 번째
        return <span key={s.id} aria-hidden className={`absolute inset-x-3 h-[84px] border border-ink/10 shadow-sm ${s.left ? "bg-blush" : "bg-paper"}`}
          style={{ top: 36 + k * 7, transform: `translateX(${tilt(s.id) * 2}px) rotate(${tilt(s.id) * 2}deg)`, zIndex: 10 - k }} />;
      })}
      {/* 맨 위 장 */}
      <span className="absolute inset-x-3 top-9 z-10 block h-[84px] border border-ink/10 bg-white px-3 pt-4 text-left shadow-md" style={{ transform: `rotate(${tilt(top.id) * 0.4}deg)` }}>
        <i className="absolute left-1/2 top-1.5 h-2 w-2 -translate-x-1/2 rounded-full bg-ink/70" aria-hidden />
        <span className="flex items-baseline justify-between gap-2 text-sm">
          <span className="min-w-0 truncate"><span className="mr-1.5 text-xs text-ink/45">{day(top.date)}</span>{top.name}</span>
          <span className="shrink-0 tabular-nums">{top.total.toLocaleString("ko-KR")}</span>
        </span>
        <span className="mt-0.5 flex justify-between text-xs"><span className="text-ink/45">{top.people}명</span>{status(top)}</span>
      </span>
      {/* 받침 */}
      <span className="absolute bottom-0 left-1/2 h-2.5 w-24 -translate-x-1/2 rounded-sm bg-ink" aria-hidden />
      <span className="absolute -bottom-6 inset-x-0 text-center text-xs text-ink/50">영수증 {slips.length}장{left ? ` · 정산 남은 것 ${left}장` : ""} · 눌러서 펼치기</span>
    </button>
  );
}

function List({ slips, onClose }: { slips: Slip[]; onClose: () => void }) {
  return (
    <div className="mt-5">
      <div className="mb-2 flex items-center justify-between text-xs text-ink/45"><span>영수증 꽂이 · {slips.length}장</span>
        <button onClick={onClose} className="compact rounded-full px-2 py-1 ring-1 ring-ink/15">다발로 접기</button></div>
      <ul className="space-y-2">
        {slips.map((s) => (
          <li key={s.id} style={{ transform: `rotate(${tilt(s.id) * 0.25}deg)` }}>
            <a href={`#${s.id}`} className={`block border border-ink/10 px-3 py-2 shadow-sm ${s.left ? "bg-blush/50" : "bg-paper/60"}`}>
              <span className="flex items-baseline justify-between gap-2 text-sm">
                <span className="min-w-0 truncate"><span className="mr-1.5 text-xs text-ink/45">{day(s.date)}</span>{s.name}</span>
                <span className="shrink-0 tabular-nums">{s.total.toLocaleString("ko-KR")}</span>
              </span>
              <span className="mt-0.5 flex justify-between text-xs"><span className="text-ink/45">{s.people}명</span>{status(s)}</span>
            </a>
          </li>))}
      </ul>
    </div>
  );
}

export default function Shop({ slips, onCut, counter }: { slips: Slip[]; onCut: () => void; counter?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const sorted = [...slips].sort((a, b) => (b.left > 0 ? 1 : 0) - (a.left > 0 ? 1 : 0) || b.date.localeCompare(a.date));
  return (
    <section aria-label="3F 구멍가게" className="mx-auto max-w-md">
      {/* 간판 */}
      <div className="mx-6 rounded-t-md bg-ink px-4 py-1.5 text-center font-title text-lg tracking-[0.3em] text-paper">3F 구멍가게</div>
      {/* 차양: 줄무늬 + 아래 물결 */}
      <div className="relative h-7" style={awning} aria-hidden>
        <div className="absolute inset-x-0 -bottom-2 h-2" style={{ background: "radial-gradient(circle at 11px 0, var(--color-brick) 7px, transparent 7.5px) 0 0/44px 8px, radial-gradient(circle at 33px 0, #fff 7px, transparent 7.5px) 0 0/44px 8px" }} />
      </div>
      {/* 가게 몸통 */}
      <div className="border-x-4 border-b-4 border-ink bg-white px-4 pb-9 pt-5">
        {counter ?? (
          <button onClick={onCut} className="flex w-full items-center justify-center gap-2 rounded-xl bg-m3 py-3.5 text-lg text-ink shadow-[0_3px_0_var(--color-ink)] transition active:translate-y-[3px] active:shadow-none">
            <span aria-hidden>🧾</span>영수증 끊기
          </button>
        )}

        {/* 꽂이: 닫혀 있으면 송곳에 꽂힌 영수증 다발, 누르면 펼쳐서 한 장씩 */}
        {sorted.length > 0 && (open ? <List slips={sorted} onClose={() => setOpen(false)} /> : <Bundle slips={sorted} onOpen={() => setOpen(true)} />)}
      </div>
    </section>
  );
}
