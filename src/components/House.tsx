"use client";
// 3층 집 셸: 지붕 · 층(굵은 바닥 벽, 층마다 접고 펴기) · 지면 · 층별 안내도(넓은 화면).
// 실제 앱(TripView)과 /demo 가 같이 쓴다. 층 내용은 바깥에서 넣는다.
import { useState, type ReactNode } from "react";
import { colorOf, unitOf } from "@/lib/who";
import type { Here } from "@/lib/presence";

export type FloorKey = "4F" | "3F" | "2F" | "1F";
export type FloorDef = { k: FloorKey; name: string; summary: string; body: ReactNode };

// here: 입주민이 지금 집에 있는지 (3F 문 열기·안내판 불빛). mat: 현관 매트 글자 (D-day)
export default function House({ title, subtitle, floors, members, me, top, here, mat }: {
  title: string; subtitle: string; floors: FloorDef[]; members: string[]; me: string; top?: ReactNode;
  here?: (m: string) => Here; mat?: string;
}) {
  const [openF, setOpenF] = useState<FloorKey[]>(["1F"]); // 처음엔 1F만
  const toggle = (k: FloorKey) => setOpenF((o) => (o.includes(k) ? o.filter((x) => x !== k) : [...o, k]));
  const go = (k: FloorKey) => { // 안내도에서 누르면 펴고 그 층으로 스크롤
    setOpenF((o) => (o.includes(k) ? o : [...o, k]));
    setTimeout(() => document.getElementById(`floor-${k}`)?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }), 50);
  };

  return (
    <div className="mx-auto max-w-5xl p-3 md:p-6">
      {top}
      <div className="mx-auto grid max-w-4xl gap-6 md:grid-cols-[13rem_minmax(0,1fr)]">
        {/* 층별 안내도 (데스크톱만): 건물 옆 빈 공간, 1층 바닥에 맞춰 아래 정렬 */}
        <aside className="hidden self-end md:sticky md:bottom-4 md:block">
          <div className="rounded-2xl bg-white p-4 text-ink shadow-md ring-1 ring-ink/10">
            <p className="text-xs text-ink/50">층별 안내</p>
            <ul className="mt-1 divide-y divide-ink/10">
              {floors.map(({ k, name, summary }) => (
                <li key={k}>
                  <button onClick={() => go(k)} className="flex w-full items-center gap-3 py-2.5 text-left hover:text-brick">
                    <span className="w-9 font-title text-xl text-brick">{k}</span>
                    <span className="min-w-0 flex-1">{name}<span className="block truncate text-xs text-ink/50">{summary}</span></span>
                    <span className={`h-2 w-2 shrink-0 rounded-full ${openF.includes(k) ? "bg-brick" : "bg-ink/15"}`} title={openF.includes(k) ? "펼침" : "접힘"} />
                  </button></li>))}
            </ul>
            <p className="mt-4 text-xs text-ink/50">입주민 명부</p>
            <ul className="mt-1">
              {members.map((m) => (
                <li key={m} className="flex items-center gap-2 py-1 text-sm">
                  <i className="h-2.5 w-2.5 rounded-full" style={{ background: colorOf(m, members) }} />
                  <span className="text-ink/50">{unitOf(m, members)}호</span>{m}{m === me && <span className="text-xs text-brick">(나)</span>}
                  {here && here(m).open > 0 && <i title={here(m).note} aria-label={here(m).note}
                    className={`ml-auto h-2 w-2 rounded-full bg-m3 ${here(m).open === 2 ? "shadow-[0_0_6px_2px_#f2c96b]" : "opacity-50"}`} />}</li>))}
            </ul>
            <div className="mt-4 flex gap-2 text-xs">
              <button onClick={() => setOpenF(floors.map((f) => f.k))} className="flex-1 rounded-lg bg-blush/60 px-2 py-1.5 hover:bg-blush">모두 펴기</button>
              <button onClick={() => setOpenF([])} className="flex-1 rounded-lg bg-blush/60 px-2 py-1.5 hover:bg-blush">모두 접기</button></div>
          </div>
        </aside>
        <div className="min-w-0 px-4 md:px-0">
          <Roof title={title} subtitle={subtitle} />
          {/* 집 몸통: 층마다 두꺼운 바닥 벽으로 분리 */}
          <div className="border-x-[8px] border-ink bg-paper">
            {floors.map(({ k, name, summary, body }) => {
              const open = openF.includes(k);
              return (
                <section key={k} id={`floor-${k}`} className="scroll-mt-4 border-b-[8px] border-ink" aria-label={`${k} ${name}`}>
                  <button onClick={() => toggle(k)} aria-expanded={open}
                    className={`flex w-full items-center gap-3 p-3 text-left transition ${open ? "sticky top-0 z-20 bg-blush" : "hover:bg-ink/5"}`}>
                    <span className={`flex h-14 w-16 shrink-0 items-center justify-center rounded-md font-title text-3xl ring-2 ${open ? "bg-ink text-brick ring-brick" : "bg-ink/80 text-paper/70 ring-transparent"}`}>{k}</span>
                    <span className="min-w-0 flex-1"><span className="block font-title text-lg">{name}</span><span className="block truncate text-xs text-ink/55">{summary}</span></span>
                    <span className="text-ink/40" aria-hidden>{open ? "▴" : "▾"}</span>
                  </button>
                  {open && <div className="border-t-2 border-dashed border-ink/20 bg-white/50 p-3 md:p-4">{body}</div>}
                </section>);
            })}
          </div>
          <Ground mat={mat} />
          <Credits />
        </div>
      </div>
    </div>
  );
}

