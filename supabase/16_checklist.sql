-- ============================================================
-- 오늘 체크리스트 (2026-12-11)
-- 메모봇 할 일(memos)과 별개로, 대시보드에서 그날 할 일을 적고 체크하는 목록.
-- 순서는 position 중간값 방식 (앞뒤 항목 position 의 가운데 값을 넣는다).
-- 체크하면 done_at 을 기록하고, 체크를 풀면 done_at 을 비운다.
-- 여러 번 실행해도 안전하다.
-- ============================================================

create table if not exists public.checklist_items (
  id          uuid primary key default gen_random_uuid(),
  text        text not null check (length(text) between 1 and 300),
  done        boolean not null default false,
  position    double precision not null default 0,
  created_at  timestamptz not null default now(),
  done_at     timestamptz
);

create index if not exists checklist_items_done_position_idx on public.checklist_items (done, position);

alter table public.checklist_items enable row level security;

drop policy if exists "owner full access" on public.checklist_items;
create policy "owner full access" on public.checklist_items
  for all to authenticated
  using ((auth.jwt() ->> 'email') = 'craftttime@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'craftttime@gmail.com');

revoke all on public.checklist_items from anon;
