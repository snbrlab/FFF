import assert from "node:assert/strict";
import { mergeKept } from "./synced.ts";
type E = { id: string; n?: number };
const k = (e: E) => e.id;
// 계정 먼저, 같은 열쇠는 하나 (계정 쪽 값)
assert.deepEqual(mergeKept<E>([{ id: "a", n: 1 }], [{ id: "a", n: 2 }, { id: "b" }], new Set(), k, 30), [{ id: "a", n: 1 }, { id: "b" }]);
// 뺀 것(gone)은 다른 기기 목록에 남아 있어도 되살아나지 않는다 — "없는 영수증이 자꾸 나와요"
assert.deepEqual(mergeKept<E>([{ id: "a" }], [{ id: "a" }, { id: "b" }], new Set(["a"]), k, 30), [{ id: "b" }]);
// 최대 개수
assert.equal(mergeKept<E>([{ id: "a" }, { id: "b" }], [{ id: "c" }], new Set(), k, 2).length, 2);
console.log("synced ok");
