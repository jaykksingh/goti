# Design

## Who it is for

Children aged 6 and up, and their families, on a laptop or a tablet. Carrom is
played in homes, schools and clubs across India. Goti keeps the real board, its
real proportions and the real rules, so that what a child learns on the screen
also works on a wooden board. Words are in English and Hindi.

## The board

The board is drawn on a Canvas 2D to scale from the measurements in
`crates/gt-model/src/spec.rs` ([FORMAT.md](FORMAT.md#board-measurements)):

- a wide wooden **frame** with procedural grain and bevelled inner edges;
- the light **playing surface**, 740 mm square;
- four **pockets**, each touching both cushions in its corner;
- on each side, two **base lines** 31.8 mm apart with a red circle at each
  end. The active player's base line glows;
- four **corner arrows** pointing to the pockets, each ending in an arc;
- the **centre circle** with its petals, and the outer circle that holds the
  opening layout.

The whole board scales to fit the window. The panel with the scores sits to
the right in landscape and below the board in portrait.

## The pieces

| Piece | Look | Size, mass |
|---|---|---|
| White coin | pale wood with rings | 31.8 mm, 5.5 g |
| Black coin | dark wood with rings | 31.8 mm, 5.5 g |
| Queen | red with rings | 31.8 mm, 5.5 g |
| Striker | large, ivory, with a printed rosette | 41.3 mm, 15 g |

The opening layout puts the queen in the centre, 6 coins touching her, and 12
more touching those, alternating white and black: 9 of each. It is built by
the program, not read from a file, and it is mirror-symmetric about the
centre line.

## A shot

1. **Place:** drag the striker along your base line. It cannot pass the red
   circles at the ends. If it overlaps a coin, it is drawn in red and cannot
   be shot.
2. **Aim:** press anywhere else on the board and pull back, like a catapult.
   The arrow points the way the striker will go. Its length and colour show
   the power, from green (soft) to red (hard). A pull too small to count
   does nothing.
3. **Shoot:** let go.

### Today: a preview shot

Until the physics engine exists, the striker moves in a straight line and
slows down evenly. It stops at the first thing it touches and the game says
what that was: a coin, a cushion, a pocket, or nothing. The coins never move.
The panel says plainly that this is a preview.

The preview is exact for what it shows: the first-touch point is found by
solving for where the striker's path first meets a coin (at the sum of the
radii), a cushion, or a pocket's capture circle. The UI check tests the
stop at a coin and at a cushion to 0.01 mm, and that a pocket shot ends
inside the pocket.

### With the engine

The engine takes the layout, the striker's position and the shot's direction
and speed, and returns the full list of events in time order: each knock
between two pieces, each rebound off a cushion, each piece that stops, and
each piece that drops into a pocket. Each event includes the time, the pieces,
their positions and their speeds. Between events every piece moves along a
known curve, so the browser can draw any frame exactly from the event list,
at any frame rate. Sounds are played at the event times, louder for harder
knocks.

## Screens

- **Home:** the board as a picture, with Play a friend, Play the computer
  (coming), Challenges and How to play.
- **Challenges:** cards with a small drawing of each layout, its level, goal
  and number of shots.
- **Play:** the board, the two player cards (or the challenge goal and shots
  left), the coins left on the board, the Aim guide (coming) and help text.
- **How to play:** the rules in five short steps.
- **Settings:** sound on or off, and the language.

## Offline

Everything runs from the local server. There are no fonts, images, sounds or
scripts from the internet. The board, the wood and the sounds are generated in
code.
