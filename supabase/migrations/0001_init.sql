-- 친친친: 로그인 없음. 방 id(비밀 uuid)를 아는 사람만 접근 = 요청 헤더 x-trip-id 로 RLS.
create table trips (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  start_date date not null,
  end_date date not null,
  members text[] not null check (cardinality(members) between 1 and 12),
  created_at timestamptz not null default now()
);

create table places (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references trips on delete cascade,
  day int not null check (day >= 1),
  pos int not null default 0,
  name text not null,
  address text,
  lat double precision,
  lng double precision,
  kakao_id text,
  time text,
  memo text,
  updated_by text not null,
  updated_at timestamptz not null default now()
);

create table expenses (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references trips on delete cascade,
  title text not null,
  amount int not null check (amount >= 0),         -- 원, 정수 (국내 전용)
  paid_by text not null,
  split_among text[] not null check (cardinality(split_among) >= 1),
  day int,
  category text,
  place_id uuid,
  updated_by text not null,
  updated_at timestamptz not null default now()
);

create table history (
  id bigserial primary key,
  trip_id uuid not null references trips on delete cascade,
  at timestamptz not null default now(),
  actor text not null,
  tbl text not null,
  row_id uuid not null,
  op text not null,                                 -- INSERT / UPDATE / DELETE
  old jsonb,
  new jsonb
);
create index on places (trip_id, day, pos);
create index on expenses (trip_id);
create index on history (trip_id, id desc);

-- 모든 변경을 history 로 (앱 코드가 기록을 빼먹을 수 없게)
create function log_history() returns trigger language plpgsql security definer as $$
declare r record := coalesce(new, old);
begin
  if tg_op = 'UPDATE' and to_jsonb(new) - 'updated_at' - 'updated_by' = to_jsonb(old) - 'updated_at' - 'updated_by' then
    return new;                                     -- 실제 변경 없음
  end if;
  insert into history (trip_id, actor, tbl, row_id, op, old, new)
  values (r.trip_id, coalesce(new.updated_by, old.updated_by), tg_table_name, r.id, tg_op,
          case when tg_op <> 'INSERT' then to_jsonb(old) end,
          case when tg_op <> 'DELETE' then to_jsonb(new) end);
  return coalesce(new, old);
end $$;

create function touch() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

create trigger places_touch before update on places for each row execute function touch();
create trigger expenses_touch before update on expenses for each row execute function touch();
create trigger places_hist after insert or update or delete on places for each row execute function log_history();
create trigger expenses_hist after insert or update or delete on expenses for each row execute function log_history();

-- RLS: 헤더의 방 id 와 일치하는 행만
create function cur_trip() returns uuid language sql stable as $$
  select nullif(current_setting('request.headers', true)::json ->> 'x-trip-id', '')::uuid
$$;

alter table trips enable row level security;
alter table places enable row level security;
alter table expenses enable row level security;
alter table history enable row level security;

create policy trips_sel on trips for select using (id = cur_trip());
create policy trips_upd on trips for update using (id = cur_trip()) with check (id = cur_trip());
create policy places_all on places for all using (trip_id = cur_trip()) with check (trip_id = cur_trip());
create policy expenses_all on expenses for all using (trip_id = cur_trip()) with check (trip_id = cur_trip());
create policy history_sel on history for select using (trip_id = cur_trip());

-- 방 생성 (id 를 돌려줘야 하므로 RPC)
create function create_trip(p_name text, p_start date, p_end date, p_members text[])
returns uuid language sql security definer as $$
  insert into trips (name, start_date, end_date, members)
  values (p_name, p_start, p_end, p_members) returning id
$$;

-- 삭제: 누가 지웠는지 남기려고 updated_by 를 먼저 찍고 지운다
create function remove_row(p_tbl text, p_id uuid, p_actor text)
returns void language plpgsql security definer as $$
begin
  if p_tbl = 'places' then
    update places set updated_by = p_actor where id = p_id and trip_id = cur_trip();
    delete from places where id = p_id and trip_id = cur_trip();
  elsif p_tbl = 'expenses' then
    update expenses set updated_by = p_actor where id = p_id and trip_id = cur_trip();
    delete from expenses where id = p_id and trip_id = cur_trip();
  else raise exception 'bad table';
  end if;
end $$;

-- 되돌리기: INSERT 는 삭제, UPDATE/DELETE 는 old 스냅샷으로 복원
create function revert_history(p_id bigint, p_actor text)
returns void language plpgsql security definer as $$
declare h history; snap jsonb;
begin
  select * into h from history where id = p_id and trip_id = cur_trip();
  if not found then raise exception 'not found'; end if;
  if h.op = 'INSERT' then
    perform remove_row(h.tbl, h.row_id, p_actor);
    return;
  end if;
  snap := jsonb_set(h.old, '{updated_by}', to_jsonb(p_actor));
  if h.tbl = 'places' then
    insert into places select * from jsonb_populate_record(null::places, snap)
    on conflict (id) do update set day=excluded.day, pos=excluded.pos, name=excluded.name,
      address=excluded.address, lat=excluded.lat, lng=excluded.lng, kakao_id=excluded.kakao_id,
      time=excluded.time, memo=excluded.memo, updated_by=excluded.updated_by;
  elsif h.tbl = 'expenses' then
    insert into expenses select * from jsonb_populate_record(null::expenses, snap)
    on conflict (id) do update set title=excluded.title, amount=excluded.amount, paid_by=excluded.paid_by,
      split_among=excluded.split_among, day=excluded.day, category=excluded.category,
      place_id=excluded.place_id, updated_by=excluded.updated_by;
  end if;
end $$;

-- anon 은 RPC 와 테이블 DML 만 (RLS 가 범위 제한)
grant select, update on trips to anon;
grant select, insert, update, delete on places, expenses to anon;
grant select on history to anon;
grant usage on all sequences in schema public to anon;
revoke execute on function log_history, touch from public;
grant execute on function create_trip, remove_row, revert_history, cur_trip to anon;
