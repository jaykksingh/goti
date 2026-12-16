//! Layouts: where the coins lie before a shot.
//!
//! The opening layout (the rosette of 19 coins around the queen) is built
//! from its geometry. Challenge layouts are read from small text files (see
//! docs/FORMAT.md). The checks here are static: every piece is inside the
//! playing surface, out of the pockets, and not overlapping another piece.
//! Whether a challenge can actually be solved is not known until the physics
//! engine and its shot solver exist.

use std::collections::BTreeMap;
use std::fmt;
use std::path::Path;

use crate::json::{arr, Obj};
use crate::spec::{BoardSpec, SPEC};

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
pub enum PieceKind {
    White,
    Black,
    Queen,
}

impl PieceKind {
    pub fn as_str(self) -> &'static str {
        match self {
            PieceKind::White => "white",
            PieceKind::Black => "black",
            PieceKind::Queen => "queen",
        }
    }

    pub fn parse(s: &str) -> Option<PieceKind> {
        match s {
            "white" => Some(PieceKind::White),
            "black" => Some(PieceKind::Black),
            "queen" => Some(PieceKind::Queen),
            _ => None,
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Piece {
    pub kind: PieceKind,
    pub x: f64,
    pub y: f64,
}

/// What a challenge asks for.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Goal {
    /// Pocket the queen.
    Queen,
    /// Pocket any one coin.
    Any,
    /// Pocket every coin on the board.
    All,
}

impl Goal {
    pub fn as_str(self) -> &'static str {
        match self {
            Goal::Queen => "queen",
            Goal::Any => "any",
            Goal::All => "all",
        }
    }

    pub fn parse(s: &str) -> Option<Goal> {
        match s {
            "queen" => Some(Goal::Queen),
            "any" => Some(Goal::Any),
            "all" => Some(Goal::All),
            _ => None,
        }
    }
}

#[derive(Clone, Debug, PartialEq)]
pub struct Layout {
    pub id: String,
    /// "start" for the opening rosette, "challenge" for challenge files.
    pub kind: &'static str,
    pub title: String,
    pub title_hi: String,
    pub level: u32,
    pub goal: Goal,
    /// Number of shots the player gets (0 for the opening layout).
    pub shots: u32,
    pub pieces: Vec<Piece>,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct LayoutError {
    pub line: usize,
    pub message: String,
}

impl fmt::Display for LayoutError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        if self.line > 0 {
            write!(f, "line {}: {}", self.line, self.message)
        } else {
            write!(f, "{}", self.message)
        }
    }
}

fn err<T>(line: usize, message: impl Into<String>) -> Result<T, LayoutError> {
    Err(LayoutError {
        line,
        message: message.into(),
    })
}

/// Pieces may touch, but not overlap by more than this (mm).
pub const OVERLAP_TOLERANCE: f64 = 1e-6;

/// Checks that every piece is on the playing surface, outside every pocket,
/// and not overlapping another piece; and the piece counts of a real set.
pub fn check_pieces(spec: &BoardSpec, pieces: &[Piece]) -> Result<(), String> {
    let r = spec.coin_r();
    let lim = spec.half() - r;
    let mut counts = BTreeMap::new();
    for (i, p) in pieces.iter().enumerate() {
        *counts.entry(p.kind).or_insert(0) += 1;
        if !p.x.is_finite() || !p.y.is_finite() {
            return Err(format!("piece {i} has a position that is not a number"));
        }
        if p.x.abs() > lim + OVERLAP_TOLERANCE || p.y.abs() > lim + OVERLAP_TOLERANCE {
            return Err(format!(
                "{} at ({}, {}) is not fully on the board",
                p.kind.as_str(),
                p.x,
                p.y
            ));
        }
        for (px, py) in spec.pockets() {
            if (p.x - px).hypot(p.y - py) <= spec.pocket_r() {
                return Err(format!(
                    "{} at ({}, {}) is over a pocket",
                    p.kind.as_str(),
                    p.x,
                    p.y
                ));
            }
        }
        for q in &pieces[..i] {
            let d = (p.x - q.x).hypot(p.y - q.y);
            if d < 2.0 * r - OVERLAP_TOLERANCE {
                return Err(format!(
                    "{} at ({}, {}) overlaps {} at ({}, {})",
                    p.kind.as_str(),
                    p.x,
                    p.y,
                    q.kind.as_str(),
                    q.x,
                    q.y
                ));
            }
        }
    }
    let n = |k| counts.get(&k).copied().unwrap_or(0);
    if n(PieceKind::Queen) > 1 || n(PieceKind::White) > 9 || n(PieceKind::Black) > 9 {
        return Err("a set has at most 1 queen, 9 white and 9 black coins".into());
    }
    if pieces.is_empty() {
        return Err("no coins on the board".into());
    }
    Ok(())
}

