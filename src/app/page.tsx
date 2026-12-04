"use client";
// 첫 화면 = 우리 동네. 위에서부터: 표지석 · [새 집 짓기 → 공사 안내판] · 골목길 · 그 아래로 내가 가 본 집들
import { useEffect, useState, type ReactNode } from "react";
import { anonClient, tripClient } from "@/lib/supabase";
import { matText } from "@/lib/presence";
import { Credits, ROOF, RoofShape } from "@/components/House";
import { RegionPick } from "@/components/RegionPick";
import { currencyOf, flagOf, isAbroad, lookOf } from "@/lib/region";
import PasteLink from "@/components/PasteLink";
import NewsPole from "@/components/NewsPole";

type Entry = { id: string; name: string; start_date?: string; end_date?: string; region?: string };
const KEY = "cc:trips";
const split = (s: string) => s.split(/[,\s]+/).map((x) => x.trim()).filter(Boolean);

// 집 한 채. 지붕 색은 집마다 다르게(id 로 정한다)
function MiniHouse({ t, onRemove }: { t: Entry; onRemove: () => void }) {
  const hue = [...t.id].reduce((a, c) => a + c.charCodeAt(0), 0) % 6;
  const roof = `var(--color-m${hue})`;
  const look = lookOf(t.region); // 해외 집은 나라 모양 지붕 (국내는 지금처럼 집마다 다른 색)
  const tag = t.start_date && t.end_date ? matText({ start_date: t.start_date, end_date: t.end_date }) : "";
  return (
    <li className="relative">
      <a href={`/t/${t.id}`} className="group block rounded-xl pb-1 transition hover:-translate-y-0.5">
        <svg viewBox="0 0 120 100" className="w-full" role="img" aria-label={`${t.name} 집`}>
          {ROOF[look].chimney && <rect x="86" y="14" width="10" height="22" style={{ fill: `color-mix(in srgb, ${roof} 70%, black)` }} />}
          {look === "kr" ? <polygon points="60,8 114,46 6,46" style={{ fill: roof }} />
            : <g transform="translate(6 8) scale(1.08 .38)"><RoofShape look={look} /></g>}
          <rect x="16" y="46" width="88" height="46" rx="2" fill="#fff" style={{ stroke: "var(--color-ink)" }} strokeWidth="3" />
          <path d="M52 92V72a8 8 0 0 1 16 0v20z" style={{ fill: roof }} />
          <rect x="24" y="56" width="17" height="14" rx="1.5" style={{ fill: "var(--color-blush)", stroke: "var(--color-ink)" }} strokeWidth="2" />
          <rect x="79" y="56" width="17" height="14" rx="1.5" style={{ fill: "var(--color-blush)", stroke: "var(--color-ink)" }} strokeWidth="2" />
        </svg>
        <span className="mx-auto -mt-1 block w-[92%] rounded bg-ink px-2 py-1 text-center text-sm text-paper"><span className="block truncate">{isAbroad(t.region) && `${flagOf(t.region!)} `}{t.name}</span></span>
        {tag && <span className="mt-1 block text-center text-xs text-brick">{tag}</span>}
      </a>
      <button onClick={onRemove} aria-label={`${t.name} 동네에서 빼기`} title="동네 목록에서만 빼요 (집은 그대로)"
        className="compact absolute right-0 top-0 flex h-8 w-8 items-center justify-center rounded-full bg-paper/90 text-ink/50 shadow-sm hover:text-ink">✕</button>
    </li>
  );
}

// 공사장 소품: 사선 줄무늬 테이프(머스터드·잉크), 라바콘, 안전모
const hazard = { background: "repeating-linear-gradient(-45deg, var(--color-m3) 0 12px, var(--color-ink) 12px 24px)" };
function Cone() {
  return (
    <svg viewBox="0 0 28 34" className="h-9 w-7 shrink-0" aria-hidden>
      <rect x="2" y="28" width="24" height="5" rx="1.5" style={{ fill: "var(--color-ink)" }} />
      <path d="M14 2l9 26H5z" style={{ fill: "var(--color-brick)" }} />
      <path d="M10.5 14h7l1.4 4H9.1z" fill="#fff" />
    </svg>
  );
}
function HardHat() {
  return (
    <svg viewBox="0 0 20 20" className="h-6 w-6" aria-hidden>
      <path d="M3 13a7 7 0 0 1 14 0z" style={{ fill: "var(--color-ink)" }} />
      <rect x="1.5" y="13" width="17" height="3" rx="1.2" style={{ fill: "var(--color-ink)" }} />
      <path d="M9 5.5h2V10H9z" style={{ fill: "var(--color-m3)" }} />
    </svg>
  );
}

