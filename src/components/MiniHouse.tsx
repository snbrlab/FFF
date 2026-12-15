// 동네의 작은 집 한 채 (첫 화면 · /lab/overseas)
import { matText } from "@/lib/presence";
import { ROOF, RoofShape } from "@/components/House";
import { flagOf, isAbroad, lookOf } from "@/lib/region";
import { PaintDef, paintFill, type Paint } from "@/components/RoofPaint";

export type Entry = { id: string; name: string; start_date?: string; end_date?: string; region?: string };

// 집 한 채. 지붕 색은 집마다 다르게(id 로 정한다). 국내 집은 내가 꾸민 지붕(paint: 색+무늬)이 있으면 그걸로, 🎨 로 꾸미기
// gift = 놀러 간 집(집들이 링크 /w/<코드>로, href): 문 앞에 선물 상자
export default function MiniHouse({ t, onRemove, paint, onPaint, href, gift }: { t: Entry; onRemove: () => void; paint?: Paint; onPaint?: () => void; href?: string; gift?: boolean }) {
  const hue = [...t.id].reduce((a, c) => a + c.charCodeAt(0), 0) % 6;
  const roof = paint?.c ?? `var(--color-m${hue})`, pid = `rp-${t.id}`;
  const look = lookOf(t.region); // 해외 집은 나라 모양 지붕 (국내는 지금처럼 집마다 다른 색)
  const tag = t.start_date && t.end_date ? matText({ start_date: t.start_date, end_date: t.end_date }) : "";
  return (
    <li className="relative">
      <a href={href ?? `/t/${t.id}`} className="group block rounded-xl pb-1 transition hover:-translate-y-0.5">
        <svg viewBox="0 0 120 100" className="w-full" role="img" aria-label={`${t.name} 집`}>
          {ROOF[look].chimney && <rect x="86" y="14" width="10" height="22" style={{ fill: `color-mix(in srgb, ${roof} 70%, black)` }} />}
          {paint && <defs><PaintDef id={pid} paint={paint} /></defs>}
          {look === "kr" ? <polygon points="60,8 114,46 6,46" style={{ fill: paint ? paintFill(pid, paint) : roof }} />
            : <g transform="translate(6 8) scale(1.08 .38)"><RoofShape look={look} /></g>}
          <rect x="16" y="46" width="88" height="46" rx="2" fill="#fff" style={{ stroke: "var(--color-ink)" }} strokeWidth="3" />
          <path d="M52 92V72a8 8 0 0 1 16 0v20z" style={{ fill: roof }} />
          <rect x="24" y="56" width="17" height="14" rx="1.5" style={{ fill: "var(--color-blush)", stroke: "var(--color-ink)" }} strokeWidth="2" />
          <rect x="79" y="56" width="17" height="14" rx="1.5" style={{ fill: "var(--color-blush)", stroke: "var(--color-ink)" }} strokeWidth="2" />
          {gift && <g transform="translate(80 85)" aria-hidden>
            <rect x="-8" y="-4" width="16" height="11" rx="1" fill="#e0607a" stroke="#a83a52" strokeWidth="1.3" />
            <rect x="-9" y="-7" width="18" height="4.5" rx="1" fill="#e0607a" stroke="#a83a52" strokeWidth="1.3" />
            <rect x="-1.6" y="-7" width="3.2" height="14" fill="#f6d36b" />
            <path d="M0 -7 C-6 -13 -9 -8 -4 -7Z M0 -7 C6 -13 9 -8 4 -7Z" fill="#f6d36b" stroke="#b89128" strokeWidth="1" />
          </g>}
        </svg>
        <span className="mx-auto -mt-1 block w-[92%] rounded bg-ink px-2 py-1 text-center text-sm text-paper"><span className="block truncate">{isAbroad(t.region) && `${flagOf(t.region!)} `}{t.name}</span></span>
        {tag && <span className="mt-1 block text-center text-xs text-brick">{tag}</span>}
      </a>
      {onPaint && look === "kr" && <button onClick={onPaint} aria-label={`${t.name} 지붕 꾸미기`} title="지붕 꾸미기"
        className="compact absolute left-0 top-0 flex h-8 w-8 items-center justify-center rounded-full bg-paper/90 text-sm shadow-sm">🎨</button>}
      <button onClick={onRemove} aria-label={`${t.name} 동네에서 빼기`} title="동네 목록에서만 빼요 (집은 그대로)"
        className="compact absolute right-0 top-0 flex h-8 w-8 items-center justify-center rounded-full bg-paper/90 text-ink/50 shadow-sm hover:text-ink">✕</button>
    </li>
  );
}