/// The opening layout: the queen in the centre, an inner ring of 6 coins
/// touching it, and an outer ring of 12 touching the inner ring, in
/// alternating colours: 9 white and 9 black.
pub fn start_layout() -> Layout {
    let d = SPEC.coin_d;
    let mut pieces = vec![Piece {
        kind: PieceKind::Queen,
        x: 0.0,
        y: 0.0,
    }];
    // Angles are whole steps of 30 degrees, starting at the top (towards the
    // second player) and going clockwise. Sines and cosines come from a table,
    // so the positions are mirror-symmetric to the bit: the piece at angle -a
    // has exactly the negated x of the piece at a. (The colours are not
    // mirrored, but every coin has the same size and mass.)
    let at = |dist: f64, steps: usize| {
        let h = 3f64.sqrt() / 2.0;
        let sin = [0.0, 0.5, h, 1.0, h, 0.5, 0.0, -0.5, -h, -1.0, -h, -0.5];
        let cos = [1.0, h, 0.5, 0.0, -0.5, -h, -1.0, -h, -0.5, 0.0, 0.5, h];
        (dist * sin[steps % 12], -dist * cos[steps % 12])
    };
    let colour = |k: usize| {
        if k % 2 == 0 {
            PieceKind::White
        } else {
            PieceKind::Black
        }
    };
    for k in 0..6 {
        let (x, y) = at(d, 2 * k);
        pieces.push(Piece {
            kind: colour(k),
            x,
            y,
        });
    }
    for k in 0..6 {
        let (x, y) = at(2.0 * d, 2 * k);
        pieces.push(Piece {
            kind: colour(k),
            x,
            y,
        });
        let (x, y) = at(3f64.sqrt() * d, 2 * k + 1);
        pieces.push(Piece {
            kind: colour(k + 1),
            x,
            y,
        });
    }
    Layout {
        id: "start".into(),
        kind: "start",
        title: "Opening".into(),
        title_hi: "शुरुआत".into(),
        level: 1,
        goal: Goal::All,
        shots: 0,
        pieces,
    }
}

