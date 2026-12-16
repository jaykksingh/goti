# Roadmap

## What exists now

A playable UI prototype with no physics engine (see the README):

- the home, challenge list, play, how-to-play and settings screens, in
  English and Hindi;
- a carrom board drawn to scale on Canvas 2D, the opening layout of 19 coins,
  placing the striker on the base line, aiming by pulling back, turns, shot
  counting and sounds;
- a preview shot that stops the striker at the first thing it touches;
- the challenge file format and its checks (`goti check`), with 7 sample
  challenges;
- a standard-library HTTP server with a JSON API;
- 25 Rust tests and a 17-check real-pointer UI check in headless Chrome.

There is no physics engine yet. Coins never move, nothing is pocketed, the Aim
guide and the computer opponent are disabled, and nothing checks that a
challenge can be solved.

## Next phase: the physics engine, proved correct

One 8-hour session. A Rust crate with no outside crates that plays out a shot
exactly, event by event, rather than in small time steps. It is checked
against formulas from textbook mechanics, a separate Python reference
(standard library only) that works a different way, and symmetry and
determinism tests. The game screens are not changed in this phase.

- **Exact motion:** a sliding piece slows down at a constant rate until it
  stops, so its position is known in closed form at any time. Stopping
  distance and time must match v²/(2a) and v/a.
- **Exact events:** the time two moving pieces touch is a root of a
  fourth-degree polynomial, and the time a piece reaches a cushion is a root
  of a quadratic. The engine finds the earliest event every time, without
  missing a grazing touch.
- **Knocks and rebounds:** with a restitution coefficient, conserving
  momentum and never gaining energy. Head-on knocks must match the textbook
  formulas for equal and unequal masses.
- **Many touches at once:** the opening break hits 19 touching coins. A row of
  touching coins must behave like Newton's cradle, and a dead-centre break must
  give a mirror-symmetric result.
- **Pockets:** a piece whose centre comes within the pocket's capture circle
  drops in, and the event says which pocket.
- **Agreement:** on thousands of random shots, the same ordered events as the
  Python reference, with times and positions within small stated tolerances,
  and the difference shrinking as the reference's time step shrinks.
- **Shot solver:** for a layout, every window of striker position, direction
  and power that pockets a chosen coin. Each window is replayed to confirm it.
  The solver reports which sample challenges can be solved.
- **Determinism:** identical results, to the bit, on every run and with 1, 2
  and 4 threads.

Everything runs offline.
