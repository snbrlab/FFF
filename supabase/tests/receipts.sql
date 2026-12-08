-- 영수증(0016) 검증. 로컬: local_shim → storage_shim → 0001~0009 → 0012 → 0013 → 0015 → 0016 적용 후 psql -f.
-- 핵심: 집은 kind=house 그대로, create_receipt 는 하루짜리 receipt, 항목 시간·카카오 id 저장, 이력·원상복구, 다른 영수증 차단
\set ON_ERROR_STOP on
begin;
create temp table ctx (house uuid, r1 uuid, r2 uuid);
grant all on ctx to anon;
set local role anon;
select set_config('request.headers','{}',true);
insert into ctx values (create_trip('강릉','2026-12-06','2026-12-07', array['나']),
                        create_receipt('12/7 회식','2026-12-07', array['지수','민호','서연']),
                        create_receipt('다른 모임','2026-12-08', array['도윤']));

select set_config('request.headers', json_build_object('x-trip-id',(select house from ctx))::text, true);
do $$ begin assert (select kind from trips) = 'house', 'house default'; end $$;

select set_config('request.headers', json_build_object('x-trip-id',(select r1 from ctx))::text, true);
do $$ begin
  begin update trips set kind = 'shop'; raise exception 'bad kind accepted';
  exception when check_violation then null; end;
end $$;
insert into expenses (trip_id, title, amount, paid_by, split_among, time, kakao_id, updated_by)
  select r1, '육장 성수점', 96000, '지수', array['지수','민호','서연'], '18:30', '1234567', '지수' from ctx;
do $$ declare s jsonb := trip_snapshot(); h bigint; begin
  assert s->'trip'->>'kind' = 'receipt', 'receipt kind';
  assert s->'trip'->>'start_date' = s->'trip'->>'end_date', 'one day';
  assert s->'expenses'->0->>'time' = '18:30:00' and s->'expenses'->0->>'kakao_id' = '1234567', 'time and kakao_id';
  update expenses set amount = 98000, updated_by = '민호';
  select id into h from history where tbl = 'expenses' and op = 'UPDATE';
  perform revert_history(h, '서연');
  assert (select amount from expenses) = 96000, 'revert';
  assert (select count(*) from history) = 3, 'insert + update + revert logged';
end $$;

-- 집은 링크로 못 지운다 (0017 은 영수증만)
select set_config('request.headers', json_build_object('x-trip-id',(select house from ctx))::text, true);
delete from trips;
do $$ begin assert (select count(*) from trips) = 1, 'house not deletable'; end $$;

-- 다른 영수증은 안 보인다 (헤더 RLS 그대로)
select set_config('request.headers', json_build_object('x-trip-id',(select r2 from ctx))::text, true);
do $$ begin
  assert (select count(*) from expenses) = 0, 'other receipt isolated';
  assert (select name from trips) = '다른 모임', 'own receipt visible';
end $$;

-- 영수증 찢기: 지출·일지까지 같이 사라진다
select set_config('request.headers', json_build_object('x-trip-id',(select r1 from ctx))::text, true);
delete from trips;
do $$ begin
  assert (select count(*) from trips) = 0, 'receipt deleted';
  assert (select count(*) from expenses) = 0 and (select count(*) from history) = 0, 'cascade';
end $$;
rollback;
