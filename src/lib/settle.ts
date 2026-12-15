// 정산: 원 단위 정수. 나누어떨어지지 않는 나머지는 결제자가 부담.
// 낸 사람 여럿(paid_among, 공금 포함) = 똑같이 나눠 냄, 끝수는 첫 사람(= paid_by). 없으면 paid_by 혼자
export type Ex = { amount: number; paid_by: string; paid_among?: string[] | null; split_among: string[] };
export const payersOf = (e: { paid_by: string; paid_among?: string[] | null }) => (e.paid_among?.length ? e.paid_among : [e.paid_by]);
// 낸 사람 한 명이 낸 돈 (여럿이면 금액 ÷ 인원, 끝수는 첫 사람)
export const paidBy = (e: Ex, p: string) => {
  const ps = payersOf(e), k = ps.length, sh = Math.floor(e.amount / k);
  return ps.includes(p) ? sh + (p === ps[0] ? e.amount - sh * k : 0) : 0;
};
export type Transfer = { from: string; to: string; amount: number };

// 공금 지갑: 이름이 "공금"인 가상의 사람. 걷기 = 낸 사람 → split_among [공금] (category POT_IN), 공금으로 낸 지출 = paid_by "공금".
// 정산 때 남은 공금(걷은 돈 − 쓴 돈)은 걷을 때 낸 비율대로 돌려받는 걸로 친다. 걷은 기록이 없으면 전원 똑같이(= 다 같이 똑같이 낸 것)
export const POT = "공금", POT_IN = "공금 걷기";
const isPotIn = (e: Ex) => e.split_among.length === 1 && e.split_among[0] === POT;
export function potOf(exps: Ex[]) { // 걷은 돈 · 쓴 돈 · 남은 돈 + 사람별 걷은 돈
  const by: Record<string, number> = {};
  let put = 0, used = 0;
  for (const e of exps) {
    if (isPotIn(e)) { put += e.amount; for (const p of payersOf(e)) by[p] = (by[p] ?? 0) + paidBy(e, p); }
    else if (payersOf(e).includes(POT)) used += paidBy(e, POT);
  }
  return { put, used, left: put - used, by };
}
// 남은 공금을 사람별로 나눈 몫 (끝수는 많이 낸 사람부터 1원씩 — 합이 정확히 left)
export function potShares(exps: Ex[], members: string[]): Record<string, number> {
  const { left, by, put } = potOf(exps);
  const base = put > 0 ? by : Object.fromEntries(members.map((m) => [m, 1]));
  const tot = Object.values(base).reduce((a, b) => a + b, 0), out: Record<string, number> = {};
  if (!left || !tot) return out;
  const names = Object.keys(base).sort((a, b) => base[b] - base[a]);
  let given = 0;
  for (const m of names) { out[m] = Math.floor((left * base[m]) / tot); given += out[m]; }
  for (let i = 0; given < left; i++, given++) out[names[i % names.length]] += 1;
  return out;
}

export function balances(exps: Ex[], members: string[]): Record<string, number> {
  const bal: Record<string, number> = Object.fromEntries(members.map((m) => [m, 0]));
  for (const e of exps) {
    const n = e.split_among.length, share = Math.floor(e.amount / n), ps = payersOf(e);
    for (const p of ps) bal[p] = (bal[p] ?? 0) + paidBy(e, p);
    for (const m of e.split_among) bal[m] = (bal[m] ?? 0) - share;
    bal[ps[0]] -= e.amount - share * n; // 나머지(원 단위 끝수)는 결제자(첫 사람) 부담
  }
  // 공금 지갑은 정산에서 빼고, 남은 돈은 돌려받은 걸로 (사람끼리 합이 0 이 되게)
  if (POT in bal) {
    for (const [m, v] of Object.entries(potShares(exps, members))) bal[m] = (bal[m] ?? 0) - v;
    delete bal[POT];
  }
  return bal;
}

// 가장 많이 줄 사람 → 가장 많이 받을 사람 (송금 횟수 ≤ 인원-1)
export function settle(exps: Ex[], members: string[]): Transfer[] {
  const bal = balances(exps, members), out: Transfer[] = [];
  for (;;) {
    const e = Object.entries(bal);
    const [debtor, d] = e.reduce((a, b) => (b[1] < a[1] ? b : a));
    const [creditor, c] = e.reduce((a, b) => (b[1] > a[1] ? b : a));
    if (d >= 0 || c <= 0) return out;
    const amt = Math.min(-d, c);
    out.push({ from: debtor, to: creditor, amount: amt });
    bal[debtor] += amt; bal[creditor] -= amt;
  }
}

// 중간 정산 회차: 지출·송금 기록을 시간순으로 쌓다가, 송금 기록 직후 모두의 잔액이 0 이 되면 그 시각이 "n차 정산 끝".
// 돌려주는 값 = 회차마다 끝난 시각(오름차순). 그 시각 이전에 마지막으로 적은(고친) 지출은 그 회차에 정산된 것.
// ponytail: 매 송금마다 처음부터 다시 더한다(O(n²)). 집 하나 지출은 수백 건이라 충분
export function rounds(exps: (Ex & { at: string; isSettle: boolean })[], members: string[]): string[] {
  const xs = [...exps].sort((a, b) => a.at.localeCompare(b.at)), out: string[] = [];
  xs.forEach((e, i) => {
    if (e.isSettle && Object.values(balances(xs.slice(0, i + 1), members)).every((v) => v === 0)) out.push(e.at);
  });
  return out;
}
