-- 0007 의 "update places set created_by = updated_by" 가 기존 장소마다 의미 없는 [보수] 이력을 남겼다.
-- 1) created_by 만 바뀐 수정은 앞으로 기록하지 않는다 (updated_at·updated_by 와 같은 취급)
create or replace function log_history() returns trigger language plpgsql security definer as $$
declare r record := coalesce(new, old);
begin
  if tg_op = 'DELETE' and not exists (select 1 from trips where id = old.trip_id) then
    return old;                                     -- 방 삭제에 딸린 연쇄 삭제
  end if;
  if tg_op = 'UPDATE' and to_jsonb(new) - 'updated_at' - 'updated_by' - 'created_by'
                        = to_jsonb(old) - 'updated_at' - 'updated_by' - 'created_by' then
    return new;                                     -- 실제 변경 없음
  end if;
  insert into history (trip_id, actor, tbl, row_id, op, old, new)
  values (r.trip_id, coalesce(new.updated_by, old.updated_by), tg_table_name, r.id, tg_op,
          case when tg_op <> 'INSERT' then to_jsonb(old) end,
          case when tg_op <> 'DELETE' then to_jsonb(new) end);
  return coalesce(new, old);
end $$;
revoke execute on function log_history from public;

-- 2) 이미 생긴 의미 없는 이력 지우기: created_by(·updated_at·updated_by)만 바뀐 places 수정
delete from history
where tbl = 'places' and op = 'UPDATE'
  and new - 'updated_at' - 'updated_by' - 'created_by' = old - 'updated_at' - 'updated_by' - 'created_by';
