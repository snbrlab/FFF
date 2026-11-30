"use client";
// 데모: Supabase/카카오 없이 메모리 상태만. 실제 앱(/t/[id])과 별개. 새로고침하면 초기화.
// 컨셉: 3층 건물. 1F 일정 · 2F 가계부 · 3F 입주민(호실별 기록). 멤버 = 301~304호.
import { useState, type ReactNode } from "react";
import { settle } from "@/lib/settle";
import { Who, colorOf, unitOf } from "@/lib/who";

type P = { id: number; day: number; name: string; addr: string; x: number; y: number; time: string; memo: string; by: string };
type E = { id: number; title: string; amount: number; paid: string; split: string[]; cat: string; by: string };
type Memo = { id: number; text: string; by: string; pinned: boolean; at: string };
type Kind = "신축" | "보수" | "철거";
type H = { id: number; who: string; kind: Kind; text: string; at: string; undo?: () => void };
const M = ["나", "민수", "지은", "철수"];
const FLOORS = [["4F", "사랑방"], ["3F", "입주민"], ["2F", "가계부"], ["1F", "일정"]] as const; // 위에서 아래로
type Floor = (typeof FLOORS)[number][0];
const won = (n: number) => n.toLocaleString("ko-KR") + "원";
const now = () => new Date().toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" });
const KIND_STYLE: Record<Kind, string> = { 신축: "bg-m2/15 text-m2", 보수: "bg-caramel/15 text-caramel", 철거: "bg-m0/15 text-m0" };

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
const MEMO0: Memo[] = [
  { id: 1, text: "숙소 체크인 15시! 짐은 먼저 맡기자", by: "민수", pinned: true, at: "어제" },
  { id: 2, text: "초당순두부 웨이팅 길면 → 순두부젤라또 먼저", by: "지은", pinned: false, at: "어제" },
  { id: 3, text: "나는 해산물 못 먹어요 ㅠ 2일차 점심 메뉴 같이 정해요", by: "철수", pinned: false, at: "오늘" },
];
const H0: H[] = [
  { id: -4, who: "철수", kind: "신축", text: "장소 '주문진 수산시장' 추가", at: "어제" },
  { id: -3, who: "지은", kind: "신축", text: "장소 '안목해변 카페거리' 추가", at: "어제" },
  { id: -2, who: "민수", kind: "보수", text: "장소 '초당순두부마을' 메모 수정 (없음 → 점심, 웨이팅 있음)", at: "어제" },
  { id: -1, who: "나", kind: "신축", text: "장소 '강릉역' 추가", at: "어제" },
];

