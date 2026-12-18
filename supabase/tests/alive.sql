-- 꽂이 정리(0032) 검증. 로컬: … 0031 → 0032 적용 후 psql -f.
-- 핵심: 있는 id 만 돌려줌 · 찢긴(지운) 영수증은 빠짐 · 모르는 id 는 무시 · anon 가능
\set ON_ERROR_STOP on
begin;
create temp table ctx (a uuid, b uuid);
grant all on ctx to anon, authenticated;
set local role anon;
select set_config('request.headers','{}',true);
insert into ctx values (create_receipt('회식','2026-12-10', array['지수','민호']), create_receipt('생일','2026-12-11', array['지수']));
reset role;
delete from trips where id = (select b from ctx);
set local role anon;
do $$ begin
  assert alive_trips(array[(select a from ctx), (select b from ctx), gen_random_uuid()]) = array[(select a from ctx)], 'only alive';
  assert alive_trips('{}') = '{}', 'empty';
end $$;
select 'alive ok';
rollback;
