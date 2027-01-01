# Living Chess (working title)

Chess for phones and browsers where every piece is a character that acts out its move.

- The design, the plan and the progress: [HANDOFF.md](HANDOFF.md)
- The rules for working on the code: [CLAUDE.md](CLAUDE.md)

## Run it

You need Node 24 or newer.

```bash
npm install
npm run dev -- --host
```

To try it on a phone, connect the phone to the same Wi-Fi as the computer and open the `Network` address that the last command prints, such as `http://192.168.1.23:5173/`.

## Play with no internet

On the first visit, the built app saves a copy of itself on the phone or computer. After that it opens and plays with no internet, and it can be installed like any other app. The development server above doesn't do this.

To try it on the computer:

```bash
npm run build
npm run preview
```

1. Open `http://localhost:4173/` in Chrome and wait for the board.
2. Press Ctrl+C in the terminal, so nothing answers at that address any more.
3. Open the address again and play. Chrome also shows an install button in its address bar.

A phone does this only for an address that starts with `https://`, so not for the Wi-Fi address above. Once the game has such an address:

- **Android:** open it in Chrome, tap ⋮, then Add to Home screen, then Install.
- **iPhone:** open it in Safari, tap Share, then Add to Home Screen. Start it once from its new icon while the phone still has internet.

## Android app

The folder `android/` holds the app around the game. It needs Java 21 or newer and the Android SDK, and a file `android/local.properties` with one line: `sdk.dir=` and the SDK's folder.

```bash
npm run android                        # build the game and copy it into the app
cd android && ./gradlew installDebug   # build the app and put it on the connected phone
```

On the phone, first turn on USB debugging (Settings > Developer options) and connect it to the computer. After every change to the game, run both commands again.

`./gradlew assembleDebug` only builds the app. The file is then `android/app/build/outputs/apk/debug/app-debug.apk`, or `~/Library/Caches/living-chess-android/app/outputs/apk/debug/app-debug.apk` when the project is in iCloud Drive.

## Check it

```bash
npm test
npm run lint
npm run build
npx playwright install chromium   # once per computer
npm run e2e
```
