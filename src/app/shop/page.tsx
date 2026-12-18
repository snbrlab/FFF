"use client";
// 구멍가게 안: 영수증 끊기(계산대) · 꽂이. 꽂이는 이 기기에 기억된 영수증(cc:receipts, 영수증을 열 때마다 갱신)
import { useEffect, useState } from "react";
import Shop, { type Slip } from "@/components/Shop";
import { forgetReceipt, syncShelf } from "@/lib/receipts";
import { useSession } from "@/lib/auth";

export default function ShopPage() {
  const [slips, setSlips] = useState<Slip[] | null>(null);
  const { session } = useSession();
  // 꽂이: 로그인하면 계정 꽂이와 이 기기 꽂이를 합쳐서 (로그인 전엔 이 기기 것)
  useEffect(() => { syncShelf(session).then(setSlips); }, [session]);
  return (
    <main className="mx-auto max-w-md px-3 pb-24 pt-[calc(env(safe-area-inset-top)+12px)]">
      <nav className="mb-5"><a href="/" className="compact rounded-full bg-ink/10 px-3 py-1.5 text-sm">← 동네로</a></nav>
      {slips && <Shop slips={slips} onRemove={(id) => { forgetReceipt(id, session); setSlips(slips.filter((s) => s.id !== id)); }} />}
    </main>
  );
}
