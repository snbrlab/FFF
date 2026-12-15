"use client";
// 내 집 견본: 실제 /me 화면(MyHome)에 가짜 데이터만 넣은 것. 로그인·DB 없이 로컬에서 볼 수 있다 (저장은 안 됨)
import MyHome from "@/components/MyHome";
import type { Book } from "@/lib/me";

const e = (id: string, title: string, krw: number, paid_by: string, split_among: string[], day: number, category: string | null = "식비") =>
  ({ id, title, krw, paid_by, split_among, day, category, updated_at: "2026-12-01T00:00:00Z" });
const book = (id: string, kind: "house" | "receipt", name: string, start: string, end: string, region: string, members: string[], exps: Book["exps"], places: Book["places"] = []): Book =>
  ({ id, kind, name, start, end, region, members, me: "지수", exps, places });
// 지도 견본: 장소(1일차~ · 좌표). 국내 = 카카오에서 찾은 곳, 해외 = 구글에서 찾은 곳
const pl = (id: string, name: string, lat: number, lng: number, day: number, g = false) => ({ id, name, lat, lng, day, address: null, kakao_id: g ? null : id, google_id: g ? id : null });
const demo: Book[] = [
  book("d1", "house", "강릉 1박 2일", "2026-11-28", "2026-11-29", "kr", ["지수", "민호", "서연"], [e("a", "숙소", 90000, "지수", ["지수", "민호", "서연"], 1, "숙소"), e("b", "저녁", 60000, "민호", ["지수", "민호", "서연"], 2)],
    [pl("k1", "초당순두부마을", 37.7905, 128.9145, 1), pl("k2", "안목해변 카페거리", 37.7722, 128.9473, 1), pl("k3", "경포대", 37.7956, 128.8966, 2)]),
  book("d2", "house", "도쿄 3박", "2026-12-10", "2026-12-13", "jp", ["하늘", "지수"], [e("c", "호텔", 360000, "하늘", ["하늘", "지수"], 1, "숙소"), e("d", "라멘", 18000, "지수", ["하늘", "지수"], 2)],
    [pl("g1", "센소지", 35.7148, 139.7967, 1, true), pl("g2", "이치란 시부야", 35.6618, 139.7016, 2, true)]),
  book("d3", "house", "세부 다이빙", "2026-10-03", "2026-10-06", "ph", ["지수", "유나", "민호"], [e("f", "다이빙", 300000, "유나", ["지수", "유나", "민호"], 2, "입장/체험"), e("g", "송금", 100000, "지수", ["유나"], 4, "정산")],
    [pl("g3", "모알보알 다이브샵", 9.9502, 123.3976, 2, true)]),
  book("d4", "house", "부산 1월", "2027-01-10", "2027-01-11", "kr", ["지수", "서연"], [e("j", "숙소 예약", 80000, "지수", ["지수", "서연"], 1, "숙소")]),
  book("r1", "receipt", "12/7 회식", "2026-12-07", "2026-12-07", "kr", ["지수", "도윤", "유나"], [{ ...e("h", "고깃집", 42000, "도윤", ["지수", "도윤", "유나"], 1, null), kakao_id: "12345678" }]),
  book("r2", "receipt", "서연 생일", "2026-12-02", "2026-12-02", "kr", ["지수", "서연", "민호"], [e("i", "케이크", 36000, "지수", ["지수", "민호"], 1, null)]),
];
export default function MeLab() { return <MyHome demo={demo} />; }
