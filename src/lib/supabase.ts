import { createClient, type SupabaseClient } from "@supabase/supabase-js";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL!, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

// 링크로 여는 집 데이터: 계정과 무관한 클라이언트(세션 저장 안 함). 방 id 를 헤더로 보내면 RLS 가 그 방 데이터만 허용 (0001 cur_trip)
const bare = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: "cc-bare" };
export const tripClient = (tripId: string) => createClient(url, key, { global: { headers: { "x-trip-id": tripId } }, auth: bare });
export const anonClient = () => createClient(url, key, { auth: bare });

// "나"(계정)에게 딸린 데이터(내 단지 등): 세션을 저장하는 클라이언트 하나. 익명 로그인 → 나중에 카카오 연결
let _auth: SupabaseClient | null = null;
export const authClient = () => (_auth ??= createClient(url, key));
export async function currentUser() {
  return (await authClient().auth.getSession()).data.session?.user ?? null;
}
// 세션이 없으면 익명 로그인 (Supabase Auth 의 Anonymous sign-ins 가 켜져 있어야 한다)
export async function ensureUser() {
  const u = await currentUser();
  if (u) return u;
  const { data, error } = await authClient().auth.signInAnonymously();
  if (error) throw error;
  return data.user!;
}

// 오류 문구: 0010 적용 전(함수·표 없음), 익명 로그인 꺼짐
export const rpcMessage = (e: { code?: string; message: string }) =>
  e.code === "PGRST202" || e.code === "PGRST205" || e.code === "42P01" ? "단지 기능을 쓰려면 DB 업데이트(0010_complex.sql)가 먼저 필요해요"
  : /anonymous sign-ins are disabled/i.test(e.message) ? "Supabase 에서 익명 로그인(Anonymous sign-ins)을 켜야 해요"
  : e.message;
