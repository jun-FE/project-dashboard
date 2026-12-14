-- ============================================================
-- 제주 매장 인테리어 참고 핀 (2026-12-14)
-- - jeju_interior: 핀터레스트 핀 링크 한 줄씩. 썸네일 주소(thumb)와 제목은 추가할 때 받아 둔다.
-- - /jeju 페이지의 "인테리어" 탭에서 링크를 붙여 넣으면 여기에 쌓인다.
-- - 로그인한 본인만 읽고 쓴다. 여러 번 실행해도 안전하다.
-- ============================================================

create table if not exists public.jeju_interior (
  id          uuid primary key default gen_random_uuid(),
  url         text not null,
  thumb       text,
  title       text,
  note        text,
  created_at  timestamptz not null default now()
);

alter table public.jeju_interior enable row level security;

drop policy if exists "owner full access" on public.jeju_interior;
create policy "owner full access" on public.jeju_interior
  for all to authenticated
  using ((auth.jwt() ->> 'email') = 'craftttime@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'craftttime@gmail.com');

revoke all on public.jeju_interior from anon;
