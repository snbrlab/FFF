"use client";
// 3층 집 셸: 지붕 · 층(굵은 바닥 벽, 층마다 접고 펴기) · 지면 · 층별 안내도(넓은 화면).
// 실제 앱(TripView)과 /demo 가 같이 쓴다. 층 내용은 바깥에서 넣는다.
import { useState, type ReactNode } from "react";
import { colorOf, unitOf } from "@/lib/who";
import type { Here } from "@/lib/presence";
import type { Look } from "@/lib/region";

// 나라별 지붕 (해외 집). 0~100 좌표, 지붕 칸 크기에 맞춰 늘린다. 동네의 작은 집도 같은 모양을 쓴다.
// kr 벽돌 박공 · jp 휘어 내린 기와 · cn 끝이 들린 처마 + 붉은 용마루 · eu 망사르드(파리 지붕) · us 꺾인 박공(갬브럴, 미국 시골집) + 흰 테두리 · sea 방갈로 초가 + 술 장식 + 야자수
export const STRAW = "#DFBE6E"; // 동남아 초가: 밝은 볏짚 (12-18 "칙칙하다" → 올리브 섞인 색에서)
const fringe = Array.from({ length: 17 }, (_, i) => `L${100 - i * 6.25} ${i % 2 ? 100 : 94}`).join("");
export const ROOF: Record<Look, { d: string; fill: string; extra?: string; extraFill?: string; dark?: boolean; chimney?: boolean; lines?: "h" | "v" }> = {
  kr: { d: "M50 0L100 100H0Z", fill: "var(--color-brick)", chimney: true },
  jp: { d: "M50 2C42 48 20 82 0 90V100H100V90C80 82 58 48 50 2Z", fill: "#5b594e", dark: true, lines: "h" },
  cn: { d: "M28 10H72C76 52 88 76 100 68L96 100H4L0 68C12 76 24 52 28 10Z", fill: "var(--color-m3)", extra: "M24 4H76V12H24Z", extraFill: "var(--color-brick)", lines: "h" },
  eu: { d: "M20 6H80L97 100H3Z", fill: "var(--color-m1)", extra: "M18 2H82V8H18Z", extraFill: "var(--color-ink)", dark: true, chimney: true },
  us: { d: "M30 4H70L92 46L100 100H0L8 46Z", fill: "var(--color-m5)", lines: "h", dark: true, extra: "M30 4H70L92 46L100 100H0L8 46Z M31.5 6.5H68.5L89.8 47L97.6 100H2.4L10.2 47Z", extraFill: "#fff" }, // 흰 테두리 (안쪽 구멍 evenodd)
  sea: { d: `M50 0L100 94${fringe}L0 94Z`, fill: STRAW, lines: "v", extra: "M91 96C90 70 91 42 87 22H89.5C93.5 42 93.5 70 94 96Z M88 21C81 13 74 15 70 22C76 17 83 18 88 21Z M88 21C95 13 99 15 100 21C97 17 93 18 88 21Z M88 21C86 11 81 7 76 7C81 10 85 14 88 21Z M88 21C91 11 95 8 99 8C95 11 91 15 88 21Z", extraFill: "var(--color-m5)" }, // 방갈로 초가 + 오른쪽 야자수
// 12-18 추가: mn 몽골 게르(둥근 천막 지붕 + 천창 + 벽돌 띠) · me 중동(평지붕 청록 난간 + 금빛 돔 + 꼭대기 첨탑)
  mn: { d: "M0 100C6 62 26 30 50 24C74 30 94 62 100 100Z", fill: "var(--color-m1)", dark: true, extra: "M38 16H62V26H38Z M2 92C3 88 4 86 5 84H95C96 86 97 88 98 92Z", extraFill: "var(--color-brick)" },
  me: { d: "M22 64C22 14 78 14 78 64Z", fill: "var(--color-m3)", dark: true, extra: "M0 100V64H100V100Z M49 2H51V17H49Z", extraFill: "var(--color-m5)" }, // 금빛 돔 + 청록 난간(흰 글씨가 보이게)
};
// 지붕 모양 SVG 조각 (지붕 칸·작은 집 공용). 무늬 줄은 기와(가로)·초가(세로) 느낌
export function RoofShape({ look }: { look: Look }) {
  const r = ROOF[look], id = `roof-${look}`;
  return <>
    <defs><clipPath id={id}><path d={r.d} /></clipPath></defs>
    <path d={r.d} fillRule="evenodd" style={{ fill: r.fill }} />
    {r.lines && <g clipPath={`url(#${id})`} stroke="#0002" strokeWidth="1" vectorEffect="non-scaling-stroke">
      {Array.from({ length: r.lines === "h" ? 9 : 25 }, (_, i) => r.lines === "h"
        ? <line key={i} x1="0" x2="100" y1={(i + 1) * 10} y2={(i + 1) * 10} vectorEffect="non-scaling-stroke" />
        : <line key={i} x1={i * 4 + 2} x2={i * 4 + 2} y1="0" y2="100" vectorEffect="non-scaling-stroke" />)}</g>}
    {r.extra && <path d={r.extra} fillRule="evenodd" style={{ fill: r.extraFill }} />}
  </>;
}

