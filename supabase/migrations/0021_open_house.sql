-- 집들이 (12-15): 로그인 없이 구경만 하는 링크 /w/<코드>. 초대할 때 보여 줄 층을 고른다.
-- 코드는 집 id(= 입주 열쇠, /t/<id>)와 따로 → 받은 사람이 입주·수정할 수 없다. 응답에서도 집 id 는 모두 뺀다
-- (행의 trip_id, 공사 일지 old/new 안의 trip_id, 사진 경로 `<집 id>/…` — 사진은 집들이에선 "📷 사진" 자리만).
create table open_houses (
  code text primary key default substr(replace(gen_random_uuid()::text, '-', ''), 1, 16),
  trip_id uuid not null references trips on delete cascade,
  floors text[] not null check (floors <@ array['4F','3F','2F','1F'] and cardinality(floors) > 0),
  created_at timestamptz not null default now()
);
alter table open_houses enable row level security; -- 정책 없음 = 함수로만

-- 집들이 초대장 만들기: 이 집 입주민만
create function open_house(p_trip uuid, p_floors text[]) returns text language plpgsql security definer set search_path = public as $$
declare c text;
begin
  if not is_member(p_trip) then raise exception 'members only' using errcode = '42501'; end if;
  insert into open_houses (trip_id, floors) values (p_trip, p_floors) returning code into c;
  return c;
end $$;

-- 집들이 링크 모두 닫기: 이 집 입주민만. 닫은 개수
create function close_open_houses(p_trip uuid) returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not is_member(p_trip) then raise exception 'members only' using errcode = '42501'; end if;
  delete from open_houses where trip_id = p_trip;
  get diagnostics n = row_count;
  return n;
end $$;

-- 구경: 코드 → 고른 층의 데이터만 (4F = 메모·묶음·★ 장소, 3F = 공사 일지, 2F = 지출, 1F = 일차 장소). 없는 코드면 null
create function visit_house(p_code text) returns jsonb language sql stable security definer set search_path = public as $$
  with o as (select * from open_houses where code = p_code),
       t as (select t.* from trips t join o on o.trip_id = t.id)
  select case when not exists (select 1 from t) then null else jsonb_build_object(
    'floors', (select floors from o),
    'trip', (select jsonb_build_object('name', name, 'start_date', start_date, 'end_date', end_date, 'members', members, 'region', region,
      'currency', currency, 'rates', rates) from t),
    'places', coalesce((select jsonb_agg(to_jsonb(p) - 'trip_id' order by p.day, p.pos) from places p, o
      where p.trip_id = o.trip_id and ((p.day = 0 and '4F' = any(o.floors)) or (p.day >= 1 and '1F' = any(o.floors)))), '[]'::jsonb),
    'expenses', coalesce((select jsonb_agg(to_jsonb(e) - 'trip_id' order by e.updated_at desc) from expenses e, o
      where e.trip_id = o.trip_id and '2F' = any(o.floors)), '[]'::jsonb),
    'memos', coalesce((select jsonb_agg((to_jsonb(m) - 'trip_id' - 'photo') || jsonb_build_object('has_photo', m.photo is not null) order by m.created_at desc)
      from memos m, o where m.trip_id = o.trip_id and '4F' = any(o.floors)), '[]'::jsonb),
    'bundles', coalesce((select jsonb_agg(to_jsonb(b) - 'trip_id') from memo_bundles b, o where b.trip_id = o.trip_id and '4F' = any(o.floors)), '[]'::jsonb),
    'history', coalesce((select jsonb_agg(jsonb_build_object('id', h.id, 'at', h.at, 'actor', h.actor, 'tbl', h.tbl, 'row_id', h.row_id, 'op', h.op,
        'old', h.old - 'trip_id' - 'photo', 'new', h.new - 'trip_id' - 'photo') order by h.id desc)
      from (select * from history, o where history.trip_id = o.trip_id and '3F' = any(o.floors) order by history.id desc limit 200) h), '[]'::jsonb)
  ) end
$$;

revoke execute on function open_house, close_open_houses, visit_house from public;
grant execute on function open_house, close_open_houses to authenticated;
grant execute on function visit_house to anon, authenticated;
