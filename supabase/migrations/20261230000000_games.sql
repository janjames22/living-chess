-- One row per online game. Only the server function `game-action` writes here.
create table public.games (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-HJKMNP-Z2-9]{6}$'),
  white_id uuid references auth.users (id) on delete set null,
  black_id uuid references auth.users (id) on delete set null,
  status text not null default 'waiting' check (status in ('waiting', 'active', 'finished')),
  result text check (result in ('w', 'b', 'draw')),
  end_reason text check (
    end_reason in (
      'checkmate', 'stalemate', 'repetition', 'fifty-moves', 'too-few-pieces',
      'resignation', 'agreement', 'cancelled'
    )
  ),
  moves text[] not null default '{}',
  fen text not null,
  ply integer not null default 0,
  draw_offered_by text check (draw_offered_by in ('w', 'b')),
  -- For the clocks of milestone 6. Empty means a game without clocks
  initial_ms integer,
  increment_ms integer,
  white_ms integer,
  black_ms integer,
  turn_started_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ply = cardinality(moves))
);

create index games_white_id on public.games (white_id);
create index games_black_id on public.games (black_id);

-- Players may read their own games. Nobody may write from the app
alter table public.games enable row level security;
revoke all on public.games from anon, authenticated;
grant select on public.games to authenticated;
grant select, insert, update, delete on public.games to service_role;

create policy "players read their own games" on public.games
  for select to authenticated
  using ((select auth.uid()) in (white_id, black_id));

-- Tells both phones that something changed
create function public.broadcast_game() returns trigger
  language plpgsql security definer set search_path = ''
as $$
begin
  perform realtime.broadcast_changes(
    'game:' || new.id::text, tg_op, tg_op, tg_table_name, tg_table_schema, new, old
  );
  return null;
end;
$$;
revoke execute on function public.broadcast_game() from public, anon, authenticated;

create trigger broadcast_game after update on public.games
  for each row execute function public.broadcast_game();

create policy "players hear their own games" on realtime.messages
  for select to authenticated
  using (
    realtime.messages.extension = 'broadcast'
    and exists (
      select 1 from public.games
      where 'game:' || games.id::text = (select realtime.topic())
        and (select auth.uid()) in (games.white_id, games.black_id)
    )
  );
