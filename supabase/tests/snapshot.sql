-- trip_snapshot()(0009) 검증: 방 데이터가 한 번에 나오고, 헤더가 없거나 다른 방이면 비어 있다. 로컬 Postgres 에 0001~0009 를 적용한 뒤 psql -f 로 실행
\set ON_ERROR_STOP on
begin;
set local role anon;
select set_config('request.headers','{}',true);
create temp table t as select create_trip('방A','2026-12-01','2026-12-02',array['나','민수']) id union all select create_trip('방B','2026-12-01','2026-12-02',array['철수']);
reset role;
create temp table ids as select (select id from t offset 0 limit 1) a, (select id from t offset 1 limit 1) b;
grant select on ids to anon;
-- 방A 헤더로: 방A 데이터만
select set_config('request.headers', json_build_object('x-trip-id',(select a from ids))::text, true);
set local role anon;
insert into places (trip_id, day, name, updated_by) select a,1,'강릉역','나' from ids;
insert into expenses (trip_id,title,amount,paid_by,split_among,updated_by) select a,'점심',40000,'나',array['나','민수'],'나' from ids;
do $$ declare s jsonb; begin
  s := trip_snapshot();
  assert s->'trip'->>'name' = '방A', 'trip';
  assert jsonb_array_length(s->'places') = 1, 'places';
  assert jsonb_array_length(s->'expenses') = 1, 'expenses';
  assert jsonb_array_length(s->'history') = 2, 'history '||jsonb_array_length(s->'history');
  assert jsonb_array_length(s->'memos') = 0 and jsonb_array_length(s->'visits') = 0, 'empty arrays';
  assert (s->'expenses'->0->>'amount')::int = 40000, 'amount type';
end $$;
-- 헤더가 없거나 다른 방이면: 방 null + 빈 배열 (다른 방 데이터 안 샘)
select set_config('request.headers','{}',true);
do $$ declare s jsonb; begin s := trip_snapshot();
  assert s->'trip' = 'null'::jsonb and jsonb_array_length(s->'places')=0 and jsonb_array_length(s->'history')=0, 'no header leak'; end $$;
select set_config('request.headers', json_build_object('x-trip-id',gen_random_uuid())::text, true);
do $$ declare s jsonb; begin s := trip_snapshot();
  assert s->'trip' = 'null'::jsonb and jsonb_array_length(s->'expenses')=0, 'other room leak'; end $$;
rollback;
\echo SNAPSHOT OK
