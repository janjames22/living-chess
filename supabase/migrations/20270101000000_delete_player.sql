-- Milestone 7: a player can have their data deleted. The server function deletes the guest, and
-- white_id and black_id already become empty by themselves then. These triggers do the rest in
-- the same step, so no rival is left in a game with nobody. They also work when a guest is
-- deleted in another way, such as by hand

-- Leaving in the middle of a game is giving up
create function public.end_left_game() returns trigger
  language plpgsql set search_path = ''
as $$
begin
  new.status := 'finished';
  new.result := case when new.white_id is null then 'b' else 'w' end;
  new.end_reason := 'resignation';
  new.draw_offered_by := null;
  new.turn_started_at := null;
  -- The app ignores a row that is older than the one it has
  new.updated_at := greatest(now(), old.updated_at);
  return new;
end;
$$;
revoke execute on function public.end_left_game() from public, anon, authenticated;

create trigger end_left_game before update of white_id, black_id on public.games
  for each row
  when (new.status = 'active' and (
    (old.white_id is not null and new.white_id is null)
    or (old.black_id is not null and new.black_id is null)
  ))
  execute function public.end_left_game();

-- A game or a room that belongs to nobody any more goes too
create function public.delete_empty_game() returns trigger
  language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.games where id = new.id;
  return null;
end;
$$;
revoke execute on function public.delete_empty_game() from public, anon, authenticated;

create trigger delete_empty_game after update of white_id, black_id on public.games
  for each row
  when (new.white_id is null and new.black_id is null)
  execute function public.delete_empty_game();
