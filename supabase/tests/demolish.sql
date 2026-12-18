-- 집 철거(0031) 검증. 로컬: … 0030 → 0031 적용 후 psql -f.
-- 핵심: 입주민만 · 영수증 X · 다른 계정이 살면 X(이름만 있는 칸은 안 셈) · 이름이 같아야 · 다 나가면 철거 → 딸린 것 cascade
\set ON_ERROR_STOP on
begin;
create function pg_temp.gone(t uuid) returns boolean language sql security definer as 'select not exists (select 1 from trips where id = t) and not exists (select 1 from seats where trip_id = t) and not exists (select 1 from places where trip_id = t)';
create temp table ctx (t uuid, r uuid, a uuid default '11111111-1111-4111-8111-111111111111', b uuid default '22222222-2222-4222-8222-222222222222', c uuid default '33333333-3333-4333-8333-333333333333');
grant all on ctx to anon, authenticated;
set local role anon;
select set_config('request.headers','{}',true);
insert into ctx (t, r) values (create_trip('강릉','2026-11-01','2026-11-02', array['지수','민호','서연']), create_receipt('회식','2026-12-10', array['지수','민호']));
set local role authenticated;
select set_config('app.uid', (select a::text from ctx), true); select claim_seat((select t from ctx), 0); select claim_seat((select r from ctx), 0);
select set_config('app.uid', (select b::text from ctx), true); select claim_seat((select t from ctx), 1);
select set_config('request.headers', json_build_object('x-trip-id',(select t from ctx))::text, true);
insert into places (trip_id, day, pos, name, updated_by) values ((select t from ctx), 1, 1024, '초당순두부', '지수');
do $$ begin
  -- c: 입주 안 함
  perform set_config('app.uid', (select c::text from ctx), true);
  begin perform demolish_trip((select t from ctx), '강릉'); raise exception 'outsider'; exception when insufficient_privilege then null; end;
  -- a: 민호(b)가 살고 있음 (서연은 이름만이라 안 셈)
  perform set_config('app.uid', (select a::text from ctx), true);
  begin perform demolish_trip((select t from ctx), '강릉'); raise exception 'others live'; exception when sqlstate '55000' then null; end;
  begin perform demolish_trip((select r from ctx), '회식'); raise exception 'receipt'; exception when insufficient_privilege then null; end;
  -- b 이사 나감 → a 혼자
  perform set_config('app.uid', (select b::text from ctx), true);
  perform release_seat((select t from ctx), 1);
  perform set_config('app.uid', (select a::text from ctx), true);
  begin perform demolish_trip((select t from ctx), '강릉 '); exception when others then raise exception 'trim should pass: %', sqlerrm; end;
  assert pg_temp.gone((select t from ctx)), 'house and children gone';
end $$;
-- 이름 틀림 (새 집으로)
set local role anon;
update ctx set t = create_trip('제주','2026-12-01','2026-12-02', array['지수']);
set local role authenticated;
select set_config('app.uid', (select a::text from ctx), true); select claim_seat((select t from ctx), 0);
do $$ begin
  begin perform demolish_trip((select t from ctx), '강릉'); raise exception 'mismatch'; exception when sqlstate '22023' then null; end;
  assert not pg_temp.gone((select t from ctx)), 'still there';
end $$;
select 'demolish ok';
rollback;
