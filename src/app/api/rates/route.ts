// 최신 환율 (1단위당 원). open.er-api.com: 키 없음, 하루 1번 갱신, 브라우저 직접 호출은 CORS 로 막혀 서버에서 받는다.
// 12시간 캐시 → 사용자가 많아도 바깥 호출은 하루 몇 번. 무료 사용 조건: 화면에 출처 표시 (Ledger 환율 줄)
export const revalidate = 43200;

export async function GET() {
  const r = await fetch("https://open.er-api.com/v6/latest/KRW", { next: { revalidate } });
  const j = r.ok ? await r.json() : null;
  if (j?.result !== "success") return Response.json({ error: "환율을 못 받았어요" }, { status: 502 });
  const rates = Object.fromEntries(Object.entries(j.rates as Record<string, number>).map(([c, v]) => [c, 1 / v]));
  return Response.json({ at: j.time_last_update_utc, rates });
}
