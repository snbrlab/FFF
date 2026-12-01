-- 사랑방 사진(0012) 검증. 로컬: local_shim.sql(boxing_gym) → storage_shim.sql → 0001~0009 → 0012 적용 후 psql -f.
-- 핵심: 있는 집 폴더에만 올릴 수 있고, 집마다 파일 200개(사진 100장) 상한, 앱은 목록 조회 불가, 사진만 있는 메모 허용, 정리 대상 계산.
\set ON_ERROR_STOP on
begin;
create temp table ctx (t uuid, t2 uuid);
grant all on ctx to anon;
set local role anon;
select set_config('request.headers','{}',true);
insert into ctx (t) values (create_trip('강릉','2026-12-06','2026-12-07', array['나','민수']));
update ctx set t2 = create_trip('제주','2027-01-01','2027-01-02', array['나']);

-- 1) 있는 집 폴더에는 올라가고, 없는 집 폴더는 막힌다
insert into storage.objects (bucket_id, name, metadata) select 'memo-photos', t || '/a.jpg', '{"size":300000}' from ctx;
insert into storage.objects (bucket_id, name, metadata) select 'memo-photos', t || '/a_t.jpg', '{"size":30000}' from ctx;
do $$ begin
  begin insert into storage.objects (bucket_id, name) values ('memo-photos', gen_random_uuid() || '/x.jpg'); raise exception 'should fail';
  exception when insufficient_privilege then null; end;
  begin insert into storage.objects (bucket_id, name) values ('memo-photos', 'x.jpg'); raise exception 'should fail';   -- 폴더 없음
  exception when insufficient_privilege then null; end;
end $$;
-- 2) 앱(anon)은 목록을 못 본다 (select 정책 없음)
do $$ begin assert (select count(*) from storage.objects) = 0, 'list leak'; end $$;

-- 3) 상한: 파일 200개까지 (198개 더 → 200개, 201번째는 막힘)
reset role;
insert into storage.objects (bucket_id, name) select 'memo-photos', (select t from ctx) || '/p' || g || '.jpg' from generate_series(1, 198) g;
set local role anon;
do $$ begin
  begin insert into storage.objects (bucket_id, name) select 'memo-photos', t || '/over.jpg' from ctx; raise exception 'should fail';
  exception when insufficient_privilege then null; end;
end $$;
insert into storage.objects (bucket_id, name) select 'memo-photos', t2 || '/ok.jpg' from ctx;   -- 다른 집은 상관없음

-- 4) 메모: 사진만 있어도 되고, 글도 사진도 없으면 안 된다
select set_config('request.headers', json_build_object('x-trip-id',(select t from ctx))::text, true);
insert into memos (trip_id, text, photo, created_by, updated_by) select t, '', t || '/a', '나', '나' from ctx;
do $$ begin
  begin insert into memos (trip_id, text, created_by, updated_by) select t, '', '나', '나' from ctx; raise exception 'should fail';
  exception when check_violation then null; end;
end $$;

-- 5) 정리 대상(운영자 함수, 앱 권한으로는 못 부름)
do $$ begin
  begin perform public.orphan_photos(30); raise exception 'should fail';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ declare n int; begin
  -- 쓰이는 사진(a)은 아니고, 하루 안 된 미사용 파일(p1…)도 아직은 아님
  assert not exists (select 1 from public.orphan_photos(30) where base = (select t from ctx) || '/a'), 'live photo flagged';
  assert (select count(*) from public.orphan_photos(30)) = 0, 'fresh unused flagged';
  -- 이틀 지난 미사용 파일은 정리 대상
  update storage.objects set created_at = now() - interval '2 days' where name like '%/p1.jpg';
  assert exists (select 1 from public.orphan_photos(30) where base like '%/p1'), 'old unused not flagged';
  -- 메모를 철거하면 30일 동안은 남기고(원상복구), 그 뒤엔 정리
  perform set_config('request.headers', json_build_object('x-trip-id',(select t from ctx))::text, true);
  perform remove_row('memos', (select id from memos limit 1), '나');
  assert not exists (select 1 from public.orphan_photos(30) where base = (select t from ctx) || '/a'), 'recently deleted flagged';
  update history set at = now() - interval '31 days' where tbl = 'memos' and op = 'DELETE';
  assert exists (select 1 from public.orphan_photos(30) where base = (select t from ctx) || '/a'), 'old deleted not flagged';
  -- 집을 지우면 그 집 사진은 전부 정리 대상
  delete from trips where id = (select t2 from ctx);
  assert exists (select 1 from public.orphan_photos(30) where base like (select t2::text from ctx) || '/%'), 'deleted trip not flagged';
  select count(*) into n from public.photo_usage(); assert n >= 1, 'usage';
end $$;
rollback;
\echo PHOTOS OK
