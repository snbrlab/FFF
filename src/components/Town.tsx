"use client";
// 동네·단지 화면이 같이 쓰는 부품: 집 타일, 공사장 소품, 공사 개요 안내판(새 집 짓기 / 새 단지 세우기)
import { useState, type ReactNode } from "react";
import { matText } from "@/lib/presence";

export type Entry = { id: string; name: string; start_date?: string; end_date?: string };
export const split = (s: string) => s.split(/[,\s]+/).map((x) => x.trim()).filter(Boolean);

// 집 한 채. 지붕 색은 집마다 다르게(id 로 정한다). onRemove 가 있으면 ✕ (기본: 동네 목록에서만 빼기)
export function MiniHouse({ t, onRemove, removeLabel = "동네에서 빼기", removeTitle = "동네 목록에서만 빼요 (집은 그대로)" }: {
  t: Entry; onRemove?: () => void; removeLabel?: string; removeTitle?: string;
}) {
  const hue = [...t.id].reduce((a, c) => a + c.charCodeAt(0), 0) % 6;
  const roof = `var(--color-m${hue})`;
  const tag = t.start_date && t.end_date ? matText({ start_date: t.start_date, end_date: t.end_date }) : "";
  return (
    <li className="relative">
      <a href={`/t/${t.id}`} className="group block rounded-xl pb-1 transition hover:-translate-y-0.5">
        <svg viewBox="0 0 120 100" className="w-full" role="img" aria-label={`${t.name} 집`}>
          <rect x="86" y="14" width="10" height="22" style={{ fill: `color-mix(in srgb, ${roof} 70%, black)` }} />
          <polygon points="60,8 114,46 6,46" style={{ fill: roof }} />
          <rect x="16" y="46" width="88" height="46" rx="2" fill="#fff" style={{ stroke: "var(--color-ink)" }} strokeWidth="3" />
          <path d="M52 92V72a8 8 0 0 1 16 0v20z" style={{ fill: roof }} />
          <rect x="24" y="56" width="17" height="14" rx="1.5" style={{ fill: "var(--color-blush)", stroke: "var(--color-ink)" }} strokeWidth="2" />
          <rect x="79" y="56" width="17" height="14" rx="1.5" style={{ fill: "var(--color-blush)", stroke: "var(--color-ink)" }} strokeWidth="2" />
        </svg>
        <span className="mx-auto -mt-1 block w-[92%] rounded bg-ink px-2 py-1 text-center text-sm text-paper"><span className="block truncate">{t.name}</span></span>
        {tag && <span className="mt-1 block text-center text-xs text-brick">{tag}</span>}
      </a>
      {onRemove && <button onClick={onRemove} aria-label={`${t.name} ${removeLabel}`} title={removeTitle}
        className="compact absolute right-0 top-0 flex h-8 w-8 items-center justify-center rounded-full bg-paper/90 text-ink/50 shadow-sm hover:text-ink">✕</button>}
    </li>
  );
}

