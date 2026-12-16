"use client";
// 친구 (docs/FRIENDS_PLAN.md 2단계): 같은 집·영수증에 입주한 적 있는 계정끼리 저절로 친구(my_friends, 0023).
// 나만 보는 것(내 계정 user_metadata, DB 변경 없음): 그룹(groups — 창밖에선 한 다발 풍선) · 내가 붙인 이름(aliases) · 숨긴 친구(hidden_friends).
// 계정 없는 이름(앱 안 쓰는 사람)은 친구가 아니라 목록 아래 "이름만 있는 이웃" 회색 칸에만.
import { WriteLetter } from "./Mail";
import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { anonClient, authClient } from "@/lib/supabase";

export type Friend = { id: string; name: string; times: number; last: string };
export type Group = { id: string; name: string; ids: string[] };
type Meta = { groups?: Group[]; aliases?: Record<string, string>; hidden_friends?: string[] };

// 친구 목록. null = 아직 / 0023 전(함수 없음) → 예전처럼 이름 기준 이웃을 보여 준다
export function useFriends(session: Session | null, demo: boolean) {
  const [friends, setFriends] = useState<Friend[] | null>(null);
  const uid = session?.user.id;
  useEffect(() => {
    if (!uid || demo) return;
    anonClient().rpc("my_friends").then(({ data, error }) => { if (!error && Array.isArray(data)) setFriends(data as Friend[]); });
  }, [uid, demo]);
  const meta = (session?.user.user_metadata ?? {}) as Meta;
  const [mine, setMine] = useState<Required<Meta>>({ groups: meta.groups ?? [], aliases: meta.aliases ?? {}, hidden_friends: meta.hidden_friends ?? [] });
  useEffect(() => { setMine({ groups: meta.groups ?? [], aliases: meta.aliases ?? {}, hidden_friends: meta.hidden_friends ?? [] }); }, [meta.groups, meta.aliases, meta.hidden_friends]);
  const save = (patch: Partial<Meta>) => { setMine((m) => ({ ...m, ...patch })); if (!demo) authClient().auth.updateUser({ data: patch }); };
  return { friends, ...mine, save };
}
export type FriendsState = ReturnType<typeof useFriends>;

export const nameOf = (f: Friend, aliases: Record<string, string>) => aliases[f.id] || f.name;

// 창밖에 띄울 것: 그룹 = 다발(풍선 여럿 + 실이 한 점에), 안 묶인 친구 = 낱개. 숨긴 친구 빼고, 최대 5개
export function balloonsOf(st: FriendsState): { key: string; n: number; label: string }[] {
  const shown = (st.friends ?? []).filter((f) => !st.hidden_friends.includes(f.id));
  const inGroup = new Set(st.groups.flatMap((g) => g.ids));
  const bunches = st.groups.map((g) => ({ key: g.id, n: g.ids.filter((id) => shown.some((f) => f.id === id)).length, label: g.name })).filter((b) => b.n > 0);
  const singles = shown.filter((f) => !inGroup.has(f.id)).map((f) => ({ key: f.id, n: 1, label: nameOf(f, st.aliases) }));
  return [...bunches, ...singles].slice(0, 5);
}

const Balloon = ({ c, className = "" }: { c: string; className?: string }) => (
  <svg viewBox="0 0 20 26" className={className} aria-hidden>
    <ellipse cx="10" cy="11" rx="8.5" ry="10" style={{ fill: c }} stroke="var(--color-ink)" strokeWidth=".9" />
    <path d="M8.5 21.5 h3 l-1.5 2 z" style={{ fill: c }} /><ellipse cx="6.5" cy="7" rx="2" ry="3" fill="#fff" opacity=".55" />
  </svg>);

