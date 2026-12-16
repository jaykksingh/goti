//! A small JSON writer, enough for the API. No parsing.

use std::fmt::Write;

/// Appends `s` as a JSON string literal.
pub fn escape_into(out: &mut String, s: &str) {
    out.push('"');
    for c in s.chars() {
        match c {
            '"' => out.push_str("\\\""),
            '\\' => out.push_str("\\\\"),
            '\n' => out.push_str("\\n"),
            '\r' => out.push_str("\\r"),
            '\t' => out.push_str("\\t"),
            '\u{2028}' => out.push_str("\\u2028"),
            '\u{2029}' => out.push_str("\\u2029"),
            c if (c as u32) < 0x20 => {
                let _ = write!(out, "\\u{:04x}", c as u32);
            }
            c => out.push(c),
        }
    }
    out.push('"');
}

/// Builds a JSON object field by field.
pub struct Obj {
    buf: String,
    first: bool,
}

impl Default for Obj {
    fn default() -> Self {
        Self::new()
    }
}

impl Obj {
    pub fn new() -> Obj {
        Obj {
            buf: String::from("{"),
            first: true,
        }
    }

    fn key(&mut self, k: &str) {
        if !self.first {
            self.buf.push(',');
        }
        self.first = false;
        escape_into(&mut self.buf, k);
        self.buf.push(':');
    }

    pub fn str(mut self, k: &str, v: &str) -> Obj {
        self.key(k);
        escape_into(&mut self.buf, v);
        self
    }

    pub fn num(mut self, k: &str, v: i64) -> Obj {
        self.key(k);
        let _ = write!(self.buf, "{v}");
        self
    }

    /// A number with up to 4 decimals, trailing zeros removed.
    pub fn float(mut self, k: &str, v: f64) -> Obj {
        self.key(k);
        self.buf.push_str(&fmt_float(v));
        self
    }

    pub fn bool(mut self, k: &str, v: bool) -> Obj {
        self.key(k);
        self.buf.push_str(if v { "true" } else { "false" });
        self
    }

    /// Inserts an already-encoded JSON value.
    pub fn raw(mut self, k: &str, v: &str) -> Obj {
        self.key(k);
        self.buf.push_str(v);
        self
    }

    pub fn end(mut self) -> String {
        self.buf.push('}');
        self.buf
    }
}

/// Formats a finite number with up to 4 decimals and no trailing zeros.
pub fn fmt_float(v: f64) -> String {
    assert!(v.is_finite(), "JSON numbers must be finite");
    let mut s = format!("{v:.4}");
    while s.contains('.') && (s.ends_with('0') || s.ends_with('.')) {
        s.pop();
    }
    if s == "-0" {
        s = "0".into();
    }
    s
}

/// Joins already-encoded JSON values into an array.
pub fn arr<I: IntoIterator<Item = String>>(items: I) -> String {
    let mut s = String::from("[");
    for (i, it) in items.into_iter().enumerate() {
        if i > 0 {
            s.push(',');
        }
        s.push_str(&it);
    }
    s.push(']');
    s
}

/// A JSON string literal.
pub fn string(s: &str) -> String {
    let mut out = String::new();
    escape_into(&mut out, s);
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn escapes_special_characters() {
        assert_eq!(string("a\"b\\c\nd"), r#""a\"b\\c\nd""#);
        assert_eq!(string("\u{1}"), r#""\u0001""#);
        assert_eq!(string("गोटी"), "\"गोटी\"");
    }

    #[test]
    fn formats_floats() {
        assert_eq!(fmt_float(740.0), "740");
        assert_eq!(fmt_float(31.8), "31.8");
        assert_eq!(fmt_float(-252.6), "-252.6");
        assert_eq!(fmt_float(1.0 / 3.0), "0.3333");
        assert_eq!(fmt_float(-0.00001), "0");
    }

    #[test]
    fn builds_objects_and_arrays() {
        let o = Obj::new()
            .str("id", "tray-01")
            .num("level", 1)
            .bool("fixed", false)
            .raw("cells", &arr(["1".to_string(), "2".to_string()]))
            .end();
        assert_eq!(
            o,
            r#"{"id":"tray-01","level":1,"fixed":false,"cells":[1,2]}"#
        );
        assert_eq!(arr(Vec::<String>::new()), "[]");
    }
}
