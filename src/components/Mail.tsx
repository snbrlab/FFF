"use client";
// 우편함 쪽지 (0026): 계정 → 계정. 지금은 호실 바꾸기 요청(swap_ask)·결과(swap_result). 편지·정산 요청 알림은 같은 표에 kind 만 늘린다.
// 마이페이지 우편함 판 · 집 맨 위(그 집으로 온 바꾸자는 쪽지) · 동네 입구 카드 깃발(안 읽은 수)
import { useCallback, useEffect, useState } from "react";
import { anonClient } from "@/lib/supabase";

export type Letter = { id: string; kind: "swap_ask" | "swap_result" | "letter" | "bill" | "guest" | "memo" | "reply" | "house"; trip_id: string | null; read: boolean; at: string;
  body: { trip?: string; from_slot?: number; to_slot?: number; from_name?: string; to_name?: string; answer?: boolean; text?: string; path?: string; memo?: string; from_friend?: string; receipt?: boolean } }; // bill·guest: 0027 · memo·reply·letter(쪽지): 0028 · house: 0030
const room = (s?: number) => `${301 + (s ?? 0)}호`;

// 내 쪽지. null = 아직 / 0026 전. uid 가 없으면(로그인 전) 안 부른다
export function useMail(uid: string | undefined) {
  const [mail, setMail] = useState<Letter[] | null>(null);
  const load = useCallback(() => { if (uid) anonClient().rpc("my_mail").then(({ data, error }) => { if (!error && Array.isArray(data)) setMail(data as Letter[]); }); }, [uid]);
  useEffect(() => { load(); const i = setInterval(() => !document.hidden && load(), 30000); return () => clearInterval(i); }, [load]);
  const unread = (mail ?? []).filter((l) => !l.read).length;
  return { mail, unread, reload: load };
}

// 바꾸자는 쪽지 답하기 → 결과 쪽지는 서버가 보낸다. 반환 = 안내 문구
export async function answerSwap(l: Letter, yes: boolean) {
  const { error } = await anonClient().rpc("answer_swap", { p_letter: l.id, p_yes: yes });
  if (!error) return yes ? `바꿨어요 · 이제 나는 ${room(l.body.from_slot)}` : "그대로 두기로 했어요";
  return /changed/.test(error.message) ? "그새 호실이 바뀌어서 못 바꿨어요" : /expired/.test(error.message) ? "지난 요청이에요" : error.message;
}

// 바꾸자는 쪽지 카드 (집 맨 위 · 우편함)
export function SwapAsk({ l, onDone }: { l: Letter; onDone: (msg: string) => void }) {
  const [busy, setBusy] = useState(false);
  const go = async (yes: boolean) => { setBusy(true); onDone(await answerSwap(l, yes)); setBusy(false); };
  return (
    <div className="rounded-2xl border-2 border-m3 bg-white p-3 text-sm">
      {l.body.trip && <p className="text-xs text-ink/50">{l.body.trip}</p>}
      <p><b>{l.body.from_name}</b>이(가) 호실을 바꾸자고 해요 · 나 {room(l.body.to_slot)} ↔ {l.body.from_name} {room(l.body.from_slot)}</p>
      <p className="mt-0.5 text-xs text-ink/50">이름·기록은 그대로, 호실 번호와 색만 바뀌어요</p>
      <div className="mt-2 flex justify-end gap-2">
        <button disabled={busy} onClick={() => go(false)} className="rounded-full px-3 py-1.5 text-ink/60 ring-1 ring-ink/15">괜찮아요</button>
        <button disabled={busy} onClick={() => go(true)} className="rounded-full bg-ink px-4 py-1.5 text-paper">바꾸기</button>
      </div>
    </div>);
}

// ── 우편함 판 (12-16 개편): 탭 [쪽지][딩동][청구서] · 종 아이콘(알림) · 딩동은 집별로 묶고 읽은 건 접기 · 쪽지는 친구별 대화 ──
type Sent = { id: string; at: string; read: boolean; body: Letter["body"] };
const md = (at: string) => `${+at.slice(5, 7)}.${+at.slice(8, 10)}`;
const dingLine = (l: Letter) => l.kind === "swap_result"
  ? (l.body.answer ? `${l.body.to_name}이(가) 호실을 바꿔 줬어요 · 이제 내가 ${room(l.body.to_slot)}` : `${l.body.to_name}이(가) 이번엔 호실을 그대로 두고 싶대요`)
  : l.kind === "swap_ask" ? `${l.body.from_name}의 호실 바꾸기 요청 · ${l.body.answer ? "바꿨어요" : "그대로 두기로 했어요"}`
  : l.kind === "bill" ? `${l.body.from_name}이(가) 정산을 요청했어요 · 보낼 돈 확인하기`
  : l.kind === "guest" ? `방명록 · ${l.body.from_name}: ${l.body.text ?? ""}`
  : l.kind === "memo" ? `사랑방 새 메모 · ${l.body.from_name}: ${l.body.text ?? ""}`
  : l.kind === "reply" ? `'${l.body.memo}' 메모에 인덱스 · ${l.body.from_name}: ${l.body.text ?? ""}`
  : l.kind === "house" ? `${l.body.from_name}이(가) ${l.body.receipt ? "영수증" : "집"}에 초대했어요!` : "";

