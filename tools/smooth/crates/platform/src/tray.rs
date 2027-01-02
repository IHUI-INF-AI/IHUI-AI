//! Notification-area icons. Programs send them to whatever window is called `Shell_TrayWnd`;
//! this one stands in front of Explorer's, keeps a copy, and passes every message on.
use crate::image::{self, Pixels};
use crate::util::{hwnd, id, text};
use crate::Post;
use smooth_core::config::tray_key;
use std::cell::{Cell, RefCell};
use std::collections::{HashMap, HashSet};
use std::ffi::c_void;
use std::sync::atomic::{AtomicIsize, Ordering::Relaxed};
use std::sync::{Arc, Mutex, OnceLock};
use windows::core::*;
use windows::Win32::Foundation::*;
use windows::Win32::System::DataExchange::COPYDATASTRUCT;
use windows::Win32::System::LibraryLoader::{GetModuleHandleW, GetProcAddress, LoadLibraryExW, LOAD_LIBRARY_SEARCH_SYSTEM32};
use windows::Win32::UI::Controls::{WM_MOUSEHOVER, WM_MOUSELEAVE};
use windows::Win32::UI::Input::KeyboardAndMouse::GetDoubleClickTime;
use windows::Win32::UI::Shell::*;
use windows::Win32::UI::WindowsAndMessaging::*;

#[derive(Clone, Debug, Default, PartialEq)]
pub struct Icon {
    pub hwnd: isize,
    pub uid: u32,
    guid: u128,
    /// Window handles, list positions and tooltips can all change during a session.
    pub pin_key: String,
    pub tip: String,
    pub image: Option<std::sync::Arc<Pixels>>,
    pub hidden: bool,
    callback: u32,
    version: u32,
}

impl Icon {
    pub fn available(&self) -> bool {
        !self.hidden && !self.of_windows() && self.image.is_some()
    }

    /// Volume, network, battery, notifications and microphone, which Windows itself puts there.
    pub fn of_windows(&self) -> bool {
        // Windows shell notification-area icons share `-23E3-4229-82C1-E41CB67D5B9C`.
        const TAIL: u128 = 0x9C5B_7DB6_1CE4_C182_4229_23E3;
        self.guid >> 32 == TAIL && matches!(self.guid as u32, 0x7820_AE73..=0x7820_AE76 | 0x7820_AE82)
    }

    fn matches(&self, guid: u128, hwnd: isize, uid: u32) -> bool {
        if guid != 0 {
            self.guid == guid
        } else {
            self.guid == 0 && self.hwnd == hwnd && self.uid == uid
        }
    }
}

fn pin_key(r: &Request, by_guid: bool) -> String {
    if by_guid {
        return format!("guid:{:032x}", r.guid);
    }
    let h = hwnd(r.hwnd);
    if let Some(path) = crate::util::process_path(crate::wins::pid(h)) {
        return tray_key(&format!("app:{}", crate::util::file_stem(&path).to_lowercase()), r.uid);
    }
    // A higher-integrity process may not allow a query for its executable.
    let mut name = [0u16; 256];
    let len = unsafe { GetClassNameW(h, &mut name) };
    tray_key(&format!("class:{}", String::from_utf16_lossy(&name[..len as usize])), r.uid)
}

/// If another live icon already uses `base`, pick the lowest free slot (`<base>#2`, `<base>#3`, …)
/// so multiple icons from the same program can be pinned, hidden and ordered separately.
fn unique_pin_key(list: &[Icon], base: String) -> String {
    if !list.iter().any(|i| i.pin_key == base) {
        return base;
    }
    (2u32..).map(|n| format!("{base}#{n}")).find(|k| !list.iter().any(|i| i.pin_key == *k)).unwrap()
}

#[derive(Clone, Debug, PartialEq)]
pub enum Event {
    Icons(Vec<Icon>),
    /// The small pictures programs put on their taskbar buttons, most often a number.
    Badges(Badges),
    /// How far they are with something, by window.
    Progress(HashMap<isize, Progress>),
    /// An old-style balloon: icon owner, title, text.
    Balloon {
        hwnd: isize,
        title: String,
        body: String,
        /// Unknown when it was there before us.
        icon: Option<Icon>,
    },
}

/// By window.
pub type Badges = HashMap<isize, Arc<Pixels>>;

/// How far a program is, such as with copying files, as it tells its taskbar button.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Progress {
    pub percent: u8,
    pub pace: Pace,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Pace {
    Going,
    Paused,
    Failed,
}

/// One request to add, change or remove an icon, as it travels between processes.
#[derive(Clone, Debug, PartialEq)]
struct Request {
    what: u32,
    hwnd: isize,
    uid: u32,
    flags: u32,
    callback: u32,
    hicon: isize,
    tip: String,
    state: u32,
    mask: u32,
    info: String,
    version: u32,
    title: String,
    guid: u128,
}
impl Request {
    /// The GUID, if it says that it names its icon by one.
    fn named(&self) -> u128 {
        if self.flags & NIF_GUID.0 != 0 {
            self.guid
        } else {
            0
        }
    }
    fn has_balloon(&self) -> bool {
        // Some programs probe the tray with text but no icon. A number alone
        // only means something together with the window that owns it.
        self.what <= MODIFY && self.flags & NIF_INFO.0 != 0 && !self.info.is_empty() && (self.hwnd != 0 || self.named() != 0)
    }
}
fn parse(b: &[u8]) -> Option<Request> {
    let u = |at: usize| b.get(at..at + 4).map(|x| u32::from_le_bytes(x.try_into().unwrap()));
    let s = |at: usize, n: usize| b.get(at..at + n * 2).map(|x| text(&x.as_chunks::<2>().0.iter().map(|c| u16::from_le_bytes(*c)).collect::<Vec<_>>())).unwrap_or_default();
    if u(0)? != 0x3475_3423 {
        return None;
    }
    const N: usize = 8;
    Some(Request {
        what: u(4)?,
        // Handles travel as 32 bits and are sign-extended.
        hwnd: u(N + 4)? as i32 as isize,
        uid: u(N + 8)?,
        flags: u(N + 12)?,
        callback: u(N + 16)?,
        hicon: u(N + 20)? as i32 as isize,
        tip: s(N + 24, 128),
        state: u(N + 280).unwrap_or(0),
        mask: u(N + 284).unwrap_or(0),
        info: s(N + 288, 256),
        version: u(N + 800).unwrap_or(0),
        title: s(N + 804, 64),
        guid: b.get(N + 936..N + 952).map_or(0, |x| u128::from_le_bytes(x.try_into().unwrap())),
    })
}

/// An icon and its place on screen.
struct Located {
    hwnd: isize,
    uid: u32,
    guid: u128,
    place: RECT,
}
impl Located {
    fn new(i: &Icon, place: RECT) -> Self {
        Self { hwnd: i.hwnd, uid: i.uid, guid: i.guid, place }
    }
}
/// The one under the pointer, and the one clicked last: its menu stays after the pointer has gone.
static HOVERED: Mutex<Option<Located>> = Mutex::new(None);
static CLICKED: Mutex<Option<Located>> = Mutex::new(None);

/// A program asks where its icon is (`Shell_NotifyIconGetRect`), often to put a menu there. It asks
/// twice, for the corner and for the size. Explorer would name a place on its hidden taskbar.
/// Questions about icons that nobody touches still go to Explorer.
fn whereabouts(b: &[u8], icon: &Located) -> Option<isize> {
    let u = |at: usize| b.get(at..at + 4).map(|x| u32::from_le_bytes(x.try_into().unwrap()));
    if u(0)? != 0x3475_3423 {
        return None;
    }
    let guid = u128::from_le_bytes(b.get(24..40)?.try_into().unwrap());
    let same = if guid != 0 { guid == icon.guid } else { (u(16)? as i32 as isize, u(20)?) == (icon.hwnd, icon.uid) };
    let (x, y) = match u(4)? {
        1 => (icon.place.left, icon.place.top),
        2 => (icon.place.right - icon.place.left, icon.place.bottom - icon.place.top),
        _ => return None,
    };
    same.then_some(((y as i16 as i32) << 16 | x as u16 as i32) as isize)
}

const ADD: u32 = 0;
const MODIFY: u32 = 1;
const DELETE: u32 = 2;
const SETVERSION: u32 = 4;

