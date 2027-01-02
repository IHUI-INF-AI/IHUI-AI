//! A second, tiny process that waits for the first one to end. However that happens, the
//! Windows taskbar comes back.
use smooth_platform::{taskbar, util};
use std::os::windows::process::CommandExt;
use std::process::Command;
use std::time::{Duration, Instant};
use windows::core::HSTRING;
use windows::Win32::Foundation::*;
use windows::Win32::System::Threading::*;

/// What a program that has panicked ends with.
pub const PANIC: u32 = 101;

/// Tells a copy that is started after a crash how many there were in a row.
const CRASHES: &str = "SMOOTH_CRASHES";

fn spawn(how: &str, pid: u32, crashes: u32) {
    if let Ok(exe) = std::env::current_exe() {
        // Its own process group, so closing a console does not take it along.
        let _ = Command::new(exe).args([how, &pid.to_string()]).env(CRASHES, crashes.to_string()).creation_flags(CREATE_NEW_PROCESS_GROUP.0 | DETACHED_PROCESS.0).spawn();
    }
}
fn crashes() -> u32 {
    let n = std::env::var(CRASHES).ok().and_then(|n| n.parse().ok()).unwrap_or(0);
    // Nothing that is started from here has to know.
    std::env::remove_var(CRASHES);
    n
}
pub fn start() {
    spawn("--guard", std::process::id(), crashes());
}
/// The guard is started by a process that ends at once. That way it belongs to nobody, and
/// "End process tree" in Task Manager does not reach it.
pub fn detach(pid: u32) {
    spawn("--watch", pid, crashes());
}

/// Come back after a crash, but not in circles, and not when somebody ended it on purpose. Says how many crashes in a row
/// that makes. After the third the taskbar stays with Windows.
fn again(code: u32, lived: Duration, before: u32) -> Option<u32> {
    let crashed = code == PANIC || code >= 0xC000_0000;
    let row = if lived < Duration::from_secs(60 * 60) { before + 1 } else { 1 };
    (crashed && lived > Duration::from_secs(60) && row < 3).then_some(row)
}

/// Everything we have changed about Explorer.
pub fn give_back() {
    smooth_platform::indicator::restore();
    let rooms = taskbar::hidden().then(taskbar::Rooms::now);
    taskbar::restore();
    if let Some(rooms) = rooms {
        rooms.follow_soon();
    }
}

/// The guard itself.
pub fn watch(pid: u32) {
    let before = crashes();
    // It may have ended before we could look. Then nobody knows how, but the taskbar is still to be put back.
    let end = unsafe {
        OpenProcess(PROCESS_SYNCHRONIZE | PROCESS_QUERY_LIMITED_INFORMATION, false, pid).ok().map(|p| {
            // Holds almost nothing in memory while it waits.
            let _ = SetProcessWorkingSetSize(GetCurrentProcess(), usize::MAX, usize::MAX);
            let since = Instant::now();
            WaitForSingleObject(p, INFINITE);
            let mut code = 0;
            let _ = GetExitCodeProcess(p, &mut code);
            let _ = CloseHandle(p);
            (code, since.elapsed())
        })
    };
    // The next copy may be there already, or come at any time. It looks after the taskbar itself.
    let put_back = || {
        if !running() {
            give_back();
        }
        std::thread::sleep(Duration::from_secs(2));
        if !running() {
            taskbar::settle();
        }
    };
    if !running() {
        smooth_platform::wins::peek(None);
    }
    put_back();
    let row = end.and_then(|(code, lived)| again(code, lived, before));
    if let (Some(row), false, Ok(exe)) = (row, running(), std::env::current_exe()) {
        let _ = Command::new(exe).env(CRASHES, row.to_string()).spawn();
        return;
    }
    // Explorer itself may be down, or just starting. Wait until there is a taskbar to give back.
    for _ in 0..300 {
        if !taskbar::hidden() || running() {
            break;
        }
        put_back();
    }
}

/// Each data folder has its own instance.
fn name() -> HSTRING {
    let id = util::data_dir().to_string_lossy().to_lowercase().bytes().fold(0xcbf2_9ce4_8422_2325u64, |h, b| (h ^ b as u64).wrapping_mul(0x100_0000_01b3));
    HSTRING::from(format!("Local\\SmoothShell-{id:016x}"))
}
fn running() -> bool {
    unsafe { OpenMutexW(SYNCHRONIZATION_SYNCHRONIZE, false, &name()).map(|m| CloseHandle(m)).is_ok() }
}
/// `true` when this is the only instance using this data folder.
pub fn alone() -> bool {
    unsafe {
        let Ok(m) = CreateMutexW(None, false, &name()) else { return false };
        // Kept open until the process ends, but not if it belongs to somebody else: it would outlive them.
        let ours = GetLastError() != ERROR_ALREADY_EXISTS;
        if !ours {
            let _ = CloseHandle(m);
        }
        ours
    }
}
/// Wait for a process to end, but not for longer than that.
pub fn ended(pid: u32, time: Duration) -> bool {
    unsafe {
        let Ok(p) = OpenProcess(PROCESS_SYNCHRONIZE, false, pid) else { return true };
        let gone = WaitForSingleObject(p, time.as_millis() as u32) == WAIT_OBJECT_0;
        let _ = CloseHandle(p);
        gone
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_a_crash_that_did_not_come_at_once_is_followed_by_a_new_start() {
        let (soon, late) = (Duration::from_secs(5), Duration::from_secs(300));
        assert!(again(PANIC, late, 0).is_some() && again(0xC000_0005, late, 0).is_some());
        assert!(again(PANIC, soon, 0).is_none() && again(0xC000_0005, soon, 0).is_none());
        assert!(again(0, late, 0).is_none() && again(1, late, 0).is_none(), "ended by somebody");
    }
    #[test]
    fn whoever_keeps_crashing_leaves_the_taskbar_to_windows() {
        let (late, day) = (Duration::from_secs(300), Duration::from_secs(86_400));
        assert_eq!([0, 1, 2].map(|n| again(PANIC, late, n)), [Some(1), Some(2), None]);
        assert_eq!(again(PANIC, day, 2), Some(1), "it went well for long");
    }
}
