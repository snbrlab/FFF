import assert from "node:assert/strict";
import { balances, settle } from "./settle.ts";
const M = ["나", "민수", "지은", "철수"];
// 4명 40000 → 각자 10000, 나는 +30000
let b = balances([{ amount: 40000, paid_by: "나", split_among: M }], M);
assert.deepEqual(b, { 나: 30000, 민수: -10000, 지은: -10000, 철수: -10000 });
// 나머지: 10000/3 = 3333*3=9999, 1원은 결제자 부담 → 합계 0
b = balances([{ amount: 10000, paid_by: "나", split_among: ["나", "민수", "지은"] }], M);
assert.equal(Object.values(b).reduce((a, c) => a + c, 0), 0);
assert.equal(b["민수"], -3333);
// 정산 후 모든 잔액이 0, 송금 ≤ 3
const ex = [
  { amount: 40000, paid_by: "나", split_among: M },
  { amount: 25000, paid_by: "민수", split_among: M },
  { amount: 9000, paid_by: "지은", split_among: ["지은", "철수"] },
];
const t = settle(ex, M);
assert.ok(t.length <= 3);
const after = balances(ex, M);
for (const x of t) { after[x.from] += x.amount; after[x.to] -= x.amount; }
assert.ok(Object.values(after).every((v) => v === 0));
// 송금 기록(보낸 사람 paid_by, 받은 사람 split_among=[받은 사람])을 넣으면 남은 송금이 0
const done = [...ex, ...t.map((x) => ({ amount: x.amount, paid_by: x.from, split_among: [x.to] }))];
assert.equal(settle(done, M).length, 0);
// 일부만 보내면 나머지만 남는다
assert.equal(settle([...ex, { amount: t[0].amount, paid_by: t[0].from, split_among: [t[0].to] }], M).length, t.length - 1);
console.log("settle OK", t);