// 딩동 탭: 답할 차례인 호실 바꾸기 요청 맨 위 → 안 읽은 것 집별 → "지난 딩동 n개" 접기. 보고 있으면 1.5초 뒤 읽음
function Dings({ mail, reload }: { mail: Letter[]; reload: () => void }) {
  const [msg, setMsg] = useState("");
  const dings = mail.filter((l) => l.kind !== "letter"), asks = dings.filter((l) => l.kind === "swap_ask" && !l.read);
  const unread = dings.filter((l) => !l.read && !(l.kind === "swap_ask")), old = dings.filter((l) => l.read);
  const readAll = useCallback(() => { const ids = unread.map((l) => l.id); if (ids.length) anonClient().rpc("read_mail", { p_ids: ids }).then(() => reload()); }, [unread, reload]);
  useEffect(() => { if (!unread.length) return; const t = setTimeout(readAll, 1500); return () => clearTimeout(t); }, [unread.length, readAll]);
  const byTrip = (ls: Letter[]) => [...new Set(ls.map((l) => l.body.trip ?? ""))].map((t) => ({ t, ls: ls.filter((l) => (l.body.trip ?? "") === t) }));
  const row = (l: Letter, fresh: boolean) => (
    <a key={l.id} href={l.body.path ?? (l.trip_id ? `/t/${l.trip_id}` : undefined)} className={`flex gap-2 rounded-lg px-2 py-1.5 text-sm ${fresh ? "bg-white ring-1 ring-ink/10" : "text-ink/55"}`}>
      {fresh && <i className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brick" />}<span className="min-w-0 flex-1">{dingLine(l)}</span><span className="shrink-0 text-xs text-ink/40">{md(l.at)}</span></a>);
  return (<>
    {msg && <p className="mb-2 text-xs text-ink/60">{msg}</p>}
    {asks.length > 0 && <div className="mb-3 space-y-2">{asks.map((l) => <SwapAsk key={l.id} l={l} onDone={(m) => { setMsg(m); reload(); }} />)}</div>}
    {unread.length > 0 ? <>
      <p className="mb-1 flex justify-end"><button onClick={readAll} className="compact text-xs text-ink/50 underline">모두 읽음</button></p>
      {byTrip(unread).map(({ t, ls }) => <section key={t} className="mb-3"><p className="mb-1 font-title text-sm text-ink/70">{t || "그 밖"}</p><div className="space-y-1">{ls.map((l) => row(l, true))}</div></section>)}
    </> : !asks.length && <p className="py-6 text-center text-sm text-ink/40">새 딩동이 없어요</p>}
    {old.length > 0 && <details className="mt-2"><summary className="cursor-pointer text-sm text-ink/50">지난 딩동 {old.length}개</summary>
      {byTrip(old).map(({ t, ls }) => <section key={t} className="mt-2"><p className="mb-0.5 text-xs text-ink/45">{t || "그 밖"}</p><div>{ls.map((l) => row(l, false))}</div></section>)}</details>}
  </>);
}

// 쪽지 탭: 친구별 대화 목록 → 누르면 말풍선 대화 + 맨 아래 답장 칸. [+ 새 쪽지] = 친구 골라 바로 대화로
function Letters({ mail, reload, names, pals }: { mail: Letter[]; reload: () => void; names: Record<string, string>; pals: { id: string; label: string }[] }) {
  const [sent, setSent] = useState<Sent[]>([]), [open, setOpen] = useState<string | null>(null), [text, setText] = useState(""), [picking, setPicking] = useState(false), [err, setErr] = useState("");
  const loadSent = useCallback(() => { anonClient().rpc("my_sent").then(({ data, error }) => { if (!error && Array.isArray(data)) setSent(data as Sent[]); }); }, []);
  useEffect(loadSent, [loadSent]);
  const got = mail.filter((l) => l.kind === "letter" && l.body.from_friend);
  const ids = [...new Set([...got.map((l) => l.body.from_friend!), ...sent.map((l) => l.body.from_friend!).filter(Boolean)])];
  const who = (id: string) => names[id] ?? got.find((l) => l.body.from_friend === id)?.body.from_name ?? "친구";
  const thread = (id: string) => [...got.filter((l) => l.body.from_friend === id).map((l) => ({ ...l, mine: false })), ...sent.filter((l) => l.body.from_friend === id).map((l) => ({ ...l, mine: true }))]
    .sort((a, b) => a.at.localeCompare(b.at));
  const threads = ids.map((id) => { const t = thread(id); return { id, last: t[t.length - 1], unread: got.filter((l) => l.body.from_friend === id && !l.read).length }; })
    .sort((a, b) => (b.last?.at ?? "").localeCompare(a.last?.at ?? ""));
  // 대화를 열면 받은 쪽지는 읽음
  useEffect(() => { if (!open) return; const u = got.filter((l) => l.body.from_friend === open && !l.read).map((l) => l.id); if (u.length) anonClient().rpc("read_mail", { p_ids: u }).then(() => reload()); }, [open, got, reload]);
  const send = async () => {
    const t = text.trim(); if (!t || !open) return;
    const { error } = await anonClient().rpc("send_letter", { p_friend: open, p_text: t });
    if (error) return setErr(error.message);
    setErr(""); setText(""); loadSent();
  };
  if (open) return (
    <div>
      <p className="mb-2 flex items-center gap-2"><button onClick={() => setOpen(null)} className="compact text-sm text-ink/55">← 목록</button><b className="flex-1 text-center">{who(open)}</b><span className="w-12" /></p>
      <ul className="max-h-[50dvh] space-y-2 overflow-y-auto rounded-xl bg-[#fffdf6] p-3 ring-1 ring-ink/10">{thread(open).map((m) => (
        <li key={m.id} className={`flex ${m.mine ? "justify-end" : ""}`}>
          <span className={`max-w-[80%] whitespace-pre-wrap break-words rounded-2xl px-3 py-1.5 text-sm ${m.mine ? "rounded-br-sm bg-ink text-paper" : "rounded-bl-sm bg-white ring-1 ring-ink/10"}`}>
            {m.body.text}<span className={`block text-right text-[10px] ${m.mine ? "text-paper/60" : "text-ink/40"}`}>{md(m.at)}</span></span>
        </li>))}
        {!thread(open).length && <li className="py-4 text-center text-sm text-ink/40">첫 쪽지를 보내 보세요</li>}</ul>
      <div className="mt-2 flex gap-2">
        <input autoFocus className="min-w-0 flex-1" maxLength={200} placeholder={`${who(open)}에게`} value={text} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) send(); }} />
        <button onClick={send} className="shrink-0 rounded-xl bg-ink px-4 text-paper">보내기</button></div>
      {err && <p className="mt-1 text-xs text-m0">{err}</p>}
    </div>);
  return (<>
    <p className="mb-2 flex justify-end"><button onClick={() => setPicking(!picking)} className="compact rounded-full px-3 py-1 text-sm ring-1 ring-ink/15">＋ 새 쪽지</button></p>
    {picking && <div className="mb-3 flex flex-wrap gap-1.5 rounded-xl bg-white p-2 ring-1 ring-ink/10">{pals.length ? pals.map((p) => <button key={p.id} onClick={() => { setOpen(p.id); setPicking(false); }} className="compact rounded-full px-2.5 py-1 text-sm ring-1 ring-m3">{p.label}</button>)
      : <span className="text-xs text-ink/45">아직 친구가 없어요</span>}</div>}
    {threads.length ? <ul className="space-y-1.5">{threads.map(({ id, last, unread }) => (
      <li key={id}><button onClick={() => setOpen(id)} className="flex w-full items-center gap-2 rounded-xl bg-white px-3 py-2 text-left text-sm ring-1 ring-ink/10">
        <span className="min-w-0 flex-1"><b>{who(id)}</b><span className="block truncate text-xs text-ink/55">{last && ("mine" in last && last.mine ? "나: " : "")}{last?.body.text}</span></span>
        {unread > 0 && <span className="shrink-0 rounded-full bg-brick px-1.5 text-xs leading-5 text-white">{unread}</span>}
        <span className="shrink-0 text-xs text-ink/40">{last && md(last.at)}</span></button></li>))}</ul>
      : <p className="py-6 text-center text-sm text-ink/40">아직 쪽지가 없어요</p>}
  </>);
}

