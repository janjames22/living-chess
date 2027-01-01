# Living Chess (working title)

A phone-first chess game where every piece is a character that acts out its own move. There are three ways to play: online, with a friend on the same phone, and against a bot. The friend and bot modes work with no internet.

**At the start of every session, read `HANDOFF.md`.** It holds the design, the current milestone and what was done last. Work on one milestone at a time. Before you stop, update its status line, checkboxes and session log.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Run the game locally |
| `npm test` | Rules, clock and move tests (Vitest) |
| `npm run e2e` | Play the game in a phone-sized browser (Playwright) |
| `npm run lint` | Lint (oxlint) |
| `npm run build` | Type-check and build |
| `npm run art` | Turn `art/raw` pictures into the game's sprite sheets and the app's icon |
| `npm run android` | Build the game and copy it into the Android app. Then `cd android && ./gradlew installDebug` puts it on a connected phone |

The project template has `dev`, `lint` and `build`. Milestone 0 adds `test` and `e2e`. Milestone 5 adds `art`. Milestone 7 adds `android`.

## Tools

- **Node 24 or newer.** The bot engine and Capacitor 9 need it. On Node 22, npm installs a 2021 version of the bot engine without any error.
- TypeScript, React 19 and Vite for menus, lobby and dialogs.
- Phaser 4 for the board only.
- chess.js for the rules. js-chess-engine 2 for the bot.
- Supabase for online play, vite-plugin-pwa for offline play in the browser, Capacitor for Android.

Ask before adding any other dependency.

## Folders

```
src/core/     rules, move events, clocks (no React, Phaser or Supabase imports)
src/board/    Phaser scene, characters, effects, move choreography
src/bot/      bot worker and difficulty levels
src/online/   Supabase client and game sync
src/ui/       React screens
supabase/     database migrations and server functions
android/      the Android app around the game (Capacitor)
art/raw/      original generated pictures (keep them, never edit them)
public/art/   sprite sheets the game loads (built by npm run art)
```

## Rules that must not break

1. chess.js is the only judge of legal moves, on the phone and on the server. Do not write separate rule checks.
2. Every move takes the same path, whoever makes it: check it, update the game, create one `MoveEvent`, then animate. `MoveEvent` is defined in `HANDOFF.md`, section 4.
3. The game state changes first and the animation follows. An animation never decides, delays or blocks a move. Skipping it must leave the same final board.
4. Friend and bot games make no network requests. Bundle all fonts, sounds and pictures.
5. Online, the server decides. The app never writes to the game tables directly.
6. Only the Supabase publishable key may appear in the app. Secret keys stay in Supabase function secrets, never in the repo or the chat.

## Characters

- There are six original characters, described in `HANDOFF.md`, section 3. Never use characters, logos or faces from films, other games or real life.
- Players must recognise each piece at 45 px wide, which is one square on a small phone. Check at that size before calling any art finished.
- No blood. Captured characters vanish in a puff of dust.
- When the board flips for Black, move the characters to their new squares. Never rotate them.
- Respect the animation setting (Full, Quick, Off) and the phone's reduced-motion setting.

## Phaser

This is Phaser 4. Some Phaser 3 code breaks here, mostly in rendering and effects. Before writing board code, read `node_modules/phaser/skills/phaser4-core/SKILL.md`. It says which of the other bundled guides to read for each task.

## Art

- Use the `game-assets-enhancement` skill for all pictures. Follow its still-scene advice and skip the scrolling parts (hills, parallax, props that sweep past).
- Make pictures with the free, open-source model on the owner's Mac (`HANDOFF.md`, section 8), not with fal.ai or another paid service. If a paid one ever seems needed, say how many pictures and about how much, then wait for a yes.
- Finish the pawn and get it approved inside the game before making any other character.
- The game must stay playable with the simple placeholder characters. Missing art never blocks other work.

## Working with the owner

- Use plain words. Say what changed on screen and how to try it on a phone.
- Keep changes small, and leave the game playable after each one.
- Ask before you spend money, add a paid service, publish, delete data or change a decision in `HANDOFF.md`.

## Done means

- `npm test`, `npm run lint` and `npm run build` pass.
- For board work, you played the move at 360 × 640 and looked at a screenshot or recording. Passing tests do not show whether an animation looks right.
- Every fixed bug has a test that failed before the fix.
- `HANDOFF.md` is up to date.
