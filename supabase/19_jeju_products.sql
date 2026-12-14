-- ============================================================
-- 제주 매장 판매 예정 물품 (2026-12-15)
-- - jeju_products: 팔 물건 한 줄씩. 이름·분류·어디서 가져오는지·예상 판매가·매입가·사진 링크·메모.
-- - /jeju 페이지의 "판매 예정 물품" 탭에서 추가·수정·삭제한다.
-- - 로그인한 본인만 읽고 쓴다. 여러 번 실행해도 안전하다.
-- ============================================================

create table if not exists public.jeju_products (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  category    text,
  source      text,
  price       integer,
  cost        integer,
  image       text,
  note        text,
  created_at  timestamptz not null default now()
);

alter table public.jeju_products enable row level security;

drop policy if exists "owner full access" on public.jeju_products;
create policy "owner full access" on public.jeju_products
  for all to authenticated
  using ((auth.jwt() ->> 'email') = 'craftttime@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'craftttime@gmail.com');

revoke all on public.jeju_products from anon;

-- 어디서 가져오는지 태그 (2026-12-15). 물품 폼에서 고르거나 새로 추가한다.
create table if not exists public.jeju_product_sources (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique,
  created_at  timestamptz not null default now()
);

alter table public.jeju_product_sources enable row level security;

drop policy if exists "owner full access" on public.jeju_product_sources;
create policy "owner full access" on public.jeju_product_sources
  for all to authenticated
  using ((auth.jwt() ->> 'email') = 'craftttime@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'craftttime@gmail.com');

revoke all on public.jeju_product_sources from anon;
