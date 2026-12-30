-- Milestone 6: the two players of a game may also see whether the other one is there
alter policy "players hear their own games" on realtime.messages
  using (
    realtime.messages.extension in ('broadcast', 'presence')
    and exists (
      select 1 from public.games
      where 'game:' || games.id::text = (select realtime.topic())
        and (select auth.uid()) in (games.white_id, games.black_id)
    )
  );

alter policy "players speak in their own games" on realtime.messages
  with check (
    realtime.messages.extension in ('broadcast', 'presence')
    and exists (
      select 1 from public.games
      where 'game:' || games.id::text = (select realtime.topic())
        and (select auth.uid()) in (games.white_id, games.black_id)
    )
  );
