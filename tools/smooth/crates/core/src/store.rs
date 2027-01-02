//! Things the user keeps: to-dos, own events, screen time. Plain JSON files, written atomically.
use crate::date::Date;
use serde::{de::DeserializeOwned, Deserialize, Serialize};
use serde_json::Value;
use std::collections::BTreeMap;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering::Relaxed};
use std::sync::mpsc::{channel, SendError, Sender};
use std::sync::{Mutex, OnceLock};
use std::time::Duration;

/// Files whose original contents could not yet be kept aside.
static UNREAD: Mutex<Vec<PathBuf>> = Mutex::new(vec![]);

/// Turns what is in a file into what is written there, or back.
pub type Open = fn(Vec<u8>) -> std::io::Result<Vec<u8>>;
pub type Seal = fn(Vec<u8>) -> Vec<u8>;

/// The text of a file, or `None` if there is no such file. What the program cannot read it would
/// replace with the next save, so a file that is busy is tried again, and one that is not proper
/// text is copied to `.bad` first.
pub fn read(path: &Path) -> Option<String> {
    read_with(path, Ok)
}
/// The text in what a file holds, if it is proper text: UTF-8 with or without its mark, or what Notepad calls Unicode.
pub fn text(bytes: &[u8]) -> Option<String> {
    decode(bytes).ok()
}
/// `Err`: not proper text, read as well as it can be.
fn decode(b: &[u8]) -> Result<String, String> {
    if let Some(b) = b.strip_prefix(&[0xff, 0xfe]) {
        let (pairs, tail) = b.as_chunks::<2>();
        let units: Vec<_> = pairs.iter().map(|c| u16::from_le_bytes(*c)).collect();
        return match String::from_utf16(&units) {
            Ok(t) if tail.is_empty() => Ok(t),
            Ok(t) => Err(t),
            Err(_) => Err(String::from_utf16_lossy(&units)),
        };
    }
    let b = b.strip_prefix(&[0xef, 0xbb, 0xbf]).unwrap_or(b);
    std::str::from_utf8(b).map(String::from).map_err(|_| String::from_utf8_lossy(b).into_owned())
}
fn read_with(path: &Path, open: Open) -> Option<String> {
    for wait in [0, 50, 150, 400, 900] {
        std::thread::sleep(Duration::from_millis(wait));
        match std::fs::read(path).and_then(open) {
            Ok(b) => {
                // Keep the original before any lossy recovery.
                return Some(decode(&b).unwrap_or_else(|t| {
                    let _ = keep_bad(path, true);
                    t
                }));
            }
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => return None,
            Err(_) => {}
        }
    }
    // Whoever holds it from being read mostly holds it from being moved as well. Then that is left for the next save.
    let _ = keep_bad(path, false);
    None
}

/// Puts a file aside as `.bad`, with the time of now: it would keep its old one, and how long ago this happened matters.
fn keep_bad(path: &Path, copy: bool) -> std::io::Result<()> {
    let mut unread = UNREAD.lock().unwrap();
    let kept = keep_bad_now(path, copy);
    if kept.is_ok() {
        unread.retain(|p| p != path);
    } else if !unread.iter().any(|p| p == path) {
        // A readable file can also have a blocked backup. Do not lose it on the next save.
        unread.push(path.into());
    }
    kept
}
fn keep_bad_now(path: &Path, copy: bool) -> std::io::Result<()> {
    let bad = path.with_extension("bad");
    if copy {
        std::fs::copy(path, &bad)?;
    } else {
        std::fs::rename(path, &bad)?;
    }
    let _ = std::fs::File::options().write(true).open(&bad).and_then(|f| f.set_modified(std::time::SystemTime::now()));
    Ok(())
}

