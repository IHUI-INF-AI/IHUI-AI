//! Windows and their messages. A window procedure only writes down what happened; the program
//! reads it later, so nothing is ever called back in the middle of something else.
use smooth_platform::util::{hwnd, id};
use std::cell::{Cell, RefCell};
use std::collections::VecDeque;
use std::sync::atomic::{AtomicIsize, Ordering};
use std::sync::Mutex;
use windows::core::*;
use windows::Win32::Foundation::*;
use windows::Win32::Graphics::Gdi::*;
use windows::Win32::System::LibraryLoader::GetModuleHandleW;
use windows::Win32::System::Power::*;
use windows::Win32::System::RemoteDesktop::*;
use windows::Win32::System::SystemServices::{GUID_ACTIVE_POWERSCHEME, GUID_CONSOLE_DISPLAY_STATE, GUID_DEVICE_POWER_POLICY_VIDEO_BRIGHTNESS, GUID_POWER_SAVING_STATUS};
use windows::Win32::System::Threading::{GetCurrentThreadId, GetCurrentThreadStackLimits};
use windows::Win32::UI::Input::Ime::*;
use windows::Win32::UI::Input::KeyboardAndMouse::*;
use windows::Win32::UI::Input::Pointer::GetPointerType;
use windows::Win32::UI::Input::{GetCurrentInputMessageSource, IMDT_TOUCHPAD, INPUT_MESSAGE_SOURCE};
use windows::Win32::UI::Shell::{FrameworkInputPane, IFrameworkInputPane, IFrameworkInputPaneHandler, IFrameworkInputPaneHandler_Impl};
use windows::Win32::UI::WindowsAndMessaging::*;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Button {
    Left,
    Right,
    Middle,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Touch {
    Down,
    Move,
    Up,
    /// Windows took the finger away, for a gesture of its own or because of the palm next to it.
    Lost,
}

#[derive(Clone, Debug, PartialEq)]
pub enum Ime {
    /// Text being composed inline, with the caret offset in characters.
    Preedit(String, usize),
    /// Final composed text to insert into the active field.
    Commit(String),
    /// The input method finished or cancelled composition.
    End,
}

/// What happened, in the order it happened. The first number is the window, points are desktop pixels.
#[derive(Clone, Debug, PartialEq)]
pub enum Ev {
    Move(isize, i32, i32),
    Leave(isize),
    Press(isize, Button, i32, i32),
    Release(isize, Button, i32, i32),
    /// The mouse was taken away in the middle of a drag.
    Lost,
    Wheel(isize, Wheel, i32, i32),
    /// The first finger on a touch screen.
    Touch(isize, Touch, i32, i32),
    /// The keyboard on the screen came up over this part of the desktop (`left, top, right, bottom`), or went away.
    Keyboard(isize, Option<(i32, i32, i32, i32)>),
    Key(u16),
    Char(char),
    Ime(Ime),
    Active(isize, bool),
    /// The shell hook: code and window.
    Shell(u32, isize),
    Clipboard,
    Settings(u32),
    /// The variables that programs are started with.
    Environment,
    Display,
    /// A drive was plugged in or pulled out.
    Plugged,
    /// Woke up from sleep.
    Resumed,
    /// The system clock or time zone changed.
    TimeChange,
    /// The screen went on or off, or the session was locked or unlocked.
    Visible(bool),
    Power,
    /// Another power plan is in use.
    Plan,
    /// Windows began or stopped to save energy. Also once at the beginning. The number stands for which of its two
    /// signals this is: newer versions have one of their own.
    Saver(u8, bool),
    /// How bright the panel of a laptop is now, in percent. Also once at the beginning.
    Brightness(u8),
    Explorer,
    /// Explorer reported that appbar positions changed (`ABN_POSCHANGED`).
    Strip,
    /// The session ends; keep what must be kept.
    Ending,
    /// Another instance was started with this request.
    Call(Call),
    /// Something dragged over a window, at a point of the desktop; `None` when it leaves.
    Drag(isize, crate::drop::Load, Option<(i32, i32)>),
    /// Let go there: files, or else pictures that are none yet, or else text.
    Drop(isize, crate::drop::Load, (i32, i32), Vec<String>, Vec<Vec<u8>>, Option<String>),
    /// A screen reader or another tool wants something from the place with this number.
    Ask(isize, usize, crate::uia::Ask),
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Call {
    Show = 1,
    Quit = 2,
}

/// A turn of the wheel, or two fingers on a touchpad.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Wheel {
    pub delta: i32,
    /// Not in whole notches.
    pub fine: bool,
}
impl Wheel {
    fn new(delta: i32) -> Self {
        // Some touchpads pass for a mouse, but those do not keep to whole notches.
        let mut from = INPUT_MESSAGE_SOURCE::default();
        let touchpad = unsafe { GetCurrentInputMessageSource(&mut from).is_ok() } && from.deviceType == IMDT_TOUCHPAD;
        Self { delta, fine: touchpad || delta % WHEEL_DELTA as i32 != 0 }
    }
    /// How far to scroll a list `h` high. `lines` for each notch, as set in Windows; there `u32::MAX` means a whole page.
    pub fn distance(self, lines: u32, h: f32) -> f32 {
        -(self.delta as f32) / WHEEL_DELTA as f32 * (lines as f32 * LINE).min(h)
    }
}
/// With the three lines Windows starts with, a notch moves about two rows.
const LINE: f32 = 92.0 / 3.0;
pub fn wheel_lines() -> u32 {
    LINES.get().unwrap_or_else(|| {
        let mut n = 3u32;
        unsafe {
            let _ = SystemParametersInfoW(SPI_GETWHEELSCROLLLINES, 0, Some(&mut n as *mut _ as _), Default::default());
        }
        LINES.set(Some(n));
        n
    })
}

thread_local! {
    /// Asked once, until a setting of Windows changes.
    static LINES: Cell<Option<u32>> = const { Cell::new(None) };
    static QUEUE: RefCell<VecDeque<Ev>> = const { RefCell::new(VecDeque::new()) };
    static TEXT_CURSOR: Cell<bool> = const { Cell::new(false) };
    static HIGH: Cell<u16> = const { Cell::new(0) };
    static CALLED: Cell<bool> = const { Cell::new(false) };
    static WATCHED: Cell<isize> = const { Cell::new(0) };
    static IDS: Cell<[u32; 3]> = const { Cell::new([0; 3]) };
    /// Tells us about the keyboard on the screen while we want it there.
    static PANE: RefCell<Option<(IFrameworkInputPane, u32)>> = const { RefCell::new(None) };
}

pub const WAKE: u32 = WM_APP + 1;
/// Callback of the reserved strips.
pub const STRIP: u32 = WM_APP + 2;
/// Re-register the shell hook on its own thread after Explorer restarts.
const REHOOK: u32 = WM_APP + 3;

fn queue(q: &mut VecDeque<Ev>, e: Ev) {
    match (&e, q.back_mut()) {
        (Ev::Move(a, ..), Some(Ev::Move(b, ..))) | (Ev::Touch(a, Touch::Move, ..), Some(Ev::Touch(b, Touch::Move, ..))) if a == b => {
            q.pop_back();
        }
        // Painted once for all the small steps that have come together, but turning back is a step of its own.
        (Ev::Wheel(a, new, x, y), Some(Ev::Wheel(b, was, u, v))) if (a, x, y) == (b, u, v) && was.delta.signum() == new.delta.signum() => {
            *was = Wheel { delta: was.delta + new.delta, fine: was.fine || new.fine };
            return;
        }
        _ => {}
    }
    q.push_back(e);
}
pub fn push(e: Ev) {
    QUEUE.with_borrow_mut(|q| queue(q, e));
    // Many messages are sent, not posted, and `GetMessageW` handles those without returning. A
    // posted one makes it return, so that the event is not left until something else happens.
    if !CALLED.replace(true) {
        unsafe {
            let _ = PostThreadMessageW(GetCurrentThreadId(), WM_NULL, WPARAM(0), LPARAM(0));
        }
    }
}
pub fn next() -> Option<Ev> {
    let e = QUEUE.with_borrow_mut(|q| q.pop_front());
    if e.is_none() {
        CALLED.set(false);
    }
    e
}
/// Is this message about a finger? Pens and mice arrive as the mouse.
fn finger(w: WPARAM) -> bool {
    let mut t = POINTER_INPUT_TYPE::default();
    unsafe { GetPointerType((w.0 & 0xffff) as u32, &mut t).is_ok() && t == PT_TOUCH }
}
/// The pointer over text: a text cursor.
pub fn text_cursor(on: bool) {
    if TEXT_CURSOR.replace(on) != on {
        unsafe {
            if let Ok(c) = LoadCursorW(None, if on { IDC_IBEAM } else { IDC_ARROW }) {
                SetCursor(Some(c));
            }
        }
    }
}

fn call_message() -> u32 {
    unsafe { RegisterWindowMessageW(w!("SmoothShellCall")) }
}

unsafe extern "system" fn proc(h: HWND, m: u32, w: WPARAM, l: LPARAM) -> LRESULT {
    unsafe {
        let me = id(h);
        let (x, y) = ((l.0 & 0xffff) as i16 as i32, (l.0 >> 16 & 0xffff) as i16 as i32);
        let screen = |x: i32, y: i32| {
            let mut p = POINT { x, y };
            let _ = ClientToScreen(h, &mut p);
            (p.x, p.y)
        };
        let [shell, explorer, call] = IDS.get();
        match m {
            WM_MOUSEMOVE => {
                let_click_take_front(h);
                if WATCHED.replace(me) != me {
                    let mut t = TRACKMOUSEEVENT { cbSize: size_of::<TRACKMOUSEEVENT>() as u32, dwFlags: TME_LEAVE, hwndTrack: h, dwHoverTime: 0 };
                    let _ = TrackMouseEvent(&mut t);
                }
                let (sx, sy) = screen(x, y);
                push(Ev::Move(me, sx, sy));
            }
            // WM_MOUSELEAVE
            0x02A3 => {
                WATCHED.set(0);
                push(Ev::Leave(me));
            }
            WM_LBUTTONDOWN | WM_LBUTTONDBLCLK => {
                let (sx, sy) = screen(x, y);
                push(Ev::Press(me, Button::Left, sx, sy));
            }
            WM_RBUTTONDOWN => {
                let (sx, sy) = screen(x, y);
                push(Ev::Press(me, Button::Right, sx, sy));
            }
            WM_MBUTTONDOWN => {
                let (sx, sy) = screen(x, y);
                push(Ev::Press(me, Button::Middle, sx, sy));
            }
            WM_LBUTTONUP => {
                let (sx, sy) = screen(x, y);
                push(Ev::Release(me, Button::Left, sx, sy));
            }
            WM_RBUTTONUP => {
                let (sx, sy) = screen(x, y);
                push(Ev::Release(me, Button::Right, sx, sy));
            }
            WM_MBUTTONUP => {
                let (sx, sy) = screen(x, y);
                push(Ev::Release(me, Button::Middle, sx, sy));
            }
            WM_CAPTURECHANGED => push(Ev::Lost),
            WM_MOUSEWHEEL => {
                push(Ev::Wheel(me, Wheel::new((w.0 >> 16) as i16 as i32), x, y));
            }
            WM_SETCURSOR => {
                if let Ok(c) = LoadCursorW(None, if TEXT_CURSOR.get() { IDC_IBEAM } else { IDC_ARROW }) {
                    SetCursor(Some(c));
                }
                return LRESULT(1);
            }
            WM_MOUSEACTIVATE => return LRESULT(if takes_front(h) { MA_ACTIVATE } else { MA_NOACTIVATE } as isize),
            // Answered here, a finger does not come back as a mouse that stays where it was lifted.
            WM_POINTERDOWN | WM_POINTERUPDATE | WM_POINTERUP if finger(w) => {
                let flags = (w.0 >> 16) as u32;
                // Any other finger only rests there.
                if flags & POINTER_MESSAGE_FLAG_PRIMARY != 0 {
                    let what = match m {
                        _ if flags & POINTER_MESSAGE_FLAG_CANCELED != 0 => Touch::Lost,
                        WM_POINTERDOWN => Touch::Down,
                        WM_POINTERUP => Touch::Up,
                        _ => Touch::Move,
                    };
                    // These are pixels of the desktop already.
                    push(Ev::Touch(me, what, x, y));
                }
            }
            WM_POINTERCAPTURECHANGED if finger(w) => push(Ev::Touch(me, Touch::Lost, 0, 0)),
            WM_POINTERACTIVATE => return LRESULT(PA_NOACTIVATE as isize),
            WM_KEYDOWN | WM_SYSKEYDOWN => {
                // Keys consumed by an input method arrive as VK_PROCESSKEY; do not fire shell shortcuts for them.
                if w.0 as u16 != VK_PROCESSKEY.0 {
                    push(Ev::Key(w.0 as u16));
                }
                // Alt+F4 must reach nobody, F10 must not open a menu.
                if m == WM_KEYDOWN {
                    return LRESULT(0);
                }
            }
            WM_SYSCOMMAND | WM_CLOSE => return LRESULT(0),
            WM_IME_SETCONTEXT => {
                // We draw the composition string inline; keep only the candidate list window.
                let flags = l.0 & !(ISC_SHOWUICOMPOSITIONWINDOW as isize);
                return DefWindowProcW(h, m, w, LPARAM(flags));
            }
            WM_IME_STARTCOMPOSITION => {}
            WM_IME_COMPOSITION => {
                let flags = l.0 as u32;
                let c = ImmGetContext(h);
                if !c.is_invalid() {
                    if flags & GCS_RESULTSTR.0 != 0 {
                        if let Some(s) = ime_string(c, GCS_RESULTSTR) {
                            push(Ev::Ime(Ime::Commit(s)));
                        }
                    }
                    if flags & GCS_COMPSTR.0 != 0 {
                        if let Some(s) = ime_string(c, GCS_COMPSTR) {
                            let cur = ime_cursor(c, &s);
                            push(Ev::Ime(Ime::Preedit(s, cur)));
                        }
                    } else if flags == 0 {
                        push(Ev::Ime(Ime::Preedit(String::new(), 0)));
                    }
                    let _ = ImmReleaseContext(h, c);
                }
            }
            WM_IME_ENDCOMPOSITION => push(Ev::Ime(Ime::End)),
            WM_CHAR => {
                let u = w.0 as u16;
                if (0xD800..0xDC00).contains(&u) {
                    HIGH.set(u);
                } else {
                    let pair = [HIGH.take(), u];
                    let s = if (0xDC00..0xE000).contains(&u) { &pair[..] } else { &pair[1..] };
                    if let Some(Ok(c)) = char::decode_utf16(s.iter().copied()).next() {
                        push(Ev::Char(c));
                    }
                }
            }
            WM_ACTIVATE => {
                push(Ev::Active(me, w.0 & 0xffff != WA_INACTIVE as usize));
                // This is what gives the window the keyboard.
                return DefWindowProcW(h, m, w, l);
            }
            WM_CLIPBOARDUPDATE => push(Ev::Clipboard),
            WM_SETTINGCHANGE => {
                LINES.set(None);
                if l.0 != 0 && PCWSTR(l.0 as *const u16).as_wide() == w!("Environment").as_wide() {
                    push(Ev::Environment);
                }
                push(Ev::Settings(w.0 as u32));
            }
            // Another contrast theme, after the setting itself.
            WM_SYSCOLORCHANGE => push(Ev::Settings(0)),
            WM_DISPLAYCHANGE | WM_DPICHANGED => push(Ev::Display),
            WM_TIMECHANGE => push(Ev::TimeChange),
            // Windows tells every window about a letter that comes or goes, and about much else.
            WM_DEVICECHANGE if matches!(w.0 as u32, DBT_DEVICEARRIVAL | DBT_DEVICEREMOVECOMPLETE) => push(Ev::Plugged),
            WM_POWERBROADCAST => match w.0 as u32 {
                PBT_APMRESUMEAUTOMATIC => push(Ev::Resumed),
                PBT_POWERSETTINGCHANGE if l.0 != 0 => {
                    let s = &*(l.0 as *const POWERBROADCAST_SETTING);
                    if s.PowerSetting == GUID_ACTIVE_POWERSCHEME {
                        push(Ev::Plan);
                    } else if s.DataLength >= 1 {
                        if s.PowerSetting == GUID_CONSOLE_DISPLAY_STATE {
                            push(Ev::Visible(s.Data[0] != 0));
                        } else if s.PowerSetting == GUID_DEVICE_POWER_POLICY_VIDEO_BRIGHTNESS {
                            push(Ev::Brightness(s.Data[0]));
                        } else if s.PowerSetting == GUID_POWER_SAVING_STATUS {
                            push(Ev::Saver(1, s.Data[0] != 0));
                        } else if s.PowerSetting == ENERGY_SAVER {
                            push(Ev::Saver(2, s.Data[0] != 0));
                        }
                    }
                }
                _ => push(Ev::Power),
            },
            WM_WTSSESSION_CHANGE => match w.0 as u32 {
                WTS_SESSION_LOCK => push(Ev::Visible(false)),
                WTS_SESSION_UNLOCK => push(Ev::Visible(true)),
                _ => {}
            },
            WM_QUERYENDSESSION => {
                push(Ev::Ending);
                return LRESULT(1);
            }
            WM_ENDSESSION if w.0 != 0 => smooth_platform::taskbar::give_back(std::time::Duration::from_secs(2)),
            WM_GETOBJECT => {
                if let Some(r) = crate::uia::answer(h, w, l) {
                    return r;
                }
                return DefWindowProcW(h, m, w, l);
            }
            // ABN_POSCHANGED (1): Explorer recalculated the work area; check our strip.
            // ABN_FULLSCREENAPP (2) and friends: look at the windows again.
            STRIP if w.0 == 1 => push(Ev::Strip),
            STRIP => push(Ev::Shell(4, 0)),
            REHOOK => {
                let _ = DeregisterShellHookWindow(h);
                let _ = RegisterShellHookWindow(h);
            }
            _ if m == shell && shell != 0 => push(Ev::Shell(w.0 as u32, l.0)),
            _ if m == explorer && explorer != 0 => push(Ev::Explorer),
            _ if m == call && call != 0 => push(Ev::Call(if w.0 == Call::Quit as usize { Call::Quit } else { Call::Show })),
            _ => return DefWindowProcW(h, m, w, l),
        }
        LRESULT(0)
    }
}

pub const CLASS: PCWSTR = w!("SmoothShell");
const HOST: PCWSTR = w!("SmoothShellHost");
/// GUID_ENERGY_SAVER_STATUS of winnt.h: off, on, or on and strict.
const ENERGY_SAVER: GUID = GUID::from_u128(0x550e8400_e29b_41d4_a716_446655440000);

pub fn register() -> Result<()> {
    unsafe {
        let hi = GetModuleHandleW(None)?;
        IDS.set([RegisterWindowMessageW(w!("SHELLHOOK")), RegisterWindowMessageW(w!("TaskbarCreated")), call_message()]);
        for name in [CLASS, HOST] {
            let wc = WNDCLASSW { style: CS_DBLCLKS, lpfnWndProc: Some(proc), hInstance: hi.into(), lpszClassName: name, hCursor: LoadCursorW(None, IDC_ARROW)?, ..Default::default() };
            if RegisterClassW(&wc) == 0 {
                return Err(Error::from_thread());
            }
        }
        Ok(())
    }
}

/// Instances with different data are different programs.
fn home() -> HSTRING {
    smooth_platform::util::data_dir().as_os_str().into()
}
/// Where windows go when they are minimised: each one, and the place of its icon in pixels of the desktop.
static ICONS: Mutex<Vec<(isize, [i16; 4])>> = Mutex::new(vec![]);
/// Let Windows aim its own animation at the icons on the bar.
pub fn aim(at: Vec<(isize, [i16; 4])>) {
    *ICONS.lock().unwrap_or_else(|e| e.into_inner()) = at;
}
/// What Windows hands over when it asks. The numbers are short ones, whatever the documentation of `SHELLHOOKINFO` says: a
/// `RECT` would write over what lies behind it.
#[repr(C)]
struct MinRect {
    window: isize,
    rect: [i16; 4],
}
fn answer(q: &mut MinRect) -> bool {
    let all = ICONS.lock().unwrap_or_else(|e| e.into_inner());
    let icon = all.iter().find(|i| i.0 == q.window);
    icon.map(|i| q.rect = i.1).is_some()
}

/// The window that `listener` posts to, and the window holding the shell hook.
static HEARS: AtomicIsize = AtomicIsize::new(0);
static HOOK: AtomicIsize = AtomicIsize::new(0);
/// Windows asks where a window goes and waits for the answer, but not for long, and our own thread may be waiting for the next
/// frame just then. So the shell hook has a thread of its own, which answers that and passes everything else on.
unsafe extern "system" fn listener(h: HWND, m: u32, w: WPARAM, l: LPARAM) -> LRESULT {
    unsafe {
        if m == WM_CLOSE {
            return LRESULT(0);
        }
        if m == REHOOK {
            let _ = DeregisterShellHookWindow(h);
            let _ = RegisterShellHookWindow(h);
            return LRESULT(0);
        }
        if m != IDS.get()[0] || m == 0 {
            return DefWindowProcW(h, m, w, l);
        }
        let asks = w.0 == HSHELL_GETMINRECT as usize;
        // What it points to is only there during the call.
        let _ = PostMessageW(Some(hwnd(HEARS.load(Ordering::Relaxed))), m, w, if asks { LPARAM(0) } else { l });
        if !asks || InSendMessageEx(None) != ISMEX_SEND {
            return LRESULT(0);
        }
        // Anybody can send a number. The one of Windows points to a place on our own stack, above everything of this call.
        let (mut low, mut high) = (0, 0);
        GetCurrentThreadStackLimits(&mut low, &mut high);
        let (q, here) = (l.0 as *mut MinRect, std::ptr::addr_of!(l) as usize);
        let ours = q.is_aligned() && q.addr() > here.max(low) && q.addr() <= high - size_of::<MinRect>();
        LRESULT((ours && answer(&mut *q)) as isize)
    }
}
/// Hear about windows on a thread of its own. Returns the hook window handle if that works.
fn listen(host: isize) -> Option<isize> {
    HEARS.store(host, Ordering::Relaxed);
    let ids = IDS.get();
    let (ready, wait) = std::sync::mpsc::sync_channel::<isize>(0);
    smooth_platform::util::thread("shell hook", move || unsafe {
        IDS.set(ids);
        let Ok(hi) = GetModuleHandleW(None) else { return };
        let name = w!("SmoothShellHook");
        let wc = WNDCLASSW { lpfnWndProc: Some(listener), hInstance: hi.into(), lpszClassName: name, ..Default::default() };
        RegisterClassW(&wc);
        let Ok(h) = CreateWindowExW(WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE, name, None, WS_POPUP, 0, 0, 0, 0, None, None, Some(hi.into()), None) else { return };
        // See `host`.
        let _ = ChangeWindowMessageFilterEx(h, ids[0], MSGFLT_ALLOW, None);
        if RegisterShellHookWindow(h).as_bool() {
            if ready.send(id(h)).is_ok() {
                let mut msg = MSG::default();
                while GetMessageW(&mut msg, None, 0, 0).0 > 0 {
                    DispatchMessageW(&msg);
                }
                let _ = HOOK.compare_exchange(id(h), 0, Ordering::AcqRel, Ordering::Relaxed);
            }
            let _ = DeregisterShellHookWindow(h);
        }
        let _ = DestroyWindow(h);
    });
    wait.recv_timeout(std::time::Duration::from_secs(2)).ok()
}

/// Re-register the shell hook after Explorer restarts.
pub fn rehook() {
    let h = HOOK.load(Ordering::Acquire);
    if h != 0 {
        unsafe {
            let _ = PostMessageW(Some(hwnd(h)), REHOOK, WPARAM(0), LPARAM(0));
        }
    }
}

/// The window that hears about the system. Never shown.
pub fn host() -> Result<isize> {
    unsafe {
        let hi = GetModuleHandleW(None)?;
        let h = CreateWindowExW(WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE, HOST, &home(), WS_POPUP, 0, 0, 0, 0, None, None, Some(hi.into()), None)?;
        let hook = listen(id(h)).unwrap_or_else(|| {
            let _ = RegisterShellHookWindow(h);
            id(h)
        });
        HOOK.store(hook, Ordering::Release);
        for what in [GUID_CONSOLE_DISPLAY_STATE, GUID_ACTIVE_POWERSCHEME, GUID_DEVICE_POWER_POLICY_VIDEO_BRIGHTNESS, GUID_POWER_SAVING_STATUS, ENERGY_SAVER] {
            let _ = RegisterPowerSettingNotification(h.into(), &what, DEVICE_NOTIFY_WINDOW_HANDLE);
        }
        let _ = WTSRegisterSessionNotification(h, NOTIFY_FOR_THIS_SESSION);
        // Another instance may run without our rights, or with more, and Explorer always runs without those of an administrator.
        for m in IDS.get() {
            let _ = ChangeWindowMessageFilterEx(h, m, MSGFLT_ALLOW, None);
        }
        smooth_platform::clipboard::watch(id(h));
        Ok(id(h))
    }
}

/// A pair of windows for one screen: one covering it that shows things and lets every click through,
/// and one invisible window sized tightly to its active region so fullscreen detectors (such as live
/// wallpaper engines and Windows itself) do not mistake a focused panel for a fullscreen app.
pub fn pair(x: i32, y: i32, w: i32, h: i32) -> Result<(isize, isize)> {
    unsafe {
        let hi = GetModuleHandleW(None)?;
        let common = WS_EX_NOREDIRECTIONBITMAP | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE | WS_EX_TOPMOST;
        let show = CreateWindowExW(common | WS_EX_TRANSPARENT | WS_EX_LAYERED, CLASS, w!(""), WS_POPUP, x, y, w, h, None, None, Some(hi.into()), None)?;
        // On Windows 10 this would take the blur away again.
        if !smooth_platform::util::see_behind(id(show)) {
            let _ = SetLayeredWindowAttributes(show, COLORREF(0), 255, LWA_ALPHA);
        }
        // From Explorer, see `host`.
        let _ = ChangeWindowMessageFilterEx(show, STRIP, MSGFLT_ALLOW, None);
        let input = CreateWindowExW(common, CLASS, &HSTRING::from(smooth_core::APP), WS_POPUP, x, y, 1, 1, None, None, Some(hi.into()), None).inspect_err(|_| destroy(id(show)))?;
        SetWindowRgn(input, Some(CreateRectRgn(0, 0, 0, 0)), false);
        for h in [show, input] {
            // They cover the whole screen, but are not a program in full screen. Without this mark Windows takes them for one,
            // turns on "do not disturb" by itself, and notifications arrive without a sound.
            let _ = SetPropW(h, w!("NonRudeHWND"), Some(HANDLE(1 as _)));
            let on = BOOL(1);
            use windows::Win32::Graphics::Dwm::*;
            let _ = DwmSetWindowAttribute(h, DWMWA_USE_HOSTBACKDROPBRUSH, &on as *const _ as _, 4);
            // Neither shows up in Win+Tab, and "show desktop" leaves them alone.
            let _ = DwmSetWindowAttribute(h, DWMWA_EXCLUDED_FROM_PEEK, &on as *const _ as _, 4);
        }
        Ok((id(show), id(input)))
    }
}
fn takes_front(h: HWND) -> bool {
    unsafe { GetWindowLongW(h, GWL_EXSTYLE) as u32 & WS_EX_NOACTIVATE.0 == 0 }
}
/// Over some Store apps Windows gives the front to nobody but a window that is clicked. So there ours has to be one that a
/// click activates, or nothing on the bar could bring another program forward. Windows looks at this before it tells us of
/// the click.
fn let_click_take_front(h: HWND) {
    let wanted = smooth_platform::wins::front_is_locked();
    if wanted != takes_front(h) {
        unsafe { SetWindowLongW(h, GWL_EXSTYLE, GetWindowLongW(h, GWL_EXSTYLE) ^ WS_EX_NOACTIVATE.0 as i32) };
    }
}
/// Where a window is: `x, y, width, height`.
pub fn bounds(h: isize) -> Option<(i32, i32, i32, i32)> {
    let mut r = RECT::default();
    unsafe { GetWindowRect(hwnd(h), &mut r) }.ok()?;
    Some((r.left, r.top, r.right - r.left, r.bottom - r.top))
}
/// Move and resize a window without activating or redrawing it.
pub fn place(h: isize, x: i32, y: i32, w: i32, h_px: i32) {
    unsafe {
        let _ = SetWindowPos(hwnd(h), None, x, y, w, h_px, SWP_NOZORDER | SWP_NOACTIVATE | SWP_NOREDRAW | SWP_NOOWNERZORDER);
    }
}
/// Let the window take clicks in these rounded boxes (`left, top, right, bottom, radius`) only.
pub fn region(input: isize, origin: (i32, i32), boxes: &[(i32, i32, i32, i32, i32)]) {
    let (ox, oy) = origin;
    unsafe {
        let all = CreateRectRgn(0, 0, 0, 0);
        for (l, t, r, b, q) in boxes {
            let one = CreateRoundRectRgn(*l - ox, *t - oy, *r - ox + 1, *b - oy + 1, *q * 2, *q * 2);
            CombineRgn(Some(all), Some(all), Some(one), RGN_OR);
            let _ = DeleteObject(one.into());
        }
        SetWindowRgn(hwnd(input), Some(all), false);
    }
}
pub fn visible(h: isize, on: bool) {
    unsafe {
        let _ = ShowWindow(hwnd(h), if on { SW_SHOWNOACTIVATE } else { SW_HIDE });
    }
}
pub fn raise(h: isize) {
    unsafe {
        // The picture of what is being dragged stays above us. Behind one that is not topmost we would not be either.
        let top = |w: &HWND| IsWindowVisible(*w).as_bool() && GetWindowLongW(*w, GWL_EXSTYLE) as u32 & WS_EX_TOPMOST.0 != 0;
        let after = FindWindowW(w!("SysDragImage"), None).ok().filter(top).unwrap_or(HWND_TOPMOST);
        let _ = SetWindowPos(hwnd(h), Some(after), 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_NOOWNERZORDER);
    }
}
/// Right below a window of another program, which then has nothing of ours in front of it. If that one stays on top by itself,
/// not being on top is enough. Some do so for a moment only, and to follow them there would be to end up in front again.
pub fn below(h: isize, other: isize) {
    let to = |after| unsafe { SetWindowPos(hwnd(h), Some(after), 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_NOOWNERZORDER) };
    let _ = to(HWND_NOTOPMOST);
    if unsafe { GetWindowLongW(hwnd(other), GWL_EXSTYLE) } as u32 & WS_EX_TOPMOST.0 == 0 {
        let _ = to(hwnd(other));
    }
}
/// Right behind a window that stays on top, and on top of everything else.
pub fn behind(h: isize, other: isize) {
    let _ = unsafe { SetWindowPos(hwnd(h), Some(hwnd(other)), 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_NOOWNERZORDER) };
}
pub fn destroy(h: isize) {
    let _ = HOOK.compare_exchange(h, 0, Ordering::AcqRel, Ordering::Relaxed);
    unsafe {
        let _ = DestroyWindow(hwnd(h));
    }
}
/// Make the thread that owns a window look at the list of events.
pub fn nudge(h: isize) {
    unsafe {
        let _ = PostMessageW(Some(hwnd(h)), WM_NULL, WPARAM(0), LPARAM(0));
    }
}
/// Does one of our windows hold the mouse?
pub fn captured() -> bool {
    unsafe { !GetCapture().is_invalid() }
}
pub fn capture(h: Option<isize>) {
    unsafe {
        match h {
            Some(h) => {
                SetCapture(hwnd(h));
            }
            None => {
                let _ = ReleaseCapture();
            }
        }
    }
}
pub fn cursor_confined() -> bool {
    unsafe {
        let mut r = RECT::default();
        GetClipCursor(&mut r).is_ok() && (r.right - r.left < GetSystemMetrics(SM_CXVIRTUALSCREEN) || r.bottom - r.top < GetSystemMetrics(SM_CYVIRTUALSCREEN))
    }
}
pub fn release_cursor() {
    unsafe {
        let _ = ClipCursor(None);
        if let Ok(arrow) = LoadCursorW(None, IDC_ARROW) {
            SetCursor(Some(arrow));
        }
    }
}
/// Take the keyboard.
pub fn focus(h: isize) {
    unsafe {
        smooth_platform::util::foreground(hwnd(h));
        let _ = SetFocus(Some(hwnd(h)));
    }
}
#[implement(IFrameworkInputPaneHandler)]
struct Pane(isize);
impl IFrameworkInputPaneHandler_Impl for Pane_Impl {
    fn Showing(&self, r: *const RECT, _: BOOL) -> Result<()> {
        push(Ev::Keyboard(self.0, unsafe { r.as_ref() }.map(|r| (r.left, r.top, r.right, r.bottom))));
        Ok(())
    }
    fn Hiding(&self, _: BOOL) -> Result<()> {
        push(Ev::Keyboard(self.0, None));
        Ok(())
    }
}
/// Show or hide the keyboard on the screen. Windows only shows it when there is no other.
pub fn keyboard(h: isize, on: bool) -> Result<bool> {
    use windows::Win32::System::Com::{CoCreateInstance, CLSCTX_INPROC_SERVER};
    use windows::Win32::System::WinRT::IInputPaneInterop;
    use windows::UI::ViewManagement::InputPane;
    unsafe {
        if let Some((pane, id)) = PANE.take() {
            let _ = pane.Unadvise(id);
        }
        let ours: InputPane = factory::<InputPane, IInputPaneInterop>()?.GetForWindow(hwnd(h))?;
        if !on {
            return ours.TryHide();
        }
        // If this fails it still comes, but we do not get out of its way.
        let pane: Result<IFrameworkInputPane> = CoCreateInstance(&FrameworkInputPane, None, CLSCTX_INPROC_SERVER);
        if let Ok(pane) = pane {
            if let Ok(id) = pane.AdviseWithHWND(hwnd(h), &IFrameworkInputPaneHandler::from(Pane(h))) {
                PANE.set(Some((pane, id)));
            }
        }
        ours.TryShow()
    }
}
pub fn held(k: VIRTUAL_KEY) -> bool {
    unsafe { GetKeyState(k.0 as i32) < 0 }
}
unsafe fn ime_string(c: HIMC, kind: IME_COMPOSITION_STRING) -> Option<String> {
    unsafe {
        let bytes = ImmGetCompositionStringW(c, kind, None, 0);
        if bytes < 0 {
            return None;
        }
        if bytes == 0 {
            return Some(String::new());
        }
        let mut buf = vec![0u16; bytes as usize / 2];
        let got = ImmGetCompositionStringW(c, kind, Some(buf.as_mut_ptr() as *mut _), bytes as u32);
        if got < 0 {
            return None;
        }
        buf.truncate(got as usize / 2);
        Some(String::from_utf16_lossy(&buf))
    }
}
fn utf16_to_char_offset(s: &str, utf16_pos: usize) -> usize {
    let mut units = 0;
    for (i, ch) in s.chars().enumerate() {
        if units >= utf16_pos {
            return i;
        }
        units += ch.len_utf16();
    }
    s.chars().count()
}
unsafe fn ime_cursor(c: HIMC, text: &str) -> usize {
    let pos = unsafe { ImmGetCompositionStringW(c, GCS_CURSORPOS, None, 0) };
    if pos <= 0 {
        0
    } else {
        utf16_to_char_offset(text, pos as usize)
    }
}
/// Tell the input method where the caret is, so its candidate window opens next to it.
pub fn caret(h: isize, x: i32, y: i32, height: i32) {
    unsafe {
        let c = ImmGetContext(hwnd(h));
        if !c.is_invalid() {
            let p = POINT { x, y };
            let _ = ImmSetCompositionWindow(c, &COMPOSITIONFORM { dwStyle: CFS_POINT, ptCurrentPos: p, rcArea: Default::default() });
            let _ = ImmSetCandidateWindow(c, &CANDIDATEFORM { dwIndex: 0, dwStyle: CFS_EXCLUDE, ptCurrentPos: p, rcArea: RECT { left: x, top: y, right: x + 1, bottom: y + height + 3 } });
            let _ = ImmReleaseContext(hwnd(h), c);
        }
    }
}
/// Cancel any active input-method composition on this window.
pub fn cancel_ime(h: isize) {
    unsafe {
        let c = ImmGetContext(hwnd(h));
        if !c.is_invalid() {
            let _ = ImmNotifyIME(c, NI_COMPOSITIONSTR, CPS_CANCEL, 0);
            let _ = ImmReleaseContext(hwnd(h), c);
        }
    }
}

/// Whether an instance is running and has come far enough to be spoken to.
pub fn there() -> bool {
    unsafe { FindWindowW(HOST, &home()).is_ok() }
}
/// Send a request to the instance that is already running.
pub fn call(c: Call) -> Option<u32> {
    unsafe {
        let h = FindWindowW(HOST, &home()).ok()?;
        let mut pid = 0;
        GetWindowThreadProcessId(h, Some(&mut pid));
        let _ = AllowSetForegroundWindow(pid);
        PostMessageW(Some(h), call_message(), WPARAM(c as usize), LPARAM(0)).ok().map(|_| pid)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn a_window_goes_to_its_icon() {
        let icon = [-640, 50, -610, 80];
        aim(vec![(10, icon)]);
        let ask = |window| {
            let mut q = MinRect { window, rect: [1, 2, 3, 4] };
            (answer(&mut q), q.rect)
        };
        assert_eq!((ask(10), ask(20)), ((true, icon), (false, [1, 2, 3, 4])));
        // What is not sent by Windows is not touched, wherever it points to.
        IDS.set([0xc123, 0, 0]);
        let mut q = MinRect { window: 10, rect: [0; 4] };
        for l in [0, 8, &raw mut q as isize] {
            let done = unsafe { listener(HWND::default(), 0xc123, WPARAM(HSHELL_GETMINRECT as usize), LPARAM(l)) };
            assert_eq!((done.0, q.rect), (0, [0; 4]));
        }
        IDS.set([0; 3]);
        aim(vec![]);
    }
    #[test]
    fn utf16_cursor_handles_cjk_and_surrogates() {
        assert_eq!(utf16_to_char_offset("hai'hao", 3), 3);
        assert_eq!(utf16_to_char_offset("明天下午", 2), 2);
        assert_eq!(utf16_to_char_offset("a😀b", 3), 2);
        assert_eq!(utf16_to_char_offset("a😀b", 4), 3);
        assert_eq!(utf16_to_char_offset("a😀b", 99), 3);
    }
    #[test]
    fn small_steps_of_a_touchpad_add_up() {
        let mut q = VecDeque::new();
        let step = |delta| Ev::Wheel(1, Wheel { delta, fine: true }, 20, 30);
        (0..120).for_each(|_| queue(&mut q, step(-1)));
        queue(&mut q, step(1));
        let all: Vec<_> = q.iter().map(|e| if let Ev::Wheel(_, w, ..) = e { w.delta } else { 0 }).collect();
        assert_eq!(all, [-120, 1], "turning back is a step of its own");
    }
    #[test]
    fn a_notch_scrolls_as_far_as_windows_says() {
        let notch = |lines| Wheel { delta: -120, fine: false }.distance(lines, 500.0);
        assert_eq!((notch(0), notch(3), notch(6), notch(u32::MAX)), (0.0, 92.0, 184.0, 500.0));
    }
}
