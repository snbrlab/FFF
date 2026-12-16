"use client";
// 첫 화면 = 우리 동네. 위에서부터: 표지석 · [새 집 짓기 → 공사 안내판] · 골목길 · 그 아래로 내가 가 본 집들
import Snow from "@/components/Snow";
import { isXmas } from "@/lib/season";
import { PushPrompt } from "@/components/PushToggle";
import { useMail } from "@/components/Mail";
import { PalChips, seatPals } from "@/components/Friends";
import { useEffect, useState, type ReactNode } from "react";
import { anonClient, tripClient } from "@/lib/supabase";
import { Credits } from "@/components/House";
import MiniHouse, { type Entry } from "@/components/MiniHouse";
import { RegionPick } from "@/components/RegionPick";
import { currencyOf, isAbroad } from "@/lib/region";
import PasteLink from "@/components/PasteLink";
import { RoofPicker, roofsOf, saveRoofs, type Roofs } from "@/components/RoofPaint";
import { Sheet } from "@/components/MyRoom";
import NewsPole from "@/components/NewsPole";
import { ShopKiosk, type Slip } from "@/components/Shop";
import { syncShelf } from "@/lib/receipts";
import { forgetVisit, syncVisits, type Visit } from "@/lib/visits";
import Gate from "@/components/Gate";
import { nicknameOf, signOut, useSession } from "@/lib/auth";

