"use client";
// 우편함 쪽지 (0026): 계정 → 계정. 지금은 호실 바꾸기 요청(swap_ask)·결과(swap_result). 편지·정산 요청 알림은 같은 표에 kind 만 늘린다.
// 마이페이지 우편함 판 · 집 맨 위(그 집으로 온 바꾸자는 쪽지) · 동네 입구 카드 깃발(안 읽은 수)
import { useCallback, useEffect, useState } from "react";
import { anonClient } from "@/lib/supabase";

export type Letter = { id: string; kind: "swap_ask" | "swap_result" | "letter" | "bill" | "guest" | "memo" | "reply"; trip_id: string | null; read: boolean; at: string;
  body: { trip?: string; from_slot?: number; to_slot?: number; from_name?: string; to_name?: string; answer?: boolean; text?: string; path?: string; memo?: string; from_friend?: string } }; // bill·guest: 0027 · memo·reply·letter(쪽지): 0028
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

// 우편함 판: 딩동(앱이 알려 주는 것) · 쪽지(친구가 보낸 글, 답장·지우기). 열면 답할 필요 없는 건 읽음으로
// names: 친구 id → 내가 붙인 이름(없으면 보낸 사람 호실 이름)
export function MailList({ mail, reload, names = {} }: { mail: Letter[]; reload: () => void; names?: Record<string, string> }) {
  const [msg, setMsg] = useState(""), [replying, setReplying] = useState<string | null>(null), [text, setText] = useState("");
  useEffect(() => {
    const ids = mail.filter((l) => !l.read && l.kind !== "swap_ask").map((l) => l.id);
    if (ids.length) anonClient().rpc("read_mail", { p_ids: ids }).then(() => reload());
  }, [mail, reload]);
  const dings = mail.filter((l) => l.kind !== "letter"), letters = mail.filter((l) => l.kind === "letter");
  const who = (l: Letter) => (l.body.from_friend && names[l.body.from_friend]) || l.body.from_name || "친구";
  const line = (l: Letter) => l.kind === "swap_result"
    ? (l.body.answer ? `${l.body.to_name}이(가) 호실을 바꿔 줬어요 · 이제 내가 ${room(l.body.to_slot)}` : `${l.body.to_name}이(가) 이번엔 호실을 그대로 두고 싶대요`)
    : l.kind === "swap_ask" ? `${l.body.from_name}의 호실 바꾸기 요청 · ${l.body.answer ? "바꿨어요" : "그대로 두기로 했어요"}`
    : l.kind === "bill" ? `${l.body.from_name}이(가) 정산을 요청했어요 · 보낼 돈 확인하기`
    : l.kind === "guest" ? `방명록 · ${l.body.from_name}: ${l.body.text ?? ""}`
    : l.kind === "memo" ? `사랑방 새 메모 · ${l.body.from_name}: ${l.body.text ?? ""}`
    : l.kind === "reply" ? `'${l.body.memo}' 메모에 인덱스 · ${l.body.from_name}: ${l.body.text ?? ""}` : "";
  const del = async (l: Letter) => { await anonClient().rpc("delete_letter", { p_id: l.id }); reload(); };
  const send = async (l: Letter) => {
    const t = text.trim(); if (!t || !l.body.from_friend) return;
    const { error } = await anonClient().rpc("send_letter", { p_friend: l.body.from_friend, p_text: t });
    setMsg(error ? error.message : `${who(l)}에게 답장을 보냈어요`); if (!error) { setReplying(null); setText(""); }
  };
  const when = (at: string) => `${+at.slice(5, 7)}.${+at.slice(8, 10)}`;
  return (<>
    {msg && <p className="mb-2 text-xs text-ink/60">{msg}</p>}
    {letters.length > 0 && <section className="mb-5">
      <h3 className="mb-2 font-title text-lg">쪽지</h3>
      <ul className="space-y-2">{letters.map((l) => (
        <li key={l.id} className="rounded-xl bg-[#fffdf6] px-3 py-2 text-sm shadow-sm ring-1 ring-ink/10">
          <p className="whitespace-pre-wrap break-words">{l.body.text}</p>
          <p className="mt-1 flex items-center gap-3 text-xs text-ink/50"><span className="flex-1">— {who(l)} · {when(l.at)}</span>
            {l.body.from_friend && <button onClick={() => { setReplying(replying === l.id ? null : l.id); setText(""); }} className="compact underline">답장</button>}
            <button onClick={() => del(l)} className="compact underline">지우기</button></p>
          {replying === l.id && <div className="mt-2 flex gap-2">
            <input autoFocus className="!min-h-0 min-w-0 flex-1 !py-1" maxLength={200} placeholder={`${who(l)}에게`} value={text} onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) send(l); }} />
            <button onClick={() => send(l)} className="shrink-0 rounded-lg bg-ink px-3 text-paper">보내기</button></div>}
        </li>))}</ul>
    </section>}
    {dings.length > 0 && <section className="mb-5">
      <h3 className="mb-2 font-title text-lg">딩동</h3>
      <ul className="space-y-2">{dings.map((l) => (
        <li key={l.id}>{l.kind === "swap_ask" && !l.read
          ? <SwapAsk l={l} onDone={(m) => { setMsg(m); reload(); }} />
          : <a href={l.body.path ?? (l.trip_id ? `/t/${l.trip_id}` : undefined)} className={`block rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-ink/10 ${l.read ? "text-ink/55" : ""}`}>
              {!l.read && <i className="mr-1.5 inline-block h-2 w-2 rounded-full bg-brick align-middle" />}{line(l)}
              <span className="block text-xs text-ink/40">{l.body.trip} · {when(l.at)}</span></a>}
        </li>))}</ul>
    </section>}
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
