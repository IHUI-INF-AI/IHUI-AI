//! The threads of T3 Code, from the database it keeps on this computer, and the limits it knows. Nothing is written there.
use crate::sqlite::Db;
use crate::util::{read as text, reg_text, system, utf16};
use smooth_core::agents::Row;
use std::ffi::CStr;
use std::fs::File;
use std::io::Read;
use std::os::windows::process::CommandExt;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::sync::mpsc::channel;
use std::sync::Mutex;
use std::time::{Duration, Instant, SystemTime};
use windows::Win32::System::Registry::HKEY_CURRENT_USER;
use windows::Win32::System::Threading::CREATE_NO_WINDOW;

/// The folder of T3 Code.
pub fn root() -> Option<PathBuf> {
    std::env::var_os("T3CODE_HOME").map(PathBuf::from).or_else(|| Some(PathBuf::from(std::env::var_os("USERPROFILE")?).join(".t3")))
}
fn database(root: &Path) -> PathBuf {
    root.join(r"userdata\statev2.sqlite")
}

/// Changes whenever something was written, and costs next to nothing to ask for. `None` when T3 Code has
/// not been used on this computer.
pub fn stamp(root: &Path) -> Option<(u64, SystemTime)> {
    let db = database(root);
    // New entries go to a second file first, which is not there while the program is closed. The time
    // in the folder lags behind, only an open file tells the real one.
    let m = File::open(db.with_extension("sqlite-wal")).or_else(|_| File::open(&db)).ok()?.metadata().ok()?;
    Some((m.len(), m.modified().ok()?))
}

/// Only what has moved in the last days, and of a conversation nothing but its title. A message that was called off before
/// its turn leaves a run that never began, which says nothing about the one before it.
const THREADS: &CStr = c"
SELECT t.thread_id, t.title,
  (SELECT p.title FROM projection_projects p WHERE p.project_id = t.project_id),
  CASE json_extract(t.payload_json, '$.lineage.relationshipToParent')
    WHEN 'subagent' THEN json_extract(t.payload_json, '$.lineage.parentThreadId') END,
  r.run_id, r.status,
  EXISTS (SELECT 1 FROM orchestration_v2_projection_runs q WHERE q.thread_id = t.thread_id AND q.status = 'queued'),
  (SELECT q.kind FROM orchestration_v2_projection_runtime_requests q
    WHERE q.thread_id = t.thread_id AND q.status = 'pending' ORDER BY q.created_at DESC LIMIT 1),
  (SELECT json_extract(p.payload_json, '$.pendingBackgroundTasks') FROM orchestration_v2_projection_provider_threads p
    WHERE p.provider_thread_id = t.active_provider_thread_id)
FROM orchestration_v2_projection_threads t
LEFT JOIN orchestration_v2_projection_runs r ON r.run_id = (
  SELECT l.run_id FROM orchestration_v2_projection_runs l
  WHERE l.thread_id = t.thread_id AND l.status <> 'queued'
    AND NOT (l.status = 'cancelled' AND json_extract(l.payload_json, '$.startedAt') IS NULL) ORDER BY l.ordinal DESC LIMIT 1)
WHERE t.updated_at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-' || ?1 || ' days')
  AND t.archived_at IS NULL AND t.deleted_at IS NULL";

/// `None` when there is no such database, or one of a version this does not understand.
pub fn read(root: &Path) -> Option<Vec<Row>> {
    let rows = Db::open(&database(root))?.rows(THREADS, 2)?;
    let row = |v: Vec<String>| {
        let [id, title, project, parent, run, status, queued, request, background] = <[String; 9]>::try_from(v).ok()?;
        Some(Row { id, title, project, parent, run, status, queued: queued == "1", request, background })
    };
    rows.into_iter().map(row).collect()
}

/// The address that shows a thread in T3 Code.
pub fn link(root: &Path, thread: &str) -> Option<String> {
    let env = text(root.join(r"userdata\environment-id"))?;
    let e = smooth_core::search::encode;
    Some(format!("t3code://threads/{}/{}", e(env.trim()), e(thread)))
}

/// The files in which T3 Code keeps the state of its providers, one for each. `None` when it has not been used on this
/// computer. Takes a moment when it works in WSL. While nobody wants to see them, nothing is read.
pub fn limits(wanted: bool) -> Option<Vec<String>> {
    let root = root()?;
    let settings = root.join(r"userdata\desktop-settings.json");
    if !wanted {
        return (settings.exists() || root.join("caches").exists()).then(Vec::new);
    }
    let wsl = text(settings).and_then(|t| smooth_core::agents::wsl(&t));
    let here = if wsl.as_ref().is_some_and(|w| w.only) { None } else { files(&root.join("caches")) };
    let there = wsl.map(|w| in_wsl(w.distro));
    (here.is_some() || there.is_some()).then(|| here.into_iter().chain(there).flatten().collect())
}
fn files(dir: &Path) -> Option<Vec<String>> {
    let mut v: Vec<_> = std::fs::read_dir(dir).ok()?.flatten().map(|e| e.path()).filter(|p| p.extension().is_some_and(|e| e == "json")).collect();
    v.sort();
    Some(v.iter().filter_map(text).collect())
}

