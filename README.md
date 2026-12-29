# Living Chess (working title)

Chess for phones and browsers where every piece is a character that acts out its move.

**Play it: https://janjames22.github.io/living-chess/**

- The design, the plan and the progress: [HANDOFF.md](HANDOFF.md)
- The rules for working on the code: [CLAUDE.md](CLAUDE.md)

## Run it

You need Node 24 or newer.

```bash
npm install
npm run dev -- --host
```

To try it on a phone, connect the phone to the same Wi-Fi as the computer and open the `Network` address that the last command prints, such as `http://192.168.1.23:5173/`.

## Install it and play with no internet

During the first visit, the game saves a copy of itself on the phone or computer. After that it opens and plays with no internet. To install it like any other app, open https://janjames22.github.io/living-chess/ first:

- **Android:** in Chrome, tap ⋮, then Add to Home screen, then Install.
- **iPhone:** in Safari, tap Share, then Add to Home Screen. Start the game once from its new icon while the phone still has internet.
- **Computer:** in Chrome, use the install button in the address bar.

The development server above saves nothing. To try this with your own changes:

1. Run `npm run build` and then `npm run preview`.
2. Open `http://localhost:4173/` and wait for the board.
3. Press Ctrl+C in the terminal, so nothing answers at that address any more, and open it again.

## Put it online

Everything added to `main` goes online by itself after a few minutes, if the tests pass. The Actions tab on GitHub shows how it went. A phone that already has the game fetches the new version the next time it is opened, and shows it the time after that.

## Check it

```bash
npm test
npm run lint
npm run build
npx playwright install chromium   # once per computer
npm run e2e
```