/// Reads a file, or gives the default. A file that makes no sense is kept as `.bad`, also when most of it does:
/// of a list only the entries are left out that nobody can read.
pub fn load<T: DeserializeOwned + Default>(path: &Path) -> T {
    load_with(path, Ok)
}
pub fn load_with<T: DeserializeOwned + Default>(path: &Path, open: Open) -> T {
    let Some(text) = read_with(path, open) else { return T::default() };
    if let Ok(all) = serde_json::from_str(&text) {
        return all;
    }
    let rest = serde_json::from_str(&text).ok().and_then(sound);
    let _ = keep_bad(path, rest.is_some());
    rest.unwrap_or_default()
}
/// What there is without the entries that do not fit, in the list itself or in the lists of an object.
fn sound<T: DeserializeOwned>(mut all: Value) -> Option<T> {
    let fits = |v: Value| serde_json::from_value::<T>(v).is_ok();
    match &mut all {
        Value::Array(list) => list.retain(|x| fits(Value::Array(vec![x.clone()]))),
        Value::Object(o) => {
            // Each entry is tried alone, next to what is no list.
            let mut rest = o.clone();
            rest.values_mut().filter_map(Value::as_array_mut).for_each(Vec::clear);
            for (key, list) in o.iter_mut().filter_map(|(k, v)| Some((k, v.as_array_mut()?))) {
                list.retain(|x| {
                    let mut one = rest.clone();
                    one.insert(key.clone(), Value::Array(vec![x.clone()]));
                    fits(Value::Object(one))
                });
            }
        }
        _ => {}
    }
    serde_json::from_value(all).ok()
}

pub fn save<T: Serialize>(path: &Path, value: &T) -> std::io::Result<()> {
    write_atomic(path, serde_json::to_string_pretty(value)?.as_bytes())
}

pub fn write_atomic(path: &Path, bytes: &[u8]) -> std::io::Result<()> {
    if let Some(dir) = path.parent() {
        std::fs::create_dir_all(dir)?;
    }
    // Every writer has a file of its own: several status lines may run at once.
    static NEXT: AtomicU64 = AtomicU64::new(0);
    let mut name = path.file_name().unwrap_or_default().to_os_string();
    name.push(format!(".{}.{}.tmp", std::process::id(), NEXT.fetch_add(1, Relaxed)));
    let tmp = path.with_file_name(name);
    let done = write_beside(path, &tmp, bytes);
    if done.is_err() {
        let _ = std::fs::remove_file(&tmp);
    }
    done
}
fn write_beside(path: &Path, tmp: &Path, bytes: &[u8]) -> std::io::Result<()> {
    let mut f = std::fs::File::create(tmp)?;
    f.write_all(bytes)?;
    // Or a power cut could leave the new name with nothing behind it.
    f.sync_all()?;
    drop(f);
    let mut unread = UNREAD.lock().unwrap();
    if unread.iter().any(|p| p == path) {
        match keep_bad_now(path, false) {
            Err(e) if e.kind() != std::io::ErrorKind::NotFound => return Err(e),
            _ => unread.retain(|p| p != path),
        }
    }
    drop(unread);
    std::fs::rename(tmp, path)
}
/// What is left in our folder of writing that was cut short. Nobody writes for an hour.
pub fn tidy(dir: &Path) {
    for e in std::fs::read_dir(dir).into_iter().flatten().flatten() {
        let old = || e.metadata().ok()?.modified().ok()?.elapsed().ok();
        if e.path().extension().is_some_and(|x| x == "tmp") && old().is_some_and(|d| d.as_secs() > 3600) {
            let _ = std::fs::remove_file(e.path());
        }
    }
}

/// The writer of this program, for `finish_writing`.
static WRITER: OnceLock<Sender<Job>> = OnceLock::new();