// 공사장 소품: 사선 줄무늬 테이프(머스터드·잉크), 라바콘, 안전모
export const hazard = { background: "repeating-linear-gradient(-45deg, var(--color-m3) 0 12px, var(--color-ink) 12px 24px)" };
export function Cone() {
  return (
    <svg viewBox="0 0 28 34" className="h-9 w-7 shrink-0" aria-hidden>
      <rect x="2" y="28" width="24" height="5" rx="1.5" style={{ fill: "var(--color-ink)" }} />
      <path d="M14 2l9 26H5z" style={{ fill: "var(--color-brick)" }} />
      <path d="M10.5 14h7l1.4 4H9.1z" fill="#fff" />
    </svg>
  );
}
export function HardHat() {
  return (
    <svg viewBox="0 0 20 20" className="h-6 w-6" aria-hidden>
      <path d="M3 13a7 7 0 0 1 14 0z" style={{ fill: "var(--color-ink)" }} />
      <rect x="1.5" y="13" width="17" height="3" rx="1.2" style={{ fill: "var(--color-ink)" }} />
      <path d="M9 5.5h2V10H9z" style={{ fill: "var(--color-m3)" }} />
    </svg>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return <div className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-2 p-3"><dt className="pt-2.5 text-xs text-ink/60">{label}</dt><dd className="min-w-0">{children}</dd></div>;
}

export type SignValues = { name: string; start: string; end: string; members: string[] };

// 공사 개요 안내판. 닫혀 있으면 버튼, 열면 안내판. 새 집 짓기(날짜 있음)와 새 단지 세우기(날짜 없음)가 같이 쓴다.
// defaultMembers: 단지 안에서 새 집을 지을 때 단지 명단을 미리 채운다(고칠 수 있음 = 집마다 달라질 수 있다).
// onSubmit 은 오류 문구를 돌려주면 안내판에 띄운다. 성공하면 보통 다른 화면으로 이동한다.
export function BuildSign({ open, onOpen, onClose, canClose = true, variant = "tape", buttonText, heading, nameLabel, namePlaceholder, withDates, memberHint, submitText, defaultMembers = [], onSubmit }: {
  open: boolean; onOpen: () => void; onClose: () => void; canClose?: boolean; variant?: "tape" | "plain";
  buttonText: string; heading: string; nameLabel: string; namePlaceholder: string; withDates: boolean; memberHint?: string;
  submitText: string; defaultMembers?: string[]; onSubmit: (v: SignValues) => Promise<string | void>;
}) {
  const [name, setName] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [names, setNames] = useState<string[]>(defaultMembers);
  const [draft, setDraft] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const add = (raw: string) => { setNames((n) => [...new Set([...n, ...split(raw)])].slice(0, 12)); setDraft(""); };

  async function submit() {
    const ms = [...new Set([...names, ...split(draft)])];
    if (!name.trim()) return setErr(`${nameLabel}을 적어 주세요`);
    if (withDates && (!start || !end || end < start)) return setErr("공사기간을 확인해 주세요 (시작일 ≤ 종료일)");
    if (ms.length < 1) return setErr("입주 예정자를 한 명 이상 적어 주세요");
    if (ms.length > 12) return setErr("입주민은 12명까지예요");
    setBusy(true); setErr("");
    const msg = await onSubmit({ name: name.trim(), start, end, members: ms });
    if (msg) { setBusy(false); setErr(msg); }
  }

  if (!open) return variant === "tape" ? (
    <div className="flex items-end justify-center gap-4">
      <Cone />
      <button onClick={onOpen} className="rounded-md p-1.5 shadow-md transition hover:-translate-y-0.5" style={hazard}>
        <span className="flex items-center gap-2 rounded-sm bg-m3 px-6 py-3 text-lg text-ink"><HardHat />{buttonText}</span>
      </button>
      <Cone />
    </div>
  ) : (
    <button onClick={onOpen} className="mx-auto flex items-center gap-2 rounded-full border-2 border-dashed border-ink/40 bg-white/60 px-5 py-2.5 transition hover:border-brick hover:text-brick">
      <span aria-hidden className="text-xl leading-none">＋</span>{buttonText}
    </button>
  );

  return (
    <div className="overflow-hidden rounded-lg border-4 border-ink bg-white shadow-md">
      <div className="flex items-center justify-between bg-ink px-4 py-2 text-paper">
        <span className="font-title text-lg tracking-widest">{heading}</span>
        {canClose && <button onClick={onClose} aria-label="안내판 접기" title="접기" className="compact text-paper/70 hover:text-paper">▴</button>}
      </div>
      <dl className="divide-y divide-ink/15 text-sm">
        <Row label={nameLabel}><input className="w-full" placeholder={namePlaceholder} value={name} onChange={(e) => setName(e.target.value)} maxLength={40} /></Row>
        {withDates && (
          <Row label="공사기간">
            <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
              <input type="date" className="min-w-0" aria-label="시작일" value={start} onChange={(e) => { setStart(e.target.value); if (!end || end < e.target.value) setEnd(e.target.value); }} />
              <span aria-hidden>~</span>
              <input type="date" className="min-w-0" aria-label="종료일" min={start} value={end} onChange={(e) => setEnd(e.target.value)} />
            </div>
          </Row>)}
        <Row label="입주 예정">
          <div className="flex flex-wrap gap-1.5">
            {names.map((n, i) => (
              <span key={n} className="inline-flex items-center gap-1 rounded bg-blush px-2 py-1 text-sm">
                <i className="h-2.5 w-2.5 rounded-full" style={{ background: `var(--color-m${i % 6})` }} />
                <span className="text-ink/50">{301 + i}호</span>{n}
                <button onClick={() => setNames(names.filter((x) => x !== n))} aria-label={`${n} 빼기`} className="compact -mr-1 flex h-6 w-6 items-center justify-center text-ink/40 hover:text-ink">✕</button>
              </span>))}
          </div>
          <input className="mt-2 w-full" placeholder={names.length ? "이름을 쓰고 엔터" : "이름을 쓰고 엔터 (첫 번째가 나)"} value={draft}
            onChange={(e) => (/[,\s]$/.test(e.target.value) ? add(e.target.value) : setDraft(e.target.value))}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); add(draft); } }}
            onBlur={() => draft.trim() && add(draft)} />
          <p className="mt-1 text-xs text-ink/45">{memberHint ?? "적은 순서대로 301호, 302호… 를 받아요. 로그인 없이 링크 하나로 입장해요 (최대 12명)"}</p>
        </Row>
      </dl>
      {err && <p className="px-4 pb-2 text-sm text-m0">{err}</p>}
      <div className="p-3 pt-1"><button onClick={submit} disabled={busy} className="w-full rounded-2xl bg-ink py-3.5 text-lg text-paper shadow-sm">{busy ? "짓는 중…" : submitText}</button></div>
      {withDates && <div className="h-2.5" style={hazard} aria-hidden />}
    </div>
  );
}
