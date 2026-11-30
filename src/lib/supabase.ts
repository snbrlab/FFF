import { createClient } from "@supabase/supabase-js";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL!, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
// 방 id 를 헤더로 보내면 RLS 가 그 방 데이터만 허용한다 (0001_init.sql cur_trip)
export const tripClient = (tripId: string) =>
  createClient(url, key, { global: { headers: { "x-trip-id": tripId } }, auth: { persistSession: false } });
export const anonClient = () => createClient(url, key, { auth: { persistSession: false } });
