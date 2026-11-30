-- 로컬 plain Postgres 검증: psql -f ../../boxing_gym/supabase/tests/local_shim.sql 후 0001, 0002 적용, 이 파일 실행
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
-- 4F 사랑방(0002): 게시 → 고정 → 철거 → 원상복구
insert into memos (trip_id, text, created_by, updated_by) select id,'체크인 15시','민수','민수' from t;
update memos set pinned = true, updated_by = '지은';
select remove_row('memos',(select id from memos),'철수');
do $$ begin
  assert (select count(*) from memos) = 0, 'memo not removed';
  assert (select count(*) from history where tbl='memos') = 3, 'memo history';
  assert (select actor from history where tbl='memos' and op='DELETE') = '철수', 'memo delete actor';
end $$;
select revert_history((select id from history where tbl='memos' and op='DELETE'),'나');
do $$ begin
  assert (select pinned from memos) and (select created_by from memos) = '민수' and (select updated_by from memos) = '나', 'memo restore';
end $$;
select revert_history((select min(id) from history where tbl='memos' and op='INSERT'),'나');   -- 게시 되돌리기 = 삭제
do $$ begin assert (select count(*) from memos) = 0, 'memo insert revert'; end $$;
-- 다른 방은 안 보임
select set_config('request.headers', json_build_object('x-trip-id',gen_random_uuid())::text, true);
do $$ begin
  assert (select count(*) from places)=0 and (select count(*) from history)=0 and (select count(*) from trips)=0
    and (select count(*) from memos)=0, 'leak';
end $$;
rollback;
\echo RLS/HISTORY OK
