// 기기 목록(localStorage) + 계정 목록(user_metadata) 맞추기 — 영수증 꽂이·놀러 간 집 공용 (12-18)
// 예전엔 둘을 합치기만 해서, 한 기기에서 뺀 것이 다른 기기(사파리·홈 화면 앱은 저장소가 따로)나 낡은 세션의 목록으로 되살아났다
// ("없는 영수증이 자꾸 나와요"). → 뺀 것은 gone(열쇠 목록, 기기 `<local>:gone` + 계정 `<meta>_gone`)에 남겨 어디서 합쳐도 다시 안 들어오게.
// 다시 열면(remember) gone 에서 빠진다. 계정은 맞출 때마다 새로 받아 온다(세션 속 user_metadata 는 낡을 수 있음).
import type { Session } from "@supabase/supabase-js";
import { authClient } from "./supabase";

// 순수 합치기: 계정 먼저(최근 기기에서 갱신된 것 우선) + 이 기기, 같은 열쇠는 하나, gone 은 뺀다
export function mergeKept<T>(account: T[], local: T[], gone: Set<string>, key: (t: T) => string, max: number): T[] {
  const by = new Map<string, T>();
  for (const t of [...account, ...local]) { const k = t ? key(t) : ""; if (k && !gone.has(k) && !by.has(k)) by.set(k, t); }
  return [...by.values()].slice(0, max);
}

const GMAX = 100; // gone 은 최근 100개만 (ponytail: 더 오래된 뺀 것이 아주 오래된 기기에서 되살아날 수는 있음)
export function syncedList<T>(o: { local: string; meta: string; max: number; key: (t: T) => string }) {
  const goneKey = `${o.local}:gone`, metaGone = `${o.meta}_gone`;
  const read = <V,>(k: string, d: V): V => { try { return JSON.parse(localStorage.getItem(k) ?? "") ?? d; } catch { return d; } };
  const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const fresh = async () => {
    const { data } = await authClient().auth.getUser();
    const m = (data.user?.user_metadata ?? {}) as Record<string, unknown>;
    return { list: (m[o.meta] ?? []) as T[], gone: (m[metaGone] ?? []) as string[] };
  };
  const save = (list: T[], gone: string[]) => authClient().auth.updateUser({ data: { [o.meta]: list.slice(0, o.max), [metaGone]: gone.slice(-GMAX) } }).then(() => {}, () => {});
  return {
    // 맞추기. check = 아직 있는 열쇠들(없어진 것은 gone 으로), null 이면 확인 건너뜀
    async sync(session: Session | null, check?: (list: T[]) => Promise<Set<string> | null>): Promise<T[]> {
      const lg = read<string[]>(goneKey, []);
      const acc = session ? await fresh().catch(() => ({ list: [] as T[], gone: [] as string[] })) : { list: [] as T[], gone: [] as string[] };
      const gone = new Set([...acc.gone, ...lg]);
      let list = mergeKept(acc.list, read<T[]>(o.local, []), gone, o.key, o.max);
      const alive = check && list.length ? await check(list).catch(() => null) : null;
      if (alive) { for (const t of list) if (!alive.has(o.key(t))) gone.add(o.key(t)); list = list.filter((t) => alive.has(o.key(t))); }
      const g = [...gone].slice(-GMAX);
      write(o.local, list); write(goneKey, g);
      if (session && (JSON.stringify(acc.list) !== JSON.stringify(list) || JSON.stringify(acc.gone) !== JSON.stringify(g))) await save(list, g);
      return list;
    },
    // 열었다 = 맨 앞으로 + gone 에서 빼기. 바뀐 게 없으면 아무것도 안 쓴다(폴링마다 쓰지 않게)
    remember(item: T, session: Session | null) {
      const k = o.key(item), before = read<T[]>(o.local, []), lg = read<string[]>(goneKey, []);
      const list = [item, ...before.filter((t) => o.key(t) !== k)].slice(0, o.max);
      const sg = (session?.user.user_metadata?.[metaGone] ?? []) as string[];
      if (JSON.stringify(before) === JSON.stringify(list) && !lg.includes(k) && !sg.includes(k)) return;
      write(o.local, list); write(goneKey, lg.filter((x) => x !== k));
      if (session) fresh().then((a) => save([item, ...a.list.filter((t) => o.key(t) !== k)], a.gone.filter((x) => x !== k)), () => {});
    },
    // 뺐다 = 이 기기·계정 목록에서 빼고 gone 에 남김
    forget(k: string, session: Session | null): Promise<void> {
      write(o.local, read<T[]>(o.local, []).filter((t) => o.key(t) !== k));
      write(goneKey, [...read<string[]>(goneKey, []).filter((x) => x !== k), k].slice(-GMAX));
      return session ? fresh().then((a) => save(a.list.filter((t) => o.key(t) !== k), [...a.gone.filter((x) => x !== k), k]), () => {}) : Promise.resolve();
    },
  };
}
