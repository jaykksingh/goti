//! The layout files shipped in `layouts/` load, and agree with the board.

use std::path::Path;

use gt_model::{layout::check_pieces, load_dir, start_layout, PieceKind, SPEC};

fn shipped() -> Vec<gt_model::Layout> {
    let dir = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../layouts");
    load_dir(&dir).expect("layouts/ loads")
}

#[test]
fn every_shipped_layout_loads_in_level_order() {
    let all = shipped();
    assert_eq!(all.len(), 7);
    let mut ids: Vec<&str> = all.iter().map(|l| l.id.as_str()).collect();
    for w in all.windows(2) {
        assert!(w[0].level <= w[1].level, "{} before {}", w[0].id, w[1].id);
    }
    ids.sort();
    ids.dedup();
    assert_eq!(ids.len(), all.len(), "ids are unique");
    for l in &all {
        assert_eq!(l.kind, "challenge");
        assert!(!l.title_hi.is_empty(), "{} has a Hindi title", l.id);
        check_pieces(&SPEC, &l.pieces).unwrap_or_else(|e| panic!("{}: {e}", l.id));
    }
}

#[test]
fn opening_layout_has_nineteen_coins() {
    let start = start_layout();
    let count = |k| start.pieces.iter().filter(|p| p.kind == k).count();
    assert_eq!(count(PieceKind::White), 9);
    assert_eq!(count(PieceKind::Black), 9);
    assert_eq!(count(PieceKind::Queen), 1);
    check_pieces(&SPEC, &start.pieces).expect("opening layout is legal");
}
