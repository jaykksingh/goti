# Goti

**Goti** (गोटी, "coin") is carrom for children and families. Each player
flicks a heavy striker from their base line to knock wooden coins into the
four corner pockets: white for one player, black for the other, and the red
queen for whoever can cover it.

- **Play a friend:** two players take turns on one screen.
- **Challenges:** a few coins are set out on the board, and you have a fixed
  number of shots to pocket the queen, any coin, or every coin.
- **Play the computer** (planned): a computer opponent at three levels.

![Home](docs/screenshots/home.png)

## Status

**A playable UI prototype with no physics engine.** The game screens are built
and run in the browser against a small local Rust server. The physics engine
is not built yet. That engine works out exactly where the striker and the
coins go after a shot: every knock, every rebound off a cushion, and every
coin that drops into a pocket. See [docs/ROADMAP.md](docs/ROADMAP.md).

What works today:

- **Home, challenge list, play, how-to-play and settings screens**, in English
  and Hindi.
- **The carrom board**, drawn on a Canvas 2D at its real proportions
  ([docs/DESIGN.md](docs/DESIGN.md)): wooden frame with procedural grain, the
  playing surface, the base lines with their red circles, the corner arrows,
  the centre circles and the four pockets. No image files are used.
- **The opening layout:** the queen in the centre with 18 coins packed around
  her in two rings, alternating white and black.
- **Placing the striker:** drag it along your base line. It stops at the ends
  of the line, and it will not shoot while it sits on top of a coin.
- **Aiming:** pull back anywhere on the board and let go. The pull sets the
  direction and the power, shown by a coloured arrow.
- **A preview shot:** the striker slides straight and slows down evenly. It
  stops at the first thing it touches (a coin, a cushion or a pocket) and the
  game says what it touched. Nothing else moves. This is a stand-in until the
  physics engine is built.
- **Turns** in two-player games, and **shot counting** in challenges, with an
  "out of shots" screen.
- **Sounds** (a wooden knock, a cushion thud, a pocket drop) made with Web
  Audio. No sound files are used.
- **7 sample challenges** in a small text format ([docs/FORMAT.md](docs/FORMAT.md)).
- **A JSON API** for the board and the layouts, served by a standard-library
  HTTP server bound to `127.0.0.1`.

What is not there yet: coins never move, so nothing is ever pocketed and no
score changes. The Aim guide and Play the computer are shown but disabled.
Challenges are not scored, and nothing checks that a challenge can be solved.
All of these need the physics engine.

## Run (offline)

Needs only a Rust toolchain (1.75 or later). There are no outside crates and
no npm packages, and the browser client has no build step.

```sh
cargo run --release --bin goti -- serve
# Goti running at http://127.0.0.1:8091/ (7 challenges)
```

Open http://127.0.0.1:8091/ in a browser. Options: `--port N`, `--web DIR`,
`--layouts DIR`.

```sh
cargo run --release --bin goti -- check   # check the opening layout and every challenge file
```

## Tests

```sh
cargo test                                  # 25 Rust tests
cargo fmt --all -- --check
cargo clippy --all-targets -- -D warnings
```

The UI check drives the real game in headless Chrome with real pointer events,
through the Chrome DevTools Protocol. It needs Node 22 or later (with built-in
WebSocket) and Chrome or Chromium; no npm packages are used. Start the server,
then:

```sh
node tools/ui-check.mjs --port 8091 [--shots out/shots]
```

It checks placing the striker and its limits, a pull too small to shoot, the
exact point where the preview shot first touches a coin, a cushion and a
pocket, passing the turn, restarting, a challenge running out of shots, and
the Hindi screens (17 checks).

## Layout

```
crates/gt-model    board measurements, the opening layout, the challenge
                   file format and its checks, JSON output
crates/gt-server   the `goti` command: local HTTP server and layout check
web/               browser client: plain HTML, CSS and JavaScript modules
layouts/           sample challenge files
tools/ui-check.mjs real-pointer UI check in headless Chrome
docs/              design, file format, roadmap, screenshots
```

## Screenshots

| | |
|---|---|
| ![Aiming](docs/screenshots/play-aiming.png) | ![First touch](docs/screenshots/play-contact.png) |
| ![Challenges](docs/screenshots/challenges.png) | ![Hindi](docs/screenshots/play-hindi.png) |

Out of shots: [challenge-over.png](docs/screenshots/challenge-over.png).
How to play: [howto.png](docs/screenshots/howto.png).

## Licence

MIT. Copyright (c) 2026 Jay Kishore Singh. The board, coins, drawings, sounds
and challenges are all made by the code and files in this repository.
