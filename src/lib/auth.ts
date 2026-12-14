"use client";
// 카카오 로그인 (이메일 없이 OIDC): 카카오 → /api/kakao/callback(code → ID 토큰) → 돌아온 페이지의 # 뒤 토큰 → signInWithIdToken.
// /lab/login 에서 검증한 흐름(아이폰 홈 화면 앱도 앱으로 돌아옴, 12-04). 익명 로그인은 안 쓴다.
import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { authClient } from "./supabase";

const NONCE = "fff-kakao-state";

// 세션 (ready = 저장된 세션 확인 끝 + 돌아온 카카오 토큰 처리 끝)
export function useSession() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => {
    const sb = authClient();
    const { data: sub } = sb.auth.onAuthStateChange((_e, s) => setSession(s));
    (async () => {
      const back = await kakaoReturn().catch((e: Error) => e.message);
      if (back) setErr(back);
      setSession((await sb.auth.getSession()).data.session);
      setReady(true);
    })();
    return () => sub.subscription.unsubscribe();
  }, []);
  return { session, ready, err };
}

// 카카오 로그인 시작: 돌아올 곳 = 지금 페이지(주소·?to= 그대로)
export function kakaoStart() {
  const rest = process.env.NEXT_PUBLIC_KAKAO_REST_KEY;
  if (!rest) return alert("카카오 로그인 설정이 없어요 (NEXT_PUBLIC_KAKAO_REST_KEY)");
  const st = crypto.randomUUID();
  try { localStorage.setItem(NONCE, st); } catch {}
  const q = new URLSearchParams({ client_id: rest, redirect_uri: `${location.origin}/api/kakao/callback`, response_type: "code",
    scope: "openid profile_nickname profile_image", state: `${location.pathname}${location.search}|${st}` });
  location.href = `https://kauth.kakao.com/oauth/authorize?${q}`;
}

// 카카오에서 돌아왔으면(# 뒤 kakao_id_token / kakao_error) 로그인하고 주소에서 토큰을 지운다. 오류면 문구를 돌려준다
async function kakaoReturn(): Promise<string> {
  const h = new URLSearchParams(location.hash.slice(1));
  const token = h.get("kakao_id_token"), err = h.get("kakao_error"), st = h.get("kakao_state");
  if (!token && !err) return "";
  history.replaceState(null, "", location.pathname + location.search);
  if (err || !token) return `카카오 로그인 실패: ${err}`;
  let mine = ""; try { mine = localStorage.getItem(NONCE) ?? ""; localStorage.removeItem(NONCE); } catch {}
  if (!st || st !== mine) return "로그인을 시작한 화면과 달라요. 다시 눌러 주세요";
  const { error } = await authClient().auth.signInWithIdToken({ provider: "kakao", token });
  return error ? `로그인 실패: ${error.message}` : "";
}

export const nicknameOf = (s: Session | null) => {
  const m = s?.user.user_metadata ?? {};
  return (m.nickname ?? m.name ?? m.full_name ?? m.preferred_username ?? "") as string;
};
export const signOut = () => authClient().auth.signOut();