/// Apply a request. Returns whether the list changed, or `None` if there was no such icon.
fn apply(list: &mut Vec<Icon>, r: &Request, image: impl Fn(isize) -> Option<Pixels>, alive: impl Fn(isize) -> bool, removed: impl FnOnce(Icon)) -> Option<bool> {
    let guid = r.named();
    // A program may have an icon named by GUID and one by number, with the same number in both. Only when a change fits none
    // of them is it for the one whose GUID was left out this time.
    let same = |i: &Icon| guid == 0 && r.what != ADD && (i.hwnd, i.uid) == (r.hwnd, r.uid);
    let at = list.iter().position(|i| i.matches(guid, r.hwnd, r.uid)).or_else(|| list.iter().position(same));
    match r.what {
        DELETE => at.map(|i| {
            removed(list.remove(i));
            true
        }),
        SETVERSION => at.map(|i| {
            // Clicks are sent from a copy of the list, which has to learn it too.
            std::mem::replace(&mut list[i].version, r.version) != r.version
        }),
        ADD | MODIFY => {
            if r.what == MODIFY && at.is_none() {
                return None;
            }
            let i = at.unwrap_or_else(|| {
                // Drop icons whose window is already gone, so an app that crashes and restarts
                // before the next 2-second sweep keeps its original pin key instead of getting `#2`.
                list.retain(|i| alive(i.hwnd));
                let key = unique_pin_key(list, pin_key(r, guid != 0));
                list.push(Icon { hwnd: r.hwnd, uid: r.uid, guid, pin_key: key, ..Default::default() });
                list.len() - 1
            });
            let before = list[i].clone();
            let o = &mut list[i];
            // A program that names its icon by GUID may leave its window out of later requests.
            // Keep the one we know, or the icon is taken for dead and removed.
            if r.hwnd != 0 {
                (o.hwnd, o.uid) = (r.hwnd, r.uid);
            }
            if r.flags & NIF_MESSAGE.0 != 0 {
                o.callback = r.callback;
            }
            if r.flags & NIF_TIP.0 != 0 {
                o.tip = r.tip.clone();
            }
            if r.flags & NIF_ICON.0 != 0 {
                // No picture is one half of blinking. The icon keeps its place until the other half comes.
                if let (0, Some(p)) = (r.hicon, &mut o.image) {
                    std::sync::Arc::make_mut(p).bgra.fill(0);
                } else if let Some(p) = image(r.hicon) {
                    if o.image.as_deref() != Some(&p) {
                        o.image = Some(p.into());
                    }
                }
            }
            if r.flags & NIF_STATE.0 != 0 && r.mask & NIS_HIDDEN.0 != 0 {
                o.hidden = r.state & NIS_HIDDEN.0 != 0;
            }
            Some(before != list[i] || at.is_none())
        }
        _ => Some(false),
    }
}

fn remember_icon(retired: &mut Vec<Icon>, icon: &Icon) {
    if icon.image.is_none() {
        return;
    }
    retired.retain(|i| i.pin_key != icon.pin_key);
    if retired.len() >= 64 {
        retired.remove(0);
    }
    retired.push(icon.clone());
}

/// Some programs remove their icon and add it again without a picture for a moment (WeCom does).
/// Keep what the same icon showed last time instead of making it vanish.
fn reuse_icon(retired: &[Icon], icon: &mut Icon) -> bool {
    let Some(old) = retired.iter().rev().find(|i| i.pin_key == icon.pin_key) else { return false };
    let mut changed = false;
    if icon.image.is_none() && old.image.is_some() {
        icon.image = old.image.clone();
        changed = true;
    }
    if icon.tip.is_empty() && !old.tip.is_empty() {
        icon.tip = old.tip.clone();
        changed = true;
    }
    if icon.callback == 0 && old.callback != 0 {
        icon.callback = old.callback;
        changed = true;
    }
    if icon.version == 0 && old.version != 0 {
        icon.version = old.version;
        changed = true;
    }
    changed
}

/// A program that was running before us sent its icon to Explorer, and may from then on only change it. Such a change can say
/// all there is to know, and then the icon is taken over.
fn adopt(list: &mut Vec<Icon>, r: &Request, image: impl Fn(isize) -> Option<Pixels>, alive: impl Fn(isize) -> bool) -> bool {
    let all = NIF_MESSAGE.0 | NIF_ICON.0;
    r.hwnd != 0 && r.flags & all == all && apply(list, &Request { what: ADD, ..r.clone() }, image, alive, drop) == Some(true)
}

/// On TaskbarCreated some programs (e.g. Proton VPN) delete their icon before adding it
/// again. The delete can come to us and the add go to Explorer's new window.
#[derive(Default)]
struct Restart {
    bar: isize,
    wait: u8,
    removed: Vec<Removed>,
}
struct Removed {
    guid: u128,
    hwnd: isize,
    uid: u32,
    pid: u32,
}
impl Restart {
    fn remember(&mut self, i: &Icon, owner: impl Fn(isize) -> u32) {
        // A delete can precede the first tick of a restart. Ignore ordinary deletes
        // while the taskbar from the last tick is still alive.
        if !i.available() || (self.wait == 0 && owner(self.bar) != 0) {
            return;
        }
        let pid = owner(i.hwnd);
        if pid != 0 && pid != std::process::id() {
            self.removed.push(Removed { guid: i.guid, hwnd: i.hwnd, uid: i.uid, pid });
        }
    }

    /// Once the new taskbar has settled, ask only owners whose icons never came back.
    fn tick(&mut self, bar: isize, in_front: bool, icons: &[Icon], pid: impl Fn(isize) -> u32) -> Vec<isize> {
        if bar != self.bar {
            self.bar = bar;
            self.wait = 2;
            return vec![];
        }
        if self.wait == 0 {
            self.removed.clear();
            return vec![];
        }
        self.wait -= 1;
        if self.wait > 0 {
            return vec![];
        }
        let mut ask = vec![];
        for r in self.removed.drain(..) {
            if bar == 0 || !in_front || icons.iter().any(|i| i.matches(r.guid, r.hwnd, r.uid)) {
                continue;
            }
            if !ask.contains(&r.hwnd) && pid(r.hwnd) == r.pid {
                ask.push(r.hwnd);
            }
        }
        ask
    }
}

/// The routine retries ask only programs without an icon, not ones that would take it away and add it
/// again. After Explorer was in front, existing icons also need a one-time refresh.
fn without_icon(windows: impl IntoIterator<Item = isize>, icons: &[Icon], who: impl Fn(isize) -> (u32, isize)) -> Vec<isize> {
    let known: Vec<_> = icons.iter().map(|i| who(i.hwnd)).chain([(std::process::id(), 0)]).collect();
    windows.into_iter().filter(|w| !known.contains(&who(*w))).collect()
}
/// Who answers for the icon of a window: its program. Only the windows of Explorer know nothing of each other, such as those
/// for Bluetooth and the volume, so there each answers for itself.
fn who(explorer: u32, pid: impl Fn(isize) -> u32) -> impl Fn(isize) -> (u32, isize) {
    move |w| match pid(w) {
        p if p == explorer => (p, w),
        p => (p, 0),
    }
}

/// How often each window was asked for its icon. Most programs never had one, so there has to be an end to it. What is new
/// since is asked like any other.
#[derive(Default)]
struct Asked(HashMap<isize, u8>);
const TRIES: u8 = 8;
impl Asked {
    /// May this one be asked once more?
    fn again(&mut self, w: isize) -> bool {
        let n = self.0.entry(w).or_default();
        let more = *n < TRIES;
        *n += more as u8;
        more
    }
    /// `windows` are all there are; the others are forgotten.
    fn missing(&mut self, windows: Vec<isize>, icons: &[Icon], who: impl Fn(isize) -> (u32, isize)) -> Vec<isize> {
        let there: HashSet<isize> = windows.iter().copied().collect();
        self.0.retain(|w, _| there.contains(w));
        without_icon(windows, icons, who).into_iter().filter(|w| self.again(*w)).collect()
    }
}

/// Keep the badge of a window, or take it away. Says whether anything changed.
fn put_badge(all: &mut Badges, window: isize, image: Option<Pixels>) -> bool {
    match image {
        Some(p) if all.get(&window).is_some_and(|old| **old == p) => false,
        Some(p) => {
            all.insert(window, p.into());
            true
        }
        None => all.remove(&window).is_some(),
    }
}

/// Keep what a window says about its progress. Says whether anything changed that can be seen.
fn put_progress(all: &mut HashMap<isize, Progress>, window: isize, m: u32, l: isize) -> bool {
    let was = all.get(&window).copied();
    let now = match (m, TBPFLAG(l as i32)) {
        // A number alone starts it, too.
        (DONE, _) => Some(Progress { percent: (l.clamp(0, WHOLE) * 100 / WHOLE) as u8, pace: was.map_or(Pace::Going, |p| p.pace) }),
        (_, TBPF_NORMAL) => Some(Progress { percent: was.map_or(0, |p| p.percent), pace: Pace::Going }),
        (_, TBPF_PAUSED) => Some(Progress { percent: was.map_or(100, |p| p.percent), pace: Pace::Paused }),
        (_, TBPF_ERROR) => Some(Progress { percent: was.map_or(100, |p| p.percent), pace: Pace::Failed }),
        // Finished, or at work without knowing for how long.
        _ => None,
    };
    match now {
        Some(p) => all.insert(window, p),
        None => all.remove(&window),
    };
    was != now
}

struct Host {
    icons: Vec<Icon>,
    badges: Badges,
    progress: HashMap<isize, Progress>,
    post: Post<Event>,
    restart: Restart,
    asked: Asked,
    /// The last picture of icons that were removed, in case they come back without one.
    retired: Vec<Icon>,
    /// How many of `CALLS` are over.
    calls: usize,
}
impl Host {
    /// The windows to be asked for their icon once more.
    fn missing(&mut self) -> Vec<isize> {
        let explorer = explorer().map_or(0, crate::wins::pid);
        self.asked.missing(owners(), &self.icons, who(explorer, window_pid))
    }
}
thread_local!(static HOST: RefCell<Option<Host>> = const { RefCell::new(None) });
static WINDOW: AtomicIsize = AtomicIsize::new(0);

