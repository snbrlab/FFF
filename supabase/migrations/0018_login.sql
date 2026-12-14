-- 로그인 1단계 (docs/LOGIN_STEP1.md): 카카오 계정 ↔ 호실(좌석). 옛 길(링크 헤더 x-trip-id)은 그대로 열어 둔다 → 배포 순서 무관.
-- 옛 길을 닫는 건 0019 (앱 배포 후). 이름·색·정산은 지금처럼 trips.members 의 이름 그대로 — 계정은 "어느 이름을 쓸 수 있나"만 정한다.

-- 로그인한 요청은 authenticated 역할로 온다. 지금까지 권한은 anon 에만 줬으니 같은 걸 준다 (실제로 열리는 행은 RLS 가 정한다)
grant select, update, delete on trips to authenticated;
grant select, insert, update, delete on places, expenses, memos, memo_bundles to authenticated;
grant select, insert, update on visits to authenticated;
grant select on history to authenticated;
grant usage on all sequences in schema public to authenticated;
grant execute on function create_trip, create_receipt, remove_row, revert_history, cur_trip, trip_snapshot, bundle_memos, unbundle to authenticated;

-- 입주한 호실만 행이 있다. slot = trips.members 의 0부터 번호(301호 = 0). 한 집에 한 계정 한 호실.
create table seats (
  trip_id uuid not null references trips on delete cascade,
  slot int not null check (slot >= 0),
  user_id uuid not null,
  claimed_at timestamptz not null default now(),
  hidden boolean not null default false,          -- 동네에서 숨김 (✕)
  primary key (trip_id, slot),
  unique (trip_id, user_id)
);
alter table seats enable row level security;     -- 정책 없음 = 직접 못 읽고 못 씀. 아래 함수로만 (남의 user_id 가 새지 않게)

create function is_member(p_trip uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from seats where trip_id = p_trip and user_id = auth.uid())
$$;

-- 내(auth.uid) 호실 이름. 입주 안 했으면 null
create function seat_name(p_trip uuid) returns text language sql stable security definer set search_path = public as $$
  select t.members[s.slot + 1] from seats s join trips t on t.id = s.trip_id where s.trip_id = p_trip and s.user_id = auth.uid()
$$;

-- 문 고르기 화면용: 어느 호실이 찼는지·내 것인지만 (남의 user_id 는 안 보낸다). 링크(id)를 알아야 부를 수 있다
create function seat_state(p_trip uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('slot', slot, 'mine', user_id = auth.uid()) order by slot), '[]'::jsonb) from seats where trip_id = p_trip
$$;

-- 로그인 전·입주 전 현관: 집 이름·날짜·입주민 이름·호실 상태
create function trip_lobby(p_trip uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', t.id, 'name', t.name, 'start_date', t.start_date, 'end_date', t.end_date, 'region', t.region, 'kind', t.kind,
    'members', t.members, 'seats', seat_state(t.id)) from trips t where t.id = p_trip
$$;

-- 입주: 빈 호실만. 이 집에 이미 다른 호실이 있으면 옮긴다
create function claim_seat(p_trip uuid, p_slot int) returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if auth.uid() is null then raise exception 'login required' using errcode = '28000'; end if;
  select coalesce(array_length(members, 1), 0) into n from trips where id = p_trip;
  if n is null or p_slot < 0 or p_slot >= n then raise exception 'no such room' using errcode = 'P0002'; end if;
  if exists (select 1 from seats where trip_id = p_trip and slot = p_slot and user_id <> auth.uid()) then
    raise exception 'room taken' using errcode = '23505';
  end if;
  delete from seats where trip_id = p_trip and user_id = auth.uid() and slot <> p_slot;
  insert into seats (trip_id, slot, user_id) values (p_trip, p_slot, auth.uid()) on conflict (trip_id, slot) do update set hidden = false;
  return p_slot;
end $$;

-- 새 호실로 입주: 입주민 추가 + 입주 (초대받았는데 내 이름이 없을 때)
create function join_new(p_trip uuid, p_name text) returns int language plpgsql security definer set search_path = public as $$
declare nm text := btrim(p_name); n int;
begin
  if auth.uid() is null then raise exception 'login required' using errcode = '28000'; end if;
  if nm = '' or length(nm) > 20 then raise exception 'bad name' using errcode = '22023'; end if;
  update trips set members = members || nm where id = p_trip and not (nm = any(members)) and coalesce(array_length(members, 1), 0) < 12
    returning array_length(members, 1) into n;
  if n is null then raise exception 'name taken or full' using errcode = '23505'; end if;
  return claim_seat(p_trip, n - 1);
