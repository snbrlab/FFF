import { createClient, type SupabaseClient } from "@supabase/supabase-js";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL!, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

// 로그인 세션을 기억하는 클라이언트는 하나뿐 (카카오 로그인 · 로그아웃 · 세션 갱신). 브라우저에서만 만든다
let auth: SupabaseClient | null = null;
export const authClient = () => (auth ??= createClient(url, key, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: "fff-auth" },
}));
// 데이터 요청은 로그인돼 있으면 그 토큰을 싣는다(auth.uid() → 내 호실). 없으면 예전처럼 anon
const token = async () => (typeof window === "undefined" ? null : (await authClient().auth.getSession()).data.session?.access_token ?? null);

// 방 id 를 헤더로 보내면 RLS 가 그 방 데이터만 허용한다 (0001_init.sql cur_trip)
export const tripClient = (tripId: string) =>
  createClient(url, key, { global: { headers: { "x-trip-id": tripId } }, accessToken: token });
export const anonClient = () => createClient(url, key, { accessToken: token });
