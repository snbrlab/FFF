"use client";
// 여행방 = 3층 집. 1F 일정 · 2F 가계부 · 3F 입주민(공사 일지) · 4F 사랑방
import { SwapAsk, SwapRooms, useMail } from "./Mail";
import { OweCard } from "./SettleDetail";
import { LinkPals } from "./Friends";
import GuestBook, { GuestCover, type Entry } from "./GuestBook";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { tripClient } from "@/lib/supabase";
import type { Bundle, Expense, Hist, Memo, Place, Trip } from "@/lib/types";
import { unitOf } from "@/lib/who";
import { md, tripDays } from "@/lib/when";
import { hereOf, matText, type Visit } from "@/lib/presence";
import House, { Door, Ground, Roof, type FloorDef } from "./House";
import Plan, { placeKey } from "./Plan";
import Ledger, { SETTLE, recordSent } from "./Ledger";
import { POT_IN, rounds, settle } from "@/lib/settle";
import { krwOf, useLiveRates, won } from "@/lib/money";
import { flagOf, isAbroad, lookOf } from "@/lib/region";
import Residents, { describe } from "./Residents";
import Lounge from "./Lounge";
import Wishes from "./Wishes";
import TripDates from "./TripDates";
import Invite from "./Invite";
import AddMembers from "./AddMembers";
import TripRegion from "./RegionPick";
import Gate, { type Lobby } from "./Gate";
import { useSession } from "@/lib/auth";

type Seat = { slot: number; mine: boolean; mute?: boolean }; // mute: 내 칸만, 사랑방 새 글 딩동 끔(0028)
type Snap = { trip: Trip | null; places: Place[]; expenses: Expense[]; memos: Memo[]; bundles?: Bundle[]; history: Hist[]; visits: Visit[]; seats?: Seat[] }; // bundles: 0013 · seats: 0018 적용 전이면 없음
let hasSnapshotRpc: boolean | undefined; // 0009 적용 여부 (없으면 예전 방식)

// 집 데이터 한 번에: DB 함수 trip_snapshot (왕복 1번). 함수가 없으면(0009 적용 전) 예전처럼 쿼리 6개
export async function fetchSnap(db: ReturnType<typeof tripClient>): Promise<Snap | null> {
  if (hasSnapshotRpc !== false) {
    const { data, error } = await db.rpc("trip_snapshot");
    if (!error && data) { hasSnapshotRpc = true; return data as Snap; }
    if (error?.code === "PGRST202") hasSnapshotRpc = false; // 함수 없음 → 아래 예전 방식
    else return null;                                       // 네트워크 오류 등
  }
  const [t, p, e, m, h, v, b] = await Promise.all([
    db.from("trips").select("*").maybeSingle(), // ponytail: 0009 전 옛 경로라 헤더 정책만으로 한 집(0019 뒤엔 trip_snapshot 만 씀)
    db.from("places").select("*"),
    db.from("expenses").select("*").order("updated_at", { ascending: false }),
    db.from("memos").select("*").order("created_at", { ascending: false }),
    db.from("history").select("*").order("id", { ascending: false }).limit(200),
    db.from("visits").select("*"),
    db.from("memo_bundles").select("*"), // 0013 전이면 오류 → 빈 목록
  ]);
  if (t.error) return null;
  return { trip: t.data as Trip | null, places: (p.data ?? []) as Place[], expenses: (e.data ?? []) as Expense[],
    memos: (m.data ?? []) as Memo[], bundles: (b.data ?? []) as Bundle[], history: (h.data ?? []) as Hist[], visits: (v.data ?? []) as Visit[] };
}