/// Writes files one after the other on a thread of its own, so that nothing on the screen waits for the disk.
pub struct Writer(Sender<Job>);
enum Job {
    Write(PathBuf, Vec<u8>, Seal),
    /// Says when everything before it is done.
    Done(Sender<()>),
}
impl Writer {
    /// `failed` hears, on that thread, which file could not be written.
    pub fn new(failed: impl Fn(&Path) + Send + 'static) -> Writer {
        let (to, jobs) = channel();
        // Without the thread `write` does it by itself.
        let _ = std::thread::Builder::new().name("writer".into()).spawn(move || {
            for job in jobs {
                match job {
                    Job::Write(path, bytes, seal) => {
                        if write_atomic(&path, &seal(bytes)).is_err() {
                            failed(&path);
                        }
                    }
                    Job::Done(to) => drop(to.send(())),
                }
            }
        });
        let _ = WRITER.set(to.clone());
        Writer(to)
    }
    /// An error here is one of the disk too: there was no thread to leave it to.
    pub fn write(&self, path: PathBuf, bytes: Vec<u8>, seal: Seal) -> std::io::Result<()> {
        match self.0.send(Job::Write(path, bytes, seal)) {
            Err(SendError(Job::Write(path, bytes, seal))) => write_atomic(&path, &seal(bytes)),
            _ => Ok(()),
        }
    }
    pub fn save<T: Serialize>(&self, path: PathBuf, value: &T) -> std::io::Result<()> {
        self.write(path, serde_json::to_vec_pretty(value)?, |b| b)
    }
    /// Wait until everything is written. For the end of the program.
    pub fn finish(&self) {
        finish(&self.0);
    }
}
impl Drop for Writer {
    fn drop(&mut self) {
        self.finish();
    }
}
fn finish(writer: &Sender<Job>) {
    let (to, done) = channel();
    if writer.send(Job::Done(to)).is_ok() {
        // A disk that sleeps needs a few seconds. One that is gone is no reason to stay forever.
        let _ = done.recv_timeout(Duration::from_secs(10));
    }
}
/// The same for a program that ends where it stands: also after a panic nothing that was to be written is lost.
pub fn finish_writing() {
    if let Some(w) = WRITER.get() {
        finish(w);
    }
}

