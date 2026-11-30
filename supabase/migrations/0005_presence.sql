-- 3F 호실 문 열기: 지금 방을 보고 있는 입주민. 방을 열어 두면 1분마다 (방, 이름) 행을 upsert 한다.
-- 시각은 서버 시계로만 (클라이언트 시계가 틀려도 상관없게). 공사 일지(history)에는 남기지 않는다.
create table visits (
  trip_id uuid not null references trips on delete cascade,
  member text not null,
  seen_at timestamptz not null default now(),
  primary key (trip_id, member)
);

create function touch_seen() returns trigger language plpgsql as $$
begin new.seen_at := now(); return new; end $$;
create trigger visits_seen before insert or update on visits for each row execute function touch_seen();

alter table visits enable row level security;
create policy visits_all on visits for all using (trip_id = cur_trip()) with check (trip_id = cur_trip());
grant select, insert, update on visits to anon;
revoke execute on function touch_seen from public;
