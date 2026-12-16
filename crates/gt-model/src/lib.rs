//! Goti board model: the board's measurements, the pieces, and layouts
//! (the opening rosette and challenge positions).
//!
//! This crate only describes the board and checks that a layout is
//! physically possible (inside the board, no overlaps, not in a pocket).
//! There is no physics here: nothing moves, collides or falls into a
//! pocket. That is the physics engine, which is not built yet.

pub mod json;
pub mod layout;
pub mod spec;

pub use layout::{load_dir, start_layout, Goal, Layout, LayoutError, Piece, PieceKind};
pub use spec::{BoardSpec, SPEC};
