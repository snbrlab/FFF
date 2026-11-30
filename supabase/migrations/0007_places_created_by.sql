-- 장소를 처음 넣은(별표한) 사람. 가고 싶은 곳 ★ 색을 이 입주민 색으로 칠한다.
-- updated_by 는 메모만 고쳐도 바뀌어서 색이 따라 바뀌면 안 되므로 따로 둔다. 기존 행은 updated_by 로 채운다.
alter table places add column if not exists created_by text;
update places set created_by = updated_by where created_by is null;
