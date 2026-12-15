"use client";
// 화면이 터졌을 때(Next 기본 "Application error: a client-side exception…" 대신): 진짜 오류 문구를 보여 줘서 제보받을 수 있게.
// 배포 직후 홈 화면 앱이 옛 페이지를 들고 있다가 새 조각 파일을 못 찾는 경우(ChunkLoadError)는 한 번만 저절로 새로고침
import { useEffect } from "react";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const chunk = /ChunkLoadError|Loading chunk|Failed to fetch dynamically imported module|Importing a module script failed/i.test(`${error.name} ${error.message}`);
  useEffect(() => {
    if (!chunk) return;
    try { if (sessionStorage.getItem("fff-reloaded")) return; sessionStorage.setItem("fff-reloaded", "1"); } catch {}
    location.reload();
  }, [chunk]);
  return (
    <main className="mx-auto max-w-sm p-6 pt-16 text-center">
      <p className="font-title text-2xl">앗, 화면이 넘어졌어요</p>
      <p className="mt-2 text-sm text-ink/60">새로고침하면 대부분 괜찮아져요. 계속 그러면 아래 문구를 알려 주세요.</p>
      <p className="mt-4 break-all rounded-lg bg-white p-3 text-left font-mono text-[11px] text-ink/70 ring-1 ring-ink/10">
        {error.name}: {error.message}{error.digest && ` (${error.digest})`}<br />{location.pathname} · {navigator.userAgent.match(/OS [\d_]+|Android [\d.]+/)?.[0] ?? ""}
      </p>
      <div className="mt-5 flex justify-center gap-2">
        <button onClick={() => reset()} className="rounded-xl px-4 py-2 ring-1 ring-ink/20">다시 그리기</button>
        <button onClick={() => location.reload()} className="rounded-xl bg-ink px-4 py-2 text-paper">새로고침</button>
      </div>
    </main>);
}
