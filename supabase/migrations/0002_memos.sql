-- 4F 사랑방: 공용 메모보드(포스트잇). 이력·삭제·원상복구는 places/expenses 와 같은 방식.
create table memos (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references trips on delete cascade,
  text text not null check (length(text) between 1 and 1000),
  pinned boolean not null default false,
  created_by text not null,                          -- 붙인 사람 (포스트잇 색). updated_by 는 마지막 고친 사람
  created_at timestamptz not null default now(),
  updated_by text not null,
  updated_at timestamptz not null default now()
);
create index on memos (trip_id);

create trigger memos_touch before update on memos for each row execute function touch();
create trigger memos_hist after insert or update or delete on memos for each row execute function log_history();

alter table memos enable row level security;
create policy memos_all on memos for all using (trip_id = cur_trip()) with check (trip_id = cur_trip());
grant select, insert, update, delete on memos to anon;

-- 삭제: memos 분기 추가
create or replace function remove_row(p_tbl text, p_id uuid, p_actor text)
returns void language plpgsql security definer as $$
begin
  if p_tbl = 'places' then
    update places set updated_by = p_actor where id = p_id and trip_id = cur_trip();
    delete from places where id = p_id and trip_id = cur_trip();
  elsif p_tbl = 'expenses' then
    update expenses set updated_by = p_actor where id = p_id and trip_id = cur_trip();
    delete from expenses where id = p_id and trip_id = cur_trip();
  elsif p_tbl = 'memos' then
    update memos set updated_by = p_actor where id = p_id and trip_id = cur_trip();
    delete from memos where id = p_id and trip_id = cur_trip();
  else raise exception 'bad table';
  end if;
end $$;

-- 원상복구: memos 분기 추가
create or replace function revert_history(p_id bigint, p_actor text)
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
  elsif h.tbl = 'memos' then
    insert into memos select * from jsonb_populate_record(null::memos, snap)
    on conflict (id) do update set text=excluded.text, pinned=excluded.pinned, updated_by=excluded.updated_by;
  end if;
end $$;