export type FloorKey = "4F" | "3F" | "2F" | "1F";
export type FloorDef = { k: FloorKey; name: string; summary: string; body: ReactNode };

// here: 입주민이 지금 집에 있는지 (3F 문 열기·안내판 불빛). mat: 현관 매트 글자 (D-day)
export default function House({ title, subtitle, floors, members, me, top, here, mat, footer, look, flag, first = ["4F"], side }: {
  title: string; subtitle: string; floors: FloorDef[]; members: string[]; me: string; top?: ReactNode; first?: FloorKey[]; side?: ReactNode; /* 현관 매트 옆 (방명록) */
  here?: (m: string) => Here; mat?: string; footer?: ReactNode; look?: Look; flag?: string;
}) {
  const [openF, setOpenF] = useState<FloorKey[]>(first); // 처음엔 4F 사랑방만 (들어오면 메모·가고 싶은 곳부터). 집들이는 보여 주는 맨 위층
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
                    className={`ml-auto h-2 w-2 rounded-full bg-[#f2c96b] ${here(m).open === 2 ? "shadow-[0_0_6px_2px_#f2c96b]" : "opacity-40"}`} />}</li>))}
            </ul>
            <div className="mt-4 flex gap-2 text-xs">
              <button onClick={() => setOpenF(floors.map((f) => f.k))} className="flex-1 rounded-lg bg-blush/60 px-2 py-1.5 hover:bg-blush">모두 펴기</button>
              <button onClick={() => setOpenF([])} className="flex-1 rounded-lg bg-blush/60 px-2 py-1.5 hover:bg-blush">모두 접기</button></div>
          </div>
        </aside>
        <div className="min-w-0 px-4 md:px-0">
          <Roof title={title} subtitle={subtitle} look={look} flag={flag} />
          {/* 집 몸통: 층마다 두꺼운 바닥 벽으로 분리 */}
          <div className="border-x-[8px] border-ink bg-paper">
            {floors.map(({ k, name, summary, body }) => {
              const open = openF.includes(k);
              // 펼친 층 머리는 시계 줄 바로 아래에 고정 (safe-area: 홈 화면 앱에서 시계 뒤로 들어가지 않게)
              return (
                <section key={k} id={`floor-${k}`} className="scroll-mt-[calc(env(safe-area-inset-top)+1rem)] border-b-[8px] border-ink" aria-label={`${k} ${name}`}>
                  <button onClick={() => toggle(k)} aria-expanded={open}
                    className={`flex w-full items-center gap-3 p-3 text-left transition ${open ? "sticky top-[env(safe-area-inset-top)] z-20 bg-blush" : "hover:bg-ink/5"}`}>
                    <span className={`flex h-14 w-16 shrink-0 items-center justify-center rounded-md font-title text-3xl ring-2 ${open ? "bg-ink text-brick ring-brick" : "bg-ink/80 text-paper/70 ring-transparent"}`}>{k}</span>
                    <span className="min-w-0 flex-1"><span className="block font-title text-lg">{name}</span><span className="block truncate text-xs text-ink/55">{summary}</span></span>
                    <span className="text-ink/40" aria-hidden>{open ? "▴" : "▾"}</span>
                  </button>
                  {open && <div className="border-t-2 border-dashed border-ink/20 bg-white/50 p-3 md:p-4">{body}</div>}
                </section>);
            })}
          </div>
          <Ground mat={mat} side={side} />
          {footer}
          <Credits />
        </div>
      </div>
    </div>
  );
}