export default function Demo() {
  const [me, setMe] = useState("나");
  const [openF, setOpenF] = useState<Floor[]>(["1F"]); // 층마다 따로 접고 펴기
  const [day, setDay] = useState(1);
  const [sel, setSel] = useState<number | null>(null);
  const [ps, setPs] = useState(P0);
  const [es, setEs] = useState(E0);
  const [hs, setHs] = useState<H[]>(H0);
  const [memos, setMemos] = useState(MEMO0);
  const [note, setNote] = useState("");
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

  const post = () => {
    const text = note.trim(); if (!text) return;
    const m: Memo = { id: Date.now(), text, by: me, pinned: false, at: now() };
    setMemos((a) => [m, ...a]); setNote("");
    log("신축", `사랑방 메모 '${text.slice(0, 20)}' 게시`, () => setMemos((a) => a.filter((x) => x.id !== m.id)));
  };
  const unpost = (m: Memo) => { setMemos((a) => a.filter((x) => x.id !== m.id)); log("철거", `사랑방 메모 '${m.text.slice(0, 20)}' 철거`, () => setMemos((a) => [m, ...a])); };
  const pin = (m: Memo) => setMemos((a) => a.map((x) => (x.id === m.id ? { ...x, pinned: !x.pinned } : x)));

  const list = ps.filter((p) => p.day === day);
  const total = es.reduce((a, e) => a + e.amount, 0);
  const card = "rounded-2xl bg-white shadow-sm ring-1 ring-ink/5";

  const summary = (k: Floor) => k === "4F" ? `메모 ${memos.length}장` : k === "3F" ? `입주민 4명 · 기록 ${hs.length}건` : k === "2F" ? `총 ${won(total)}` : `${ps.length}곳 · 2일`;
  const toggle = (k: Floor) => setOpenF((o) => (o.includes(k) ? o.filter((x) => x !== k) : [...o, k]));
  const go = (k: Floor) => { // 안내도에서 누르면 펴고 그 층으로 스크롤
    setOpenF((o) => (o.includes(k) ? o : [...o, k]));
    setTimeout(() => document.getElementById(`floor-${k}`)?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }), 50);
  };

  const body: Record<Floor, ReactNode> = {
    "4F": (
      <div className="space-y-4">
        <div className="flex gap-2">
          <textarea className="min-w-0 flex-1 resize-none" rows={2} placeholder="다 같이 볼 메모를 붙여요 (공지, 준비물, 먹고 싶은 것…)" value={note} onChange={(e) => setNote(e.target.value)} />
          <button onClick={post} className="rounded-lg bg-ink px-4 text-white">붙이기</button></div>
        <ul className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-3 md:grid-cols-3">
          {[...memos].sort((a, b) => +b.pinned - +a.pinned).map((m) => (
            <li key={m.id} className="relative flex min-h-32 flex-col rounded-sm p-3 pt-5 text-sm shadow-md"
              style={{ background: `color-mix(in srgb, ${colorOf(m.by, M)} 28%, #fffdf5)`, transform: `rotate(${((m.id % 5) - 2) * 0.9}deg)` }}>
              <button onClick={() => pin(m)} aria-label={m.pinned ? "고정 해제" : "맨 위에 고정"} aria-pressed={m.pinned}
                className={`absolute -top-2 left-1/2 -translate-x-1/2 text-lg ${m.pinned ? "" : "opacity-30 hover:opacity-80"}`}>📌</button>
              <p className="flex-1 whitespace-pre-wrap break-words">{m.text}</p>
              <div className="mt-2 flex items-end justify-between text-xs text-ink/60">
                <span><Who name={m.by} members={M} unit /><br />{m.at}</span>
                <button onClick={() => unpost(m)} className="text-m0 underline">철거</button></div>
            </li>))}
          {memos.length === 0 && <p className="col-span-full py-6 text-center text-sm text-ink/40">비어 있어요. 첫 메모를 붙여 보세요</p>}
        </ul>
      </div>),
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
                <div className="ml-8 mt-1 flex justify-between text-xs text-ink/40"><span>마지막 보수 <Who name={p.by} members={M} unit /></span><span className="text-caramel underline">카카오맵 길찾기</span></div>
              </li>))}</ol>
          </div>
          <svg viewBox="0 0 100 80" preserveAspectRatio="xMidYMid slice" className="order-first h-56 w-full rounded-2xl md:order-none md:h-full md:min-h-96" role="img" aria-label="데모 지도">
            <path d="M0 0H100V80H0Z" fill="#ece5da" /><path d="M85 0Q70 40 100 80V0Z" fill="#cfe0e6" />
            <polyline fill="none" stroke="#b0682f" strokeWidth="0.8" strokeOpacity="0.8" points={list.map((p) => `${p.x},${p.y}`).join(" ")} />
            {list.map((p, i) => <g key={p.id}><circle cx={p.x} cy={p.y} r={sel === p.id ? 4.8 : 3.2} fill={sel === p.id ? "#b0682f" : "#33241b"} stroke="#fff" strokeWidth="0.6" />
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
                <p key={i}><Who name={t.from} members={M} unit /> → <Who name={t.to} members={M} unit /> <span className="text-caramel">{won(t.amount)}</span></p>)}</div>
            <div className={`${card} flex flex-wrap gap-2 p-3`}>
              <input className="min-w-0 basis-full sm:basis-0 sm:flex-1" placeholder="항목" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
              <input className="min-w-0 flex-1 sm:w-24 sm:flex-none" placeholder="금액" inputMode="numeric" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value.replace(/\D/g, "") })} />
              <select value={f.paid} onChange={(e) => setF({ ...f, paid: e.target.value })}>{M.map((m) => <option key={m}>{m}</option>)}</select>
              <button onClick={addE} className="rounded-lg bg-ink px-3 text-white">추가</button></div>
          </div>
          <ul className="space-y-2">{es.map((e) => (
            <li key={e.id} className={`${card} p-3 text-sm`}>
              <div className="flex"><b className="flex-1">{e.title}</b><b>{won(e.amount)}</b></div>
              <p className="text-xs text-ink/55"><Who name={e.paid} members={M} unit /> 결제 · {e.split.length === 4 ? "전원" : e.split.join(", ")} · {e.cat}</p>
              <div className="flex justify-between text-xs text-ink/40"><span><Who name={e.by} members={M} unit /></span><button onClick={() => delE(e)} className="text-m0 underline">철거</button></div></li>))}</ul>
        </div>),

      "3F": (
        <div className="space-y-5">
          {/* 호실 문패 */}
          <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-3 md:grid-cols-4">
            {M.map((m) => {
              const mine = hs.filter((h) => h.who === m), n = (k: Kind) => mine.filter((h) => h.kind === k).length;
              return (
                <div key={m} className="flex flex-col items-center">
                  <div className="relative w-full rounded-t-[999px] px-2 pb-3 pt-9 text-center shadow-sm ring-4 ring-ink"
                    style={{ background: `color-mix(in srgb, ${colorOf(m, M)} 30%, white)` }}>
                    <p className="mx-auto w-fit rounded bg-ink px-2 py-0.5 text-sm text-caramel">{unitOf(m, M)}호</p>
                    <p className="mt-1 text-lg">{m}{m === me && <span className="ml-1 text-xs text-ink/50">(나)</span>}</p>
                    <p className="mt-1 text-[11px] leading-tight text-ink/60">신축 {n("신축")} · 보수 {n("보수")} · 철거 {n("철거")}</p>
                    <i className="absolute right-3 top-[62%] h-2.5 w-2.5 rounded-full bg-ink/70" aria-hidden />
                  </div>
                  <div className="h-1.5 w-[104%] rounded-sm bg-ink" aria-hidden />
                </div>);
            })}
          </div>
          {/* 공사 일지 */}
          <section>
            <h2 className="mb-2 text-lg">관리사무소 공사 일지</h2>
            <ul className="divide-y divide-ink/10 rounded-2xl bg-white px-3 shadow-sm ring-1 ring-ink/5">{hs.map((h) => (
              <li key={h.id} className="flex items-center gap-x-2 py-2 text-sm">
                <i className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: colorOf(h.who, M) }} aria-hidden />
                <span className="w-12 shrink-0 text-xs tabular-nums text-ink/40">{h.at}</span>
                <span className="min-w-0 flex-1">
                  <b>{unitOf(h.who, M)}호 {h.who}</b>
                  <span className={`mx-1.5 rounded px-1.5 py-0.5 text-xs ${KIND_STYLE[h.kind]}`}>{h.kind}</span>
                  {h.text}
                </span>
                {h.undo && <button onClick={() => { h.undo!(); setHs((a) => a.filter((x) => x.id !== h.id)); }} className="shrink-0 px-1 text-xs text-ink/50 underline">원상복구</button>}
              </li>))}</ul>
          </section>
        </div>),
  };

  return (
    <div className="mx-auto max-w-5xl p-3 md:p-6">
      <div className="mb-2 flex items-center justify-end gap-2 text-xs text-ink/60">
        <label>로그인한 입주민{" "}
          <select value={me} onChange={(e) => setMe(e.target.value)}>{M.map((m) => <option key={m} value={m}>{unitOf(m, M)}호 {m}</option>)}</select></label>
      </div>
      <p className="mb-3 text-xs text-ink/55">데모 화면 — 저장되지 않아요. 층 머리를 눌러 접고 펴세요. 1F에서 고치고, 2F에서 지출을 넣고, 3F에서 원상복구해 보세요.</p>

      <div className="mx-auto grid max-w-4xl gap-6 md:grid-cols-[13rem_minmax(0,1fr)]">
        {/* 층별 안내도 (데스크톱만): 건물 옆 빈 공간 */}
        <aside className="hidden self-end md:sticky md:bottom-4 md:block">
          <div className="rounded-2xl bg-ink p-4 text-paper shadow-md">
            <p className="text-xs text-paper/50">층별 안내</p>
            <ul className="mt-1 divide-y divide-paper/10">
              {FLOORS.map(([k, name]) => (
                <li key={k}>
                  <button onClick={() => go(k)} className="flex w-full items-center gap-3 py-2.5 text-left hover:text-caramel">
                    <span className="w-9 text-xl text-caramel">{k}</span>
                    <span className="min-w-0 flex-1">{name}<span className="block truncate text-xs text-paper/50">{summary(k)}</span></span>
                    <span className={`h-2 w-2 shrink-0 rounded-full ${openF.includes(k) ? "bg-caramel" : "bg-paper/20"}`} title={openF.includes(k) ? "펼침" : "접힘"} />
                  </button></li>))}
            </ul>
            <p className="mt-4 text-xs text-paper/50">입주민 명부</p>
            <ul className="mt-1">
              {M.map((m) => (
                <li key={m} className="flex items-center gap-2 py-1 text-sm">
                  <i className="h-2.5 w-2.5 rounded-full" style={{ background: colorOf(m, M) }} />
                  <span className="text-paper/50">{unitOf(m, M)}호</span>{m}{m === me && <span className="text-xs text-caramel">(나)</span>}</li>))}
            </ul>
            <div className="mt-4 flex gap-2 text-xs">
              <button onClick={() => setOpenF(FLOORS.map(([k]) => k))} className="flex-1 rounded-lg bg-paper/10 px-2 py-1.5 hover:bg-paper/20">모두 펴기</button>
              <button onClick={() => setOpenF([])} className="flex-1 rounded-lg bg-paper/10 px-2 py-1.5 hover:bg-paper/20">모두 접기</button></div>
          </div>
        </aside>
        <div className="min-w-0 px-4 md:px-0">
        {/* 지붕 */}
        <div className="relative">
          <div className="absolute left-[68%] top-3 h-14 w-7 bg-ink" aria-hidden />
          <div className="relative text-center text-paper" style={{ width: "108%", marginLeft: "-4%", height: 132, background: "var(--color-ink)", clipPath: "polygon(50% 0,100% 100%,0 100%)" }}>
            <div className="absolute inset-x-0 bottom-3">
              <p className="text-xs text-paper/55">Friend of a Friend is a Friend</p>
              <h1 className="text-5xl leading-none text-caramel">3F</h1>
              <p className="mt-1 text-sm">강릉 1박 2일 · 12.6 ~ 12.7</p>
            </div>
          </div>
        </div>
        {/* 집 몸통: 층마다 두꺼운 바닥 벽으로 분리 */}
        <div className="border-x-[8px] border-ink bg-paper">
          {FLOORS.map(([k, name]) => {
            const open = openF.includes(k);
            const sum = summary(k);
            return (
              <section key={k} id={`floor-${k}`} className="scroll-mt-4 border-b-[8px] border-ink" aria-label={`${k} ${name}`}>
                <button onClick={() => toggle(k)} aria-expanded={open}
                  className={`flex w-full items-center gap-3 p-3 text-left transition ${open ? "sticky top-0 z-20 bg-[#efdcc8]" : "hover:bg-ink/5"}`}>
                  <span className={`flex h-14 w-16 shrink-0 items-center justify-center rounded-md text-3xl ring-2 ${open ? "bg-ink text-caramel ring-caramel" : "bg-ink/80 text-paper/70 ring-transparent"}`}>{k}</span>
                  <span className="flex-1"><span className="block text-lg">{name}</span><span className="block text-xs text-ink/55">{sum}</span></span>
                  <span className="text-ink/40" aria-hidden>{open ? "▴" : "▾"}</span>
                </button>
                {open && <div className="border-t-2 border-dashed border-ink/20 bg-white/50 p-3 md:p-4">{body[k]}</div>}
              </section>);
          })}
        </div>
        {/* 지면 + 현관 */}
        <div className="relative h-5 rounded-b-md bg-m2/50"><div className="absolute left-1/2 top-0 h-5 w-24 -translate-x-1/2 rounded-b-md bg-ink/20" aria-hidden /></div>
      </div>
      </div>
    </div>
  );
}
