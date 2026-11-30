-- 4F 사랑방 댓글: 댓글도 memos 행이고, parent_id 가 달린 메모를 가리킨다.
-- 외래키를 일부러 걸지 않는다: 원래 메모를 철거하면 댓글은 화면에서 숨겨지고(부모가 없으니),
-- 원래 메모를 원상복구하면 댓글도 그대로 다시 보인다. 이력·삭제·원상복구는 memos 그대로.
alter table memos add column if not exists parent_id uuid;
create index if not exists memos_parent_idx on memos (parent_id);
