-- 개인 단지(0010) 검증. 로컬 Postgres 에 boxing_gym 의 local_shim.sql(auth.uid() = app.uid) → 0001~0010 적용 후 psql -f.
-- 핵심: 단지는 만든 계정만 보고 고친다. 남의 단지에 집을 넣거나 남의 단지로 집을 지을 수 없다. 비로그인(anon)은 못 본다.
\set ON_ERROR_STOP on
begin;
create temp table ctx (a uuid, b uuid, ca uuid, t0 uuid, t1 uuid);
grant all on ctx to authenticated, anon;
insert into ctx (a, b) values (gen_random_uuid(), gen_random_uuid());
-- 링크로만 지은 기존 집(로그인 없음 → owner 없음)
select set_config('request.headers','{}',true);
set local role anon;
update ctx set t0 = create_trip('단독', '2026-12-06','2026-12-07', array['나','민수']);
reset role;
do $$ begin assert (select owner_id from trips where id = (select t0 from ctx)) is null, 'anon trip owner'; end $$;

-- 계정 A: 단지 만들고, 단지 안에 집 짓기(기본 입주민), 기존 집 넣기
select set_config('app.uid', (select a::text from ctx), true);
set local role authenticated;
insert into complexes (name, members) values ('대학 동기', array['나','민수','지은']);
update ctx set ca = (select id from complexes);
update ctx set t1 = create_trip_in_complex((select ca from ctx), '제주', '2027-02-01', '2027-02-04');
insert into complex_trips (complex_id, trip_id) select ca, t0 from ctx;
do $$ declare s jsonb; begin
  s := my_complexes();
  assert jsonb_array_length(s) = 1 and s->0->>'name' = '대학 동기', 'my complexes';
  assert jsonb_array_length(s->0->'trips') = 2, 'trips in complex';
  assert s->0->'trips'->0->>'name' = '제주' and s->0->'trips'->0->'members' = '["나","민수","지은"]'::jsonb, 'default members';
end $$;
reset role;
do $$ begin assert (select owner_id from trips where id = (select t1 from ctx)) = (select a from ctx), 'owner recorded'; end $$;
set local role authenticated;
-- 없는 집 id 는 못 넣는다
do $$ begin
  begin insert into complex_trips (complex_id, trip_id) select ca, gen_random_uuid() from ctx; raise exception 'should fail';
  exception when foreign_key_violation then null; end;
end $$;

-- 계정 B: A 의 단지가 안 보이고, 못 고치고, 거기에 집을 넣거나 지을 수 없다. 같은 집을 자기 단지에는 넣을 수 있다
select set_config('app.uid', (select b::text from ctx), true);
do $$ declare n int; begin
  assert jsonb_array_length(my_complexes()) = 0, 'B sees nothing';
  assert (select count(*) from complexes) = 0 and (select count(*) from complex_trips) = 0, 'B reads nothing';
  update complexes set name = '해킹' where id = (select ca from ctx);
  get diagnostics n = row_count; assert n = 0, 'B cannot update';
  begin insert into complex_trips (complex_id, trip_id) select ca, t0 from ctx; raise exception 'should fail';
  exception when insufficient_privilege then null; end;                                   -- RLS with check 위반
  begin perform create_trip_in_complex((select ca from ctx), 'x', '2026-01-01', '2026-01-02'); raise exception 'should fail';
  exception when others then if sqlerrm = 'should fail' then raise; end if; end;
end $$;
insert into complexes (name, members) values ('회사', array['나','영희']);
insert into complex_trips (complex_id, trip_id) select (select id from complexes), t0 from ctx;   -- 같은 집을 B 의 단지에도
do $$ begin assert jsonb_array_length(my_complexes()->0->'trips') = 1, 'same trip in B complex'; end $$;

-- 비로그인(anon): 단지 표·함수 모두 막힘
reset role; set local role anon;
do $$ begin
  begin perform 1 from complexes; raise exception 'should fail'; exception when insufficient_privilege then null; end;
  begin perform my_complexes(); raise exception 'should fail'; exception when insufficient_privilege then null; end;
end $$;

-- 집을 지우면 단지에서도 빠진다(단지는 남음)
reset role;
delete from trips where id = (select t1 from ctx);
select set_config('app.uid', (select a::text from ctx), true);
set local role authenticated;
do $$ begin assert jsonb_array_length(my_complexes()->0->'trips') = 1, 'cascade'; end $$;
rollback;
\echo COMPLEX OK
