//! The little window in which Windows shows how bright the screen is. Its keys never reach a program, so it
//! cannot be kept from opening, and once it is open it has been seen. So it is kept transparent, and only
//! becomes visible when it turns out to show something else, such as flight mode.
use crate::wins::{class, ISLAND};
use crate::Post;
use smooth_core::bubble::brightness;
use std::cell::{Cell, RefCell};
use std::sync::atomic::{AtomicBool, AtomicU32, AtomicU8, Ordering::Relaxed};
use std::sync::{Mutex, OnceLock};
use std::time::Instant;
use windows::core::*;
use windows::Win32::Foundation::*;
use windows::Win32::System::LibraryLoader::{GetModuleHandleW, GetProcAddress};
use windows::Win32::System::Threading::GetCurrentThreadId;
use windows::Win32::UI::Accessibility::*;
use windows::Win32::UI::HiDpi::GetDpiForWindow;
use windows::Win32::UI::WindowsAndMessaging::*;

/// The layer above everything, even the lock screen. Of the windows of this class only these indicators are there.
const LAYER: u32 = 18;
/// Windows may tell of the change a little after it opened the window.
const DOUBT: u32 = 150;
/// Something is different: the brightness, the setting, or Explorer.
const LOOK: u32 = WM_APP + 1;

static THREAD: AtomicU32 = AtomicU32::new(0);
static VEIL: AtomicBool = AtomicBool::new(false);
static LEVEL: AtomicU8 = AtomicU8::new(50);
static VOLUME_ENDS: AtomicBool = AtomicBool::new(false);
static TOLD: Mutex<Option<Instant>> = Mutex::new(None);
thread_local! {
    static POST: RefCell<Option<Post<u8>>> = const { RefCell::new(None) };
    static TIMER: Cell<usize> = const { Cell::new(0) };
    /// When the pill last said it.
    static TAKEN: Cell<Option<Instant>> = const { Cell::new(None) };
    /// The hook, and the Explorer it listens to.
    static HOOK: Cell<Option<(HWINEVENTHOOK, u32)>> = const { Cell::new(None) };
}

/// Not documented. Without it these windows cannot be told from others, and stay as they are.
fn layer(h: HWND) -> Option<u32> {
    type Band = unsafe extern "system" fn(HWND, *mut u32) -> BOOL;
    static GET: OnceLock<Option<Band>> = OnceLock::new();
    let get = GET.get_or_init(|| unsafe {
        let f = GetProcAddress(GetModuleHandleW(w!("user32.dll")).ok()?, s!("GetWindowBand"))?;
        Some(std::mem::transmute::<unsafe extern "system" fn() -> isize, Band>(f))
    });
    let mut band = 0;
    unsafe { get.as_ref()?(h, &mut band).as_bool().then_some(band) }
}
fn ours(h: HWND) -> bool {
    class(h) == ISLAND && layer(h) == Some(LAYER)
}
fn all() -> Vec<HWND> {
    let (name, mut v, mut last) = (HSTRING::from(ISLAND), vec![], None);
    while let Ok(h) = unsafe { FindWindowExW(None, last, &name, None) } {
        if ours(h) {
            v.push(h);
        }
        last = Some(h);
    }
    v
}
fn open() -> Vec<HWND> {
    all().into_iter().filter(|h| unsafe { IsWindowVisible(*h).as_bool() }).collect()
}
/// How much of a window of Explorer can be seen. Waits for Explorer.
fn alpha(h: HWND, a: u8) {
    unsafe {
        let ex = GetWindowLongW(h, GWL_EXSTYLE);
        if ex & WS_EX_LAYERED.0 as i32 == 0 {
            if a == 255 {
                return;
            }
            SetWindowLongW(h, GWL_EXSTYLE, ex | WS_EX_LAYERED.0 as i32);
        }
        let _ = SetLayeredWindowAttributes(h, COLORREF(0), a, LWA_ALPHA);
    }
}
/// As Windows made it. Safe to call at any time, from any process.
pub fn restore() {
    for h in all() {
        unsafe {
            let ex = GetWindowLongW(h, GWL_EXSTYLE);
            if ex & WS_EX_LAYERED.0 as i32 != 0 {
                alpha(h, 255);
                SetWindowLongW(h, GWL_EXSTYLE, ex & !(WS_EX_LAYERED.0 as i32));
            }
        }
    }
}

