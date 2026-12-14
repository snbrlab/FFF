import assert from "node:assert/strict";
import { duesOf, ledger, linesOf, neighborsOf, type Book } from "./me.ts";
const e = (id: string, krw: number, paid_by: string, split_among: string[], day: number | null, category: string | null = "식비") =>
  ({ id, title: id, krw, paid_by, split_among, day, category, updated_at: "2026-12-01T00:00:00Z" });
const trip: Book = { id: "t", kind: "house", name: "강릉", start: "2026-11-30", end: "2026-12-01", members: ["나", "민호", "서연"], me: "나", exps: [
  e("숙소", 90000, "나", ["나", "민호", "서연"], 1, "숙소"),       // 내 몫 30000
  e("저녁", 10000, "민호", ["나", "민호", "서연"], 2),             // 3333 (끝수는 민호)
  e("커피", 9000, "서연", ["서연"], 2),                             // 서연이 쏨 → 나 없음
  e("선물", 5000, "나", ["나"], 2, "쇼핑"),                          // 내가 나한테 = 전액 5000
  e("송금", 20000, "민호", ["나"], 2, "정산"),                       // 송금 기록은 가계부에서 빠짐
] };
const ls = linesOf(trip);
assert.deepEqual(ls.map((l) => [l.title, l.mine, l.date]), [["숙소", 30000, "2026-11-30"], ["저녁", 3333, "2026-12-01"], ["선물", 5000, "2026-12-01"]]);
const nov = ledger(ls, "2026-11-01", "2026-11-30"), all = ledger(ls, "2026-11-01", "2026-12-31");
assert.equal(nov.total, 30000);
assert.deepEqual(all.byMonth, [["2026-11", 30000], ["2026-12", 8333]]);
assert.deepEqual(all.byFriend, [["민호", 33333, 1], ["서연", 33333, 1]]);
assert.deepEqual(all.byCat[0], ["숙소", 30000]);
// 정산: 나와 얽힌 송금만
const d = duesOf(trip);
assert.ok(d.every((x) => x.amt !== 0));
assert.equal(d.reduce((a, x) => a + x.amt, 0) > 0, true); // 내가 더 냈으니 받을 돈
assert.deepEqual(neighborsOf([trip, { ...trip, id: "r", members: ["나", "민호"] }]), [["민호", 2], ["서연", 1]]);
console.log("me OK", d.map((x) => [x.who, x.amt]));
