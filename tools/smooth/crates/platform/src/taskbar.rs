//! Hiding the Windows taskbar, and always being able to bring it back.
//!
//! Before anything is hidden the original state is written to a file. As long as that file
//! exists the taskbar is ours to restore: on exit, by the guard process, or on the next start.
use crate::util::data_dir;
use smooth_core::config::Edge;
use smooth_core::layout::Sides;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering::SeqCst};
use std::sync::mpsc::{channel, RecvTimeoutError, Sender};
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, Instant};
use windows::core::*;
use windows::Win32::Foundation::*;
use windows::Win32::Graphics::Gdi::*;
use windows::Win32::System::Threading::GetCurrentProcessId;
use windows::Win32::UI::Shell::*;
use windows::Win32::UI::WindowsAndMessaging::*;

fn note() -> PathBuf {
    data_dir().join("taskbar.txt")
}

/// Explorer's taskbars. The tray host of this app has the same class name and must not be touched.
pub fn explorer_bars() -> Vec<HWND> {
    let mut out = vec![];
    unsafe {
        for class in [w!("Shell_TrayWnd"), w!("Shell_SecondaryTrayWnd")] {
            let mut after = None;
            while let Ok(h) = FindWindowExW(None, after, class, None) {
                let mut pid = 0;
                GetWindowThreadProcessId(h, Some(&mut pid));
                if pid != GetCurrentProcessId() && crate::util::process_path(pid).is_some_and(|p| p.to_lowercase().ends_with("\\explorer.exe")) {
                    out.push(h);
                }
                after = Some(h);
            }
        }
    }
    out
}

/// The taskbar of the main screen, which is another window after Explorer has started again; 0 while there is none.
pub fn main_bar() -> isize {
    explorer_bars().first().map_or(0, |h| h.0 as isize)
}

// Commands of Explorer's taskbar. Microsoft does not document the numbers. The official ways look for the first taskbar and may find
// ours, or end in a message that no program can open this.
const RUN: usize = 401;
const SHOW_DESKTOP: usize = 407;

fn command(bar: HWND, id: usize) -> bool {
    unsafe { PostMessageW(Some(bar), WM_COMMAND, WPARAM(id), LPARAM(0)).is_ok() }
}
/// Hide all windows, or bring back those that were hidden. Explorer keeps track of them.
pub fn toggle_desktop() -> bool {
    explorer_bars().first().is_some_and(|b| command(*b, SHOW_DESKTOP))
}
/// Close the Start menu of Windows. The same would open it, so only for when it is open.
pub fn close_start() {
    if let Some(b) = explorer_bars().first() {
        let _ = unsafe { PostMessageW(Some(*b), WM_SYSCOMMAND, WPARAM(SC_TASKLIST as usize), LPARAM(0)) };
    }
}
/// Open the Start menu of Windows. A hidden taskbar may be deaf to the command, so the keys come first. Never both: the second
/// would close it again.
pub fn open_start() {
    if !crate::keys::busy() && crate::keys::ctrl_esc() {
        return;
    }
    if let Some(b) = explorer_bars().first() {
        let mut explorer = 0;
        unsafe { GetWindowThreadProcessId(*b, Some(&mut explorer)) };
        let _ = unsafe { AllowSetForegroundWindow(explorer) };
        close_start();
    }
}
/// Open the window that runs a command, and bring it to the front. Waits for it, so not for the interface.
pub fn run_dialog() -> bool {
    let Some(bar) = explorer_bars().first().copied() else { return false };
    let mut explorer = 0;
    unsafe { GetWindowThreadProcessId(bar, Some(&mut explorer)) };
    let dialogs = || {
        let (mut out, mut after) = (vec![], None);
        while let Ok(h) = unsafe { FindWindowExW(None, after, w!("#32770"), None) } {
            let mut pid = 0;
            unsafe { GetWindowThreadProcessId(h, Some(&mut pid)) };
            if pid == explorer && unsafe { IsWindowVisible(h) }.as_bool() {
                out.push(h);
            }
            after = Some(h);
        }
        out
    };
    let before = dialogs();
    if !command(bar, RUN) {
        return false;
    }
    for _ in 0..50 {
        std::thread::sleep(Duration::from_millis(20));
        if let Some(h) = dialogs().into_iter().find(|h| !before.contains(h)) {
            crate::util::foreground(h);
            return true;
        }
    }
    false
}

