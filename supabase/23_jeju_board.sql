-- ============================================================
-- 제주 매장 업무 보드 (2027-01-01)
-- - jeju_tasks: 업무 한 줄씩. 제목·담당(재희/영준/어머니/같이)·상태(할 일/진행 중/완료)·마감일·메모.
--   지우면 deleted_at 만 채운다 (나는 /jeju 업무 탭에서 되살릴 수 있다).
-- - 나는 로그인해서 테이블을 직접 읽고 쓴다 (RLS: 나만).
-- - 같이 일하는 사람(재희)은 로그인 없이 편집 링크 /jb/<token> 으로 들어온다.
--   이 링크로는 업무 보드만 추가·수정·삭제할 수 있고, 계획·판매 예정 물품·인테리어는 보기만 한다.
--   jeju_board_* 함수만 열려 있고, 다른 테이블은 이 함수들로 닿지 않는다.
-- - 토큰은 무작위 24바이트(48자). 새 링크로 바꾸면 예전 링크는 바로 막힌다.
-- - 보기 전용 공유 링크(/j/<token>)에도 업무 보드가 보기 전용으로 보인다.
-- 여러 번 실행해도 안전하다.
-- ============================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------- 업무
create table if not exists public.jeju_tasks (
  id          uuid primary key default gen_random_uuid(),
  title       text not null check (length(btrim(title)) between 1 and 200),
  owner       text not null default '같이' check (owner in ('재희', '영준', '어머니', '같이')),
  status      text not null default 'todo' check (status in ('todo', 'doing', 'done')),
  due         date,
  note        text check (note is null or length(note) <= 2000),
  sort        double precision not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  updated_by  text,
  deleted_at  timestamptz
);

alter table public.jeju_tasks enable row level security;

drop policy if exists "owner full access" on public.jeju_tasks;
create policy "owner full access" on public.jeju_tasks
  for all to authenticated
  using ((auth.jwt() ->> 'email') = 'craftttime@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'craftttime@gmail.com');

revoke all on public.jeju_tasks from anon;

-- ---------------------------------------------------------------- 편집 링크
create table if not exists public.jeju_board_link (
  id          text primary key default 'main' check (id = 'main'),
  token       text not null unique default encode(extensions.gen_random_bytes(24), 'hex'),
  enabled     boolean not null default false,
  holder      text not null default '재희' check (holder in ('재희', '영준', '어머니', '같이')),
  updated_at  timestamptz not null default now()
);

alter table public.jeju_board_link enable row level security;

drop policy if exists "owner full access" on public.jeju_board_link;
create policy "owner full access" on public.jeju_board_link
  for all to authenticated
  using ((auth.jwt() ->> 'email') = 'craftttime@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'craftttime@gmail.com');

revoke all on public.jeju_board_link from anon;

insert into public.jeju_board_link (id) values ('main') on conflict (id) do nothing;

create or replace function public.jeju_board_rotate()
returns text
language sql security invoker set search_path = '' as $$
  update public.jeju_board_link
     set token = encode(extensions.gen_random_bytes(24), 'hex'), updated_at = now()
   where id = 'main'
  returning token;
$$;

revoke all on function public.jeju_board_rotate() from public, anon;
grant execute on function public.jeju_board_rotate() to authenticated;

-- ---------------------------------------------------------------- 매장 화면 데이터 (안쪽 함수)
-- 두 공유 함수가 같이 쓴다. 바깥에서는 부를 수 없다.
create or replace function public.jeju_store_payload(p_hide boolean)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  p public.jeju_plan;
  d jsonb;
  skip constant text := '실업급여|구직급여|고용센터|고용24|조기재취업|실업인정';
begin
  select * into p from public.jeju_plan where id = 'main';
  d := coalesce(p.data, '{}'::jsonb);

  if p_hide and d <> '{}'::jsonb then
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
        from public.jeju_products x), '[]'::jsonb),
    'tasks', coalesce((
      select jsonb_agg(to_jsonb(t) - 'deleted_at' order by t.sort, t.created_at)
        from public.jeju_tasks t
       where t.deleted_at is null
         and not (p_hide and t.title ~ skip)), '[]'::jsonb)
  );
end $$;

revoke all on function public.jeju_store_payload(boolean) from public, anon, authenticated;