/// Look again: Explorer may be another one.
pub fn wake() {
    let t = THREAD.load(Relaxed);
    if t != 0 {
        let _ = unsafe { PostThreadMessageW(t, LOOK, WPARAM(0), LPARAM(0)) };
    }
}
/// Whether something of ours shows the brightness instead. `post` hears each time it should, and how bright it is in percent.
/// The first time it starts a thread, which costs nothing while nothing happens.
pub fn replace(on: bool, post: impl FnOnce() -> Post<u8>) {
    if VEIL.swap(on, Relaxed) == on {
        return;
    }
    if on && THREAD.load(Relaxed) == 0 {
        let post = post();
        let (tx, rx) = std::sync::mpsc::channel();
        crate::util::thread("indicator", move || {
            POST.set(Some(post));
            THREAD.store(unsafe { GetCurrentThreadId() }, Relaxed);
            let _ = tx.send(());
            run();
        });
        let _ = rx.recv();
    }
    wake();
}
/// Windows shows it itself again.
pub fn stop() {
    VEIL.store(false, Relaxed);
    wake();
}
/// The brightness is now `level` percent; `changed` unless this is just how it was at the start.
pub fn told(level: u8, changed: bool) {
    LEVEL.store(level.min(100), Relaxed);
    if changed {
        *TOLD.lock().unwrap() = Some(Instant::now());
        wake();
    }
}
/// The volume can go no further. Then a window with a slider and no change may as well be about that.
pub fn volume_ends(yes: bool) {
    VOLUME_ENDS.store(yes, Relaxed);
}

fn about(h: HWND) -> bool {
    let mut r = RECT::default();
    let k = unsafe {
        let _ = GetWindowRect(h, &mut r);
        GetDpiForWindow(h).max(96) as f32 / 96.0
    };
    let ago = |t: Option<Instant>| t.map(|t| t.elapsed());
    let ends = matches!(LEVEL.load(Relaxed), 0 | 100) && !VOLUME_ENDS.load(Relaxed);
    brightness(ago(*TOLD.lock().unwrap()), ago(TAKEN.get()), ends, ((r.right - r.left) as f32 / k, (r.bottom - r.top) as f32 / k))
}
/// The pill says it. Closed, the window opens anew with the next key, and that can be heard.
fn take(h: Option<HWND>) {
    if let Some(h) = h {
        alpha(h, 0);
        let _ = unsafe { ShowWindowAsync(h, SW_HIDE) };
    }
    TAKEN.set(Some(Instant::now()));
    POST.with_borrow(|p| {
        if let Some(p) = p {
            p(LEVEL.load(Relaxed));
        }
    });
}

unsafe extern "system" fn hook(_: HWINEVENTHOOK, ev: u32, h: HWND, obj: i32, child: i32, _: u32, _: u32) {
    if obj != OBJID_WINDOW.0 || child != 0 || !VEIL.load(Relaxed) || !ours(h) {
        return;
    }
    // Also when it closes, for the next time.
    alpha(h, 0);
    if ev == EVENT_OBJECT_SHOW {
        if about(h) {
            take(Some(h));
        } else {
            TIMER.set(unsafe { SetTimer(None, TIMER.get(), DOUBT, None) });
        }
    }
}
/// Listen to the Explorer that is there now, and to nobody else.
fn listen(on: bool) {
    unsafe {
        let mut pid = 0;
        if on {
            if let Some(&bar) = crate::taskbar::explorer_bars().first() {
                GetWindowThreadProcessId(bar, Some(&mut pid));
            }
        }
        if HOOK.get().map_or(0, |h| h.1) == pid {
            return;
        }
        if let Some((h, _)) = HOOK.take() {
            let _ = UnhookWinEvent(h);
        }
        if pid != 0 {
            HOOK.set(Some((SetWinEventHook(EVENT_OBJECT_SHOW, EVENT_OBJECT_HIDE, None, Some(hook), pid, 0, WINEVENT_OUTOFCONTEXT), pid)));
        }
    }
}
fn look() {
    let on = VEIL.load(Relaxed);
    listen(on);
    if !on {
        return restore();
    }
    let open = open();
    if let Some(h) = open.iter().find(|h| about(**h)) {
        return take(Some(*h));
    }
    all().into_iter().filter(|h| !open.contains(h)).for_each(|h| alpha(h, 0));
    // While a key is held down it may get brighter and brighter without another window.
    let since = |t: Option<Instant>| t.is_some_and(|t| t.elapsed() < smooth_core::bubble::GOES_ON);
    if open.is_empty() && *TOLD.lock().unwrap() > TAKEN.get() && since(TAKEN.get()) {
        take(None);
    }
}
fn run() {
    let mut m = MSG::default();
    while unsafe { GetMessageW(&mut m, None, 0, 0) }.as_bool() {
        match m.message {
            LOOK => look(),
            WM_TIMER if m.hwnd.is_invalid() => {
                let _ = unsafe { KillTimer(None, m.wParam.0) };
                TIMER.set(0);
                for h in open() {
                    if VEIL.load(Relaxed) && about(h) {
                        take(Some(h));
                    } else {
                        alpha(h, 255);
                    }
                }
            }
            _ => unsafe {
                DispatchMessageW(&m);
            },
        }
    }
}
