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

## Check it

```bash
npm test
npm run lint
npm run build
npx playwright install chromium   # once per computer
npm run e2e
```
