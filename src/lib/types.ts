export type Trip = { id: string; name: string; start_date: string; end_date: string; members: string[] };
export type Place = { id: string; trip_id: string; day: number; pos: number; name: string; address: string | null;
  lat: number | null; lng: number | null; kakao_id: string | null; time: string | null; memo: string | null;
  created_by: string | null; updated_by: string; updated_at: string };
export type Expense = { id: string; trip_id: string; title: string; amount: number; paid_by: string;
  split_among: string[]; day: number | null; category: string | null; place_id: string | null;
  updated_by: string; updated_at: string };
export type Memo = { id: string; trip_id: string; text: string; pinned: boolean; created_by: string; created_at: string; parent_id: string | null;
  updated_by: string; updated_at: string };
export type Hist = { id: number; at: string; actor: string; tbl: "places" | "expenses" | "memos"; row_id: string;
  op: "INSERT" | "UPDATE" | "DELETE"; old: Record<string, unknown> | null; new: Record<string, unknown> | null };

// 개인 단지 (0010): my_complexes() 의 응답. members 의 첫 번째 이름 = 그 단지에서의 "나"
export type ComplexTrip = { id: string; name: string; start_date: string; end_date: string; members: string[] };
export type MyComplex = { id: string; name: string; members: string[]; trips: ComplexTrip[] };