fn data(h: HWND) -> APPBARDATA {
    APPBARDATA { cbSize: size_of::<APPBARDATA>() as u32, hWnd: h, ..Default::default() }
}
/// The question goes through our own tray host, which hides the truth from everybody else. This shows it who asks.
pub const OURSELVES: isize = 0x536D_6F6F;
fn state() -> u32 {
    let mut d = data(HWND::default());
    d.lParam = LPARAM(OURSELVES);
    unsafe { SHAppBarMessage(ABM_GETSTATE, &mut d) as u32 }
}
/// A window that is maximised already does not ask by itself whether the taskbar still waits at the edge. To work out its
/// frame anew it has to.
pub fn look_again() {
    let flags = SWP_FRAMECHANGED | SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOOWNERZORDER | SWP_NOACTIVATE | SWP_ASYNCWINDOWPOS;
    for h in crate::wins::all() {
        unsafe {
            if IsZoomed(h).as_bool() {
                let _ = SetWindowPos(h, None, 0, 0, 0, 0, flags);
            }
        }
    }
}
fn set_state(state: u32) {
    if let Some(h) = explorer_bars().first() {
        let mut d = data(*h);
        d.lParam = LPARAM(state as isize);
        unsafe { SHAppBarMessage(ABM_SETSTATE, &mut d) };
    }
}

/// Whoever asks Explorer for something waits for its answer, and on some computers that takes very long. So a thread
/// of its own does the asking, one thing after the other, and the interface never stands still for it.
fn ask(what: impl FnOnce() + Send + 'static) {
    type Job = Box<dyn FnOnce() + Send>;
    static ASKER: OnceLock<Sender<Job>> = OnceLock::new();
    let asker = ASKER.get_or_init(|| {
        let (tx, rx) = channel::<Job>();
        crate::util::thread("taskbar", move || {
            for job in rx {
                job();
                let mut open = OPEN.lock().unwrap();
                *open = (open.0 - 1, Some(Instant::now()));
            }
        });
        tx
    });
    OPEN.lock().unwrap().0 += 1;
    let _ = asker.send(Box::new(what));
}
/// How many questions have no answer yet, and when the last answer came.
static OPEN: Mutex<(usize, Option<Instant>)> = Mutex::new((0, None));
/// Has Explorer done all it was asked for, and that long ago? Until then the room it keeps can still be the old one.
pub fn calm(time: Duration) -> bool {
    let open = OPEN.lock().unwrap();
    open.0 == 0 && open.1.is_none_or(|t| t.elapsed() >= time)
}
/// Wait until all that was asked so far is done, but not for longer than that.
pub fn finish(time: Duration) -> bool {
    let (tx, rx) = channel();
    ask(move || {
        let _ = tx.send(());
    });
    let since = Instant::now();
    loop {
        match rx.recv_timeout(Duration::from_millis(5)) {
            Ok(()) => return true,
            Err(RecvTimeoutError::Timeout) if since.elapsed() < time => unsafe {
                // Explorer may be waiting for one of our windows itself. This lets them answer, and nothing else.
                let _ = PeekMessageW(&mut MSG::default(), None, 0, 0, PM_NOREMOVE | PM_QS_SENDMESSAGE);
            },
            Err(_) => return false,
        }
    }
}

/// Kept on a taskbar that was made clear, so whoever puts it back knows, also another process. The value says what
/// it was like.
const CLEAR: PCWSTR = w!("Smooth.Clear");
const WAS_PLAIN: isize = 1;
const WAS_LAYERED: isize = 2;