export default function TripView({ id }: { id: string }) {
  const db = useMemo(() => tripClient(id), [id]);
  const [trip, setTrip] = useState<Trip | null | undefined>(undefined);
  const [places, setPlaces] = useState<Place[]>([]);
  const [exps, setExps] = useState<Expense[]>([]);
  const [memos, setMemos] = useState<Memo[]>([]);
  const [bundles, setBundles] = useState<Bundle[]>([]);
  const [hist, setHist] = useState<Hist[]>([]);
  // 정산 요청 링크(…#settle)로 왔으면 2층을 펼치고 정산 칸까지 내려간다
  const [jump] = useState(() => typeof location !== "undefined" && location.hash === "#settle");
  const [guests, setGuests] = useState<Entry[]>([]), [gbOpen, setGbOpen] = useState(false); // 방명록(0022): 집들이 손님 글 · 사랑방 손님 인덱스
  const [visits, setVisits] = useState<Visit[]>([]);
  const [offset, setOffset] = useState(0); // 서버 시계 - 내 시계 (문 열림 판단을 서버 시각 기준으로)
  const [seats, setSeats] = useState<Seat[] | undefined>(undefined); // 호실 상태 (0018). undefined = 0018 전 → 예전처럼 이름 고르기
  const [legacyNick, setLegacyNick] = useState("");
  const [lobby, setLobby] = useState<Lobby | null>(null);
  const [doorMsg, setDoorMsg] = useState("");
  const [joining, setJoining] = useState<string | null>(null); // ＋ 새 호실로 입주: 이름 입력
  const live = useLiveRates(isAbroad(trip?.region)); // 최신 환율: 해외 집에서만
  const { session, ready, err: loginErr } = useSession();

  const key = `cc:nick:${id}`;
  useEffect(() => { try { setLegacyNick(localStorage.getItem(key) ?? ""); } catch {} }, [key]);
  // 로그인 전 현관: 어느 집에 초대받았는지
  useEffect(() => { if (ready && !session) db.rpc("trip_lobby", { p_trip: id }).then(({ data }) => setLobby((data as Lobby) ?? null)); }, [ready, session, db, id]);

  // 저장해 둔 마지막 모습이 있으면 "불러오는 중…" 없이 바로 그리고, 아래 load 가 곧 새 데이터로 바꾼다
  const snapKey = `cc:snap:${id}`;
  useEffect(() => {
    try {
      const c = JSON.parse(localStorage.getItem(snapKey) ?? "null") as Snap | null;
      if (c?.trip) applySnap(c);
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snapKey]);
  function applySnap(s: Snap) {
    setTrip(s.trip);
    setPlaces(s.places); setExps(s.expenses); setMemos(s.memos); setBundles(s.bundles ?? []); setHist(s.history); setVisits(s.visits); setSeats(s.seats);
  }

  const load = useCallback(async () => {
    const s = await fetchSnap(db);
    if (!s) return; // 네트워크 오류 등: 화면을 비우지 않고 다음 폴링에 다시
    if (s.trip?.kind === "receipt") return location.replace(`/r/${id}`); // 영수증 링크를 /t 로 연 경우
    applySnap(s);
    try {
      if (!s.trip) { localStorage.removeItem(snapKey); return; }
      localStorage.setItem(snapKey, JSON.stringify(s));
      const seen = JSON.parse(localStorage.getItem("cc:trips") ?? "[]").filter((x: { id: string }) => x.id !== id);
      const list = [{ id, name: s.trip.name, start_date: s.trip.start_date, end_date: s.trip.end_date, region: s.trip.region }, ...seen].slice(0, 20);
      localStorage.setItem("cc:trips", JSON.stringify(list));
      // 저장 공간 아끼기: 저장본은 최근 5곳만
      list.slice(5).forEach((x: { id: string }) => localStorage.removeItem(`cc:snap:${x.id}`));
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, id]);

  // 내 이름 = 내 호실 이름 (서버). 0018 전이면 예전처럼 이 기기에 기억한 이름
  const mySlot = seats?.find((x) => x.mine)?.slot;
  const nick = seats === undefined ? legacyNick : mySlot != null ? trip?.members[mySlot] ?? "" : "";

  // 기존 집 이어받기: 이 기기에 기억된 이름의 호실이 비어 있으면 로그인 후 자동으로 입주 (한 번만 시도)
  const tried = useRef(false);
  useEffect(() => {
    if (!session || !trip || seats === undefined || mySlot != null || tried.current) return;
    tried.current = true;
    const i = trip.members.indexOf(legacyNick);
    if (i >= 0 && !seats.some((x) => x.slot === i)) db.rpc("claim_seat", { p_trip: id, p_slot: i }).then(() => load());
  }, [session, trip, seats, mySlot, legacyNick, db, id, load]);
  // 로그인이 끝나기 전에 받은 스냅샷은 "내 호실"을 모른다(내 문도 잠김으로 보임) → 로그인한 계정이 정해지면 다시 받는다
  const uid = session?.user.id;
  useEffect(() => { if (uid) load(); }, [uid, load]);
  const { mail, reload: reloadMail } = useMail(uid); // 우편함(0026): 이 집으로 온 호실 바꾸자는 쪽지는 맨 위에
  const [swapMsg, setSwapMsg] = useState("");
  const [mgmt, setMgmt] = useState(false); // 집 관리 펼침
  const hasTrip = !!trip;
  useEffect(() => { if (jump && hasTrip) setTimeout(() => document.getElementById("floor-2F")?.scrollIntoView({ block: "start" }), 400); }, [jump, hasTrip]);
  // 방명록: 입주민만 읽는다(guestbook_of). 손님 글은 느긋하게 30초마다 (0022 전이면 오류 → 빈 채로)
  const loadGuests = useCallback(() => { if (uid) db.rpc("guestbook_of", { p_trip: id }).then(({ data, error }) => { if (!error && Array.isArray(data)) setGuests(data as Entry[]); }); }, [db, id, uid]);
  useEffect(() => { loadGuests(); const i = setInterval(() => !document.hidden && loadGuests(), 30000); return () => clearInterval(i); }, [loadGuests]);
  const book = guests.filter((g) => !g.memo_id); // 방명록 노트 = 직접 쓴 글만 (손님 인덱스는 사랑방에만)
  const removeGuest = async (gid: string) => { const { error } = await db.rpc("remove_guestbook", { p_id: gid }); if (error) alert(error.message); else loadGuests(); };
  // 문 누르기 = 입주. 잠긴 문도 먼저 시도한다: 내 호실이면 서버가 그대로 들여보내고(같은 계정), 남의 호실일 때만 안내
  async function claim(slot: number, locked = false) {
    const { error } = await db.rpc("claim_seat", { p_trip: id, p_slot: slot });
    setDoorMsg(!error ? "" : error.code !== "23505" ? error.message : locked
      ? `${301 + slot}호는 다른 친구가 들어갔어요. 내 호실인데 잠겼으면, 집에 들어간 친구에게 "집 관리 → 호실 비워 주기"를 부탁하세요`
      : "방금 다른 친구가 들어갔어요");
    load();
  }
  async function joinNew() {
    const n = joining?.trim(); if (!n) return;
    const { error } = await db.rpc("join_new", { p_trip: id, p_name: n });
    if (error) return setDoorMsg(error.code === "23505" ? "이미 있는 이름이거나 12명이 다 찼어요" : error.message);
    setJoining(null); setDoorMsg(""); load();
  }
  async function release(slot: number, mine: boolean, move = false) {
    if (!confirm(move ? "이 집에서 이사 나갈까요? 내 동네·마이페이지에서 빠져요. 집과 기록은 남은 입주민에게 그대로 있고, 링크로 다시 들어올 수 있어요"
      : mine ? "내 호실에서 나갈까요? 다시 문을 골라 들어올 수 있어요" : `${301 + slot}호를 비워 줄까요? (폰을 바꿔 못 들어오는 친구용 — 그 친구가 다시 입주해요)`)) return;
    const { error } = await db.rpc("release_seat", { p_trip: id, p_slot: slot });
    if (error) alert(error.message); else if (move) leaveTown(id); else load();
  }

  // "나 지금 집에 있어요" 신호: 방을 보고 있는 동안 1분마다 (탭을 내리면 멈춤 → 2분 뒤 문이 닫히기 시작)
  const beat = useCallback(async () => {
    if (!nick || document.hidden) return;
    const sent = Date.now();
    const { data } = await db.from("visits").upsert({ trip_id: id, member: nick }).select("seen_at").single();
    if (data) setOffset(Date.parse((data as { seen_at: string }).seen_at) - (sent + Date.now()) / 2);
  }, [db, id, nick]);
  useEffect(() => {
    beat();
    const i = setInterval(beat, 60e3), onShow = () => { if (!document.hidden) beat(); };
    document.addEventListener("visibilitychange", onShow);
    return () => { clearInterval(i); document.removeEventListener("visibilitychange", onShow); };
  }, [beat]);

  // 5초 폴링. 4명이면 충분, 느리면 Supabase Realtime(broadcast)으로
  useEffect(() => { load(); const i = setInterval(() => !document.hidden && load(), 5000); return () => clearInterval(i); }, [load]);

  if (!ready) return <p className="p-6 text-ink/55">불러오는 중…</p>;
  if (!session) return <Gate lobby={lobby} err={loginErr} />; // 로그인해야 들어온다 (링크 = 초대장)
  if (trip === undefined) return <p className="p-6 text-ink/55">불러오는 중…</p>;
  if (trip === null) return <p className="p-6">없는 집이에요. 링크를 다시 확인해 주세요.</p>;

  const members = trip.members;
  const abroadFlag = isAbroad(trip.region) ? flagOf(trip.region!) : undefined;
  const subtitle = `${md(trip.start_date)} ~ ${md(trip.end_date)}`;
  const pick = (m: string) => { if (seats === undefined) { try { localStorage.setItem(key, m); } catch {} setLegacyNick(m); } else claim(members.indexOf(m)); };
  const takenBy = (i: number) => seats?.find((x) => x.slot === i);

  // 입장: 내 호실 문을 누르고 들어온다
  if (!nick || !members.includes(nick)) return (
    <div className="mx-auto max-w-md p-3 pt-6">
      <div className="px-4">
        <Roof title={trip.name} subtitle={subtitle} look={lookOf(trip.region)} flag={abroadFlag} />
        <div className="border-x-[8px] border-b-[8px] border-ink bg-paper p-4">
          <p className="mb-1 text-center font-title text-lg">누구세요?</p>
          <p className="mb-4 text-center text-xs text-ink/55">내 호실 문을 눌러 들어오세요. 한 번 들어가면 그 호실은 내 카카오 계정 것이에요</p>
          <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-3">
            {members.map((m, i) => takenBy(i)
              ? <Door key={m} name={m} members={members} onClick={() => claim(i, true)}>
                  <span className="mt-1 block text-xs text-ink/50">🔒 입주 완료</span></Door>
              : <Door key={m} name={m} members={members} onClick={() => pick(m)} />)}
          </div>
          {seats !== undefined && (joining === null
            ? <button onClick={() => setJoining("")} className="mt-4 w-full rounded-xl border-2 border-dashed border-ink/25 py-2.5 text-sm text-ink/60">＋ 내 이름이 없어요 · 새 호실로 입주</button>
            : <div className="mt-4 flex gap-2"><input autoFocus className="min-w-0 flex-1" placeholder="내 이름" value={joining} onChange={(e) => setJoining(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) joinNew(); }} />
                <button onClick={joinNew} className="shrink-0 rounded-lg bg-ink px-4 text-paper">입주</button></div>)}
          {doorMsg && <p className="mt-3 text-center text-sm text-m0">{doorMsg}</p>}
        </div>
        <Ground />
      </div>
    </div>
  );

  const days = tripDays(trip);
  const krw = (e: Expense) => krwOf(e, trip, live);
  const total = exps.filter((e) => e.category !== SETTLE && e.category !== POT_IN).reduce((a, e) => a + krw(e), 0); // 공금 걷기는 쓴 돈이 아님
  const transfers = settle(exps.map((e) => ({ ...e, amount: krw(e) })), members), left = transfers.length;
  const owes = transfers.filter((t) => t.from === nick); // 맨 위 내 송금 카드
  // 누가 정산 요청을 보낸 뒤(0025 settle_asked_at)부터, 그 뒤로 다 보내 정산이 끝날 때까지만 (늘 떠 있으면 정 없어서). 0025 전이면 정산 요청 링크로 왔을 때만
  const lastRound = rounds(exps.map((e) => ({ ...e, amount: krw(e), at: e.updated_at, isSettle: e.category === SETTLE })), members).at(-1);
  const showOwe = trip.settle_asked_at ? !lastRound || trip.settle_asked_at > lastRound : jump;

  const serverNow = Date.now() + offset; // 5초 폴링마다 다시 그려져서 문 상태도 따라 바뀐다
  const here = (m: string) => hereOf(visits, m, serverNow);

  const floors: FloorDef[] = [
    { k: "4F", name: "사랑방", summary: `메모 ${memos.filter((m) => !m.parent_id).length}장 · ★ ${places.filter((p) => p.day === 0).length}곳`,
      body: <div className="space-y-8">
        <Lounge db={db} tripId={trip.id} memos={memos} bundles={bundles} nick={nick} members={members} reload={load} guests={guests} onRemoveGuest={removeGuest} />
        <Wishes db={db} trip={trip} places={places} nick={nick} reload={load} days={days} />
      </div> },
    { k: "3F", name: "입주민", summary: `입주민 ${members.length}명 · 기록 ${hist.filter((h) => describe(h) !== "").length}${hist.length >= 200 ? "+" : ""}건`,
      body: <Residents db={db} hist={hist} nick={nick} reload={load} members={members} here={here}
        starred={new Set(places.filter((p) => p.day === 0).map(placeKey).filter((k): k is string => !!k))} /> },
    { k: "2F", name: "가계부", summary: `총 ${won(total)}${total ? (left ? ` · 송금 ${left}건 남음` : " · 정산 끝") : ""}`,
      body: <Ledger db={db} trip={trip} exps={exps} places={places} nick={nick} reload={load} live={live} openSettle={jump} /> },
    { k: "1F", name: "일정", summary: `${places.filter((p) => p.day >= 1).length}곳 · ${days}일`,
      body: <Plan db={db} trip={trip} places={places} nick={nick} reload={load} days={days} /> },
  ];

  return (
    <House title={trip.name} subtitle={subtitle} look={lookOf(trip.region)} flag={abroadFlag} floors={floors} members={members} me={nick} here={here} mat={matText(trip)}
      first={jump ? ["2F"] : undefined}
      top={<>
        <div className="mb-3 flex items-center gap-2">
          <a href="/" title="우리 동네로 나가기" className="flex items-center gap-1.5 rounded-full bg-blush px-3 py-1.5 text-sm text-ink transition hover:bg-blush/70">
            <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M5 17V4.5A1.5 1.5 0 0 1 6.5 3h7A1.5 1.5 0 0 1 15 4.5V17M3 17h14" /><circle cx="12" cy="10.5" r=".8" fill="currentColor" /></svg>
            동네로 나가기</a>
          <div className="ml-auto flex items-center gap-2">
            <Invite title={trip.name} warm={async (fl) => { const { data, error } = await db.rpc("open_house", { p_trip: id, p_floors: fl }); return error ? null : (data as string); }} />
            <button title={seats === undefined ? "내 이름 바꾸기" : "내 호실에서 나가기"} aria-label="내 호실" onClick={() => {
              if (seats === undefined) { try { localStorage.removeItem(key); } catch {} setLegacyNick(""); } else if (mySlot != null) release(mySlot, true); }}
              className="compact rounded bg-ink px-2.5 py-1.5 text-sm text-brick">{unitOf(nick, members)}호 {nick}</button>
          </div>
        </div>
        {(mail ?? []).filter((l) => l.kind === "swap_ask" && !l.read && l.trip_id === id).map((l) => <div key={l.id} className="mb-3"><SwapAsk l={l} onDone={(m) => { setSwapMsg(m); reloadMail(); load(); }} /></div>)}
        {swapMsg && <p className="mb-3 text-center text-sm text-ink/60">{swapMsg}</p>}
        {showOwe && <OweCard owes={owes} onSent={async (t) => { const e = await recordSent(db, trip, t, nick); if (e) alert(e.message); else if (e === false) load(); }} />}
      </>}
      side={<GuestCover count={book.length} onOpen={() => setGbOpen(!gbOpen)} />}
      footer={<>
        <div className="mt-4"><GuestBook open={gbOpen} onClose={() => setGbOpen(false)} entries={book}
          onRemove={(e) => { if (confirm(`손님 ${e.name}의 글을 지울까요? (되돌릴 수 없어요)`)) removeGuest(e.id); }} /></div>
        {/* 여행 기간은 일정 전체를 바꾸는 일이라 눈에 잘 안 띄는 맨 아래에 두고, 한 번 더 확인받는다 */}
        <details className="mt-5 text-xs text-ink/45" onToggle={(e) => setMgmt(e.currentTarget.open)}>
          <summary className="cursor-pointer select-none py-2 text-center">집 관리</summary>
          {/* 순서(12-16): 여행 기간 → 여행지 → 입주민 추가 → 호실 바꾸기 → 아직 안 들어온 이름 → 호실 비워 주기 → 집들이 링크 닫기. 카드 모양 하나로 */}
          {mgmt && <div className="mt-1 space-y-3 text-left">{/* 펼칠 때만 그린다 → 호실 바꾸기 상태·친구 목록은 이때만 불러온다 */}
            <TripDates db={db} trip={trip} places={places} exps={exps} reload={load} />
            <TripRegion db={db} trip={trip} places={places} hasSpends={exps.length > 0} reload={load} />
            <AddMembers db={db} trip={trip} reload={load} />
            {seats && mySlot != null && <SwapRooms tripId={id} members={members} mySlot={mySlot} taken={seats.map((x) => x.slot)} onDone={load} />}
            {seats && mySlot != null && <LinkPals tripId={id} members={members} taken={seats.map((x) => x.slot)} onDone={load} className="rounded-xl bg-white p-3 text-sm text-ink shadow-sm ring-1 ring-ink/10" />}
            {/* 호실 비워 주기: 폰·카카오 계정을 바꿔 자기 호실에 못 들어오는 친구 구제 (입주민 모두가 공동 집주인) */}
            {seats && seats.some((x) => !x.mine) && <div className="rounded-xl bg-white p-3 text-sm text-ink shadow-sm ring-1 ring-ink/10">
              <p className="mb-2 text-ink/60">호실 비워 주기 <span className="text-ink/40">· 폰을 바꿔 못 들어오는 친구가 있을 때</span></p>
              <div className="flex flex-wrap gap-1.5">{seats.filter((x) => !x.mine).map((x) => (
                <button key={x.slot} onClick={() => release(x.slot, false)} className="compact rounded-full px-3 py-1 ring-1 ring-ink/15">🔓 {301 + x.slot}호 {members[x.slot]}</button>))}</div>
            </div>}
            {/* 사랑방 새 글 딩동(0028): 기본 켜짐, 집마다 끄기. 내 메모에 달린 인덱스 딩동은 늘 온다 */}
            {seats && mySlot != null && <div className="rounded-xl bg-white p-3 text-sm text-ink shadow-sm ring-1 ring-ink/10">
              <p className="mb-2 text-ink/60">사랑방 새 글 알림 <span className="text-ink/40">· 내 메모에 달린 인덱스는 늘 와요</span></p>
              <button onClick={async () => { await db.rpc("set_memo_alerts", { p_trip: id, p_on: !!seats.find((x) => x.mine)?.mute }); load(); }}
                className="compact rounded-full px-3 py-1 ring-1 ring-ink/15">{seats.find((x) => x.mine)?.mute ? "꺼져 있어요 · 켜기" : "켜져 있어요 · 끄기"}</button>
            </div>}
            {/* 집들이(0021): 보낸 구경 링크를 모두 막는다 */}
            <div className="rounded-xl bg-white p-3 text-sm text-ink shadow-sm ring-1 ring-ink/10">
              <p className="mb-2 text-ink/60">집들이 링크 <span className="text-ink/40">· 보낸 구경 링크를 모두 막아요</span></p>
              <button onClick={async () => {
                if (!confirm("보낸 집들이 링크를 모두 닫을까요? 받은 사람은 더 구경할 수 없어요")) return;
                const { data, error } = await db.rpc("close_open_houses", { p_trip: id });
                alert(error ? error.message : data ? `집들이 링크 ${data}개를 닫았어요` : "열린 집들이 링크가 없어요");
              }} className="compact rounded-full px-3 py-1 ring-1 ring-ink/15">모두 닫기</button>
            </div>
            {seats && mySlot != null && <Demolish db={db} id={id} name={trip.name} alone={seats.every((x) => x.mine)} onLeave={() => release(mySlot, true, true)} />}
          </div>}
        </details>
      </>} />
  );
}

// 이 기기 동네 목록·저장본에서 빼고 동네로 (철거·이사 나가기 뒤)
function leaveTown(id: string) {
  try {
    localStorage.setItem("cc:trips", JSON.stringify(JSON.parse(localStorage.getItem("cc:trips") ?? "[]").filter((x: { id: string }) => x.id !== id)));
    localStorage.removeItem(`cc:snap:${id}`);
  } catch {}
  location.replace("/");
}

// 집 관리 맨 아래(0031): 입주 계정이 나 혼자면 철거(집 이름을 똑같이 적어야), 남이 살고 있으면 이사 나가기 → 마지막 사람이 철거
function Demolish({ db, id, name, alone, onLeave }: { db: ReturnType<typeof tripClient>; id: string; name: string; alone: boolean; onLeave: () => void }) {
  const [typed, setTyped] = useState(""), ok = typed.trim() === name.trim();
  if (!alone) return (
    <div className="rounded-xl bg-white p-3 text-sm text-ink shadow-sm ring-1 ring-ink/10">
      <p className="mb-2 text-ink/60">이사 나가기 <span className="text-ink/40">· 다른 입주민이 있어서 철거는 못 해요. 다 나가면 마지막 사람이 철거해요</span></p>
      <button onClick={onLeave} className="compact rounded-full px-3 py-1 ring-1 ring-ink/15">이사 나가기</button>
    </div>
  );
  return (
    <div className="rounded-xl bg-white p-3 text-sm text-ink shadow-sm ring-1 ring-m0/30">
      <p className="mb-2 text-ink/60">이 집 철거하기 <span className="text-ink/40">· 일정·가계부·메모·방명록이 모두 사라지고 되돌릴 수 없어요</span></p>
      <div className="flex gap-2">
        <input className="min-w-0 flex-1" placeholder={`'${name}' 똑같이 적기`} value={typed} onChange={(e) => setTyped(e.target.value)} />
        <button onClick={async () => {
          if (!ok || !confirm(`'${name}' 집을 철거할까요? 되돌릴 수 없어요`)) return;
          const { error } = await db.rpc("demolish_trip", { p_trip: id, p_name: typed });
          if (error) alert(error.code === "55000" ? "방금 다른 친구가 입주했어요. 이사 나가기만 할 수 있어요" : error.message); else leaveTown(id);
        }} className={`compact shrink-0 rounded-lg px-4 ${ok ? "bg-m0 text-paper" : "bg-ink/10 text-ink/40"}`}>철거</button>
      </div>
    </div>
  );
}
