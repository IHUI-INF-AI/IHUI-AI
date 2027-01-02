//! The sessions of GitHub Copilot, its app and its command line alike, from the folder where it keeps
//! them on this computer. Nothing is written there.
use crate::util::{ancestry, started};
use smooth_core::agents::{Agent, Maker};
use smooth_core::copilot::{about, Session};
use std::collections::HashMap;
use std::fs::File;
use std::io::{Read, Seek, SeekFrom};
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::{Duration, SystemTime};

/// The folder with a folder for each session.
pub fn root() -> Option<PathBuf> {
    let home = std::env::var_os("COPILOT_HOME").map(PathBuf::from).or_else(|| Some(PathBuf::from(std::env::var_os("USERPROFILE")?).join(".copilot")))?;
    Some(home.join("session-state")).filter(|p| p.is_dir())
}

pub type Stamp = Vec<Option<(u64, SystemTime)>>;
/// Changes whenever something was written to one of these files.
pub fn stamp(files: &[PathBuf]) -> Stamp {
    files.iter().map(|f| moved(f)).collect()
}
fn moved(f: &Path) -> Option<(u64, SystemTime)> {
    // The time in the folder lags behind, only an open file tells the real one.
    let m = File::open(f).ok()?.metadata().ok()?;
    Some((m.len(), m.modified().ok()?))
}

/// Only what has moved in the last days.
const RECENT: Duration = Duration::from_secs(2 * 86400);
/// How much of the end of a list is read at first, and how much if that does not say enough. Lists
/// can have hundreds of megabytes.
const TAIL: [u64; 2] = [256 << 10, 4 << 20];

/// What is known of a list, so that only what was added has to be read.
struct Kept {
    session: Session,
    to: u64,
    /// The program that runs it, and those that started that one.
    within: Vec<u32>,
}

/// The sessions, and the files that tell about them.
pub fn read(root: &Path) -> (Vec<Agent>, Vec<PathBuf>) {
    static KEPT: Mutex<Option<HashMap<PathBuf, Kept>>> = Mutex::new(None);
    let mut kept = KEPT.lock().unwrap_or_else(|e| e.into_inner());
    let kept = kept.get_or_insert_default();
    let (mut agents, mut files) = (vec![], vec![]);
    for dir in std::fs::read_dir(root).into_iter().flatten().flatten().map(|e| e.path()) {
        let file = dir.join("events.jsonl");
        let Some((len, _)) = moved(&file).filter(|(_, at)| at.elapsed().unwrap_or_default() < RECENT) else { continue };
        let Some(k) = follow(&file, len, kept.remove(&file)) else { continue };
        let pid = runner(&dir);
        let within = match pid {
            Some(p) if k.within.first() == Some(&p) => k.within,
            Some(p) => ancestry(p),
            None => vec![],
        };
        let (title, project) = about(&std::fs::read_to_string(dir.join("workspace.yaml")).unwrap_or_default());
        let id = dir.file_name().unwrap_or_default().to_string_lossy().into_owned();
        agents.push(Agent { id, title, project, run: k.session.run().into(), phase: k.session.phase(pid.is_some()), by: Maker::Copilot, within: within.clone() });
        kept.insert(file.clone(), Kept { within, ..k });
        files.push(file);
    }
    kept.retain(|f, _| files.contains(f));
    (agents, files)
}

/// Reads on from where the last look ended.
fn follow(file: &Path, len: u64, was: Option<Kept>) -> Option<Kept> {
    if let Some(mut k) = was.filter(|k| k.to <= len && len - k.to <= TAIL[1]) {
        k.to += lines(file, k.to, len, &mut k.session)?;
        return Some(k);
    }
    let mut last = None;
    for tail in TAIL {
        let from = len.saturating_sub(tail);
        let mut session = Session::new(from > 0);
        let to = from + lines(file, from, len, &mut session)?;
        let done = session.sure();
        last = Some(Kept { session, to, within: vec![] });
        if done {
            break;
        }
    }
    last
}
/// How many bytes the whole lines had. One that is still being written waits for the next look.
fn lines(file: &Path, from: u64, to: u64, s: &mut Session) -> Option<u64> {
    let mut b = vec![];
    if to > from {
        let mut f = File::open(file).ok()?;
        f.seek(SeekFrom::Start(from)).ok()?;
        f.take(to - from).read_to_end(&mut b).ok()?;
    }
    let n = b.iter().rposition(|c| *c == b'\n').map_or(0, |i| i + 1);
    b[..n].split(|c| *c == b'\n').filter_map(|l| std::str::from_utf8(l).ok()).for_each(|l| s.read(l));
    Some(n as u64)
}

/// The process that has the session open. It leaves a file with its number, which stays behind when it
/// crashes; the number may then belong to somebody else, who has started later.
fn runner(dir: &Path) -> Option<u32> {
    std::fs::read_dir(dir).ok()?.flatten().find_map(|e| {
        let pid = e.file_name().to_str()?.strip_prefix("inuse.")?.strip_suffix(".lock")?.parse().ok()?;
        let since = e.metadata().ok()?.modified().ok()?;
        (started(pid)? <= since).then_some(pid)
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use smooth_core::agents::Phase;
    use std::io::Write;

    const START: &str = "{\"type\":\"assistant.turn_start\",\"data\":{},\"id\":\"s\"}\n";
    const END: &str = "{\"type\":\"assistant.turn_end\",\"data\":{},\"id\":\"e\"}\n";

    #[test]
    fn follows_a_session() {
        let root = std::env::temp_dir().join(format!("smooth-copilot-{}", std::process::id()));
        let dir = root.join("one");
        std::fs::create_dir_all(&dir).unwrap();
        std::fs::write(dir.join("workspace.yaml"), "name: Dark theme\nrepository: me/notes\n").unwrap();
        let list = dir.join("events.jsonl");
        let add = |t: &str| File::options().create(true).append(true).open(&list).unwrap().write_all(t.as_bytes()).unwrap();
        let look = || read(&root).0.remove(0);

        add(START);
        assert_eq!(look().phase, Phase::Idle, "nobody runs it");
        // The number of a process that has ended long ago, and ours.
        std::fs::write(dir.join("inuse.4294967292.lock"), "").unwrap();
        assert_eq!(look().phase, Phase::Idle);
        let me = std::process::id();
        std::fs::write(dir.join(format!("inuse.{me}.lock")), "").unwrap();
        let a = look();
        assert_eq!((a.title.as_str(), a.project.as_str(), a.phase, a.within[0]), ("Dark theme", "notes", Phase::Working, me));

        // A line in two parts, and one that is longer than the first look.
        add(&END[..20]);
        assert_eq!(look().phase, Phase::Working);
        add(&END[20..]);
        assert_eq!(look().phase, Phase::Done);
        add(START);
        add(&format!("{{\"type\":\"tool.execution_complete\",\"data\":{{\"result\":\"{}\"}}}}\n", "x".repeat(TAIL[0] as usize)));
        let k = follow(&list, moved(&list).unwrap().0, None).unwrap();
        assert!(k.session.sure() && k.session.phase(true) == Phase::Working);
        let _ = std::fs::remove_dir_all(root);
    }
}
