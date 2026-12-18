// 영수증을 기억하는 열쇠들 (동네 첫 화면이 무거운 영수증 화면을 안 불러오게 따로 둔다)
// 꽂이는 이 기기(cc:receipts)에 두되, 로그인하면 계정(user_metadata.receipts)에도 둔다 →
// 폰을 바꾸거나 사파리·홈 화면 앱(저장소가 따로)으로 열어도 영수증이 따라온다. 로그아웃 상태면 이 기기만.
import type { Session } from "@supabase/supabase-js";
import { anonClient, authClient } from "./supabase";
import { syncedList } from "./synced";

export type ReceiptEntry = { id: string; name: string; date: string; total: number; people: number; left: number };
export const RECEIPTS = "cc:receipts", PEOPLE = "cc:people"; // 꽂이(최근 30장) · 최근에 같이한 사람(20명)

// 꽂이 = 기기 + 계정 맞추기(synced.ts). 뺀 영수증은 gone 으로 기억해서 다른 기기·낡은 세션이 되살리지 못하게 (12-18)
const shelf = syncedList<ReceiptEntry>({ local: RECEIPTS, meta: "receipts", max: 30, key: (e) => e.id });
// 찢긴(없어진) 영수증 미리 거르기: alive_trips(0032). 함수가 없으면(적용 전) null → 건너뜀
const alive = async (list: ReceiptEntry[]) => {
  const { data, error } = await anonClient().rpc("alive_trips", { p_ids: list.map((e) => e.id) });
  return error || !Array.isArray(data) ? null : new Set(data as string[]);
};
export const syncShelf = (session: Session | null) => shelf.sync(session, alive);
// 영수증을 열면 꽂이 맨 위로 (바뀐 게 없으면 아무것도 안 씀 — 5초 폴링)
export const rememberReceipt = (entry: ReceiptEntry, session: Session | null) => shelf.remember(entry, session);

// 최근에 같이한 사람 (계산대 칩): 영수증을 열 때마다 참석자를 앞에 더한다
export function rememberPeople(names: string[]) {
  try { const old: string[] = JSON.parse(localStorage.getItem(PEOPLE) ?? "[]"); localStorage.setItem(PEOPLE, JSON.stringify([...new Set([...names, ...old])].slice(0, 20))); } catch {}
}

// 꽂이에서 빼기 (이 기기 + 로그인했으면 계정에서도. 영수증 자체는 그대로)
export function forgetReceipt(id: string, session?: Session | null) {
  if (session) authClient().rpc("hide_trip", { p_trip: id }).then(() => {}, () => {}); // 입주한 영수증이면 내 집 가계부에서도 빠지게 (다시 이름을 고르면 돌아옴)
  return shelf.forget(id, session ?? null);
}
