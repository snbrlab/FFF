-- 개인 단지: 계정(익명 로그인 → 나중에 카카오 연결)마다 가진 "내 폴더". 같은 집을 사람마다 다른 단지에 넣을 수 있다.
-- 단지 명단(members) = 그 단지에서 새 집을 지을 때 기본 입주민. 첫 번째 이름이 "나"(그 단지의 집에 자동으로 그 이름으로 들어감).
-- 집 안 내용은 지금처럼 집 링크(x-trip-id 헤더)로 연다 — 단지는 "어떤 집들을 모아 볼지"만 가진다.
-- 필요: Supabase Auth 의 Anonymous sign-ins 켜기 (익명 사용자도 role = authenticated).

-- 앞으로 짓는 집은 지은 계정을 기억한다(나중에 집주인 권한에 쓴다). 로그인 없이 지은 집은 비어 있다.
alter table trips add column if not exists owner_id uuid default auth.uid();

create table complexes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  name text not null check (char_length(name) between 1 and 40),
  members text[] not null check (cardinality(members) between 1 and 12),
  created_at timestamptz not null default now()
);
create index on complexes (owner_id);
create table complex_trips (
  complex_id uuid not null references complexes on delete cascade,
  trip_id uuid not null references trips on delete cascade,   -- 없는 집 id 는 못 넣는다
  added_at timestamptz not null default now(),
  primary key (complex_id, trip_id)                            -- 집 하나가 여러 단지(=여러 사람의 폴더)에 들어갈 수 있다
);

alter table complexes enable row level security;
alter table complex_trips enable row level security;
create policy complexes_own on complexes for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy complex_trips_own on complex_trips for all to authenticated
  using (exists (select 1 from complexes c where c.id = complex_id and c.owner_id = auth.uid()))
  with check (exists (select 1 from complexes c where c.id = complex_id and c.owner_id = auth.uid()));
grant select, insert, update, delete on complexes, complex_trips to authenticated;

-- 내 단지들 + 각 단지의 집 목록(이름·날짜·입주민) 한 번에. trips 는 헤더 RLS 라 직접 못 읽어서 definer 로,
-- 대신 auth.uid() 의 단지만 돌려준다. 단지에 넣은 집 = 그 사람이 링크(id)를 알던 집이라 노출 범위가 같다.
create function my_complexes() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id, 'name', c.name, 'members', c.members,
    'trips', coalesce((
      select jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'start_date', t.start_date, 'end_date', t.end_date, 'members', t.members)
                       order by t.start_date desc, t.created_at desc)
      from complex_trips ct join trips t on t.id = ct.trip_id where ct.complex_id = c.id), '[]'::jsonb)
  ) order by c.created_at), '[]'::jsonb)
  from complexes c where c.owner_id = auth.uid()
$$;

-- 내 단지 안에 새 집 짓기: 입주민을 안 주면 단지 명단이 기본값. 집과 단지 연결을 한 번에.
create function create_trip_in_complex(p_complex uuid, p_name text, p_start date, p_end date, p_members text[] default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare c complexes; tid uuid;
begin
  select * into c from complexes where id = p_complex and owner_id = auth.uid();
  if not found then raise exception '내 단지가 아니에요'; end if;
  insert into trips (name, start_date, end_date, members) values (p_name, p_start, p_end, coalesce(p_members, c.members)) returning id into tid;
  insert into complex_trips (complex_id, trip_id) values (c.id, tid);
  return tid;
end $$;

revoke execute on function my_complexes, create_trip_in_complex from public, anon;
grant execute on function my_complexes, create_trip_in_complex to authenticated;
