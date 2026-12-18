"use client";
// 1F 일정 미리보기 (로그인·DB 없이): 가짜 장소로 Plan 을 그리고, 고치기는 이 화면 메모리에만 반영한다.
// 이름 바꾸기(✎)·장소 사이 메모 확인용. 새로고침하면 처음으로 돌아간다.
import { useMemo, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Place, Trip } from "@/lib/types";
import Plan from "@/components/Plan";

const trip: Trip = { id: "lab", name: "강릉 미리보기", start_date: "2026-12-20", end_date: "2026-12-21", members: ["나", "민수", "지은", "철수"], region: "kr" };
const at = new Date().toISOString();
const base = (p: Partial<Place>): Place => ({ id: crypto.randomUUID(), trip_id: "lab", day: 1, pos: 1024, name: "", address: null, lat: null, lng: null,
  kakao_id: null, google_id: null, time: null, memo: null, created_by: "나", updated_by: "나", updated_at: at, ...p });
const seed: Place[] = [
  base({ pos: 1024, name: "초당순두부마을", address: "강원 강릉시 초당동", lat: 37.7905, lng: 128.9145, kakao_id: "1", time: "11:30" }),
  base({ pos: 2048, name: "여기서 택시 타기 (버스 배차 40분)", updated_by: "민수" }),
  base({ pos: 3072, name: "안목해변 카페거리", address: "강원 강릉시 견소동", lat: 37.7722, lng: 128.9478, kakao_id: "2", updated_by: "지은" }),
  base({ pos: 4096, name: "경포대", address: "강원 강릉시 저동", lat: 37.7956, lng: 128.8963, kakao_id: "3" }),
];

export default function PlanLab() {
  const [places, setPlaces] = useState<Place[]>(seed);
  // Plan 이 쓰는 만큼만 흉내 낸 db: from("places").insert / update().eq / rpc("remove_row")
  const db = useMemo(() => ({
    from: () => ({
      insert: async (row: Partial<Place>) => { setPlaces((ps) => [...ps, base({ ...row, updated_at: new Date().toISOString() })]); return { error: null }; },
      update: (v: Partial<Place>) => ({ eq: async (_k: string, id: string) => { setPlaces((ps) => ps.map((p) => (p.id === id ? { ...p, ...v } : p))); return { error: null }; } }),
    }),
    rpc: async (_f: string, a: { p_id: string }) => { setPlaces((ps) => ps.filter((p) => p.id !== a.p_id)); return { error: null }; },
  }) as unknown as SupabaseClient, []);

  return (
    <main className="mx-auto max-w-4xl space-y-3 p-4">
      <p className="rounded-lg bg-blush/60 p-2 text-xs">1F 일정 미리보기 · 로그인·저장 없음 (새로고침하면 처음으로). 이름 옆 ✎ = 이름 바꾸기, 검색창 아래 = 장소 사이에 메모</p>
      {/* 실제 집처럼 층 안(흰 반투명 바탕)에 넣어서 본다 */}
      <div className="border-x-[8px] border-y-[8px] border-ink bg-paper"><div className="bg-white/50 p-3 md:p-4">
        <Plan db={db} trip={trip} places={places} nick="나" reload={() => {}} days={2} />
      </div></div>
    </main>
  );
}
