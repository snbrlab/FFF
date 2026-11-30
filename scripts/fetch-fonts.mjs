// 빌드 전에 폰트 원본을 받아 src/app/fonts/ 에 둔다 (npm prebuild).
// 폰트 라이선스가 "파일 재배포 금지"라 공개 저장소에는 폰트를 올리지 않는다.
// 대신 Supabase Storage 버킷에 원본을 올려 두고, 빌드 때 FONT_BASE_URL 에서 받는다.
// 로컬에 이미 파일이 있으면 아무것도 안 한다.
import fs from "node:fs";
import path from "node:path";

const FONTS = ["LeeSeoyun-Regular.ttf", "Cloudsofa_namgim-Regular.ttf"]; // src/app/layout.tsx 와 같은 이름
const dir = path.join(process.cwd(), "src/app/fonts");
const missing = FONTS.filter((f) => !fs.existsSync(path.join(dir, f)));
if (!missing.length) process.exit(0);

const base = process.env.FONT_BASE_URL?.replace(/\/$/, "");
if (!base) {
  console.error(`폰트 없음: ${missing.join(", ")}\n→ src/app/fonts/ 에 원본을 넣거나 FONT_BASE_URL(폰트 버킷 주소)을 설정하세요.`);
  process.exit(1);
}
fs.mkdirSync(dir, { recursive: true });
for (const f of missing) {
  const res = await fetch(`${base}/${encodeURIComponent(f)}`);
  if (!res.ok) { console.error(`폰트 다운로드 실패 ${f}: HTTP ${res.status}`); process.exit(1); }
  fs.writeFileSync(path.join(dir, f), Buffer.from(await res.arrayBuffer()));
  console.log(`폰트 받음 ${f}`);
}
