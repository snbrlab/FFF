-- 4F 사랑방 "가고 싶은 곳" 스크랩: places 의 day = 0 으로 저장한다.
-- 일정에 넣기 = day 를 1 이상으로 바꾸기. 이력·삭제·원상복구는 places 그대로.
alter table places drop constraint if exists places_day_check;
alter table places add constraint places_day_check check (day >= 0);
