-- 영수증 (docs/RECEIPT_PLAN.md): 하루 모임 정산. 집과 같은 표(trips)에 kind 만 다르게 → 지출·정산·이력·원상복구·헤더 RLS·trip_snapshot 그대로.
-- trip_snapshot 은 to_jsonb 라 새 칸이 자동으로 실린다 → 재정의하지 않는다. create_trip 도 안 건드린다(인자를 바꾸면 또 drop·재생성).

alter table trips add column kind text not null default 'house' check (kind in ('house', 'receipt'));

-- 영수증 항목: 시간(선택) · 카카오 장소 id(📍 로 고른 가게, 선택). 장소 표(places)를 거치지 않는다
-- ponytail: places 행을 만들면 일지에 "장소 추가"가 따로 남고 항목을 지워도 장소가 남아서, 지출에 칸 두 개만 둔다
alter table expenses add column time time;
alter table expenses add column kakao_id text;

create function create_receipt(p_name text, p_date date, p_members text[])
returns uuid language sql security definer as $$
  insert into trips (name, start_date, end_date, members, kind)
  values (p_name, p_date, p_date, p_members, 'receipt') returning id
$$;
grant execute on function create_receipt to anon;