/// Each file with a zero after it.
const CACHES: &str = r#"for f in "${T3CODE_HOME:-$HOME/.t3}"/caches/*.json; do cat "$f"; printf '\0'; done"#;
/// What was read there, and when it was last tried.
struct Kept {
    distro: String,
    files: Vec<String>,
    at: Instant,
}
/// Asked at most every five minutes, as it starts two programs.
fn in_wsl(distro: Option<String>) -> Vec<String> {
    static KEPT: Mutex<Option<Kept>> = Mutex::new(None);
    let Some(distro) = distro.or_else(usual) else { return vec![] };
    let mut kept = KEPT.lock().unwrap();
    let mut files = match kept.take().filter(|k| k.distro == distro) {
        Some(k) if k.at.elapsed() < Duration::from_secs(290) => return kept.insert(k).files.clone(),
        Some(k) => k.files,
        None => vec![],
    };
    // To look into a distribution starts it. While it is off nothing changes there either.
    let runs = ask(&["--list", "--running", "--quiet"]).is_some_and(|b| utf16(&b).lines().any(|l| l.trim().eq_ignore_ascii_case(&distro)));
    if let Some(b) = runs.then(|| ask(&["-d", &distro, "--exec", "sh", "-c", CACHES])).flatten() {
        files = String::from_utf8_lossy(&b).split('\0').filter(|t| !t.is_empty()).map(String::from).collect();
    }
    kept.insert(Kept { distro, files, at: Instant::now() }).files.clone()
}
/// The distribution Windows takes when nobody says which.
fn usual() -> Option<String> {
    const LXSS: &str = r"Software\Microsoft\Windows\CurrentVersion\Lxss";
    let id = reg_text(HKEY_CURRENT_USER, LXSS, "DefaultDistribution")?;
    reg_text(HKEY_CURRENT_USER, &format!(r"{LXSS}\{id}"), "DistributionName")
}
/// What `wsl.exe` answers, if it does so in time, not at too great length, and all went well.
fn ask(args: &[&str]) -> Option<Vec<u8>> {
    const MOST: u64 = 8 << 20;
    // With that variable its own words would not be UTF-16.
    let mut c = Command::new(system("wsl.exe"));
    c.args(args).env_remove("WSL_UTF8").stdin(Stdio::null()).stdout(Stdio::piped()).stderr(Stdio::null());
    let mut p = c.creation_flags(CREATE_NO_WINDOW.0).spawn().ok()?;
    let out = p.stdout.take()?;
    let (tx, rx) = channel();
    std::thread::spawn(move || {
        let mut b = vec![];
        let whole = out.take(MOST).read_to_end(&mut b).is_ok_and(|n| (n as u64) < MOST);
        let _ = tx.send(whole.then_some(b));
    });
    let b = rx.recv_timeout(Duration::from_secs(10)).ok().flatten();
    if b.is_none() {
        let _ = p.kill();
    }
    p.wait().ok()?.success().then_some(b?)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn a_thread_goes_on_although_later_messages_were_called_off() {
        const BEGAN: &str = r#"{"startedAt":"T1"}"#;
        const NEVER: &str = r#"{"startedAt":null}"#;
        // Its runs in their order, and the one that counts.
        type Thread = (&'static str, &'static [(&'static str, &'static str)], &'static str);
        let threads: [Thread; 4] = [
            ("called off", &[("completed", BEGAN), ("running", BEGAN), ("cancelled", NEVER), ("cancelled", NEVER)], "running"),
            ("next one", &[("running", BEGAN), ("queued", NEVER)], "running"),
            // T3 Code was closed while it worked. That is not the end of the run before.
            ("cut short", &[("completed", BEGAN), ("cancelled", BEGAN)], "cancelled"),
            ("nothing yet", &[("cancelled", NEVER)], ""),
        ];
        let all: Vec<_> = threads.iter().map(|(id, ..)| format!("('{id}', '{id}', 'p', '{{}}', '', '9999', NULL, NULL)")).collect();
        let run = |id: &str, n: usize, (status, payload): &(&str, &str)| format!("('{id} {n}', '{id}', {n}, '{status}', '{payload}')");
        let runs: Vec<_> = threads.iter().flat_map(|(id, of, _)| of.iter().enumerate().map(move |(n, r)| run(id, n, r))).collect();
        let sql = format!(
            "WITH orchestration_v2_projection_threads(thread_id, title, project_id, payload_json, active_provider_thread_id, updated_at, archived_at, deleted_at) AS (VALUES {}),
             orchestration_v2_projection_runs(run_id, thread_id, ordinal, status, payload_json) AS (VALUES {}),
             projection_projects(project_id, title) AS (VALUES ('p', 'smooth')),
             orchestration_v2_projection_runtime_requests(thread_id, kind, status, created_at) AS (VALUES ('', '', '', '')),
             orchestration_v2_projection_provider_threads(provider_thread_id, payload_json) AS (VALUES ('-', '{{}}')) {}",
            all.join(","),
            runs.join(","),
            THREADS.to_str().unwrap()
        );
        let rows = Db::open(Path::new(":memory:")).unwrap().rows(&std::ffi::CString::new(sql).unwrap(), 2).unwrap();
        assert_eq!(rows.len(), threads.len());
        for (id, _, status) in threads {
            assert_eq!(rows.iter().find(|r| r[0] == id).unwrap()[5], status, "{id}");
        }
    }
    #[test]
    #[ignore = "needs T3 Code in WSL, and that it runs"]
    fn limits_come_out_of_wsl() {
        for v in [in_wsl(None), limits(true).unwrap()] {
            assert!(v.iter().any(|t| smooth_core::usage::t3(t).is_some()), "{} files", v.len());
        }
    }
}