impl Layout {
    /// Parses and checks one challenge file.
    pub fn parse(text: &str) -> Result<Layout, LayoutError> {
        let mut fields: BTreeMap<String, (String, usize)> = BTreeMap::new();
        let mut pieces = Vec::new();
        for (i, raw) in text.lines().enumerate() {
            let line_no = i + 1;
            let line = raw.split('#').next().unwrap_or("").trim();
            if line.is_empty() {
                continue;
            }
            if let Some((k, v)) = line.split_once('=') {
                let k = k.trim().to_string();
                if fields
                    .insert(k.clone(), (v.trim().to_string(), line_no))
                    .is_some()
                {
                    return err(line_no, format!("`{k}` given twice"));
                }
                continue;
            }
            let parts: Vec<&str> = line.split_whitespace().collect();
            let [kind, x, y] = parts[..] else {
                return err(
                    line_no,
                    format!("expected `key = value` or `kind x y`, found {line:?}"),
                );
            };
            let Some(kind) = PieceKind::parse(kind) else {
                return err(
                    line_no,
                    format!("unknown piece {kind:?} (white, black or queen)"),
                );
            };
            let (Ok(x), Ok(y)) = (x.parse::<f64>(), y.parse::<f64>()) else {
                return err(line_no, "coordinates must be numbers in mm");
            };
            pieces.push(Piece { kind, x, y });
        }
        let get = |k: &str| fields.get(k).map(|(v, _)| v.as_str());
        let line_of = |k: &str| fields.get(k).map_or(0, |(_, l)| *l);
        for k in fields.keys() {
            if !["id", "title", "title_hi", "level", "goal", "shots"].contains(&k.as_str()) {
                return err(line_of(k), format!("unknown field `{k}`"));
            }
        }
        let Some(id) = get("id") else {
            return err(0, "missing `id`");
        };
        if id.is_empty()
            || id == "start"
            || !id
                .bytes()
                .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
        {
            return err(
                line_of("id"),
                "id must use a-z, 0-9 and '-' and must not be `start`",
            );
        }
        let (Some(title), Some(title_hi)) = (get("title"), get("title_hi")) else {
            return err(0, "both `title` and `title_hi` are needed");
        };
        let level = match get("level").map(str::parse::<u32>) {
            Some(Ok(l)) if (1..=10).contains(&l) => l,
            Some(_) => return err(line_of("level"), "level must be 1 to 10"),
            None => return err(0, "missing `level`"),
        };
        let goal = match get("goal").map(Goal::parse) {
            Some(Some(g)) => g,
            Some(None) => return err(line_of("goal"), "goal must be queen, any or all"),
            None => return err(0, "missing `goal`"),
        };
        let shots = match get("shots").map(str::parse::<u32>) {
            Some(Ok(s)) if (1..=9).contains(&s) => s,
            Some(_) => return err(line_of("shots"), "shots must be 1 to 9"),
            None => return err(0, "missing `shots`"),
        };
        if goal == Goal::Queen && !pieces.iter().any(|p| p.kind == PieceKind::Queen) {
            return err(0, "the goal is the queen, but there is no queen");
        }
        if let Err(m) = check_pieces(&SPEC, &pieces) {
            return err(0, m);
        }
        Ok(Layout {
            id: id.to_string(),
            kind: "challenge",
            title: title.to_string(),
            title_hi: title_hi.to_string(),
            level,
            goal,
            shots,
            pieces,
        })
    }

    pub fn to_json(&self) -> String {
        let pieces = self.pieces.iter().map(|p| {
            Obj::new()
                .str("kind", p.kind.as_str())
                .float("x", p.x)
                .float("y", p.y)
                .end()
        });
        Obj::new()
            .str("id", &self.id)
            .str("kind", self.kind)
            .str("title", &self.title)
            .str("title_hi", &self.title_hi)
            .num("level", self.level as i64)
            .str("goal", self.goal.as_str())
            .num("shots", self.shots as i64)
            .raw("pieces", &arr(pieces))
            .end()
    }
}

