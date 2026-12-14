// 카카오맵 링크 → 장소 (이름·주소·좌표·카카오 장소 id). 키워드 검색에 안 나오는 가게를 "카카오맵 공유 링크"로 넣기 위한 길.
// 1순위: 카카오맵 웹이 쓰는 panel3 JSON(이름·주소·좌표 한 번에). 2순위: lunchlog(src/lib/kakao/place-from-url.ts)처럼 장소 페이지의
// og:title(이름)·og:description(주소) + 지도 미리보기 이미지 주소의 m=경도,위도. 없는 장소 번호는 둘 다 400/404.
// ※ 공식 API 가 아니라 카카오가 바꾸면 깨질 수 있다 → 실패하면 앱은 "직접 글자로 적기"로 돌아가면 된다.
// 보안: 바깥으로 나가는 요청은 kko.to(단축 링크 풀기)와 place-api.map.kakao.com/{숫자} 두 곳뿐 (입력을 그대로 fetch 하지 않음).
import { NextResponse, type NextRequest } from "next/server";

const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0 Safari/537.36";

function idOf(raw: string): string | null {
  const s = raw.trim();
  if (/^\d{4,}$/.test(s)) return s;
  try {
    const u = new URL(s);
    if (!u.hostname.endsWith("kakao.com")) return null;
    const q = u.searchParams.get("id") ?? u.searchParams.get("itemId");
    if (q && /^\d{4,}$/.test(q)) return q;
    return u.pathname.match(/\/(\d{4,})(?:\/|$)/)?.[1] ?? null;
  } catch { return null; }
}

const unescape = (t: string) => t.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");

async function fromPanel(id: string) {
  const r = await fetch(`https://place-api.map.kakao.com/places/panel3/${id}`, {
    headers: { "User-Agent": UA, pf: "web", Referer: "https://place.map.kakao.com/" }, next: { revalidate: 86400 },
  }).catch(() => null);
  const s = r?.ok ? (await r.json().catch(() => null))?.summary : null;
  return s?.name && s?.point ? { name: s.name as string, address: (s.address?.road || s.address?.disp || "") as string, lat: +s.point.lat, lng: +s.point.lon } : null;
}

async function fromPage(id: string) {
  const r = await fetch(`https://place.map.kakao.com/${id}`, {
    headers: { "User-Agent": UA, "Accept-Language": "ko-KR,ko;q=0.9" }, next: { revalidate: 86400 },
  }).catch(() => null);
  if (!r?.ok) return null;
  const h = await r.text();
  const meta = (k: string) => h.match(new RegExp(`<meta[^>]*(?:property|name)=["']${k}["'][^>]*content=["']([^"']+)["']`, "i"))?.[1];
  const name = meta("og:title");
  const m = h.match(/[?&]m=(-?\d+\.\d+)%2C(-?\d+\.\d+)/); // 지도 미리보기 이미지: m=경도,위도
  return name && m ? { name: unescape(name), address: unescape(meta("og:description") ?? ""), lat: +m[2], lng: +m[1] } : null;
}

export async function GET(req: NextRequest) {
  // 공유 문구째 붙여도 되게: "[카카오맵] 가게 이름 https://kko.to/xxx" → 주소만
  const raw = req.nextUrl.searchParams.get("q") ?? "";
  let link = raw.match(/https?:\/\/\S+/)?.[0] ?? raw.trim();
  try {
    if (new URL(link).hostname === "kko.to") { // 단축 링크: 한 번 따라가서 도착 주소에서 장소 id
      const r = await fetch(link, { redirect: "follow", headers: { "User-Agent": UA }, cache: "no-store" });
      link = r.url;
    }
  } catch { /* URL 아님 = 숫자 id 일 수 있음 */ }
  const id = idOf(link);
  if (!id) return NextResponse.json({ error: "카카오맵 장소 링크가 아니에요" }, { status: 400 });

  const p = (await fromPanel(id)) ?? (await fromPage(id));
  if (!p) return NextResponse.json({ error: "카카오맵에서 그 장소를 못 찾았어요" }, { status: 404 });
  return NextResponse.json({ id, ...p }, { headers: { "Cache-Control": "public, s-maxage=86400" } });
}
