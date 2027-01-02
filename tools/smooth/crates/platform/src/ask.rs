//! Asking another program something: start it without a window, talk to it line by line, and be sure that it and everything it started
//! is gone afterwards.
use std::io::{BufRead, BufReader, Error, Read, Result, Write};
use std::os::windows::io::AsRawHandle;
use std::os::windows::process::CommandExt;
use std::path::Path;
use std::process::{Child, Command, Stdio};
use std::sync::mpsc::{channel, RecvTimeoutError};
use std::time::{Duration, Instant};
use windows::core::PCWSTR;
use windows::Win32::Foundation::{CloseHandle, HANDLE};
use windows::Win32::System::JobObjects::*;
use windows::Win32::System::Threading::{WaitForSingleObject, CREATE_NO_WINDOW};

/// More than any answer worth waiting for.
const MOST: u64 = 8 << 20;

/// What to do about a line the program printed.
pub enum Next {
    Listen,
    Say(String),
    /// That was all.
    End,
}

/// Programs that end together. Windows ends them when the last handle is closed, so also if this program dies.
struct Job(HANDLE);
impl Job {
    fn new() -> windows::core::Result<Job> {
        unsafe {
            let j = Job(CreateJobObjectW(None, PCWSTR::null())?);
            let mut i = JOBOBJECT_EXTENDED_LIMIT_INFORMATION::default();
            i.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;
            SetInformationJobObject(j.0, JobObjectExtendedLimitInformation, &i as *const _ as _, size_of_val(&i) as u32)?;
            Ok(j)
        }
    }
    /// What the program starts from now on belongs to it as well.
    fn take(&self, p: &Child) -> windows::core::Result<()> {
        unsafe { AssignProcessToJobObject(self.0, HANDLE(p.as_raw_handle())) }
    }
}
impl Drop for Job {
    fn drop(&mut self) {
        unsafe {
            let _ = CloseHandle(self.0);
        }
    }
}

/// Run a program with exactly these arguments, no shell in between, for no longer than `time`. `first` is said to it at once; without it there
/// is nothing for it to read. `true` if it said all it had to.
pub fn talk(exe: &Path, args: &[&str], dir: &Path, time: Duration, first: Option<&str>, mut hear: impl FnMut(&str) -> Next) -> Result<bool> {
    let until = Instant::now() + time;
    let left = || until.saturating_duration_since(Instant::now());
    let job = Job::new().map_err(Error::other)?;
    let mut c = Command::new(exe);
    c.args(args).current_dir(dir).stdin(if first.is_some() { Stdio::piped() } else { Stdio::null() }).stdout(Stdio::piped()).stderr(Stdio::null());
    let mut p = c.creation_flags(CREATE_NO_WINDOW.0).spawn()?;
    // Nothing runs that could not be ended.
    if let Err(e) = job.take(&p) {
        let _ = p.kill();
        let _ = p.wait();
        return Err(Error::other(e));
    }
    let (tx, rx) = channel::<Vec<u8>>();
    if let Some(out) = p.stdout.take() {
        crate::util::thread("answer", move || {
            let mut out = BufReader::new(out.take(MOST));
            let mut line = vec![];
            // Ends with the last of the programs that could write here.
            while matches!(out.read_until(b'\n', &mut line), Ok(1..)) && tx.send(std::mem::take(&mut line)).is_ok() {}
        });
    }
    // Some programs end as soon as nobody can say anything more, so this stays open to the end.
    let mut mouth = p.stdin.take();
    let mut say = |t: &str| mouth.as_mut().is_some_and(|m| m.write_all(format!("{t}\n").as_bytes()).is_ok());
    let mut fine = first.is_none_or(&mut say);
    while fine {
        match rx.recv_timeout(left()) {
            Ok(line) => match hear(String::from_utf8_lossy(&line).trim()) {
                Next::Listen => {}
                Next::Say(t) => fine = say(&t),
                Next::End => break,
            },
            Err(RecvTimeoutError::Disconnected) => {
                fine = unsafe { WaitForSingleObject(HANDLE(p.as_raw_handle()), left().as_millis() as u32) }.0 == 0;
                break;
            }
            Err(RecvTimeoutError::Timeout) => fine = false,
        }
    }
    drop(job);
    let _ = p.wait();
    Ok(fine)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn system(name: &str) -> std::path::PathBuf {
        Path::new(&std::env::var_os("SystemRoot").unwrap()).join("System32").join(name)
    }
    fn folder(name: &str) -> std::path::PathBuf {
        let dir = std::env::temp_dir().join(format!("smooth-{name}-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        dir
    }
    #[test]
    fn reads_an_answer() {
        let mut heard = vec![];
        let done = talk(&system("cmd.exe"), &["/d", "/c", "echo yes& echo no"], &std::env::temp_dir(), Duration::from_secs(20), None, |l| {
            heard.push(l.to_string());
            Next::Listen
        });
        assert!(done.unwrap());
        assert_eq!(heard, ["yes", "no"]);
        assert!(talk(Path::new(r"C:\there is\no such.exe"), &[], &std::env::temp_dir(), Duration::from_secs(1), None, |_| Next::Listen).is_err());
    }
    #[test]
    fn a_talk_goes_back_and_forth() {
        let dir = folder("talks");
        let script = dir.join("talks.cmd");
        std::fs::write(&script, "@set /p a=\r\n@echo %a% two\r\n@set /p b=\r\n@echo %b% four\r\n@ping -n 300 127.0.0.1 >nul\r\n").unwrap();
        let mut heard = vec![];
        let done = talk(&script, &[], &dir, Duration::from_secs(20), Some("one"), |l| {
            heard.push(l.to_string());
            if heard.len() == 1 {
                Next::Say("three".into())
            } else {
                Next::End
            }
        });
        assert!(done.unwrap());
        assert_eq!(heard, ["one two", "three four"]);
        let _ = std::fs::remove_dir_all(dir);
    }
    /// The program starts another one and waits for it. Both have to go, and what was said until then is kept.
    #[test]
    fn whoever_hangs_is_ended_with_everything_it_started() {
        let dir = folder("hangs");
        // Windows does not let go of the file of a program that still runs.
        let other = dir.join("other.exe");
        std::fs::copy(system("ping.exe"), &other).unwrap();
        let script = dir.join("hangs.cmd");
        std::fs::write(&script, "@echo started\r\n@\"%~dp0other.exe\" -n 300 127.0.0.1 >nul\r\n").unwrap();
        let since = Instant::now();
        let mut heard = String::new();
        let done = talk(&script, &[], &dir, Duration::from_secs(3), None, |l| {
            heard += l;
            Next::Listen
        });
        assert!(!done.unwrap() && heard == "started", "{heard}");
        assert!((3..10).contains(&since.elapsed().as_secs()), "{:?}", since.elapsed());
        // It needs a moment to clear away the one we do not wait for.
        let gone = (0..50).any(|_| {
            std::fs::remove_file(&other).is_ok() || {
                std::thread::sleep(Duration::from_millis(100));
                false
            }
        });
        assert!(gone, "the other one still runs");
        let _ = std::fs::remove_dir_all(dir);
    }
}
