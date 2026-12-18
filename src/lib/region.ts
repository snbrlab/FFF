// 해외 집: 나라 코드(소문자 2자) → 이름·국기·집 모양·현지 통화·빈 지도 가운데. 'kr' = 국내(카카오 지도)
export type Look = "kr" | "jp" | "cn" | "eu" | "us" | "sea" | "mn" | "me";

// 집 짓기 칩에 먼저 보이는 나라 (나머지는 "다른 나라" 목록)
export const FREQUENT = ["jp", "tw", "vn", "th", "ph", "my", "id", "sg", "hk", "cn", "us", "gu", "fr", "it", "es", "gb"];

const EURO = "at be hr cy ee fi fr de gr ie it lv lt lu mt nl pt sk si es".split(" ");
const EUROPE = [...EURO, ..."gb ch cz hu pl dk se no is ro bg rs ba me al mk ad mc sm va li".split(" ")];
const LOOKS: Record<Exclude<Look, "kr">, string[]> = {
  jp: ["jp"],
  cn: ["cn", "tw", "hk", "mo"],
  eu: EUROPE,
  us: ["us", "ca", "au", "nz"],
  sea: ["vn", "th", "ph", "id", "my", "sg", "kh", "la", "mm", "bn", "gu", "mp", "pw", "mv", "fj", "lk"], // 괌·사이판·팔라우·몰디브·피지·스리랑카 = 휴양지라 초가 (12-18)
  mn: ["mn", "kz", "uz", "kg"], // 몽골 게르 (중앙아시아 같이)
  me: ["ae", "qa", "sa", "om", "bh", "kw", "jo", "eg", "ma", "tn", "tr"], // 중동 돔 지붕 (튀르키예는 유럽 → 돔, 12-18)
};
export const lookOf = (r?: string | null): Look =>
  (Object.keys(LOOKS) as Exclude<Look, "kr">[]).find((k) => LOOKS[k].includes(r ?? "")) ?? "kr"; // 그 밖 나라 = 국내 모양 + 국기

const CUR: Record<string, string> = { kr: "KRW", jp: "JPY", tw: "TWD", vn: "VND", th: "THB", ph: "PHP", sg: "SGD", hk: "HKD", mo: "MOP",
  cn: "CNY", us: "USD", gu: "USD", mp: "USD", ca: "CAD", au: "AUD", nz: "NZD", gb: "GBP", ch: "CHF", cz: "CZK", hu: "HUF", pl: "PLN",
  dk: "DKK", se: "SEK", no: "NOK", is: "ISK", tr: "TRY", id: "IDR", my: "MYR", kh: "USD", la: "LAK", mm: "MMK", mn: "MNT", in: "INR",
  ae: "AED", qa: "QAR", sa: "SAR", om: "OMR", jo: "JOD", kz: "KZT", uz: "UZS", mv: "MVR", fj: "FJD", lk: "LKR", mx: "MXN", br: "BRL", eg: "EGP", ma: "MAD", ...Object.fromEntries(EURO.map((c) => [c, "EUR"])) };
export const currencyOf = (r: string) => CUR[r] ?? "USD"; // 모르는 나라는 달러 (가계부에서 통화를 고를 수 있다)

// 빈 구글 지도의 가운데 [위도, 경도, 줌] (장소를 넣으면 핀에 맞춘다)
const CENTER: Record<string, [number, number, number]> = { jp: [36.2, 138.3, 5], tw: [23.7, 121, 7], vn: [16, 107.8, 5], th: [15.5, 101, 5],
  ph: [12.5, 122, 5], sg: [1.35, 103.82, 11], hk: [22.32, 114.17, 10], cn: [35, 104, 4], us: [39, -98, 3], gu: [13.45, 144.78, 10],
  fr: [46.5, 2.5, 5], it: [42.5, 12.5, 5], es: [40, -3.7, 5], gb: [54, -2.5, 5],
  // 자주 가는 곳 밖이어도 많이 가는 나라
  mo: [22.19, 113.55, 12], my: [3.5, 108, 5], id: [-2.5, 118, 4], kh: [12.5, 105, 6], la: [18.5, 103, 6], mm: [19.5, 96.5, 5], bn: [4.5, 114.7, 9],
  mn: [46.8, 103, 4], in: [22, 79, 4], ae: [24.3, 54.3, 7], tr: [39, 35, 5], eg: [26.8, 30.8, 5], ma: [31.8, -7.1, 5],
  au: [-25.5, 134, 3], nz: [-41.5, 172.5, 5], mp: [15.2, 145.75, 10], ca: [56, -96, 3], mx: [23.6, -102.5, 4], br: [-14, -52, 3],
  de: [51.1, 10.4, 5], ch: [46.8, 8.2, 7], at: [47.6, 14.1, 6], cz: [49.8, 15.5, 6], nl: [52.2, 5.3, 7], be: [50.6, 4.6, 7], pt: [39.6, -8, 6],
  gr: [38.6, 23.5, 6], hu: [47.2, 19.5, 6], hr: [44.8, 16.3, 6], pl: [52, 19.2, 5], dk: [56, 10, 6], se: [62, 15, 4], no: [64, 12, 4],
  fi: [64.5, 26, 4], is: [64.9, -18.6, 6], ie: [53.4, -8, 6] };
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
