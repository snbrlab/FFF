"use client";
// 초대장 버튼: 폰(터치 기기)에서는 공유 창(카톡 등)을 바로 열고, 웹(마우스)에서는 링크를 복사한다.
// (PC 크롬/윈도우는 navigator.share 가 있어도 메일 창이 뜨며 버벅여서 터치 기기에서만 쓴다) 보내면 작은 새가 편지를 물고 날아간다.
// warm 이 있으면(여행 집) 누를 때 고른다: 입주 초대장(이 집 링크) / 🎉 집들이 초대장(보여 줄 층 고르기 → 로그인 없이 구경만, /w/<코드>)
import { useState } from "react";

const FLOORS = [["4F", "사랑방"], ["3F", "입주민"], ["2F", "가계부"], ["1F", "일정"]] as const;

export default function Invite({ title, text = "", warm }: { title: string; text?: string; warm?: (floors: string[]) => Promise<string | null> }) {
  const [state, setState] = useState<"idle" | "sent" | "copied">("idle");
  const [n, setN] = useState(0); // 새 애니메이션을 매번 다시 시작하려고 key 로 쓴다
  const [menu, setMenu] = useState(false), [floors, setFloors] = useState<string[]>(["4F", "3F", "2F", "1F"]), [err, setErr] = useState("");

  async function housewarm() {
    setErr("");
    const code = await warm!(floors);
    if (!code) return setErr("집들이 초대장을 못 만들었어요. 잠시 뒤 다시 해 주세요");
    setMenu(false);
    send(`${location.origin}/w/${code}`, "집들이에 초대합니다! 로그인 없이 구경하기");
  }

  async function send(url = location.href, msg = text) {
    const canShare = typeof navigator.share === "function" && matchMedia("(pointer: coarse)").matches;
    try {
      if (canShare) await navigator.share({ title: "3F 초대장", text: msg ? `[${title}] ${msg}` : title, url }); // 문구: 입주 = 집 이름만, 그 밖 = [집 이름] 한 줄 (12-16 사용자가 고침)
      else await navigator.clipboard.writeText(url);
      setState(canShare ? "sent" : "copied");
    } catch (e) {
      if ((e as Error).name === "AbortError") return; // 공유 창을 닫았을 뿐
      try { await navigator.clipboard.writeText(url); setState("copied"); } catch { return; }
    }
    setN((x) => x + 1);
    setTimeout(() => setState("idle"), 2200);
  }

  return (
    <span className="relative">
    <button onClick={() => (warm ? setMenu(!menu) : send())} aria-label="초대장 보내기" aria-expanded={warm ? menu : undefined} title="이 집 링크를 친구에게 보내요"
      className="compact relative flex items-center gap-1.5 rounded-full bg-blush px-3 py-1.5 text-sm text-ink transition hover:bg-blush/70">
      {/* 봉투: 뒷면 봉인 도장은 벽돌색 */}
      <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" aria-hidden>
        <rect x="2" y="4.5" width="16" height="11" rx="1.8" /><path d="M2.5 5.5 10 11.5l7.5-6" />
        <circle cx="10" cy="11.5" r="2" style={{ fill: "var(--color-brick)", stroke: "none" }} /></svg>
      <span aria-live="polite">{state === "sent" ? "보냈어요!" : state === "copied" ? "링크 복사됨" : "초대장"}</span>
      {state !== "idle" && (
        <svg key={n} viewBox="0 0 30 24" className="bird-fly pointer-events-none absolute -top-2 left-2 h-6 w-8" aria-hidden>
          <ellipse cx="13" cy="11" rx="8" ry="5.5" style={{ fill: "var(--color-ink)" }} />
          <circle cx="22" cy="7" r="3.6" style={{ fill: "var(--color-ink)" }} />
          <path d="M25 6.5l4 1.5-4 1.2z" style={{ fill: "var(--color-m3)" }} />
          <path d="M8 9c2-6 8-6 10-3-3 0-6 2-7 5z" style={{ fill: "var(--color-paper)", opacity: .35 }} />
          <path d="M6 11l-5-3 1 5z" style={{ fill: "var(--color-ink)" }} />
          <rect x="9" y="15" width="9" height="6" rx="1" style={{ fill: "var(--color-brick)" }} />
          <path d="M9.5 15.8 13.5 19l4-3.2" fill="none" stroke="#fff" strokeWidth=".9" /></svg>)}
    </button>
    {menu && (
      <div className="absolute right-0 top-full z-30 mt-2 w-72 rounded-2xl bg-white p-3 text-sm text-ink shadow-xl ring-1 ring-ink/10">
        <button onClick={() => { setMenu(false); send(); }} className="w-full rounded-xl bg-blush px-3 py-2.5 text-left">
          ✉️ 입주 초대장<span className="block text-xs text-ink/55">같이 짜고 고치는 입주민으로</span></button>
        <div className="mt-3 border-t border-dashed border-ink/15 pt-3">
          <p>🎉 집들이 초대장 <span className="text-xs text-ink/55">로그인 없이 구경만</span></p>
          <p className="mb-1.5 mt-2 text-xs text-ink/55">보여 줄 층</p>
          <div className="grid grid-cols-2 gap-1.5">{FLOORS.map(([k, name]) => (
            <button key={k} onClick={() => setFloors(floors.includes(k) ? floors.filter((x) => x !== k) : [...floors, k])} aria-pressed={floors.includes(k)}
              className={`compact rounded-lg px-2 py-1.5 text-left ring-1 ${floors.includes(k) ? "bg-ink text-paper ring-ink" : "ring-ink/15"}`}>{k} {name}</button>))}</div>
          {err && <p className="mt-2 text-xs text-m0">{err}</p>}
          <button onClick={housewarm} disabled={!floors.length} className="mt-2.5 w-full rounded-xl bg-ink py-2 text-paper">집들이 초대장 보내기</button>
          <p className="mt-1.5 text-[11px] text-ink/45">링크는 집 관리에서 닫을 수 있어요</p>
        </div>
      </div>)}
    </span>
  );
}