fn explorer() -> Option<HWND> {
    crate::taskbar::explorer_bars().into_iter().next()
}
/// Explorer sends this to whichever window is called `Shell_TrayWnd` while it starts its taskbar.
/// Forwarded with `SendMessage`, Explorer runs the startup inside our synchronous send and
/// aborts; posted, Explorer handles it in its own loop, as it expects.
const START_TASKBAR: u32 = 0x574;
fn forward(m: u32, w: WPARAM, l: LPARAM) -> LRESULT {
    let Some(h) = explorer() else { return LRESULT(0) };
    if m == START_TASKBAR {
        let _ = unsafe { PostMessageW(Some(h), m, w, l) };
        return LRESULT(0);
    }
    pass(h, m, w, l)
}
fn pass(h: HWND, m: u32, w: WPARAM, l: LPARAM) -> LRESULT {
    let mut out = 0usize;
    unsafe {
        SendMessageTimeoutW(h, m, w, l, SMTO_ABORTIFHUNG | SMTO_NOTIMEOUTIFNOTHUNG, 1500, Some(&mut out));
    }
    LRESULT(out as isize)
}

#[repr(C)]
#[derive(Clone, Copy)]
struct AppBarDataV2 {
    size: u32,
    hwnd: u32,
    callback: u32,
    edge: u32,
    rect: RECT,
    param: i64,
}

#[repr(C)]
#[derive(Clone, Copy)]
struct AppBarMsg {
    data: AppBarDataV2,
    message: u32,
    _pad0: u32,
    shared: i64,
    source_pid: u32,
    _pad1: u32,
}

type FarProc = unsafe extern "system" fn() -> isize;
type ShAllocSharedFn = unsafe extern "system" fn(*const c_void, u32, u32) -> *mut c_void;
type ShLockSharedFn = unsafe extern "system" fn(*mut c_void, u32) -> *mut c_void;
type ShUnlockSharedFn = unsafe extern "system" fn(*mut c_void) -> BOOL;
type ShFreeSharedFn = unsafe extern "system" fn(*mut c_void, u32) -> BOOL;

struct ShShared {
    alloc: ShAllocSharedFn,
    lock: ShLockSharedFn,
    unlock: ShUnlockSharedFn,
    free: ShFreeSharedFn,
}

fn sh_shared() -> Option<&'static ShShared> {
    static API: OnceLock<Option<ShShared>> = OnceLock::new();
    API.get_or_init(|| unsafe {
        let m = LoadLibraryExW(w!("shlwapi.dll"), None, LOAD_LIBRARY_SEARCH_SYSTEM32).ok()?;
        let alloc = std::mem::transmute::<FarProc, ShAllocSharedFn>(GetProcAddress(m, s!("SHAllocShared"))?);
        let lock = std::mem::transmute::<FarProc, ShLockSharedFn>(GetProcAddress(m, s!("SHLockShared"))?);
        let unlock = std::mem::transmute::<FarProc, ShUnlockSharedFn>(GetProcAddress(m, s!("SHUnlockShared"))?);
        let free = std::mem::transmute::<FarProc, ShFreeSharedFn>(GetProcAddress(m, s!("SHFreeShared"))?);
        Some(ShShared { alloc, lock, unlock, free })
    })
    .as_ref()
}

fn appbar_needs_remarshal(cb_data: u32, msg: &AppBarMsg) -> bool {
    cb_data as usize == size_of::<AppBarMsg>() && msg.data.size as usize == size_of::<AppBarDataV2>() && msg.shared != 0 && msg.source_pid != 0
}

/// Explorer's taskbar is set to hide itself while ours is there, but it never comes back at the edge. Told that it waits
/// there, Windows Terminal leaves a gap for it when maximised, and so does Chromium, which asks for the state as well.
unsafe fn answer_appbar(w: WPARAM, c: &COPYDATASTRUCT) -> LRESULT {
    let answer = unsafe { forward_appbar(w, c) };
    if answer.0 == 0 || c.lpData.is_null() || c.cbData as usize != size_of::<AppBarMsg>() || !crate::taskbar::hidden() {
        return answer;
    }
    told(&unsafe { std::ptr::read_unaligned(c.lpData as *const AppBarMsg) }, answer, crate::taskbar::explorer_bars)
}
/// The answer of Explorer without its hidden taskbar. Bars of other programs that hide are a different matter.
fn told(msg: &AppBarMsg, answer: LRESULT, bars: impl Fn() -> Vec<HWND>) -> LRESULT {
    match msg.message {
        ABM_GETAUTOHIDEBAR | ABM_GETAUTOHIDEBAREX if names(answer, &bars()) => LRESULT(0),
        ABM_GETSTATE if msg.data.param != crate::taskbar::OURSELVES as i64 => LRESULT(answer.0 & !(ABS_AUTOHIDE as isize)),
        _ => answer,
    }
}
/// Is a window among these? Only the lower half of a handle counts, and an answer may bring no more along.
fn names(answer: LRESULT, bars: &[HWND]) -> bool {
    bars.iter().any(|b| id(*b) as u32 == answer.0 as u32)
}

/// `SHAppBarMessage` allocates its shared `APPBARDATA` block for whichever process owns the
/// topmost `Shell_TrayWnd` (us). Re-allocate it for Explorer's process before forwarding so
/// in-process, elevated, and third-party AppBar calls (`ABM_QUERYPOS`, `ABM_SETPOS`, etc.) all
/// succeed and receive Explorer's updated rectangle back.
unsafe fn forward_appbar(w: WPARAM, c: &COPYDATASTRUCT) -> LRESULT {
    let raw = || forward(WM_COPYDATA, w, LPARAM(c as *const _ as isize));
    if c.lpData.is_null() || c.cbData as usize != size_of::<AppBarMsg>() {
        return raw();
    }
    let mut msg = unsafe { std::ptr::read_unaligned(c.lpData as *const AppBarMsg) };
    if !appbar_needs_remarshal(c.cbData, &msg) {
        return raw();
    }
    let (Some(eh), Some(sh)) = (explorer(), sh_shared()) else {
        return raw();
    };
    let mut explorer_pid = 0u32;
    unsafe { GetWindowThreadProcessId(eh, Some(&mut explorer_pid)) };
    if explorer_pid == 0 {
        return raw();
    }
    let old = unsafe { (sh.lock)(msg.shared as *mut c_void, msg.source_pid) };
    if old.is_null() {
        return raw();
    }
    let new_h = unsafe { (sh.alloc)(old, size_of::<AppBarDataV2>() as u32, explorer_pid) };
    if new_h.is_null() {
        unsafe {
            let _ = (sh.unlock)(old);
        }
        return raw();
    }
    msg.shared = new_h as isize as i64;
    msg.source_pid = explorer_pid;
    let fwd = COPYDATASTRUCT { dwData: c.dwData, cbData: size_of::<AppBarMsg>() as u32, lpData: &mut msg as *mut _ as *mut c_void };
    let mut out = 0usize;
    let sent = unsafe { SendMessageTimeoutW(eh, WM_COPYDATA, w, LPARAM(&fwd as *const _ as isize), SMTO_ABORTIFHUNG | SMTO_NOTIMEOUTIFNOTHUNG, 1500, Some(&mut out)) };
    if sent.0 != 0 {
        let back = unsafe { (sh.lock)(new_h, explorer_pid) };
        if !back.is_null() {
            unsafe {
                std::ptr::copy_nonoverlapping(back as *const u8, old as *mut u8, size_of::<AppBarDataV2>());
                let _ = (sh.unlock)(back);
            }
        }
    }
    unsafe {
        let _ = (sh.free)(new_h, explorer_pid);
        let _ = (sh.unlock)(old);
    }
    LRESULT(out as isize)
}

/// Programs look on the first taskbar for the window that keeps the list of tasks. Without it `ITaskbarList` refuses to
/// work at all, which some programs do not survive.
const TASKS: PCWSTR = w!("TaskbandHWND");
/// Where the one of Explorer is noted on its taskbar while ours takes its place.
const REAL: PCWSTR = w!("Smooth.Tasks");
/// The class of ours, and the window itself.
const OURS: &str = "SmoothTasks";
static LIST: AtomicIsize = AtomicIsize::new(0);
/// `ITaskbarList3::SetOverlayIcon`: a window and its icon. Like the icons themselves, not documented.
const OVERLAY: u32 = WM_USER + 79;
/// How far it is, out of `WHOLE`, and how it is going (`SetProgressValue`, `SetProgressState`).
const DONE: u32 = WM_USER + 64;
const PACE: u32 = WM_USER + 65;
const WHOLE: isize = 65534;

/// A list of tasks that is there and not ours, nor that of a copy before.
unsafe fn foreign(h: HANDLE) -> Option<HWND> {
    let h = HWND(h.0);
    (unsafe { IsWindow(Some(h)) }.as_bool() && crate::wins::class(h) != OURS).then_some(h)
}
unsafe fn noted(bar: HWND) -> Option<HWND> {
    unsafe { foreign(GetPropW(bar, REAL)) }
}
/// Explorer's own list of tasks. It has a new one whenever it starts again.
fn real_tasks() -> Option<HWND> {
    thread_local!(static KNOWN: Cell<isize> = const { Cell::new(0) });
    let known = hwnd(KNOWN.get());
    unsafe {
        if IsWindow(Some(known)).as_bool() {
            return Some(known);
        }
        let bar = explorer()?;
        let real = noted(bar).or_else(|| foreign(GetPropW(bar, TASKS)))?;
        KNOWN.set(id(real));
        Some(real)
    }
}
/// Explorer can lift its taskbar to where no other program may follow, and then it is the first one that programs find.
/// So it names our list of tasks as well. What it had is noted beside it, for whoever has to put it back.
unsafe fn stand_in(ours: isize) {
    unsafe {
        let Some(bar) = explorer().filter(|_| ours != 0) else { return };
        let now = GetPropW(bar, TASKS);
        if now.0 as isize == ours {
            return;
        }
        if let Some(real) = foreign(now) {
            let _ = SetPropW(bar, REAL, Some(HANDLE(real.0)));
        }
        if noted(bar).is_some() {
            let _ = SetPropW(bar, TASKS, Some(HANDLE(ours as _)));
        }
    }
}
/// Give Explorer its own list of tasks back. Safe to call at any time, from any process.
pub fn return_tasks() {
    unsafe {
        let Some(bar) = explorer() else { return };
        if let Some(real) = noted(bar).filter(|_| foreign(GetPropW(bar, TASKS)).is_none()) {
            let _ = SetPropW(bar, TASKS, Some(HANDLE(real.0)));
        }
        let _ = RemovePropW(bar, REAL);
    }
}

