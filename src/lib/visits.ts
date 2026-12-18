// 놀러 간 집 = 집들이로 구경 간 남의 집. 영수증 꽂이(receipts.ts)와 같은 방식: 이 기기(cc:visits) + 로그인하면 계정(user_metadata.visits)에 합쳐 둔다.
// DB 변경 없음. 열 때마다 맨 앞으로, 닫힌 집들이면 빼고, ✕ 로도 뺀다. 최대 20곳
import type { Session } from "@supabase/supabase-js";
import { syncedList } from "./synced";

export type Visit = { code: string; name: string; start_date: string; end_date: string; region?: string | null };
const KEY = "cc:visits", MAX = 20;
const list = syncedList<Visit>({ local: KEY, meta: "visits", max: MAX, key: (v) => v.code }); // 뺀 집은 gone 으로 (synced.ts)
export const syncVisits = (session: Session | null) => list.sync(session);
export const rememberVisit = (v: Visit, session: Session | null) => list.remember(v, session); // 바뀐 게 없으면 안 씀(15초 폴링)
export const forgetVisit = (code: string, session: Session | null) => list.forget(code, session);
