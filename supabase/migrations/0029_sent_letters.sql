-- 쪽지 대화 (12-16): 우편함 쪽지를 친구별 대화로 보려고 내가 보낸 쪽지도 읽는다. 대화 열쇠 = body.from_friend(두 계정 쌍의 친구 id, 양쪽이 같은 값)
create function my_sent() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'body', body, 'at', created_at, 'read', read_at is not null) order by created_at desc), '[]'::jsonb)
  from letters where from_user = auth.uid() and kind = 'letter' and created_at > now() - interval '60 days'
$$;
revoke execute on function my_sent from public;
grant execute on function my_sent to authenticated;
