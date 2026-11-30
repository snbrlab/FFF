"use client";
// 첫 화면: 새 집(여행방) 짓기 + 최근 집
import { useEffect, useState } from "react";
import { anonClient } from "@/lib/supabase";
import { Credits, Ground, Roof } from "@/components/House";

export default function Home() {
  const [name, setName] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [members, setMembers] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [recent, setRecent] = useState<{ id: string; name: string }[]>([]);
  useEffect(() => { try { setRecent(JSON.parse(localStorage.getItem("cc:trips") ?? "[]")); } catch {} }, []);

  async function create() {
    const ms = [...new Set(members.split(/[,\s]+/).map((s) => s.trim()).filter(Boolean))];
    if (!name.trim() || !start || !end || end < start || ms.length < 1) return setErr("여행 이름, 날짜(시작≤끝), 입주민을 확인하세요");
    if (ms.length > 12) return setErr("입주민은 12명까지예요");
    setBusy(true);
    const { data, error } = await anonClient().rpc("create_trip", { p_name: name.trim(), p_start: start, p_end: end, p_members: ms });
    if (error) { setBusy(false); return setErr(error.message); }
    location.href = `/t/${data}`;
  }

  return (
    <main className="mx-auto max-w-md p-3 pt-6">
      <div className="px-4">
        <Roof title="" subtitle="" />
        <div className="space-y-3 border-x-[8px] border-b-[8px] border-ink bg-paper p-4">
          <p className="font-title text-lg">새 집 짓기</p>
          <p className="text-xs text-ink/55">로그인 없이 링크 하나로 입장해요. 링크를 아는 사람만 들어올 수 있어요.</p>
          <input className="w-full" placeholder="여행 이름 (예: 강릉 1박 2일)" value={name} onChange={(e) => setName(e.target.value)} />
          <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-2">
            <input type="date" className="min-w-0" aria-label="시작일" value={start} onChange={(e) => { setStart(e.target.value); if (!end) setEnd(e.target.value); }} />
            <input type="date" className="min-w-0" aria-label="종료일" value={end} onChange={(e) => setEnd(e.target.value)} /></div>
          <input className="w-full" placeholder="입주민 (쉼표로 구분: 나, 민수, 지은, 철수)" value={members} onChange={(e) => setMembers(e.target.value)} />
          <p className="text-xs text-ink/45">적은 순서대로 301호, 302호… 를 받아요</p>
          {err && <p className="text-sm text-m0">{err}</p>}
          <button onClick={create} disabled={busy} className="w-full rounded-2xl bg-ink py-3.5 text-lg text-paper shadow-sm">{busy ? "짓는 중…" : "집 짓기"}</button>
        </div>
        <Ground />
      </div>
      {recent.length > 0 && <section className="px-4 pt-6"><h2 className="mb-2 text-sm text-ink/60">최근 집</h2>
        <ul className="space-y-1">{recent.map((t) => <li key={t.id}><a href={`/t/${t.id}`} className="block rounded-lg bg-white px-3 py-2.5 shadow-sm ring-1 ring-ink/5">{t.name}</a></li>)}</ul></section>}
      <p className="px-4 pt-6 text-center text-xs text-ink/40"><a href="/demo" className="underline">데모 집 둘러보기</a></p>
      <Credits />
    </main>
  );
}
