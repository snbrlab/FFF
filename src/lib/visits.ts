// 놀러 간 집 = 집들이로 구경 간 남의 집. 영수증 꽂이(receipts.ts)와 같은 방식: 이 기기(cc:visits) + 로그인하면 계정(user_metadata.visits)에 합쳐 둔다.
// DB 변경 없음. 열 때마다 맨 앞으로, 닫힌 집들이면 빼고, ✕ 로도 뺀다. 최대 20곳
import type { Session } from "@supabase/supabase-js";
import { authClient } from "./supabase";

export type Visit = { code: string; name: string; start_date: string; end_date: string; region?: string | null };
const KEY = "cc:visits", MAX = 20;
const readLocal = (): Visit[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch { return []; } };
const writeLocal = (l: Visit[]) => { try { localStorage.setItem(KEY, JSON.stringify(l.slice(0, MAX))); } catch {} };
const push = (l: Visit[]) => { authClient().auth.updateUser({ data: { visits: l.slice(0, MAX) } }).catch(() => {}); };

export function syncVisits(session: Session | null): Visit[] {
  const local = readLocal();
  if (!session) return local;
  const account = (session.user.user_metadata?.visits as Visit[] | undefined) ?? [];
  const by = new Map<string, Visit>();
  for (const v of [...account, ...local]) if (v?.code && !by.has(v.code)) by.set(v.code, v);
  const merged = [...by.values()].slice(0, MAX);
  writeLocal(merged);
  if (JSON.stringify(account) !== JSON.stringify(merged)) push(merged);
  return merged;
}
export function rememberVisit(v: Visit, session: Session | null) {
  const before = session ? syncVisits(session) : readLocal(), list = [v, ...before.filter((x) => x.code !== v.code)].slice(0, MAX);
  if (JSON.stringify(before) === JSON.stringify(list)) return; // 15초 폴링마다 쓰지 않게
  writeLocal(list);
  if (session) push(list);
}
export function forgetVisit(code: string, session: Session | null) {
  const list = readLocal().filter((x) => x.code !== code);
  writeLocal(list);
  if (session) push(list);
}
