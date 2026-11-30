-- 방(trips) 삭제가 되게: 방을 지우면 places/expenses/memos 가 on delete cascade 로 지워지는데,
-- 그때 log_history 가 이미 없는 방으로 history 를 쓰려다 외래키 오류가 났다.
-- → 방 자체가 지워지는 중이면 기록하지 않는다 (history 도 cascade 로 같이 지워진다).
create or replace function log_history() returns trigger language plpgsql security definer as $$
declare r record := coalesce(new, old);
begin
  if tg_op = 'DELETE' and not exists (select 1 from trips where id = old.trip_id) then
    return old;                                     -- 방 삭제에 딸린 연쇄 삭제
  end if;
  if tg_op = 'UPDATE' and to_jsonb(new) - 'updated_at' - 'updated_by' = to_jsonb(old) - 'updated_at' - 'updated_by' then
    return new;                                     -- 실제 변경 없음
  end if;
  insert into history (trip_id, actor, tbl, row_id, op, old, new)
  values (r.trip_id, coalesce(new.updated_by, old.updated_by), tg_table_name, r.id, tg_op,
          case when tg_op <> 'INSERT' then to_jsonb(old) end,
          case when tg_op <> 'DELETE' then to_jsonb(new) end);
  return coalesce(new, old);
end $$;
revoke execute on function log_history from public;
