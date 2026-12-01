"use client";
// 내 단지(/c/<단지id>): 내 계정의 폴더. 같은 사람들과 가는 여행(집)을 모아 본다. 나만 보인다(다른 사람에게 링크를 줘도 안 열림).
// 단지 명단의 첫 번째 = "나" → 이 단지의 집에 들어갈 때 그 이름으로 자동 입장. 새 집은 명단을 기본 입주민으로 짓는다(고칠 수 있음).
import { useCallback, useEffect, useState } from "react";
import { authClient, currentUser, rpcMessage } from "@/lib/supabase";
import type { MyComplex } from "@/lib/types";
import { Who } from "@/lib/who";
import { Credits } from "./House";
import Notice from "./Notice";
import { BuildSign, MiniHouse, split, type Entry } from "./Town";

const MINE = "cc:mine";
const read = <T,>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? "null") ?? d; } catch { return d; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

export default function ComplexView({ id }: { id: string }) {
  const [all, setAll] = useState<MyComplex[] | null | undefined>(undefined); // null = 계정 없음
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    if (!(await currentUser())) return setAll(null);
    const { data, error } = await authClient().rpc("my_complexes");
    if (error) return setErr(rpcMessage(error));
    const l = (data ?? []) as MyComplex[]; setAll(l); write(MINE, l);
  }, []);
  useEffect(() => { setAll(read<MyComplex[] | undefined>(MINE, undefined)); load(); }, [load]);

  const c = all?.find((x) => x.id === id);
  const me = c?.members[0] ?? "";
  // 이 단지의 집들에 "나"를 미리 적어 둔다 → 집에 들어갈 때 "누구세요?"를 건너뛴다 (이미 고른 집은 그대로)
  useEffect(() => {
    if (!c || !me) return;
    try { for (const t of c.trips) if (t.members.includes(me) && !localStorage.getItem(`cc:nick:${t.id}`)) localStorage.setItem(`cc:nick:${t.id}`, me); } catch {}
  }, [c, me]);

  if (all === undefined) return <p className="p-6 text-ink/55">불러오는 중…</p>;
  if (!c) return (
    <main className="mx-auto max-w-md p-6 text-center">
      <p className="mb-2 font-title text-xl">이 단지를 열 수 없어요</p>
      <p className="mb-4 text-sm text-ink/60">단지는 만든 사람만 보는 폴더예요. 다른 기기나 다른 브라우저에서 만든 단지라면 거기서 열어 주세요.
        {all === null && " (이 브라우저에는 아직 계정이 없어요)"}</p>
      {err && <p className="mb-3 text-sm text-m0">{err}</p>}
      <a href="/" className="underline">동네로</a>
    </main>
  );

  const db = authClient();
  async function buildTrip(v: { name: string; start: string; end: string; members: string[] }) {
    const { data, error } = await db.rpc("create_trip_in_complex", { p_complex: id, p_name: v.name, p_start: v.start, p_end: v.end, p_members: v.members });
    if (error) return rpcMessage(error);
    if (v.members.includes(me)) write(`cc:nick:${data}`, me); // 새 집에도 같은 이름으로 입장
    location.href = `/t/${data}`;
  }
  async function unlink(t: Entry) {
    if (!confirm(`'${t.name}'을(를) 이 단지에서 뺄까요? (집은 그대로예요)`)) return;
    const { error } = await db.from("complex_trips").delete().eq("complex_id", id).eq("trip_id", t.id);
    if (error) setErr(rpcMessage(error)); else load();
  }

  return (
    <main className="mx-auto max-w-md p-3 pt-4 md:max-w-2xl">
      <div className="mb-4 flex items-center gap-2">
        <a href="/" title="우리 동네로 나가기" className="flex items-center gap-1.5 rounded-full bg-blush px-3 py-1.5 text-sm text-ink transition hover:bg-blush/70">
          <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M5 17V4.5A1.5 1.5 0 0 1 6.5 3h7A1.5 1.5 0 0 1 15 4.5V17M3 17h14" /><circle cx="12" cy="10.5" r=".8" fill="currentColor" /></svg>
          동네로 나가기</a>
        <span className="ml-auto text-xs text-ink/45">나만 보는 단지</span>
      </div>
      <Notice />

      {/* 단지 간판 + 명단 */}
      <header className="mb-5 text-center">
        <p className="text-xs text-ink/50">Friend of a Friend is a Friend</p>
        <h1 className="mx-auto mt-1 w-fit max-w-full truncate rounded bg-ink px-5 py-2 font-title text-2xl text-paper">{c.name} 단지</h1>
        <p className="mt-2 flex flex-wrap justify-center gap-x-3 gap-y-1 text-sm">
          {c.members.map((m, i) => <span key={m}><Who name={m} members={c.members} unit />{i === 0 && <span className="ml-0.5 text-xs text-brick">(나)</span>}</span>)}
        </p>
      </header>

      <section aria-label="새 집 짓기">
        <BuildSign open={open} onOpen={() => setOpen(true)} onClose={() => setOpen(false)} canClose={c.trips.length > 0}
          buttonText="새 집 짓기" heading="공 사 개 요" nameLabel="공사명" namePlaceholder="예: 제주 3박 4일" withDates submitText="새 집 짓기"
          defaultMembers={c.members} memberHint="단지 명단이 채워져 있어요. 이번 여행만 사람을 빼거나 손님을 더해도 돼요 (호실은 적은 순서)" onSubmit={buildTrip} />
      </section>

      <div className="relative my-5 h-7 rounded-sm bg-ink/15" aria-hidden>
        <div className="absolute inset-x-0 top-1/2 border-t-2 border-dashed border-paper/80" />
      </div>

      {err && <p className="mb-3 text-center text-sm text-m0">{err}</p>}
      {c.trips.length ? (
        <ul className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-x-4 gap-y-6 md:grid-cols-3">
          {c.trips.map((t) => <MiniHouse key={t.id} t={t} onRemove={() => unlink(t)} removeLabel="단지에서 빼기" removeTitle="이 단지에서만 빼요 (집은 그대로)" />)}
        </ul>
      ) : <p className="py-6 text-center text-sm text-ink/45">아직 이 단지에 집이 없어요. 위에서 새 집을 짓거나 아래에서 동네의 집을 가져와 보세요.</p>}
      <div className="mt-2 h-1.5 rounded-sm bg-m2/50" aria-hidden />

      <BringHouses complex={c} all={all ?? []} onDone={load} onError={setErr} />

      <details className="mt-5 text-xs text-ink/45">
        <summary className="cursor-pointer select-none py-2 text-center">단지 관리</summary>
        <ManageComplex complex={c} reload={load} />
      </details>
      <Credits />
    </main>
  );
}