/// Out of sight: a window that is entirely see-through also lets the mouse through. To Windows it stays a window that is shown, and it has to.
/// Programs that change the keyboard layout stop working without a taskbar, and Explorer has nothing to show again.
/// Waits for Explorer.
fn clear(h: HWND) {
    unsafe {
        let style = GetWindowLongPtrW(h, GWL_EXSTYLE);
        let layered = style & WS_EX_LAYERED.0 as isize != 0;
        if GetPropW(h, CLEAR).is_invalid() {
            let was = if layered { WAS_LAYERED } else { WAS_PLAIN };
            // Without the note nobody would make it solid again.
            if SetPropW(h, CLEAR, Some(HANDLE(was as _))).is_err() {
                return;
            }
        } else if layered && alpha(h) == Some(0) {
            return;
        }
        if !layered {
            SetWindowLongPtrW(h, GWL_EXSTYLE, style | WS_EX_LAYERED.0 as isize);
        }
        if SetLayeredWindowAttributes(h, COLORREF(0), 0, LWA_ALPHA).is_err() {
            solid(h);
        }
    }
}
fn is_clear(h: HWND) -> bool {
    alpha(h) == Some(0)
}
/// Every taskbar that can be seen goes: at once, and see-through as soon as Explorer has answered. One that cannot be made so stays hidden.
fn clear_all() {
    for h in explorer_bars() {
        let fresh = unsafe { GetPropW(h, CLEAR).is_invalid() };
        cover_one(h);
        clear(h);
        // Only one that has just been made clear is shown again. Showing one already clear that Explorer has hidden
        // again fights auto-hide: every show changes the work area for other app bars, which then claim their edge
        // again, and the same starts over.
        if fresh && is_clear(h) {
            let _ = unsafe { ShowWindowAsync(h, SW_SHOWNA) };
        }
    }
}
/// Not waiting: if Explorer hangs, the bar must not hang with it.
fn cover_one(h: HWND) -> bool {
    let seen = !is_clear(h) && unsafe { IsWindowVisible(h) }.as_bool();
    if seen {
        let _ = unsafe { ShowWindowAsync(h, SW_HIDE) };
    }
    seen
}
pub(crate) fn alpha(h: HWND) -> Option<u8> {
    let (mut a, mut how) = (255, LAYERED_WINDOW_ATTRIBUTES_FLAGS(0));
    unsafe { GetLayeredWindowAttributes(h, None, Some(&mut a), Some(&mut how)) }.ok()?;
    how.contains(LWA_ALPHA).then_some(a)
}
/// Undo `clear`. What can be seen comes first and needs no answer.
fn solid(h: HWND) {
    unsafe {
        let was = GetPropW(h, CLEAR).0 as isize;
        if was == 0 {
            return;
        }
        let _ = SetLayeredWindowAttributes(h, COLORREF(0), 255, LWA_ALPHA);
        if was == WAS_PLAIN {
            SetWindowLongPtrW(h, GWL_EXSTYLE, GetWindowLongPtrW(h, GWL_EXSTYLE) & !(WS_EX_LAYERED.0 as isize));
        }
        let _ = RemovePropW(h, CLEAR);
    }
}

/// It is not ours, or is being given back, so nobody may hide it again. A copy that never took it leaves it alone, even
/// if there is a note of another one.
static RETURNED: AtomicBool = AtomicBool::new(true);

