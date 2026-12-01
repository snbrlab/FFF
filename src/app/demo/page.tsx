"use client";
// 데모: Supabase/카카오 없이 메모리 상태만. 실제 앱(/t/[id])과 별개. 새로고침하면 초기화.
// 컨셉: 3층 건물. 1F 일정 · 2F 가계부 · 3F 입주민(호실별 기록). 멤버 = 301~304호.
import { useState, type ReactNode } from "react";
import { settle } from "@/lib/settle";
import { Who, unitOf } from "@/lib/who";
import House, { type FloorDef, type FloorKey } from "@/components/House";
import { Doors, LogBook, LogRow, type Kind } from "@/components/Residents";
import { MemoBoard, type Note } from "@/components/Lounge";
import type { Here } from "@/lib/presence";

type P = { id: number; day: number; name: string; addr: string; x: number; y: number; time: string; memo: string; by: string };
type E = { id: number; title: string; amount: number; paid: string; split: string[]; cat: string; by: string };
type H = { id: number; who: string; kind: Kind; text: string; at: string; undo?: () => void };
const M = ["나", "민수", "지은", "철수"];
const won = (n: number) => n.toLocaleString("ko-KR") + "원";
const now = () => new Date().toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" });

const P0: P[] = [
  { id: 1, day: 1, name: "강릉역", addr: "강원 강릉시 용지로 176", x: 20, y: 60, time: "10:00", memo: "KTX 도착", by: "나" },
  { id: 2, day: 1, name: "초당순두부마을", addr: "강원 강릉시 초당순두부길", x: 45, y: 35, time: "11:30", memo: "점심, 웨이팅 있음", by: "민수" },
  { id: 3, day: 1, name: "안목해변 카페거리", addr: "강원 강릉시 창해로14번길", x: 75, y: 50, time: "14:00", memo: "", by: "지은" },
  { id: 4, day: 2, name: "경포대", addr: "강원 강릉시 경포로 365", x: 40, y: 30, time: "09:30", memo: "산책", by: "나" },
  { id: 5, day: 2, name: "주문진 수산시장", addr: "강원 강릉시 주문진읍", x: 62, y: 12, time: "12:00", memo: "회 먹기", by: "철수" },
];
const E0: E[] = [
  { id: 1, title: "KTX 왕복", amount: 110000, paid: "나", split: M, cat: "교통", by: "나" },
  { id: 2, title: "순두부 점심", amount: 52000, paid: "민수", split: M, cat: "식비", by: "민수" },
  { id: 3, title: "카페", amount: 27500, paid: "지은", split: ["나", "지은", "철수"], cat: "식비", by: "지은" },
];
const MEMO0: Note[] = [
  { id: 1, text: "숙소 체크인 15시! 짐은 먼저 맡기자", by: "민수", pinned: true, at: "어제 20:15" },
  { id: 2, text: "초당순두부 웨이팅 길면 → 순두부젤라또 먼저", by: "지은", pinned: false, at: "어제 20:32" },
  { id: 3, text: "나는 해산물 못 먹어요 ㅠ 2일차 점심 메뉴 같이 정해요", by: "철수", pinned: false, at: "오늘" },
];
const H0: H[] = [
  { id: -4, who: "철수", kind: "신축", text: "장소 '주문진 수산시장' 추가", at: "어제 22:41" },
  { id: -3, who: "지은", kind: "신축", text: "장소 '안목해변 카페거리' 추가", at: "어제 22:30" },
  { id: -2, who: "민수", kind: "보수", text: "장소 '초당순두부마을' 메모 수정 (없음 → 점심, 웨이팅 있음)", at: "어제 21:58" },
  { id: -1, who: "나", kind: "신축", text: "장소 '강릉역' 추가", at: "어제 21:40" },
];