const KEY = "cc:trips";
const split = (s: string) => s.split(/[,\s]+/).map((x) => x.trim()).filter(Boolean);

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
function Logo({ xmas = false }: { xmas?: boolean }) {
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
        <rect x="0" y="170" width="160" height="4" rx="2" style={{ fill: xmas ? "#fff" : "var(--color-m2)", opacity: xmas ? 1 : .5 }} />
        {/* 크리스마스 철(12/1~1/1): 지붕 꼭대기 산타 모자(끝만 살짝 꺾인 고깔) + 벽에 전구 줄(트리처럼 반짝) */}
        {xmas && <g>
          {/* 고깔 끝이 오른쪽 아래로 살짝 늘어지고, 그 끝에 방울 */}
          <path d="M66 12 Q72 -4 83 -12 Q95 -18 103 -5 Q96 -8 90 -4 Q92 4 95 12Z" fill="#c2412f" stroke="#7d2a1d" strokeWidth="1.2" strokeLinejoin="round" />
          <rect x="62" y="9" width="36" height="8" rx="4" fill="#fff" stroke="#dfe6ea" strokeWidth="1" />
          <circle cx="103.5" cy="-4" r="4.5" fill="#fff" stroke="#dfe6ea" strokeWidth="1" />
          <path d="M20 62 Q40 76 60 63 Q80 77 100 63 Q120 77 140 62" fill="none" stroke="#3e3b2f" strokeWidth="1" />
          {[[28, 67], [40, 69.5], [52, 67], [68, 67.5], [80, 70], [92, 67.5], [108, 67.5], [120, 70], [132, 67]].map(([x, y], k) => (
            <g key={k} className="bulb" style={{ animationDelay: `${(k % 3) * 0.5}s` }}>
              <rect x={x - 1.3} y={y - 2.6} width="2.6" height="2.2" rx=".5" fill="#3e3b2f" />
              <ellipse cx={x} cy={y + 2} rx="2.6" ry="3.4" fill={["#c05f58", "#d4a24c", "#6a7f9c", "#5f8f86"][k % 4]} />
            </g>))}
        </g>}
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
  const [mineReady, setMineReady] = useState(false); // 서버 집 목록까지 받은 뒤에만 "집 없음 → 안내판 펼침"(먼저 펼쳤다 접으면 친구 칩 요청이 헛나감)
  const [gone, setGone] = useState(0);
  const [building, setBuilding] = useState(false); // 공사 안내판이 펼쳐져 있는지
  const [xmas, setXmas] = useState(false); // 크리스마스 철 꾸미기 (서버 그림과 어긋나지 않게 뜬 뒤에 켠다)
  useEffect(() => setXmas(isXmas()), []);
  const [picked, setPicked] = useState<Record<string, string>>({}); // 친구 칩 → 이름: 친구 id
  // 첫 방문 손글씨 안내(내 집 cc:me:tour 와 같은 방식): 한 번 보면(누르면) 다시 안 나온다
  const [tour, setTour] = useState(false);
  useEffect(() => { try { if (!localStorage.getItem("cc:town:tour")) setTour(true); } catch {} }, []);
  const endTour = () => { setTour(false); try { localStorage.setItem("cc:town:tour", "1"); } catch {} };
  const [painting, setPainting] = useState<Entry | null>(null); // 지붕 꾸미기 판
  const [roofs, setRoofs] = useState<Roofs | null>(null); // 저장 전에도 바로 보이게 (null = 계정 정보 그대로)
  const [name, setName] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [names, setNames] = useState<string[]>([]);
  const [region, setRegion] = useState("kr");
  const [draft, setDraft] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [slips, setSlips] = useState<Slip[]>([]); // 구멍가게 꽂이 (이 기기에 기억된 영수증)
  const [mine, setMine] = useState<Entry[]>([]); // 내가 입주한 집 (서버, 0018) — 폰을 바꿔도 따라온다
  const { session, ready, err: loginErr } = useSession();
  const { unread } = useMail(session?.user.id); // 우편함 쪽지 깃발
  // 내 기본 이름(내 집 열쇠걸이)으로 "첫 번째 = 나" 칸 미리 채우기
  const homeName = (session?.user.user_metadata?.home_name as string | undefined) ?? "";
  useEffect(() => { if (homeName) setNames((n) => (n.length ? n : [homeName])); }, [homeName]);
  useEffect(() => {
    if (!session) return;
    anonClient().rpc("my_trips").then(({ data }) => { setMineReady(true); if (Array.isArray(data)) setMine((data as (Entry & { kind?: string })[]).filter((t) => t.kind !== "receipt")); });
  }, [session]);
  // 꽂이(영수증): 로그인하면 계정 꽂이와 이 기기 꽂이를 합쳐서 보여 준다 (로그인 전엔 이 기기 것)
  useEffect(() => { setSlips(syncShelf(session)); }, [session]);
  const [visits, setVisits] = useState<Visit[]>([]); // 놀러 간 집 (집들이)
  useEffect(() => { setVisits(syncVisits(session)); }, [session]);

  const save = (list: Entry[]) => { setRecent(list); try { localStorage.setItem(KEY, JSON.stringify(list)); } catch {} };
  useEffect(() => {
    let list: Entry[] = [];
    try { list = JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch {}
    setRecent(list); setLoaded(true);
    // 동네 점검: 삭제돼 사라진 집은 빼고, 이름·날짜는 최신으로. 응답이 성공인데 없을 때만 뺀다 — 네트워크 오류면 그대로 둔다
    Promise.all(list.map(async (t) => {
      const { data, error } = await tripClient(t.id).from("trips").select("*").eq("id", t.id).maybeSingle(); // * : 0015(region) 적용 전에도 되게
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
    await anonClient().rpc("claim_seat", { p_trip: data, p_slot: 0 }); // 지은 사람 = 첫 번째 입주민 → 301호에 바로 입주 (0018 전이면 실패해도 그냥 들어간다)
    await seatPals(data, ms, picked); // 친구 칩으로 넣은 사람은 그 호실에 미리 입주 (0024)
    location.href = `/t/${data}`;
  }

  if (!ready) return null;
  if (!session) return <Gate err={loginErr} />; // 3F 는 카카오로 로그인해서 쓴다
  // 동네 집 = 내가 입주한 집(서버) + 이 기기에만 기억된 옛 집 (같은 집은 한 번만)
  // 다녀온 집(끝난 날 < 오늘)은 동네에서 빼서 내 집 장식장으로 (docs/ME_PLAN.md)
  const now = new Date(), todayYmd = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const town = [...mine, ...recent.filter((t) => !mine.some((m) => m.id === t.id))].filter((t) => !t.end_date || t.end_date >= todayYmd);
  const archived = [...mine, ...recent].filter((t, i, a) => t.end_date && t.end_date < todayYmd && a.findIndex((x) => x.id === t.id) === i).length;
  const remove = (t: Entry) => {
    save(recent.filter((x) => x.id !== t.id)); setMine(mine.filter((x) => x.id !== t.id));
    if (mine.some((x) => x.id === t.id)) anonClient().rpc("hide_trip", { p_trip: t.id }); // 서버 목록에서도 숨김 (입주는 그대로)
  };

  // 새 집 짓기(공사 안내판) + 받은 링크 붙여넣기: 집이 없으면 골목길 위(첫 화면), 있으면 집들 아래로
  const hasTown = town.length > 0;
  // 놀러 간 집: 집들이로 구경 간 남의 집 (작게, 문 앞에 선물). 내 집 집들이를 열어 본 건 빼고 (이름·날짜가 같은 내 집)
  const guests = visits.filter((g) => !town.some((t) => t.name === g.name && t.start_date === g.start_date && t.end_date === g.end_date));
  const guestHouses = guests.length > 0 && <section className="mt-8">
    <p className="mb-2 font-title text-lg">놀러 간 집</p>
    <ul className="grid grid-cols-[repeat(4,minmax(0,1fr))] gap-x-3 gap-y-4 md:grid-cols-6">
      {guests.map((g) => <MiniHouse key={g.code} gift href={`/w/${g.code}`} t={{ id: g.code, name: g.name, start_date: g.start_date, end_date: g.end_date, region: g.region ?? undefined }}
        onRemove={() => { forgetVisit(g.code, session); setVisits(visits.filter((x) => x.code !== g.code)); }} />)}
    </ul></section>;
  const myRoofs = roofs ?? roofsOf(session);
  const builder = (<>
      <section aria-label="새 집 짓기">
        {!(building || (loaded && mineReady && !hasTown)) ? (
          <div className="flex items-end justify-center gap-4">
            <Cone />
            <button onClick={() => setBuilding(true)} className="rounded-md p-1.5 shadow-md transition hover:-translate-y-0.5" style={hazard}>
              <span className="flex items-center gap-2 rounded-sm bg-m3 px-6 py-3 text-lg text-ink"><HardHat />새 집 짓기</span>
            </button>
            <Cone />
          </div>
        ) : null}
        {!(building || (loaded && mineReady && !hasTown)) && <button onClick={() => setBuilding(true)} className="compact mx-auto mt-2 block text-xs text-ink/45 underline">초대 링크를 받았어요? 여기서 붙여 넣어요</button>}
        {!(building || (loaded && mineReady && !hasTown)) ? null : (
          <div className="overflow-hidden rounded-lg border-4 border-ink bg-white shadow-md">
            <div className="flex items-center justify-between bg-ink px-4 py-2 text-paper">
              <span className="font-title text-lg tracking-widest">공 사 개 요</span>
              {town.length > 0 && <button onClick={() => setBuilding(false)} aria-label="안내판 접기" title="접기" className="compact text-paper/70 hover:text-paper">▴</button>}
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
                <p className="mt-1 text-xs text-ink/45">적은 순서대로 301호, 302호… (12명까지)</p>
                <PalChips names={names} onPick={(p) => { setNames([...names, p.label].slice(0, 12)); setPicked({ ...picked, [p.label]: p.id }); }} />
              </Row>
            </dl>
            {err && <p className="px-4 pb-2 text-sm text-m0">{err}</p>}
            <div className="p-3 pt-1"><button onClick={create} disabled={busy} className="w-full rounded-2xl bg-ink py-3.5 text-lg text-paper shadow-sm">{busy ? "짓는 중…" : "새 집 짓기"}</button></div>
            {/* 받은 링크도 여기서: 새로 짓거나, 이미 지어진 집에 들어가거나 */}
            <div className="border-t border-dashed border-ink/20 px-3 pb-3"><PasteLink /></div>
            <div className="h-2.5" style={hazard} aria-hidden />
          </div>
        )}
      </section>
  </>);

  return (
    <main className="mx-auto max-w-md p-3 pt-6 md:max-w-2xl">
      {/* 동네 표지석 */}
      <header className="relative mb-5 text-center">
        {xmas && <Snow className="-inset-x-3 -top-6" />}
        <h1 className="sr-only">3F</h1>
        {/* 로고 집 오른쪽에 같은 땅을 딛고 선 전봇대(동네 소식). 아주 좁은 폰(<360px)에서는 로고를 줄여 화면 밖으로 안 나가게 */}
        <div className="relative mx-auto w-32 min-[360px]:w-40">
          {/* 로고 집 = 내 집 (/me) */}
          <a href="/me" aria-label="내 집으로" title="내 집" className="block transition hover:-translate-y-0.5"><Logo xmas={xmas} /></a>
          <div className="absolute bottom-0.5 left-full ml-1"><NewsPole /></div>
          {tour && <span className="pointer-events-none absolute left-full top-full z-40 ml-2 mt-1 w-24 rotate-2 text-lg leading-tight text-[#fdf1b8]">↑ 업데이트<br />소식</span>}
          {tour && <span className="pointer-events-none absolute right-full top-full z-40 mr-2 mt-1 w-28 -rotate-2 text-right text-lg leading-tight text-[#fdf1b8]">↑ 모임 영수증<br />정산은 여기서</span>}
          {/* 왼쪽: 구멍가게 (하루 모임 영수증, 집과 따로) */}
          <div className="absolute bottom-0.5 right-full mr-1"><ShopKiosk left={slips.filter((s) => s.left).length} /></div>
        </div>
        <p className="mt-2 font-title text-xl">우리 동네</p>
        {/* 내 집 문패(→ /me) + 로그아웃. 문패 이름 = 열쇠걸이 기본 이름, 없으면 카카오 닉네임 */}
        {/* 내 집 입구: 아치 문(내 이름 문패) + "○○네 집" + 안에 뭐가 있는지 → 눌러 보고 싶게. 로그아웃은 작게 따로 */}
        <a href="/me" className="group relative mx-auto mt-3 flex w-fit items-center gap-3 rounded-2xl bg-white py-2 pl-2 pr-4 text-left shadow-md ring-1 ring-ink/10 transition hover:-translate-y-0.5">
          <svg viewBox="0 0 40 48" className="h-12 w-10 shrink-0 transition group-hover:rotate-[-2deg]" aria-hidden>
            <path d="M4 46V20a16 16 0 0 1 32 0v26z" fill="#a87b50" stroke="#5a3e28" strokeWidth="2.5" />
            <path d="M9 46V22a11 11 0 0 1 22 0v24" fill="none" stroke="#5a3e28" strokeWidth="1.2" opacity=".5" />
            <rect x="12" y="14" width="16" height="7" rx="1.5" fill="#fffaf2" stroke="#5a3e28" strokeWidth="1" />
            <circle cx="28" cy="32" r="2.2" fill="#e8c15a" stroke="#5a3e28" strokeWidth="1" />
          </svg>
          <span><span className="block font-title text-lg leading-tight">{(session.user.user_metadata?.home_name as string | undefined) || nicknameOf(session) || "내"}네 집 <span aria-hidden className="text-sm text-ink/40 transition group-hover:translate-x-0.5">→</span></span>
            <span className="block text-xs text-ink/50">가계부 · 영수증 · 달력 · 장식장</span></span>
          {tour && <span className="pointer-events-none absolute right-0 top-full z-40 mt-1 translate-x-1/3 rotate-3 whitespace-nowrap text-lg text-[#fdf1b8]">↑ 마이페이지</span>}
          {/* 안 읽은 쪽지(0026): 문에 빨간 깃발 */}
          {unread > 0 && <span className="absolute -right-2 -top-2 rounded-full bg-brick px-1.5 text-xs leading-5 text-white shadow" aria-label={`안 읽은 쪽지 ${unread}`}>{unread}</span>}
        </a>
        <button onClick={() => signOut()} className="compact mt-2 text-xs text-ink/40 underline">로그아웃</button>
      </header>
      {/* 첫 화면 알림 안내(0027): 아이폰 사파리면 홈 화면 추가 순서, 아니면 [알림 받기]. 손글씨 안내가 떠 있는 동안은 숨김 */}
      {!tour && <PushPrompt />}
      {tour && <>
        <button onClick={endTour} aria-label="안내 닫기" className="fixed inset-0 z-30 bg-ink/50" />
        <p className="pointer-events-none relative z-40 -mt-2 mb-3 text-center text-lg text-[#fdf1b8]">{hasTown ? "새 여행은 맨 아래 '새 집 짓기'에서 기록해요 ↓" : "↓ 새 여행을 기록해요"}</p>
      </>}

      {!hasTown && builder}

      {/* 골목길 */}
      <div className="relative my-5 h-7 rounded-sm bg-ink/15" aria-hidden>
        <div className="absolute inset-x-0 top-1/2 border-t-2 border-dashed border-paper/80" />
      </div>

      {/* 골목길 아래로 집들이 쭉 */}
      {gone > 0 && <p className="mb-3 text-center text-xs text-ink/50">없어진 집 {gone}곳은 동네에서 철거됐어요</p>}
      {loaded && town.length === 0 && <p className="py-6 text-center text-sm text-ink/45">아직 빈 동네예요</p>}
      {town.length > 0 && <>
        {/* ✕ 설명은 버튼 title 에. 다녀온 집(끝난 여행)은 내 집 장식장으로 간다 */}
        <p className="mb-2 flex items-baseline justify-between"><span className="font-title text-lg">우리 집들</span>
          {archived > 0 && <a href="/me" className="text-xs text-ink/50 underline decoration-ink/25 underline-offset-2">다녀온 집 {archived}채</a>}</p>
        <ul className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-x-4 gap-y-6 md:grid-cols-3">
          {town.map((t) => <MiniHouse key={t.id} t={t} onRemove={() => remove(t)} paint={myRoofs[t.id]} onPaint={() => setPainting(t)} />)}
        </ul>
        <div className="mt-2 h-1.5 rounded-sm bg-m2/50" aria-hidden />
        {guestHouses}
        <div className="mt-8">{builder}</div>
      </>}
      {town.length === 0 && guestHouses}
      {painting && <Sheet title={`${painting.name} 지붕 꾸미기`} onClose={() => setPainting(null)}>
        <RoofPicker paint={myRoofs[painting.id] ?? { c: "#C05F58", p: "dots" }}
          onChange={(pt) => { const next = { ...myRoofs, [painting.id]: pt }; setRoofs(next); saveRoofs(next); }} />
      </Sheet>}
      <Credits />
    </main>
  );
}
