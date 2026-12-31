-- ============================================================
-- 보안 점검 (2027-01-01): 예전 표에 남아 있던 anon 권한을 걷어낸다.
-- RLS 정책이 본인만 허용해서 지금도 anon 은 0줄만 보이지만, 권한 자체를 없애 두 겹으로 막는다.
-- 친구·여행 공유는 friend_* / trip_* 함수로만 다뤄서 영향 없다. 여러 번 실행해도 안전하다.
-- ============================================================

revoke all on public.friend_places, public.friend_todos, public.friends, public.memos, public.progress_logs,
  public.project_items, public.projects, public.recurring_goals, public.rg_candidates, public.rg_checklist from anon;
