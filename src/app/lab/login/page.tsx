"use client";
// 로그인 시험 (PLAN 6. 단계 1 전 확인): 아이폰 홈 화면 앱 안에서
//  ① 익명 로그인이 되는지 ② "카카오로 계속하기"가 카카오 → 이 앱으로 돌아오는지(사파리로 튕기는지)
//  ③ 익명 계정에 카카오가 붙는지, 이메일 동의항목 오류(KOE205)가 나는지 를 본다.
// 실제 앱 화면과 무관. 세션은 이 기기 localStorage 에만.
import { useEffect, useMemo, useState } from "react";
import { createClient, type User } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export default function LoginLab() {
  const sb = useMemo(() => createClient(url, key, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce", storageKey: "fff-lab-auth" },
  }), []);
  const [user, setUser] = useState<User | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const [env, setEnv] = useState("");
  const note = (s: string) => setLog((l) => [`${new Date().toLocaleTimeString("ko-KR")} ${s}`, ...l]);

  useEffect(() => {
    const standalone = matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
    setEnv(`${standalone ? "홈 화면 앱(standalone)" : "브라우저 탭"} · ${navigator.userAgent.match(/iPhone|Android|Mac|Windows/)?.[0] ?? "기타"}`);
    // 카카오·Supabase 가 오류를 주소에 실어 돌려보낸 경우 (예: KOE205, access_denied)
    const q = new URLSearchParams(location.search + "&" + location.hash.slice(1));
    const e = q.get("error_description") || q.get("error");
    if (e) note(`돌아온 오류: ${e}`);
    if (q.get("code")) note("카카오에서 code 를 받아 돌아왔어요 → 세션 만드는 중");
    sb.auth.getUser().then(({ data }) => setUser(data.user));
    const { data: sub } = sb.auth.onAuthStateChange((ev, s) => { setUser(s?.user ?? null); note(`상태: ${ev}`); });
    return () => sub.subscription.unsubscribe();
  }, [sb]);

  const back = () => `${location.origin}/lab/login`;
  async function anon() {
    const { error } = await sb.auth.signInAnonymously();
    note(error ? `익명 로그인 실패: ${error.message}` : "익명 로그인 성공");
  }
  async function kakao() {
    // 익명이면 같은 계정에 카카오를 붙이고(linkIdentity), 아니면 카카오로 로그인
    const opt = { provider: "kakao" as const, options: { redirectTo: back() } };
    const { error } = user?.is_anonymous ? await sb.auth.linkIdentity(opt) : await sb.auth.signInWithOAuth(opt);
    if (error) note(`카카오 시작 실패: ${error.message}`);
  }
  async function out() { await sb.auth.signOut(); note("로그아웃"); }

  const ids = user?.identities?.map((i) => i.provider).join(", ") || "-";
  const nick = (user?.user_metadata?.nickname ?? user?.user_metadata?.name ?? user?.user_metadata?.full_name ?? "-") as string;

  return (
    <main className="mx-auto max-w-md space-y-4 p-5 text-sm">
      <h1 className="font-title text-2xl">로그인 실험실</h1>
      <p className="rounded-lg bg-blush/60 p-2 text-xs">지금 화면: <b>{env}</b></p>

      <section className="space-y-1 rounded-xl bg-white p-3 shadow-sm ring-1 ring-ink/10">
        <p>계정: <b>{user ? (user.is_anonymous ? "익명" : "카카오 연결됨") : "없음"}</b></p>
        <p className="break-all text-xs text-ink/60">id {user?.id ?? "-"}</p>
        <p className="text-xs text-ink/60">연결된 로그인: {ids} · 닉네임: {nick}</p>
      </section>

      <div className="grid gap-2">
        <button onClick={anon} disabled={!!user} className="rounded-xl bg-ink/10 py-3">① 익명으로 시작</button>
        <button onClick={kakao} className="rounded-xl bg-[#FEE500] py-3 text-[#191919]">② 카카오로 계속하기{user?.is_anonymous ? " (이 계정에 연결)" : ""}</button>
        <button onClick={out} disabled={!user} className="rounded-xl bg-ink/5 py-2 text-xs">로그아웃</button>
      </div>

      <section>
        <p className="mb-1 text-xs text-ink/55">기록 (최근 것이 위)</p>
        <ul className="space-y-1 rounded-xl bg-white p-3 font-mono text-[11px] shadow-sm ring-1 ring-ink/10">
          {log.map((l, i) => <li key={i} className="break-all">{l}</li>)}
          {log.length === 0 && <li className="text-ink/40">아직 없음</li>}
        </ul>
      </section>
      <p className="text-xs text-ink/45">홈 화면 앱에서: ① → ② 순서로 누르고, 카카오 로그인 뒤 <b>이 화면(홈 화면 앱)으로 돌아오는지</b>, 사파리가 열리는지 봐 주세요.</p>
    </main>
  );
}
