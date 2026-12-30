-- Milestone 6: games between strangers. A waiting quick game has no code to share:
-- the server function gives its empty seat to the next player who looks for a rival
alter table public.games add column quick boolean not null default false;

create index games_quick_waiting on public.games (created_at) where quick and status = 'waiting';