/// A timer that outlives a restart of the program.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct KeptTimer {
    pub total: i64,
    /// Milliseconds that were left when it was written down.
    pub left: i64,
    /// That moment, in seconds since 1970.
    pub at: i64,
    pub paused: bool,
    pub focus: bool,
}
impl KeptTimer {
    /// Milliseconds left now, if it still runs, or passed for one that counts up.
    pub fn now(&self, utc: i64) -> Option<i64> {
        let gone = if self.paused { 0 } else { (utc - self.at).max(0) * 1000 };
        if self.total == 0 && self.at > 0 {
            return Some(self.left + gone);
        }
        Some(self.left - gone).filter(|l| self.total > 0 && *l > 0)
    }
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Todo {
    pub text: String,
    #[serde(default)]
    pub done: bool,
    pub day: Date,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct OwnEvent {
    pub title: String,
    pub start: i64,
    /// `None` for legacy entries saved before this field existed (midnight meant all-day).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub all_day: Option<bool>,
}
impl OwnEvent {
    pub fn is_all_day(&self) -> bool {
        self.all_day.unwrap_or_else(|| crate::date::minutes(self.start) == 0)
    }
}

#[derive(Clone, Debug, Default, Serialize, Deserialize)]
pub struct ScreenTime {
    /// Day → app → seconds.
    pub days: BTreeMap<String, BTreeMap<String, i64>>,
}

impl ScreenTime {
    pub fn add(&mut self, day: Date, app: &str, secs: i64) {
        *self.days.entry(day.key()).or_default().entry(app.to_string()).or_default() += secs;
        let oldest = day.add(-60).key();
        self.days.retain(|k, _| *k >= oldest);
    }
    pub fn total(&self, day: Date) -> i64 {
        self.days.get(&day.key()).map_or(0, |d| d.values().sum())
    }
    /// All apps, those of the last day first, and of each day the most used.
    pub fn lately(&self) -> impl Iterator<Item = &str> {
        self.days.values().rev().flat_map(|day| {
            let mut v: Vec<_> = day.iter().collect();
            v.sort_by_key(|a| std::cmp::Reverse(a.1));
            v.into_iter().map(|a| a.0.as_str())
        })
    }
    pub fn top(&self, day: Date, n: usize) -> Vec<(String, i64)> {
        let mut v: Vec<_> = self.days.get(&day.key()).into_iter().flatten().map(|(a, s)| (a.clone(), *s)).collect();
        v.sort_by(|a, b| b.1.cmp(&a.1).then(a.0.cmp(&b.0)));
        v.truncate(n);
        v
    }
}

/// What Claude Code told, by account; the usual one has no name and comes first.
pub fn claude_files(dir: &Path) -> Vec<(String, std::path::PathBuf)> {
    let account = |p: &Path| Some(p.file_name()?.to_str()?.strip_prefix("claude")?.strip_suffix(".json")?.to_string()).filter(|n| n.is_empty() || n.len() > 1 && n.starts_with('-'));
    let files = std::fs::read_dir(dir).into_iter().flatten().flatten().map(|e| e.path());
    let mut v: Vec<_> = files.filter_map(|p| Some((account(&p)?.trim_start_matches('-').to_string(), p))).collect();
    v.sort();
    v
}

/// Smooth is removed and the settings stay: what nobody would miss goes, copies of what is elsewhere and notes of the program to itself.
pub fn forget(dir: &Path) {
    for f in ["crash.txt", "update.json", "timer.json"].map(|f| dir.join(f)).into_iter().chain(claude_files(dir).into_iter().map(|f| f.1)) {
        let _ = std::fs::remove_file(f);
    }
    let _ = std::fs::remove_dir_all(dir.join("calendars"));
    // Only goes if nothing is left in it.
    let _ = std::fs::remove_dir(dir);
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn the_last_of_many_writes_stays() {
        let dir = std::env::temp_dir().join(format!("smooth-writer-{}", std::process::id()));
        let (to, failed) = channel();
        let w = Writer::new(move |p| to.send(p.to_path_buf()).unwrap());
        for n in 0..20 {
            w.save(dir.join("a.json"), &n).unwrap();
        }
        w.write(dir.join("b.txt"), b"b".to_vec(), |b| [&b[..], b"!"].concat()).unwrap();
        w.finish();
        assert_eq!(load::<i32>(&dir.join("a.json")), 19);
        assert_eq!(read(&dir.join("b.txt")).as_deref(), Some("b!"));
        assert!(failed.try_recv().is_err());
        // A file cannot be the folder of another.
        let bad = dir.join("b.txt").join("c.json");
        w.save(bad.clone(), &1).unwrap();
        w.finish();
        assert_eq!(failed.try_recv(), Ok(bad));
        // Going away waits too.
        w.save(dir.join("a.json"), &7).unwrap();
        drop(w);
        assert_eq!(load::<i32>(&dir.join("a.json")), 7);
        let _ = std::fs::remove_dir_all(&dir);
    }
    #[test]
    fn what_nobody_can_open_is_put_aside() {
        let file = std::env::temp_dir().join(format!("smooth-sealed-{}.json", std::process::id()));
        std::fs::write(&file, "[1]").unwrap();
        assert_eq!(load_with::<Vec<i32>>(&file, |b| Ok([&b[..], b" "].concat())), [1]);
        assert_eq!(load_with::<Vec<i32>>(&file, |_| Err(std::io::ErrorKind::InvalidData.into())), Vec::<i32>::new());
        let bad = file.with_extension("bad");
        assert_eq!((std::fs::read(&bad).unwrap(), file.exists()), (b"[1]".to_vec(), false));
        let _ = std::fs::remove_file(bad);
    }
    #[test]
    fn a_timer_goes_on() {
        let t = KeptTimer { total: 600, left: 90_000, at: 1000, paused: false, focus: true };
        assert_eq!((t.now(1002), t.now(990), t.now(1090)), (Some(88_000), Some(90_000), None));
        assert_eq!(KeptTimer { paused: true, ..t }.now(5000), Some(90_000));
        assert_eq!(KeptTimer::default().now(0), None);
        assert_eq!(KeptTimer { total: 0, ..t }.now(1002), Some(92_000), "a stopwatch has gone on");
    }
    #[test]
    fn forgets_only_what_is_not_the_users() {
        let dir = std::env::temp_dir().join(format!("smooth-forget-{}", std::process::id()));
        std::fs::create_dir_all(dir.join("calendars")).unwrap();
        for f in ["claude.json", "claude-work.json", "crash.txt", "update.json", "calendars/a.ics", "config.toml", "todos.json"] {
            std::fs::write(dir.join(f), "x").unwrap();
        }
        forget(&dir);
        let mut left: Vec<_> = std::fs::read_dir(&dir).unwrap().flatten().map(|e| e.file_name().into_string().unwrap()).collect();
        left.sort();
        assert_eq!(left, ["config.toml", "todos.json"]);
        left.iter().for_each(|f| std::fs::remove_file(dir.join(f)).unwrap());
        forget(&dir);
        assert!(!dir.exists(), "an empty folder is of no use to anyone");
    }
    #[test]
    fn finds_what_each_account_of_claude_told() {
        let dir = std::env::temp_dir().join(format!("smooth-claude-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        for f in ["claude-work.json", "claude.json", "claude-2.json", "claude-line.txt", "claude-work.tmp", "claudette.json", "claude-.json"] {
            std::fs::write(dir.join(f), "x").unwrap();
        }
        assert_eq!(claude_files(&dir).into_iter().map(|f| f.0).collect::<Vec<_>>(), ["", "2", "work"]);
        std::fs::remove_dir_all(&dir).unwrap();
        assert!(claude_files(&dir).is_empty());
    }
    #[test]
    fn broken_file_is_kept() {
        let p = std::env::temp_dir().join(format!("smooth-test-{}.json", std::process::id()));
        std::fs::write(&p, "{oops").unwrap();
        let v: Vec<Todo> = load(&p);
        assert!(v.is_empty() && p.with_extension("bad").exists());
        save(&p, &vec![Todo { text: "x".into(), done: true, day: Date::new(2026, 1, 2) }]).unwrap();
        assert_eq!(load::<Vec<Todo>>(&p).len(), 1);
        let _ = std::fs::remove_file(&p);
        let _ = std::fs::remove_file(p.with_extension("bad"));
    }
    #[test]
    #[cfg(windows)]
    fn a_busy_file_is_not_replaced() {
        use std::os::windows::fs::OpenOptionsExt;
        let p = std::env::temp_dir().join(format!("smooth-busy-{}.json", std::process::id()));
        let bad = p.with_extension("bad");
        std::fs::write(&p, "[1,2,3]").unwrap();
        // As a backup or a virus scanner may hold it: nobody else can read it or move it.
        let held = std::fs::OpenOptions::new().read(true).share_mode(0).open(&p).unwrap();
        assert!(load::<Vec<i32>>(&p).is_empty());
        assert!(save(&p, &vec![4]).is_err() && !bad.exists());
        drop(held);
        save(&p, &vec![4]).unwrap();
        assert_eq!((std::fs::read_to_string(&bad).unwrap().as_str(), load::<Vec<i32>>(&p)), ("[1,2,3]", vec![4]));
        // Only once: from here on it is our own.
        save(&p, &vec![5]).unwrap();
        assert_eq!(std::fs::read_to_string(&bad).unwrap(), "[1,2,3]");
        let _ = (std::fs::remove_file(&p), std::fs::remove_file(&bad));
    }
    #[test]
    fn one_bad_entry_does_not_cost_the_list() {
        let p = std::env::temp_dir().join(format!("smooth-entry-{}.json", std::process::id()));
        let bad = p.with_extension("bad");
        let day = r#"{"y":2026,"m":12,"d":24}"#;
        std::fs::write(&p, format!(r#"[{{"text":"a","done":true,"day":{day}}},{{"text":"no day"}},{{"text":"b","day":{day}}},7]"#)).unwrap();
        let long_ago = std::time::SystemTime::now() - std::time::Duration::from_secs(90 * 86400);
        std::fs::File::options().write(true).open(&p).unwrap().set_modified(long_ago).unwrap();
        let v: Vec<Todo> = load(&p);
        assert_eq!(v.iter().map(|t| (t.text.as_str(), t.done)).collect::<Vec<_>>(), [("a", true), ("b", false)]);
        assert!(p.exists() && bad.exists(), "what was left out is still somewhere");
        assert!(bad.metadata().unwrap().modified().unwrap() > long_ago + std::time::Duration::from_secs(86400), "it was put there now");
        std::fs::write(&p, r##"{"items":[{"id":1,"at":5,"pinned":true,"kind":{"Text":"a"}},{"id":2,"at":6,"pinned":false},{"id":3,"kind":{"Text":"c"}}]}"##).unwrap();
        let s: crate::stash::Stash = load(&p);
        assert_eq!(s.items.iter().map(|i| (i.id, i.pinned)).collect::<Vec<_>>(), [(1, true), (3, false)]);
        let _ = std::fs::remove_file(&p);
        let _ = std::fs::remove_file(&bad);
    }
    #[test]
    fn many_may_write_the_same_file() {
        let dir = std::env::temp_dir().join(format!("smooth-atomic-{}", std::process::id()));
        std::fs::create_dir_all(dir.join("folder")).unwrap();
        let p = dir.join("claude.json");
        let all: Vec<Vec<u8>> = (0..8).map(|i| vec![b'a' + i; 1 << 20]).collect();
        let start = std::sync::Barrier::new(all.len());
        std::thread::scope(|s| {
            for bytes in &all {
                s.spawn(|| {
                    start.wait();
                    // Windows may refuse one that comes at the very same moment, but never mixes two.
                    let _ = write_atomic(&p, bytes);
                });
            }
        });
        assert!(all.contains(&std::fs::read(&p).unwrap()));
        // A folder is in the way of the last step.
        assert!(write_atomic(&dir.join("folder"), b"x").is_err());
        assert_eq!(std::fs::read_dir(&dir).unwrap().count(), 2, "nothing is left behind");
        for (f, hours) in [("a.json.1.0.tmp", 2), ("b.json.2.0.tmp", 0)] {
            let f = std::fs::File::create(dir.join(f)).unwrap();
            f.set_modified(std::time::SystemTime::now() - std::time::Duration::from_secs(hours * 3600)).unwrap();
        }
        tidy(&dir);
        assert!(!dir.join("a.json.1.0.tmp").exists() && dir.join("b.json.2.0.tmp").exists() && p.exists());
        std::fs::remove_dir_all(&dir).unwrap();
    }
    #[test]
    fn reads_what_editors_write() {
        let p = std::env::temp_dir().join(format!("smooth-read-{}.txt", std::process::id()));
        let bad = p.with_extension("bad");
        assert_eq!(read(&p), None);
        for (bytes, text, kept) in [(&b"\xef\xbb\xbf\xc5\xbb"[..], "Ż", false), (b"\xff\xfe\x7b\x01a\0", "Ża", false), (b"a = \xaf", "a = \u{fffd}", true)] {
            std::fs::write(&p, bytes).unwrap();
            assert_eq!((read(&p).as_deref(), bad.exists()), (Some(text), kept));
        }
        let _ = std::fs::remove_file(&p);
        let _ = std::fs::remove_file(&bad);
    }
    fn utf16(units: &[u16]) -> Vec<u8> {
        let mut bytes = vec![0xff, 0xfe];
        bytes.extend(units.iter().flat_map(|u| u.to_le_bytes()));
        bytes
    }
    #[test]
    fn text_is_text_however_it_was_saved() {
        let unicode = |s: &str| utf16(&s.encode_utf16().collect::<Vec<_>>());
        assert_eq!(text(b"name = 'Zo\xc3\xab'").as_deref(), Some("name = 'Zoë'"));
        assert_eq!(text(b"\xef\xbb\xbfname = 'Zo\xc3\xab'").as_deref(), Some("name = 'Zoë'"));
        // The `>` of Windows PowerShell writes this.
        assert_eq!(text(&unicode("name = 'Zoë'")).as_deref(), Some("name = 'Zoë'"));
        // The ANSI of Windows with a letter of its own, and half a letter.
        assert_eq!(text(b"name = 'Zo\xeb'"), None);
        assert_eq!(text(&[unicode("a"), vec![b'b']].concat()), None);
        assert_eq!(text(b""), Some(String::new()));
    }
    #[test]
    fn odd_utf16_byte_is_kept_before_the_next_save() {
        let p = std::env::temp_dir().join(format!("smooth-odd-utf16-{}.json", std::process::id()));
        let bad = p.with_extension("bad");
        let mut bytes = utf16(&"[1,2]".encode_utf16().collect::<Vec<_>>());
        bytes.push(0xff);
        std::fs::write(&p, &bytes).unwrap();
        assert_eq!(load::<Vec<i32>>(&p), [1, 2]);
        save(&p, &vec![3]).unwrap();
        assert_eq!(std::fs::read(&bad).unwrap(), bytes);
        std::fs::remove_file(p).unwrap();
        std::fs::remove_file(bad).unwrap();
    }
    #[test]
    fn unpaired_utf16_surrogate_is_kept_before_the_next_save() {
        let p = std::env::temp_dir().join(format!("smooth-surrogate-utf16-{}.json", std::process::id()));
        let bad = p.with_extension("bad");
        let bytes = utf16(&[b'[' as u16, b'"' as u16, 0xd800, b'"' as u16, b']' as u16]);
        std::fs::write(&p, &bytes).unwrap();
        assert_eq!(load::<Vec<String>>(&p), ["\u{fffd}"]);
        save(&p, &vec!["kept"]).unwrap();
        assert_eq!(std::fs::read(&bad).unwrap(), bytes);
        std::fs::remove_file(p).unwrap();
        std::fs::remove_file(bad).unwrap();
    }
    fn blocked_backup(name: &str, bytes: &[u8], recovered: &[String]) {
        let dir = std::env::temp_dir().join(format!("smooth-blocked-backup-{name}-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let p = dir.join("todos.json");
        let bad = p.with_extension("bad");
        // The original is readable and writable, but the backup cannot be created.
        std::fs::create_dir(&bad).unwrap();
        std::fs::write(&p, bytes).unwrap();
        assert_eq!(load::<Vec<String>>(&p), recovered);
        let result = save(&p, &vec!["new"]);
        let after = std::fs::read(&p).unwrap();
        std::fs::remove_dir(&bad).unwrap();
        if result.is_err() {
            save(&p, &vec!["new"]).unwrap();
            assert_eq!(std::fs::read(&bad).unwrap(), bytes, "the deferred backup keeps the original");
            assert_eq!(load::<Vec<String>>(&p), ["new"]);
            save(&p, &vec!["newer"]).unwrap();
            assert_eq!(std::fs::read(&bad).unwrap(), bytes, "only the damaged original is kept");
        }
        std::fs::remove_dir_all(&dir).unwrap();
        assert!(result.is_err(), "do not replace a damaged file until its backup succeeds");
        assert_eq!(after, bytes, "the original survives the failed save");
    }
    #[test]
    fn a_blocked_backup_preserves_invalid_json() {
        blocked_backup("invalid", b"{oops", &[]);
    }
    #[test]
    fn a_blocked_backup_preserves_partially_recovered_json() {
        blocked_backup("partial", br#"["keep",7]"#, &["keep".into()]);
    }
    #[test]
    fn a_blocked_backup_preserves_lossy_utf8() {
        blocked_backup("utf8", b"[\"\xff\"]", &["\u{fffd}".into()]);
    }
    #[test]
    fn a_blocked_backup_preserves_lossy_utf16() {
        let mut bytes = utf16(&"[\"keep\"]".encode_utf16().collect::<Vec<_>>());
        bytes.push(0xff);
        blocked_backup("utf16", &bytes, &["keep".into()]);
    }
    #[test]
    fn screen_time() {
        let mut s = ScreenTime::default();
        let d = Date::new(2026, 12, 24);
        s.add(d.add(-100), "Old", 5);
        s.add(d, "Edge", 60);
        s.add(d, "Notepad", 90);
        s.add(d, "Edge", 60);
        assert_eq!((s.total(d), s.top(d, 1)), (210, vec![("Edge".into(), 120)]));
        assert_eq!(s.days.len(), 1);
    }
    #[test]
    fn own_event_distinguishes_legacy_and_explicit_midnight() {
        let d = Date::new(2026, 12, 24);
        let legacy_midnight: OwnEvent = serde_json::from_str(&format!(r#"{{"title":"Holiday","start":{}}}"#, d.at(0))).unwrap();
        let legacy_timed: OwnEvent = serde_json::from_str(&format!(r#"{{"title":"Call","start":{}}}"#, d.at(9 * 60))).unwrap();
        assert!(legacy_midnight.is_all_day());
        assert!(!legacy_timed.is_all_day());

        let explicit_midnight = OwnEvent { title: "Deploy".into(), start: d.at(0), all_day: Some(false) };
        let explicit_all_day = OwnEvent { title: "Trip".into(), start: d.at(0), all_day: Some(true) };
        assert!(!explicit_midnight.is_all_day());
        assert!(explicit_all_day.is_all_day());
    }
}
