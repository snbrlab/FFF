"use client";
// 첫 화면 = 우리 동네. 위에서부터: 로고 · [새 집 짓기 / 새 단지 세우기 → 공사 개요 안내판] · 골목길 · 내 단지들과 단독 주택
// 단지 = 내 계정(익명 로그인 → 나중에 카카오 연결)의 폴더라 서버에서 온다. 단독 주택은 이 브라우저가 기억한 "가 본 집".
import { useEffect, useState } from "react";
import { anonClient, authClient, currentUser, ensureUser, rpcMessage, tripClient } from "@/lib/supabase";
import type { MyComplex } from "@/lib/types";
import { Credits } from "@/components/House";
import { BuildSign, MiniHouse, type Entry } from "@/components/Town";
import Notice from "@/components/Notice";
import PasteLink from "@/components/PasteLink";

const TRIPS = "cc:trips", MINE = "cc:mine"; // MINE: 지난번 받은 내 단지(먼저 그리기용 저장본)
const read = <T,>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? "null") ?? d; } catch { return d; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

// 로고: 작은 집. 지붕 안에 3F, 벽 안에 세 줄 "Friend of a / Friend is a / Friend"(가운데 정렬, 층 구분선 없음), 아래에 작은 문
function Logo() {
  const lines = [{ y: 88, t: "Friend of a" }, { y: 110, t: "Friend is a" }, { y: 132, t: "Friend" }]; // 위에서부터 4F·3F·2F
  return (
    <svg viewBox="0 -18 160 194" className="mx-auto w-40" role="img" aria-label="3F — Friend of a Friend is a Friend">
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

export default function Home() {
  const [recent, setRecent] = useState<Entry[]>([]);
  const [mine, setMine] = useState<MyComplex[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [gone, setGone] = useState(0);
  const [open, setOpen] = useState<"trip" | "complex" | null>(null); // 펼쳐진 공사 안내판

  const saveTrips = (l: Entry[]) => { setRecent(l); write(TRIPS, l); };

  useEffect(() => {
    const trips = read<Entry[]>(TRIPS, []), cached = read<MyComplex[]>(MINE, []);
    setRecent(trips); setMine(cached);
    if (!trips.length && !cached.length) setOpen("trip");
    (async () => {
      // 1) 내 단지: 계정이 있을 때만 (단지를 만들 때 익명 로그인한다). 0010 적용 전이면 오류 → 저장본 그대로
      let cx = cached;
      if (await currentUser()) {
        const { data, error } = await authClient().rpc("my_complexes");
        if (!error) { cx = (data ?? []) as MyComplex[]; setMine(cx); write(MINE, cx); }
      } else if (cached.length) { cx = []; setMine([]); write(MINE, []); } // 계정(세션)이 없어졌으면 단지도 못 본다
      // 2) 단독 주택 점검: 삭제돼 사라진 집은 빼고 이름·날짜는 최신으로. 단지 안의 집은 위에서 이미 받았으니 건너뛴다
      const inComplex = new Set(cx.flatMap((c) => c.trips.map((t) => t.id)));
      const checked = await Promise.all(trips.map(async (t) => {
        if (inComplex.has(t.id)) return t;
        const { data, error } = await tripClient(t.id).from("trips").select("id,name,start_date,end_date").maybeSingle();
        return error ? t : data ? (data as Entry) : null; // 응답이 성공인데 없을 때만 뺀다 — 네트워크 오류면 그대로
      }));
      const keep = checked.filter((x): x is Entry => !!x);
      setGone(trips.length - keep.length);
      if (JSON.stringify(keep) !== JSON.stringify(trips)) saveTrips(keep);
      setLoaded(true);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const inComplex = new Set(mine.flatMap((c) => c.trips.map((t) => t.id)));
  const solo = recent.filter((t) => !inComplex.has(t.id));

  async function buildTrip(v: { name: string; start: string; end: string; members: string[] }) {
    // 계정이 있으면 지은 사람으로 남긴다(나중 집주인 권한). 익명 로그인이 꺼져 있으면 예전처럼 계정 없이
    let db = anonClient();
    try { await ensureUser(); db = authClient(); } catch {}
    const { data, error } = await db.rpc("create_trip", { p_name: v.name, p_start: v.start, p_end: v.end, p_members: v.members });
    if (error) return error.message;
    location.href = `/t/${data}`;
  }
  async function buildComplex(v: { name: string; members: string[] }) {
    try { await ensureUser(); } catch (e) { return rpcMessage(e as Error); }
    const { data, error } = await authClient().from("complexes").insert({ name: v.name, members: v.members }).select("id").single();
    if (error) return rpcMessage(error);
    location.href = `/c/${data.id}`;
  }

  return (
    <main className="mx-auto max-w-md p-3 pt-6 md:max-w-2xl">
      <Notice />
      <header className="mb-5 text-center">
        <h1 className="sr-only">3F</h1>
        <Logo />
        <p className="mt-2 font-title text-xl">우리 동네</p>
      </header>

      {/* 골목길 위: 새 집 짓기 · 새 단지 세우기 → 공사 개요 안내판 */}
      <section aria-label="새로 짓기" className="space-y-3">
        <BuildSign open={open === "trip"} onOpen={() => setOpen("trip")} onClose={() => setOpen(null)} canClose={recent.length + mine.length > 0}
          buttonText="새 집 짓기" heading="공 사 개 요" nameLabel="공사명" namePlaceholder="예: 강릉 1박 2일" withDates submitText="새 집 짓기" onSubmit={buildTrip} />
        {open !== "trip" && (
          <BuildSign variant="plain" open={open === "complex"} onOpen={() => setOpen("complex")} onClose={() => setOpen(null)}
            buttonText="새 단지 세우기" heading="단 지 계 획" nameLabel="단지 이름" namePlaceholder="예: 대학 동기" withDates={false} submitText="단지 세우기"
            memberHint="같은 사람들과 가는 여행을 모아 두는 내 폴더예요(나만 보여요). 첫 번째가 나, 이 명단이 새 집의 기본 입주민이 돼요" onSubmit={buildComplex} />)}
      </section>
      <PasteLink />

      {/* 골목길 */}
      <div className="relative my-5 h-7 rounded-sm bg-ink/15" aria-hidden>
        <div className="absolute inset-x-0 top-1/2 border-t-2 border-dashed border-paper/80" />
      </div>

      {gone > 0 && <p className="mb-3 text-center text-xs text-ink/50">없어진 집 {gone}곳은 동네에서 철거됐어요</p>}
      {loaded && !recent.length && !mine.length && <p className="py-6 text-center text-sm text-ink/45">아직 동네에 집이 없어요. 위 안내판에 적어서 첫 집을 지어 보세요.<br />초대받았다면 받은 링크를 열면 그 집이 동네에 생겨요.</p>}

      {/* 내 단지들 */}
      {mine.map((c) => (
        <section key={c.id} className="mb-6 rounded-2xl bg-white/60 p-3 ring-1 ring-ink/10" aria-label={`${c.name} 단지`}>
          <a href={`/c/${c.id}`} className="mb-3 flex items-center gap-2 rounded bg-ink px-3 py-1.5 text-paper hover:bg-brick">
            <span className="min-w-0 flex-1 truncate font-title text-lg">{c.name} 단지</span>
            <span className="shrink-0 text-xs text-paper/70">집 {c.trips.length}채 · 들어가기</span>
          </a>
          {c.trips.length ? <ul className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-x-4 gap-y-5 md:grid-cols-3">{c.trips.map((t) => <MiniHouse key={t.id} t={t} />)}</ul>
            : <p className="py-3 text-center text-xs text-ink/45">아직 집이 없어요. 들어가서 새 집을 짓거나 동네의 집을 가져와 보세요.</p>}
        </section>))}

      {/* 단독 주택: 어느 단지에도 안 넣은 집 */}
      {solo.length > 0 && <>
        <p className="mb-2 text-xs text-ink/45">{mine.length ? "단독 주택" : "내가 가 본 집"} · ✕는 동네 목록에서만 빼요 (집은 그대로)</p>
        <ul className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-x-4 gap-y-6 md:grid-cols-3">
          {solo.map((t) => <MiniHouse key={t.id} t={t} onRemove={() => saveTrips(recent.filter((x) => x.id !== t.id))} />)}
        </ul>
        <div className="mt-2 h-1.5 rounded-sm bg-m2/50" aria-hidden />
      </>}
      <Credits />
    </main>
  );
}
