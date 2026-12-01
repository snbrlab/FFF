-- 4F 사랑방 사진: 메모당 1장. 용량 관리가 핵심이다.
--  - 원본은 안 둔다. 폰에서 줄인 큰 사진(긴 변 1440px, 약 350KB↓)과 썸네일(480px)만 올린다 → 위치 정보(EXIF)도 이때 지워진다.
--  - Storage 버킷 memo-photos: 공개(주소를 아는 사람만 = 링크 수준), 파일당 700KB·JPEG만.
--  - 경로 '<trip_id>/<uuid>.jpg'(큰 사진) + '<trip_id>/<uuid>_t.jpg'(썸네일). memos.photo 에는 '<trip_id>/<uuid>' 만 둔다.
--  - 앱은 올리기만 한다(덮어쓰기·삭제·목록 조회 정책 없음). 메모를 철거해도 사진은 남아 원상복구 때 같이 돌아온다.
--  - 집마다 사진 100장(파일 200개)까지. 쓰이지 않게 된 사진은 운영자 스크립트(scripts/photo-cleanup.mjs)가 정리한다.

alter table memos add column if not exists photo text;
-- 사진만 붙이고 글이 없는 메모도 된다
alter table memos drop constraint if exists memos_text_check;
alter table memos add constraint memos_text_check check (length(text) <= 1000 and (length(text) >= 1 or photo is not null));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('memo-photos', 'memo-photos', true, 716800, array['image/jpeg'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- 정책에서 쓰는 도우미 (storage.objects 를 정책 안에서 직접 세면 RLS 가 자기 자신을 다시 부르므로 definer 로)
create function public.photo_trip_ok(p_trip text) returns boolean language sql stable security definer set search_path = public, storage as $$
  select exists (select 1 from public.trips where id::text = p_trip)
     and (select count(*) from storage.objects where bucket_id = 'memo-photos' and (storage.foldername(name))[1] = p_trip) < 200
$$;
revoke execute on function public.photo_trip_ok from public;
grant execute on function public.photo_trip_ok to anon, authenticated;

-- 올리기만: 첫 폴더가 있는 집 id 이고 그 집 사진이 상한 안일 때
create policy memo_photos_insert on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'memo-photos' and public.photo_trip_ok((storage.foldername(name))[1]));

-- 운영자용(서비스 키로만): 집별 사용량, 정리할 사진
create function public.photo_usage() returns table (trip text, files bigint, bytes bigint)
language sql stable security definer set search_path = public, storage as $$
  select (storage.foldername(name))[1], count(*), coalesce(sum((metadata->>'size')::bigint), 0)
  from storage.objects where bucket_id = 'memo-photos' group by 1 order by 3 desc
$$;
-- 정리 대상: (1) 집이 지워진 사진 (2) 지금 메모에 없고, 철거된 지 p_days 일이 지났거나 한 번도 메모에 쓰이지 않고 하루가 지난 사진
create function public.orphan_photos(p_days int default 30) returns table (base text)
language sql stable security definer set search_path = public, storage as $$
  with files as (
    select distinct regexp_replace(name, '(_t)?\.jpg$', '') as base, min(created_at) over (partition by regexp_replace(name, '(_t)?\.jpg$', '')) as made
    from storage.objects where bucket_id = 'memo-photos'
  ), live as (select photo from memos where photo is not null),
  dead as (  -- 철거된 메모의 사진과 마지막 철거 시각
    select h.old->>'photo' as photo, max(h.at) as at from history h
    where h.tbl = 'memos' and h.op = 'DELETE' and h.old->>'photo' is not null group by 1)
  select f.base from files f
  where not exists (select 1 from trips t where t.id::text = split_part(f.base, '/', 1))
     or (f.base not in (select photo from live)
         and (exists (select 1 from dead d where d.photo = f.base and d.at < now() - make_interval(days => p_days))
              or (not exists (select 1 from dead d where d.photo = f.base) and f.made < now() - interval '1 day')))
$$;
revoke execute on function public.photo_usage, public.orphan_photos from public, anon, authenticated;
grant execute on function public.photo_usage, public.orphan_photos to service_role;  -- scripts/photo-cleanup.mjs (서비스 키)