/// Stands in for Explorer's list of tasks: looks at the badges and passes everything on, so Explorer has them too.
unsafe extern "system" fn tasks_proc(h: HWND, m: u32, w: WPARAM, l: LPARAM) -> LRESULT {
    if m < WM_USER {
        return unsafe { DefWindowProcW(h, m, w, l) };
    }
    if let DONE | PACE = m {
        let news = HOST.with_borrow_mut(|host| {
            let host = host.as_mut()?;
            put_progress(&mut host.progress, w.0 as isize, m, l.0).then(|| (host.post.clone(), host.progress.clone()))
        });
        if let Some((post, all)) = news {
            post(Event::Progress(all));
        }
    }
    if m == OVERLAY {
        // The icon belongs to the program and may be gone once it has its answer.
        let image = if l.0 != 0 && badges_wanted() { image::from_hicon(HICON(l.0 as _)) } else { None };
        badges(|all| put_badge(all, w.0 as isize, image));
    }
    real_tasks().map_or(LRESULT(0), |real| pass(real, m, w, l))
}
/// Change them, and tell if anything did.
fn badges(change: impl FnOnce(&mut Badges) -> bool) {
    let news = HOST.with_borrow_mut(|host| {
        let host = host.as_mut()?;
        change(&mut host.badges).then(|| (host.post.clone(), host.badges.clone()))
    });
    if let Some((post, all)) = news {
        post(Event::Badges(all));
    }
}
/// "Show badges on taskbar apps" in the settings of Windows.
pub(crate) fn badges_wanted() -> bool {
    use windows::Win32::System::Registry::HKEY_CURRENT_USER;
    crate::util::reg_u32(HKEY_CURRENT_USER, r"Software\Microsoft\Windows\CurrentVersion\Explorer\Advanced", "TaskbarBadges") != Some(0)
}

const RAISE: usize = 1;
const CALL: usize = 2;
/// Not every program hears the first call, above all while Windows is still starting. Seconds between the ones after it.
const CALLS: [u32; 3] = [3, 12, 40];
/// Somebody looks at the icons, and one may be missing.
const LOOK: usize = 3;

/// Windows that may have an icon. Many programs keep it in one that only takes messages, which no broadcast reaches.
fn owners() -> Vec<isize> {
    let mut all = crate::wins::all();
    let mut last = None;
    while let Ok(h) = unsafe { FindWindowExW(Some(HWND_MESSAGE), last, None, None) } {
        all.push(h);
        last = Some(h);
        // The order can change while we walk through it.
        if all.len() > 20_000 {
            break;
        }
    }
    all.into_iter().map(id).collect()
}
/// Ask programs to add their icon again. Posted, so one that hangs cannot hold us up.
fn call(owners: Vec<isize>) {
    let created = unsafe { RegisterWindowMessageW(w!("TaskbarCreated")) };
    for w in owners {
        let _ = unsafe { PostMessageW(Some(hwnd(w)), created, WPARAM(0), LPARAM(0)) };
    }
}

