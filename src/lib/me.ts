// 내 집(/me) 계산: 내가 입주한 집 + 이 기기의 구멍가게 영수증 → 가계부(내 몫)·정산(내가 받을/보낼 돈)·이웃.
// 순수 함수만 (불러오기는 MyHome). 금액은 모두 원(해외 집은 불러올 때 krwOf 로 바꿔 둔다). 계산 기준은 정산(settle.ts)과 같다:
// 내 몫 = 금액 ÷ 나눈 사람(원 단위 내림), 끝수는 낸 사람. 송금 기록(category '정산')은 쓴 돈이 아님. 남이 쏜 건 0, 내가 쏜 건 전액.
import { settle } from "./settle";

export const SETTLE = "정산";
export type BookExp = { id: string; title: string; krw: number; paid_by: string; paid_among?: string[] | null; split_among: string[]; day: number | null; category: string | null; updated_at: string; kakao_id?: string | null }; // kakao_id: 영수증 항목의 📍 가게
// places: 그 집 일정에 넣은 장소(1일차~, 좌표 있는 것) — 내 집 지도
export type BookPlace = { id: string; name: string; address?: string | null; lat: number; lng: number; day: number; kakao_id?: string | null; google_id?: string | null };
export type Book = { id: string; kind: "house" | "receipt"; name: string; start: string; end: string; region?: string; members: string[]; me: string; exps: BookExp[]; places?: BookPlace[] };
export type Line = { book: Book; id: string; date: string; title: string; krw: number; mine: number; with: string[]; category: string };
export type Due = { book: Book; who: string; amt: number }; // amt > 0 받을 돈, < 0 보낼 돈

export const addDays = (ymd: string, n: number) => {
  const [y, m, d] = ymd.split("-").map(Number), x = new Date(Date.UTC(y, m - 1, d + n));
  return `${x.getUTCFullYear()}-${String(x.getUTCMonth() + 1).padStart(2, "0")}-${String(x.getUTCDate()).padStart(2, "0")}`;
};

// 가계부 줄: 내가 나눈 사람에 든 지출만 (내 몫 > 0 이 아니어도 같이 쓴 건 남긴다)
export function linesOf(b: Book): Line[] {
  return b.exps.filter((e) => e.category !== SETTLE && e.split_among.includes(b.me)).map((e) => {
    const n = e.split_among.length, share = Math.floor(e.krw / n);
    return { book: b, id: e.id, date: addDays(b.start, Math.max(0, (e.day ?? 1) - 1)), title: e.title, krw: e.krw,
      mine: share + (e.paid_by === b.me ? e.krw - share * n : 0), with: e.split_among.filter((m) => m !== b.me),
      category: b.kind === "receipt" ? "모임" : e.category ?? "기타" };
  });
}

// 정산: 이 집에서 나와 얽힌 송금만 (받을 돈 +, 보낼 돈 −)
export function duesOf(b: Book): Due[] {
  return settle(b.exps.map((e) => ({ amount: e.krw, paid_by: e.paid_by, paid_among: e.paid_among, split_among: e.split_among })), b.members)
    .filter((t) => t.from === b.me || t.to === b.me).map((t) => ({ book: b, who: t.from === b.me ? t.to : t.from, amt: t.from === b.me ? -t.amount : t.amount }));
}

export type Ledger = { total: number; count: number; byMonth: [string, number][]; byFriend: [string, number, number][]; byCat: [string, number][] };
// 기간 [from, to] (YYYY-MM-DD, 양 끝 포함) 가계부. 친구별 = 그 친구가 같이 나눈 지출의 내 몫 합(겹침 허용) · 횟수 = 같이 간 집·영수증 수
export function ledger(ls: Line[], from: string, to: string): Ledger {
  const xs = ls.filter((l) => l.date >= from && l.date <= to);
  const sum = (m: Map<string, number>, k: string, v: number) => m.set(k, (m.get(k) ?? 0) + v);
  const mon = new Map<string, number>(), cat = new Map<string, number>(), fr = new Map<string, number>(), frBooks = new Map<string, Set<string>>();
  for (const l of xs) {
    sum(mon, l.date.slice(0, 7), l.mine); sum(cat, l.category, l.mine);
    for (const w of l.with) { sum(fr, w, l.mine); (frBooks.get(w) ?? frBooks.set(w, new Set()).get(w)!).add(l.book.id); }
  }
  // 기간 안의 모든 달을 0 포함해서 (막대가 비어도 달이 보이게)
  const months: [string, number][] = [];
  for (let y = +from.slice(0, 4), m = +from.slice(5, 7); `${y}-${String(m).padStart(2, "0")}` <= to.slice(0, 7); m === 12 ? (y++, m = 1) : m++) {
    const k = `${y}-${String(m).padStart(2, "0")}`; months.push([k, mon.get(k) ?? 0]);
  }
  return { total: xs.reduce((a, l) => a + l.mine, 0), count: new Set(xs.map((l) => l.book.id)).size, byMonth: months,
    byFriend: [...fr].map(([k, v]) => [k, v, frBooks.get(k)!.size] as [string, number, number]).sort((a, b) => b[1] - a[1]),
    byCat: [...cat].sort((a, b) => b[1] - a[1]) };
}

// 이웃: 같은 집·영수증에 있던 이름(나 빼고), 같이 간 곳 수 순
export function neighborsOf(books: Book[]): [string, number][] {
  const n = new Map<string, number>();
  for (const b of books) for (const m of new Set(b.members)) if (m !== b.me) n.set(m, (n.get(m) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1]);
}
