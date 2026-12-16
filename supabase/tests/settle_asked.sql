-- 정산 요청 시각(0025) 검증: 링크 헤더로 그 집만 기록 · 다른 집은 안 바뀜 · 스냅샷에 실림
\set ON_ERROR_STOP on
begin;
create temp table ctx (t uuid, u uuid);
grant all on ctx to anon, authenticated;
set local role anon;
select set_config('request.headers','{}',true);
insert into ctx (t, u) values (create_trip('강릉','2026-12-20','2026-12-21', array['지수','민호']), create_trip('부산','2026-12-20','2026-12-21', array['지수']));
select set_config('request.headers', json_build_object('x-trip-id',(select t from ctx))::text, true);
select ask_settle();
do $$ begin
  assert (trip_snapshot()->'trip'->>'settle_asked_at') is not null, 'snapshot has asked';
end $$;
select set_config('request.headers', json_build_object('x-trip-id',(select u from ctx))::text, true);
do $$ begin assert (trip_snapshot()->'trip'->>'settle_asked_at') is null, 'other trip untouched'; end $$;
select 'settle_asked ok';
rollback;
