//! Goti local server: serves the browser game and the board API from
//! 127.0.0.1, using only the standard library.

pub mod app;
pub mod files;
pub mod http;

use std::io;
use std::net::{TcpListener, TcpStream};
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::Duration;

pub use app::App;

/// Serves one connection: read a request, answer it, close.
pub fn serve_connection(mut stream: TcpStream, app: &App) {
    let _ = stream.set_read_timeout(Some(Duration::from_secs(5)));
    let _ = stream.set_write_timeout(Some(Duration::from_secs(5)));
    let resp = match http::read_request(&mut stream) {
        Ok(req) => {
            let head_only = req.method == "HEAD";
            let _ = app.handle(&req).write_to(&mut stream, head_only);
            return;
        }
        Err(http::HttpError::TooLarge) => http::Response::error(413, "request too large"),
        Err(e) => http::Response::error(400, &e.to_string()),
    };
    let _ = resp.write_to(&mut stream, false);
}

/// Accepts connections forever, one thread per connection. The layouts are
/// read once at start-up and never change, so no lock is needed.
pub fn run(listener: TcpListener, app: Arc<App>) -> io::Result<()> {
    for stream in listener.incoming() {
        let Ok(stream) = stream else { continue };
        let app = Arc::clone(&app);
        std::thread::spawn(move || serve_connection(stream, &app));
    }
    Ok(())
}

/// Finds a folder of the repository: `./name` when run from the repository
/// root, otherwise the folder relative to this crate's sources.
pub fn repo_dir(name: &str) -> PathBuf {
    let local = PathBuf::from(name);
    if local.is_dir() {
        return local;
    }
    Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("../..")
        .join(name)
}
