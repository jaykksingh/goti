//! `goti` command line: run the local game server, or check layout files.

use std::net::TcpListener;
use std::path::PathBuf;
use std::process::ExitCode;
use std::sync::Arc;

use gt_server::App;

const USAGE: &str = "Goti - carrom for children and families (UI prototype)

Usage:
  goti serve [--port N] [--web DIR] [--layouts DIR]
      Serve the game at http://127.0.0.1:N/ (default port 8091).
  goti check [--layouts DIR]
      Check the opening layout and every challenge file.
  goti help
";

struct Options {
    port: u16,
    web: Option<PathBuf>,
    layouts: Option<PathBuf>,
}

fn parse(args: &[String]) -> Result<Options, String> {
    let mut o = Options {
        port: 8091,
        web: None,
        layouts: None,
    };
    let mut it = args.iter();
    while let Some(a) = it.next() {
        let mut value = || it.next().ok_or_else(|| format!("{a} needs a value"));
        match a.as_str() {
            "--port" => {
                o.port = value()?
                    .parse()
                    .map_err(|_| "--port must be 0-65535".to_string())?
            }
            "--web" => o.web = Some(PathBuf::from(value()?)),
            "--layouts" => o.layouts = Some(PathBuf::from(value()?)),
            other => return Err(format!("unknown option {other}")),
        }
    }
    Ok(o)
}

fn main() -> ExitCode {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let Some(cmd) = args.first() else {
        eprint!("{USAGE}");
        return ExitCode::from(2);
    };
    if matches!(cmd.as_str(), "help" | "--help" | "-h") {
        print!("{USAGE}");
        return ExitCode::SUCCESS;
    }
    let opts = match parse(&args[1..]) {
        Ok(o) => o,
        Err(e) => {
            eprintln!("error: {e}\n\n{USAGE}");
            return ExitCode::from(2);
        }
    };
    let dir = opts
        .layouts
        .unwrap_or_else(|| gt_server::repo_dir("layouts"));
    let challenges = match gt_model::load_dir(&dir) {
        Ok(c) => c,
        Err(e) => {
            eprintln!("error: {e}");
            return ExitCode::FAILURE;
        }
    };
    match cmd.as_str() {
        "check" => {
            let start = gt_model::start_layout();
            if let Err(e) = gt_model::layout::check_pieces(&gt_model::SPEC, &start.pieces) {
                eprintln!("error: opening layout: {e}");
                return ExitCode::FAILURE;
            }
            println!(
                "{:<8} {:>5} {:<6} {:>5} {:>6}  title",
                "id", "level", "goal", "shots", "coins"
            );
            for l in std::iter::once(&start).chain(&challenges) {
                println!(
                    "{:<8} {:>5} {:<6} {:>5} {:>6}  {} / {}",
                    l.id,
                    l.level,
                    l.goal.as_str(),
                    l.shots,
                    l.pieces.len(),
                    l.title,
                    l.title_hi
                );
            }
            println!(
                "The opening layout and {} challenge files are well formed (static checks only).",
                challenges.len()
            );
            ExitCode::SUCCESS
        }
        "serve" => {
            let web = opts.web.unwrap_or_else(|| gt_server::repo_dir("web"));
            if !web.join("index.html").is_file() {
                eprintln!("error: no index.html in {}", web.display());
                return ExitCode::FAILURE;
            }
            let listener = match TcpListener::bind(("127.0.0.1", opts.port)) {
                Ok(l) => l,
                Err(e) => {
                    eprintln!("error: cannot listen on 127.0.0.1:{}: {e}", opts.port);
                    return ExitCode::FAILURE;
                }
            };
            let port = listener.local_addr().map(|a| a.port()).unwrap_or(opts.port);
            println!(
                "Goti running at http://127.0.0.1:{port}/ ({} challenges)",
                challenges.len()
            );
            let app = Arc::new(App::new(challenges, web));
            if let Err(e) = gt_server::run(listener, app) {
                eprintln!("error: {e}");
                return ExitCode::FAILURE;
            }
            ExitCode::SUCCESS
        }
        other => {
            eprintln!("error: unknown command {other}\n\n{USAGE}");
            ExitCode::from(2)
        }
    }
}
