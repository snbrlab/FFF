// 사랑방 사진 용량 점검·정리 (운영자용, 서비스 키 필요). 기본은 미리보기만 하고, --go 를 붙여야 실제로 지운다.
//   node scripts/photo-cleanup.mjs            # 사용량 + 정리 대상 미리보기
//   node scripts/photo-cleanup.mjs --go       # 정리 대상 삭제
//   node scripts/photo-cleanup.mjs --days 14  # 철거 후 보관 기간(기본 30일, 이 기간 안이면 원상복구 때 사진이 돌아온다)
// 환경: .env 의 SUPABASE_URL, SUPABASE_SECRET (sb_secret_… — 서비스 키. 앱 코드에는 절대 넣지 않는다)
import fs from "node:fs";
import { createClient } from "@supabase/supabase-js";

for (const line of fs.existsSync(".env") ? fs.readFileSync(".env", "utf8").split("\n") : []) {
  const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/); if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
}
const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SECRET;
if (!url || !key) { console.error("SUPABASE_URL 과 SUPABASE_SECRET(서비스 키)이 필요해요 (.env)"); process.exit(1); }
const go = process.argv.includes("--go");
const days = Number(process.argv[process.argv.indexOf("--days") + 1]) || 30;
const db = createClient(url, key, { auth: { persistSession: false } });
const mb = (b) => `${(b / 1024 / 1024).toFixed(1)}MB`;

const usage = await db.rpc("photo_usage");
if (usage.error) { console.error("사용량 조회 실패:", usage.error.message); process.exit(1); }
const total = usage.data.reduce((a, r) => a + Number(r.bytes), 0), files = usage.data.reduce((a, r) => a + Number(r.files), 0);
console.log(`사용량: 파일 ${files}개 · ${mb(total)} (집 ${usage.data.length}곳, 무료 한도 약 1GB)`);
for (const r of usage.data.slice(0, 5)) console.log(`  ${r.trip}  사진 ${Math.ceil(r.files / 2)}장  ${mb(Number(r.bytes))}`);

const orphans = await db.rpc("orphan_photos", { p_days: days });
if (orphans.error) { console.error("정리 대상 조회 실패:", orphans.error.message); process.exit(1); }
const names = orphans.data.flatMap((r) => [`${r.base}.jpg`, `${r.base}_t.jpg`]);
console.log(`정리 대상: 사진 ${orphans.data.length}장 (지워진 집 · 철거 후 ${days}일 지난 메모 · 하루 넘게 안 쓰인 업로드)`);
for (const r of orphans.data.slice(0, 10)) console.log(`  ${r.base}`);
if (!go) { console.log(orphans.data.length ? "미리보기만 했어요. 지우려면 --go" : "지울 것이 없어요"); process.exit(0); }

let removed = 0;
for (let i = 0; i < names.length; i += 100) {
  const { data, error } = await db.storage.from("memo-photos").remove(names.slice(i, i + 100));
  if (error) { console.error("삭제 실패:", error.message); process.exit(1); }
  removed += data.length;
}
console.log(`지웠어요: 파일 ${removed}개`);