end $$;

-- 비우기: 내 호실, 또는 내가 이 집 입주민이면 남의 호실도(잃어버린 호실 구제 — 입주민 모두가 공동 집주인)
create function release_seat(p_trip uuid, p_slot int) returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'login required' using errcode = '28000'; end if;
  delete from seats where trip_id = p_trip and slot = p_slot and (user_id = auth.uid() or is_member(p_trip));
end $$;

-- 우리 동네: 내가 입주한 집들 (숨긴 것 제외)
create function my_trips() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'start_date', t.start_date, 'end_date', t.end_date, 'region', t.region, 'kind', t.kind)
    order by t.start_date desc), '[]'::jsonb)
  from seats s join trips t on t.id = s.trip_id where s.user_id = auth.uid() and not s.hidden
$$;
create function hide_trip(p_trip uuid) returns void language sql security definer set search_path = public as $$
  update seats set hidden = true where trip_id = p_trip and user_id = auth.uid()
$$;

revoke execute on function is_member, seat_name, seat_state, trip_lobby, claim_seat, join_new, release_seat, my_trips, hide_trip from public;
grant execute on function trip_lobby, seat_state, seat_name to anon, authenticated; -- seat_name: 작성자 트리거가 anon(옛 앱) 요청에서도 부른다 (로그인 안 했으면 null)
grant execute on function is_member, claim_seat, join_new, release_seat, my_trips, hide_trip to authenticated;

-- 공사 일지 "누가": 입주민이면 서버가 호실 이름으로 덮어쓴다(보낸 이름 무시). 입주 안 했으면(옛 앱·영수증) 보낸 이름 그대로.
-- remove_row·revert_history·bundle_memos 도 updated_by 를 쓰고 지우거나 넣으므로 이 트리거 하나로 같이 맞는다.
-- ponytail: created_by(포스트잇·★ 색)는 안 건드린다 — 지운 메모를 되살릴 때(revert = insert) 되살린 사람 색으로 바뀌면 안 돼서
create function stamp_author() returns trigger language plpgsql as $$
declare n text := seat_name(new.trip_id);
begin
  if n is null then return new; end if;
  if tg_table_name = 'visits' then new.member := n; else new.updated_by := n; end if;
  return new;
end $$;
create trigger places_author before insert or update on places for each row execute function stamp_author();
create trigger expenses_author before insert or update on expenses for each row execute function stamp_author();
create trigger memos_author before insert or update on memos for each row execute function stamp_author();
create trigger memo_bundles_author before insert or update on memo_bundles for each row execute function stamp_author();
create trigger visits_author before insert or update on visits for each row execute function stamp_author();

-- 집 데이터 한 번에(0013) + 호실 상태(seats). 0019 에서 헤더 없이 입주민 정책이 열려도 이 집 것만 오도록 cur_trip() 으로 거른다
create or replace function trip_snapshot() returns jsonb language sql stable as $$
  select jsonb_build_object(
    'trip',     (select to_jsonb(t) from trips t where t.id = cur_trip()),
    'places',   coalesce((select jsonb_agg(to_jsonb(p)) from places p where p.trip_id = cur_trip()), '[]'::jsonb),
    'expenses', coalesce((select jsonb_agg(to_jsonb(e) order by e.updated_at desc) from expenses e where e.trip_id = cur_trip()), '[]'::jsonb),
    'memos',    coalesce((select jsonb_agg(to_jsonb(m) order by m.created_at desc) from memos m where m.trip_id = cur_trip()), '[]'::jsonb),
    'bundles',  coalesce((select jsonb_agg(to_jsonb(b)) from memo_bundles b where b.trip_id = cur_trip()), '[]'::jsonb),
    'history',  coalesce((select jsonb_agg(to_jsonb(h) order by h.id desc) from (select * from history where trip_id = cur_trip() order by id desc limit 200) h), '[]'::jsonb),
    'visits',   coalesce((select jsonb_agg(to_jsonb(v)) from visits v where v.trip_id = cur_trip()), '[]'::jsonb),
    'seats',    seat_state(cur_trip())
  )
$$;
