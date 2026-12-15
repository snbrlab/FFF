// 오늘이면 "14:02", 어제면 "어제 14:02", 그 전이면 "12.6 14:02" (공백 앞뒤가 두 줄로 나뉘어 보인다)
export function when(iso: string): string {
  const d = new Date(iso), t = d.toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit", hour12: false });
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(new Date()) - day(d)) / 864e5);
  return diff === 0 ? t : diff === 1 ? `어제 ${t}` : `${d.getMonth() + 1}.${d.getDate()} ${t}`;
}
// "2026-12-06" → "12.6"
export const md = (ymd: string) => { const [, m, d] = ymd.split("-").map(Number); return `${m}.${d}`; };

// 여행 일차 계산 (날짜 문자열을 UTC 로 다뤄 시간대 영향 없음)
const utc = (ymd: string) => { const [y, m, d] = ymd.split("-").map(Number); return Date.UTC(y, m - 1, d); };
export const tripDays = (t: { start_date: string; end_date: string }) => Math.max(1, Math.round((utc(t.end_date) - utc(t.start_date)) / 864e5) + 1);
// d일차의 날짜 "12.6"
export const dayDate = (t: { start_date: string }, d: number) => { const x = new Date(utc(t.start_date) + (d - 1) * 864e5); return `${x.getUTCMonth() + 1}.${x.getUTCDate()}`; };
export const dayWeek = (t: { start_date: string }, d: number) => "일월화수목금토"[new Date(utc(t.start_date) + (d - 1) * 864e5).getUTCDay()]; // 그 일차 요일
// 오늘이 여행 중이면 그 일차, 출발 전이면 0(여행 준비), 끝난 뒤면 마지막 날
export function todayDay(t: { start_date: string; end_date: string }) {
  const n = new Date(), today = Date.UTC(n.getFullYear(), n.getMonth(), n.getDate());
  const d = Math.round((today - utc(t.start_date)) / 864e5) + 1;
  return Math.min(Math.max(d, 0), tripDays(t));
}
