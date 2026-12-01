-- 집을 열 때 요청 6개(방·장소·지출·메모·일지·방문)를 한 번의 왕복으로.
-- SECURITY INVOKER(기본값)라 호출자(anon)의 RLS 가 그대로 적용된다 → x-trip-id 헤더의 방 데이터만 나온다.
-- 앱은 이 함수가 없으면(0009 적용 전) 예전 방식(6개 쿼리)으로 돌아가므로 적용 순서는 상관없다.
create or replace function trip_snapshot() returns jsonb language sql stable as $$
  select jsonb_build_object(
    'trip',     (select to_jsonb(t) from trips t limit 1),
    'places',   coalesce((select jsonb_agg(to_jsonb(p)) from places p), '[]'::jsonb),
    'expenses', coalesce((select jsonb_agg(to_jsonb(e) order by e.updated_at desc) from expenses e), '[]'::jsonb),
    'memos',    coalesce((select jsonb_agg(to_jsonb(m) order by m.created_at desc) from memos m), '[]'::jsonb),
    'history',  coalesce((select jsonb_agg(to_jsonb(h) order by h.id desc) from (select * from history order by id desc limit 200) h), '[]'::jsonb),
    'visits',   coalesce((select jsonb_agg(to_jsonb(v)) from visits v), '[]'::jsonb)
  )
$$;
grant execute on function trip_snapshot to anon;