// 로고: 작은 집. 지붕 안에 3F, 벽 안에 세 줄 "Friend of a / Friend is a / Friend"(가운데 정렬, 층 구분선 없음), 아래에 작은 문
function Logo() {
  const lines = [{ y: 88, t: "Friend of a" }, { y: 110, t: "Friend is a" }, { y: 132, t: "Friend" }]; // 위에서부터 4F·3F·2F
  return (
    <svg viewBox="0 -18 160 194" className="w-full" role="img" aria-label="3F — Friend of a Friend is a Friend">
      <g aria-hidden>
        <rect x="108" y="12" width="12" height="28" style={{ fill: "color-mix(in srgb, var(--color-brick) 70%, black)" }} />
        <circle className="smoke" cx="114" cy="4" r="4.5" style={{ fill: "var(--color-ink)", opacity: 0 }} />
        <circle className="smoke d2" cx="118" cy="-4" r="3.5" style={{ fill: "var(--color-ink)", opacity: 0 }} />
        <polygon points="80,6 154,58 6,58" style={{ fill: "var(--color-brick)" }} />
        <text x="80" y="46" textAnchor="middle" fontSize="26" fill="#fff" className="font-title">3F</text>
        <rect x="18" y="58" width="124" height="112" rx="2" fill="#fff" style={{ stroke: "var(--color-ink)" }} strokeWidth="3" />
        {lines.map(({ y, t }) => <text key={t} x="80" y={y} textAnchor="middle" fontSize="15" className="font-title" style={{ fill: "var(--color-ink)" }}>{t}</text>)}
        <path d="M72 170V159a8 8 0 0 1 16 0v11z" style={{ fill: "var(--color-ink)" }} />
        <rect x="0" y="170" width="160" height="4" rx="2" style={{ fill: "var(--color-m2)", opacity: .5 }} />
      </g>
    </svg>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return <div className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-2 p-3"><dt className="pt-2.5 text-xs text-ink/60">{label}</dt><dd className="min-w-0">{children}</dd></div>;
}

export default function Home() {
  const [recent, setRecent] = useState<Entry[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [gone, setGone] = useState(0);
  const [building, setBuilding] = useState(false); // 공사 안내판이 펼쳐져 있는지
  const [name, setName] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [names, setNames] = useState<string[]>([]);
  const [region, setRegion] = useState("kr");
  const [draft, setDraft] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const save = (list: Entry[]) => { setRecent(list); try { localStorage.setItem(KEY, JSON.stringify(list)); } catch {} };
  useEffect(() => {
    let list: Entry[] = [];
    try { list = JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch {}
    setRecent(list); setLoaded(true); if (!list.length) setBuilding(true);
    // 동네 점검: 삭제돼 사라진 집은 빼고, 이름·날짜는 최신으로. 응답이 성공인데 없을 때만 뺀다 — 네트워크 오류면 그대로 둔다
    Promise.all(list.map(async (t) => {
      const { data, error } = await tripClient(t.id).from("trips").select("*").maybeSingle(); // * : 0015(region) 적용 전에도 되게
      if (data) { const { id, name, start_date, end_date, region } = data as Entry; return { id, name, start_date, end_date, region }; }
      return error ? t : null;
    })).then((res) => {
      const next = res.filter((x): x is Entry => !!x);
      if (next.length !== list.length) setGone(list.length - next.length);
      if (JSON.stringify(next) !== JSON.stringify(list)) save(next);
    });
  }, []);

  const add = (raw: string) => { setNames((n) => [...new Set([...n, ...split(raw)])].slice(0, 12)); setDraft(""); };

  async function create() {
    const ms = [...new Set([...names, ...split(draft)])];
    if (!name.trim()) return setErr("공사명을 적어 주세요");
    if (!start || !end || end < start) return setErr("공사기간을 확인해 주세요 (시작일 ≤ 종료일)");
    if (ms.length < 1) return setErr("입주 예정자를 한 명 이상 적어 주세요");
    if (ms.length > 12) return setErr("입주민은 12명까지예요");
    setBusy(true);
    // 국내면 예전 인자 4개 그대로 (0015 적용 전에도 집을 지을 수 있게)
    const { data, error } = await anonClient().rpc("create_trip", { p_name: name.trim(), p_start: start, p_end: end, p_members: ms,
      ...(isAbroad(region) ? { p_region: region, p_currency: currencyOf(region) } : {}) });
    if (error) { setBusy(false); return setErr(error.message); }
    location.href = `/t/${data}`;
  }

  return (
    <main className="mx-auto max-w-md p-3 pt-6 md:max-w-2xl">
      {/* 동네 표지석 */}
      <header className="mb-5 text-center">
        <h1 className="sr-only">3F</h1>
        {/* 로고 집 오른쪽에 같은 땅을 딛고 선 전봇대(동네 소식). 아주 좁은 폰(<360px)에서는 로고를 줄여 화면 밖으로 안 나가게 */}
        <div className="relative mx-auto w-32 min-[360px]:w-40">
          <Logo />
          <div className="absolute bottom-0.5 left-full ml-1"><NewsPole /></div>
        </div>
        <p className="mt-2 font-title text-xl">우리 동네</p>
      </header>

      {/* 골목길 위: 새 집 짓기 → 공사 안내판 */}
      <section aria-label="새 집 짓기">
        {!building ? (
          <div className="flex items-end justify-center gap-4">
            <Cone />
            <button onClick={() => setBuilding(true)} className="rounded-md p-1.5 shadow-md transition hover:-translate-y-0.5" style={hazard}>
              <span className="flex items-center gap-2 rounded-sm bg-m3 px-6 py-3 text-lg text-ink"><HardHat />새 집 짓기</span>
            </button>
            <Cone />
          </div>
        ) : (
          <div className="overflow-hidden rounded-lg border-4 border-ink bg-white shadow-md">
            <div className="flex items-center justify-between bg-ink px-4 py-2 text-paper">
              <span className="font-title text-lg tracking-widest">공 사 개 요</span>
              {recent.length > 0 && <button onClick={() => setBuilding(false)} aria-label="안내판 접기" title="접기" className="compact text-paper/70 hover:text-paper">▴</button>}
            </div>
            <dl className="divide-y divide-ink/15 text-sm">
              <Row label="공사명"><input className="w-full" placeholder="예: 강릉 1박 2일" value={name} onChange={(e) => setName(e.target.value)} /></Row>
              <Row label="어디로"><RegionPick value={region} onChange={setRegion} />
                {isAbroad(region) && <p className="mt-1 text-xs text-ink/45">해외 집은 구글 지도로 찍고, 가계부는 현지 통화로 적어 원으로 정산해요</p>}</Row>
              <Row label="공사기간">
                <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
                  <input type="date" className="min-w-0" aria-label="시작일" value={start} onChange={(e) => { setStart(e.target.value); if (!end || end < e.target.value) setEnd(e.target.value); }} />
                  <span aria-hidden>~</span>
                  <input type="date" className="min-w-0" aria-label="종료일" min={start} value={end} onChange={(e) => setEnd(e.target.value)} />
                </div>
              </Row>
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
                <p className="mt-1 text-xs text-ink/45">적은 순서대로 301호, 302호… 를 받아요. 로그인 없이 링크 하나로 입장해요 (최대 12명)</p>
              </Row>
            </dl>
            {err && <p className="px-4 pb-2 text-sm text-m0">{err}</p>}
            <div className="p-3 pt-1"><button onClick={create} disabled={busy} className="w-full rounded-2xl bg-ink py-3.5 text-lg text-paper shadow-sm">{busy ? "짓는 중…" : "새 집 짓기"}</button></div>
            <div className="h-2.5" style={hazard} aria-hidden />
          </div>
        )}
      </section>
      <PasteLink />

      {/* 골목길 */}
      <div className="relative my-5 h-7 rounded-sm bg-ink/15" aria-hidden>
        <div className="absolute inset-x-0 top-1/2 border-t-2 border-dashed border-paper/80" />
      </div>

      {/* 골목길 아래로 집들이 쭉 */}
      {gone > 0 && <p className="mb-3 text-center text-xs text-ink/50">없어진 집 {gone}곳은 동네에서 철거됐어요</p>}
      {loaded && recent.length === 0 && <p className="py-6 text-center text-sm text-ink/45">아직 동네에 집이 없어요. 위 안내판에 적어서 첫 집을 지어 보세요.<br />초대받았다면 받은 링크를 열면 그 집이 동네에 생겨요.</p>}
      {recent.length > 0 && <>
        <p className="mb-2 text-xs text-ink/45">내가 가 본 집 · ✕는 동네 목록에서만 빼요 (집은 그대로)</p>
        <ul className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-x-4 gap-y-6 md:grid-cols-3">
          {recent.map((t) => <MiniHouse key={t.id} t={t} onRemove={() => save(recent.filter((x) => x.id !== t.id))} />)}
        </ul>
        <div className="mt-2 h-1.5 rounded-sm bg-m2/50" aria-hidden />
      </>}
      <Credits />
    </main>
  );
}
