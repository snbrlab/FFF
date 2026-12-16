export type Trip = { id: string; name: string; start_date: string; end_date: string; members: string[]; settle_asked_at?: string | null; // 0025: 정산 요청 시각
  region?: string; currency?: string; rates?: Record<string, { r: number; by: string; at: string }> | null;
  kind?: "house" | "receipt" }; // 0015 해외 집 · 0016 영수증 (적용 전이면 없음 = 국내 집)
export type Place = { id: string; trip_id: string; day: number; pos: number; name: string; address: string | null;
  lat: number | null; lng: number | null; kakao_id: string | null; google_id?: string | null; time: string | null; memo: string | null;
  created_by: string | null; updated_by: string; updated_at: string };
export type Expense = { id: string; trip_id: string; title: string; amount: number; currency?: string; time?: string | null; kakao_id?: string | null; paid_by: string;
  paid_among?: string[] | null; split_among: string[]; day: number | null; category: string | null; place_id: string | null;
  updated_by: string; updated_at: string };
export type Memo = { id: string; trip_id: string; text: string; pinned: boolean; created_by: string; created_at: string; parent_id: string | null; photo?: string | null; bundle_id?: string | null;
  updated_by: string; updated_at: string };
// 사랑방 집게 묶음 (0013)
export type Bundle = { id: string; trip_id: string; title: string | null; cover_id: string | null; created_by: string; created_at: string; updated_by: string; updated_at: string };
export type Hist = { id: number; at: string; actor: string; tbl: "places" | "expenses" | "memos" | "memo_bundles"; row_id: string;
  op: "INSERT" | "UPDATE" | "DELETE"; old: Record<string, unknown> | null; new: Record<string, unknown> | null };
