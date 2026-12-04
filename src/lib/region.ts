// 해외 집: 나라 코드(소문자 2자) → 이름·국기·집 모양·현지 통화·빈 지도 가운데. 'kr' = 국내(카카오 지도)
export type Look = "kr" | "jp" | "cn" | "eu" | "us" | "sea";

// 집 짓기 칩에 먼저 보이는 나라 (나머지는 "다른 나라" 목록)
export const FREQUENT = ["jp", "tw", "vn", "th", "ph", "sg", "hk", "cn", "us", "gu", "fr", "it", "es", "gb"];

const EURO = "at be hr cy ee fi fr de gr ie it lv lt lu mt nl pt sk si es".split(" ");
const EUROPE = [...EURO, ..."gb ch cz hu pl dk se no is ro bg rs ba me al mk tr ad mc sm va li".split(" ")];
const LOOKS: Record<Exclude<Look, "kr">, string[]> = {
  jp: ["jp"],
  cn: ["cn", "tw", "hk", "mo"],
  eu: EUROPE,
  us: ["us", "ca", "gu", "mp", "au", "nz"],
  sea: ["vn", "th", "ph", "id", "my", "sg", "kh", "la", "mm", "bn"],
};
export const lookOf = (r?: string | null): Look =>
  (Object.keys(LOOKS) as Exclude<Look, "kr">[]).find((k) => LOOKS[k].includes(r ?? "")) ?? "kr"; // 그 밖 나라 = 국내 모양 + 국기

const CUR: Record<string, string> = { kr: "KRW", jp: "JPY", tw: "TWD", vn: "VND", th: "THB", ph: "PHP", sg: "SGD", hk: "HKD", mo: "MOP",
  cn: "CNY", us: "USD", gu: "USD", mp: "USD", ca: "CAD", au: "AUD", nz: "NZD", gb: "GBP", ch: "CHF", cz: "CZK", hu: "HUF", pl: "PLN",
  dk: "DKK", se: "SEK", no: "NOK", is: "ISK", tr: "TRY", id: "IDR", my: "MYR", kh: "USD", la: "LAK", mm: "MMK", mn: "MNT", in: "INR",
  ae: "AED", mx: "MXN", br: "BRL", eg: "EGP", ma: "MAD", ...Object.fromEntries(EURO.map((c) => [c, "EUR"])) };
export const currencyOf = (r: string) => CUR[r] ?? "USD"; // 모르는 나라는 달러 (가계부에서 통화를 고를 수 있다)

// 빈 구글 지도의 가운데 [위도, 경도, 줌] (장소를 넣으면 핀에 맞춘다)
const CENTER: Record<string, [number, number, number]> = { jp: [36.2, 138.3, 5], tw: [23.7, 121, 7], vn: [16, 107.8, 5], th: [15.5, 101, 5],
  ph: [12.5, 122, 5], sg: [1.35, 103.82, 11], hk: [22.32, 114.17, 10], cn: [35, 104, 4], us: [39, -98, 3], gu: [13.45, 144.78, 10],
  fr: [46.5, 2.5, 5], it: [42.5, 12.5, 5], es: [40, -3.7, 5], gb: [54, -2.5, 5] };
export const centerOf = (r: string): [number, number, number] => CENTER[r] ?? [30, 20, 2];

export const isAbroad = (r?: string | null) => !!r && r !== "kr";
export const flagOf = (r: string) => String.fromCodePoint(...[...r.toUpperCase()].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
export const nameOf = (r: string) => (r === "kr" ? "국내" : new Intl.DisplayNames(["ko"], { type: "region" }).of(r.toUpperCase()) ?? r);

// "다른 나라" 목록: AA~ZZ 중 이름이 있는 코드 (ponytail: 표를 따로 두지 않고 브라우저가 아는 지역 이름을 쓴다)
let all: { code: string; name: string }[] | null = null;
export function countries() {
  if (all) return all;
  const dn = new Intl.DisplayNames(["ko"], { type: "region", fallback: "none" }), A = 65, out = [];
  for (let i = 0; i < 26; i++) for (let j = 0; j < 26; j++) {
    const c = String.fromCharCode(A + i, A + j);
    const n = dn.of(c);
    if (n && !/^(EU|EZ|UN|ZZ|QO|XA|XB|KR|AQ)$/.test(c)) out.push({ code: c.toLowerCase(), name: n });
  }
  return (all = out.sort((a, b) => a.name.localeCompare(b.name, "ko")));
}
