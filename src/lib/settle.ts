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
