"use client";
// 내 집(/me) 그림 부품: 집 모형 · 정면 돼지 저금통 · 가구 버튼(아래 갈색 이름표) · 아래에서 올라오는 판 · 막대 · 살짝 움직이는 애니메이션.
import type { ReactNode } from "react";
import { won } from "@/lib/money";
import { RoofShape } from "./House";
import type { Look } from "@/lib/region";
import { PaintDef, paintFill, type Paint } from "./RoofPaint";

export const ANIM = `
@keyframes wig { 0%,100% { transform: rotate(0) } 50% { transform: rotate(-12deg) } }
@keyframes sway { 0%,100% { transform: rotate(-4deg) } 50% { transform: rotate(3deg) } }
@keyframes float { 0% { transform: translateY(70%) rotate(-5deg); opacity: 0 } 12% { opacity: 1 } 50% { transform: translateY(-90%) rotate(5deg) } 100% { transform: translateY(-260%) rotate(-5deg); opacity: 1 } }
@keyframes glint { 0%,70%,100% { opacity: 0 } 80% { opacity: 1 } }
@keyframes flip { from { transform: perspective(900px) rotateY(-70deg); opacity: .4 } to { transform: none; opacity: 1 } }
@media (prefers-reduced-motion: no-preference) {
  .a-wig { animation: wig 2.4s ease-in-out infinite; transform-origin: 0 100%; }
  .a-sway { animation: sway 3.2s ease-in-out infinite; transform-origin: 50% 0; }
  .a-glint { animation: glint 2.8s ease-in-out infinite; }
  .a-float { animation: float 10s linear infinite; }
  .a-flip { animation: flip .35s ease-out; transform-origin: 0 50%; }
  .a-flipb { animation: flip .35s ease-out reverse; transform-origin: 0 50%; }
}`;
// 막대 한 줄 (가계부 판)
export const Bar = ({ label, v, max, color = "var(--color-m2)", note }: { label: ReactNode; v: number; max: number; color?: string; note?: string }) => (
  <li className="grid grid-cols-[4.5rem_minmax(0,1fr)_auto] items-center gap-2 text-sm">
    <span className="truncate">{label}</span>
    <span className="h-3 rounded-full bg-ink/10"><span className="block h-3 rounded-full" style={{ width: `${(v / max) * 100}%`, background: color }} /></span>
    <span className="tabular-nums text-xs">{won(v)}{note && <span className="ml-1 text-ink/45">{note}</span>}</span>
  </li>);

export const wood = "#a87b50", woodDark = "#5a3e28";
// 가구 이름표: 크림 종이 꼬리표 + 갈색 글씨 + 얇은 갈색 테두리 (어두운 캡슐은 벽지·책상 위에서 무거워서)
export const TAG = "pointer-events-none z-10 whitespace-nowrap rounded-md border border-[#5a3e28]/35 bg-[#fffaf2] px-1.5 py-0.5 text-[10px] text-[#5a3e28] shadow-sm";

// 장식장 집 모형. 국내 집은 동네에서 꾸민 지붕(paint)을 그대로
export function Model({ t, className = "" }: { t: { id?: string; look: Look; color: string; paint?: Paint }; className?: string }) {
  const pid = `mp-${t.id}`;
  return (
    <svg viewBox="0 0 60 56" className={className} aria-hidden>
      {t.paint && <defs><PaintDef id={pid} paint={t.paint} /></defs>}
      {t.look === "kr" ? <polygon points="30,4 57,24 3,24" style={{ fill: t.paint ? paintFill(pid, t.paint) : "var(--color-brick)" }} />
        : <g transform="translate(2 4) scale(.56 .2)"><RoofShape look={t.look} /></g>}
      <rect x="9" y="24" width="42" height="28" rx="1.5" fill="#fff" style={{ stroke: "var(--color-ink)" }} strokeWidth="2.5" />
      <path d="M25 52V42a5 5 0 0 1 10 0v10z" style={{ fill: t.paint?.c ?? t.color }} />
    </svg>
  );
}

// 정면 돼지 저금통: 동그란 몸, 세모 귀, 가운데 코(콧구멍 둘), 볼터치, 머리 위 동전 구멍 + 들어가는 동전
export function Pig({ className = "" }: { className?: string }) {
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

export function Hit({ label, onClick, className, children, badge }: { label: string; onClick: () => void; className: string; children: ReactNode; badge?: ReactNode }) {
  return (
    <button onClick={onClick} aria-label={label} className={`group absolute ${className}`}>
      {children}{badge}
      <span className={`absolute left-1/2 top-full mt-1 -translate-x-1/2 ${TAG}`}>{label}</span>
    </button>
  );
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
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

