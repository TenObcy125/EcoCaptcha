# Eco-Captcha

A CAPTCHA-style mini game about sorting waste. Drag a piece of trash into a bin and find out why you were right or wrong.

Made for ConstructEd 2026.

## Why

A milk carton looks like paper, but in Poland it goes in the yellow bin with metals and plastics. Bin colours are easy to memorise. The awkward items are where people get stuck, so every answer comes with a short reason.

## How to play

Each round gives you three random items. Get all three right to win. Miss one and you can try again.

The sorting rules are Polish, and for now so are the explanations.

This isn't a real CAPTCHA: it doesn't check whether you're human.

## Run it

```bash
pnpm install
pnpm run dev
```

## Where things are

- `App.tsx`: interface, progress, feedback and result screens
- `canvas.ts`: drawing and drag-and-drop
- `set.json`: items, correct bins and explanations
- `public/assets/`: images and cursors

To add an item, put its image in `public/assets/` and add an entry to `set.json`:

```json
{
  "src": "/assets/newspaper.png",
  "bin": "paper",
  "correct": "Shown after a right answer.",
  "wrong": "Shown after a wrong answer."
}
```

`bin` is one of `glass`, `paper`, `plastic` or `bio`.

## Built with

React, TypeScript, HTML canvas, Tailwind CSS and canvas-confetti. I used Claude to help with the code and the write-up.

## Next

- A mixed waste bin and Poland's deposit-return system
- English explanations
- Keyboard controls
- Testing whether players still remember the answers a few days later
