-- Milestone 6: the two players of a game may send each other emotes, straight from phone to phone.
-- Nothing is stored. The app knows only its own six and ignores everything else
create policy "players speak in their own games" on realtime.messages
  for insert to authenticated
  with check (
    realtime.messages.extension = 'broadcast'
    and exists (
      select 1 from public.games
      where 'game:' || games.id::text = (select realtime.topic())
        and (select auth.uid()) in (games.white_id, games.black_id)
    )
  );
