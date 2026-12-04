-- 해외 집(0015) 검증. 로컬: local_shim → storage_shim → 0001~0009 → 0012 → 0013 → 0015 적용 후 psql -f.
-- 핵심: 옛 4개 인자 create_trip 도 되고(국내), 5·6개 인자로 해외 집, 지역 형식 검사, 지출 통화·장소 google_id·고정 환율 저장, snapshot 에 실림
\set ON_ERROR_STOP on
begin;
create temp table ctx (kr uuid, jp uuid);
grant all on ctx to anon;
set local role anon;
select set_config('request.headers','{}',true);
insert into ctx values (create_trip('강릉','2026-12-06','2026-12-07', array['나']),
                        create_trip('도쿄','2026-12-06','2026-12-08', array['나','민수'], 'jp', 'JPY'));
do $$ begin
  begin perform create_trip('x','2026-12-06','2026-12-06', array['나'], 'JP'); raise exception 'bad region accepted';
  exception when check_violation then null; end;
end $$;
select set_config('request.headers', json_build_object('x-trip-id',(select jp from ctx))::text, true);
insert into places (trip_id, day, pos, name, lat, lng, google_id, updated_by) select jp, 1, 1024, '센소지', 35.71, 139.79, 'ChIJ8T1GpMGOGGARDYGSgpooDWw', '나' from ctx;
insert into expenses (trip_id, title, amount, currency, paid_by, split_among, updated_by) select jp, '라멘', 2400, 'JPY', '나', array['나','민수'], '나' from ctx;
update trips set rates = '{"JPY": {"r": 9.2, "by": "나", "at": "2026-12-04"}}';
do $$ declare s jsonb := trip_snapshot(); begin
  assert s->'trip'->>'region' = 'jp' and s->'trip'->>'currency' = 'JPY', 'trip region/currency in snapshot';
  assert (s->'trip'->'rates'->'JPY'->>'r')::numeric = 9.2, 'fixed rate';
  assert s->'places'->0->>'google_id' like 'ChIJ%', 'google_id';
  assert s->'expenses'->0->>'currency' = 'JPY', 'expense currency';
  assert (select count(*) from history where tbl = 'expenses') = 1, 'expense logged';
end $$;
select set_config('request.headers', json_build_object('x-trip-id',(select kr from ctx))::text, true);
do $$ begin
  assert (select region from trips) = 'kr' and (select currency from trips) = 'KRW', 'domestic default';
end $$;
rollback;
\echo overseas OK