pub fn hidden() -> bool {
    note().exists()
}
pub fn hide() {
    ask(|| {
        let state = (!hidden()).then(state);
        if state.is_some_and(|s| smooth_core::store::write_atomic(&note(), s.to_string().as_bytes()).is_err()) {
            return;
        }
        RETURNED.store(false, SeqCst);
        // Out of sight first: that needs no answer.
        for h in explorer_bars() {
            cover_one(h);
        }
        clear_all();
        set_state(ABS_AUTOHIDE);
        clear_all();
    });
}
/// Hide what Explorer has made anew, such as the taskbar of another screen.
pub fn cover() {
    if RETURNED.load(SeqCst) || !hidden() {
        return;
    }
    if explorer_bars().into_iter().filter(|h| cover_one(*h)).count() > 0 {
        ask(|| {
            if !RETURNED.load(SeqCst) && hidden() {
                clear_all();
            }
        });
    }
}
/// After Explorer restarted: its new taskbar knows nothing of the old one.
pub fn cover_again() {
    cover();
    ask(|| {
        if !RETURNED.load(SeqCst) && hidden() {
            clear_all();
            // Being told makes Explorer arrange its taskbars anew, and it may show one of them again over that.
            if state() & ABS_AUTOHIDE == 0 {
                set_state(ABS_AUTOHIDE);
                clear_all();
            }
        }
    });
}
/// Put everything back, without waiting for Explorer longer than that. The guard does what is not done by then.
pub fn give_back(time: Duration) {
    ask(restore);
    if !time.is_zero() {
        finish(time);
    }
}
/// Put everything back. Safe to call at any time, from any process, but it waits for Explorer.
pub fn restore() {
    crate::tray::return_tasks();
    let Ok(t) = std::fs::read_to_string(note()) else { return };
    let bars = explorer_bars();
    if bars.is_empty() {
        // Explorer is not running; it will start with a visible taskbar and the note stays for later.
        return;
    }
    RETURNED.store(true, SeqCst);
    let show = || {
        for h in &bars {
            unsafe {
                let _ = ShowWindowAsync(*h, SW_SHOWNA);
            }
        }
    };
    show();
    bars.iter().for_each(|h| solid(*h));
    let state = t.trim().parse().unwrap_or(ABS_ALWAYSONTOP);
    set_state(state);
    // Not before Explorer has answered. If it never does, there still is something for the guard to go by.
    let _ = std::fs::remove_file(note());
    if state & ABS_AUTOHIDE != 0 {
        // It hid itself before, too, so the room is the same, but now it does wait at the edge.
        look_again();
    }
    // Another copy that is still running may have hidden it in the meantime.
    show();
}

/// A taskbar that hides itself can come back stuck in view, until the pointer passes over it.
/// Called once things have calmed down after `restore`.
pub fn settle() {
    let stuck = || unsafe {
        let mut p = POINT::default();
        let _ = GetCursorPos(&mut p);
        explorer_bars().into_iter().any(|h| {
            let mut r = RECT::default();
            let mut m = MONITORINFO { cbSize: size_of::<MONITORINFO>() as u32, ..Default::default() };
            let ok = IsWindowVisible(h).as_bool() && GetWindowRect(h, &mut r).is_ok() && GetMonitorInfoW(MonitorFromWindow(h, MONITOR_DEFAULTTONEAREST), &mut m).as_bool();
            let s = m.rcMonitor;
            let inside = (r.right.min(s.right) - r.left.max(s.left)).max(0) * (r.bottom.min(s.bottom) - r.top.max(s.top)).max(0);
            // In use, or meant to be there: not stuck.
            ok && inside * 2 > (r.right - r.left) * (r.bottom - r.top) && !PtInRect(&r, p).as_bool()
        })
    };
    let state = state();
    if state & ABS_AUTOHIDE != 0 && !hidden() && stuck() {
        set_state(ABS_ALWAYSONTOP);
        set_state(state);
    }
}

/// The part of `m` along an edge, that many pixels deep.
pub fn strip_rect(m: &crate::util::Monitor, edge: Edge, deep: i32) -> RECT {
    let (d, all) = (deep.max(0), RECT { left: m.x, top: m.y, right: m.x + m.w, bottom: m.y + m.h });
    match edge {
        Edge::Bottom => RECT { top: all.bottom - d, ..all },
        Edge::Top => RECT { bottom: all.top + d, ..all },
        Edge::Left => RECT { right: all.left + d, ..all },
        Edge::Right => RECT { left: all.right - d, ..all },
    }
}

/// Whether `work` (`left, top, right, bottom`) still overlaps the reserved edge strip.
pub fn strip_uncovered(work: (i32, i32, i32, i32), m: &crate::util::Monitor, edge: Edge, deep: i32) -> bool {
    let s = strip_rect(m, edge, deep);
    deep > 0
        && match edge {
            Edge::Bottom => work.3 > s.top,
            Edge::Top => work.1 < s.bottom,
            Edge::Left => work.0 < s.right,
            Edge::Right => work.2 > s.left,
        }
}

/// Current work area of `monitor` as `(left, top, right, bottom)`.
pub fn work_area(monitor: isize) -> Option<(i32, i32, i32, i32)> {
    let mut info = MONITORINFO { cbSize: size_of::<MONITORINFO>() as u32, ..Default::default() };
    unsafe { GetMonitorInfoW(HMONITOR(monitor as _), &mut info).as_bool() }.then(|| {
        let r = info.rcWork;
        (r.left, r.top, r.right, r.bottom)
    })
}

