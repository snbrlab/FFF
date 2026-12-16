"use client";
// 정산 세부내용: 송금 한 줄(A → B 얼마)을 누르면 두 사람이 각각 얼마 냈고 얼마가 몫이었는지, 송금 기록까지 더해 왜 그 금액인지 보여 준다.
// 계산은 settle.ts balances() 와 똑같이(몫 = 내림, 끝수는 낸 사람 부담). 마지막 중간 정산(cp) 이전 줄은 한 줄로 접는다.
// 정산 요청 보내기(askToSettle): 남은 송금을 글로 만들어 공유 창(폰) / 복사(PC)
import { useEffect } from "react";
import { Who } from "@/lib/who";
import { won } from "@/lib/money";
import { authClient } from "@/lib/supabase";
import { POT, paidBy, potShares, type Transfer } from "@/lib/settle";

export type Row = { id: string; title: string; amount: number; paid_by: string; paid_among?: string[] | null; split_among: string[]; isSettle: boolean; at: string }; // amount = 원

export type Line = { id: string; label: string; detail: string; v: number };
export function linesOf(p: string, rows: Row[], members: string[] = []): Line[] {
  const out: Line[] = [];
  for (const e of rows) {
    if (e.isSettle) {
      if (e.paid_by === p) out.push({ id: e.id, label: `${e.split_among[0]}에게 보냄`, detail: "송금 기록", v: e.amount });
      else if (e.split_among[0] === p) out.push({ id: e.id, label: `${e.paid_by}에게 받음`, detail: "송금 기록", v: -e.amount });
      continue;
    }
    const n = e.split_among.length, share = Math.floor(e.amount / n), rest = e.amount - share * n;
    const paid = paidBy(e, p), mine = (e.split_among.includes(p) ? share : 0) + (e.paid_by === p ? rest : 0); // 끝수는 첫 결제자(= paid_by)
    if (paid === mine) continue; // 관련 없거나, 혼자 내고 혼자 쓴(쏜) 항목 = 정산에 영향 없음
    const detail = [paid && `${won(paid)} 냄`, mine && `몫 ${won(e.amount)} ÷ ${n}${rest && e.paid_by === p ? ` + 끝수 ${rest}` : ""}`].filter(Boolean).join(" · ");
    out.push({ id: e.id, label: e.title, detail, v: paid - mine });
  }
  // 공금 지갑: 남은 공금 중 내 몫은 돌려받은 걸로 (정산 balances 와 같은 계산)
  const back = rows.some((r) => r.paid_by === POT || r.split_among[0] === POT) ? potShares(rows.filter((r) => !r.isSettle), members)[p] ?? 0 : 0;
  if (back) out.push({ id: "pot", label: back > 0 ? "남은 공금 돌려받음" : "모자란 공금 채움", detail: "걷은 비율대로", v: -back });
  return out;
}

const of = (n: string) => (n === "나" ? "내" : n === "저" ? "제" : `${n}의`); // 나의 → 내
const sign = (v: number) => (v > 0 ? `+${won(v)}` : v < 0 ? `−${won(-v)}` : "0원");

function Person({ p, rows, members, cp, cpLabel }: { p: string; rows: Row[]; members: string[]; cp: string | null; cpLabel: string }) {
  const before = cp ? linesOf(p, rows.filter((r) => r.at <= cp), members) : [];
  const after = linesOf(p, cp ? rows.filter((r) => r.at > cp) : rows, members);
  const net = [...before, ...after].reduce((a, l) => a + l.v, 0);
  return (
    <section className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-ink/5">
      <h3 className="mb-2 flex items-baseline justify-between"><Who name={p} members={members} />
        <span className={`text-sm ${net > 0 ? "text-m5" : net < 0 ? "text-brick" : "text-ink/50"}`}>{net > 0 ? `받을 돈 ${won(net)}` : net < 0 ? `보낼 돈 ${won(-net)}` : "주고받을 돈 없음"}</span></h3>
      <ul className="space-y-1.5 text-sm">
        {before.length > 0 && <li className="flex justify-between gap-2 text-ink/45"><span>✓ {cpLabel}까지 {before.length}건</span><span className="tabular-nums">{sign(before.reduce((a, l) => a + l.v, 0))}</span></li>}
        {after.map((l) => (
          <li key={l.id} className="flex items-start justify-between gap-2">
            <span className="min-w-0"><span className="block truncate">{l.label}</span><span className="block text-xs text-ink/45">{l.detail}</span></span>
            <span className={`shrink-0 tabular-nums ${l.v < 0 ? "text-brick" : ""}`}>{sign(l.v)}</span>
          </li>))}
        {!before.length && !after.length && <li className="text-ink/40">관련 지출이 없어요</li>}
      </ul>
      <p className="mt-2 flex justify-between border-t border-dashed border-ink/15 pt-2 text-sm"><span>합계 (낸 돈 − 내 몫 ± 송금)</span><b className="tabular-nums">{sign(net)}</b></p>
    </section>
  );
}

