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

// ── 창문 판 = 하늘 풍경 (12-16): 그룹 = 꾸불꾸불한 실을 리본으로 묶은 풍선 다발, 안 묶인 친구 = 풀밭에 꽂힌 낱개 풍선 ──
const hash = (t: string) => [...t].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 997, 7);
// 물결치는 실 (0~100 좌표, 끝으로 갈수록 덜 흔들림)
function wavy(x1: number, y1: number, x2: number, y2: number, seed: number) {
  const n = 4, dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1, px = -dy / len, py = dx / len;
  let d = `M${x1} ${y1}`;
  for (let k = 1; k <= n; k++) {
    const t0 = (k - 0.5) / n, t1 = k / n, amp = (k % 2 ? 1 : -1) * (1.6 + (seed % 3) * 0.5) * (1 - t1 * 0.6);
    d += ` Q${x1 + dx * t0 + px * amp} ${y1 + dy * t0 + py * amp} ${x1 + dx * t1} ${y1 + dy * t1}`;
  }
  return d;
}
const Ribbon = () => (
  <svg viewBox="0 0 40 34" className="w-10 drop-shadow-sm" aria-hidden>
    <path d="M20 12 C10 2 2 6 4 13 C6 19 14 17 20 12Z M20 12 C30 2 38 6 36 13 C34 19 26 17 20 12Z" fill="#c2412f" stroke="#7d2a1d" strokeWidth="1" />
    <path d="M18 13 Q14 22 11 32 L15 30 L17 33 Q19 22 20 14Z M22 13 Q26 22 29 32 L25 30 L23 33 Q21 22 20 14Z" fill="#c2412f" stroke="#7d2a1d" strokeWidth=".9" />
    <ellipse cx="20" cy="12.5" rx="3.6" ry="3.2" fill="#9b3424" stroke="#7d2a1d" strokeWidth=".8" />
  </svg>);
// 풍선 하나 (이름표 · 새 쪽지 빨간 점 · 고르기 표시). stem = 아래로 실을 직접 그림(낱개)
function SkyBalloon({ name, c, tilt = 0, stem = false, flag, on, picked, onTap }: { name: string; c: string; tilt?: number; stem?: boolean; flag?: boolean; on?: boolean; picked?: boolean; onTap: () => void }) {
  return (
    <button onClick={onTap} aria-pressed={on || picked} aria-label={name} className="relative flex w-16 flex-col items-center">
      <svg viewBox={stem ? "0 0 30 50" : "0 0 30 33"} className={`w-12 transition ${on ? "-translate-y-1" : ""}`} style={{ rotate: `${tilt}deg` }} aria-hidden>
        <ellipse cx="15" cy="15" rx="12" ry="14" fill={c} stroke={picked ? "#c05f58" : "var(--color-ink)"} strokeWidth={picked ? 2.4 : 1.2} />
        <ellipse cx="10" cy="9" rx="3" ry="4.5" fill="#fff" opacity=".5" /><path d="M13 29h4l-2 3z" fill={c} />
        {stem && <path d="M15 32 Q12 40 16 50" fill="none" stroke="var(--color-ink)" strokeWidth=".9" opacity=".6" />}
      </svg>
      <span className={`${stem ? "-mt-3" : "mt-0.5"} relative z-10 max-w-full truncate rounded-sm px-1.5 text-xs shadow ring-1 ${on ? "bg-ink text-paper ring-ink" : "bg-[#fffdf6] ring-ink/15"}`}>{picked && "✓ "}{name}</span>
      {flag && <span className="absolute right-1 top-0 h-3 w-3 rounded-full bg-brick ring-2 ring-white" aria-label="새 쪽지" />}
    </button>);
}
// 다발 하나: 풍선은 이름 따라 조금씩 흐트러지게 뭉치고(이웃끼리 높이 엇갈림), 실은 리본으로 모인다. 리본을 누르면(고르는 중) 이 다발에 넣기
function Bunch({ g, fs, half, color, nameOf: nm, flags, sel, picking, onTap, onRibbon }: { g: Group; fs: Friend[]; half: boolean; color: (f: Friend) => string; nameOf: (f: Friend) => string;
  flags: Set<string>; sel: string | null; picking: string[] | null; onTap: (f: Friend) => void; onRibbon: () => void }) {
  const n = fs.length, gap = half ? Math.min(28, 90 / n) : Math.min(15, 60 / n);
  const pos = fs.map((f, i) => { const d = i - (n - 1) / 2, h = hash(f.id); return { x: 50 + d * gap + ((h % 5) - 2), y: 6 + (i % 2) * 15 + Math.abs(d) * 3 + (h % 4) * 1.5, r: ((h % 9) - 4) * 2.2 }; });
  const knot = { x: 50 + ((hash(g.id) % 5) - 2), y: 82 };
  return (
    <div className={`relative h-60 ${half ? "" : "col-span-2"}`}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden>
        {pos.map((p, i) => <path key={i} d={wavy(p.x, p.y + 30.5, knot.x, knot.y, hash(fs[i].id))} fill="none" stroke="#3e3b2f" strokeWidth=".5" opacity=".65" vectorEffect="non-scaling-stroke" />)}
      </svg>
      {fs.map((f, i) => (
        <div key={f.id} className="absolute -translate-x-1/2" style={{ left: `${pos[i].x}%`, top: `${pos[i].y}%`, zIndex: sel === f.id ? 5 : undefined }}>
          <SkyBalloon name={nm(f)} c={color(f)} tilt={pos[i].r} flag={flags.has(f.id)} on={sel === f.id} picked={picking?.includes(f.id)} onTap={() => onTap(f)} />
        </div>))}
      <button onClick={() => picking && onRibbon()} className={`absolute flex -translate-x-1/2 flex-col items-center ${picking ? "" : "cursor-default"}`} style={{ left: `${knot.x}%`, top: `${knot.y - 6}%` }} aria-label={`${g.name} 다발${picking ? "에 넣기" : ""}`}>
        <Ribbon />
        <span className={`-mt-1 rotate-[-4deg] rounded-sm px-2 py-0.5 font-title text-sm shadow ring-1 ${picking ? "bg-m3 ring-ink/30" : "bg-[#fffdf6] ring-ink/15"}`}>{g.name} <span className="text-xs text-ink/45">{n}명</span></span>
      </button>
    </div>);
}