// 지붕. 입장 화면·첫 화면에서도 쓴다.
export function Roof({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="relative">
      {/* 굴뚝: 지붕 오른쪽 경사 뒤에서 솟는다 (지붕보다 먼저 그려서 아랫부분은 지붕에 가려짐) */}
      <div className="absolute left-[69%] top-2 w-8" aria-hidden>
        <div className="mx-auto mb-0.5 flex w-6 justify-between opacity-70">
          <i className="h-2.5 w-2.5 -translate-y-1 rounded-full bg-ink/15" /><i className="h-3.5 w-3.5 -translate-y-3 rounded-full bg-ink/10" />
        </div>
        <div className="h-2.5 w-8 rounded-sm bg-ink" />
        <div className="mx-auto h-20 w-6" style={{ background: "color-mix(in srgb, var(--color-brick) 70%, black)" }} />
      </div>
      <div className="relative text-center text-paper" style={{ width: "108%", marginLeft: "-4%", height: 156, background: "var(--color-brick)", clipPath: "polygon(50% 0,100% 100%,0 100%)" }}>
        <div className="absolute inset-x-0 bottom-3 px-[18%]">
          <h1 className="font-title text-6xl leading-none text-white">3F</h1>
          <p className="mt-1.5 text-sm text-ink">Friend of a Friend is a Friend</p>
          {(title || subtitle) && <p className="mt-0.5 truncate text-sm">{[title, subtitle].filter(Boolean).join(" · ")}</p>}
        </div>
      </div>
    </div>
  );
}

// 앱 하단 폰트 출처
export function Credits() {
  return (
    <p className="mt-6 text-center text-[11px] leading-relaxed text-ink/40">
      제목 폰트 Cloudsofa 남김체 · 본문 폰트 흥국생명 이서윤체
    </p>
  );
}

// 지면 + 현관
// mat: 현관 앞 매트 글자 (여행방에서 D-day). 술 달린 작은 매트
export function Ground({ mat }: { mat?: string }) {
  return (
    <div className={`relative rounded-b-md bg-m2/50 ${mat ? "h-9" : "h-5"}`}>
      <div className="absolute left-1/2 top-0 h-5 w-24 -translate-x-1/2 rounded-b-md bg-ink/20" aria-hidden />
      {mat && <div className="absolute left-1/2 top-2 -translate-x-1/2 whitespace-nowrap rounded-sm border-x-4 border-dotted border-m3 bg-brick px-3 py-0.5 text-xs text-white shadow-sm"
        title="현관 매트" aria-label={`여행 ${mat}`}>{mat}</div>}
    </div>
  );
}

// 호실 문 (3F 입주민, 입장 화면). children 은 문 아래쪽 내용.
// here: 지금 집에 있으면 문이 활짝(2), 방금 나갔으면 살짝(1) 열리고 안쪽 불빛이 보인다. note 는 문 아래 글씨
const DOOR_DEG = [0, -16, -46] as const;
const LIGHT = ["#3e3b2f", "radial-gradient(circle at 70% 55%, #f5e3b8, #c9a35c 75%)", "radial-gradient(circle at 70% 55%, #fff6d8, #f2c96b 55%, #d4a24c)"];
export function Door({ name, members, me, children, onClick, here }: {
  name: string; members: string[]; me?: string; children?: ReactNode; onClick?: () => void; here?: Here;
}) {
  const Tag = onClick ? "button" : "div";
  const open = here?.open ?? 0;
  return (
    <div className="flex flex-col items-center">
      {/* 문틀(잉크 테두리) 안쪽 = 방 불빛. 문짝은 왼쪽 경첩으로 돈다 */}
      <div className="relative w-full rounded-t-[999px] ring-4 ring-ink" style={{ perspective: 700 }}>
        <div className="absolute inset-0 rounded-t-[999px]" style={{ background: LIGHT[open] }} aria-hidden />
        <Tag onClick={onClick} className={`relative block w-full rounded-t-[999px] px-2 pb-3 pt-9 text-center shadow-sm transition-transform duration-700 ease-out motion-reduce:transition-none ${onClick ? "hover:-translate-y-0.5" : ""}`}
          style={{ background: `color-mix(in srgb, ${colorOf(name, members)} 30%, white)`, transform: `rotateY(${DOOR_DEG[open]}deg)`, transformOrigin: "left center" }}>
          <span className="mx-auto block w-fit rounded bg-ink px-2 py-0.5 text-sm text-brick">{unitOf(name, members)}호</span>
          <span className="mt-1 block truncate text-lg">{name}{name === me && <span className="ml-1 text-xs text-ink/50">(나)</span>}</span>
          {children}
          <i className="absolute right-3 top-[62%] h-2.5 w-2.5 rounded-full bg-ink/70" aria-hidden />
        </Tag>
      </div>
      <div className="h-1.5 w-[104%] rounded-sm bg-ink" aria-hidden />
      {here && <span className={`mt-1 h-4 text-[11px] ${open === 2 ? "text-brick" : "text-ink/45"}`}>{here.note}</span>}
    </div>
  );
}
