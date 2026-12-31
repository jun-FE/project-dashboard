-- ============================================================
-- 제주 매장 계획 공유 링크 (2027-01-01)
-- - 사업 준비를 같이 돕는 사람들이 로그인 없이 /j/<token> 으로 제주 매장 화면만 본다 (읽기 전용).
-- - jeju_share: 한 줄(id='main'). 링크 토큰, 켜고 끄기, 실업급여 내용 숨기기.
-- - 테이블은 나만(RLS). 다른 사람은 jeju_share_view(토큰) 함수로만, 켜져 있을 때만,
--   계획·인테리어 핀·판매 예정 물품만 받는다. 다른 테이블은 이 함수로 닿지 않는다.
-- - 토큰은 무작위 24바이트(48자)라 추측할 수 없다. 새 링크로 바꾸면 예전 링크는 바로 막힌다.
-- 여러 번 실행해도 안전하다.
-- ============================================================

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.jeju_share (
  id            text primary key default 'main' check (id = 'main'),
  token         text not null unique default encode(extensions.gen_random_bytes(24), 'hex'),
  enabled       boolean not null default false,
  hide_benefit  boolean not null default true,  -- 실업급여 관련 내용을 공유 화면에서 뺀다
  updated_at    timestamptz not null default now()
);

alter table public.jeju_share enable row level security;

drop policy if exists "owner full access" on public.jeju_share;
create policy "owner full access" on public.jeju_share
  for all to authenticated
  using ((auth.jwt() ->> 'email') = 'craftttime@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'craftttime@gmail.com');

revoke all on public.jeju_share from anon;

insert into public.jeju_share (id) values ('main') on conflict (id) do nothing;

-- 내 쪽: 새 링크로 바꾸기. security invoker 라서 RLS(나만)를 그대로 탄다.
create or replace function public.jeju_share_rotate()
returns text
language sql security invoker set search_path = '' as $$
  update public.jeju_share
     set token = encode(extensions.gen_random_bytes(24), 'hex'), updated_at = now()
   where id = 'main'
  returning token;
$$;

revoke all on function public.jeju_share_rotate() from public, anon;
grant execute on function public.jeju_share_rotate() to authenticated;

-- 공유 화면 데이터. 꺼져 있거나 토큰이 틀리면 {"error":"closed"}.
create or replace function public.jeju_share_view(p_token text)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  s public.jeju_share;
  p public.jeju_plan;
  d jsonb;
  skip constant text := '실업급여|구직급여|고용센터|고용24|조기재취업|실업인정';
begin
  select * into s from public.jeju_share where id = 'main';
  if not found or not s.enabled or p_token is null or length(p_token) <> 48 or s.token <> p_token then
    return jsonb_build_object('error', 'closed');
  end if;

  select * into p from public.jeju_plan where id = 'main';
  d := coalesce(p.data, '{}'::jsonb);

  if s.hide_benefit and d <> '{}'::jsonb then
    d := d - 'benefit';
    d := jsonb_set(d, '{summary}', to_jsonb(regexp_replace(coalesce(d ->> 'summary', ''), '\s*실업급여가 끝난 뒤\s*', ' ', 'g')));
    d := jsonb_set(d, '{checks}', coalesce((
      select jsonb_agg(c) from jsonb_array_elements(coalesce(d -> 'checks', '[]'::jsonb)) c
       where (c ->> 'text') !~ skip), '[]'::jsonb));
    d := jsonb_set(d, '{phases}', coalesce((
      select jsonb_agg(jsonb_set(ph, '{tasks}', coalesce((
               select jsonb_agg(t) from jsonb_array_elements(ph -> 'tasks') t where (t ->> 'text') !~ skip), '[]'::jsonb)))
        from jsonb_array_elements(coalesce(d -> 'phases', '[]'::jsonb)) ph), '[]'::jsonb));
  end if;

  return jsonb_build_object(
    'plan', case when p.id is null then null else jsonb_build_object('data', d, 'done', to_jsonb(p.done), 'updated_at', p.updated_at) end,
    'interior', coalesce((
      select jsonb_agg(jsonb_build_object('id', i.id, 'url', i.url, 'thumb', i.thumb, 'title', i.title, 'note', i.note, 'created_at', i.created_at)
             order by i.created_at desc)
        from public.jeju_interior i), '[]'::jsonb),
    'products', coalesce((
      select jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name, 'category', x.category, 'source', x.source, 'price', x.price,
                                          'cost', x.cost, 'image', x.image, 'note', x.note, 'created_at', x.created_at)
             order by x.category nulls last, x.created_at)
        from public.jeju_products x), '[]'::jsonb)
  );
end $$;

revoke all on function public.jeju_share_view(text) from public;
grant execute on function public.jeju_share_view(text) to anon, authenticated;
