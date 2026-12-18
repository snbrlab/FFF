"use client";
// 해외 집 디자인 견본 (DB 없이 가짜 데이터). 0015 적용 전에도 볼 수 있다.
// 지붕 6종 · 동네 작은 집 · 나라 고르기 · 구글 지도(실제 호출) · 외화 가계부(환율은 실제 /api/rates)
import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Roof } from "@/components/House";
import MiniHouse from "@/components/MiniHouse";
import { RegionPick } from "@/components/RegionPick";
import GoogleMap from "@/components/GoogleMap";
import Ledger from "@/components/Ledger";
import { flagOf, isAbroad, lookOf, nameOf } from "@/lib/region";
import { useLiveRates } from "@/lib/money";
import type { Expense, Place, Trip } from "@/lib/types";

// ponytail: 저장 버튼을 눌러도 아무 일 없게 하는 가짜 DB (어떤 체인이든 {error:null} 로 끝난다)
const fakeDb: SupabaseClient = new Proxy(() => {}, {
  get: (_, k) => (k === "then" ? (ok: (v: unknown) => void) => ok({ data: null, error: null }) : fakeDb),
  apply: () => fakeDb,
}) as unknown as SupabaseClient;

const SAMPLES = [["kr", "강릉 먹방"], ["jp", "도쿄 3박"], ["tw", "타이베이"], ["fr", "파리 신혼"], ["us", "뉴욕"], ["ph", "세부 다이빙"], ["mn", "몽골 별 보기"], ["ae", "두바이"]] as const;
const members = ["지수", "민호", "서연", "하늘"];
const trip: Trip = { id: "lab", name: "세부 다이빙", start_date: "2026-12-20", end_date: "2026-12-23", members, region: "ph", currency: "PHP",
  rates: { USD: { r: 1395, by: "민호", at: "2026-12-04" } } };
const at = "2026-12-04T10:00:00+09:00";
const place = (id: string, day: number, pos: number, name: string, lat: number, lng: number): Place =>
  ({ id, trip_id: "lab", day, pos, name, address: null, lat, lng, kakao_id: null, google_id: `g${id}`, time: null, memo: null, created_by: "지수", updated_by: "지수", updated_at: at });
const tokyo = [place("1", 1, 0, "센소지", 35.7148, 139.7967), place("2", 1, 1, "도쿄 스카이트리", 35.7101, 139.8107),
  place("3", 1, 2, "이치란 시부야점", 35.6612, 139.7016), place("4", 1, 3, "시부야 스카이", 35.6585, 139.7023)];
const exp = (id: string, title: string, amount: number, currency: string, paid_by: string, category: string, day: number): Expense =>
  ({ id, trip_id: "lab", title, amount, currency, paid_by, split_among: members, day, category, place_id: null, updated_by: paid_by, updated_at: at });
const exps = [exp("e1", "다이빙 2회", 1200000, "PHP", "지수", "입장/체험", 1), exp("e2", "졸리비", 125050, "PHP", "민호", "식비", 1),
  exp("e3", "리조트 (달러 결제)", 48000, "USD", "서연", "숙소", 0), exp("e4", "공항 리무진", 64000, "KRW", "하늘", "교통", 0)];

const Box = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="mt-10"><h2 className="mb-3 border-b-2 border-ink pb-1 font-title text-xl">{title}</h2>{children}</section>
);

export default function OverseasLab() {
  const [look, setLook] = useState("jp");
  const [region, setRegion] = useState("jp");
  const live = useLiveRates(true);
  // 나라 이름(Intl)이 서버 Node 와 브라우저에서 달라 하이드레이션이 깨진다 → 브라우저에서만 그린다
  const [on, setOn] = useState(false);
  useEffect(() => setOn(true), []);
  if (!on) return null;
  return (
    <main className="mx-auto max-w-xl px-4 pb-24 pt-[calc(env(safe-area-inset-top)+12px)]">
      <p className="mb-4 rounded bg-ink px-3 py-2 text-sm text-paper">견본 페이지 · 가짜 데이터라 저장되지 않아요</p>

      <Box title="집 지붕 (나라별)">
        <div className="mb-3 flex flex-wrap gap-1.5">
          {SAMPLES.map(([r]) => <button key={r} onClick={() => setLook(r)}
            className={`rounded-full border px-3 py-1 text-sm ${look === r ? "border-ink bg-ink text-paper" : "border-ink/30"}`}>{isAbroad(r) ? flagOf(r) : "🏠"} {nameOf(r)}</button>)}
        </div>
        <Roof key={look} look={lookOf(look)} flag={isAbroad(look) ? flagOf(look) : undefined}
          title={SAMPLES.find(([r]) => r === look)?.[1] ?? ""} subtitle="12.20 – 12.23" />
      </Box>

      <Box title="우리 동네 (작은 집)">
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          {SAMPLES.map(([r, name], i) => <MiniHouse key={r} t={{ id: `lab-${i}`, name, region: r, start_date: "2026-12-20", end_date: "2026-12-23" }} onRemove={() => {}} />)}
        </ul>
      </Box>

      <Box title="새 집 짓기 · 어디로?">
        <RegionPick value={region} onChange={setRegion} />
        <p className="mt-2 text-sm text-ink/60">고른 곳: {isAbroad(region) ? `${flagOf(region)} ${nameOf(region)}` : "국내"}</p>
      </Box>

      <Box title="1F 일정 지도 (구글, 도쿄)">
        <GoogleMap places={tokyo} region="jp" size="h-80 w-full" />
      </Box>

      <Box title="2F 가계부 (필리핀: 페소·달러·원)">
        <Ledger db={fakeDb} trip={trip} exps={exps} places={[]} nick="지수" reload={() => {}} live={live} />
      </Box>
    </main>
  );
}
