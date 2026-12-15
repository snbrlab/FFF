"use client";
// 받은 링크 붙여넣기: 아이폰 홈 화면 앱은 주소창이 없고, 카톡에서 링크를 누르면 사파리로 열린다.
// 그래서 앱 안으로 집을 들이려면 링크를 붙여 넣는 길이 필요하다. 붙이면 그 집을 동네(cc:trips)에 넣고 바로 들어간다.
// 집 링크(/t/<id>)뿐 아니라 id 만 붙여도 된다. 집들이 링크(/w/<코드>)는 그 집들이로(구경만). 집이 있는지 먼저 확인하고(없으면 안내), 네트워크 오류면 그대로 들어가 본다.
import { useState } from "react";
import { tripClient } from "@/lib/supabase";

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

export default function PasteLink() {
  const [text, setText] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function go(raw = text) {
    // 시험 페이지(/lab/…)도 붙여서 간다: 홈 화면 앱은 주소창이 없어서 이 칸이 유일한 길. 경로만 써서 이 사이트 안에서만 움직인다
    const lab = raw.match(/\/lab\/[\w-]+/)?.[0];
    if (lab) return void (location.href = lab);
    // 집들이 링크(/w/<코드 16자>): 그 집들이로 → 열면 동네 "놀러 간 집"에 기억된다 (닫힌 링크면 그 화면이 안내)
    const warm = raw.match(/\/w\/([0-9a-f]{16})\b/i)?.[1];
    if (warm) return void (location.href = `/w/${warm.toLowerCase()}`);
    const id = raw.match(UUID)?.[0]?.toLowerCase();
    if (!id) return setMsg("집 링크를 붙여 넣어 주세요 (예: …/t/1234abcd-…)");
    setBusy(true); setMsg("");
    const { data, error } = await tripClient(id).from("trips").select("*").eq("id", id).maybeSingle(); // * : 0016(kind) 적용 전에도 되게
    if (!error && !data) { setBusy(false); return setMsg("없는 집이에요. 링크를 다시 확인해 주세요"); }
    if (data?.kind === "receipt") return void (location.href = `/r/${id}`); // 영수증은 꽂이에 (영수증 화면이 기억한다)
    if (data) try {
      const list = (JSON.parse(localStorage.getItem("cc:trips") ?? "[]") as { id: string }[]).filter((x) => x.id !== id);
      const { name, start_date, end_date, region } = data;
      localStorage.setItem("cc:trips", JSON.stringify([{ id, name, start_date, end_date, region }, ...list].slice(0, 20)));
    } catch {}
    location.href = `/t/${id}`;
  }
  // 클립보드에서 바로: 아이폰은 "붙여넣기" 확인 말풍선이 뜬다. 안 되면 칸에 직접 붙이면 된다
  async function fromClipboard() {
    try { const t = await navigator.clipboard.readText(); setText(t); if (UUID.test(t) || /\/(lab|w)\//.test(t)) go(t); else setMsg("복사된 내용에 집 링크가 없어요"); }
    catch { setMsg("칸을 길게 눌러 붙여넣기 해 주세요"); }
  }

  return (
    <section aria-label="받은 링크로 들어가기" className="mt-3">
      <p className="mb-1.5 text-center text-xs text-ink/50">초대받았어요? 받은 집 링크·집들이 링크를 붙여 넣으면 그 집으로 가요</p>
      <div className="flex gap-2">
        <input className="min-w-0 flex-1" placeholder="받은 집 링크 붙여넣기" aria-label="받은 집 링크" value={text} inputMode="url"
          onChange={(e) => { setText(e.target.value); setMsg(""); }}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); go(); } }} />
        {text.trim()
          ? <button onClick={() => go()} disabled={busy} className="shrink-0 rounded-lg bg-ink px-4 text-paper">{busy ? "확인 중…" : "들어가기"}</button>
          : <button onClick={fromClipboard} className="shrink-0 rounded-lg bg-blush px-4">붙여넣기</button>}
      </div>
      {msg && <p className="mt-1.5 text-center text-xs text-m0">{msg}</p>}
    </section>
  );
}