// 동네의 집 가져오기: 이 브라우저가 기억한 집 + 내 다른 단지의 집 중 아직 이 단지에 없는 것
function BringHouses({ complex, all, onDone, onError }: { complex: MyComplex; all: MyComplex[]; onDone: () => void; onError: (m: string) => void }) {
  const here = new Set(complex.trips.map((t) => t.id));
  const pool = new Map<string, Entry>();
  for (const t of read<Entry[]>("cc:trips", [])) pool.set(t.id, t);
  for (const x of all) for (const t of x.trips) pool.set(t.id, t);
  const cands = [...pool.values()].filter((t) => !here.has(t.id));
  if (!cands.length) return null;
  async function bring(t: Entry) {
    const { error } = await authClient().from("complex_trips").insert({ complex_id: complex.id, trip_id: t.id });
    if (error) onError(rpcMessage(error)); else onDone();
  }
  return (
    <section className="mt-5" aria-label="동네의 집 가져오기">
      <p className="mb-2 text-xs text-ink/50">동네의 집 가져오기 · 한 집을 여러 단지에 넣어도 돼요</p>
      <ul className="flex flex-wrap gap-2">
        {cands.map((t) => <li key={t.id}><button onClick={() => bring(t)} className="rounded-full bg-white px-3 py-1.5 text-sm shadow-sm ring-1 ring-ink/10 hover:bg-blush">＋ {t.name}</button></li>)}
      </ul>
    </section>
  );
}

