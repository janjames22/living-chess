-- Milestone 6: a game can end because a player's time is up
alter table public.games drop constraint games_end_reason_check;
alter table public.games add constraint games_end_reason_check check (
  end_reason in (
    'checkmate', 'stalemate', 'repetition', 'fifty-moves', 'too-few-pieces',
    'resignation', 'agreement', 'cancelled', 'timeout'
  )
);

-- The app can ask for `server_now` as if it were a column. A phone's own clock can be
-- minutes off, so it needs this to show how much time is left
create function public.server_now(public.games) returns timestamptz
  language sql stable set search_path = ''
as $$ select now() $$;
revoke execute on function public.server_now(public.games) from public, anon;
grant execute on function public.server_now(public.games) to authenticated, service_role;
