-- ============================================================
-- 여행 항공편 (2026-12-21)
-- trip_items 에 kind 'flight' 를 더한다. 화면 위쪽 "✈️ 항공편" 칸에 모아 보인다.
-- title = 편명·항공사, day = 출발 날짜, time = 출발 시간, memo = 나머지 칸(JSON).
-- 여러 번 실행해도 안전하다.
-- ============================================================

alter table public.trip_items drop constraint if exists trip_items_kind_check;
alter table public.trip_items
  add constraint trip_items_kind_check check (kind in ('do', 'eat', 'stay', 'pack', 'flight'));
