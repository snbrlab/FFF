// 영수증을 이 기기에 기억하는 열쇠들 (동네 첫 화면이 무거운 영수증 화면을 안 불러오게 따로 둔다)
export type ReceiptEntry = { id: string; name: string; date: string; total: number; people: number; left: number };
export const RECEIPTS = "cc:receipts", PEOPLE = "cc:people"; // 꽂이(최근 30장) · 최근에 같이한 사람(20명)
// 최근에 같이한 사람 (계산대 칩): 영수증을 열 때마다 참석자를 앞에 더한다
export function rememberPeople(names: string[]) {
  try { const old: string[] = JSON.parse(localStorage.getItem(PEOPLE) ?? "[]"); localStorage.setItem(PEOPLE, JSON.stringify([...new Set([...names, ...old])].slice(0, 20))); } catch {}
}
