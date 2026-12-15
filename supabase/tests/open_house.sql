-- 집들이(0021) 검증. 로컬: local_shim → storage_shim → 0001~0009 → 0012 → 0013 → 0015~0018 → 0020 → 0021 적용 후 psql -f.
-- 핵심: 입주민만 만들고 닫음 · 로그인 없이(anon, 헤더 없이) 구경 · 고른 층만 · 응답 어디에도 집 id 없음 · 닫으면 null
\set ON_ERROR_STOP on
begin;
create temp table ctx (t uuid, a uuid default '11111111-1111-4111-8111-111111111111', b uuid default '22222222-2222-4222-8222-222222222222', c text, c2 text);
grant all on ctx to anon, authenticated;
set local role anon;
select set_config('request.headers','{}',true);
insert into ctx (t) values (create_trip('강릉','2026-12-20','2026-12-21', array['지수','민호']));
select set_config('request.headers', json_build_object('x-trip-id',(select t from ctx))::text, true);
insert into places (trip_id, day, pos, name, updated_by) values ((select t from ctx), 1, 1024, '초당순두부', '지수'), ((select t from ctx), 0, 1024, '안목해변', '지수');
insert into expenses (trip_id, title, amount, paid_by, split_among, day, updated_by) values ((select t from ctx), '회', 60000, '지수', array['지수','민호'], 1, '지수');
insert into memos (trip_id, text, photo, created_by, updated_by) values ((select t from ctx), '', (select t from ctx)::text || '/x.jpg', '지수', '지수');

set local role authenticated;
select set_config('request.headers','{}',true);
-- 입주 안 한 사람은 못 만든다
select set_config('app.uid', (select b::text from ctx), true);
do $$ begin
  begin perform open_house((select t from ctx), array['1F']); raise exception 'non-member opened'; exception when insufficient_privilege then null; end;
end $$;
select set_config('app.uid', (select a::text from ctx), true);
select claim_seat((select t from ctx), 0);
update ctx set c = open_house(t, array['1F','4F']), c2 = open_house(t, array['2F','3F']);
do $$ begin
  begin perform open_house((select t from ctx), array['5F']); raise exception 'bad floor'; exception when check_violation then null; end;
end $$;

-- 로그인 없이 구경
set local role anon;
select set_config('app.uid', '', true);
do $$ declare v jsonb := visit_house((select c from ctx)); w jsonb := visit_house((select c2 from ctx)); begin
  assert v->'trip'->>'name' = '강릉', 'name';
  assert jsonb_array_length(v->'places') = 2, '1F+4F places';
  assert jsonb_array_length(v->'expenses') = 0 and jsonb_array_length(v->'history') = 0, 'hidden floors empty';
  assert (v->'memos'->0->>'has_photo')::boolean and not (v->'memos'->0 ? 'photo'), 'photo stripped';
  assert jsonb_array_length(w->'places') = 0 and jsonb_array_length(w->'expenses') = 1 and jsonb_array_length(w->'history') > 0, '2F+3F';
  assert position((select t from ctx)::text in v::text) = 0 and position((select t from ctx)::text in w::text) = 0, 'trip id leaked';
  assert visit_house('nope') is null, 'unknown code';
  -- 구경꾼은 못 닫는다, 집 데이터 직접 못 읽는다(헤더 없음)
  begin perform close_open_houses((select t from ctx)); raise exception 'anon closed'; exception when insufficient_privilege then null; end;
  assert (select count(*) from places) = 0, 'anon reads places without header';
end $$;

set local role authenticated;
select set_config('app.uid', (select a::text from ctx), true);
do $$ begin
  assert close_open_houses((select t from ctx)) = 2, 'closed 2';
  assert visit_house((select c from ctx)) is null, 'closed link';
end $$;
select 'open_house ok';
rollback;