// 창문 판 내용: 하늘(다발·낱개 풍선) + 고른 친구 메뉴 · 이름만 있는 이웃 · 숨긴 친구. flags = 새 쪽지를 보낸 친구 id
export function FriendsPane({ st, colors, names, flags = new Set() }: { st: FriendsState; colors: string[]; names: [string, number][]; flags?: Set<string> }) {
  const [picking, setPicking] = useState<string[] | null>(null), [gname, setGname] = useState("");
  const [sel, setSel] = useState<string | null>(null), [mode, setMode] = useState<"letter" | "name" | null>(null), [alias, setAlias] = useState("");
  const all = st.friends ?? [];
  const shown = all.filter((f) => !st.hidden_friends.includes(f.id)), hidden = all.filter((f) => st.hidden_friends.includes(f.id));
  const groupOf = (id: string) => st.groups.find((g) => g.ids.includes(id));
  const color = (f: Friend) => colors[(all.indexOf(f) + 1) % colors.length];
  const nm = (f: Friend) => nameOf(f, st.aliases);
  const friendNames = new Set(all.map((f) => f.name));
  const nameOnly = names.filter(([n]) => !friendNames.has(n));
  const bunches = st.groups.map((g) => ({ g, fs: g.ids.map((id) => shown.find((f) => f.id === id)).filter((f): f is Friend => !!f) })).filter((b) => b.fs.length);
  const singles = shown.filter((f) => !groupOf(f.id));
  const cur = shown.find((f) => f.id === sel);

  const tap = (f: Friend) => {
    if (picking) return setPicking(picking.includes(f.id) ? picking.filter((x) => x !== f.id) : [...picking, f.id]);
    setSel(sel === f.id ? null : f.id); setMode(null);
  };
  // 그룹은 한 친구 한 곳: 새로 넣으면 다른 그룹에서 빠진다
  const without = (gs: Group[], ids: string[]) => gs.map((g) => ({ ...g, ids: g.ids.filter((x) => !ids.includes(x)) }));
  const makeGroup = () => {
    const n = gname.trim(); if (!n || !picking?.length) return;
    st.save({ groups: [...without(st.groups, picking), { id: crypto.getRandomValues(new Uint32Array(1))[0].toString(36), name: n, ids: picking }].filter((g) => g.ids.length) });
    setPicking(null); setGname("");
  };
  const addTo = (g: Group) => { if (!picking?.length) return; st.save({ groups: without(st.groups, picking).map((x) => (x.id === g.id ? { ...x, ids: [...x.ids, ...picking] } : x)).filter((x) => x.ids.length) }); setPicking(null); };
  const leave = (id: string) => st.save({ groups: without(st.groups, [id]).filter((x) => x.ids.length) });
  const saveAlias = (id: string) => { const a = { ...st.aliases }; if (alias.trim()) a[id] = alias.trim().slice(0, 20); else delete a[id]; st.save({ aliases: a }); setMode(null); };
  const hide = (id: string, on: boolean) => { st.save({ hidden_friends: on ? [...st.hidden_friends, id] : st.hidden_friends.filter((x) => x !== id) }); if (on) setSel(null); };

  return (<>
    <p className="mb-3 text-xs text-ink/50">같은 집이나 영수증에 같이 입주한 친구들이에요. 그룹·이름은 나만 보여요</p>

    {/* 묶기: 풍선 고르기 → 새 그룹 이름, 또는 다발의 리본 누르기 */}
    {shown.length > 0 && (picking
      ? <div className="sticky top-0 z-20 mb-3 flex flex-wrap items-center gap-2 rounded-lg bg-ink p-2 text-sm text-paper">
          <span>{picking.length}명</span>
          <input className="!min-h-0 min-w-0 flex-1 !py-1 text-ink" maxLength={20} placeholder="새 그룹 이름 (예: 회사)" value={gname} onChange={(e) => setGname(e.target.value)} />
          <button onClick={makeGroup} disabled={!picking.length || !gname.trim()} className="rounded bg-m3 px-3 py-1 text-ink">묶기</button>
          <button onClick={() => setPicking(null)} className="px-1">취소</button>
          <span className="w-full text-xs text-paper/70">풍선을 골라요{bunches.length > 0 && " · 다발의 리본을 누르면 거기에 넣어요"}</span>
        </div>
      : <button onClick={() => { setPicking([]); setSel(null); }} className="mb-3 rounded-full border border-dashed border-ink/30 px-3 py-1 text-sm text-ink/60">친구 그룹으로 묶기</button>)}

    {shown.length > 0 ? (
      <div className="overflow-hidden rounded-2xl" style={{ background: "linear-gradient(#cfe3ea, #e9f2ee)" }}>
        {/* 다발: 3명 이하는 반쪽 폭(한 줄에 둘), 4명 이상은 한 줄 통째로 */}
        {bunches.length > 0 && <div className="grid grid-cols-2 px-2 pt-2">{bunches.map(({ g, fs }) => (
          <Bunch key={g.id} g={g} fs={fs} half={fs.length <= 3} color={color} nameOf={nm} flags={flags} sel={sel} picking={picking} onTap={tap} onRibbon={() => addTo(g)} />))}</div>}
        {/* 풀밭: 안 묶인 친구 */}
        {singles.length > 0 && <div className="bg-[#b8cf9c] px-2 pb-3 pt-2">
          {bunches.length > 0 && <p className="mb-1 px-1 text-xs text-ink/55">안 묶인 친구</p>}
          <div className="grid grid-cols-4 gap-y-2 justify-items-center">{singles.map((f) => (
            <SkyBalloon key={f.id} name={nm(f)} c={color(f)} stem tilt={((hash(f.id) % 7) - 3) * 2} flag={flags.has(f.id)} on={sel === f.id} picked={picking?.includes(f.id)} onTap={() => tap(f)} />))}</div>
        </div>}
      </div>
    ) : <p className="py-4 text-center text-sm text-ink/40">아직 친구가 없어요. 같이 집이나 영수증에 입주하면 저절로 생겨요</p>}

    {/* 고른 친구: 쪽지 · 이름 · 숨기기 · 다발에서 빼기 */}
    {cur && !picking && <div className="mt-3 rounded-xl bg-white p-3 text-sm ring-1 ring-ink/10">
      <p><b>{nm(cur)}</b> <span className="text-xs text-ink/50">{st.aliases[cur.id] && `${cur.name} · `}같이 간 곳 {cur.times}곳{groupOf(cur.id) && ` · ${groupOf(cur.id)!.name}`}</span></p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        <button onClick={() => setMode(mode === "letter" ? null : "letter")} className="rounded-full bg-ink px-3 py-1 text-paper">쪽지 쓰기</button>
        <button onClick={() => { setMode(mode === "name" ? null : "name"); setAlias(st.aliases[cur.id] ?? ""); }} className="rounded-full px-3 py-1 ring-1 ring-ink/15">이름</button>
        {groupOf(cur.id) && <button onClick={() => leave(cur.id)} className="rounded-full px-3 py-1 ring-1 ring-ink/15">다발에서 빼기</button>}
        <button onClick={() => hide(cur.id, true)} className="rounded-full px-3 py-1 text-ink/50 ring-1 ring-ink/15">숨기기</button>
      </div>
      {mode === "letter" && <WriteLetter friendId={cur.id} name={nm(cur)} onClose={() => setMode(null)} />}
      {mode === "name" && <div className="mt-2 flex gap-2">
        <input autoFocus className="!min-h-0 min-w-0 flex-1 !py-1 text-sm" maxLength={20} placeholder={`내가 부를 이름 (비우면 ${cur.name})`} value={alias}
          onChange={(e) => setAlias(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) saveAlias(cur.id); }} />
        <button onClick={() => saveAlias(cur.id)} className="shrink-0 rounded-lg bg-ink px-3 text-sm text-paper">저장</button></div>}
    </div>}

    {nameOnly.length > 0 && <section className="mt-5">
      <p className="mb-1.5 text-xs text-ink/45">이름만 있는 이웃 · 아직 앱에 안 들어온 사람</p>
      <p className="flex flex-wrap gap-1.5">{nameOnly.map(([n, k]) => <span key={n} className="rounded-full bg-ink/5 px-2.5 py-1 text-sm text-ink/50">{n} <span className="text-xs">{k}</span></span>)}</p>
    </section>}
    {hidden.length > 0 && <details className="mt-4 text-sm text-ink/55"><summary className="cursor-pointer">숨긴 친구 {hidden.length}명</summary>
      <ul className="mt-1 space-y-1">{hidden.map((f) => <li key={f.id} className="flex justify-between">{nm(f)}<button onClick={() => hide(f.id, false)} className="underline">다시 보기</button></li>)}</ul></details>}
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