-- 보기 전용 공유 링크 (/j/<token>). 21_jeju_share.sql 과 같고, 업무 보드가 보기 전용으로 더해졌다.
create or replace function public.jeju_share_view(p_token text)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  s public.jeju_share;
begin
  select * into s from public.jeju_share where id = 'main';
  if not found or not s.enabled or p_token is null or length(p_token) <> 48 or s.token <> p_token then
    return jsonb_build_object('error', 'closed');
  end if;
  return public.jeju_store_payload(s.hide_benefit);
end $$;

revoke all on function public.jeju_share_view(text) from public;
grant execute on function public.jeju_share_view(text) to anon, authenticated;

-- ---------------------------------------------------------------- 편집 링크로 쓰는 함수

-- 링크가 맞는지 확인하고 링크 주인 이름을 돌려준다. 틀리면 null. 바깥에서는 부를 수 없다.
create or replace function public.jeju_board_check(p_token text)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  l public.jeju_board_link;
begin
  select * into l from public.jeju_board_link where id = 'main';
  if not found or not l.enabled or p_token is null or length(p_token) <> 48 or l.token <> p_token then
    return null;
  end if;
  return l.holder;
end $$;

revoke all on function public.jeju_board_check(text) from public, anon, authenticated;

-- 매장 화면 전체 + 업무. 실업급여 숨김은 보기 전용 링크 설정(jeju_share.hide_benefit)을 따른다.
create or replace function public.jeju_board_view(p_token text)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  who text := public.jeju_board_check(p_token);
  hide boolean;
begin
  if who is null then
    return jsonb_build_object('error', 'closed');
  end if;
  select s.hide_benefit into hide from public.jeju_share s where s.id = 'main';
  return public.jeju_store_payload(coalesce(hide, true)) || jsonb_build_object('holder', who);
end $$;

revoke all on function public.jeju_board_view(text) from public;
grant execute on function public.jeju_board_view(text) to anon, authenticated;

-- 업무 추가(id 없음) 또는 수정(id 있음). 바뀐 업무를 돌려준다.
create or replace function public.jeju_board_save(p_token text, p_task jsonb)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  who text := public.jeju_board_check(p_token);
  t public.jeju_tasks;
  v_id uuid;
begin
  if who is null then
    return jsonb_build_object('error', 'closed');
  end if;
  if jsonb_typeof(p_task) <> 'object' then
    raise exception 'bad task';
  end if;

  v_id := nullif(p_task ->> 'id', '')::uuid;

  if v_id is null then
    if (select count(*) from public.jeju_tasks where deleted_at is null) >= 500 then
      raise exception '업무가 너무 많아요 (500개까지)';
    end if;
    insert into public.jeju_tasks (title, owner, status, due, note, sort, updated_by)
    values (
      btrim(p_task ->> 'title'),
      coalesce(p_task ->> 'owner', '같이'),
      coalesce(p_task ->> 'status', 'todo'),
      nullif(p_task ->> 'due', '')::date,
      nullif(p_task ->> 'note', ''),
      coalesce((p_task ->> 'sort')::double precision, extract(epoch from now())),
      who)
    returning * into t;
  else
    update public.jeju_tasks set
      title      = case when p_task ? 'title'  then btrim(p_task ->> 'title') else title end,
      owner      = case when p_task ? 'owner'  then p_task ->> 'owner' else owner end,
      status     = case when p_task ? 'status' then p_task ->> 'status' else status end,
      due        = case when p_task ? 'due'    then nullif(p_task ->> 'due', '')::date else due end,
      note       = case when p_task ? 'note'   then nullif(p_task ->> 'note', '') else note end,
      sort       = case when p_task ? 'sort'   then (p_task ->> 'sort')::double precision else sort end,
      updated_at = now(),
      updated_by = who
     where id = v_id and deleted_at is null
    returning * into t;
    if not found then
      return jsonb_build_object('error', 'gone');
    end if;
  end if;

  return to_jsonb(t) - 'deleted_at';
end $$;

revoke all on function public.jeju_board_save(text, jsonb) from public;
grant execute on function public.jeju_board_save(text, jsonb) to anon, authenticated;

-- 업무 지우기. 실제로는 deleted_at 만 채워서 나중에 되살릴 수 있다.
create or replace function public.jeju_board_delete(p_token text, p_id uuid)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  who text := public.jeju_board_check(p_token);
begin
  if who is null then
    return jsonb_build_object('error', 'closed');
  end if;
  update public.jeju_tasks set deleted_at = now(), updated_at = now(), updated_by = who
   where id = p_id and deleted_at is null;
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.jeju_board_delete(text, uuid) from public;
grant execute on function public.jeju_board_delete(text, uuid) to anon, authenticated;
