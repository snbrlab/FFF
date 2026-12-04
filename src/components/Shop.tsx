"use client";
// 동네 구멍가게: 골목 끝 작은 가게. 계산대 = [영수증 끊기], 옆 꽂이(스파이크)에 끊은 영수증이 꽂힌다.
// 정산이 남은 영수증은 꽂이에서 살짝 삐죽 튀어나온다. 집(새 집 짓기)과 섞지 않는다.
import type { ReactNode } from "react";

export type Slip = { id: string; name: string; date: string; total: number; people: number; left: number };

const awning = { background: "repeating-linear-gradient(90deg, var(--color-brick) 0 22px, #fff 22px 44px)" };

export default function Shop({ slips, onCut, counter }: { slips: Slip[]; onCut: () => void; counter?: ReactNode }) {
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
      <div className="border-x-4 border-b-4 border-ink bg-white px-4 pb-4 pt-5">
        {counter ?? (
          <button onClick={onCut} className="flex w-full items-center justify-center gap-2 rounded-xl bg-m3 py-3.5 text-lg text-ink shadow-[0_3px_0_var(--color-ink)] transition active:translate-y-[3px] active:shadow-none">
            <span aria-hidden>🧾</span>영수증 끊기
          </button>
        )}

        {/* 꽂이 */}
        {sorted.length > 0 && <div className="relative mt-5 pl-7">
          <div className="absolute bottom-0 left-2.5 top-0 w-1 rounded-full bg-ink/60" aria-hidden />
          <div className="absolute -bottom-1 left-0 h-2 w-6 rounded-sm bg-ink" aria-hidden />
          <p className="mb-2 text-xs text-ink/45">영수증 꽂이 · {slips.length}장</p>
          <ul className="space-y-2">
            {sorted.map((s) => (
              <li key={s.id} className={`transition ${s.left ? "translate-x-2 -translate-y-0.5 -rotate-1" : "rotate-[0.4deg]"}`}>
                <a href={`#${s.id}`} className="block border border-ink/10 bg-paper/60 px-3 py-2 shadow-sm">
                  <span className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="min-w-0 truncate"><span className="mr-1.5 text-xs text-ink/45">{s.date.slice(5).replace("-", "/")}</span>{s.name}</span>
                    <span className="shrink-0 tabular-nums">{s.total.toLocaleString("ko-KR")}</span>
                  </span>
                  <span className="mt-0.5 flex justify-between text-xs">
                    <span className="text-ink/45">{s.people}명</span>
                    {s.left ? <span className="text-brick">정산 {s.left}건 남음</span> : <span className="text-ink/45">정산 끝 ✓</span>}
                  </span>
                </a>
              </li>))}
          </ul>
        </div>}
      </div>
    </section>
  );
}