// 우편함 판 전체. bills = 청구서(큰 카드, 그대로). bell = 알림 켜기 종(오른쪽 위)
export function Mailbox({ mail, reload, names, pals, bills, billCount, bell }: { mail: Letter[]; reload: () => void; names: Record<string, string>; pals: { id: string; label: string }[];
  bills: React.ReactNode; billCount: number; bell?: React.ReactNode }) {
  const nLetters = mail.filter((l) => l.kind === "letter" && !l.read).length, nDings = mail.filter((l) => l.kind !== "letter" && !l.read).length;
  const [tab, setTab] = useState<"letters" | "dings" | "bills">(nLetters ? "letters" : nDings ? "dings" : billCount ? "bills" : "letters");
  const t = (k: typeof tab, label: string, n: number) => (
    <button onClick={() => setTab(k)} aria-pressed={tab === k} className={`compact flex-1 rounded-full py-1.5 text-sm ${tab === k ? "bg-ink text-paper" : "text-ink/60"}`}>
      {label}{n > 0 && <span className={`ml-1 rounded-full px-1.5 text-xs ${tab === k ? "bg-paper/20" : "bg-brick text-white"}`}>{n}</span>}</button>);
  return (<>
    <div className="mb-3 flex items-center gap-2">
      <div className="flex flex-1 gap-1 rounded-full bg-white p-1 ring-1 ring-ink/10">{t("letters", "쪽지", nLetters)}{t("dings", "딩동", nDings)}{t("bills", "청구서", billCount)}</div>
      {bell}
    </div>
    {tab === "letters" ? <Letters mail={mail} reload={reload} names={names} pals={pals} /> : tab === "dings" ? <Dings mail={mail} reload={reload} /> : bills}
  </>);
}

