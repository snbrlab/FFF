-- 로컬 plain Postgres 검증: psql -f ../../boxing_gym/supabase/tests/local_shim.sql 후 0001 적용, 이 파일 실행
\set ON_ERROR_STOP on
do $$ begin
  if not exists (select 1 from pg_roles where rolname='anon') then create role anon; end if;
end $$;
begin;
set local role anon;
select set_config('request.headers','{}',true);
create temp table t as select create_trip('테스트','2026-12-01','2026-12-02',array['나','민수','지은','철수']) id;
reset role;
select set_config('request.headers', json_build_object('x-trip-id',(select id from t))::text, true);
set local role anon;

insert into places (trip_id, day, name, updated_by) select id,1,'성수 카페','나' from t;
update places set time='14:00', updated_by='민수';
update places set time='14:00', updated_by='지은';            -- 변화 없음 → 기록 안 됨
insert into expenses (trip_id,title,amount,paid_by,split_among,updated_by)
  select id,'점심',40000,'나',array['나','민수','지은','철수'],'나' from t;
select remove_row('places',(select id from places),'철수');

do $$ declare n int; begin
  select count(*) into n from history;
  assert n = 4, 'history rows expected 4 got '||n;          -- ins, upd, ins(exp), del
end $$;
-- 되돌리기: 삭제 복원
select revert_history((select max(id) from history where tbl='places' and op='DELETE'),'지은');
do $$ begin
  assert (select time from places) = '14:00', 'restore failed';
  assert (select updated_by from places) = '지은';
end $$;
-- 다른 방은 안 보임
select set_config('request.headers', json_build_object('x-trip-id',gen_random_uuid())::text, true);
do $$ begin
  assert (select count(*) from places)=0 and (select count(*) from history)=0 and (select count(*) from trips)=0, 'leak';
end $$;
rollback;
\echo RLS/HISTORY OK
