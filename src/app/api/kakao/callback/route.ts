// 카카오 로그인 콜백 (이메일 없이): 카카오가 준 code 를 ID 토큰으로 바꿔서 돌아갈 페이지로 넘긴다.
// Supabase 기본 카카오 버튼은 account_email 을 항상 요청해서(비즈 앱 = 사업자 정보 필요) 쓰지 않는다.
// 토큰은 주소의 # 뒤(fragment)로 넘겨서 서버 로그·Referer 에 남지 않게 한다. 페이지가 signInWithIdToken / linkIdentity 로 Supabase 에 넘긴다.
// 필요한 환경변수: NEXT_PUBLIC_KAKAO_REST_KEY(카카오 REST API 키 = client_id), KAKAO_CLIENT_SECRET(서버 전용)
import { NextResponse, type NextRequest } from "next/server";

export async function GET(req: NextRequest) {
  const u = new URL(req.url), code = u.searchParams.get("code"), state = u.searchParams.get("state") ?? "";
  // state = "<돌아갈 경로>|<무작위 값>". 돌아갈 곳은 우리 사이트 안 경로만 허용
  const [path, nonce = ""] = state.split("|");
  const back = new URL(path?.startsWith("/") && !path.startsWith("//") ? path : "/", u.origin);
  const go = (frag: Record<string, string>) => { back.hash = new URLSearchParams({ ...frag, kakao_state: nonce }).toString(); return NextResponse.redirect(back); };

  const err = u.searchParams.get("error_description") || u.searchParams.get("error");
  if (err || !code) return go({ kakao_error: err ?? "code 없음" });

  const res = await fetch("https://kauth.kakao.com/oauth/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded;charset=utf-8" },
    body: new URLSearchParams({
      grant_type: "authorization_code", code,
      client_id: process.env.NEXT_PUBLIC_KAKAO_REST_KEY ?? "",
      client_secret: process.env.KAKAO_CLIENT_SECRET ?? "",
      redirect_uri: `${u.origin}/api/kakao/callback`,
    }),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || !j.id_token) return go({ kakao_error: j.error_description || j.error || `토큰 교환 실패 (${res.status})${j.access_token && !j.id_token ? " — OpenID Connect 가 꺼져 있어요" : ""}` });
  return go({ kakao_id_token: j.id_token });
}
