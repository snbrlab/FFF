export type Trip = { id: string; name: string; start_date: string; end_date: string; members: string[] };
export type Place = { id: string; trip_id: string; day: number; pos: number; name: string; address: string | null;
  lat: number | null; lng: number | null; kakao_id: string | null; time: string | null; memo: string | null;
  updated_by: string; updated_at: string };
export type Expense = { id: string; trip_id: string; title: string; amount: number; paid_by: string;
  split_among: string[]; day: number | null; category: string | null; place_id: string | null;
  updated_by: string; updated_at: string };
export type Hist = { id: number; at: string; actor: string; tbl: "places" | "expenses"; row_id: string;
  op: "INSERT" | "UPDATE" | "DELETE"; old: Record<string, unknown> | null; new: Record<string, unknown> | null };
