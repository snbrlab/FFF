// 외화: 지출 amount 는 그 통화의 최소 단위 정수 (원·엔 = 그대로, 달러 = 센트). 정산은 모두 원으로 바꿔서.
import { useEffect, useState } from "react";
import type { Expense, Trip } from "./types";

// 소수 자릿수. ponytail: IDR·TWD 는 국제 표준이 2자리지만 실제로 소수 없이 쓰고, int 칸 한도(21억)를 아끼려고 0
const ZERO = new Set(["IDR", "TWD", "HUF", "ISK"]);
export const digits = (c: string) => (ZERO.has(c) ? 0 : new Intl.NumberFormat("en", { style: "currency", currency: c }).resolvedOptions().maximumFractionDigits ?? 2);
export const toMinor = (s: string, c: string) => Math.round(Number(s) * 10 ** digits(c));
export const fromMinor = (n: number, c: string) => n / 10 ** digits(c);

export const won = (n: number) => n.toLocaleString("ko-KR") + "원";
// ₱1,200.50 · ¥1,200 · 1,200원
export function fmt(minor: number, c = "KRW") {
  if (c === "KRW") return won(minor);
  const d = digits(c);
  return new Intl.NumberFormat("ko-KR", { style: "currency", currency: c, currencyDisplay: "narrowSymbol", minimumFractionDigits: minor % 10 ** d ? d : 0, maximumFractionDigits: d }).format(minor / 10 ** d);
}

export type Live = { at: string; rates: Record<string, number> } | null; // 1단위당 원 (/api/rates)
export type Fixed = Record<string, { r: number; by: string; at: string }>;

// 이 집에서 c 1단위 = 몇 원. 고정한 값이 먼저, 없으면 최신, 그것도 없으면 null
export function rateOf(c: string, trip: Trip, live: Live): number | null {
  if (c === "KRW") return 1;
  return (trip.rates as Fixed | null)?.[c]?.r ?? live?.rates[c] ?? null;
}
// 정산용 원 금액. 환율이 아직 없으면 0 (화면에 "환율 없음" 표시)
export const krwOf = (e: Pick<Expense, "amount" | "currency">, trip: Trip, live: Live) => {
  const c = e.currency ?? "KRW";
  if (c === "KRW") return e.amount;
  const r = rateOf(c, trip, live);
  return r == null ? 0 : Math.round(fromMinor(e.amount, c) * r);
};

// 최신 환율은 해외 집에서만 받는다 (서버 라우트가 12시간 캐시)
export function useLiveRates(on: boolean): Live {
  const [live, setLive] = useState<Live>(null);
  useEffect(() => {
    if (!on) return;
    fetch("/api/rates").then((r) => (r.ok ? r.json() : null)).then(setLive).catch(() => {});
  }, [on]);
  return live;
}