/// The room for windows on every screen.
#[derive(Clone, Debug, PartialEq)]
pub struct Rooms(Vec<(isize, Sides)>);
impl Rooms {
    pub fn now() -> Rooms {
        Rooms(crate::util::monitors().iter().filter_map(|m| work_area(m.id).map(|(l, t, r, b)| (m.id, [l, t, r, b]))).collect())
    }
    /// Take what is maximised along to the room there is now.
    pub fn follow(&mut self) {
        let old = std::mem::replace(self, Rooms::now());
        let was = |m: isize| old.0.iter().find(|x| x.0 == m);
        crate::wins::follow(&self.0.iter().filter_map(|(m, new)| Some((*m, was(*m)?.1, *new))).collect::<Vec<_>>());
    }
    /// The same at the end, when nobody is there any more to tell when the room has changed.
    pub fn follow_soon(mut self) {
        let since = Instant::now();
        while Rooms::now() == self {
            if since.elapsed() > Duration::from_millis(600) {
                return;
            }
            std::thread::sleep(Duration::from_millis(20));
        }
        // One screen after the other gets its room back.
        for _ in 0..3 {
            self.follow();
            std::thread::sleep(Duration::from_millis(60));
        }
    }
}

/// Reserves a strip along the screen edge, so maximised windows do not go under the bar.
pub struct Strip {
    hwnd: isize,
}
impl Strip {
    pub fn new(hwnd: isize, message: u32) -> Strip {
        ask(move || {
            let mut d = data(crate::util::hwnd(hwnd));
            d.uCallbackMessage = message;
            unsafe { SHAppBarMessage(ABM_NEW, &mut d) };
        });
        Strip { hwnd }
    }
    pub fn set(&self, m: &crate::util::Monitor, edge: Edge, deep: i32) {
        let rc = strip_rect(m, edge, deep);
        let edge = match edge {
            Edge::Bottom => ABE_BOTTOM,
            Edge::Top => ABE_TOP,
            Edge::Left => ABE_LEFT,
            Edge::Right => ABE_RIGHT,
        };
        let hwnd = self.hwnd;
        ask(move || {
            let mut d = data(crate::util::hwnd(hwnd));
            d.uEdge = edge;
            d.rc = rc;
            // No ABM_QUERYPOS: the bar's place is fixed, only the reservation matters.
            unsafe { SHAppBarMessage(ABM_SETPOS, &mut d) };
        });
    }
}
impl Drop for Strip {
    fn drop(&mut self) {
        let h = self.hwnd;
        ask(move || {
            unsafe { SHAppBarMessage(ABM_REMOVE, &mut data(crate::util::hwnd(h))) };
        });
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    #[ignore = "shows the real desktop twice, run with Smooth replacing the taskbar"]
    fn show_desktop_minimizes_and_restores_a_window() {
        unsafe {
            let h = CreateWindowExW(WS_EX_APPWINDOW, w!("STATIC"), w!("Smooth test"), WS_OVERLAPPEDWINDOW | WS_VISIBLE, 80, 80, 240, 100, None, None, None, None).unwrap();
            let settle = || {
                let until = Instant::now() + Duration::from_millis(800);
                while Instant::now() < until {
                    let mut msg = MSG::default();
                    while PeekMessageW(&mut msg, None, 0, 0, PM_REMOVE).as_bool() {
                        DispatchMessageW(&msg);
                    }
                    std::thread::sleep(Duration::from_millis(10));
                }
            };
            settle();
            for minimized in [true, false] {
                assert!(toggle_desktop());
                settle();
                assert_eq!(IsIconic(h).as_bool(), minimized);
            }
            DestroyWindow(h).unwrap();
        }
    }

    #[test]
    fn it_is_not_calm_before_every_question_has_its_answer() {
        let (go, wait) = channel::<()>();
        for _ in 0..2 {
            ask(|| {});
        }
        ask(move || _ = wait.recv());
        assert!(!finish(Duration::from_millis(30)) && !calm(Duration::ZERO));
        go.send(()).unwrap();
        assert!(finish(Duration::from_secs(5)));
        let until = Instant::now() + Duration::from_secs(5);
        while !calm(Duration::ZERO) {
            assert!(Instant::now() < until);
            std::thread::sleep(Duration::from_millis(1));
        }
        assert!(!calm(Duration::from_secs(600)), "only just");
    }
    #[test]
    fn a_window_made_clear_can_be_put_back() {
        unsafe {
            for ex in [WS_EX_TOOLWINDOW, WS_EX_TOOLWINDOW | WS_EX_LAYERED] {
                let h = CreateWindowExW(ex, w!("STATIC"), None, WS_POPUP, 0, 0, 10, 10, None, None, None, None).unwrap();
                let before = GetWindowLongPtrW(h, GWL_EXSTYLE);
                // Twice changes nothing, and does not forget what it was like.
                for _ in 0..2 {
                    clear(h);
                    assert_eq!(alpha(h), Some(0));
                }
                solid(h);
                assert_eq!(GetWindowLongPtrW(h, GWL_EXSTYLE), before);
                assert!(alpha(h).is_none_or(|a| a == 255) && GetPropW(h, CLEAR).is_invalid());
                DestroyWindow(h).unwrap();
            }
        }
    }
    #[test]
    fn a_strip_lies_along_its_edge_and_is_known_when_it_is_lost() {
        let m = crate::util::Monitor { id: 1, name: String::new(), x: -1920, y: 120, w: 1920, h: 1200, scale: 1.0, primary: false };
        let all = (-1920, 120, 0, 1320);
        // The strip, the work area with just that taken off, and one where another bar took more.
        for (edge, strip, exact, more) in [
            (Edge::Bottom, (-1920, 1260, 0, 1320), (-1920, 120, 0, 1260), (-1920, 120, 0, 1200)),
            (Edge::Top, (-1920, 120, 0, 180), (-1920, 180, 0, 1320), (-1920, 220, 0, 1320)),
            (Edge::Left, (-1920, 120, -1860, 1320), (-1860, 120, 0, 1320), (-1800, 120, 0, 1320)),
            (Edge::Right, (-60, 120, 0, 1320), (-1920, 120, -60, 1320), (-1920, 120, -100, 1320)),
        ] {
            let r = strip_rect(&m, edge, 60);
            assert_eq!((r.left, r.top, r.right, r.bottom), strip, "{edge:?}");
            assert_eq!([all, exact, more].map(|w| strip_uncovered(w, &m, edge, 60)), [true, false, false], "{edge:?}");
            assert!(!strip_uncovered(all, &m, edge, 0), "nothing was asked for");
            // What somebody else takes at another edge does not count.
            let other = if edge.upright() { (all.0, 200, all.2, 1300) } else { (-1800, all.1, -100, all.3) };
            assert!(strip_uncovered(other, &m, edge, 60), "{edge:?}");
        }
    }
    #[test]
    #[ignore = "opens a window of Windows for a moment"]
    fn the_run_window_comes_to_the_front() {
        assert!(run_dialog());
        std::thread::sleep(Duration::from_millis(200));
        unsafe {
            let h = GetForegroundWindow();
            let mut name = [0; 20];
            let n = GetClassNameW(h, &mut name) as usize;
            assert_eq!(String::from_utf16_lossy(&name[..n]), "#32770");
            PostMessageW(Some(h), WM_CLOSE, WPARAM(0), LPARAM(0)).unwrap();
        }
    }
    #[test]
    fn nobody_waits_for_an_explorer_that_does_not_answer() {
        let (tx, rx) = channel::<()>();
        let (done, order) = channel();
        let first = done.clone();
        ask(move || {
            let _ = rx.recv();
            let _ = first.send(1);
        });
        ask(move || {
            let _ = done.send(2);
        });
        assert!(!finish(Duration::from_millis(30)), "it is still busy, and we go on");
        drop(tx);
        assert!(finish(Duration::from_secs(5)));
        assert_eq!(order.iter().collect::<Vec<_>>(), [1, 2]);
    }
}
