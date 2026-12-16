//! The JSON API router and static files.
//!
//! - `GET /api/board`: the board's measurements (mm, g).
//! - `GET /api/layouts`: summaries of the opening layout and all challenges
//!   (optionally `?kind=start` or `?kind=challenge`).
//! - `GET /api/layouts/{id}`: one layout with its pieces.
//! - `GET /api/health`: a liveness check.
//! - anything else: a file from the web folder.

use std::path::PathBuf;

use gt_model::json::{arr, Obj};
use gt_model::{Layout, SPEC};

use crate::files;
use crate::http::{Request, Response};

#[derive(Debug)]
pub struct App {
    /// The opening layout first, then the challenges.
    pub layouts: Vec<Layout>,
    pub web_root: PathBuf,
}

impl App {
    pub fn new(challenges: Vec<Layout>, web_root: PathBuf) -> App {
        let mut layouts = vec![gt_model::start_layout()];
        layouts.extend(challenges);
        App { layouts, web_root }
    }

    pub fn handle(&self, req: &Request) -> Response {
        if req.method != "GET" && req.method != "HEAD" {
            let mut r = Response::error(405, "only GET and HEAD are supported");
            r.allow = Some("GET, HEAD");
            return r;
        }
        let path = req.path.as_str();
        match path {
            "/api/health" => {
                let body = Obj::new()
                    .str("status", "ok")
                    .num("layouts", self.layouts.len() as i64)
                    .bool("physics", false)
                    .end();
                return Response::json(200, body);
            }
            "/api/board" => return Response::json(200, SPEC.to_json()),
            "/api/layouts" => {
                let kind = req.query_value("kind");
                if kind.is_some_and(|k| k != "start" && k != "challenge") {
                    return Response::error(400, "kind must be start or challenge");
                }
                let list = self
                    .layouts
                    .iter()
                    .filter(|l| kind.map_or(true, |k| l.kind == k))
                    .map(|l| {
                        Obj::new()
                            .str("id", &l.id)
                            .str("kind", l.kind)
                            .str("title", &l.title)
                            .str("title_hi", &l.title_hi)
                            .num("level", l.level as i64)
                            .str("goal", l.goal.as_str())
                            .num("shots", l.shots as i64)
                            .num("pieces", l.pieces.len() as i64)
                            .end()
                    });
                return Response::json(200, arr(list));
            }
            _ => {}
        }
        if let Some(id) = path.strip_prefix("/api/layouts/") {
            return match self.layouts.iter().find(|l| l.id == id) {
                Some(l) => Response::json(200, l.to_json()),
                None => Response::error(404, "no such layout"),
            };
        }
        if path.starts_with("/api/") {
            return Response::error(404, "no such API route");
        }
        match files::resolve(&self.web_root, path) {
            Some(file) => match std::fs::read(&file) {
                Ok(body) => {
                    let ct = files::content_type(&file).unwrap_or("application/octet-stream");
                    Response::new(200, ct, body)
                }
                Err(_) => Response::error(500, "cannot read file"),
            },
            None => Response::error(404, "not found"),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::http::parse_request;

    fn app() -> App {
        let root = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../..");
        let layouts = gt_model::load_dir(&root.join("layouts")).unwrap();
        App::new(layouts, root.join("web"))
    }

    fn get(app: &App, target: &str) -> Response {
        let raw = format!("GET {target} HTTP/1.1\r\nHost: 127.0.0.1\r\n\r\n");
        app.handle(&parse_request(raw.as_bytes()).unwrap())
    }

    fn body(r: &Response) -> String {
        String::from_utf8(r.body.clone()).unwrap()
    }

    #[test]
    fn lists_layouts_by_kind() {
        let a = app();
        let all = body(&get(&a, "/api/layouts"));
        assert_eq!(all.matches("\"id\":").count(), a.layouts.len());
        let start = body(&get(&a, "/api/layouts?kind=start"));
        assert_eq!(start.matches("\"id\":").count(), 1);
        let ch = body(&get(&a, "/api/layouts?kind=challenge"));
        assert!(ch.matches("\"id\":").count() >= 6);
        assert_eq!(get(&a, "/api/layouts?kind=other").status, 400);
    }

    #[test]
    fn serves_one_layout_and_the_board() {
        let a = app();
        let s = body(&get(&a, "/api/layouts/start"));
        assert_eq!(s.matches("\"kind\":\"queen\"").count(), 1);
        assert_eq!(s.matches("\"kind\":\"white\"").count(), 9);
        assert_eq!(get(&a, "/api/layouts/nope").status, 404);
        let b = body(&get(&a, "/api/board"));
        assert!(b.contains("\"play\":740"), "{b}");
        assert!(body(&get(&a, "/api/health")).contains("\"physics\":false"));
        assert_eq!(get(&a, "/api/other").status, 404);
    }

    #[test]
    fn serves_the_client() {
        let a = app();
        let r = get(&a, "/");
        assert_eq!(r.status, 200);
        assert!(r.content_type.starts_with("text/html"));
        assert_eq!(get(&a, "/js/play.js").status, 200);
        assert_eq!(get(&a, "/../Cargo.toml").status, 404);
    }

    #[test]
    fn refuses_other_methods() {
        let a = app();
        let req = parse_request(b"DELETE /api/board HTTP/1.1\r\n\r\n").unwrap();
        assert_eq!(a.handle(&req).status, 405);
    }
}
