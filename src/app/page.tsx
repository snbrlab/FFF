"use client";
import { useEffect, useState } from "react";
import { anonClient } from "@/lib/supabase";

export default function Home() {
  const [name, setName] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [members, setMembers] = useState("");
  const [err, setErr] = useState("");
  const [recent, setRecent] = useState<{ id: string; name: string }[]>([]);
  useEffect(() => { try { setRecent(JSON.parse(localStorage.getItem("cc:trips") ?? "[]")); } catch {} }, []);

  async function create() {
    const ms = [...new Set(members.split(/[,\s]+/).map((s) => s.trim()).filter(Boolean))];
    if (!name.trim() || !start || !end || end < start || ms.length < 1) return setErr("여행 이름, 날짜(시작≤끝), 멤버를 확인하세요");
    const { data, error } = await anonClient().rpc("create_trip", { p_name: name.trim(), p_start: start, p_end: end, p_members: ms });
    if (error) return setErr(error.message);
    location.href = `/t/${data}`;
  }

  return (
    <main className="mx-auto max-w-md space-y-3 p-6">
      <h1 className="text-5xl">친친친</h1>
      <p className="text-sm text-ink/55">친구의 친구는 친구다 — 같이 짜는 여행 일정</p>
      <input className="w-full" placeholder="여행 이름 (예: 강릉 1박 2일)" value={name} onChange={(e) => setName(e.target.value)} />
      <div className="flex gap-2"><input type="date" className="flex-1" value={start} onChange={(e) => { setStart(e.target.value); if (!end) setEnd(e.target.value); }} />
        <input type="date" className="flex-1" value={end} onChange={(e) => setEnd(e.target.value)} /></div>
      <input className="w-full" placeholder="멤버 (쉼표로 구분: 나, 민수, 지은, 철수)" value={members} onChange={(e) => setMembers(e.target.value)} />
      {err && <p className="text-sm text-red-600">{err}</p>}
      <button onClick={create} className="w-full rounded-2xl bg-ink py-3.5 font-bold text-white shadow-sm">여행 만들기</button>
      {recent.length > 0 && <section className="pt-4"><h2 className="mb-1 text-sm font-bold">최근 여행</h2>
        {recent.map((t) => <a key={t.id} href={`/t/${t.id}`} className="block rounded-lg bg-white px-3 py-2 underline">{t.name}</a>)}</section>}
    </main>
  );
}
