import assert from "node:assert/strict";
import { balances, rounds, settle } from "./settle.ts";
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
// 중간 정산: 1일차 정산 끝 → 2일차 지출 → 아직 2차 전
const at = (h: number) => `2026-12-0${h}T00:00:00Z`;
const R = ["나", "민수"];
const log = [
  { amount: 20000, paid_by: "나", split_among: R, at: at(1), isSettle: false },
  { amount: 10000, paid_by: "민수", split_among: ["나"], at: at(2), isSettle: true }, // 민수 → 나 1만 = 1차 정산 끝
  { amount: 6000, paid_by: "민수", split_among: R, at: at(3), isSettle: false },
];
assert.deepEqual(rounds(log, R), [at(2)]);
assert.deepEqual(rounds([...log, { amount: 3000, paid_by: "나", split_among: ["민수"], at: at(4), isSettle: true }], R), [at(2), at(4)]);
assert.deepEqual(rounds(log.slice(0, 1), R), []); // 송금 전이면 회차 없음
console.log("settle OK", t);

// 외화: 최소 단위 정수 → 원 (고정 환율이 최신보다 먼저, 원은 그대로, 환율 없으면 0)
import { digits, fmt, krwOf, toMinor } from "./money.ts";
const trip = { id: "t", name: "", start_date: "", end_date: "", members: M, rates: { PHP: { r: 24, by: "나", at: "2026-12-04" } } };
const live = { at: "", rates: { PHP: 99, JPY: 9.2, USD: 1400 } };
assert.equal(digits("JPY"), 0); assert.equal(digits("USD"), 2); assert.equal(digits("IDR"), 0);
assert.equal(toMinor("12.5", "USD"), 1250); assert.equal(toMinor("1200", "JPY"), 1200);
assert.equal(krwOf({ amount: 1250, currency: "PHP" }, trip, live), 300);   // ₱12.50 × 24 (고정)
assert.equal(krwOf({ amount: 1200, currency: "JPY" }, trip, live), 11040); // ¥1,200 × 9.2 (최신)
assert.equal(krwOf({ amount: 1999, currency: "USD" }, trip, live), 27986); // $19.99 × 1400
assert.equal(krwOf({ amount: 5000, currency: "KRW" }, trip, null), 5000);
assert.equal(krwOf({ amount: 100, currency: "THB" }, trip, live), 0);      // 환율 없음
assert.equal(fmt(1250, "PHP"), "₱12.50"); assert.equal(fmt(120000, "PHP"), "₱1,200"); assert.equal(fmt(3000), "3,000원");
console.log("money OK");
