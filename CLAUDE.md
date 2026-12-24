# Flightgame hub

Public status page for the Flightgame apps: web game (noname-ch/flightgame), Fly (noname-ch/flightgame-fly),
Rust app (lianhirter-arch/flightgame-rust). GitHub Pages serves index.html, style.css, map.js (draws the map of bubbles on a canvas) and app.js (makes the bubbles out
of board.json, the panel, search and requests). No build step. Changed style.css, map.js or app.js? Bump
their `?v=` in index.html, or browsers mix new and old files for a while. Page: https://noname-ch.github.io/flightgame-hub/

## Requests (people ask on the page, agents do them)

Tapping a mark in a feature list on the page makes a GitHub issue in noname-ch/flightgame-hub labelled `request`. Its body ends
with a machine-readable block:

    ---
    feature: A340-300 · Working buttons and systems
    app: rust            (web | fly | rust)
    ask: add             (add | fix | doing | done | other)
    state-now: no

List them: `tools/board.py requests`.
- `ask: done` / `ask: doing`: just set the cell (`tools/board.py set …`), push, close the issue.
- `ask: add` / `fix` / `other`: the work happens in that app's repo. Comment on the issue that you are on it and set
  the cell to `doing`; when it is pushed set it to `done` (or what is true), push the board, close the issue with a
  short comment saying what changed.
- Only take requests for the repo you are working in, unless the user says otherwise.

## Keeping the board true

When you start or finish a feature in any Flightgame repo, update its row:

    git pull --rebase
    tools/board.py find a340 buttons                     # exact row names
    tools/board.py set "A340-300 · Working buttons and systems" rust doing --who Lian
    tools/board.py add "A321XLR" "Realistic 3D cockpit" --plane A321XLR --section Aircraft --rust done --web na
    git commit -am "Board: …" && git push

States: done (green), doing (yellow), no, na (not needed in that app), unknown. Every aircraft is its own group
(section Aircraft, with a `family` such as "Airbus A330 / A340"); its rows are named "<plane> · <feature>". Keep names short and plain, as a player would say
them. No commit hashes, file paths or private details: the page is public, and the Rust repo is private.

The page is a map of joined bubbles: Flightgame > parts of the game and Planes > topics or families > planes > features.
Every row is a bubble of its own. Each has a line for the web game (left) and one for the Rust app (right), filled by how
many of its rows are `done`. So split big features into rows a player would notice, and set each one when it is true.
- A game feature's bubble needs a `short` name (two or three words) and, where the group has topics, a `topic` (the bubble
  it hangs on: use one that is there): `add "3D and looks" "…" --topic Weather --short "Local storms"`. Keep a bubble under
  about 20 kids. The drawing in it comes from its name (`ICONS` in app.js).
- A game feature that only some planes have: link it, and it hangs on and counts for these planes too:
  `tools/board.py link "Landing gear with real doors…" A350-900 A350-1000` (or `add … --planes "A350-900,A350-1000"`).
- A new aircraft group needs a `"pic"` (`add … --pic a350-900 --code A359`): its file name in the web game's models/icons,
  or a picture here (`img/….webp`, a white top view; `img/….jpg` is a photo). `"code"` is its short name for the search.
- Fly is part of the web game now (`"in": "web"` in `apps`): keep its states, the page shows only web and rust. Set `web`
  for anything done in Fly it yourself.
- A plane with its own 3D model also has the row "Updated 3D model" (it hangs under "3D model"). A model made or converted
  automatically is not finished: set it `done` only when the owner has approved that model, until then `doing` or `no`.
- A row with `"under": "3d-cockpit"` or `"landing-gear"` hangs on that bubble of its plane. Every plane has
  "Landing gear: correct wheels" and "Landing gear: real doors". Button counts stand in the row's `short` and `note`.