// 지붕. 입장 화면·첫 화면에서도 쓴다.
// look: 나라별 지붕 (기본 = 국내 벽돌). flag: 여행 이름 띠 앞 국기
export function Roof({ title, subtitle, look = "kr", flag }: { title: string; subtitle: string; look?: Look; flag?: string }) {
  const r = ROOF[look];
  return (
    <div className="relative">
      {/* 시계 줄 가리개: 홈 화면 앱에서 스크롤한 내용이 시계·배터리 뒤로 비치지 않게 (사파리 탭에서는 높이 0) */}
      <div className="fixed inset-x-0 top-0 z-30 h-[env(safe-area-inset-top)] bg-paper" aria-hidden />
      {/* 새로고침: 홈 화면 앱에는 주소창·당겨서 새로고침이 없다. 지붕 왼쪽 위 빈 곳 */}
      <button onClick={() => location.reload()} aria-label="새로고침" title="새로고침"
        className="compact absolute left-0 top-1 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-ink/10 text-lg text-ink/60 hover:bg-ink/20">↻</button>
      {/* 굴뚝: 지붕 오른쪽 경사 뒤에서 솟는다 (지붕보다 먼저 그려서 아랫부분은 지붕에 가려짐) */}
      {r.chimney && <div className="absolute left-[69%] top-2 w-8" aria-hidden>
        <div className="mx-auto mb-0.5 flex w-6 justify-between opacity-70">
          <i className="h-2.5 w-2.5 -translate-y-1 rounded-full bg-ink/15" /><i className="h-3.5 w-3.5 -translate-y-3 rounded-full bg-ink/10" />
        </div>
        <div className="h-2.5 w-8 rounded-sm bg-ink" />
        <div className="mx-auto h-20 w-6" style={{ background: "color-mix(in srgb, var(--color-brick) 70%, black)" }} />
      </div>}
      <div className="relative text-center text-paper" style={{ width: "108%", marginLeft: "-4%", height: 156 }}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden><RoofShape look={look} /></svg>
        <div className="absolute inset-x-0 bottom-3 px-[18%]">
          <h1 className="font-title text-6xl leading-none text-white">3F</h1>
          <p className={`mt-1.5 text-sm ${r.dark ? "text-white/85" : "text-ink"}`}>Friend of a Friend is a Friend</p>
          {(title || subtitle) && <p className="mt-1.5"><span className="inline-block max-w-full truncate rounded bg-ink px-3 py-0.5 align-top text-sm text-white">{flag && `${flag} `}{[title, subtitle].filter(Boolean).join(" · ")}</span></p>}
        </div>
      </div>
    </div>
  );
}

// 앱 하단 폰트 출처
export function Credits() {
  return (
    <p className="mt-6 text-center text-[11px] text-ink/40">폰트 Cloudsofa 남김체 · 흥국생명 이서윤체 · © 2026 snbrlab · <a href="/privacy" className="underline">개인정보 처리방침</a></p>
  );
}

// 지면 + 현관
// mat: 현관 앞 매트 글자 (여행방에서 D-day). 술 달린 작은 매트
// side: 현관 매트 바로 오른쪽 땅 위에 세우는 것 (방명록)
export function Ground({ mat, side }: { mat?: string; side?: ReactNode }) {
  return (
    <div className={`relative rounded-b-md bg-m2/50 ${mat ? "h-9" : "h-5"}`}>
      {side && <div className="absolute bottom-1 left-[calc(50%+3.4rem)] z-10">{side}</div>}
      <div className="absolute left-1/2 top-0 h-5 w-24 -translate-x-1/2 rounded-b-md bg-ink/20" aria-hidden />
      {mat && <div className="absolute left-1/2 top-2 -translate-x-1/2 whitespace-nowrap rounded-sm border-x-4 border-dotted border-m3 bg-brick px-3 py-0.5 text-xs text-white shadow-sm"
        title="현관 매트" aria-label={`여행 ${mat}`}>{mat}</div>}
    </div>
  );
}

// 호실 문 (3F 입주민, 입장 화면). children 은 문 아래쪽 내용.
// here: 지금 집에 있으면(2) 호수 옆 불이 환하게, 방금 나갔으면(1) 희미하게 켜진다
export function Door({ name, members, me, children, onClick, here }: {
  name: string; members: string[]; me?: string; children?: ReactNode; onClick?: () => void; here?: Here;
}) {
  const Tag = onClick ? "button" : "div";
  const open = here?.open ?? 0;
  return (
    <div className="mx-auto flex w-full max-w-[11rem] flex-col items-center"> {/* 폭 상한: 넓은 칸에서 아치가 반원 돔처럼 퍼지지 않게 (폰에서 보이는 크기) */}
      <Tag onClick={onClick} className={`relative block w-full rounded-t-[999px] px-2 pb-3 pt-9 text-center shadow-sm ring-4 ring-ink ${onClick ? "transition hover:-translate-y-0.5" : ""}`}
        style={{ background: `color-mix(in srgb, ${colorOf(name, members)} 30%, white)` }}>
        <span className="mx-auto flex w-fit items-center gap-1.5 rounded bg-ink px-2 py-0.5 text-sm text-brick">
          {unitOf(name, members)}호
          {/* 호수 옆 작은 불: 지금 집에 있으면 환하게, 방금 나갔으면 희미하게 */}
          {open > 0 && <i title={here!.note} aria-label={here!.note}
            className={`h-2 w-2 rounded-full bg-[#f2c96b] ${open === 2 ? "shadow-[0_0_6px_2px_#f2c96b]" : "opacity-40"}`} />}
        </span>
        <span className="mt-1 block truncate text-lg">{name}{name === me && <span className="ml-1 text-xs text-ink/50">(나)</span>}</span>
        {children}
        <i className="absolute right-3 top-[62%] h-2.5 w-2.5 rounded-full bg-ink/70" aria-hidden />
      </Tag>
      <div className="h-1.5 w-[104%] rounded-sm bg-ink" aria-hidden />
    </div>
  );
}