unsafe extern "system" fn proc(h: HWND, m: u32, w: WPARAM, l: LPARAM) -> LRESULT {
    unsafe {
        match m {
            WM_COPYDATA => {
                let c = &*(l.0 as *const COPYDATASTRUCT);
                if c.dwData == 3 && !c.lpData.is_null() {
                    let bytes = std::slice::from_raw_parts(c.lpData as *const u8, c.cbData as usize);
                    let look = |i: &Mutex<Option<Located>>| i.lock().unwrap().as_ref().and_then(|i| whereabouts(bytes, i));
                    if let Some(at) = look(&HOVERED).or_else(|| look(&CLICKED)) {
                        return LRESULT(at);
                    }
                }
                let through = if c.dwData == 0 { answer_appbar(w, c) } else { forward(m, w, l) };
                if c.dwData != 1 || c.lpData.is_null() {
                    return through;
                }
                let bytes = std::slice::from_raw_parts(c.lpData as *const u8, c.cbData as usize);
                let Some(r) = parse(bytes) else { return through };
                let mut ok = through;
                let mut events = vec![];
                let mut ask = vec![];
                let mut fallback = None;
                HOST.with_borrow_mut(|host| {
                    let Some(host) = host else { return };
                    let Host { icons, post, restart, retired, asked, .. } = host;
                    let image = |i| image::from_hicon(HICON(i as _));
                    let result = apply(&mut *icons, &r, image, crate::wins::exists, |i| {
                        remember_icon(retired, &i);
                        restart.remember(&i, window_pid);
                    });
                    match result {
                        Some(mut changed) => {
                            ok = LRESULT(1);
                            if r.what <= MODIFY {
                                let by_guid = r.flags & NIF_GUID.0 != 0 && r.guid != 0;
                                let key = pin_key(&r, by_guid);
                                if let Some(icon) = icons.iter_mut().find(|i| i.pin_key == key) {
                                    if reuse_icon(retired, icon) {
                                        changed = true;
                                    }
                                    if icon.image.is_none() && r.flags & NIF_ICON.0 != 0 && r.hicon == 0 {
                                        fallback = Some((key, icon.hwnd));
                                    }
                                }
                            }
                            if changed {
                                events.push((post.clone(), Event::Icons(icons.clone())));
                            }
                        }
                        // Explorer knows this icon, so it is a real one that we missed. Its program hears that there is none, and
                        // may add it in the proper way, with all we cannot learn from a change.
                        None if r.what == MODIFY && through.0 != 0 => {
                            ok = LRESULT(0);
                            if adopt(&mut *icons, &r, image, crate::wins::exists) {
                                events.push((post.clone(), Event::Icons(icons.clone())));
                            }
                            if asked.again(r.hwnd) {
                                ask.push(r.hwnd);
                            }
                        }
                        None => {}
                    }
                    if r.has_balloon() {
                        let icon = icons.iter().find(|i| i.matches(r.named(), r.hwnd, r.uid)).cloned();
                        // Without a window, it is the one that came with the icon.
                        let hwnd = if r.hwnd != 0 { r.hwnd } else { icon.as_ref().map_or(0, |i| i.hwnd) };
                        events.push((post.clone(), Event::Balloon { hwnd, title: r.title.clone(), body: r.info.clone(), icon }));
                    }
                });
                // Ask the window only outside the borrow: SendMessageTimeout can deliver messages here.
                if let Some((key, hwnd)) = fallback {
                    if let Some(p) = crate::wins::icon(hwnd) {
                        let found = HOST.with_borrow_mut(|host| {
                            let host = host.as_mut()?;
                            let icon = host.icons.iter_mut().find(|i| i.pin_key == key && i.image.is_none())?;
                            icon.image = Some(p.into());
                            Some((host.post.clone(), host.icons.clone()))
                        });
                        if let Some((p, icons)) = found {
                            p(Event::Icons(icons));
                        }
                    }
                }
                for (p, e) in events {
                    p(e);
                }
                call(ask);
                ok
            }
            WM_TIMER if w.0 == CALL => {
                let ask = HOST.with_borrow_mut(|host| {
                    let host = host.as_mut()?;
                    host.calls += 1;
                    let _ = match CALLS.get(host.calls) {
                        Some(s) => SetTimer(Some(h), CALL, s * 1000, None) != 0,
                        None => KillTimer(Some(h), CALL).is_ok(),
                    };
                    Some(host.missing())
                });
                call(ask.unwrap_or_default());
                LRESULT(0)
            }
            WM_TIMER if w.0 == LOOK => {
                call(HOST.with_borrow_mut(|host| host.as_mut().map(Host::missing)).unwrap_or_default());
                LRESULT(0)
            }
            WM_TIMER => {
                let bar = explorer().map_or(0, id);
                // A new Explorer has a new list.
                stand_in(LIST.load(Relaxed));
                badges(|all| {
                    let n = all.len();
                    all.retain(|w, _| crate::wins::exists(*w));
                    n != all.len()
                });
                HOST.with_borrow_mut(|host| host.iter_mut().for_each(|host| host.progress.retain(|w, _| crate::wins::exists(*w))));
                // Explorer raises its own window now and then; whoever is in front gets the icons.
                let mut first = FindWindowW(w!("Shell_TrayWnd"), None).ok();
                let mut back = false;
                if first.is_some_and(|f| f != h) {
                    let _ = SetWindowPos(h, Some(HWND_TOPMOST), 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
                    first = FindWindowW(w!("Shell_TrayWnd"), None).ok();
                    back = first == Some(h);
                }
                let mut ask = vec![];
                let dead = HOST.with_borrow_mut(|host| {
                    let host = host.as_mut()?;
                    let n = host.icons.len();
                    host.icons.retain(|i| IsWindow(Some(hwnd(i.hwnd))).as_bool());
                    if bar != host.restart.bar {
                        host.asked = Asked::default();
                    }
                    ask = host.restart.tick(bar, first == Some(h), &host.icons, window_pid);
                    if back {
                        // Even an icon already here may have missed a change while Explorer was first.
                        // Ask its callback window once for this recovery, not at each ordinary timer tick.
                        let more = host.missing();
                        ask = smooth_core::tray_refresh::after_raise(std::mem::take(&mut ask), more, host.icons.iter().map(|i| i.hwnd), std::process::id(), window_pid(bar), window_pid);
                    }
                    (n != host.icons.len()).then(|| (host.post.clone(), host.icons.clone()))
                });
                if let Some((p, i)) = dead {
                    p(Event::Icons(i));
                }
                call(ask);
                if back {
                    // Until now Explorer has answered for its taskbar itself.
                    crate::taskbar::look_again();
                }
                LRESULT(0)
            }
            WM_CLOSE => {
                let _ = DestroyWindow(h);
                LRESULT(0)
            }
            WM_DESTROY => {
                return_tasks();
                let _ = RemovePropW(h, TASKS);
                PostQuitMessage(0);
                LRESULT(0)
            }
            // Everything else that programs ask of the taskbar goes to the real one.
            _ if m >= WM_USER => forward(m, w, l),
            _ => DefWindowProcW(h, m, w, l),
        }
    }
}

/// Start collecting icons. Programs are asked to send theirs again.
pub fn start(post: Post<Event>) {
    if WINDOW.load(Relaxed) != 0 {
        return;
    }
    crate::util::thread("tray", move || unsafe {
        let Ok(hi) = GetModuleHandleW(None) else { return };
        let wc = WNDCLASSW { lpfnWndProc: Some(proc), hInstance: hi.into(), lpszClassName: w!("Shell_TrayWnd"), ..Default::default() };
        RegisterClassW(&wc);
        HOST.set(Some(Host { icons: vec![], badges: Badges::new(), progress: HashMap::new(), post, restart: Restart::default(), asked: Asked::default(), retired: vec![], calls: 0 }));
        let Ok(h) = CreateWindowExW(WS_EX_TOPMOST | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE, w!("Shell_TrayWnd"), None, WS_POPUP, 0, 0, 0, 0, None, None, Some(hi.into()), None) else { return };
        // Programs look for the notification area inside.
        let _ = CreateWindowExW(Default::default(), w!("Static"), None, WS_CHILD, 0, 0, 0, 0, Some(h), None, Some(hi.into()), None);
        // Programs running as administrator are allowed to talk to us, and so are the ones below. If it is us who run as
        // administrator, the one below is Explorer, with what it tells its own taskbar.
        let open = |h| {
            for m in [WM_COPYDATA].into_iter().chain(WM_USER..WM_USER + 1024) {
                let _ = ChangeWindowMessageFilterEx(h, m, MSGFLT_ALLOW, None);
            }
        };
        open(h);
        let class = HSTRING::from(OURS);
        let wc = WNDCLASSW { lpfnWndProc: Some(tasks_proc), hInstance: hi.into(), lpszClassName: PCWSTR(class.as_ptr()), ..Default::default() };
        RegisterClassW(&wc);
        let tasks = CreateWindowExW(Default::default(), &class, None, Default::default(), 0, 0, 0, 0, Some(HWND_MESSAGE), None, Some(hi.into()), None).ok();
        if let Some(t) = tasks {
            open(t);
            LIST.store(id(t), Relaxed);
            stand_in(id(t));
        }
        if let Some(t) = tasks.or_else(real_tasks) {
            let _ = SetPropW(h, TASKS, Some(HANDLE(t.0)));
        }
        let bar = explorer().map_or(0, id);
        HOST.with_borrow_mut(|host| {
            if let Some(host) = host {
                host.restart.bar = bar;
            }
        });
        let _ = SetWindowPos(h, Some(HWND_TOPMOST), 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
        WINDOW.store(id(h), Relaxed);
        SetTimer(Some(h), RAISE, 2000, None);
        let _ = SendNotifyMessageW(HWND_BROADCAST, RegisterWindowMessageW(w!("TaskbarCreated")), WPARAM(0), LPARAM(0));
        // And for their badges. Some set them again when they hear of a new button, others wait until theirs changes.
        let _ = SendNotifyMessageW(HWND_BROADCAST, RegisterWindowMessageW(w!("TaskbarButtonCreated")), WPARAM(0), LPARAM(0));
        // What is maximised may have asked Explorer already.
        crate::taskbar::look_again();
        SetTimer(Some(h), CALL, CALLS[0] * 1000, None);
        let mut m = MSG::default();
        while GetMessageW(&mut m, None, 0, 0).as_bool() {
            DispatchMessageW(&m);
        }
        if let Some(t) = tasks {
            LIST.store(0, Relaxed);
            let _ = DestroyWindow(t);
        }
        let _ = UnregisterClassW(&class, Some(hi.into()));
        WINDOW.store(0, Relaxed);
        let _ = UnregisterClassW(w!("Shell_TrayWnd"), Some(hi.into()));
    });
}
/// Ask the programs without an icon once more, as long as they were not asked too often already.
pub fn ask_again() {
    let h = WINDOW.load(Relaxed);
    if h != 0 {
        let _ = unsafe { PostMessageW(Some(hwnd(h)), WM_TIMER, WPARAM(LOOK), LPARAM(0)) };
    }
}
pub fn stop() {
    let h = WINDOW.load(Relaxed);
    if h != 0 {
        unsafe {
            let _ = PostMessageW(Some(hwnd(h)), WM_CLOSE, WPARAM(0), LPARAM(0));
        }
        for _ in 0..100 {
            if WINDOW.load(Relaxed) == 0 {
                break;
            }
            std::thread::sleep(std::time::Duration::from_millis(2));
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Click {
    Left,
    /// The second click; the first was already sent.
    Double,
    Right,
    Middle,
}

/// How the icon's owner is told what happened to it, which depends on the version it asked for.
fn wording(i: &Icon, msg: u32, x: i32, y: i32) -> (WPARAM, LPARAM) {
    if i.version >= 4 {
        (WPARAM(((y as u16 as usize) << 16) | x as u16 as usize), LPARAM(((i.uid << 16) | msg) as isize))
    } else {
        (WPARAM(i.uid as usize), LPARAM(msg as isize))
    }
}
fn tell(i: &Icon, msg: u32, x: i32, y: i32) {
    let (w, l) = wording(i, msg, x, y);
    let _ = unsafe { SendNotifyMessageW(hwnd(i.hwnd), i.callback, w, l) };
}
fn reachable(i: &Icon) -> bool {
    i.callback != 0 && crate::wins::exists(i.hwnd)
}
/// Tell the icon's owner that its message was clicked. False if there is nobody to tell.
pub fn balloon_clicked(i: &Icon) -> bool {
    let there = reachable(i);
    if there {
        let (x, y) = crate::util::cursor();
        let _ = unsafe { AllowSetForegroundWindow(owner_pid(i)) };
        tell(i, NIN_BALLOONUSERCLICK, x, y);
    }
    there
}

/// The icon under the pointer. Some programs show more than a tooltip then, and look only at that moment how things are.
#[derive(Default)]
pub struct Hover {
    /// With the place of the pointer, and whether it has rested there.
    over: Option<(Icon, (i32, i32), bool)>,
}
impl Hover {
    pub fn to(&mut self, i: &Icon, x: i32, y: i32, place: RECT) {
        // The picture, the text and the place in the list may change meanwhile.
        let same = |o: &Icon| (o.hwnd, o.uid, o.guid, o.callback, o.version) == (i.hwnd, i.uid, i.guid, i.callback, i.version);
        if !self.over.as_ref().is_some_and(|o| same(&o.0)) {
            self.end();
            if !reachable(i) {
                return;
            }
            self.over = Some((i.clone(), (i32::MIN, 0), false));
        }
        let Some((_, at, _)) = &mut self.over else { return };
        // Known before the owner hears of the pointer, since it may ask at once.
        *HOVERED.lock().unwrap() = Some(Located::new(i, place));
        if std::mem::replace(at, (x, y)) != (x, y) {
            tell(i, WM_MOUSEMOVE, x, y);
        }
    }
    /// The pointer has rested there for as long as it takes to show a tooltip.
    pub fn rest(&mut self) {
        if let Some((i, (x, y), rested @ false)) = &mut self.over {
            *rested = true;
            tell(i, WM_MOUSEHOVER, *x, *y);
            if i.version >= 4 {
                tell(i, NIN_POPUPOPEN, *x, *y);
            }
        }
    }
    pub fn end(&mut self) {
        let Some((i, (x, y), rested)) = self.over.take() else { return };
        *HOVERED.lock().unwrap() = None;
        tell(&i, WM_MOUSELEAVE, x, y);
        if rested && i.version >= 4 {
            tell(&i, NIN_POPUPCLOSE, x, y);
        }
    }
}

/// Tell the icon's owner it was clicked at a point on screen. `place`: where the icon itself is.
pub fn click(i: &Icon, c: Click, x: i32, y: i32, place: RECT) {
    unsafe {
        if !reachable(i) {
            return;
        }
        *CLICKED.lock().unwrap() = Some(Located::new(i, place));
        let _ = AllowSetForegroundWindow(owner_pid(i));
        let send = |msg| tell(i, msg, x, y);
        send(WM_MOUSEMOVE);
        match c {
            Click::Left => {
                send(WM_LBUTTONDOWN);
                send(WM_LBUTTONUP);
                if i.version >= 3 {
                    send(NIN_SELECT);
                }
            }
            Click::Double => {
                send(WM_LBUTTONDBLCLK);
                send(WM_LBUTTONUP);
            }
            Click::Right => {
                send(WM_RBUTTONDOWN);
                send(WM_RBUTTONUP);
                if i.version >= 3 {
                    send(WM_CONTEXTMENU);
                }
            }
            Click::Middle => {
                send(WM_MBUTTONDOWN);
                send(WM_MBUTTONUP);
            }
        }
    }
}
pub fn window_pid(w: isize) -> u32 {
    crate::wins::pid(hwnd(w))
}
pub fn owner_pid(i: &Icon) -> u32 {
    window_pid(i.hwnd)
}
pub fn double_click_time() -> std::time::Duration {
    std::time::Duration::from_millis(unsafe { GetDoubleClickTime() } as u64)
}

#[cfg(test)]
mod tests {
    use super::*;
    fn wire(what: u32, uid: u32, flags: u32, tip: &str) -> Vec<u8> {
        let mut b = vec![0u8; 8 + 956];
        let mut put = |at: usize, v: u32| b[at..at + 4].copy_from_slice(&v.to_le_bytes());
        put(0, 0x3475_3423);
        put(4, what);
        put(8 + 4, 0xFFFF_FF00);
        put(8 + 8, uid);
        put(8 + 12, flags);
        put(8 + 16, 1234);
        for (i, u) in tip.encode_utf16().enumerate() {
            b[8 + 24 + i * 2..][..2].copy_from_slice(&u.to_le_bytes());
        }
        b
    }
    #[test]
    fn a_balloon_must_identify_a_tray_icon() {
        let mut b = wire(MODIFY, 7, NIF_INFO.0, "");
        b[296] = b'b';
        b[812] = b'a';
        assert!(parse(&b).unwrap().has_balloon(), "a real icon may have the same short text");
        b[12..16].fill(0);
        b[24..28].fill(0);
        assert!(!parse(&b).unwrap().has_balloon(), "a number without an owner identifies no icon");
        b[944] = 1;
        assert!(!parse(&b).unwrap().has_balloon(), "an unused GUID field can contain anything");
        b[20..24].copy_from_slice(&(NIF_INFO.0 | NIF_GUID.0).to_le_bytes());
        assert!(parse(&b).unwrap().has_balloon(), "a GUID by itself can identify the icon");
        b[296] = 0;
        assert!(!parse(&b).unwrap().has_balloon(), "an empty message withdraws a balloon");
    }
    #[test]
    fn life_of_an_icon() {
        let mut l = vec![];
        let go = |l: &mut Vec<Icon>, b: Vec<u8>| apply(l, &parse(&b).unwrap(), |_| None, |_| true, drop);
        assert_eq!(go(&mut l, wire(MODIFY, 7, 5, "x")), None, "changing an unknown icon fails");
        assert_eq!(go(&mut l, wire(ADD, 7, 5, "Zażółć")), Some(true));
        assert_eq!((l[0].tip.as_str(), l[0].hwnd, l[0].callback), ("Zażółć", -256, 1234));
        assert_eq!(go(&mut l, wire(MODIFY, 7, 4, "Zażółć")), Some(false), "same tip, nothing to redraw");
        let mut version = wire(SETVERSION, 7, 0, "");
        version[8 + 800] = 4;
        assert_eq!(go(&mut l, version.clone()), Some(true), "clicks are sent differently now");
        assert_eq!((l[0].version, go(&mut l, version)), (4, Some(false)));
        assert_eq!(go(&mut l, wire(DELETE, 7, 0, "")), Some(true));
        assert!(l.is_empty());
    }
    /// Its program was there before us, and only ever changes it.
    #[test]
    fn a_change_that_says_everything_brings_the_icon() {
        let mut l = vec![];
        let go = |l: &mut Vec<Icon>, flags| adopt(l, &parse(&wire(MODIFY, 7, flags, "x")).unwrap(), |_| None, |_| true);
        assert!(!go(&mut l, NIF_TIP.0 | NIF_MESSAGE.0), "no picture");
        assert!(!go(&mut l, NIF_TIP.0 | NIF_ICON.0), "nobody to tell about clicks");
        assert!(l.is_empty());
        assert!(go(&mut l, 7));
        assert_eq!((l[0].uid, l[0].callback, l[0].tip.as_str()), (7, 1234, "x"));
        assert_eq!(apply(&mut l, &parse(&wire(ADD, 7, 7, "x")).unwrap(), |_| None, |_| true, drop), Some(false), "added properly later, it stays one icon");
    }
    #[test]
    fn a_click_is_told_in_the_way_that_was_asked_for() {
        let icon = |version| Icon { uid: 7, version, ..Default::default() };
        assert_eq!(wording(&icon(3), NIN_BALLOONUSERCLICK, 5, 6), (WPARAM(7), LPARAM(0x405)));
        assert_eq!(wording(&icon(4), NIN_BALLOONUSERCLICK, 5, -1), (WPARAM(0xFFFF_0005), LPARAM(0x7_0405)));
    }
    /// As Proton VPN does it: the window comes with the icon and is left out afterwards.
    #[test]
    fn an_icon_named_by_guid_keeps_its_window() {
        let named = |what: u32, window: u32, state: u32| {
            let mut b = wire(what, 0, NIF_GUID.0 | NIF_STATE.0, "");
            let mut put = |at: usize, v: u32| b[8 + at..][..4].copy_from_slice(&v.to_le_bytes());
            put(4, window);
            put(280, state);
            put(284, NIS_HIDDEN.0);
            put(936, 0x5048_7227);
            b
        };
        let mut l = vec![];
        let go = |l: &mut Vec<Icon>, b: Vec<u8>| apply(l, &parse(&b).unwrap(), |_| None, |_| true, drop);
        assert_eq!(go(&mut l, named(ADD, 67296, NIS_HIDDEN.0)), Some(true));
        let key = l[0].pin_key.clone();
        assert_eq!(go(&mut l, named(MODIFY, 0, 0)), Some(true), "it comes out of hiding");
        assert_eq!((l.len(), l[0].hwnd, l[0].hidden), (1, 67296, false));
        go(&mut l, named(DELETE, 67296, 0));
        go(&mut l, named(ADD, 72951, 0));
        assert_eq!(l[0].pin_key, key);
    }
    #[test]
    fn an_icon_by_number_leaves_the_one_by_guid_alone() {
        let mut l = vec![];
        let go = |l: &mut Vec<Icon>, what: u32, guid: u128, tip: &str| {
            let flags = NIF_TIP.0 | if guid != 0 { NIF_GUID.0 } else { 0 };
            apply(l, &Request { guid, ..parse(&wire(what, 7, flags, tip)).unwrap() }, |_| None, |_| true, drop)
        };
        go(&mut l, ADD, 5, "Named");
        go(&mut l, MODIFY, 0, "Renamed");
        assert_eq!((l.len(), l[0].tip.as_str()), (1, "Renamed"), "it left out the GUID");
        go(&mut l, ADD, 0, "Numbered");
        assert_eq!(l.len(), 2);
        go(&mut l, DELETE, 0, "");
        assert_eq!((l.len(), l[0].tip.as_str()), (1, "Renamed"));
    }
    #[test]
    fn icons_from_the_same_app_get_separate_pin_keys() {
        let mut l = vec![];
        let req = |what: u32, hwnd: isize, uid: u32, tip: &str| Request { hwnd, ..parse(&wire(what, uid, NIF_TIP.0, tip)).unwrap() };
        // Large numbers (> 0xFFFF) collapse to `:any`, as with sensor icons on one window.
        apply(&mut l, &req(ADD, 10, 0x10001, "Main"), |_| None, |_| true, drop);
        apply(&mut l, &req(ADD, 10, 0x10002, "CPU"), |_| None, |_| true, drop);
        apply(&mut l, &req(ADD, 10, 0x10003, "GPU"), |_| None, |_| true, drop);
        let base = l[0].pin_key.clone();
        assert!(base.ends_with(":any"), "{base}");
        assert_eq!(l[1].pin_key, format!("{base}#2"));
        assert_eq!(l[2].pin_key, format!("{base}#3"));
        // Modifying an icon keeps its key, and removing another does not shift it.
        apply(&mut l, &req(MODIFY, 10, 0x10002, "CPU 55C"), |_| None, |_| true, drop);
        apply(&mut l, &req(DELETE, 10, 0x10001, ""), |_| None, |_| true, drop);
        assert_eq!((l[0].tip.as_str(), l[0].pin_key.as_str()), ("CPU 55C", format!("{base}#2").as_str()));
        // A new icon reuses the lowest free slot.
        apply(&mut l, &req(ADD, 10, 0x10004, "Main again"), |_| None, |_| true, drop);
        assert_eq!(l[2].pin_key, base);
        // Separate callback windows using the same small number also get separate keys.
        let mut same_uid = vec![];
        apply(&mut same_uid, &req(ADD, 20, 1, "Account 1"), |_| None, |_| true, drop);
        apply(&mut same_uid, &req(ADD, 21, 1, "Account 2"), |_| None, |_| true, drop);
        assert_ne!(same_uid[0].pin_key, same_uid[1].pin_key);
        assert_eq!(same_uid[1].pin_key, format!("{}#2", same_uid[0].pin_key));
        // An app that crashes (no DELETE) and restarts before the 2-second sweep keeps its original key.
        let mut crashed = vec![];
        apply(&mut crashed, &req(ADD, 30, 1, "Before crash"), |_| None, |h| h == 30, drop);
        let original = crashed[0].pin_key.clone();
        apply(&mut crashed, &req(ADD, 31, 1, "After crash"), |_| None, |h| h == 31, drop);
        assert_eq!((crashed.len(), crashed[0].hwnd, crashed[0].pin_key.as_str()), (1, 31, original.as_str()));
    }
    #[test]
    fn ask_once_for_an_icon_that_went_to_explorer() {
        let mut restart = Restart { bar: 10, ..Default::default() };
        let owner = |h| if h == 42 { 7 } else { 0 };
        let icon = Icon { hwnd: 42, guid: 123, image: Some(Pixels { w: 1, h: 1, bgra: vec![0; 4] }.into()), ..Default::default() };
        let mut list = vec![icon.clone()];
        let mut delete = parse(&wire(DELETE, 0, NIF_GUID.0, "")).unwrap();
        delete.hwnd = 0;
        delete.guid = 123;
        // The old bar is gone, but we haven't had a timer tick yet.
        assert_eq!(apply(&mut list, &delete, |_| None, |_| true, |i| restart.remember(&i, owner)), Some(true));
        assert!(list.is_empty());
        assert_eq!(restart.removed.len(), 1);
        assert!(restart.tick(0, true, &list, owner).is_empty());
        assert!(restart.tick(0, true, &list, owner).is_empty());
        assert!(restart.tick(11, false, &list, owner).is_empty());
        restart.remember(&Icon { guid: 456, ..icon }, owner);
        assert!(restart.tick(12, false, &list, owner).is_empty());
        assert!(restart.tick(12, true, &list, owner).is_empty());
        assert_eq!(restart.tick(12, true, &list, owner), [42], "one message even for two icons");
        assert!(restart.tick(12, true, &list, owner).is_empty());
    }
    #[test]
    fn ask_again_only_who_has_no_icon() {
        // Two windows each of a program whose icon came and one whose icon did not, and one of our own.
        let owner = |h| match h {
            1 | 2 => 7,
            3 | 4 => 8,
            _ => std::process::id(),
        };
        let icons = [Icon { hwnd: 2, ..Default::default() }];
        assert_eq!(without_icon(1..=5, &icons, who(0, owner)), [3, 4]);
        assert_eq!(without_icon(1..=5, &[], who(0, owner)), [1, 2, 3, 4]);
        assert_eq!(without_icon(1..=5, &icons, who(7, owner)), [1, 3, 4], "in Explorer, the icon of one window says nothing about another");
    }
    #[test]
    fn raising_after_explorer_refreshes_known_callbacks_without_using_up_missing_retries() {
        let own = std::process::id();
        let owner = |h| match h {
            41..=43 => own.wrapping_add(1),
            50 => own.wrapping_add(2),
            60 => own.wrapping_add(3),
            _ => own,
        };
        let icons = [Icon { hwnd: 42, ..Default::default() }, Icon { hwnd: 43, ..Default::default() }, Icon { hwnd: 60, ..Default::default() }];
        let mut asked = Asked::default();
        // Normal startup and panel-open retries still exclude the existing icons' processes.
        assert_eq!(asked.missing(vec![41, 42, 43, 50, 60], &icons, who(0, owner)), [50]);
        let missing = asked.missing(vec![41, 42, 43, 50, 60], &icons, who(0, owner));
        let ask = smooth_core::tray_refresh::after_raise(vec![43], missing, icons.iter().map(|i| i.hwnd), own, owner(60), owner);
        assert_eq!(ask, [43, 50, 42], "refresh only callback windows, without repeating the Explorer or restart request");
        for _ in 2..TRIES {
            assert_eq!(asked.missing(vec![41, 42, 43, 50, 60], &icons, who(0, owner)), [50]);
        }
        assert!(asked.missing(vec![41, 42, 43, 50, 60], &icons, who(0, owner)).is_empty());
    }
    #[test]
    fn nobody_is_asked_for_an_icon_forever() {
        let mut asked = Asked::default();
        let owner = |h| (h as u32 + 1_000_000, 0);
        for _ in 0..TRIES {
            assert_eq!(asked.missing(vec![1, 2], &[], owner), [1, 2]);
        }
        assert!(asked.missing(vec![1, 2], &[], owner).is_empty());
        assert_eq!(asked.missing(vec![2, 3], &[], owner), [3], "a program that has just started");
        assert_eq!(asked.missing(vec![1, 2], &[], owner), [1], "another window by the same name");
    }
    #[test]
    fn skip_normal_deletes_returned_icons_and_reused_windows() {
        let mut restart = Restart { bar: 10, ..Default::default() };
        let icon = Icon { hwnd: 42, guid: 123, image: Some(Pixels { w: 1, h: 1, bgra: vec![0; 4] }.into()), ..Default::default() };
        restart.remember(&icon, |_| 7);
        assert!(restart.removed.is_empty(), "old taskbar still alive");
        let owner = |h| if h == 10 { 0 } else { 7 };
        restart.remember(&icon, owner);
        restart.remember(&Icon { hwnd: 43, guid: 0, ..icon.clone() }, owner);
        assert_eq!(restart.removed.len(), 2);
        let list = [Icon { hwnd: 44, ..icon }];
        for _ in 0..3 {
            assert!(restart.tick(11, true, &list, |h| if h == 43 { 8 } else { 7 }).is_empty());
        }
        assert!(restart.removed.is_empty());
    }
    #[test]
    fn a_program_learns_where_its_icon_was_clicked() {
        let ask = |what: u32, window: u32, uid: u32, guid: u128| {
            let mut b: Vec<u8> = [0x3475_3423, what, 40, 0, window, uid].iter().flat_map(|v: &u32| v.to_le_bytes()).collect();
            b.extend(guid.to_le_bytes());
            b
        };
        // On a screen to the left of the main one.
        let mut i = Located { hwnd: -256, uid: 7, guid: 0, place: RECT { left: -300, top: 1030, right: -268, bottom: 1062 } };
        let pair = |v: Option<isize>| v.map(|v| (v as i16, (v >> 16) as i16));
        assert_eq!(pair(whereabouts(&ask(1, 0xFFFF_FF00, 7, 0), &i)), Some((-300, 1030)));
        assert_eq!(pair(whereabouts(&ask(2, 0xFFFF_FF00, 7, 0), &i)), Some((32, 32)), "the size and not the other corner");
        assert_eq!(whereabouts(&ask(1, 0xFFFF_FF00, 8, 0), &i), None, "another icon");
        assert_eq!(whereabouts(&ask(1, 0, 0, 5), &i), None);
        i.guid = 5;
        assert_eq!(pair(whereabouts(&ask(1, 0, 0, 5), &i)), Some((-300, 1030)));
        assert_eq!(whereabouts(&ask(1, 0, 0, 5)[..30], &i), None);
        assert_eq!(whereabouts(&[], &i), None);
    }
    #[test]
    fn an_icon_that_returns_without_a_picture_keeps_the_last_picture() {
        let mut list = vec![];
        let mut retired = vec![];
        let go = |l: &mut Vec<Icon>, r: &Request, picture_it: bool, retired: &mut Vec<Icon>| {
            let image = move |_: isize| picture_it.then_some(Pixels { w: 1, h: 1, bgra: vec![1, 2, 3, 255] });
            let Some(mut changed) = apply(l, r, image, |_| true, |i| remember_icon(retired, &i)) else {
                return;
            };
            let key = pin_key(r, r.flags & NIF_GUID.0 != 0 && r.guid != 0);
            if let Some(icon) = l.iter_mut().find(|i| i.pin_key == key) {
                if reuse_icon(retired, icon) {
                    changed = true;
                }
            }
            assert!(changed);
        };
        let add = || {
            let mut b = wire(ADD, 7, NIF_GUID.0 | NIF_ICON.0 | NIF_TIP.0, "WeCom");
            let mut put = |at: usize, v: u32| b[at..at + 4].copy_from_slice(&v.to_le_bytes());
            put(8 + 20, 1234);
            b[8 + 936..8 + 952].copy_from_slice(&0x1122_3344_5566_7788_99aa_bbcc_ddee_ff00u128.to_le_bytes());
            parse(&b).unwrap()
        };
        // The first add has a real icon.
        go(&mut list, &add(), true, &mut retired);
        assert!(list[0].available());
        // WeCom deletes it and adds it again without an image.
        let mut delete = add();
        delete.what = DELETE;
        go(&mut list, &delete, false, &mut retired);
        assert!(list.is_empty());
        assert_eq!(retired.len(), 1);
        let mut again = add();
        again.hicon = 0;
        go(&mut list, &again, false, &mut retired);
        assert!(list[0].available());
        assert!(list[0].image.is_some());
        assert_eq!(list[0].tip, "WeCom");
    }
    #[test]
    fn a_blinking_icon_keeps_its_place() {
        let mut l = vec![];
        let mut go = |what, hicon| {
            let r = Request { hicon, ..parse(&wire(what, 7, NIF_ICON.0, "")).unwrap() };
            apply(&mut l, &r, |i| (i != 0).then(|| Pixels { w: 1, h: 1, bgra: vec![255; 4] }), |_| true, drop);
            (l[0].available(), l[0].image.as_ref().map(|p| p.bgra[0]))
        };
        assert_eq!(go(ADD, 0), (false, None));
        assert_eq!(go(MODIFY, 1), (true, Some(255)));
        assert_eq!(go(MODIFY, 0), (true, Some(0)));
        assert_eq!(go(MODIFY, 1), (true, Some(255)));
    }
    #[test]
    fn an_icon_hears_of_the_pointer() {
        const CALLBACK: u32 = WM_APP + 8;
        thread_local!(static GOT: RefCell<Vec<(usize, isize)>> = const { RefCell::new(vec![]) });
        unsafe extern "system" fn hear(h: HWND, m: u32, w: WPARAM, l: LPARAM) -> LRESULT {
            if m == CALLBACK {
                GOT.with_borrow_mut(|v| v.push((w.0, l.0 & 0xFFFF)));
            }
            unsafe { DefWindowProcW(h, m, w, l) }
        }
        let h = unsafe {
            let wc = WNDCLASSW { lpfnWndProc: Some(hear), lpszClassName: w!("SmoothTrayTest"), ..Default::default() };
            RegisterClassW(&wc);
            CreateWindowExW(Default::default(), wc.lpszClassName, None, Default::default(), 0, 0, 0, 0, Some(HWND_MESSAGE), None, None, None).unwrap()
        };
        let mut i = Icon { hwnd: id(h), callback: CALLBACK, uid: 3, version: 4, ..Default::default() };
        let mut hover = Hover::default();
        let place = RECT { left: -40, ..Default::default() };
        hover.to(&i, -30, 20, place);
        assert_eq!(HOVERED.lock().unwrap().as_ref().map(|l| l.place), Some(place));
        i.tip = "new".into();
        hover.to(&i, -30, 20, place);
        hover.rest();
        hover.rest();
        hover.end();
        hover.end();
        assert!(HOVERED.lock().unwrap().is_none());
        i.version = 0;
        hover.to(&i, 5, 6, place);
        hover.rest();
        hover.end();
        let _ = unsafe { DestroyWindow(h) };
        let got = GOT.take();
        assert_eq!(got[0], (0x0014_FFE2, WM_MOUSEMOVE as isize));
        let said: Vec<u32> = got.iter().map(|g| g.1 as u32).collect();
        assert_eq!(said, [WM_MOUSEMOVE, WM_MOUSEHOVER, NIN_POPUPOPEN, WM_MOUSELEAVE, NIN_POPUPCLOSE, WM_MOUSEMOVE, WM_MOUSEHOVER, WM_MOUSELEAVE]);
        assert_eq!(got[5].0, 3);
    }
    #[test]
    fn badges_come_change_and_go() {
        let mut all = Badges::new();
        let number = |n: u8| Some(Pixels { w: 1, h: 1, bgra: vec![n; 4] });
        assert!(!put_badge(&mut all, 7, None), "there was none");
        assert!(put_badge(&mut all, 7, number(1)));
        assert!(!put_badge(&mut all, 7, number(1)), "the same one again, nothing to draw");
        assert!(put_badge(&mut all, 7, number(2)) && all[&7].bgra[0] == 2);
        assert!(put_badge(&mut all, 7, None) && all.is_empty());
    }
    #[test]
    fn progress_grows_pauses_and_ends() {
        let mut all = HashMap::new();
        let mut go = |m, l| (put_progress(&mut all, 7, m, l), all.get(&7).map(|p| (p.percent, p.pace)));
        assert_eq!(go(PACE, TBPF_INDETERMINATE.0 as isize), (false, None), "no number to show");
        assert_eq!(go(DONE, WHOLE / 2), (true, Some((50, Pace::Going))));
        assert_eq!(go(DONE, WHOLE / 2 + 1), (false, Some((50, Pace::Going))), "less than one per cent more");
        assert_eq!(go(PACE, TBPF_PAUSED.0 as isize), (true, Some((50, Pace::Paused))));
        assert_eq!(go(DONE, WHOLE * 9), (true, Some((100, Pace::Paused))));
        assert_eq!(go(PACE, 0), (true, None));
    }
    #[test]
    fn rubbish_is_refused() {
        assert_eq!(parse(&[]), None);
        assert_eq!(parse(&[1; 40]), None);
        assert!(parse(&wire(ADD, 1, 0, "a")[..40]).is_some_and(|r| r.tip.is_empty()));
    }
    #[test]
    fn only_the_hidden_taskbar_is_no_bar_that_waits() {
        let bars = [hwnd(0x1_04D2), hwnd(-0x7FFF_FF00)];
        assert!(names(LRESULT(0x1_04D2), &bars));
        assert!(names(LRESULT(0x8000_0100), &bars), "without the sign");
        assert!(!names(LRESULT(0x1_04D3), &bars), "the bar of another program");
        assert!(!names(LRESULT(0x1_04D2), &[]));
    }
    #[test]
    fn nobody_leaves_room_for_the_hidden_taskbar() {
        let asks = |message, param, answer| {
            let data = AppBarDataV2 { size: 40, hwnd: 0, callback: 0, edge: 3, rect: RECT::default(), param };
            told(&AppBarMsg { data, message, _pad0: 0, shared: 0, source_pid: 42, _pad1: 0 }, LRESULT(answer), || vec![hwnd(0x1_04D2)]).0
        };
        let (hides, both) = (ABS_AUTOHIDE as isize, (ABS_AUTOHIDE | ABS_ALWAYSONTOP) as isize);
        assert_eq!([asks(ABM_GETSTATE, 0, hides), asks(ABM_GETSTATE, 0, both)], [0, ABS_ALWAYSONTOP as isize]);
        assert_eq!(asks(ABM_GETSTATE, crate::taskbar::OURSELVES as i64, hides), hides, "we have to know");
        assert_eq!([asks(ABM_GETAUTOHIDEBAR, 0, 0x1_04D2), asks(ABM_GETAUTOHIDEBAREX, 0, 0x1_04D3)], [0, 0x1_04D3]);
        assert_eq!(asks(ABM_GETTASKBARPOS, 0, 1), 1);
    }
    #[test]
    fn appbar_wire_layout_matches_windows() {
        assert_eq!(size_of::<AppBarDataV2>(), 40);
        assert_eq!(size_of::<AppBarMsg>(), 64);
        assert_eq!(std::mem::offset_of!(AppBarDataV2, rect), 16);
        assert_eq!(std::mem::offset_of!(AppBarMsg, message), 40);
        assert_eq!(std::mem::offset_of!(AppBarMsg, shared), 48);
        assert_eq!(std::mem::offset_of!(AppBarMsg, source_pid), 56);
        let mut msg =
            AppBarMsg { data: AppBarDataV2 { size: 40, hwnd: 1, callback: 0, edge: 3, rect: RECT::default(), param: 0 }, message: ABM_SETPOS, _pad0: 0, shared: 0x1234, source_pid: 42, _pad1: 0 };
        assert!(appbar_needs_remarshal(64, &msg));
        assert!(!appbar_needs_remarshal(32, &msg));
        msg.shared = 0;
        assert!(!appbar_needs_remarshal(64, &msg));
        msg.shared = 0x1234;
        msg.data.size = 48;
        assert!(!appbar_needs_remarshal(64, &msg));
    }
    #[test]
    fn windows_microphone_and_status_icons_are_left_out() {
        let icon = |guid: [u8; 16]| {
            let mut b = wire(ADD, 101, NIF_GUID.0 | NIF_ICON.0 | NIF_TIP.0, "App is using your microphone");
            b[8 + 936..8 + 952].copy_from_slice(&guid);
            let mut l = vec![];
            apply(&mut l, &parse(&b).unwrap(), |_| Some(Pixels { w: 1, h: 1, bgra: vec![255; 4] }), |_| true, drop);
            l.pop().unwrap()
        };
        let shell = |first: u32| {
            let mut g = [0u8; 16];
            g[..4].copy_from_slice(&first.to_le_bytes());
            g[4..].copy_from_slice(&[0xE3, 0x23, 0x29, 0x42, 0x82, 0xC1, 0xE4, 0x1C, 0xB6, 0x7D, 0x5B, 0x9C]);
            icon(g)
        };
        for first in [0x7820_AE73, 0x7820_AE74, 0x7820_AE75, 0x7820_AE76, 0x7820_AE82] {
            let i = shell(first);
            assert!(i.of_windows() && !i.available(), "0x{first:08X} belongs to Windows' status indicators");
        }
        for first in [0x7820_AE78, 0x7820_AE81] {
            let i = shell(first);
            assert!(!i.of_windows() && i.available(), "0x{first:08X} should stay in the tray");
        }
        // Another GUID that only happens to share the first 32 bits must stay visible.
        let mut foreign = [0u8; 16];
        foreign[..4].copy_from_slice(&0x7820_AE82u32.to_le_bytes());
        foreign[4] = 0x01;
        let other = icon(foreign);
        assert!(!other.of_windows() && other.available());
    }
}
