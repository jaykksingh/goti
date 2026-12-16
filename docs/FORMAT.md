# Layout file format

A challenge is one UTF-8 text file in `layouts/`. Any file name ending in
`.txt` is loaded. The list is sorted by level, then by id.

```
# Goti challenge.
id = ch-04
title = Queen behind the wall
title_hi = दीवार के पीछे रानी
level = 4
goal = queen
shots = 1

queen -300 -150
black -260 -120
white -230 -180
```

Everything after `#` on a line is a comment. Blank lines are ignored.

## Fields

| Field | Value |
|---|---|
| `id` | `a-z`, `0-9` and `-` only. Must be unique, and must not be `start` (the opening layout is built into the program). |
| `title` | English title. |
| `title_hi` | Hindi title. |
| `level` | 1 to 10. |
| `goal` | `queen` (pocket the queen), `any` (pocket any one coin) or `all` (pocket every coin). |
| `shots` | 1 to 9: how many shots the player has. |

Each field is given once. Unknown fields are an error.

## Pieces

One piece per line: `kind x y`, where `kind` is `white`, `black` or `queen`.

Coordinates are in millimetres from the centre of the playing surface. `x`
grows to the right and `y` grows downwards, towards the first player's base
line. The playing surface runs from -370 to 370 on both axes. A piece's
position is its centre.

## Checks

`goti check` and the server both refuse a file that breaks any of these:

- every piece lies fully on the playing surface (centre at most 370 - 15.9 mm
  from the middle on each axis);
- no piece's centre is inside a pocket (within 22.25 mm of a pocket centre);
- no two pieces overlap (centres at least 31.8 mm apart; touching is allowed,
  to within 0.000001 mm);
- at most 1 queen, 9 white and 9 black coins, as in a real set, and at least
  one piece;
- a `queen` goal needs a queen on the board.

These are static checks only. Nothing yet checks that a challenge **can be
solved** in the given number of shots. That needs the physics engine and its
shot solver ([ROADMAP.md](ROADMAP.md)).

## Board measurements

The board is fixed in the program (`crates/gt-model/src/spec.rs`) and served
at `/api/board`. All lengths are in mm and all masses in grams.

| | Value |
|---|---|
| Playing surface | 740 x 740 |
| Frame width | 90 |
| Pocket diameter | 44.5 (each pocket touches both cushions in its corner) |
| Coin diameter, mass | 31.8, 5.5 |
| Striker diameter, mass | 41.3, 15 |
| Base line | 470 long, 101.5 from the cushion, two lines 31.8 apart |
| Base circles, centre circle | 31.8 diameter |
| Outer centre circle | 170 diameter |
| Corner arrows | 267 long |

The striker's centre on a base line is at y = 252.6 for the first player
(bottom) and y = -252.6 for the second (top). It may move along the line
until its centre is 219.1 from the middle.

## JSON

`GET /api/layouts?kind=challenge` lists the challenges, `GET
/api/layouts?kind=start` gives the opening layout, and `GET /api/layouts/{id}`
gives one layout:

```json
{"id":"ch-04","kind":"challenge","title":"Queen behind the wall",
 "title_hi":"दीवार के पीछे रानी","level":4,"goal":"queen","shots":1,
 "pieces":[{"kind":"queen","x":-300,"y":-150}, ...]}
```

Numbers are written with at most 4 decimal places.
