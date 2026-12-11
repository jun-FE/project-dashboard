-- ============================================================
-- 제주 로컬 식품 매장 창업 계획 (2026-12-11)
-- - jeju_plan: 계획 내용(data, jsonb) 한 줄과 체크한 할 일 id 목록(done).
--   레포가 공개라서 계획 내용은 이 파일에 넣지 않는다. 내용은 SQL 편집기에서 따로 넣는다.
-- - 로그인한 본인만 읽고 쓴다. 여러 번 실행해도 안전하다.
-- ============================================================

create table if not exists public.jeju_plan (
  id          text primary key default 'main',
  data        jsonb not null,
  done        text[] not null default '{}',
  updated_at  timestamptz not null default now()
);

alter table public.jeju_plan enable row level security;

drop policy if exists "owner full access" on public.jeju_plan;
create policy "owner full access" on public.jeju_plan
  for all to authenticated
  using ((auth.jwt() ->> 'email') = 'craftttime@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'craftttime@gmail.com');

revoke all on public.jeju_plan from anon;