/// Loads every `*.txt` challenge in a folder, sorted by level and id.
pub fn load_dir(dir: &Path) -> Result<Vec<Layout>, String> {
    let entries = std::fs::read_dir(dir).map_err(|e| format!("{}: {e}", dir.display()))?;
    let mut paths: Vec<_> = entries
        .filter_map(|e| e.ok().map(|e| e.path()))
        .filter(|p| p.extension().is_some_and(|x| x == "txt"))
        .collect();
    paths.sort();
    let mut out: Vec<Layout> = Vec::new();
    for p in paths {
        let text = std::fs::read_to_string(&p).map_err(|e| format!("{}: {e}", p.display()))?;
        let l = Layout::parse(&text).map_err(|e| format!("{}: {e}", p.display()))?;
        if out.iter().any(|q| q.id == l.id) {
            return Err(format!("{}: id {} is used twice", p.display(), l.id));
        }
        out.push(l);
    }
    out.sort_by(|a, b| (a.level, &a.id).cmp(&(b.level, &b.id)));
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    const CH: &str = "# test
id = t-1
title = Test
title_hi = परीक्षा
level = 1
goal = queen
shots = 1
queen 0 -150
white 100 -200   # a comment
";

    #[test]
    fn start_layout_is_a_touching_rosette() {
        let l = start_layout();
        assert_eq!(l.pieces.len(), 19);
        let count = |k| l.pieces.iter().filter(|p| p.kind == k).count();
        assert_eq!(
            (
                count(PieceKind::White),
                count(PieceKind::Black),
                count(PieceKind::Queen)
            ),
            (9, 9, 1)
        );
        check_pieces(&SPEC, &l.pieces).unwrap();
        // Every coin touches at least two others; the queen touches six.
        let d = SPEC.coin_d;
        let touching = |i: usize| {
            l.pieces
                .iter()
                .enumerate()
                .filter(|(j, q)| {
                    *j != i && ((q.x - l.pieces[i].x).hypot(q.y - l.pieces[i].y) - d).abs() < 1e-9
                })
                .count()
        };
        assert_eq!(touching(0), 6);
        for i in 1..19 {
            assert!(touching(i) >= 2, "coin {i} touches {}", touching(i));
        }
        // No two coins of the same colour touch in the inner ring.
        for i in 1..7 {
            let j = if i == 6 { 1 } else { i + 1 };
            assert_ne!(l.pieces[i].kind, l.pieces[j].kind);
        }
    }

    #[test]
    fn start_layout_is_mirror_symmetric_to_the_bit() {
        let l = start_layout();
        for p in &l.pieces {
            let mirrored = l.pieces.iter().any(|q| q.x == -p.x && q.y == p.y);
            assert!(mirrored, "({}, {}) has no mirror", p.x, p.y);
        }
    }

    #[test]
    fn parses_a_challenge() {
        let l = Layout::parse(CH).unwrap();
        assert_eq!(l.goal, Goal::Queen);
        assert_eq!(l.pieces.len(), 2);
        let j = l.to_json();
        assert!(
            j.contains(
                r#""pieces":[{"kind":"queen","x":0,"y":-150},{"kind":"white","x":100,"y":-200}]"#
            ),
            "{j}"
        );
    }

    fn broken(from: &str, to: &str) -> String {
        assert!(CH.contains(from), "{from:?}");
        Layout::parse(&CH.replacen(from, to, 1))
            .unwrap_err()
            .message
    }

    #[test]
    fn rejects_bad_files() {
        assert!(broken("id = t-1", "id = start").contains("id"));
        assert!(broken("level = 1", "level = 0").contains("level"));
        assert!(broken("goal = queen", "goal = win").contains("goal"));
        assert!(broken("shots = 1", "shots = 10").contains("shots"));
        assert!(broken("queen 0 -150", "white 0 -150").contains("no queen"));
        assert!(broken("queen 0 -150", "queen 0 -360").contains("not fully on the board"));
        assert!(broken("queen 0 -150", "queen -340 -340").contains("pocket"));
        assert!(broken("queen 0 -150", "queen -335 -335").contains("pocket"));
        assert!(broken("white 100 -200", "white 20 -150").contains("overlaps"));
        assert!(broken("white 100 -200", "striker 1 2").contains("unknown piece"));
        assert!(broken("white 100 -200", "white x 2").contains("numbers"));
        assert!(broken("white 100 -200", "white 1").contains("expected"));
        assert!(broken("level = 1", "level = 1\ncolour = red").contains("unknown field"));
        assert!(broken("title_hi = परीक्षा\n", "").contains("title_hi"));
    }

    #[test]
    fn touching_is_allowed_overlap_is_not() {
        let d = SPEC.coin_d;
        let ok = [
            Piece {
                kind: PieceKind::White,
                x: 0.0,
                y: 0.0,
            },
            Piece {
                kind: PieceKind::Black,
                x: d,
                y: 0.0,
            },
        ];
        assert!(check_pieces(&SPEC, &ok).is_ok());
        let bad = [
            ok[0],
            Piece {
                kind: PieceKind::Black,
                x: d - 0.01,
                y: 0.0,
            },
        ];
        assert!(check_pieces(&SPEC, &bad).is_err());
        let ten = vec![
            Piece {
                kind: PieceKind::White,
                x: 0.0,
                y: 0.0
            };
            1
        ]
        .into_iter()
        .chain((1..10).map(|i| Piece {
            kind: PieceKind::White,
            x: 0.0,
            y: -35.0 * i as f64,
        }))
        .collect::<Vec<_>>();
        assert!(check_pieces(&SPEC, &ten).unwrap_err().contains("at most"));
    }
}