export default function SettleDetail({ t, rows, members, cp, cpLabel, onClose }: {
  t: Transfer; rows: Row[]; members: string[]; cp: string | null; cpLabel: string; onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="정산 세부내용">
      <button className="absolute inset-0 h-full w-full cursor-default bg-ink/40" aria-label="닫기" tabIndex={-1} onClick={onClose} />
      <div className="sheet-up absolute inset-x-0 bottom-0 mx-auto max-h-[85dvh] max-w-2xl overflow-y-auto rounded-t-2xl bg-paper px-4 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] pt-2 shadow-2xl">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-ink/20" aria-hidden />
        <div className="mb-3 flex items-center gap-2">
          <h2 className="min-w-0 flex-1 text-lg"><Who name={t.from} members={members} /> → <Who name={t.to} members={members} /> <b className="text-brick">{won(t.amount)}</b></h2>
          <button onClick={onClose} aria-label="닫기" className="compact flex h-9 w-9 items-center justify-center rounded-full text-ink/50 hover:bg-ink/10">✕</button>
        </div>
        <p className="mb-3 text-sm text-ink/60">{of(t.from)} 보낼 돈과 {of(t.to)} 받을 돈이 이렇게 나왔어요. 몫은 금액 ÷ 나눈 사람 수(원 단위 내림), 끝수는 낸 사람이 부담해요.</p>
        <div className="space-y-3">
          <Person p={t.from} rows={rows} members={members} cp={cp} cpLabel={cpLabel} />
          <Person p={t.to} rows={rows} members={members} cp={cp} cpLabel={cpLabel} />
        </div>
        {members.length > 2 && <p className="mt-3 text-xs text-ink/50">송금 횟수를 줄이려고 모두의 받을 돈·보낼 돈을 모아서 짝지어요. 그래서 같이 쓴 적이 적은 사람끼리 주고받기도 해요 (합은 같아요).</p>}
      </div>
    </div>
  );
}

// 정산 요청 글: 남은 송금 + 링크. 폰은 공유 창, PC 는 복사. 결과("sent" | "copied" | null)
// me: 이 기기의 내 이름 — 받는 줄에 내가 있으면 내 집 저금통의 송금 링크를 "💸 ○○에게 보내기"로 붙인다
// 내가 보낼 돈 카드: 집·영수증 맨 위. 정산 요청 링크로 들어와서 [보냈어요]를 찾아 헤매지 않게 (보낼 돈이 있을 때만)
export function OweCard({ owes, onSent }: { owes: Transfer[]; onSent: (t: Transfer) => void }) {
  if (!owes.length) return null;
  return (
    <div className="mb-3 space-y-2 rounded-2xl border-2 border-brick bg-white p-3">
      {owes.map((t) => (
        <div key={t.to} className="flex items-center gap-2">
          <p className="min-w-0 flex-1 text-sm"><b>{t.to}</b>에게 <b className="text-brick">{won(t.amount)}</b> 보낼 차례예요</p>
          <button onClick={() => onSent(t)} className="shrink-0 rounded-full bg-ink px-4 py-1.5 text-sm text-paper">보냈어요</button>
        </div>))}
    </div>);
}

export async function askToSettle(title: string, transfers: Transfer[], note = "", me = ""): Promise<"sent" | "copied" | null> {
  const url = location.origin + location.pathname + "#settle"; // #settle: 집은 2층 정산을 펼친 채 그 자리로
  const raw = me && transfers.some((x) => x.to === me) ? ((await authClient().auth.getSession()).data.session?.user.user_metadata?.pay_link as string | undefined)?.trim() : undefined;
  const pay = raw && (/^https?:\/\//i.test(raw) ? raw : /^[\w-]+(\.[\w-]+)+\/\S*$/.test(raw) ? `https://${raw}` : raw); // "qr.kakaopay.com/…" 처럼 https 없이 적어도 링크로
  // 카톡에서 링크가 눌리게: 주소는 글 안에 **자기 줄에 혼자**(앞뒤 글자·이모지 없이). 공유 창에 url 을 따로 주면 카톡이 글과 링크를
  // 따로 처리해 링크가 빠지거나 안 눌리는 일이 있어서 글 하나로만 보낸다
  const text = [`[${title}] 정산해주세요!`, note, ...transfers.map((x) => `· ${x.from} → ${x.to} ${won(x.amount)}`),
    pay && `\n💸 ${me}에게 보내기\n${pay}`, `\n보내고 나서 [보냈어요] 버튼을 눌러 주세요\n${url}`].filter(Boolean).join("\n");
  const canShare = typeof navigator.share === "function" && matchMedia("(pointer: coarse)").matches;
  try {
    if (canShare) { await navigator.share({ text }); return "sent"; }
    await navigator.clipboard.writeText(text); return "copied";
  } catch (e) {
    if ((e as Error).name === "AbortError") return null;
    try { await navigator.clipboard.writeText(text); return "copied"; } catch { return null; }
  }
}
