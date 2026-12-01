// 사랑방 사진: 폰에서 줄여서 올린다 (0012_memo_photos.sql). 원본은 안 올린다.
//  큰 사진 = 긴 변 1440px, 350KB 넘으면 화질을 낮춰 다시. 썸네일 = 480px. 둘 다 JPEG.
//  캔버스에 다시 그리면 위치 정보(EXIF GPS)가 빠진다. 사진 방향은 브라우저가 EXIF 대로 돌려서 그린다.
import { tripClient } from "./supabase";

const BUCKET = "memo-photos";
const BIG = 1440, THUMB = 480, TARGET = 350 * 1024;

export const photoUrl = (base: string, thumb = false) =>
  `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${base}${thumb ? "_t" : ""}.jpg`;

async function load(file: File): Promise<HTMLImageElement> {
  const img = new Image();
  img.decoding = "async";
  img.src = URL.createObjectURL(file);
  try { await img.decode(); } catch { URL.revokeObjectURL(img.src); throw new Error("이 사진 형식은 열 수 없어요 (JPEG·PNG·HEIC 사진으로 골라 주세요)"); }
  return img;
}
function draw(img: HTMLImageElement, max: number, quality: number): Promise<Blob> {
  const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement("canvas");
  c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("사진을 줄이지 못했어요"))), "image/jpeg", quality));
}

// 고른 사진 → { big, thumb }. 큰 사진이 목표보다 크면 화질을 단계적으로 낮춘다
export async function shrink(file: File): Promise<{ big: Blob; thumb: Blob }> {
  const img = await load(file);
  try {
    let big = await draw(img, BIG, 0.82);
    for (const q of [0.72, 0.62, 0.52]) { if (big.size <= TARGET) break; big = await draw(img, BIG, q); }
    return { big, thumb: await draw(img, THUMB, 0.75) };
  } finally { URL.revokeObjectURL(img.src); }
}

// 올리고 memos.photo 에 넣을 경로('<trip>/<uuid>')를 돌려준다. 상한(집마다 100장)에 걸리면 알기 쉬운 문구로
export async function uploadPhoto(tripId: string, p: { big: Blob; thumb: Blob }): Promise<string> {
  const base = `${tripId}/${crypto.randomUUID()}`;
  const st = tripClient(tripId).storage.from(BUCKET);
  for (const [name, blob] of [[`${base}.jpg`, p.big], [`${base}_t.jpg`, p.thumb]] as const) {
    const { error } = await st.upload(name, blob, { contentType: "image/jpeg", cacheControl: "31536000", upsert: false });
    if (error) throw new Error(/row-level security|policy/i.test(error.message)
      ? "이 집에 붙일 수 있는 사진(100장)이 다 찼어요" : /bucket not found/i.test(error.message)
      ? "사진 기능을 쓰려면 DB 업데이트(0012_memo_photos.sql)가 먼저 필요해요" : error.message);
  }
  return base;
}
