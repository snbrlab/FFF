"use client";
// 여행방 = 3층 집. 1F 일정 · 2F 가계부 · 3F 입주민(공사 일지) · 4F 사랑방
import { useCallback, useEffect, useMemo, useState } from "react";
import { tripClient } from "@/lib/supabase";
import type { Expense, Hist, Memo, Place, Trip } from "@/lib/types";
import { unitOf } from "@/lib/who";
import { md, tripDays } from "@/lib/when";
import { hereOf, matText, type Visit } from "@/lib/presence";
import House, { Door, Ground, Roof, type FloorDef } from "./House";
import Plan from "./Plan";
import Ledger, { SETTLE } from "./Ledger";
import { settle } from "@/lib/settle";
import Residents, { describe } from "./Residents";
import Lounge from "./Lounge";
import Wishes from "./Wishes";
import TripDates from "./TripDates";
import Invite from "./Invite";

const won = (n: number) => n.toLocaleString("ko-KR") + "원";

export default function TripView({ id }: { id: string }) {
  const db = useMemo(() => tripClient(id), [id]);
  const [trip, setTrip] = useState<Trip | null | undefined>(undefined);
  const [places, setPlaces] = useState<Place[]>([]);
  const [exps, setExps] = useState<Expense[]>([]);
  const [memos, setMemos] = useState<Memo[]>([]);
  const [hist, setHist] = useState<Hist[]>([]);
  const [visits, setVisits] = useState<Visit[]>([]);
  const [offset, setOffset] = useState(0); // 서버 시계 - 내 시계 (문 열림 판단을 서버 시각 기준으로)
  const [nick, setNick] = useState("");

  const key = `cc:nick:${id}`;
  useEffect(() => { try { setNick(localStorage.getItem(key) ?? ""); } catch {} }, [key]);

  const load = useCallback(async () => {
    const [t, p, e, m, h, v] = await Promise.all([
      db.from("trips").select("*").maybeSingle(),
      db.from("places").select("*"),
      db.from("expenses").select("*").order("updated_at", { ascending: false }),
      db.from("memos").select("*").order("created_at", { ascending: false }),
      db.from("history").select("*").order("id", { ascending: false }).limit(200),
      db.from("visits").select("*"), // 0005 전이면 에러 → 빈 목록
    ]);
    if (t.error) return; // 네트워크 오류 등: 화면을 비우지 않고 다음 폴링에 다시
    setTrip(t.data as Trip | null);
    setPlaces((p.data ?? []) as Place[]); setExps((e.data ?? []) as Expense[]);
    setMemos((m.data ?? []) as Memo[]); setHist((h.data ?? []) as Hist[]); setVisits((v.data ?? []) as Visit[]);
    if (t.data) try {
      const seen = JSON.parse(localStorage.getItem("cc:trips") ?? "[]").filter((x: { id: string }) => x.id !== id);
      localStorage.setItem("cc:trips", JSON.stringify([{ id, name: (t.data as Trip).name, start_date: (t.data as Trip).start_date, end_date: (t.data as Trip).end_date }, ...seen].slice(0, 20)));
    } catch {}
  }, [db, id]);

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

  if (trip === undefined) return <p className="p-6 text-ink/55">불러오는 중…</p>;
  if (trip === null) return <p className="p-6">없는 집이에요. 링크를 다시 확인해 주세요.</p>;

  const members = trip.members;
  const subtitle = `${md(trip.start_date)} ~ ${md(trip.end_date)}`;
  const pick = (m: string) => { try { localStorage.setItem(key, m); } catch {} setNick(m); };

  // 입장: 내 호실 문을 누르고 들어온다
  if (!nick || !members.includes(nick)) return (
    <div className="mx-auto max-w-md p-3 pt-6">
      <div className="px-4">
        <Roof title={trip.name} subtitle={subtitle} />
        <div className="border-x-[8px] border-b-[8px] border-ink bg-paper p-4">
          <p className="mb-1 text-center font-title text-lg">누구세요?</p>
          <p className="mb-4 text-center text-xs text-ink/55">내 호실 문을 눌러 들어오세요. 고친 내용마다 호실이 남아요</p>
          <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-3">
            {members.map((m) => <Door key={m} name={m} members={members} onClick={() => pick(m)} />)}
          </div>
        </div>
        <Ground />
      </div>
    </div>
  );

  const days = tripDays(trip);
  const total = exps.filter((e) => e.category !== SETTLE).reduce((a, e) => a + e.amount, 0);
  const left = settle(exps, members).length;

  const serverNow = Date.now() + offset; // 5초 폴링마다 다시 그려져서 문 상태도 따라 바뀐다
  const here = (m: string) => hereOf(visits, m, serverNow);

  const floors: FloorDef[] = [
    { k: "4F", name: "사랑방", summary: `메모 ${memos.filter((m) => !m.parent_id).length}장 · ★ ${places.filter((p) => p.day === 0).length}곳`,
      body: <div className="space-y-8">
        <Lounge db={db} tripId={trip.id} memos={memos} nick={nick} members={members} reload={load} />
        <Wishes db={db} trip={trip} places={places} nick={nick} reload={load} days={days} />
      </div> },
    { k: "3F", name: "입주민", summary: `입주민 ${members.length}명 · 기록 ${hist.filter((h) => describe(h) !== "").length}${hist.length >= 200 ? "+" : ""}건`,
      body: <Residents db={db} hist={hist} nick={nick} reload={load} members={members} here={here}
        starred={new Set(places.filter((p) => p.day === 0 && p.kakao_id).map((p) => p.kakao_id!))} /> },
    { k: "2F", name: "가계부", summary: `총 ${won(total)}${total ? (left ? ` · 송금 ${left}건 남음` : " · 정산 끝") : ""}`,
      body: <Ledger db={db} trip={trip} exps={exps} places={places} nick={nick} reload={load} /> },
    { k: "1F", name: "일정", summary: `${places.filter((p) => p.day >= 1).length}곳 · ${days}일`,
      body: <Plan db={db} trip={trip} places={places} nick={nick} reload={load} days={days} /> },
  ];

  return (
    <House title={trip.name} subtitle={subtitle} floors={floors} members={members} me={nick} here={here} mat={matText(trip)}
      top={
        <div className="mb-3 flex items-center gap-2">
          <a href="/" title="우리 동네로 나가기" className="flex items-center gap-1.5 rounded-full bg-blush px-3 py-1.5 text-sm text-ink transition hover:bg-blush/70">
            <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M5 17V4.5A1.5 1.5 0 0 1 6.5 3h7A1.5 1.5 0 0 1 15 4.5V17M3 17h14" /><circle cx="12" cy="10.5" r=".8" fill="currentColor" /></svg>
            동네로 나가기</a>
          <div className="ml-auto flex items-center gap-2">
            <Invite title={trip.name} />
            <button title="내 이름 바꾸기" aria-label="내 이름 바꾸기" onClick={() => { try { localStorage.removeItem(key); } catch {} setNick(""); }}
              className="compact rounded bg-ink px-2.5 py-1.5 text-sm text-brick">{unitOf(nick, members)}호 {nick}</button>
          </div>
        </div>
      }
      footer={
        // 여행 기간은 일정 전체를 바꾸는 일이라 눈에 잘 안 띄는 맨 아래에 두고, 한 번 더 확인받는다
        <details className="mt-5 text-xs text-ink/45">
          <summary className="cursor-pointer select-none py-2 text-center">집 관리</summary>
          <div className="mt-1 text-left"><TripDates db={db} trip={trip} places={places} exps={exps} reload={load} /></div>
        </details>
      } />
  );
}
