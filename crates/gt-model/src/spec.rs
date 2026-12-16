//! Board measurements, in millimetres and grams.
//!
//! The values follow the commonly published tournament carrom sizes
//! (a 740 mm square playing surface, 44.5 mm pockets, coins of about 31.8 mm
//! and 5.5 g, a striker of about 41.3 mm and 15 g). They are kept in one
//! place so the game, the tests and the planned physics engine share them.
//!
//! Coordinates: the origin is the centre of the board, x points right and
//! y points down (towards the first player).

use crate::json::{arr, fmt_float, Obj};

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct BoardSpec {
    /// Side of the square playing surface, inside the cushions.
    pub play: f64,
    /// Width of the wooden frame around the playing surface (drawing only).
    pub frame: f64,
    pub pocket_d: f64,
    pub coin_d: f64,
    pub coin_mass: f64,
    pub striker_d: f64,
    pub striker_mass: f64,
    /// Distance from a cushion to the nearer of its two base lines.
    pub base_from_cushion: f64,
    /// Length of each base line.
    pub base_len: f64,
    /// Distance between the two parallel base lines of one side.
    pub base_gap: f64,
    /// Diameter of the circles at the ends of the base lines.
    pub base_circle_d: f64,
    pub centre_circle_d: f64,
    pub outer_circle_d: f64,
    /// Length of the diagonal arrows from the corners.
    pub arrow_len: f64,
}

pub const SPEC: BoardSpec = BoardSpec {
    play: 740.0,
    frame: 90.0,
    pocket_d: 44.5,
    coin_d: 31.8,
    coin_mass: 5.5,
    striker_d: 41.3,
    striker_mass: 15.0,
    base_from_cushion: 101.5,
    base_len: 470.0,
    base_gap: 31.8,
    base_circle_d: 31.8,
    centre_circle_d: 31.8,
    outer_circle_d: 170.0,
    arrow_len: 267.0,
};

// Pieces fit through the pockets, and the striker is the heavier piece.
// Checked when the crate compiles.
const _: () = assert!(SPEC.coin_d < SPEC.pocket_d);
const _: () = assert!(SPEC.striker_d < SPEC.pocket_d);
const _: () = assert!(SPEC.striker_mass > SPEC.coin_mass);

impl BoardSpec {
    /// Half the playing surface: the cushions are at x, y = ±half().
    pub fn half(&self) -> f64 {
        self.play / 2.0
    }

    pub fn coin_r(&self) -> f64 {
        self.coin_d / 2.0
    }

    pub fn striker_r(&self) -> f64 {
        self.striker_d / 2.0
    }

    pub fn pocket_r(&self) -> f64 {
        self.pocket_d / 2.0
    }

    /// Pocket centres, each touching both cushions of its corner.
    pub fn pockets(&self) -> [(f64, f64); 4] {
        let c = self.half() - self.pocket_r();
        [(-c, -c), (c, -c), (-c, c), (c, c)]
    }

    /// The y of the striker's centre when placed on a player's base lines:
    /// between the two lines. Player 0 sits at the bottom (positive y),
    /// player 1 at the top.
    pub fn striker_y(&self, player: usize) -> f64 {
        let y = self.half() - self.base_from_cushion - self.base_gap / 2.0;
        if player == 0 {
            y
        } else {
            -y
        }
    }

    /// The striker's centre may move along the base lines between the
    /// centres of the end circles: |x| <= striker_x_max().
    pub fn striker_x_max(&self) -> f64 {
        self.base_len / 2.0 - self.base_circle_d / 2.0
    }

    pub fn to_json(&self) -> String {
        Obj::new()
            .float("play", self.play)
            .float("frame", self.frame)
            .float("pocket_d", self.pocket_d)
            .float("coin_d", self.coin_d)
            .float("coin_mass", self.coin_mass)
            .float("striker_d", self.striker_d)
            .float("striker_mass", self.striker_mass)
            .float("base_from_cushion", self.base_from_cushion)
            .float("base_len", self.base_len)
            .float("base_gap", self.base_gap)
            .float("base_circle_d", self.base_circle_d)
            .float("centre_circle_d", self.centre_circle_d)
            .float("outer_circle_d", self.outer_circle_d)
            .float("arrow_len", self.arrow_len)
            .float("striker_y", self.striker_y(0))
            .float("striker_x_max", self.striker_x_max())
            .raw(
                "pockets",
                &arr(self
                    .pockets()
                    .iter()
                    .map(|(x, y)| format!("[{},{}]", fmt_float(*x), fmt_float(*y)))),
            )
            .end()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn pockets_touch_both_cushions() {
        for (x, y) in SPEC.pockets() {
            assert!((SPEC.half() - x.abs() - SPEC.pocket_r()).abs() < 1e-12);
            assert!((SPEC.half() - y.abs() - SPEC.pocket_r()).abs() < 1e-12);
        }
    }

    #[test]
    fn striker_sits_between_the_base_lines() {
        let near = SPEC.half() - SPEC.base_from_cushion;
        let far = near - SPEC.base_gap;
        let y = SPEC.striker_y(0);
        assert!(y < near && y > far);
        assert_eq!(SPEC.striker_y(1), -y);
        // The striker fits inside the playing surface at both ends.
        assert!(SPEC.striker_x_max() + SPEC.striker_r() < SPEC.half());
    }

    #[test]
    fn json_has_every_measurement() {
        let j = SPEC.to_json();
        for k in [
            "play",
            "pocket_d",
            "coin_d",
            "striker_d",
            "striker_y",
            "striker_x_max",
        ] {
            assert!(j.contains(&format!("\"{k}\":")), "{k}");
        }
        assert!(
            j.contains(
                r#""pockets":[[-347.75,-347.75],[347.75,-347.75],[-347.75,347.75],[347.75,347.75]]"#
            ),
            "{j}"
        );
    }
}
