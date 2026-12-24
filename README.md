# Flightgame hub

One page that shows how much of Flightgame works in the web game and in the Rust app:
**https://noname-ch.github.io/flightgame-hub/**

| App | Repo |
|---|---|
| Web game | [noname-ch/flightgame](https://github.com/noname-ch/flightgame) |
| Fly (fly it yourself) | [noname-ch/flightgame-fly](https://github.com/noname-ch/flightgame-fly) |
| Rust app | [lianhirter-arch/flightgame-rust](https://github.com/lianhirter-arch/flightgame-rust) |

The page is a map of bubbles joined by lines: Flightgame in the middle, its parts and the planes round it, then topics and
families, then every plane, then every single feature (Flightgame, Planes, Airbus A350, A350-900, Gear doors). Each bubble
has two lines round its edge: the web game's on the left, the Rust app's on the right. The more is done, the longer and
the greener the line; when both are full the whole bubble is green.

- Tap a bubble to fly to it; tap the grey one at the edge to go back. Drag to move, pinch or scroll to zoom.
- The panel (pull it up on a phone) has the numbers and the list of features: ✓ done, yellow = being worked on, empty =
  not there yet, ? = not checked, – = not needed in that app.
- Addresses can be shared: `#planes/a350-900` (`#planes/a359` too), `#planes/a359/gear-doors`, `#sound`, `#left/rust`.

Fly it yourself is in the web game now, so Fly has no line of its own (`"in": "web"` in `board.json`; its states are kept).

## Asking for something

Go to a bubble and tap a mark in its panel (for example **Working buttons and systems** on the **A340-300**, under
**Rust**), choose what should happen, write a line and press **Send request**. That opens a filled-in GitHub issue here
(press *Create*); the bubble gets a red number and the request shows on the first page. Agents list them with `tools/board.py requests` and work through them
(see [CLAUDE.md](CLAUDE.md)). **Copy for an agent** copies the same text to paste straight into a Claude session.

## Updating the list

Everything is in [`board.json`](board.json), one row per line: the game's features, then every aircraft by category.
Easiest with the helper:

```sh
tools/board.py find a340 buttons
tools/board.py set "A340-300 · Working buttons and systems" rust doing --who Lian
git commit -am "Board: A340-300 buttons in Rust" && git push
```

States: `done` (green), `doing` (yellow), `no`, `na` (not needed in that app), `unknown`.

The bubble's name of a game feature is its `short`, the bubble it hangs on its `topic` (`add … --topic Weather --short
"Local storms"`). A feature of the game that only some planes have (the A350 cockpit, landing gear with real doors) can show on their pages
too: `tools/board.py link "<feature>" A350-900 A350-1000`.

Look at it locally: `python3 -m http.server` and open http://localhost:8000.
