// 정산: 원 단위 정수. 나누어떨어지지 않는 나머지는 결제자가 부담.
export type Ex = { amount: number; paid_by: string; split_among: string[] };
export type Transfer = { from: string; to: string; amount: number };

export function balances(exps: Ex[], members: string[]): Record<string, number> {
  const bal: Record<string, number> = Object.fromEntries(members.map((m) => [m, 0]));
  for (const e of exps) {
    const n = e.split_among.length, share = Math.floor(e.amount / n);
    bal[e.paid_by] = (bal[e.paid_by] ?? 0) + e.amount;
    for (const m of e.split_among) bal[m] = (bal[m] ?? 0) - share;
    bal[e.paid_by] -= e.amount - share * n; // 나머지(원 단위 끝수)는 결제자 부담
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