// 단지 이름 바꾸기 · 명단 고치기(첫 번째 = 나, 새 집의 기본값일 뿐이라 빼도 이미 지은 집은 그대로) · 단지 허물기
function ManageComplex({ complex, reload }: { complex: MyComplex; reload: () => void }) {
  const [name, setName] = useState(complex.name);
  const [draft, setDraft] = useState("");
  const [msg, setMsg] = useState("");
  const db = authClient();
  const save = async (patch: Partial<Pick<MyComplex, "name" | "members">>, ok: string) => {
    const { error } = await db.from("complexes").update(patch).eq("id", complex.id);
    setMsg(error ? rpcMessage(error) : ok); if (!error) reload();
  };
  const add = () => {
    const xs = split(draft).filter((x) => !complex.members.includes(x));
    if (!xs.length) return;
    if (complex.members.length + xs.length > 12) return setMsg("명단은 12명까지예요");
    setDraft(""); save({ members: [...complex.members, ...xs] }, `${xs.join(", ")} 님을 명단에 올렸어요. 새로 짓는 집부터 들어가요`);
  };
  async function demolish() {
    if (!confirm(`'${complex.name}' 단지를 허물까요? 단지(폴더)만 없어지고 안의 집들은 그대로 동네에 남아요.`)) return;
    const { error } = await db.from("complexes").delete().eq("id", complex.id);
    if (error) setMsg(rpcMessage(error)); else location.href = "/";
  }
  return (
    <div className="mt-1 space-y-3 rounded-xl bg-white p-3 text-sm text-ink shadow-sm ring-1 ring-ink/10">
      <div className="flex gap-2">
        <input className="min-w-0 flex-1" aria-label="단지 이름" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
        <button onClick={() => save({ name: name.trim() }, "이름을 바꿨어요")} disabled={!name.trim() || name.trim() === complex.name} className="shrink-0 rounded-lg bg-ink px-4 text-paper">이름 바꾸기</button>
      </div>
      <div>
        <p className="mb-1 text-xs text-ink/55">명단 = 새 집의 기본 입주민(첫 번째가 나). 빼도 이미 지은 집의 입주민은 그대로예요.</p>
        <div className="mb-2 flex flex-wrap gap-1.5">
          {complex.members.map((m, i) => (
            <span key={m} className="inline-flex items-center gap-1 rounded bg-blush px-2 py-1">
              <Who name={m} members={complex.members} />{i === 0 && <span className="text-xs text-brick">(나)</span>}
              {complex.members.length > 1 && <button onClick={() => save({ members: complex.members.filter((x) => x !== m) }, `${m} 님을 명단에서 뺐어요`)}
                aria-label={`${m} 명단에서 빼기`} className="compact -mr-1 flex h-6 w-6 items-center justify-center text-ink/40 hover:text-ink">✕</button>}
            </span>))}
        </div>
        <div className="flex gap-2">
          <input className="min-w-0 flex-1" placeholder="명단에 올릴 이름" aria-label="명단에 올릴 이름" value={draft} onChange={(e) => { setDraft(e.target.value); setMsg(""); }}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); add(); } }} />
          <button onClick={add} disabled={!draft.trim()} className="shrink-0 rounded-lg bg-ink px-4 text-paper">추가</button>
        </div>
      </div>
      <button onClick={demolish} className="text-xs text-m0 underline">단지 허물기</button>
      {msg && <p className="text-xs text-ink/70">{msg}</p>}
    </div>
  );
}
