-- 사랑방 집게 묶음(0013) 검증. 로컬: local_shim → storage_shim → 0001~0009 → 0012 → 0013 적용 후 psql -f.
-- 핵심: 묶기·풀기는 같은 방에서만, 공사 일지는 묶음 단위 한 줄(메모 이동은 안 남김), 풀린 뒤 철거 메모 원상복구도 오류 없음.
\set ON_ERROR_STOP on
begin;
create temp table ctx (t uuid, other uuid, b uuid, m1 uuid, m2 uuid, m3 uuid);
grant all on ctx to anon;
set local role anon;
select set_config('request.headers','{}',true);
insert into ctx (t, other) values (create_trip('강릉','2026-12-06','2026-12-07', array['나','민수']), create_trip('남의 집','2026-12-06','2026-12-07', array['x']));
select set_config('request.headers', json_build_object('x-trip-id',(select t from ctx))::text, true);
insert into memos (trip_id, text, created_by, updated_by) select t, '숙소1', '나', '나' from ctx;
insert into memos (trip_id, text, created_by, updated_by) select t, '숙소2', '나', '나' from ctx;
insert into memos (trip_id, text, created_by, updated_by) select t, '숙소3', '민수', '민수' from ctx;
update ctx set m1 = (select id from memos where text = '숙소1'), m2 = (select id from memos where text = '숙소2'), m3 = (select id from memos where text = '숙소3');
do $$ declare n0 int; begin
  select count(*) into n0 from history;
  -- 묶기: 묶음 INSERT 한 줄만 남고 메모 이동은 안 남는다
  update ctx set b = bundle_memos(array[m1, m2, m3], '숙소 후보', '나');
  assert (select count(*) from history) = n0 + 1, 'one history row for bundling';
  assert (select count(*) from memos where bundle_id = (select b from ctx)) = 3, 'bundled';
  assert (select cover_id from memo_bundles) = (select m1 from ctx), 'cover = first';
  -- 표지 바꾸기도 안 남는다, 이름 바꾸기는 남는다
  update memo_bundles set cover_id = (select m2 from ctx), updated_by = '민수';
  assert (select count(*) from history) = n0 + 1, 'cover change not logged';
  update memo_bundles set title = '숙소', updated_by = '민수';
  assert (select count(*) from history) = n0 + 2, 'rename logged';
  -- 한 장 빼기(낱장으로)도 안 남는다
  update memos set bundle_id = null, updated_by = '나' where id = (select m3 from ctx);
  assert (select count(*) from history) = n0 + 2, 'leave not logged';
  -- 두 장 미만이면 묶기 거부
  begin perform bundle_memos(array[(select m3 from ctx)], null, '나'); raise exception 'should fail';
  exception when others then if sqlerrm = 'should fail' then raise; end if; end;
  -- 스냅샷에 묶음이 실린다
  assert jsonb_array_length(trip_snapshot()->'bundles') = 1, 'snapshot bundles';
end $$;

-- 남의 방 메모는 내 헤더로 못 묶는다 (그 방 메모는 안 보이고 안 바뀜)
select set_config('request.headers', json_build_object('x-trip-id',(select other from ctx))::text, true);
insert into memos (trip_id, text, created_by, updated_by) select other, '남', 'x', 'x' from ctx;
select set_config('request.headers', json_build_object('x-trip-id',(select t from ctx))::text, true);
select bundle_memos(array[(select m1 from ctx), (select id from memos where text = '남')], null, '나') is not null;   -- 내 메모만 옮겨짐
reset role;
do $$ begin assert (select bundle_id from memos where text = '남') is null, 'cross-trip bundle'; end $$;
set local role anon;

-- 풀기 → 철거 → 원상복구: 묶음이 없어도 오류 없이 돌아온다
select set_config('request.headers', json_build_object('x-trip-id',(select t from ctx))::text, true);
select unbundle((select b from ctx), '나');
do $$ declare hid bigint; begin
  assert (select count(*) from memo_bundles where id = (select b from ctx)) = 0, 'unbundled';
  assert exists (select 1 from history where tbl = 'memo_bundles' and op = 'DELETE' and actor = '나'), 'unbundle logged with actor';
  perform remove_row('memos', (select m2 from ctx), '나');
  select max(id) into hid from history where tbl = 'memos' and op = 'DELETE';
  perform revert_history(hid, '민수');
  assert exists (select 1 from memos where id = (select m2 from ctx)), 'reverted';
end $$;
rollback;
\echo BUNDLES OK
