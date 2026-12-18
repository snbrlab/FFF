"use client";
// 현관 로그인 화면: 로그인 안 했으면 동네·집 대신 이걸 그린다. 집 링크로 왔으면 어느 집에 초대받았는지(현관 = trip_lobby)를 보여 준다.
import { useState } from "react";
import { isStandalone, kakaoStart } from "@/lib/auth";
import { colorOf } from "@/lib/who";

export type Lobby = { id: string; name: string; members: string[]; seats: { slot: number; mine: boolean }[] };

export default function Gate({ lobby, err }: { lobby?: Lobby | null; err?: string }) {
  // 아이폰 홈 화면 앱은 첫 이동을 가끔 조용히 무시한다(연타하면 됨, 12-14 제보) → 2초에 그대로면 앱이 한 번 더 보낸다.
  // 누르면 바로 "가는 중…", 오류면 문구, 5초 지나도 그대로면 다시 누르기 안내 + 진단 한 줄. 버튼은 잠그지 않는다(직접 연타도 됨)
  // ★ 재시도 전에 '정말 그 자리에 그대로인지'를 visibilityState 만 아니라 포커스까지 본다: 카카오 화면/사파리가 위로 뜨거나
  //    이동이 실제로 시작되면 홈 화면 앱은 포커스를 잃는다. 그때 kakaoStart() 를 또 부르면 인증 code 가 하나 더 생겨
  //    카카오 /oauth/token 이 "token request rate limit exceeded" 로 막힌다(= 이번 제보). 그래서 재시도도 2초·한 번으로 줄였다.
  const [going, setGoing] = useState(false), [startErr, setStartErr] = useState(""), [stuck, setStuck] = useState(false);
  const start = () => {
    setStartErr(""); setStuck(false); setGoing(true);
    const e = kakaoStart();
    if (e) { setStartErr(e); setGoing(false); return; }
    const here = () => document.visibilityState === "visible" && document.hasFocus();
    setTimeout(() => { if (here()) kakaoStart(); }, 2000);
    setTimeout(() => { if (here()) { setStuck(true); setGoing(false); } }, 5000);
  };
  return (
    <main className="mx-auto flex min-h-[90dvh] max-w-sm flex-col justify-center p-6 text-center">
      <svg viewBox="0 0 120 100" className="mx-auto w-28" aria-hidden>
        <polygon points="60,8 114,46 6,46" style={{ fill: "var(--color-brick)" }} />
        <rect x="86" y="14" width="10" height="22" style={{ fill: "color-mix(in srgb, var(--color-brick) 70%, black)" }} />
        <rect x="16" y="46" width="88" height="46" rx="2" fill="#fff" style={{ stroke: "var(--color-ink)" }} strokeWidth="3" />
        <path d="M52 92V72a8 8 0 0 1 16 0v20z" style={{ fill: "var(--color-ink)" }} />
      </svg>
      <h1 className="mt-2 font-title text-5xl">3F</h1>
      <p className="text-sm text-ink/55">Friend of a Friend is a Friend</p>

      {lobby ? <div className="mt-6 rounded-xl bg-white p-4 shadow-sm ring-1 ring-ink/10">
        <p className="text-sm text-ink/60">초대받은 집</p>
        <p className="mt-0.5 text-lg">{lobby.name}</p>
        <div className="mt-3 flex flex-wrap justify-center gap-1.5 text-sm">
          {lobby.members.map((m, i) => (
            <span key={m} className="inline-flex items-center gap-1 rounded bg-blush/70 px-2 py-0.5">
              <i className="h-2 w-2 rounded-full" style={{ background: colorOf(m, lobby.members) }} />
              <span className="text-ink/50">{301 + i}</span>{m}{lobby.seats.some((s) => s.slot === i) && <span className="text-xs text-ink/40">🔒</span>}
            </span>))}
        </div>
        <p className="mt-3 text-xs text-ink/50">로그인하고 내 호실 문을 고르면 들어가요</p>
      </div> : <p className="mt-6 text-ink/70">친구들과 같이 짜고, 같이 쓰고, 같이 보는 여행 집</p>}

      <button onClick={start} className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-[#FEE500] py-3.5 text-[#191919] shadow-sm">
        <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden><path fill="#191919" d="M12 3C6.5 3 2 6.6 2 11c0 2.8 1.9 5.3 4.7 6.7l-1 3.6c-.1.3.3.6.6.4l4.2-2.8c.5.1 1 .1 1.5.1 5.5 0 10-3.6 10-8S17.5 3 12 3z" /></svg>
        {going ? "카카오로 가는 중…" : "카카오로 시작하기"}
      </button>
      {(startErr || err) && <p className="mt-3 text-sm text-m0">{startErr || err}</p>}
      {stuck && <p className="mt-3 text-xs leading-relaxed text-ink/60">카카오 화면이 안 뜨나요? 한 번 더 눌러 주세요.<br />그래도 안 되면 이 줄을 알려 주세요:
        <span className="mt-1 block break-all font-mono text-[10px] text-ink/45">{isStandalone() ? "홈화면앱" : "브라우저"} · {navigator.userAgent.match(/OS [\d_]+|Android [\d.]+/)?.[0] ?? "?"} · {navigator.userAgent.match(/(CriOS|FxiOS|KAKAOTALK|Version)\/[\d.]+/)?.[0] ?? ""}</span></p>}
      <p className="mt-4 text-xs leading-relaxed text-ink/45">카카오 닉네임만 받아요 (이메일·전화번호 X).<br />폰을 바꿔도 로그인하면 내 집들이 그대로 보여요.<br /><a href="/privacy" className="underline">개인정보 처리방침</a></p>
    </main>
  );
}
