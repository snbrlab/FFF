// 3F 호실 문 열기: 지금 방을 보고 있는 입주민 (0005_presence.sql 의 visits).
// seen_at 은 서버 시각이라, 서버 기준 "지금"(serverNow)과 비교한다.
export type Visit = { trip_id: string; member: string; seen_at: string };
// open: 0 닫힘(없음) · 1 살짝(방금 나감) · 2 활짝(지금 있음)
export type Here = { open: 0 | 1 | 2; note: string };

const IN = 2 * 60e3, RECENT = 10 * 60e3; // 신호가 1분마다라 2분 안이면 "있음"

export function hereOf(visits: Visit[], member: string, serverNow: number): Here {
  const v = visits.find((x) => x.member === member);
  if (!v) return { open: 0, note: "" };
  const age = serverNow - Date.parse(v.seen_at);
  if (age < IN) return { open: 2, note: "지금 집에 있어요" };
  if (age < RECENT) return { open: 1, note: `${Math.max(2, Math.round(age / 60e3))}분 전에 나감` };
  return { open: 0, note: "" };
}

// 여행 날짜로 현관 매트 글자: 출발 전 D-n · 첫날 D-DAY · 여행 중 n일차 · 끝나면 다녀옴
export function matText(t: { start_date: string; end_date: string }, now = new Date()): string {
  const utc = (ymd: string) => { const [y, m, d] = ymd.split("-").map(Number); return Date.UTC(y, m - 1, d); };
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const d = Math.round((today - utc(t.start_date)) / 864e5) + 1; // 오늘이 몇 일차인지
  if (d < 1) return `D-${1 - d}`;
  if (today > utc(t.end_date)) return "다녀옴 ✓";
  return d === 1 ? "D-DAY" : `${d}일차`;
}
