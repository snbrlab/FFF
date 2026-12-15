-- 방명록(0022) 검증. 로컬: … 0021 → 0022 적용 후 psql -f.
-- 핵심: 손님(anon)이 코드로 쓰기 · 4F 집들이만 메모 인덱스 · 다른 집 메모 X · 닫힌 링크 X · 입주민만 읽기(집 id)·지우기 · 집 id 안 샘
\set ON_ERROR_STOP on
begin;
create temp table ctx (t uuid, t2 uuid, a uuid default '11111111-1111-4111-8111-111111111111', c text, c1 text, m uuid, m2 uuid);
grant all on ctx to anon, authenticated;
set local role anon;
select set_config('request.headers','{}',true);
insert into ctx (t, t2) values (create_trip('강릉','2026-12-20','2026-12-21', array['지수','민호']), create_trip('부산','2026-12-20','2026-12-21', array['지수']));
select set_config('request.headers', json_build_object('x-trip-id',(select t from ctx))::text, true);
insert into memos (trip_id, text, created_by, updated_by) values ((select t from ctx), E'준비물: 수영복\n충전기', '민호', '민호');
update ctx set m = (select id from memos limit 1);
select set_config('request.headers', json_build_object('x-trip-id',(select t2 from ctx))::text, true);
insert into memos (trip_id, text, created_by, updated_by) values ((select t2 from ctx), '부산 메모', '지수', '지수');
update ctx set m2 = (select id from memos limit 1);

set local role authenticated;
select set_config('request.headers','{}',true);
select set_config('app.uid', (select a::text from ctx), true);
select claim_seat((select t from ctx), 0);
update ctx set c = open_house(t, array['4F','1F']), c1 = open_house(t, array['1F']);

set local role anon;
select set_config('app.uid', '', true);
do $$ begin
  perform sign_guestbook((select c from ctx), ' 엄마 ', '재밌게 놀다 와');
  perform sign_guestbook((select c from ctx), '하늘', '사진 많이', (select m from ctx));
  begin perform sign_guestbook((select c1 from ctx), '하늘', 'x', (select m from ctx)); raise exception 'tab without 4F'; exception when sqlstate 'P0002' then null; end;
  begin perform sign_guestbook((select c from ctx), '하늘', 'x', (select m2 from ctx)); raise exception 'other trip memo'; exception when sqlstate 'P0002' then null; end;
  begin perform sign_guestbook((select c from ctx), '', 'x'); raise exception 'empty name'; exception when check_violation then null; end;
  perform sign_guestbook((select c1 from ctx), '아빠', '조심히');   -- 1F 만 연 집들이도 방명록은 됨
  assert jsonb_array_length(guestbook_by_code((select c1 from ctx))) = 3, 'all collected';
  assert (select x->>'memo' from jsonb_array_elements(guestbook_by_code((select c from ctx))) x where x->>'name' = '하늘') = '준비물: 수영복', 'memo first line';
  assert (select x->>'name' from jsonb_array_elements(guestbook_by_code((select c from ctx))) x where x->>'text' = '재밌게 놀다 와') = '엄마', 'trimmed';
  assert position((select t from ctx)::text in guestbook_by_code((select c from ctx))::text) = 0, 'trip id leaked';
  begin perform guestbook_of((select t from ctx)); raise exception 'anon read by trip'; exception when insufficient_privilege then null; end;
  begin assert (select count(*) from guestbook) = 0, 'anon reads table'; exception when insufficient_privilege then null; end; -- Supabase 는 기본 권한이 있어 RLS 로 0행, 로컬은 권한 없음
end $$;

set local role authenticated;
select set_config('app.uid', (select a::text from ctx), true);
do $$ declare g uuid; begin
  assert jsonb_array_length(guestbook_of((select t from ctx))) = 3, 'member reads';
  g := (guestbook_of((select t from ctx))->0->>'id')::uuid;
  perform remove_guestbook(g);
  assert jsonb_array_length(guestbook_of((select t from ctx))) = 2, 'removed';
  perform close_open_houses((select t from ctx));
end $$;
set local role anon;
select set_config('app.uid', '', true);
do $$ begin
  begin perform sign_guestbook((select c from ctx), '엄마', '또'); raise exception 'closed link signed'; exception when sqlstate 'P0002' then null; end;
end $$;
select 'guestbook ok';
rollback;