// 창문 판 내용: 그룹 · 친구 · 이름만 있는 이웃 · 숨긴 친구
export function FriendsPane({ st, colors, names }: { st: FriendsState; colors: string[]; names: [string, number][] }) {
  const [picking, setPicking] = useState<string[] | null>(null), [gname, setGname] = useState("");
  const [renaming, setRenaming] = useState<string | null>(null), [alias, setAlias] = useState(""), [writing, setWriting] = useState<string | null>(null);
  const all = st.friends ?? [];
  const shown = all.filter((f) => !st.hidden_friends.includes(f.id)), hidden = all.filter((f) => st.hidden_friends.includes(f.id));
  const groupOf = (id: string) => st.groups.find((g) => g.ids.includes(id));
  const color = (f: Friend) => colors[(all.indexOf(f) + 1) % colors.length];
  const friendNames = new Set(all.map((f) => f.name));
  const nameOnly = names.filter(([n]) => !friendNames.has(n));

  const toggle = (id: string) => setPicking((p) => (p!.includes(id) ? p!.filter((x) => x !== id) : [...p!, id]));
  // 그룹은 한 친구 한 곳: 새로 넣으면 다른 그룹에서 빠진다
  const without = (gs: Group[], ids: string[]) => gs.map((g) => ({ ...g, ids: g.ids.filter((x) => !ids.includes(x)) }));
  const makeGroup = () => {
    const n = gname.trim(); if (!n || !picking?.length) return;
    st.save({ groups: [...without(st.groups, picking), { id: crypto.getRandomValues(new Uint32Array(1))[0].toString(36), name: n, ids: picking }].filter((g) => g.ids.length) });
    setPicking(null); setGname("");
  };
  const addTo = (g: Group) => { if (!picking?.length) return; st.save({ groups: without(st.groups, picking).map((x) => (x.id === g.id ? { ...x, ids: [...x.ids, ...picking] } : x)).filter((x) => x.ids.length) }); setPicking(null); };
  const leave = (g: Group, id: string) => st.save({ groups: st.groups.map((x) => (x.id === g.id ? { ...x, ids: x.ids.filter((y) => y !== id) } : x)).filter((x) => x.ids.length) });
  const saveAlias = (id: string) => { const a = { ...st.aliases }; if (alias.trim()) a[id] = alias.trim().slice(0, 20); else delete a[id]; st.save({ aliases: a }); setRenaming(null); };
  const hide = (id: string, on: boolean) => st.save({ hidden_friends: on ? [...st.hidden_friends, id] : st.hidden_friends.filter((x) => x !== id) });

  return (<>
    <p className="mb-3 text-xs text-ink/50">같은 집이나 영수증에 같이 입주한 친구들이에요. 그룹·이름은 나만 보여요</p>

    {/* 그룹 = 창밖 풍선 다발 */}
    {st.groups.length > 0 && <ul className="mb-4 space-y-2">{st.groups.map((g) => (
      <li key={g.id}>
        <button disabled={!picking} onClick={() => addTo(g)} className={`w-full rounded-xl bg-white p-3 text-left ring-1 ${picking ? "ring-2 ring-m3" : "ring-ink/10"} disabled:cursor-default disabled:opacity-100`}>
          <span className="flex items-center gap-2"><span className="flex -space-x-2">{g.ids.slice(0, 3).map((id, k) => <Balloon key={id} c={colors[(k + 2) % colors.length]} className="w-4" />)}</span>
            <b className="font-title">{g.name}</b><span className="text-xs text-ink/45">{g.ids.length}명{picking && " · 여기에 넣기"}</span></span></button>
        {!picking && <span className="mt-1 flex flex-wrap gap-1.5 px-1">{g.ids.map((id) => { const f = all.find((x) => x.id === id); return f && (
          <span key={id} className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-xs ring-1 ring-ink/10">{nameOf(f, st.aliases)}
            <button onClick={() => leave(g, id)} aria-label={`${nameOf(f, st.aliases)} 그룹에서 빼기`} className="compact text-ink/40">×</button></span>); })}</span>}
      </li>))}</ul>}

    {/* 묶기: 친구 고르기 → 새 그룹 이름 또는 위 그룹 누르기 */}
    {shown.length > 0 && (picking
      ? <div className="sticky top-0 z-10 mb-3 flex flex-wrap items-center gap-2 rounded-lg bg-ink p-2 text-sm text-paper">
          <span>{picking.length}명</span>
          <input className="!min-h-0 min-w-0 flex-1 !py-1 text-ink" maxLength={20} placeholder="새 그룹 이름 (예: 회사)" value={gname} onChange={(e) => setGname(e.target.value)} />
          <button onClick={makeGroup} disabled={!picking.length || !gname.trim()} className="rounded bg-m3 px-3 py-1 text-ink">묶기</button>
          <button onClick={() => setPicking(null)} className="px-1">취소</button>
          {st.groups.length > 0 && <span className="w-full text-xs text-paper/70">또는 위 그룹을 누르면 거기에 넣어요</span>}
        </div>
      : <button onClick={() => setPicking([])} className="mb-3 rounded-full border border-dashed border-ink/30 px-3 py-1 text-sm text-ink/60">친구 그룹으로 묶기</button>)}

    <ul className="space-y-2">{shown.map((f) => (
      <li key={f.id} className={`rounded-xl bg-white px-3 py-2 ring-1 ${picking?.includes(f.id) ? "ring-2 ring-brick" : "ring-ink/10"}`}>
        <div className="flex items-center gap-3">
          {picking ? <button onClick={() => toggle(f.id)} aria-pressed={picking.includes(f.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
              <Balloon c={color(f)} className="w-6 shrink-0" /><span className="min-w-0 flex-1">{nameOf(f, st.aliases)}</span>{picking.includes(f.id) && "✓"}</button>
            : <><Balloon c={color(f)} className="w-6 shrink-0" />
              <span className="min-w-0 flex-1">{nameOf(f, st.aliases)}
                <span className="block text-xs text-ink/50">{st.aliases[f.id] && `${f.name} · `}같이 간 곳 {f.times}곳{groupOf(f.id) && ` · ${groupOf(f.id)!.name}`}</span></span>
              <button onClick={() => { setWriting(writing === f.id ? null : f.id); setRenaming(null); }} className="compact shrink-0 text-xs text-ink/70 underline">쪽지</button>
              <button onClick={() => { setRenaming(renaming === f.id ? null : f.id); setAlias(st.aliases[f.id] ?? ""); setWriting(null); }} className="compact shrink-0 text-xs text-ink/55 underline">이름</button>
              <button onClick={() => hide(f.id, true)} className="compact shrink-0 text-xs text-ink/40 underline">숨기기</button></>}
        </div>
        {writing === f.id && <WriteLetter friendId={f.id} name={nameOf(f, st.aliases)} onClose={() => setWriting(null)} />}
        {renaming === f.id && <div className="mt-2 flex gap-2">
          <input autoFocus className="!min-h-0 min-w-0 flex-1 !py-1 text-sm" maxLength={20} placeholder={`내가 부를 이름 (비우면 ${f.name})`} value={alias}
            onChange={(e) => setAlias(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) saveAlias(f.id); }} />
          <button onClick={() => saveAlias(f.id)} className="shrink-0 rounded-lg bg-ink px-3 text-sm text-paper">저장</button></div>}
      </li>))}</ul>
    {!shown.length && <p className="py-4 text-center text-sm text-ink/40">아직 친구가 없어요. 같이 집이나 영수증에 입주하면 저절로 생겨요</p>}

    {nameOnly.length > 0 && <section className="mt-5">
      <p className="mb-1.5 text-xs text-ink/45">이름만 있는 이웃 · 아직 앱에 안 들어온 사람</p>
      <p className="flex flex-wrap gap-1.5">{nameOnly.map(([n, k]) => <span key={n} className="rounded-full bg-ink/5 px-2.5 py-1 text-sm text-ink/50">{n} <span className="text-xs">{k}</span></span>)}</p>
    </section>}
    {hidden.length > 0 && <details className="mt-4 text-sm text-ink/55"><summary className="cursor-pointer">숨긴 친구 {hidden.length}명</summary>
      <ul className="mt-1 space-y-1">{hidden.map((f) => <li key={f.id} className="flex justify-between">{nameOf(f, st.aliases)}<button onClick={() => hide(f.id, false)} className="underline">다시 보기</button></li>)}</ul></details>}
  </>);
}

// ── 3단계: 친구 미리 입주 (seat_friend, 0024) ──
// 친구 칩 목록(숨긴 친구 빼고, 내가 붙인 이름으로). 로그인 안 했거나 0023 전이면 빈 목록
export type Pal = { id: string; label: string };
export function usePals() {
  const [pals, setPals] = useState<Pal[]>([]);
  useEffect(() => {
    authClient().auth.getSession().then(({ data }) => {
      const m = (data.session?.user.user_metadata ?? {}) as Meta;
      if (!data.session) return;
      anonClient().rpc("my_friends").then(({ data: fs, error }) => {
        if (error || !Array.isArray(fs)) return;
        setPals((fs as Friend[]).filter((f) => !(m.hidden_friends ?? []).includes(f.id)).map((f) => ({ id: f.id, label: nameOf(f, m.aliases ?? {}) })));
      });
    });
  }, []);
  return pals;
}

// 만든 직후: 친구 칩으로 넣은 이름 칸에 그 친구를 입주시킨다 (첫 칸 = 나는 건너뜀). 실패는 조용히(친구가 링크로 들어오면 됨)
export async function seatPals(tripId: string, members: string[], picked: Record<string, string>) {
  const db = anonClient();
  await Promise.all(members.map((n, i) => (i > 0 && picked[n] ? db.rpc("seat_friend", { p_trip: tripId, p_slot: i, p_friend: picked[n] }) : null)));
}

// 만들기 화면의 친구 칩 줄: 누르면 그 이름이 입주 예정에 들어가고, 만든 뒤 그 칸에 친구가 미리 입주
export function PalChips({ names, onPick }: { names: string[]; onPick: (p: Pal) => void }) {
  const pals = usePals(); // 펼친 만들기 화면에서만 불러온다(동네·구멍가게를 열 때마다 X)
  const left = pals.filter((p) => !names.includes(p.label));
  if (!left.length) return null;
  return (<>
    <p className="mt-2 text-xs text-ink/45">친구 · 고르면 링크 없이 바로 들어와요</p>
    <div className="mt-1 flex flex-wrap gap-1.5">{left.map((p) => <button key={p.id} type="button" onClick={() => onPick(p)} className="compact rounded-full bg-white px-2.5 py-1 text-sm ring-1 ring-m3">＋ {p.label}</button>)}</div>
  </>);
}

// 이미 있는 집·영수증: 아직 아무도 안 들어온 이름 칸에 친구 연결 (내가 입주해 있을 때만 보인다)
export function LinkPals({ tripId, members, taken, onDone, className = "mt-4 rounded-xl bg-white/70 p-3 text-sm ring-1 ring-ink/10" }: { tripId: string; members: string[]; taken: number[]; onDone: () => void; className?: string }) {
  const pals = usePals();
  const [slot, setSlot] = useState<number | null>(null), [msg, setMsg] = useState("");
  const empty = members.map((n, i) => ({ n, i })).filter((x) => !taken.includes(x.i));
  if (!empty.length || !pals.length) return null;
  const link = async (p: Pal) => {
    const { error } = await anonClient().rpc("seat_friend", { p_trip: tripId, p_slot: slot, p_friend: p.id });
    setMsg(!error ? `${members[slot!]} = ${p.label} 연결했어요` : /already/.test(error.message) ? `${p.label}은(는) 이미 다른 이름으로 들어와 있어요` : error.code === "23505" ? "방금 누가 그 이름으로 들어왔어요" : error.message);
    setSlot(null); onDone();
  };
  return (
    <div className={className}>
      <p className="mb-2 text-ink/60">아직 안 들어온 이름 <span className="text-ink/40">· 친구를 연결하면 그 친구 마이페이지에 바로</span></p>
      <div className="flex flex-wrap gap-1.5">{empty.map(({ n, i }) => <button key={i} onClick={() => setSlot(slot === i ? null : i)} aria-pressed={slot === i}
        className={`compact rounded-full px-2.5 py-1 ring-1 ${slot === i ? "bg-ink text-paper ring-ink" : "ring-ink/15"}`}>{n}</button>)}</div>
      {slot !== null && <div className="mt-2 flex flex-wrap items-center gap-1.5"><span className="text-xs text-ink/55">{members[slot]} =</span>
        {pals.map((p) => <button key={p.id} onClick={() => link(p)} className="compact rounded-full bg-white px-2.5 py-1 ring-1 ring-m3">{p.label}</button>)}</div>}
      {msg && <p className="mt-2 text-xs text-ink/60">{msg}</p>}
    </div>);
}
