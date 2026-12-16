// 푸시 보내기 (0027): DB 쪽지 트리거(pg_net)가 부른다. 비밀값(PUSH_SECRET = push_config.secret)이 맞을 때만,
// 받는 사람 구독들을 push_targets(비밀값)로 받아 web-push 로 보낸다. 사라진 구독(404/410)은 push_gone 으로 지운다. Supabase 비밀 키는 안 쓴다
import webpush from "web-push";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
type Body = { to_user: string; kind: string; trip_id: string | null; body: { trip?: string; from_name?: string; to_name?: string; to_slot?: number; from_slot?: number; answer?: boolean; text?: string; path?: string } };

// 알림 글: [집 이름] 한 줄 (사용자 말투)
function note({ kind, trip_id, body: b }: Body) {
  const t = b.trip ? `[${b.trip}] ` : "", home = trip_id ? `/t/${trip_id}` : "/me";
  if (kind === "swap_ask") return { title: "호실 바꾸기 요청", body: `${t}${b.from_name}이(가) ${301 + (b.from_slot ?? 0)}호랑 바꾸자고 해요`, url: home };
  if (kind === "swap_result") return { title: "호실 바꾸기", body: `${t}${b.to_name}이(가) ${b.answer ? "호실을 바꿔 줬어요" : "이번엔 그대로 두고 싶대요"}`, url: home };
  if (kind === "bill") return { title: "정산해주세요!", body: `${t}${b.from_name}에게 보낼 돈이 있어요`, url: b.path ?? home };
  if (kind === "guest") return { title: "방명록", body: `${t}${b.from_name}: ${b.text ?? ""}`, url: b.path ?? home };
  return { title: "3F", body: `${t}새 쪽지가 왔어요`, url: "/me" };
}

export async function POST(req: Request) {
  const secret = process.env.PUSH_SECRET, pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY, priv = process.env.VAPID_PRIVATE_KEY;
  if (!secret || !pub || !priv || req.headers.get("x-push-secret") !== secret) return new Response("no", { status: 401 });
  const msg = (await req.json()) as Body;
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
  const { data } = await db.rpc("push_targets", { p_secret: secret, p_user: msg.to_user });
  const subs = (data ?? []) as { endpoint: string; p256dh: string; auth: string }[];
  webpush.setVapidDetails("https://f-f-f.vercel.app", pub, priv);
  const payload = JSON.stringify(note(msg));
  await Promise.all(subs.map((s) => webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 86400 })
    .catch((e: { statusCode?: number }) => { if (e.statusCode === 404 || e.statusCode === 410) return db.rpc("push_gone", { p_secret: secret, p_endpoint: s.endpoint }); })));
  return Response.json({ sent: subs.length });
}
