// 영수증을 기억하는 열쇠들 (동네 첫 화면이 무거운 영수증 화면을 안 불러오게 따로 둔다)
// 꽂이는 이 기기(cc:receipts)에 두되, 로그인하면 계정(user_metadata.receipts)에도 둔다 →
// 폰을 바꾸거나 사파리·홈 화면 앱(저장소가 따로)으로 열어도 영수증이 따라온다. 로그아웃 상태면 이 기기만.
import type { Session } from "@supabase/supabase-js";
import { authClient } from "./supabase";

export type ReceiptEntry = { id: string; name: string; date: string; total: number; people: number; left: number };
export const RECEIPTS = "cc:receipts", PEOPLE = "cc:people"; // 꽂이(최근 30장) · 최근에 같이한 사람(20명)

const readLocal = (): ReceiptEntry[] => { try { return JSON.parse(localStorage.getItem(RECEIPTS) ?? "[]"); } catch { return []; } };
const writeLocal = (list: ReceiptEntry[]) => { try { localStorage.setItem(RECEIPTS, JSON.stringify(list.slice(0, 30))); } catch {} };
const pushAccount = (list: ReceiptEntry[]) => { authClient().auth.updateUser({ data: { receipts: list.slice(0, 30) } }).catch(() => {}); };
const accountOf = (session: Session | null) => (session?.user.user_metadata?.receipts as ReceiptEntry[] | undefined);

// 꽂이 맞추기: 로그인했으면 계정 꽂이 + 이 기기 꽂이를 합쳐(둘 다 반영) 돌려주고, 로컬·계정을 같은 내용으로 맞춘다.
// 로그인 전에 만든 영수증은 이때 계정으로 올라가고, 다른 기기에서 꽂은 영수증은 이 기기로 내려온다.
export function syncShelf(session: Session | null): ReceiptEntry[] {
  const local = readLocal();
  if (!session) return local;
  const account = accountOf(session) ?? [];
  const byId = new Map<string, ReceiptEntry>();
  for (const e of [...account, ...local]) if (e?.id && !byId.has(e.id)) byId.set(e.id, e); // 계정 쪽 먼저 = 최근 기기에서 갱신된 상태 우선
  const merged = [...byId.values()].slice(0, 30);
  writeLocal(merged);
  if (JSON.stringify(account) !== JSON.stringify(merged)) pushAccount(merged);
  return merged;
}

// 영수증을 열면 꽂이 맨 위로 (이 기기 + 로그인했으면 계정). 바뀐 게 없으면 계정은 안 건드린다 (5초 폴링마다 쓰지 않게)
export function rememberReceipt(entry: ReceiptEntry, session: Session | null) {
  const before = readLocal();
  const list = [entry, ...before.filter((x) => x.id !== entry.id)].slice(0, 30);
  if (JSON.stringify(before) === JSON.stringify(list)) return;
  writeLocal(list);
  if (session) pushAccount(list);
}

// 최근에 같이한 사람 (계산대 칩): 영수증을 열 때마다 참석자를 앞에 더한다
export function rememberPeople(names: string[]) {
  try { const old: string[] = JSON.parse(localStorage.getItem(PEOPLE) ?? "[]"); localStorage.setItem(PEOPLE, JSON.stringify([...new Set([...names, ...old])].slice(0, 20))); } catch {}
}

// 꽂이에서 빼기 (이 기기 + 로그인했으면 계정에서도. 영수증 자체는 그대로)
export function forgetReceipt(id: string, session?: Session | null) {
  const list = readLocal().filter((x) => x.id !== id);
  writeLocal(list);
  if (session) { pushAccount(list); authClient().rpc("hide_trip", { p_trip: id }).then(() => {}, () => {}); } // 입주한 영수증이면 내 집 가계부에서도 빠지게 (다시 이름을 고르면 돌아옴)
}