export default function Demo() {
  const [me, setMe] = useState("나");
  const [day, setDay] = useState(1);
  const [sel, setSel] = useState<number | null>(null);
  const [ps, setPs] = useState(P0);
  const [es, setEs] = useState(E0);
  const [hs, setHs] = useState<H[]>(H0);
  const [memos, setMemos] = useState(MEMO0);
  const [f, setF] = useState({ title: "", amount: "", paid: "나" });
  const log = (kind: Kind, text: string, undo: () => void) =>
    setHs((h) => [{ id: Date.now() + Math.random(), who: me, kind, text, at: now(), undo }, ...h]);

  const editP = (p: P, k: "time" | "memo", v: string) => {
    if (v === p[k]) return;
    const old = p[k];
    setPs((a) => a.map((x) => (x.id === p.id ? { ...x, [k]: v, by: me } : x)));
    log("보수", `장소 '${p.name}' ${k === "time" ? "시간" : "메모"} 수정 (${old || "없음"} → ${v || "없음"})`,
      () => setPs((a) => a.map((x) => (x.id === p.id ? { ...x, [k]: old } : x))));
  };
  const delP = (p: P) => { setPs((a) => a.filter((x) => x.id !== p.id)); log("철거", `장소 '${p.name}' 삭제`, () => setPs((a) => [...a, p].sort((u, v) => u.id - v.id))); };
  const addE = () => {
    const amount = Number(f.amount); if (!f.title || !amount) return;
    const e: E = { id: Date.now(), title: f.title, amount, paid: f.paid, split: M, cat: "기타", by: me };
    setEs((a) => [e, ...a]); setF({ ...f, title: "", amount: "" });
    log("신축", `지출 '${e.title}' ${won(amount)} 추가`, () => setEs((a) => a.filter((x) => x.id !== e.id)));
  };
  const delE = (e: E) => { setEs((a) => a.filter((x) => x.id !== e.id)); log("철거", `지출 '${e.title}' 삭제`, () => setEs((a) => [e, ...a])); };

  const post = (text: string) => {
    const m: Note = { id: Date.now(), text, by: me, pinned: false, at: now() };
    setMemos((a) => [m, ...a]);
    log("신축", `사랑방 메모 '${text.slice(0, 20)}' 게시`, () => setMemos((a) => a.filter((x) => x.id !== m.id)));
    return true;
  };
  const unpost = (m: Note) => { setMemos((a) => a.filter((x) => x.id !== m.id)); log("철거", `사랑방 메모 '${m.text.slice(0, 20)}' 삭제`, () => setMemos((a) => [m, ...a])); };
  const pin = (m: Note) => setMemos((a) => a.map((x) => (x.id === m.id ? { ...x, pinned: !x.pinned } : x)));

  const list = ps.filter((p) => p.day === day);
  const total = es.reduce((a, e) => a + e.amount, 0);
  const card = "rounded-2xl bg-white shadow-sm ring-1 ring-ink/5";

  // 데모용 문 상태: 나는 집에 있고, 지은은 방금 나감
  const here = (m: string): Here => m === me ? { open: 2, note: "지금 집에 있어요" } : m === "지은" ? { open: 1, note: "4분 전에 나감" } : { open: 0, note: "" };
  const body: Record<FloorKey, ReactNode> = {
    "4F": <MemoBoard notes={memos} members={M} onPost={post} onPin={pin} onRemove={unpost} />,
      "1F": (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2">
          <div className="space-y-3">
            <div className="flex gap-1">{[1, 2].map((d) => <button key={d} onClick={() => setDay(d)}
              className={`rounded-full px-4 py-1.5 text-sm ${d === day ? "bg-ink text-paper" : "bg-ink/10"}`}>{d}일차</button>)}</div>
            <div className="flex gap-2"><input className="min-w-0 flex-1" placeholder="장소 검색 (실제 앱에서는 카카오 검색)" disabled /><button disabled className="rounded-lg bg-ink px-3 text-white">검색</button></div>
            <ol className="space-y-2">{list.map((p, i) => (
              <li key={p.id} className={`${card} p-3`}>
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-ink text-xs text-white">{i + 1}</span>
                  <button onClick={() => setSel(p.id)} className="flex-1 !justify-start text-left"><b>{p.name}</b></button><button onClick={() => delP(p)} className="px-2 text-m0" aria-label="철거">✕</button></div>
                <p className="ml-8 text-xs text-ink/55">{p.addr}</p>
                <div className="ml-8 mt-2 flex gap-2">
                  <input type="time" className="w-36 shrink-0" defaultValue={p.time} key={p.time} onBlur={(e) => editP(p, "time", e.target.value)} />
                  <input className="min-w-0 flex-1" placeholder="메모" defaultValue={p.memo} key={p.memo} onBlur={(e) => editP(p, "memo", e.target.value)} /></div>
                <div className="ml-8 mt-1 flex justify-between text-xs text-ink/40"><span>마지막 보수 <Who name={p.by} members={M} /></span><span className="text-brick underline">카카오맵 길찾기</span></div>
              </li>))}</ol>
          </div>
          <svg viewBox="0 0 100 80" preserveAspectRatio="xMidYMid slice" className="order-first h-56 w-full rounded-2xl md:order-none md:h-full md:min-h-96" role="img" aria-label="데모 지도">
            <path d="M0 0H100V80H0Z" fill="#efe3d6" /><path d="M85 0Q70 40 100 80V0Z" fill="#c9d3df" />
            <polyline fill="none" stroke="#c05f58" strokeWidth="0.8" strokeOpacity="0.8" points={list.map((p) => `${p.x},${p.y}`).join(" ")} />
            {list.map((p, i) => <g key={p.id}><circle cx={p.x} cy={p.y} r={sel === p.id ? 4.8 : 3.2} fill={sel === p.id ? "#c05f58" : "#3e3b2f"} stroke="#fff" strokeWidth="0.6" />
              <text x={p.x} y={p.y + 1.2} fontSize="3.4" fill="#fff" textAnchor="middle">{i + 1}</text>
              <text x={p.x} y={p.y - 4.5} fontSize="3" textAnchor="middle" fill="#333">{p.name}</text></g>)}
            <text x="3" y="77" fontSize="3" fill="#78716c">데모용 가짜 지도 (실제는 카카오맵)</text>
          </svg>
        </div>),

      "2F": (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2">
          <div className="space-y-3">
            <div className={`${card} space-y-1 p-3 text-sm`}>
              <p>총 지출 <b>{won(total)}</b> · 1인당 평균 <b>{won(Math.round(total / 4))}</b></p>
              {settle(es.map((e) => ({ amount: e.amount, paid_by: e.paid, split_among: e.split })), M).map((t, i) =>
                <p key={i}><Who name={t.from} members={M} /> → <Who name={t.to} members={M} /> <span className="text-brick">{won(t.amount)}</span></p>)}</div>
            <div className={`${card} flex flex-wrap gap-2 p-3`}>
              <input className="min-w-0 basis-full sm:basis-0 sm:flex-1" placeholder="항목" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
              <input className="min-w-0 flex-1 sm:w-24 sm:flex-none" placeholder="금액" inputMode="numeric" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value.replace(/\D/g, "") })} />
              <select value={f.paid} onChange={(e) => setF({ ...f, paid: e.target.value })}>{M.map((m) => <option key={m}>{m}</option>)}</select>
              <button onClick={addE} className="rounded-lg bg-ink px-3 text-white">추가</button></div>
          </div>
          <ul className="space-y-2">{es.map((e) => (
            <li key={e.id} className={`${card} p-3 text-sm`}>
              <div className="flex"><b className="flex-1">{e.title}</b><b>{won(e.amount)}</b></div>
              <p className="text-xs text-ink/55"><Who name={e.paid} members={M} /> 결제 · {e.split.length === 4 ? "전원" : e.split.join(", ")} · {e.cat}</p>
              <div className="flex justify-between text-xs text-ink/40"><span><Who name={e.by} members={M} /></span><button onClick={() => delE(e)} className="text-m0 underline">철거</button></div></li>))}</ul>
        </div>),

      "3F": (
        <div className="space-y-5">
          <Doors members={M} me={me} kinds={hs} here={here} />
          <section>
            <LogBook count={hs.length}>
              {hs.map((h) => <LogRow key={h.id} who={h.who} members={M} kind={h.kind} text={h.text} at={h.at}
                onUndo={h.undo && (() => { h.undo!(); setHs((a) => a.filter((x) => x.id !== h.id)); })} />)}</LogBook>
          </section>
        </div>),
  };

  const floors: FloorDef[] = [
    { k: "4F", name: "사랑방", summary: `메모 ${memos.length}장`, body: body["4F"] },
    { k: "3F", name: "입주민", summary: `입주민 4명 · 기록 ${hs.length}건`, body: body["3F"] },
    { k: "2F", name: "가계부", summary: `총 ${won(total)}`, body: body["2F"] },
    { k: "1F", name: "일정", summary: `${ps.length}곳 · 2일`, body: body["1F"] },
  ];

  return (
    <House title="강릉 1박 2일" subtitle="12.6 ~ 12.7" floors={floors} members={M} me={me} here={here} mat="D-6" top={<>
      <div className="mb-2 flex items-center justify-end gap-2 text-xs text-ink/60">
        <label>로그인한 입주민{" "}
          <select value={me} onChange={(e) => setMe(e.target.value)}>{M.map((m) => <option key={m} value={m}>{unitOf(m, M)}호 {m}</option>)}</select></label>
      </div>
      <p className="mb-3 text-xs text-ink/55">데모 화면 — 저장되지 않아요. 층 머리를 눌러 접고 펴세요. 1F에서 고치고, 2F에서 지출을 넣고, 3F에서 원상복구해 보세요.</p>
    </>} />
  );
}
