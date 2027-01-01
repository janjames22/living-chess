# Handoff: James Chess

**Status, 1 January 2027:** milestones 1 to 4 are built, and milestone 4, online with a friend, is done. The game is live at https://janjames22.github.io/living-chess/. The owner played an online game there between two phones, one on Wi-Fi and one on mobile data, and it worked. The real server refused an illegal move, an out-of-turn move and a repeated move sent straight to it. On a real phone, the owner has not yet played a whole two-person game on one phone, which milestone 1 waits for, timed level 5, or installed the game. Milestone 6 has begun: online games have clocks, six emotes and a sign when the rival is away, on the real server and the web. Quick match with a stranger is there too, so all of milestone 6 is built. Milestone 7 has begun: the Android app builds and runs on an emulator, but it has not been on a real phone yet. It is on the branch `android-app`, not on `main`.
**Next:** the owner tries the clocks, emotes, away sign and quick match between two phones. Milestone 5, the final art, has begun with a free model on the owner's Mac instead of fal.ai (section 8). The owner then chose a 3D look and the 3D Pip in `art/raw/pip/rest-1.png`. All 11 of his 3D pictures are in the game. The owner approved him on 1 January 2027. Bram's 11 pictures are in the game on the owner's Mac too, and the owner approved him on 1 January 2027. Vesna is in the game there too, also approved that day. So is Orla, approved the same day. So is Dolm, approved the same day. So is Aldric, approved the same day, so all six characters are done. The scene is in the game on the owner's Mac, approved the same day. So are the effects and icons, the last art of milestone 5, approved the same day. The owner had all the new art put on the web on 1 January 2027. Before telling many people about the game: CAPTCHA for guests (section 7) and a look at the Supabase plan. The three phone checks are still open. The owner approved the app icon on 1 January 2027. The game has sound, which the owner approved on 1 January 2027. The branch `android-app` is merged into `main`, so the web game has the icon, the sound and data deletion too. For milestone 7, next: the owner tries the app on their phone. Then the signed build and the store page.
**Code:** [janjames22/living-chess](https://github.com/janjames22/living-chess) on GitHub. It is public, so keep keys and private details out of every file, including this one.

`CLAUDE.md` holds the standing rules. This file holds the design, the plan and the progress. Keep both in the project's main folder.

## 1. The game

Chess for phones and browsers where each piece is a living character. Move a knight, and its rider gallops and leaps. Move a rook, and a stone giant stomps across the board. A capture is a short fight.

| Way to play | Internet | Who plays |
|---|---|---|
| Online | Needed | A friend on another phone, through a room code or link. Later, a quick match with anyone |
| With a friend | Not needed | Two people taking turns on one phone |
| Against the bot | Not needed | One person against the computer, five levels |

All three use the full rules: castling, en passant, promotion with a choice of piece, check, checkmate, stalemate, and draws by repetition, by 50 moves or by too few pieces.

## 2. Decisions so far

| Topic | Choice | Set by |
|---|---|---|
| Ways to play | Online, friend on the same phone, bot | Owner |
| Main feature | Every piece is a character that acts out its move | Owner |
| Art | Made with a free, open-source model on the owner's Mac, following the installed `game-assets-enhancement` skill. Not fal.ai, not Higgsfield | Owner |
| Look | 3D-looking characters, like film or toy figures, as pictures on a flat board, seen from slightly above | Owner |
| Armies | The same six characters in two colour sets | Proposed |
| Screen | Portrait phone first, then desktop | Proposed |
| Tools | React, Supabase and Capacitor, which the owner has already shipped to Google Play, plus Phaser 4 for the board | Proposed |
| On the web | The game may be on the web, through GitHub Pages | Owner |
| Name | James Chess. It was called Living Chess until 1 January 2027. The folder, the GitHub project, the web address and the names under which a phone saves games keep the old one, because changing them would break links and lose saved games | Owner |
| Android app ID | `io.github.janjames22.livingchess`. It can't change after the first upload to Google Play | Proposed |
| Sign-in | Play as a guest, no account needed | Proposed |
| Sound | Made in code, no files and no downloads. On by default, with a switch in Settings | Owner |
| Chat | Six fixed emotes and no typing, so nobody has to moderate messages | Proposed |

The owner can change anything marked "Proposed". Update this table when that happens.

## 3. The characters

There are two armies. **Dawn** plays White in cream and gold. **Dusk** plays Black in indigo and violet. Menus still say White and Black.

| Piece | Character | How it moves | How it captures | Special moment |
|---|---|---|---|---|
| Pawn | **Pip**, an eager recruit in a helmet that is too big | Marches with quick little steps. The two-square start is a short run | Ducks in on the diagonal and jabs with his spear | Promotion: he kneels in a burst of light and stands up as the new piece |
| Knight | **Bram**, a cheerful rider on a stubborn horse | Gallops, then makes one high leap over everyone in between | Lands so hard that the rival tumbles away | The leap itself |
| Bishop | **Orla**, a calm hooded sage with a lantern staff | Glides along the diagonal, leaving a fading trail of light | Stops one square short and throws a bolt of light | Her lantern glows brighter on her side's turn |
| Rook | **Dolm**, a stone giant shaped like a tower | Stomps in a straight line. Dust rises and the board shakes a little | Charges shoulder first | Castling: he walks around the king and plants his shield beside him |
| Queen | **Vesna**, the fastest blade in the army | Dashes in any direction, leaving after-images | Makes one spinning slash as she arrives | Giving check: she points her blade at the rival king |
| King | **Aldric**, an old king in a heavy cape | Takes one slow, careful step with the cape dragging | Gives a single bonk with his sceptre | In check, he clutches his crown. At checkmate, he kneels and puts it down |

For all six:

- Give each one a very different outline: small and round (Pip), a horse (Bram), tall and thin (Orla), a square block (Dolm), slim with a long blade (Vesna), a wide cape and crown (Aldric).
- Put a small classic chess symbol on the base under each character, because new players need to see which piece is which. A setting can hide it.
- Resting characters only breathe, with a tiny squash and stretch done in code. Only characters taking part in the move play picture frames, which keeps the phone cool.

## 4. What happens when a piece moves

1. **Tap a piece.** It hops up and its legal squares light up at once.
2. **Tap a square.** chess.js checks the move. The game state and the clock change now, before any animation.
3. **Turn.** The character faces the target. The art faces right, and code mirrors it to face left.
4. **Travel.** It crosses in its own style, taking 350 to 900 ms depending on distance. Step through the walk frames by distance covered, not by time, so the feet do not slide.
5. **Fight, if it is a capture.** Stop just short, wind up and strike. The rival reacts and puffs into dust, then the winner steps onto the square. Keep the whole capture under 1.8 seconds.
6. **Land.** A small squash, a little dust, then rest.
7. **React.** Check, checkmate, castling or promotion plays last.

**Camera.** On a 360 px phone one square is 45 px, so the characters are small. In Full mode, zoom in to about 1.6× for captures, then ease back out. Skip the zoom when either clock is under 20 seconds.

**Speed.** The settings are Full, Quick (half the time, no zoom) and Off (pieces slide). A tap during an animation skips to its end. If an online rival moves while an animation is running, play the queue at double speed. If the board is more than one move behind, jump to the current position.

Every move, from any way to play, becomes one of these:

```ts
import type { Color, PieceSymbol, Square } from 'chess.js'

interface MoveEvent {
  san: string
  color: Color
  piece: PieceSymbol // a promoting pawn is still 'p'
  from: Square
  to: Square
  bigPawn: boolean // the pawn's two-square first step
  captured?: { piece: PieceSymbol; square: Square }
  castle?: { rookFrom: Square; rookTo: Square }
  promotion?: PieceSymbol
  outcome: 'none' | 'check' | 'checkmate' | 'stalemate' | 'draw'
}
```

Build it from the `Move` that chess.js returns, using `isEnPassant()`, `isKingsideCastle()`, `isQueensideCastle()` and `isBigPawn()`. The older `flags` field is deprecated.

Cases that are easy to get wrong:

- **En passant.** The captured pawn does not stand on `to`. It is on the `to` file and the `from` rank.
- **Castling.** One event moves two characters.
- **Promotion by capture.** The fight comes first, then the change.
- **Drawing order.** Characters lower on the screen are drawn in front. A leaping knight is in front of everyone.

**Sound.** Every sound is a cue in the scene, like a step or a puff, so a skipped scene is silent from then on and Quick plays them closer together. With animations off, a wooden tap, a puff for a capture, and the sounds for check and the end stay.

- `src/board/sounds.ts` holds the 22 sounds as recipes of notes and noise, which are worked out when the app opens (0.1 seconds on the owner's Mac). `soundPlayer.ts` plays them. To change one, change its recipe.
- A phone's small speaker plays little below 300 Hz. So heavy sounds, like Dolm's stomp, need tones above that. `drive` adds them.
- A browser allows no sound before the first tap. That tap wakes the speaker, so picking up the very first piece may be silent.
- Nothing plays while the game is not on the screen. On an iPhone it should follow the silent switch and leave the player's music on; that has not been tried.

## 5. How the code fits together

```
this phone / bot / online rival
        -> game session (chess.js)
        -> MoveEvent
        -> choreographer
        -> characters on the board
```

- **Seats.** Every game has two seats. This phone, the bot or an online rival fills each one. The board never knows which of them moved. `src/core/match.ts` gives out the seats.
- **Choreographer.** A plain function that turns a `MoveEvent` into a timed list of actions, such as "Pip runs to e4" and "dust at e4". It has no Phaser code, so tests can check it.
- **Offline.** `vite-plugin-pwa`, set up in `vite.config.ts`, saves every file of the built app on the phone during the first visit. When there is a new version, it replaces those files while the app is open, and shows the next time the app is opened. So a running game must already have everything it needs. Load nothing later with `import()`, and load pictures and sounds before the game starts.
- **Characters.** `PuppetCharacter` draws every character on the board. A piece without final art is made of simple shapes that turn around their joints. A piece with final art shows painted pictures instead, chosen by `paintedTravelPose` and `paintedActionPose` in `poses.ts`. `src/board/artSheets.json`, written by `npm run art`, lists which pieces have final art, so art can arrive one character at a time. `paintedArt.ts` loads the sheets before the board opens. If one does not load, that piece stays the simple character.

```ts
import type { Square } from 'chess.js'

interface CharacterView {
  face(direction: 'left' | 'right'): void
  play(action: 'rest' | 'move' | 'attack' | 'hurt' | 'defeat' | 'special' | 'land' | 'rise' | 'yield', ms?: number): Promise<void>
  travelTo(square: Square, ms: number, route?: { short?: number; bend?: number }): Promise<void>
  skip(): void // jump to the end of whatever is playing
}
```

## 6. The bot

- **Library.** js-chess-engine 2.4.6 has an MIT licence and runs on the phone with no internet.
- **Where it lives.** `src/bot/chooseMove.ts` picks a move from the full move list. `botWorker.ts` runs it beside the app, `bot.ts` talks to that worker, and `seatBot.ts` makes the bot's moves through the same `play()` as everyone else.
- **Calling it.** Run it in a Web Worker so the board stays smooth. Use `ai(fen, { level, play: false, analysis: true })`. It answers in capitals, like `{ "E2": "E4" }`, and does not name a promotion piece, so always send `promotion: 'q'` to chess.js.
- **Levels.** 1 to 5: Beginner, Easy, Medium, Hard, Expert. In 8-game test matches with the finished bot, each level beat the one below it and lost no game: 5 beat 4 with 5 wins and 3 draws, 4 beat 3 with 7 and 1, 3 beat 2 with 5 and 3, and 2 beat 1 with 8 wins. Level 1 sees no further than its own move, so it misses a mate in one unless it is 3 points ahead.
- **Speed.** Levels 4 and 5 look one step deeper at a time, and stop when the next step would probably bring the total over 4 seconds. A slow phone then looks less deep instead of taking longer. On a server, level 5 took 3 seconds at most, and about as long on a processor slowed down three times. Still time it on a real phone. If level 5 takes more than 5 seconds, lower `THINK_MS` in `chooseMove.ts`.
- **Feel.** The bot answers 400 to 900 ms after your move, so it seems to think. It also lets your piece finish its scene first, plus a quarter of a second. It goes by the clock in `src/core/stage.ts`, so a broken animation can't hold it up, and a tap that skips the scene brings its answer sooner.

**Known weakness and its fix.** The bot often repeats moves when it should finish a won game. Without a fix, levels 3 and 4 won only 7 and 11 of 20 easy test endings (ten, each with both colours). When the bot is 3 or more points of material ahead, it rescores the moves in `analysis` like this:

1. Always play a checkmate if there is one, and drop moves that cause a draw.
2. Subtract 200 for each earlier time the resulting position appeared in the game.
3. If the rival has only a king left, look at his best reply. Add 40 × his distance from the centre there, and subtract 15 × the distance between the kings. Measure distance from the centre as the larger of |file − 4.5| and |rank − 4.5|, and distance between the kings in king steps.
4. If another move than the engine's own comes out on top, look at it again, and drop it if it really scores 150 or more below. Only the engine's best score is exact. The others mean "no better than this".

The first plan measured point 3 before the rival's reply and had no point 4. That won 16 and 18 endings at levels 3 and 4. With the fix as it is now, level 3 won 18 of 20, and levels 4 and 5 won 19. All they miss is mate with two bishops and nothing else, which is rare. Levels 1 and 2 use the same fix but look less far, and won 9 and 13.

**Stockfish** is much stronger, but it uses the GPL-3.0 licence. Shipping it inside the app may mean sharing the app's source code. Do not add it unless the owner has checked the licence and agreed.

## 7. Online play

**Data.** One table, `games`: `id`, `code`, `quick`, `white_id`, `black_id`, `status` (waiting, active, finished), `result`, `end_reason`, `moves` (full list, in order), `fen`, `ply`, `initial_ms`, `increment_ms`, `white_ms`, `black_ms`, `turn_started_at`, `draw_offered_by`, `created_at`, `updated_at`. In a game without clocks, the five clock columns are empty.

**Server.** One Edge Function, `game-action`, handles create, join, move, resign, offer draw, accept draw and claim timeout. For a move, it:

1. checks that the player is in this game and that it is their turn
2. checks that `ply` is the next expected number, which blocks double taps and late messages
3. rebuilds the game from `moves` with `npm:chess.js@1.4.0` and tries the move
4. takes the time used off the player's clock, using server time only, then adds the increment
5. saves the move, position and result in one update that succeeds only if `ply` has not changed

It also handles cancelling a room that is still empty. The rules are in `supabase/functions/game-action/handle.ts`, which knows nothing about Supabase, so the unit tests and the browser tests run the same file. `protocol.ts` beside it is shared with the app.

**Clocks.** Whoever opens a room picks 5 minutes + 3 seconds a move, 10 + 5 (already chosen), 15 + 10, or no clock. The list is `CLOCKS` in `protocol.ts`. White's time starts when the friend joins.

- Only the server ends a game on time. At zero, either phone sends `claim-timeout`, and the server looks at its own time. Anything a player sends after their time is up also ends the game. If both players are away, it ends when one of them comes back.
- The side that runs out loses. If the rival has only a king left, it is a draw.
- A phone's own time can be wrong, so every answer carries `server_now`, and the app goes by that. In the database it is a function that can be asked for like a column.
- Your move stops your clock on the screen at once. With no connection your clock runs on, because on the server it does too.
- Under 20 seconds a clock turns red and shows tenths, and the camera stops moving in on fights.
- Publish in this order: database, function, web. The new app asks for `server_now`, which the old database does not have.

**App.** `src/online/onlineGame.ts` plays the rival's side and sends yours, through the same `play()` as everyone else. Your move shows at once. If the server refuses it, the board jumps back to the server's game. `supabaseServer.ts` is the only file that knows Supabase, and it connects at the first online action, never before. The online game is saved apart from the friend or bot game, which comes back afterwards.

**Draw offers.** An offer stands until the rival accepts it or moves. If both offer, it is a draw.

**Quick match.** "Anyone" in the New game window pairs two strangers, 10 minutes + 5 seconds each, with colours by chance.

- The one who waits sits in a normal game with `quick` set and one empty seat. The app sends `quick` again every 10 seconds, only while it is on the screen. The server forgets a player it has not heard from for 25 seconds.
- Two may wait in rooms of their own. Then the later one moves to the earlier one's room, closing their own first. So nobody ends up in two games, and the answer to `quick` can be another game than before.
- Until both have moved, either player may cancel, and nobody loses. That is for strangers who never show up. If a player has a quick match going, `quick` brings them back to it.

**Emotes.** The six are in `src/online/emotes.ts`. They go from phone to phone as a broadcast on the game's own channel, so nothing is stored and the server function is not involved. A rule on `realtime.messages` lets only the two players send there. The app shows only its own six, for 3 seconds, and drops any that come faster than one per 1.5 seconds. Your own shows once Supabase says it has it. The channel stays open after the game until you leave, for a last "Good game!". "Mute rival" in the same window hides the rival's for that game.

**A rival who is away.** Each phone says on the game's channel whether the game is on its screen (Supabase Presence). When the rival closes the game, opens another app or loses the connection, the title turns gold after 5 seconds and says "Brave Rook 42 is away". It changes nothing in the game: the clock decides. The sign shows only for a rival who was seen in this game before, because an app from before this feature never announces itself.

**Live updates.** A database trigger calls `realtime.broadcast_changes` on the private channel `game:<id>`. Follow [Supabase's Realtime guide for AI tools](https://supabase.com/docs/guides/getting-started/ai-prompts/use-realtime). Treat each broadcast as a nudge that can be missed. Fetch the game row when connecting, reconnecting and returning to the app, then catch up from `moves`. The app also looks by itself every 15 seconds, or every 3 seconds while it has no connection.

**Safety.**

- Row Level Security lets players read only their own games. Nobody can insert, update or delete from the app.
- Joining by code goes through the server function, so nobody can list the codes.
- Room codes have 6 letters and digits, without look-alikes such as 0 and O. They expire after 24 hours if nobody joins, and when their owner opens another room.
- Guests use Supabase anonymous sign-in and get a random name such as "Brave Rook 42". It is worked out from the guest's id (`src/online/guestName.ts`), so it is not stored.
- Turn on CAPTCHA for guest sign-in before the public launch.

**Deleting your data.** "Delete my online data" in Settings asks once more, then sends `delete-me`. Google Play asks for this in the app and on a web page, which is `public/delete-data.html`.

- The function deletes only the guest who asks, through Supabase's own sign-in service. Everything else happens in the database in the same step (`20270101000000_delete_player.sql`): a game still going ends as given up, the guest's seats become empty, and a game or room with nobody left is deleted. So it is all or nothing, and it also works for a guest deleted by hand.
- The rival keeps the moves of their game and sees "a guest". The page says so, and says what Supabase itself keeps for a while.
- While it runs, the app asks the server nothing else, because that could make a new guest. If the answer gets lost, a second try finishes the job.
- A deleted guest's key still works for up to an hour. It can read nothing, and the database refuses a new game for it.
- Publish in this order: database, function, web.
- In the Supabase dashboard, under Authentication > Audit Logs, "Write audit logs to the database" must stay off, or records of a deleted guest stay there. On 1 January 2027 the two test guests had left none.

**Supabase plan.** The free plan allows two active projects and 200 live connections at once, which is about 100 games. It pauses a project after a week of low activity ([pricing](https://supabase.com/pricing), checked 29 December 2026). Check that a free project slot is open, and plan for a paid plan before the public launch.

**The real project.** `chess_live`, id `qbaabsvxedqllkeyscfa`, in Ireland (eu-west-1). The file `.env` holds its address, its **publishable** key and its region. All three may be public. Secret keys and the database password may not.

- `npx` fetches the Supabase tool, so it is not a dependency. The owner signs in once per computer, in the Terminal app: `npx supabase login`.
- After a change, look first and then apply. `--remote` means the real project, not a copy on this computer:
  ```bash
  npx supabase db push --remote --dry-run    # then again without --dry-run
  npx supabase config diff                   # then: npx supabase config push
  npx supabase functions deploy game-action --use-api
  ```
  When Claude runs these, the push and the deploy also need `--yes`, once the owner has agreed.
- The function runs beside the database (`VITE_SUPABASE_REGION`). That cut a move from about 1.6 to 0.4 seconds. From the owner's computer, the other player sees a move after about 1 second. A project nearer to the players would be faster still, but a project can't move, so that means a new one.

**On the web.** GitHub Pages is on, with GitHub Actions as its source. Every push to `main` puts the game on https://janjames22.github.io/living-chess/ (`.github/workflows/pages.yml`).

**The Android app.** Capacitor 9 puts the built game in an app. `capacitor.config.json` holds its name and ID, and `android/` is the app's own project. `npm run android` builds the game in Vite's mode `android`, into `dist-android`.

- That mode has no service worker. The app has every file inside, and a saved copy would hide the next update.
- The app's page is `https://localhost`, so an invite link uses `VITE_WEB_ADDRESS` from `.env.android`. The friend's link opens the web game. To make links open the app, a file must stand at the top of the web address, so outside this project.
- The browser inside an app has no share window, so "Send the link" copies the link. A real share window needs `@capacitor/share` (a new dependency, so ask first).
- `MainActivity.java` makes the back button close the open window first, and then leave the game. `BackButtonTest.java` checks it on an emulator: `./gradlew connectedDebugAndroidTest`. On a real phone this test removes the game and its saved data afterwards.
- Backup is off, because it would copy the guest's sign-in to Google and the next phone.
- The icon is the painted Bram, close up in front of a chessboard, because his whole figure can't be seen at 48 px. `makeAppIcon()` in `scripts/art.ts` makes it with `npm run art`: four files in `public/icons` and two layers for Android.

**Two files: APK to try, AAB for Google Play.**

| | Test APK | AAB |
|---|---|---|
| What for | Installing on a phone without Google Play | Uploading to Google Play, which takes new apps only in this form |
| Signed with | The test key on the owner's Mac | The owner's own upload key, which does not exist yet |
| State | Works | Not made yet |

*The test APK*

1. `npm run android`, then `cd android && ./gradlew assembleDebug`.
2. The file is `~/Library/Caches/living-chess-android/app/outputs/apk/debug/app-debug.apk`. It needs Android 8 or newer. Best with a USB cable: `./gradlew installDebug` builds it and puts it on the phone. Or copy it by USB or Google Drive. Messenger refused the file when the owner tried.
3. Open it on the phone and allow the app you opened it from to install apps.
4. A newer test APK from the same Mac installs over the old one and keeps the saved game. The Google Play version does not, because its key is another one: remove the test app first. That also removes the saved game and the guest, so tap "Delete my online data" before.

Never publish the test APK. It is open to debugging tools.

*The AAB for Google Play*

1. Owner: say yes to the app ID. It can't change after the first upload.
2. Owner: make the upload key in the Terminal app, not through Claude, so the password stays out of the chat. Keep the file outside this project, with a copy in a second safe place, and the password in a password manager:
   ```bash
   keytool -genkeypair -v -keystore ~/living-chess-upload.jks -alias upload -keyalg RSA -keysize 4096 -validity 10000
   ```
3. Claude: let `android/app/build.gradle` sign the release build. It reads the key's place and passwords from the owner's `~/.gradle/gradle.properties`, never from a file in this project, which is public. Git already ignores `*.jks`, `*.keystore`, `*.apk` and `*.aab`.
4. Raise `versionCode` in `android/app/build.gradle` by one for every upload. It is 1 now.
5. `npm run android`, then `cd android && ./gradlew bundleRelease`. The file should be `~/Library/Caches/living-chess-android/app/outputs/bundle/release/app-release.aab`.
6. Try the release build on a phone, not only the test APK.
7. Owner: in the Play Console, use Play App Signing, fill in the store page and the Data safety form with the web page about deleting data, and upload the AAB to closed testing.

Google's rules, checked on 1 January 2027: a new app must target Android 16 (API 36) or newer, and this one targets 37. A personal developer account made after 13 November 2023 needs 12 testers who stay for 14 days in a row before the app can go public ([rule](https://support.google.com/googleplay/android-developer/answer/14151465)).

## 8. Art

### What the skill is

`game-assets-enhancement` is a set of instructions. It contains no ready-made pictures. It was written for fal.ai, but the owner chose a free model instead (30 December 2026). With it, Claude writes a style guide, makes each picture, cuts out the background and puts it in the game.

### Setup, once

The model is [FLUX.2 klein 4B, 4-bit](https://huggingface.co/Runpod/FLUX.2-klein-4B-mflux-4bit), with an Apache 2.0 licence. The tool that runs it is `mflux` 0.25.0. Both are on the owner's Mac (M1, 8 GB) and are not part of the game: the tool in `~/.local/share/living-chess-art`, the model (4.6 GB) in `~/.cache/huggingface`. To set them up again:

```bash
mkdir -p ~/.local/share/living-chess-art && cd ~/.local/share/living-chess-art
python3 -m venv boot && boot/bin/pip install uv
boot/bin/uv venv --python 3.12 env && boot/bin/uv pip install --python env/bin/python mflux
env/bin/hf download Runpod/FLUX.2-klein-4B-mflux-4bit
```

A new picture, and an edit of an approved one:

```bash
M="--model Runpod/FLUX.2-klein-4B-mflux-4bit --base-model flux2-klein-4b --low-ram --width 512 --height 512 --steps 4"
env/bin/mflux-generate-flux2 ${=M} --prompt-file prompt.txt --seed 1 --output new.png
env/bin/mflux-generate-flux2-edit ${=M} --image-paths rest-1.png --prompt-file change.txt --seed 1 2 --output move.png
```

A picture takes about 1 to 2 minutes. Paint one at a time and close other apps, because memory is nearly full.

### How to use the skill for this game

- **Follow:** style guide first, one picture per object, one approved "anchor" picture that all others match, every animation frame edited from frame 1, all frames on one canvas with the feet at the bottom, no text in pictures.
- **Skip:** scrolling layers, hills and props that sweep past. This is a still scene: backdrop, board, characters, frame.
- **Add: light from above.** Code mirrors the characters, so side light would jump from one side to the other.
- **Add: one picture set for both armies.** Paint army cloth in pure magenta (#FF00FF) and use magenta nowhere else. `npm run art` swaps it for the Dawn or Dusk colours. It works on Pip's resting picture, in both colours at 45 px. The model paints a darker magenta than #FF00FF, so pick the cloth by its hue, not by the exact colour.

### Pictures

| Set | Pictures |
|---|---|
| Each of 6 characters: rest 1, move 4, attack 3, hurt 1, defeat 1 | 60 |
| Specials: Pip kneeling, Bram leaping, Dolm's shield, Aldric in check, Aldric kneeling | 5 |
| Scene: backdrop, board rim, light square, dark square, two corner props | 6 |
| Effects: dust, slash, light bolt, hit spark, puff | 5 |
| Icons: online, friend, bot, settings | 4 |
| **Total** | **80** |

The pictures are free. Before the switch, fal.ai would have cost about $13 to $27 for all 80.

### Order

1. Write `STYLE.md`. Done.
2. Make Pip's resting picture. This is the anchor. Done, and approved by the owner: `art/raw/pip/rest-1.png`, with its prompt beside it. The flat Pip he was made from is in `art/raw/pip-flat`, which the game does not use.
3. Make Pip's other 10 pictures as edits of the anchor and put him in the game. Done, and approved by the owner on 1 January 2027.
4. Make the resting picture of the other five. View all six side by side at 45 px and fix any that look alike. Done. The owner approved all five on 1 January 2027, Vesna after she got a bigger crown. The chosen ones are in `art/raw`. Dolm needs `"shadow": 195`, or his grey legs are taken for a ground shadow, and `"coolShadow": 110`, which removes the darker shadow by its bluish tint. Vesna has `"hole": 300`, or her armour gets holes.
5. Finish one character at a time. Bram is in the game and approved. Vesna is in the game and approved. Orla is in the game and approved. She glides, so her four moving pictures show her robe swaying, not steps. `"lantern": true` in her `art.json` gives the glass each army's light and tells the game where the lantern is in every picture, for the glow, the trail and the bolt. She has no special picture, because the game never plays one for her. Dolm is in the game and approved. Aldric is in the game and approved. He has a second special picture, `special-2`: on his knees with his crown on the ground. `PAINTED_BEATEN` keeps him like that after checkmate and after a reload. Keep his crown clear of the next square, or the piece there hides it. He is never captured, so his hurt and defeat pictures never show.
6. Make the scene, effects and icons. The scene is in the game and approved: `makeScene()` in `scripts/art.ts` turns `art/raw/scene` into the `scene-*.webp` files. `drawPaintedBoard()` draws the tiles and the rim inside the board, and `index.css` puts the courtyard behind the whole screen and the props above the buttons. The tiles keep the exact cream and brown from `STYLE.md`; only the grain is painted. If the board's art does not load, the plain squares stay. The effects and icons are in the game and approved: the effects are painted on black, because white dust can't be cut out of white, and `EFFECTS` in `src/board/paintedArt.ts` holds their sizes. The bolt is painted white and gets each army's light. The simple shapes and the drawn settings icon stay as the fallback.

### Starter prompts

These made the flat Pip. For the 3D look, use the prompts beside the pictures in `art/raw/pip`: `rest-1.prompt.txt` for a resting picture and `move-1.prompt.txt` for turning a flat pose into 3D.

Pip's resting picture:

> Full-body game character, hand-painted cartoon with thick warm brown outlines, saturated colours and soft painterly shading. Pip, a small eager recruit: round face, helmet too big for his head, short spear held upright, stubby legs. Three-quarter view facing right, standing relaxed, both feet flat. Big simple shapes that stay readable at 45 pixels wide. Warm light from directly above. His tunic and helmet plume are pure magenta (#FF00FF), and nothing else is magenta. Plain solid white background, whole body in frame, no text, no ground, no cast shadow.

One of his walking frames, as an edit of the first walking frame:

> Keep the character absolutely identical: same face, helmet, spear, colours, size and position on the canvas. Only redraw the legs. This is the passing frame of a march: both feet under the body, near knee lifted.

### Files

Originals go in `art/raw/<name>/<action>-<number>.png`, for example `art/raw/pip/move-1.png`, 512 px, each with its prompt beside it. `art.json` in the same folder says which piece it is, how tall it stands, and how wide its dark edge is, and corrects single pictures that were painted too big or small. A folder without it is skipped. `npm run art` (`scripts/art.ts`, with `sharp`) cuts the figures out, removes the ground shadow, recolours the cloth for both armies, stands them on one spot and writes `public/art/<name>.webp`.

What helps with this model:

- For Bram and Vesna, the poses were painted straight from the 3D resting picture, without a flat one first. That works too. Shrink the resting picture to 400 px on a 512 px white canvas first, so a stretched pose fits, and correct it with `"scale": 1.2` in `art.json`.
- Describe where each leg is. With "running" in all four prompts, Vesna's four running pictures came out the same.
- `npm run art` may take a grey sword near the ground for a shadow and cut it. Give that one picture its own `"shadow": 160` in `art.json`. A higher number for all pictures leaves real shadows under the feet.
- White left between a lantern and its handle: set `"gap": 130` in `art.json`. Much lower, and the whites of the eyes become holes.
- Keep a thing in the character's hand on the same side in all four moving pictures, or it flickers. Say on which side of the picture it is.
- For the second stride, say that the near arm and leg swing forward, in front of the body. Otherwise the same leg leads every time. Two strides with opposite arms read as a walk at 45 px.
- Don't compare with another animal: "sits like a dog" painted a dog.
- Paint a pose flat first, and then turn that picture into 3D. All ten of Pip's poses kept their pose this way, with one spear each.
- Make at least two tries of each pose. It sometimes adds a second spear, a belt buckle or an eye patch.
- Ask for simple poses. "Knee lifted high" became a high kick, and "helmet over his eyes" became an eye patch.

## 9. Build order

### Milestone 0: Setup

- [x] Check that `node -v` says 24 or newer.
- [x] Create the project here without touching the two markdown files:
  ```bash
  npm create vite@latest .scaffold -- --template react-ts --no-interactive
  cp -r .scaffold/. . && rm -rf .scaffold
  npm install phaser chess.js js-chess-engine @supabase/supabase-js zustand
  npm install -D vitest @playwright/test vite-plugin-pwa
  npx playwright install chromium
  ```
- [x] In `package.json`, change the name to `living-chess` and add the scripts `"test": "vitest run"` and `"e2e": "playwright test"`.
- [x] Start a git repository. Keep keys in `.env.local`, which the template already keeps out of git.

**Done when** an empty board opens on a phone through `npm run dev -- --host`, and test, lint and build pass.

### Milestone 1: Chess on one phone

- [x] Full rules for two people taking turns, with simple characters that slide
- [x] Legal-square highlights, promotion picker, captured tray, undo, new game, result screen
- [x] Choice to flip the board after each turn
- [x] The game is saved, so closing the app loses nothing (the Flip choice too)

**Done when** two people finish a whole game on one phone. Tests cover castling on both sides, en passant for both colours, promotion, stalemate and all three kinds of draw.

### Milestone 2: The characters act

- [x] `PuppetCharacter` for all six pieces
- [x] The choreographer, with every move in section 3
- [x] Capture zoom, tap to skip, and the Full, Quick and Off settings

**Done when** each piece clearly moves in its own way at phone size, and skipping always leaves the same board.

### Milestone 3: Bot and offline

- [x] Five levels, with the ending fix from section 6
- [x] Browser version installs and opens with no internet

**Done when**, in airplane mode, the app opens and a full bot game can be finished at every level without the animation freezing.

### Milestone 4: Online with a friend

- [x] Guest sign-in, room code and link, live moves, resign and draw offers
- [x] Reopening the app returns to the game

**Done when** two phones on different networks finish a game. The server refuses an illegal move, an out-of-turn move and a repeated move sent straight to it.

### Milestone 5: Final art

It can start any time after milestone 2.

- [x] The six art steps in section 8, with both approvals

**Done when** someone who has never seen the game can name all six pieces at 45 px.

### Milestone 6: Clocks and quick match

- [x] Chess clocks for online games
- [x] Six emotes
- [x] Reconnecting: show when the rival is away
- [x] Quick match with a stranger, and muting a rival

**Done when** a player who leaves loses on time, and both phones always show the same result.

### Milestone 7: Android

- [x] Capacitor build that plays offline and online
- [x] App icon with the painted Bram, also for the web
- [x] Sound, with a switch in Settings
- [x] Test APK, tried on the emulator. The steps are in section 7
- [ ] The owner has tried it on a real phone
- [x] Final name: James Chess
- [ ] The app ID confirmed, and the owner's upload key
- [ ] Signed AAB for Google Play
- [ ] The store page, and the upload to closed testing
- [x] Data deletion: the button, the database step and the server function, tried on the real server. The owner's earlier Play Store app was not found on this Mac, so nothing was reused
- [x] The page about deleting data on the web, for the store: https://janjames22.github.io/living-chess/delete-data.html

**Done when** testers can install it from Google Play closed testing.

## 10. Traps already found

These came up while testing the tools in a throwaway project on 29 December 2026.

| Trap | What to do |
|---|---|
| On Node 22, npm installs js-chess-engine 1.0.2 from 2021 without an error | Use Node 24 or newer. `npm ls js-chess-engine` should show 2.x |
| `npm create vite` stops in a folder that has files, and its `--overwrite` option deletes them | Use the `.scaffold` steps in milestone 0 |
| chess.js throws an error on an illegal move | Wrap `move()` in try/catch |
| A FEN position forgets earlier moves, so repetition draws are missed | Save the full move list and replay it |
| The offline plugin skips all pictures by default | `globPatterns` in `vite.config.ts` names every kind of file the game uses. Add a new kind there, such as `ttf` or `wav`. `e2e/offline.spec.ts` fails if a file of the built app is not saved |
| In development, React starts the Phaser game twice | Harmless. To start it once, create the game inside a `setTimeout` that the effect's cleanup cancels |
| The first `npm run dev` reloads the page once by itself | Normal, not a bug |

These came up on 29 December 2026 during milestones 0 to 3. The last four happen only in Claude's cloud sessions, where the project was started.

| Trap | What to do |
|---|---|
| Board positions are in canvas pixels, which are device pixels: one 45 px square is 135 canvas pixels on a 3× phone | `src/board/startBoard.ts` draws at the screen's full density, because Phaser 4 has no resolution setting and its RESIZE mode looks soft on phones. Take every size from `fitBoard()` in `src/board/layout.ts`, never a fixed number |
| The build warns that its JavaScript file is over 500 kB | Expected: Phaser is most of the 1.9 MB (540 kB compressed). It is a warning, not an error |
| `npm audit` reports 4 moderate problems in glob and minimatch | They sit inside vite-plugin-pwa's build tools, which run only on the developer's computer. `npm audit fix --force` would downgrade vite-plugin-pwa to 1.1.0, so don't. Check again when the plugin updates |
| Vite won't start a second dev server for the same project, so the browser test fails if one is running on another port | Run it on port 5173, which `npm run e2e` reuses, or stop it first |
| Screenshots come too late to show a slide, which lasts a quarter of a second | In Playwright, call `page.clock.install()` before opening the page and `page.clock.pauseAt()` after it loads. Then step through the animation with `page.clock.runFor(16)`. CSS animations, such as pieces arriving in the tray, ignore this clock |
| When the whole Phaser game closes, its scenes get only the DESTROY event, not SHUTDOWN | Clean up on both, as `src/board/BoardScene.ts` does. Otherwise a closed board keeps reacting to moves |
| Anything drawn above the canvas is cut off, and the canvas ends a quarter of a square above the board. On a sideways phone it ends at the board's edge | `feetOf()` in `src/board/layout.ts` keeps a picked-up piece inside. `PuppetCharacter` limits a hop or a leap the same way, so a knight near the top row jumps lower |
| In development, React opens each window, closes it and opens it again. The browser reports the closing late, so a window that listened for `close` would shut at once | `src/ui/Dialog.tsx` listens for `cancel` instead, which Escape and the phone's back button send |
| Files and ranks are not screen positions once the board is flipped | Go through `squareCorner()`, `cellOf()` and `squareAt()` in `src/board/layout.ts`, also for drawing order. `src/core/boardSide.ts` decides who sits at the bottom, a moment after a move has ended |
| The board turning and the result window wait for a move to end, but they live outside the board | Both wait until `acting` is false in `src/core/stage.ts`, which gets its times from `sceneMs()` in `src/board/choreographer.ts`. A skipped scene ends it early. The game itself never waits for it |
| During a close-up, squares are not where they usually are on the screen | Turn a touch into a square with `cameras.main.getWorldPoint()`, as `BoardScene` does. In browser tests, `play()` in `e2e/phone.ts` first skips the scene |
| The phone's reduced-motion setting wins over the player's choice | Ask the stage for `speed`, never for `choice` and never `matchMedia` directly |
| Resting characters breathe, so two photos of the same board differ | In browser tests that compare photos exactly, call `holdStill()` from `e2e/phone.ts` first |
| A king who is mated stays on his knees, also after a reload | He takes that pose from the position (`dress()` in `src/board/BoardPieces.ts`), never from the scene, so skipping a scene can't lose it |
| A misspelt part name in `src/board/poses.ts` moves nothing and gives no error | `src/board/poses.test.ts` checks every name against `src/board/pieceArt.ts` |
| A phone may clear a web page's storage when space is short, and Safari also does so after some time without a visit. That takes the saved game, and the saved copy of the app until the next visit with internet | The save in `src/core/savedGame.ts` uses `localStorage`, which is enough for the browser. For the Android app in a later milestone, consider Capacitor's own storage (a new dependency, so ask first) |
| Two open tabs share one saved game, and the last move made in either one wins | Fine for now. Keep it in mind when online games are saved |
| While the game is on move 1, the engine picks among good moves at random, so its `move` can differ from the first line of `analysis` | `src/bot/chooseMove.ts` puts that move first. From move 2 it always plays the same in the same position |
| A worker hears nothing while it thinks | `src/bot/bot.ts` closes it when you undo or start again, and opens a new one for the next question |
| The development server sends the bot's worker as a file of its own, so there the bot can't start without a network | The built app has it inside (`?worker&inline` in `src/bot/bot.ts`). To try the bot with no network, open the app with `npm run build` and `npx vite preview` first |
| A new version deletes the old version's files, even while a game is open | Load nothing later (section 5). In a test, the bot's spare code was a file of its own, and the bot then kept thinking forever. `e2e/offline.spec.ts` brings in a new version during a game |
| The saved copy opens first. So after a new build, `http://localhost:4173` shows the old version once more | Normal: it keeps updates out of a running game. Open it a second time, or use a private window |
| A browser saves and installs nothing from a plain `http://` address, except `localhost`. The viewer of the private preview refuses it too | To install the game on a phone, it needs a web address that starts with `https://` |
| Playwright's small browser says that any page can be installed | To really ask, start the full one with a normal profile: `chromium.launchPersistentContext(folder, { channel: 'chromium' })`. Then send `Page.getInstallabilityErrors` through a CDP session |
| Every phone cuts the icon to another shape | `makeAppIcon()` in `scripts/art.ts` keeps Bram's head and the horse's nose inside the part that always shows: the middle 80% of the maskable web icon, and the middle 72 of 108 parts on Android. The iPhone one has no see-through corners |
| A longer line above the board wraps on a 320 px phone, and then the board moves | Keep the texts in `src/ui/statusText.ts` as short as "Checkmate! Black wins" |
| Right after dependencies or files change, the development server may reload the page during a browser test, which then fails with "Execution context was destroyed" or a move that did not happen | Run the tests again before looking for a bug |
| When the Mac is busy (Spotlight, iCloud), different browser tests fail each time | Look at `uptime`. If the load is far above 8, wait, or run `npm run e2e -- --workers 2` |
| Since the painted Pip, a full browser run on the owner's Mac often fails one of the last online tests, because a page does not answer for 5 seconds. It is not always the same test, and each passes alone. The cause is not known. The version before Pip passed its one clean full run, so Pip is not ruled out. But with the processor slowed down 6 times, the game is as smooth as before and opens 0.1 seconds later. "A new version waits" also fails beside other tests in the version before Pip | Run the failed test alone. If it fails there too, it is a real bug. To look further, run both versions in full several times |
| A cloud session has Node 22 | Download the Node 24 Linux x64 build from nodejs.org, unpack it and put its `bin` folder first on the PATH before `npm install`. Check with `node -v` |
| In a cloud session, `npx playwright install chromium` can't download, and the Chromium already installed is older than the project's Playwright | Run `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npm run e2e`. On an ordinary computer, run `npx playwright install chromium` once and leave the variable out |
| A cloud session's files are lost when its computer is recycled | Push to GitHub before stopping |
| A phone can't reach a dev server that runs in a cloud session | Update the owner's [private board preview](https://claude.ai/artifact/F9wnccfcuoYBJ1Kr68w3AH) (artifact `729fa79d-9d82-41de-bc32-1ecec27171a2`). Every file in it must be read before it goes up, and the full 1.8 MB build is too big to read. So build only the project's own code, unminified, with Phaser, chess.js, js-chess-engine and React left out, and let the import map in the page's `index.html` load those from jsDelivr. The bot's worker can't use that map, and may load files from other sites only from inside its code. So it is a file of its own, which fetches chess.js and then the engine's 20 files in order. React's package has no files that a browser can load as they are, so Preact 11.3.0 stands in for it, and the preview shows the real `App`. To rebuild it, copy `index.html`, the last lines of the JavaScript file, which start the game, and the loading parts of the worker file from the artifact. The preview needs internet; the real app does not |
| If Playwright's browser download hangs, an installed Chrome works too | `PW_CHROMIUM_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" npm run e2e` |
| The server function runs in Deno, which needs `.ts` at the end of imports and gets chess.js from its own `deno.json` | Keep the chess.js version there the same as in `package.json`. Type-checking the app does not cover `index.ts` |
| An iPhone opens a room link in Safari, not in the installed app | The friend can type the code in the app instead |
| The Supabase library's `region` option sends a header that the function does not allow from a browser, so every request fails there, but not in Node | `supabaseServer.ts` puts the region in the address instead. Try changes to online play in a real browser against the real server too |
| iCloud Drive copies files while the Android app is being built, such as `MainActivity 2.dex`, and the build fails with "defined multiple times" | `android/build.gradle` puts the build output in `~/Library/Caches/living-chess-android` when the project is in iCloud. Don't use `npx cap run android`, which looks for the app in the old place. Use `./gradlew installDebug` |
| The Google emulator images need a licence that only the owner may accept | `system-images;android-37.0;default;arm64-v8a` needs no new one and is installed on the owner's Mac (1.9 GB). Make a phone of 1080 × 1920 at density 480, which is 360 × 640 |
| A Gradle command piped into `tail` reports success when the build failed | Write the output to a file and look at Gradle's own exit code |
| Kenney's site and OpenGameArt have free sounds, but turn away scripts and AI tools | Don't go around that. If the owner wants recorded sounds, they download the pack in their own browser |
| Outside a browser, the Supabase library ignores `localStorage`, so a test can fail or pass for the wrong reason | `supabaseServer.test.ts` pretends to have a `window` and a `document` |
| Claude can't hear | Measure a new sound (loudness, also without what is below 400 Hz, and how bright it is), and let the owner judge it |

## 11. Questions for the owner

| Question | Needed before | If there is no answer |
|---|---|---|
| Is the fantasy cartoon cast right, or another theme? | The first picture in milestone 5 | Use section 3 |
| Should strangers be able to play each other? | Milestone 6 | Yes, through quick match |
| Should the server delete guests by itself after 90 days without a visit? Someone who has removed the app can't reach their guest any more, and nobody can tell which one it was | The store page | No. They stay on the server until somebody deletes them |
| Should two nearby phones connect without internet? | Any time | No, not in version 1 |

## 12. First message for Claude Code

Put `CLAUDE.md` and `HANDOFF.md` in an empty folder, open Claude Code there and paste this:

```
Read CLAUDE.md and HANDOFF.md. Do milestone 0 only. Then show me how to open it on my phone, and stop.
```

For each later session:

```
Read HANDOFF.md, tell me where we are in two sentences, then continue with the next unchecked item.
```

## 13. Session log

Add the newest line at the top.

| Date | What was done | Next |
|---|---|---|
| 1 Jan 2027 | The owner chose the final name, James Chess. It now stands everywhere a player sees it: the app, the web game, the phone's home screen and the page for the store. A search found no game with exactly this name on Google Play; the nearest is "Jam Chess". The test APK was built again as `james-chess-test.apk` and tried on the emulator. The owner could not send the first one through Messenger | The app on the owner's phone, with a USB cable. Then the app ID and the upload key |
| 1 Jan 2027 | Built a test APK with everything in it and put it in the owner's Downloads folder as `living-chess-test.apk`. That same file was tried on the emulator in airplane mode: a move, Settings, and deleting online data on a phone without a guest. The website was checked too: icon, sound, delete button and the page for the store. Section 7 now has the steps for the APK and the AAB. Not tried: deleting a real guest from the Android app | The app on the owner's phone. Then the name and the upload key |
| 1 Jan 2027 | With the owner's yes, merged `android-app` into `main`, which puts the new icon, the sound, the delete button and the page for the store on the web | The app on the owner's phone. Then the signed build and the store page |
| 1 Jan 2027 | With the owner's yes, published the database step and the server function (version 4) for data deletion. On the real server, two browsers played a move, and one player deleted their data. That took 1.3 seconds, and the rival had won after 2.1. The old key could read nothing and open no room, and a second try was fine. Then the other guest was deleted too. Of both, only 4 copies of live updates were left, which Supabase drops within 4 days | The app on the owner's phone. Then `main`, the signed build and the store page |
| 1 Jan 2027 | Made data deletion, as section 7 now describes: a button in Settings, a page for the store, the server function and a database step. Nothing is published. The database step was tried in a throwaway Postgres with six games and three players. Tests cover a running game, an open room, no connection, a lost answer and a quick match, and a browser test plays it with two phones. Also fixed: a quick match cancelled by a rival who is gone showed no result after reopening, and a sign-in that could not be renewed for a moment made a new guest, which lost the game. Not tried: the real server, and the button in the Android app | The owner's yes to publish. Then try it on the real server with two browsers |
| 1 Jan 2027 | Added sound, as section 4 now describes: 22 sounds made in code, and a switch in Settings. Kenney and OpenGameArt turned scripts away, so nothing was downloaded. Tests cover when each sound plays, and a browser test listens for what the page really starts. On the emulator, in airplane mode, Android showed sound playing during a capture and none after leaving the app. Phaser kept a second, silent stream open; `noAudio` in `startBoard.ts` stops that. The owner listened to the sounds and approved them. Not tried: an iPhone, and how it sounds from a phone's speaker | The app on the owner's phone. Then the signed build and the store page |
| 1 Jan 2027 | Made the app icon from Bram's approved resting picture, for the web and Android, in `npm run art`. Compared him standing, leaping and close up at 48 to 300 px; only the close-up could still be read at 48 px. Looked at it on the emulator's home screen and opening screen. The game's own pictures did not change. The owner approved it | The app on the owner's phone. Then sound |
| 1 Jan 2027 | Milestone 7 begun: the Android app, as section 7 now describes. New dependencies: `@capacitor/core`, `@capacitor/android` and `@capacitor/cli`. Looked at it on an Android 17 emulator at 360 × 640: opening in airplane mode, a bot move, a capture, closing and reopening, the keyboard, sideways, and a real room that was closed again. Back left the whole game while a window was open; that is fixed and has a test. iCloud broke one build; that is fixed too. All unit tests and all 25 browser tests pass. Not tried: a real phone, a whole online game in the app, and older Android versions | The app on the owner's phone. Then the icon |
| 1 Jan 2027 | Merged `painted-pip` into `main`, so all the painted art is live. Checked the live page in a phone-sized browser: a capture, the New game window, and opening it again with no internet. No online game was played on the live page | Milestone 5 needs its name test: someone new names all six pieces at 45 px. The owner looks at how smoothly it runs on a phone. Then milestone 7 |
| 1 Jan 2027 | Painted the five effects and four icons and put them in the game: dust, puff, hit spark, light bolt, a new slash for Vesna's captures, and a globe, two tokens, a robot and a gear. The online browser tests left every phone open and drawing, which slowed the later ones until they failed; they now close them. On a phone the canvas is solid again, which draws faster without a graphics chip. The menu icons load at the start, so a menu never uses the network. Looked at five captures and the New game window at 360 × 640 | The owner approved them. All 25 browser tests pass, also the online ones. Next: the new art on the web, if the owner says yes |
| 1 Jan 2027 | Painted the scene and put it in the game: a castle courtyard at night, cream stone and brown wood tiles, a walnut rim with brass strips, a fire bowl and a treasure chest. Looked at the start, a picked-up piece and a capture at 360 × 640 and 390 × 844. In your own browser scripts, `skipScene()` taps the zoomed-in board, which can pick a piece up; the next tap on it puts it down. Without a graphics chip, as in the browser tests, the scene draws about 18 frames a second instead of 31, and three tests (one offline, two online) went over their time limits in a full run; each passes alone. With the Mac's graphics chip there was no slowdown. Not measured on a phone. The owner approved the scene | The effects and icons |
| 1 Jan 2027 | Painted Aldric's poses and put him in the game, so all six characters are painted. He steps slowly with his cape dragging, gives one bonk, clutches his crown in check, and kneels with his crown on the ground at checkmate. Looked at a step, a capture, a check, a castling and both checkmates at 360 × 640. On a very busy Mac, `moveEvent.test.ts` and the browser test without painted art went over their time limits; both pass alone. The online browser tests were not run. The owner approved him | The scene, effects and icons |
| 1 Jan 2027 | Painted Dolm's poses and put him in the game. He stomps, charges shoulder first, and plants a stone shield when he castles. `npm run art` can now tell a bluish ground shadow from grey stone. Looked at a walk, two captures and a castling at 360 × 640. The board, bot and offline browser tests pass; the online ones were not run. The owner approved him | Put Aldric in the game |
| 1 Jan 2027 | Painted Orla's poses and put her in the game. She glides with her lantern in front and her robe swaying, and throws the bolt from it. The glow, the trail and the bolt now follow the painted lantern (`paintedLantern`), which shines yellow for Dawn and blue-green for Dusk. Looked at two glides, a capture and a check at 360 × 640. The board, bot and offline browser tests pass; the online ones were not run. The owner approved her | Put Dolm in the game |
| 1 Jan 2027 | Put Vesna in the game. She runs and dashes, spins while she winds up so that her slash lands forwards, and points her blade at the king to give check. `shadow` and `hole` in `art.json` can now be set for one picture. Looked at a dash, a capture and a check at 360 × 640. The owner approved her | Put Orla in the game |
| 1 Jan 2027 | The owner approved Vesna's crown. Painted Bram's other 10 pictures and put him in the game: he gallops, rears up, leaps and comes down front legs first (`paintedLeap` in `poses.ts`). Looked at a leap, a capture and a check at 360 × 640. He never plays an attack or a special action, so `attack-3` is not used yet. Small pictures of pieces, such as the taken ones, now shrink to fit, because his head was cut off there. All unit, board and offline tests pass; the online browser tests were not run. The owner approved Bram | Put Vesna in the game |
| 1 Jan 2027 | Painted the resting pictures of Bram, Orla, Dolm, Vesna and Aldric, with Pip as the style reference, and looked at all six at 45 px in both colours, on both squares and as black shapes. Vesna got a bigger crown, because she was the hardest to tell apart. Not in the game yet. `moveEvent.test.ts` goes over its 5-second limit on the owner's Mac in a full run, but passes alone with a longer one | The owner approved Vesna's crown. Finish one character at a time: Vesna's and Bram's poses are being painted |
| 1 Jan 2027 | The owner approved the 3D Pip. His pictures, `npm run art` and the painted board characters went into git on the branch `painted-pip`, not on `main`, so the live game is unchanged | The resting pictures of the other five, side by side at 45 px |
| 30 Dec 2026 | The owner chose a 3D look. Turned Pip's 11 flat pictures into 3D ones and put them in the game. `npm run art` now also removes ground shadows and adds a dark edge. Looked at a walk, a fight and a promotion at 360 × 640 | The owner approves the 3D Pip in the game. Then the resting pictures of the other five, in 3D |
| 30 Dec 2026 | Milestone 5 begun. The owner chose a free, open-source model over fal.ai, and it runs on their Mac. Painted four Pips and tried them in both army colours, at 45 px, on both squares and mirrored. The owner chose the one with the belt and the clear spear. Then painted his other 10 pictures as edits of him, wrote `npm run art` (new development tool: `sharp`), and taught the board to show painted characters. Looked at a walk, a fight and a promotion at 360 × 640. New tests cover the pictures, and a game where the art does not load | The owner approves Pip in the game. Then the resting pictures of the other five |
| 30 Dec 2026 | Milestone 6, last item: quick match and muting, as section 7 now describes. Tests cover pairing, nine players asking at once for 12 rounds, two who wait apart, a closed app, cancelling, muting and a browser game between two strangers. The tests found that rooms of exactly the same moment never paired, so the id now decides. Then published it. On the real server, two browsers were paired after a 32-second wait, also from two separate rooms, and never with a phone that showed another app | The owner's phone checks, and then milestone 5 or 7 |
| 30 Dec 2026 | Milestone 6, the away sign, as section 7 now describes. On a sideways phone, this sign, "No connection" and draw offers now show; before, they were hidden there. Tests cover another app on the screen, a short break, coming back after the rival left, an older app, and a cut connection in the browser. The changed rules were tried in a throwaway Postgres. Then published it. On the real server the sign came 6 to 7 seconds after a player left, and went within 4 seconds of their return | The owner tries clocks, emotes and the away sign on two phones. Then quick match |
| 30 Dec 2026 | Milestone 6, emotes, as section 7 now describes. A speech button beside Give up and Offer draw opens the six, and a bubble shows on both phones beside the board. Tests cover both phones, after the game, a lost connection, nonsense and too many. The new rule was tried in a throwaway Postgres: a player may speak, a stranger may not. Then published it. On the real server, emotes arrived in about a third of a second, also after the game | The owner tries clocks and emotes on two phones. Then show when the rival is away |
| 30 Dec 2026 | Milestone 6, first item: clocks for online games, as section 7 now describes. The time stands beside each side's taken pieces, and 15 of them still fit next to it on a 320 px phone. Tests cover time used and added, a player who walks away, both away, a late move, a phone whose time is wrong, and a browser game lost on time. The new migration was tried in a throwaway Postgres. Photos of a capture show that the camera stays still when time is short. Then published it. On the real server, two browsers showed the same times, and the one that stayed won when the other walked away | The owner plays a game with clocks on two phones. Then emotes and reconnecting |
| 30 Dec 2026 | Milestone 4, the code. The table and its rights, the server function, guest sign-in, rooms, live moves, giving up, draw offers and coming back to a game. A lost connection, a lost answer and a refused move all end with both phones on the server's game. The rights were tried in a throwaway Postgres: players read only their own games and can't write. The owner said yes to the web, so a workflow for GitHub Pages is ready. Then set up the real project, played a whole game through it with two browsers, and tried to cheat: every attempt was refused | Done: the owner played online between two phones, and it worked. Next are the phone checks at the top, then milestone 5 or 6 |
| 29 Dec 2026 | Milestone 3, last item. The built app saves every file on the phone during the first visit, opens from that copy, and can be installed. Its icon is Bram, drawn from the game's own art. A new version waits until the app is opened again. The bot's spare code, used when its worker fails, is now part of the app, because an update could delete that file during a game. Three browser tests build the app, really stop its server, and bring in a new version during a game. Also done, outside the test files: installed the game in a full browser and started it from its icon with the server off, also in a sub-folder, and finished a whole game at every level at Full speed with no network, where no frame took longer than 17 ms | The owner decides whether the game may go on the web. Then milestone 4: Online with a friend |
| 29 Dec 2026 | Milestone 3, first item: the bot, at five levels, as section 6 now describes. `src/core/match.ts` knows who sits where: taps only move your own side, the board stays on your side, Flip shows only between friends, and Undo goes back to your last turn. New game became a window with the rival, the level and your colour, and the result window has Play again. Saved games from before still open. Tests: legal moves at every level, the won endings, stale answers, undo, saving, and four browser tests, one of them with the network off. Also played, outside the test files: a whole game at every level in the built app with no network, and level 5 thinking while the animation runs, with no pause over 50 ms | Milestone 3, second item: installs and opens with no internet |
| 29 Dec 2026 | Milestone 2, last item. `src/core/stage.ts` knows the speed and whether a scene is still playing, and the board, the turning and the result window all follow it. The camera (`src/board/BoardCamera.ts`) moves in to 1.6× just before a blow and out again while the winner steps in, so captures stay under 1.8 seconds. A tap skips to the end and still counts as a tap. Settings holds Full, Quick and Off, saved on the phone. The double speed for a queue of online moves waits for milestone 4, and leaving out the zoom when a clock is low waits for milestone 6. Unit tests cover the stage, the speeds and the zoom, and browser tests skip a scene at four moments, tap inside a close-up and change the speed | Milestone 3, first item: the bot |
| 29 Dec 2026 | Milestone 2, second item. `choreograph()` turns a `MoveEvent` into a list of timed cues with no Phaser code, and `BoardPieces` plays them. Fights stop short, strike and step in, all under 1.8 seconds. Orla leaves a trail and throws a bolt, Vesna leaves after-images, Dolm shakes the board, and Bram lands on his rival. Castling, promotion, check and checkmate have their own scenes, and Orla's lantern glows on her side's turn. Tests check the scenes of 40 random games, and a browser test cuts a scene short at four moments and compares the board | Milestone 2, third item: capture zoom, tap to skip, and Full, Quick and Off |
| 29 Dec 2026 | Milestone 2, first item. Pip, Bram, Orla, Dolm, Vesna and Aldric replace the simple pieces, also in the trays and windows, each with a small chess symbol on the base. `PuppetCharacter` turns their parts around joints, `poses.ts` holds every pose as plain maths, and all parts share one texture. Pawns march, knights gallop and leap, bishops glide, rooks stomp, queens dash and kings step slowly. `hurt` and `special` are ready but nothing plays them yet. Phones set to reduce motion keep the plain slide | Milestone 2, second item: the choreographer |
| 29 Dec 2026 | Milestone 1, last item. The game and the Flip choice are saved after every change, as a list of moves, and played again when the app opens, before the board starts. So undo and draws by repetition still reach back past a restart. A damaged save gives back the moves it can, and a phone that refuses to store anything can still play. A browser test closes and reopens the app three times | The owner plays a whole game on a phone. Then milestone 2: The characters act |
| 29 Dec 2026 | Milestone 1, third item. The Flip button turns the board to whoever plays next, once the move has landed. The characters walk around the board in rings and stay upright, or jump there if the phone reduces motion. Taps count for the new squares at once, the trays change places, and the board stays with the last player when the game ends. Unit tests cover when it turns and where every square goes, and a browser test plays from both sides | Milestone 1, last item: save the game and the Flip choice |
| 29 Dec 2026 | Milestone 1, second item. A picked-up piece lights up its legal squares: gold dots, and red squares with a gold frame where it takes a piece. A pawn on the last row opens a picker with four pieces. Taken pieces line up above and below the board. Undo takes back one move at a time, even after the game has ended, and the pieces slide back. New game asks first if a game is still going. A window says who won and why. `play()` in `src/core/game.ts` now refuses a pawn move to the last row without a chosen piece. The browser tests cover all six parts, and the preview now shows the real screens | Milestone 1, third item: a choice to flip the board after each turn |
| 29 Dec 2026 | Milestone 1, first item. The session is `src/core/game.ts`: every move goes through its `play()`, which checks it with chess.js and makes one `MoveEvent`. The board (`src/board/BoardPieces.ts`) slides the pieces and always ends by showing chess.js's position, so a skipped slide can't leave a wrong board. The simple characters are drawn in code (`src/board/pieceArt.ts`) and can be told apart at 45 px. A line at the top says whose turn it is, check, or how the game ended. Unit tests cover both castlings, en passant for both colours, promotion, stalemate and all three draws. The browser test taps through a whole game and reads the final board off a screenshot. The preview now plays, and the project is on GitHub | Milestone 1, second item: highlights, promotion picker, captured tray, undo, new game, result screen |
| 29 Dec 2026 | Milestone 0 in a cloud session: Node 24, the project (Vite 8, React 19, TypeScript 7, Phaser 4.3, chess.js 1.4, js-chess-engine 2.4.6) and git. An empty board fills a 360 px phone with 45 px squares. Layout tests and a phone-sized browser test pass. Made a private preview page so the owner can see the board on a phone | Owner checks the preview on a phone. Put the project on GitHub. Milestone 1 |
| 29 Dec 2026 | Wrote the plan. Tested the rules, bot, board and offline tools in a throwaway project | Milestone 0 |
