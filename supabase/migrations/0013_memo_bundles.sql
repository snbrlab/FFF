-- 4F 사랑방 집게 묶음: 포스트잇 여러 장을 집게로 묶는다. 묶을지는 항상 사용자가 정한다(고르기 모드 · 사진 여러 장 한 번에).
--  - memos.bundle_id 가 묶음을 가리킨다. parent_id 처럼 외래키를 걸지 않는다: 묶음이 풀린 뒤 철거된 메모를
--    원상복구해도 오류 없이 낱장으로 돌아온다(가리키는 묶음이 없으면 앱은 낱장으로 본다).
--  - 남은 메모가 1장뿐인 묶음은 앱이 낱장으로 보여 준다(따로 정리하지 않는다).
--  - 공사 일지에는 묶음 단위 한 줄만: 집게 만들기 · 이름 바꾸기 · 풀기. 메모의 bundle_id 이동과 표지(cover_id) 변경은 남기지 않는다.
--  ※ trip_snapshot 을 다시 정의한다(묶음 추가). feat/complex-login 의 0010 도 trip_snapshot 을 다시 정의하므로 합칠 때 두 내용을 합쳐야 한다.

create table memo_bundles (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references trips on delete cascade,
  title text check (title is null or char_length(title) between 1 and 20),
  cover_id uuid,                                  -- 표지(맨 앞) 메모. 없거나 묶음에 없으면 앱이 첫 장을 쓴다
  created_by text not null,
  created_at timestamptz not null default now(),
  updated_by text not null,
  updated_at timestamptz not null default now()
);
create index on memo_bundles (trip_id);
alter table memos add column if not exists bundle_id uuid;
create index if not exists memos_bundle_idx on memos (bundle_id);

create trigger memo_bundles_touch before update on memo_bundles for each row execute function touch();
create trigger memo_bundles_hist after insert or update or delete on memo_bundles for each row execute function log_history();
alter table memo_bundles enable row level security;
create policy memo_bundles_all on memo_bundles for all using (trip_id = cur_trip()) with check (trip_id = cur_trip());
grant select, insert, update, delete on memo_bundles to anon;

-- 공사 일지: 메모를 묶음으로 옮기기(bundle_id)·표지 바꾸기(cover_id)는 기록하지 않는다 (0008 + 두 칸)
create or replace function log_history() returns trigger language plpgsql security definer as $$
declare r record := coalesce(new, old);
begin
  if tg_op = 'DELETE' and not exists (select 1 from trips where id = old.trip_id) then
    return old;                                     -- 방 삭제에 딸린 연쇄 삭제
  end if;
  if tg_op = 'UPDATE' and to_jsonb(new) - 'updated_at' - 'updated_by' - 'created_by' - 'bundle_id' - 'cover_id'
                        = to_jsonb(old) - 'updated_at' - 'updated_by' - 'created_by' - 'bundle_id' - 'cover_id' then
    return new;                                     -- 실제 변경 없음(또는 묶음 정리만)
  end if;
  insert into history (trip_id, actor, tbl, row_id, op, old, new)
  values (r.trip_id, coalesce(new.updated_by, old.updated_by), tg_table_name, r.id, tg_op,
          case when tg_op <> 'INSERT' then to_jsonb(old) end,
          case when tg_op <> 'DELETE' then to_jsonb(new) end);
  return coalesce(new, old);
end $$;
revoke execute on function log_history from public;

-- 묶기: 고른 메모(인덱스 스티커 제외)를 새 집게로. 첫 번째가 표지. 다른 묶음에 있던 메모는 옮겨 온다
create function bundle_memos(p_ids uuid[], p_title text, p_actor text) returns uuid language plpgsql as $$
declare bid uuid;
begin
  if coalesce(cardinality(p_ids), 0) < 2 then raise exception '두 장 이상 골라 주세요'; end if;
  insert into memo_bundles (trip_id, title, cover_id, created_by, updated_by)
  values (cur_trip(), nullif(btrim(p_title), ''), p_ids[1], p_actor, p_actor) returning id into bid;
  update memos set bundle_id = bid where id = any(p_ids) and trip_id = cur_trip() and parent_id is null;
  return bid;
end $$;

-- 집게 풀기: 메모는 모두 낱장으로, 묶음은 지운다(누가 풀었는지 남기려고 updated_by 를 먼저 찍는다)
create function unbundle(p_id uuid, p_actor text) returns void language plpgsql as $$
begin
  update memo_bundles set updated_by = p_actor where id = p_id and trip_id = cur_trip();
  update memos set bundle_id = null where bundle_id = p_id and trip_id = cur_trip();
  delete from memo_bundles where id = p_id and trip_id = cur_trip();
end $$;
grant execute on function bundle_memos, unbundle to anon;

-- 집 데이터 한 번에(0009) + 묶음
create or replace function trip_snapshot() returns jsonb language sql stable as $$
  select jsonb_build_object(
    'trip',     (select to_jsonb(t) from trips t limit 1),
    'places',   coalesce((select jsonb_agg(to_jsonb(p)) from places p), '[]'::jsonb),
    'expenses', coalesce((select jsonb_agg(to_jsonb(e) order by e.updated_at desc) from expenses e), '[]'::jsonb),
    'memos',    coalesce((select jsonb_agg(to_jsonb(m) order by m.created_at desc) from memos m), '[]'::jsonb),
    'bundles',  coalesce((select jsonb_agg(to_jsonb(b)) from memo_bundles b), '[]'::jsonb),
    'history',  coalesce((select jsonb_agg(to_jsonb(h) order by h.id desc) from (select * from history order by id desc limit 200) h), '[]'::jsonb),
    'visits',   coalesce((select jsonb_agg(to_jsonb(v)) from visits v), '[]'::jsonb)
  )
$$;
grant execute on function trip_snapshot to anon;
