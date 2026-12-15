-- 낸 사람 여럿(0020) 검증. 로컬: local_shim → storage_shim → 0001~0009 → 0012 → 0013 → 0015~0018 → 0020 적용 후 psql -f.
\set ON_ERROR_STOP on
begin;
create temp table ctx (t uuid, e uuid);
grant all on ctx to anon, authenticated;
set local role anon;
select set_config('request.headers','{}',true);
insert into ctx (t) values (create_trip('강릉','2026-12-20','2026-12-21', array['지수','민호','서연']));
select set_config('request.headers', json_build_object('x-trip-id',(select t from ctx))::text, true);
insert into expenses (trip_id,title,amount,paid_by,paid_among,split_among,day,updated_by) values ((select t from ctx),'저녁',30000,'지수',array['지수','민호'],array['지수','민호','서연'],1,'지수');
update ctx set e = (select id from expenses where title='저녁');
update expenses set paid_among = null, paid_by='서연', updated_by='민호' where id=(select e from ctx);
do $$ begin assert (select paid_among from expenses where id=(select e from ctx)) is null; end $$;
select revert_history((select max(id) from history where row_id=(select e from ctx) and op='UPDATE'), '지수');
do $$ begin
  assert (select paid_among from expenses where id=(select e from ctx)) = array['지수','민호'], 'paid_among restored';
  assert (select paid_by from expenses where id=(select e from ctx)) = '지수', 'paid_by restored';
end $$;
-- 공금: DB 는 그냥 이름 (제약 없음)
insert into expenses (trip_id,title,amount,paid_by,split_among,category,day,updated_by) values ((select t from ctx),'공금 걷기',90000,'지수',array['공금'],'공금 걷기',1,'지수');
insert into expenses (trip_id,title,amount,paid_by,split_among,day,updated_by) values ((select t from ctx),'회',60000,'공금',array['지수','민호','서연'],1,'지수');
select 'payers ok';
rollback;
