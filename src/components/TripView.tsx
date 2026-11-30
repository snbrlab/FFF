"use client";
import { Who, colorOf } from "@/lib/who";
import { useCallback, useEffect, useMemo, useState } from "react";
import { tripClient } from "@/lib/supabase";
import type { Expense, Hist, Place, Trip } from "@/lib/types";
import Plan from "./Plan";
import Ledger from "./Ledger";
import History from "./History";

const TABS = ["일정", "가계부", "편집이력"] as const;

export default function TripView({ id }: { id: string }) {
  const db = useMemo(() => tripClient(id), [id]);
  const [trip, setTrip] = useState<Trip | null | undefined>(undefined);
  const [places, setPlaces] = useState<Place[]>([]);
  const [exps, setExps] = useState<Expense[]>([]);
  const [hist, setHist] = useState<Hist[]>([]);
  const [nick, setNick] = useState("");
  const [tab, setTab] = useState<(typeof TABS)[number]>("일정");

  const key = `cc:nick:${id}`;
  useEffect(() => { try { setNick(localStorage.getItem(key) ?? ""); } catch {} }, [key]);

  const load = useCallback(async () => {
    const [t, p, e, h] = await Promise.all([
      db.from("trips").select("*").maybeSingle(),
      db.from("places").select("*"),
      db.from("expenses").select("*").order("updated_at", { ascending: false }),
      db.from("history").select("*").order("id", { ascending: false }).limit(200),
    ]);
    setTrip(t.data as Trip | null);
    setPlaces((p.data ?? []) as Place[]); setExps((e.data ?? []) as Expense[]); setHist((h.data ?? []) as Hist[]);
    if (t.data) try {
      const seen = JSON.parse(localStorage.getItem("cc:trips") ?? "[]").filter((x: { id: string }) => x.id !== id);
      localStorage.setItem("cc:trips", JSON.stringify([{ id, name: (t.data as Trip).name }, ...seen].slice(0, 20)));
    } catch {}
  }, [db, id]);

  // ponytail: 5초 폴링. 4명이면 충분, 느리면 Supabase Realtime(broadcast)으로
  useEffect(() => { load(); const i = setInterval(() => !document.hidden && load(), 5000); return () => clearInterval(i); }, [load]);

  if (trip === undefined) return <p className="p-6 text-ink/55">불러오는 중…</p>;
  if (trip === null) return <p className="p-6">없는 여행이에요. 링크를 다시 확인해 주세요.</p>;

  if (!nick || !trip.members.includes(nick)) return (
    <div className="mx-auto max-w-sm p-6 text-center">
      <h1 className="mb-1 text-3xl">{trip.name}</h1>
      <p className="mb-4 text-sm text-ink/55">누구세요? 수정 이력에 이름이 남아요</p>
      <div className="grid grid-cols-2 gap-2">
        {trip.members.map((m) => <button key={m} style={{ background: colorOf(m, trip.members) }} className="rounded-2xl py-4 text-lg font-bold text-white shadow-sm"
          onClick={() => { try { localStorage.setItem(key, m); } catch {} setNick(m); }}>{m}</button>)}
      </div>
    </div>
  );

  const days = Math.max(1, Math.round((+new Date(trip.end_date) - +new Date(trip.start_date)) / 864e5) + 1);
  return (
    <div className="mx-auto max-w-5xl p-3 md:p-6">
      <header className="mb-3 flex items-baseline justify-between">
        <div><h1 className="text-2xl">{trip.name}</h1>
          <p className="mt-1 flex flex-wrap gap-x-3 text-xs text-ink/55"><span>{trip.start_date} ~ {trip.end_date}</span>{trip.members.map((m) => <Who key={m} name={m} members={trip.members} />)}</p></div>
        <div className="text-right text-xs"><button className="underline" onClick={() => { try { localStorage.removeItem(key); } catch {} setNick(""); }}>{nick}</button>
          <br /><button className="text-ink/55 underline" onClick={() => navigator.clipboard.writeText(location.href).then(() => alert("링크 복사됨! 친구들에게 보내세요"))}>링크 복사</button></div>
      </header>
      <nav className="mb-4 flex gap-1 border-b">
        {TABS.map((t) => <button key={t} onClick={() => setTab(t)}
          className={`px-4 py-2 text-sm ${t === tab ? "border-b-2 border-ink font-bold" : "text-ink/55"}`}>{t}</button>)}
      </nav>
      {tab === "일정" && <Plan db={db} trip={trip} places={places} nick={nick} reload={load} days={days} />}
      {tab === "가계부" && <Ledger db={db} trip={trip} exps={exps} places={places} nick={nick} reload={load} />}
      {tab === "편집이력" && <History db={db} hist={hist} nick={nick} reload={load} members={trip.members} />}
    </div>
  );
}
