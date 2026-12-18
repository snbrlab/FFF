// 푸시 보내기 (0027): DB 쪽지 트리거(pg_net)가 부른다. 비밀값(PUSH_SECRET = push_config.secret)이 맞을 때만,
// 받는 사람 구독들을 push_targets(비밀값)로 받아 web-push 로 보낸다. 사라진 구독(404/410)은 push_gone 으로 지운다. Supabase 비밀 키는 안 쓴다
import webpush from "web-push";
import { createHash } from "crypto";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
type Body = { to_user: string; kind: string; trip_id: string | null; body: { trip?: string; from_name?: string; to_name?: string; to_slot?: number; from_slot?: number; answer?: boolean; text?: string; path?: string; memo?: string; receipt?: boolean } };

// 알림 글 (0028): 제목 = 쪽지(친구가 보낸 글)면 "쪽지 · 이름", 나머지(앱이 알려 주는 것)는 "딩동". 본문 = [집 이름] 한 줄
function note({ kind, trip_id, body: b }: Body) {
  const t = b.trip ? `[${b.trip}] ` : "", home = trip_id ? `/t/${trip_id}` : "/me", ding = (body: string, url = home) => ({ title: "딩동", body, url });
  if (kind === "letter") return { title: `쪽지 · ${b.from_name ?? "친구"}`, body: b.text ?? "", url: "/me#mail" };
  if (kind === "swap_ask") return ding(`${t}${b.from_name}이(가) ${301 + (b.from_slot ?? 0)}호랑 호실을 바꾸자고 해요`);
  if (kind === "swap_result") return ding(`${t}${b.to_name}이(가) ${b.answer ? "호실을 바꿔 줬어요" : "이번엔 호실을 그대로 두고 싶대요"}`);
  if (kind === "bill") return ding(`${t}정산해주세요! ${b.from_name}에게 보낼 돈이 있어요`, b.path ?? home);
  if (kind === "guest") return ding(`${t}방명록 · ${b.from_name}: ${b.text ?? ""}`, b.path ?? home);
  if (kind === "memo") return ding(`${t}사랑방 새 메모 · ${b.from_name}: ${b.text ?? ""}`, b.path ?? home);
  if (kind === "reply") return ding(`${t}'${b.memo}' 메모에 인덱스 · ${b.from_name}: ${b.text ?? ""}`, b.path ?? home);
  if (kind === "house") return ding(`${t}${b.from_name}이(가) ${b.receipt ? "영수증" : "집"}에 초대했어요!`, b.path ?? home);
  return ding(`${t}새 소식이 있어요`, "/me#mail");
}

export async function POST(req: Request) {
  const secret = process.env.PUSH_SECRET, pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY, priv = process.env.VAPID_PRIVATE_KEY;
  if (!secret || !pub || !priv || req.headers.get("x-push-secret") !== secret) return new Response("no", { status: 401 });
  const msg = (await req.json()) as Body;
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
  const { data } = await db.rpc("push_targets", { p_secret: secret, p_user: msg.to_user });
  const subs = (data ?? []) as { endpoint: string; p256dh: string; auth: string }[];
  webpush.setVapidDetails("https://f-f-f.vercel.app", pub, priv);
  // tag = 같은 쪽지면 같은 값 → 한 폰에 두 번 도착해도 알림 하나로 겹친다
  const payload = JSON.stringify({ ...note(msg), tag: createHash("md5").update(JSON.stringify(msg)).digest("hex").slice(0, 16) });
  await Promise.all(subs.map((s) => webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 86400 })
    .catch((e: { statusCode?: number }) => { if (e.statusCode === 404 || e.statusCode === 410) return db.rpc("push_gone", { p_secret: secret, p_endpoint: s.endpoint }); })));
  return Response.json({ sent: subs.length });
}