// 친구에게 쪽지 쓰기 (친구 판에서): 한마디 200자
export function WriteLetter({ friendId, name, onClose }: { friendId: string; name: string; onClose: () => void }) {
  const [text, setText] = useState(""), [msg, setMsg] = useState("");
  const send = async () => {
    const t = text.trim(); if (!t) return;
    const { error } = await anonClient().rpc("send_letter", { p_friend: friendId, p_text: t });
    if (error) return setMsg(error.message);
    setMsg(`${name}에게 보냈어요`); setText(""); setTimeout(onClose, 1200);
  };
  return (
    <div className="mt-2">
      <div className="flex gap-2">
        <input autoFocus className="!min-h-0 min-w-0 flex-1 !py-1 text-sm" maxLength={200} placeholder={`${name}에게 쪽지`} value={text} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) send(); }} />
        <button onClick={send} className="shrink-0 rounded-lg bg-ink px-3 text-sm text-paper">보내기</button></div>
      {msg && <p className="mt-1 text-xs text-ink/60">{msg}</p>}
    </div>);
}

// 집 관리: 호실 바꾸기 (내 칸 ↔ 다른 칸). 상대가 입주해 있으면 쪽지로 물어보고, 비어 있으면 바로
export function SwapRooms({ tripId, members, mySlot, taken, onDone }: { tripId: string; members: string[]; mySlot: number; taken: number[]; onDone: () => void }) {
  const [pending, setPending] = useState<number | null | undefined>(undefined), [msg, setMsg] = useState("");
  const check = useCallback(() => { anonClient().rpc("my_swap_ask", { p_trip: tripId }).then(({ data, error }) => setPending(error ? undefined : (data as number | null))); }, [tripId]);
  useEffect(() => { check(); }, [check]);
  if (pending === undefined) return null; // 0026 전
  const ask = async (slot: number) => {
    if (!confirm(`${room(slot)} ${members[slot]}와(과) 호실을 바꿀까요? ${taken.includes(slot) ? `${members[slot]}에게 물어볼게요` : "(비어 있어서 바로 바뀌어요)"}\n이름·기록은 그대로, 호실 번호와 색만 바뀌어요`)) return;
    const { data, error } = await anonClient().rpc("request_swap", { p_trip: tripId, p_slot: slot });
    setMsg(error ? error.message : data === "done" ? "바꿨어요" : `${members[slot]}에게 물어봤어요 · 우편함으로 답이 와요`); check(); onDone();
  };
  const cancel = async () => { await anonClient().rpc("cancel_swap", { p_trip: tripId }); setMsg(""); check(); };
  return (
    <div className="rounded-xl bg-white p-3 text-sm text-ink shadow-sm ring-1 ring-ink/10">
      <p className="mb-2 text-ink/60">호실 바꾸기 <span className="text-ink/40">· 나는 {room(mySlot)} {members[mySlot]}</span></p>
      {pending != null
        ? <p className="flex items-center gap-2">{members[pending]}에게 물어보는 중<button onClick={cancel} className="compact text-xs underline">취소</button></p>
        : <div className="flex flex-wrap gap-1.5">{members.map((n, i) => i !== mySlot && <button key={i} onClick={() => ask(i)} className="compact rounded-full px-2.5 py-1 ring-1 ring-ink/15">{room(i)} {n}</button>)}</div>}
      {msg && <p className="mt-2 text-xs text-ink/60">{msg}</p>}
    </div>);
}
