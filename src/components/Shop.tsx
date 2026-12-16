"use client";
// 동네 구멍가게: 로고 집 왼쪽의 작은 가게(오른쪽 전봇대와 짝) → 누르면 구멍가게 안 /shop (계산대 = [영수증 끊기], 꽂이(송곳)에 끊은 영수증).
// 꽂이는 송곳에 꽂힌 영수증 다발(정산 남은 장은 살구색 가장자리), 누르면 펼쳐서 목록. 집(새 집 짓기)과 섞지 않는다.
import { PalChips, seatPals, usePals } from "./Friends";
import { useEffect, useState, type ReactNode } from "react";
import { anonClient, authClient } from "@/lib/supabase";
import { PEOPLE, rememberPeople } from "@/lib/receipts";

export type Slip = { id: string; name: string; date: string; total: number; people: number; left: number };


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

function List({ slips, onClose, onRemove }: { slips: Slip[]; onClose: () => void; onRemove?: (id: string) => void }) {
  return (
    <div className="mt-5">
      <div className="mb-2 flex items-center justify-between text-xs text-ink/45"><span>영수증 꽂이 · {slips.length}장</span>
        <button onClick={onClose} className="compact rounded-full px-2 py-1 ring-1 ring-ink/15">다발로 접기</button></div>
      <ul className="space-y-2">
        {slips.map((s) => (
          <li key={s.id} className="relative" style={{ transform: `rotate(${tilt(s.id) * 0.25}deg)` }}>
            {onRemove && <button onClick={() => onRemove(s.id)} aria-label={`${s.name} 꽂이에서 빼기`} title="꽂이에서만 빼요 (영수증은 그대로)"
              className="compact absolute -right-3 -top-3 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-paper text-xs text-ink/50 shadow ring-1 ring-ink/10">✕</button>}
            <a href={`/r/${s.id}`} className={`block border border-ink/10 px-3 py-2 shadow-sm ${s.left ? "bg-blush/50" : "bg-paper/60"}`}>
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

// 가게 그림: 간판 · 줄무늬 차양(물결) · 진열창(과자) · 문. 로고 집 왼쪽에 전봇대와 짝으로 작게 선다
function Kiosk() {
  const stripes = Array.from({ length: 8 }, (_, i) => i);
  return (
    <svg viewBox="0 0 72 80" className="w-full" aria-hidden>
      <rect x="4" y="3" width="64" height="15" rx="2" style={{ fill: "var(--color-ink)" }} />
      <text x="36" y="14" textAnchor="middle" fontSize="8.5" fill="#fff" className="font-title" letterSpacing="1">구멍가게</text>
      {stripes.map((i) => <rect key={i} x={4 + i * 8} y="18" width="8" height="9" style={{ fill: i % 2 ? "#fff" : "var(--color-brick)" }} />)}
      {stripes.map((i) => <circle key={i} cx={8 + i * 8} cy="27" r="4" style={{ fill: i % 2 ? "#fff" : "var(--color-brick)" }} />)}
      <rect x="9" y="31" width="54" height="45" fill="#fff" style={{ stroke: "var(--color-ink)" }} strokeWidth="2.5" />
      <rect x="14" y="38" width="23" height="18" rx="1" style={{ fill: "var(--color-blush)", stroke: "var(--color-ink)" }} strokeWidth="2" />
      <line x1="14" y1="47" x2="37" y2="47" style={{ stroke: "var(--color-ink)" }} strokeWidth="1.2" />
      <rect x="17" y="41" width="4" height="6" style={{ fill: "var(--color-m3)" }} /><rect x="23" y="42" width="5" height="5" style={{ fill: "var(--color-m1)" }} />
      <circle cx="32" cy="44.5" r="2.5" style={{ fill: "var(--color-m0)" }} />
      <rect x="17" y="50" width="6" height="6" style={{ fill: "var(--color-m5)" }} /><rect x="25" y="51" width="4" height="5" style={{ fill: "var(--color-m3)" }} />
      <path d="M42 76V45a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v31z" style={{ fill: "var(--color-m3)", stroke: "var(--color-ink)" }} strokeWidth="2" />
      <circle cx="54" cy="61" r="1.5" style={{ fill: "var(--color-ink)" }} />
      <rect x="0" y="76" width="72" height="3" rx="1.5" style={{ fill: "var(--color-m2)", opacity: 0.5 }} />
    </svg>
  );
}

// 로고 옆 작은 가게: 누르면 구멍가게 안(/shop)으로. 정산 남은 영수증이 있으면 빨간 딱지
export function ShopKiosk({ left }: { left: number }) {
  return (
    <a href="/shop" aria-label={`3F 구멍가게: 영수증 끊기·꽂이${left ? ` (정산 남은 영수증 ${left}장)` : ""}`}
      className="relative block w-16 transition hover:-translate-y-0.5 min-[360px]:w-[4.5rem]">
      <Kiosk />
      {left > 0 && <span className="absolute -top-4 right-0 rounded-full bg-brick px-1.5 py-0.5 text-[9px] leading-none text-white shadow">정산 {left}</span>}
    </a>
  );
}

const awning = { background: "repeating-linear-gradient(90deg, var(--color-brick) 0 22px, #fff 22px 44px)" };
// 구멍가게 안(/shop): 큰 가게 앞면 — 간판 · 줄무늬 차양 · 계산대([영수증 끊기]) · 꽂이 다발
// counter: 계산대 대신 그릴 것 (견본 페이지용)
// onRemove: 펼친 꽂이에서 ✕ = 이 기기 꽂이에서만 빼기
export default function Shop({ slips, counter, onRemove }: { slips: Slip[]; counter?: (close: () => void) => ReactNode; onRemove?: (id: string) => void }) {
  const [cutting, setCutting] = useState(false);
  const [list, setList] = useState(false);
  const sorted = [...slips].sort((a, b) => (b.left > 0 ? 1 : 0) - (a.left > 0 ? 1 : 0) || b.date.localeCompare(a.date));
  return (
    <section aria-label="3F 구멍가게" className="mx-auto max-w-md">
      <div className="mx-6 rounded-t-md bg-ink px-4 py-1.5 text-center font-title text-lg tracking-[0.3em] text-paper">3F 구멍가게</div>
      <div className="relative h-7" style={awning} aria-hidden>
        <div className="absolute inset-x-0 -bottom-2 h-2" style={{ background: "radial-gradient(circle at 11px 0, var(--color-brick) 7px, transparent 7.5px) 0 0/44px 8px, radial-gradient(circle at 33px 0, #fff 7px, transparent 7.5px) 0 0/44px 8px" }} />
      </div>
      <div className="border-x-4 border-b-4 border-ink bg-white px-4 pb-9 pt-5">
        <p className="mb-3 text-center text-sm text-ink/55">하루 모임(회식·생일)을 영수증 한 장으로 끊어서 정산해요.<br />링크만 있으면 앱 없이도 봐요.</p>
        {cutting ? (counter?.(() => setCutting(false)) ?? <Counter onClose={() => setCutting(false)} />) : (
          <button onClick={() => setCutting(true)} className="flex w-full items-center justify-center gap-2 rounded-xl bg-m3 py-3.5 text-lg text-ink shadow-[0_3px_0_var(--color-ink)] transition active:translate-y-[3px] active:shadow-none">
            <span aria-hidden>🧾</span>영수증 끊기
          </button>)}
        {sorted.length > 0
          ? (list ? <List slips={sorted} onClose={() => setList(false)} onRemove={onRemove} /> : <Bundle slips={sorted} onOpen={() => setList(true)} />)
          : <p className="mt-6 text-center text-sm text-ink/40">아직 꽂힌 영수증이 없어요</p>}
      </div>
    </section>
  );
}

// 계산대: 영수증 끊기 (이름·날짜·같이한 사람). 첫 번째 사람 = 나 → 이 기기에 기억하고 영수증으로 간다
const split = (s: string) => s.split(/[,\s]+/).map((x) => x.trim()).filter(Boolean);
export function Counter({ onClose }: { onClose: () => void }) {
  const now = new Date(), ymd = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`; // KST: toISOString 금지
  const [name, setName] = useState(`${now.getMonth() + 1}/${now.getDate()} 모임`);
  const [date, setDate] = useState(ymd);
  const [people, setPeople] = useState<string[]>([]);
  const [recent, setRecent] = useState<string[]>([]);
  const [draft, setDraft] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const pals = usePals(), [picked, setPicked] = useState<Record<string, string>>({}); // 친구 칩 → 이름: 친구 id
  useEffect(() => { try { setRecent(JSON.parse(localStorage.getItem(PEOPLE) ?? "[]")); } catch {} }, []);
  // 내 기본 이름(내 집 열쇠걸이)이 있으면 "첫 번째 = 나"로 미리 (로그인 안 했으면 없음)
  useEffect(() => { authClient().auth.getSession().then(({ data }) => { const n = data.session?.user.user_metadata?.home_name as string | undefined; if (n) setPeople((p) => (p.length ? p : [n])); }); }, []);
  const add = (raw: string) => { setPeople((p) => [...new Set([...p, ...split(raw)])].slice(0, 12)); setDraft(""); };
  const toggle = (n: string) => setPeople((p) => (p.includes(n) ? p.filter((x) => x !== n) : [...p, n].slice(0, 12)));
  async function cut() {
    const ms = [...new Set([...people, ...split(draft)])];
    if (!name.trim()) return setErr("이름을 적어 주세요");
    if (ms.length < 1) return setErr("같이한 사람을 한 명 이상 적어 주세요 (첫 번째가 나)");
    setBusy(true);
    const { data, error } = await anonClient().rpc("create_receipt", { p_name: name.trim(), p_date: date, p_members: ms });
    if (error) { setBusy(false); return setErr(error.code === "PGRST202" ? "영수증은 아직 준비 중이에요" : error.message); }
    try { localStorage.setItem(`cc:nick:${data}`, ms[0]); } catch {}
    // 로그인했으면 첫 번째(나)로 입주하고, 친구 칩으로 넣은 사람은 그 칸에 미리 입주 (0024)
    if ((await authClient().auth.getSession()).data.session) { await anonClient().rpc("claim_seat", { p_trip: data, p_slot: 0 }); await seatPals(data, ms, picked); }
    rememberPeople(ms);
    location.href = `/r/${data}`;
  }
  return (
    <div className="rounded-xl border-2 border-ink">
      <div className="flex items-center justify-between rounded-t-[10px] bg-ink px-3 py-1.5 text-paper">
        <span className="font-title tracking-widest">계 산 대</span>
        <button onClick={onClose} aria-label="계산대 닫기" className="compact text-paper/70">✕</button>
      </div>
      <div className="space-y-3 p-3 text-sm">
        <label className="block">이름<input className="mt-1 w-full" value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label className="block">날짜<input type="date" className="mt-1 w-full" value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <div>
          <p>같이한 사람 <span className="text-xs text-ink/45">(첫 번째가 나)</span></p>
          {people.length > 0 && <div className="mt-1.5 flex flex-wrap gap-1.5">
            {people.map((n, i) => <span key={n} className="inline-flex items-center gap-1 rounded bg-blush px-2 py-1">
              <i className="h-2.5 w-2.5 rounded-full" style={{ background: `var(--color-m${i % 6})` }} />{n}
              <button onClick={() => toggle(n)} aria-label={`${n} 빼기`} className="compact -mr-1 flex h-6 w-6 items-center justify-center text-ink/40">✕</button></span>)}
          </div>}
          <input className="mt-2 w-full" placeholder={people.length ? "이름 쓰고 엔터 (손님도 그냥 이름)" : "이름 쓰고 엔터 (첫 번째가 나)"} value={draft}
            onChange={(e) => (/[,\s]$/.test(e.target.value) ? add(e.target.value) : setDraft(e.target.value))}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); add(draft); } }}
            onBlur={() => draft.trim() && add(draft)} />
          <PalChips pals={pals} names={people} onPick={(p) => { setPeople([...people, p.label].slice(0, 12)); setPicked({ ...picked, [p.label]: p.id }); }} />
          {recent.filter((n) => !people.includes(n)).length > 0 && <>
            <p className="mt-2 text-xs text-ink/45">최근에 같이한 사람</p>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {recent.filter((n) => !people.includes(n)).map((n) =>
                <button key={n} onClick={() => toggle(n)} className="compact rounded-full px-2.5 py-1 ring-1 ring-ink/15">＋ {n}</button>)}
            </div></>}
        </div>
        {err && <p className="text-m0">{err}</p>}
        <button onClick={cut} disabled={busy} className="w-full rounded-xl bg-ink py-3 text-paper">{busy ? "끊는 중…" : "영수증 끊기"}</button>
      </div>
    </div>
  );
}
