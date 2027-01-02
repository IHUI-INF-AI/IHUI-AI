//! The keys the shell answers instead of Windows. The hook has a thread to itself: whatever the
//! rest of the program does, typing stays immediate.
use crate::Post;
use std::cell::RefCell;
use std::sync::atomic::{AtomicBool, AtomicU32, AtomicU64, AtomicU8, Ordering::Relaxed};
use windows::Win32::Foundation::*;
use windows::Win32::System::SystemInformation::GetTickCount64;
use windows::Win32::System::Threading::*;
use windows::Win32::UI::Input::KeyboardAndMouse::*;
use windows::Win32::UI::WindowsAndMessaging::*;

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Key {
    /// The Windows key on its own.
    Win,
    /// Win+1…9, counted from 0; with Shift: a new window.
    App(usize, bool),
    Quick,
    /// Win+X: the tools of the system.
    System,
    /// Win+N: the notifications in the home panel.
    Notifications,
    Tray,
    Search,
    /// Win+V: what was copied.
    Clips,
    /// Ctrl+Win+V: the volume of each app, and where the sound goes.
    Sound,
    /// Alt+Tab pressed; true goes backwards.
    Switch(bool),
    /// The same with the key above Tab, for the windows of one app.
    SwitchApp(bool),
    /// Alt released: go to the chosen window.
    SwitchDone,
    /// A key pressed while the switcher is open.
    SwitchKey(u16),
    VolumeUp,
    VolumeDown,
    Mute,
    /// Keys that may have changed the language of the keyboard, or how its input method writes.
    Language,
    /// Caps Lock, or Num Lock with `true`, has just turned on, or off.
    Lock(bool, bool),
    /// A shortcut that belongs to Windows, but Windows did not get to see it. With Shift?
    Native(u16, bool),
}

/// Handle standalone Win while leaving Win combinations to Windows.
pub static WIN_ONLY: AtomicBool = AtomicBool::new(false);
pub static WIN: AtomicBool = AtomicBool::new(false);
/// Win alone and Ctrl+Esc open the Start menu of Windows, so they are left to it.
pub static THEIR_START: AtomicBool = AtomicBool::new(false);
pub static ALT_TAB: AtomicBool = AtomicBool::new(false);
/// Alt and the key above Tab.
pub static SAME_APP: AtomicBool = AtomicBool::new(false);
pub static VOLUME: AtomicBool = AtomicBool::new(false);
pub static CLIPS: AtomicBool = AtomicBool::new(false);
pub static SEARCH: AtomicBool = AtomicBool::new(false);
pub static NOTES: AtomicBool = AtomicBool::new(false);
/// Whether anybody wants to know of `Key::Language`: 1 for another language, 2 also for another way to write the same one.
pub static LANGUAGE: AtomicU8 = AtomicU8::new(0);
/// Whether anybody wants to know of `Key::Lock`.
pub static LOCKS: AtomicBool = AtomicBool::new(false);
/// How the locks stood when the hook last saw them, Caps and then Num: 0 for never seen, else 1 off or 2 on.
static LOCK_SEEN: (AtomicU8, AtomicU8) = (AtomicU8::new(0), AtomicU8::new(0));
/// Set by the shell while the window switcher is open.
pub static SWITCHING: AtomicBool = AtomicBool::new(false);
static THREAD: AtomicU32 = AtomicU32::new(0);
/// When keys for a screenshot were pressed last, in milliseconds since the start of Windows; 0 for never.
static SNIP: AtomicU64 = AtomicU64::new(0);

/// Seconds since keys for a screenshot were pressed: Print Screen or Win+Shift+S.
pub fn since_snip() -> Option<u64> {
    let t = SNIP.load(Relaxed);
    (t != 0).then(|| unsafe { GetTickCount64() }.saturating_sub(t) / 1000)
}

const SHIFTS: [VIRTUAL_KEY; 3] = [VK_LSHIFT, VK_RSHIFT, VK_SHIFT];
/// How soon after a physical Win tap a tool may replay it, in milliseconds.
const WIN_REPLAY_MS: u32 = 100;

/// What to do with one key event. No system calls, so it can be tested.
#[derive(Debug)]
struct Machine {
    win: bool,
    /// By a finger, not by a program.
    by_hand: bool,
    /// Windows itself has seen a Win key held during this press.
    win_async: bool,
    /// Hardware timestamp when `win` became true.
    win_at: u32,
    /// When we last answered a standalone Win release by hand.
    win_tap: Option<u32>,
    /// Something else was pressed while Win was down, and Windows saw it.
    used: bool,
    /// Something was pressed and we kept it, so Windows thinks Win was pressed alone.
    kept: bool,
    /// Ctrl, Alt or Shift was held too, as at the beginning of a shortcut. Then letting go of Win does not mean Start.
    with: bool,
    alt: bool,
    /// Alt as Windows held it before this event. A remapping tool may swallow the Alt that we saw and send Win instead.
    held_alt: bool,
    shift: bool,
    /// Windows itself has seen a Shift key held during this press, and when that began.
    shift_async: bool,
    shift_at: u32,
    alt_kept: bool,
    /// Alt+Tab went to Windows, and so does every Tab until Alt is let go.
    alt_left: bool,
    /// Windows does not know that Win is down, see `On::deaf`.
    hidden: bool,
    down: [bool; 256],
    /// Keys whose press never got to Windows.
    eaten: [bool; 256],
    /// Keys whose press the other programs got to see before we decided.
    shown: [bool; 256],
}
impl Default for Machine {
    fn default() -> Self {
        Self {
            win: false,
            by_hand: false,
            win_async: false,
            win_at: 0,
            win_tap: None,
            used: false,
            kept: false,
            with: false,
            alt: false,
            held_alt: false,
            shift: false,
            shift_async: false,
            shift_at: 0,
            alt_kept: false,
            alt_left: false,
            hidden: false,
            down: [false; 256],
            eaten: [false; 256],
            shown: [false; 256],
        }
    }
}
#[derive(Debug, PartialEq, Default)]
struct Verdict {
    swallow: bool,
    /// Slip a meaningless key in, so that releasing Win or Alt does not count as pressing it alone.
    mask: bool,
    key: Option<Key>,
}
struct On {
    win_only: bool,
    win: bool,
    their_start: bool,
    alt_tab: bool,
    volume: bool,
    clips: bool,
    search: bool,
    notes: bool,
    switching: bool,
    /// This is the key above Tab, and Alt with it is ours. What it types depends on the keyboard.
    above_tab: bool,
    /// Windows refuses the keys we would slip in. Some games see to that, even while they are minimised. Then the only
    /// way to keep its Start menu closed is not to tell it about Win at all.
    deaf: bool,
    /// What is in front gives way to nobody but Windows.
    locked: bool,
}

/// The modifiers as Windows sees them.
#[derive(Clone, Copy)]
struct Held {
    win: bool,
    alt: bool,
    shift: bool,
    ctrl: bool,
}

impl Machine {
    /// Whether this key may make a shortcut of ours with an Alt that Windows knows nothing of. Another program may keep Alt back
    /// and send it with the next key, as Grab And Move of PowerToys does.
    fn alt_kept_back(&self, vk: u16, down: bool, h: Held, on: &On) -> bool {
        down && self.alt && !h.alt && (VIRTUAL_KEY(vk) == VK_TAB && on.alt_tab || on.above_tab)
    }
    /// Whether the others have to hear of this key even if we keep it: who has seen a press waits for its release.
    fn owed(&mut self, vk: u16, down: bool, passed: bool) -> bool {
        let shown = &mut self.shown[vk as usize & 255];
        *shown |= passed;
        !down && std::mem::take(shown)
    }
    /// Some releases never arrive: after Win+L they go to the lock screen, and a program
    /// running as administrator keeps its keys to itself. Without this the letters typed next
    /// would be taken for shortcuts.
    fn agree(&mut self, vk: u16, h: Held, now: u32) {
        let win = matches!(VIRTUAL_KEY(vk), VK_LWIN | VK_RWIN);
        self.held_alt = h.alt;
        if matches!(VIRTUAL_KEY(vk), VK_LMENU | VK_RMENU | VK_MENU | VK_LSHIFT | VK_RSHIFT | VK_SHIFT | VK_LCONTROL | VK_RCONTROL | VK_CONTROL) {
            // These change with this very event.
            return;
        }
        if self.win && !win && self.hidden {
            // Windows is no help here. Long after the last key it was let go of where we could not see it.
            if now.wrapping_sub(self.win_at) >= 5000 {
                (self.win, self.used, self.hidden) = (false, true, false);
                self.down[VK_LWIN.0 as usize] = false;
                self.down[VK_RWIN.0 as usize] = false;
            }
        } else if self.win && !win {
            if h.win {
                self.win_async = true;
            } else if self.win_async || self.used || now.wrapping_sub(self.win_at) >= 2000 {
                self.used = true;
                self.win = false;
                self.win_async = false;
                self.down[VK_LWIN.0 as usize] = false;
                self.down[VK_RWIN.0 as usize] = false;
            }
        }
        self.alt &= h.alt;
        // After a quick press Windows may hear of Shift only later than we do.
        self.shift_async |= h.shift;
        self.shift = h.shift || self.shift && !self.shift_async && now.wrapping_sub(self.shift_at) < 2000;
        if !self.shift {
            for v in SHIFTS {
                self.down[v.0 as usize] = false;
            }
        }
        if !h.ctrl {
            self.down[VK_LCONTROL.0 as usize] = false;
            self.down[VK_RCONTROL.0 as usize] = false;
        }
    }
    /// A release has to go where the press went. If Windows saw one and not the other, the key
    /// would stay down for every program.
    fn step(&mut self, vk: u16, down: bool, on: &On, now: u32, injected: bool) -> Verdict {
        let i = vk as usize & 255;
        if matches!(VIRTUAL_KEY(vk), VK_LWIN | VK_RWIN) {
            // Some tools send Win again while the finger is still on it. A separate injected press
            // can be a real shortcut from a mouse or a remote desktop, so handle it until release.
            if injected && (self.win && self.by_hand || !down && !self.down[i]) {
                return Verdict::default();
            }
            if down && !self.win {
                self.by_hand = !injected;
            }
        } else if down {
            self.win_tap = None;
        }
        let was = std::mem::replace(&mut self.down[i], down);
        let mut out = self.decide(vk, down, was, injected, on, now);
        if !down {
            out.swallow = std::mem::take(&mut self.eaten[i]);
        } else if !out.swallow {
            self.eaten[i] = false;
        } else if !was {
            self.eaten[i] = true;
        }
        out
    }
    fn decide(&mut self, vk: u16, down: bool, was: bool, injected: bool, on: &On, now: u32) -> Verdict {
        let v = VIRTUAL_KEY(vk);
        let mut out = Verdict::default();
        match v {
            VK_LWIN | VK_RWIN => {
                if down {
                    if !was && !self.win {
                        let with = self.alt || self.shift || self.down[VK_LCONTROL.0 as usize] || self.down[VK_RCONTROL.0 as usize];
                        (self.win, self.win_async, self.used, self.with, self.kept, self.win_at) = (true, false, false, with, false, now);
                        self.hidden = on.deaf && !on.their_start && (on.win || on.win_only);
                    }
                    if self.hidden {
                        self.win_at = now;
                        out.swallow = true;
                    }
                } else if !self.down[VK_LWIN.0 as usize] && !self.down[VK_RWIN.0 as usize] {
                    self.win_async = false;
                    let active = std::mem::replace(&mut self.win, false);
                    let tap = self.win_tap.take();
                    // Still holding an Alt that came after Win, even one whose press passed for a repeat above.
                    self.used |= self.held_alt && !self.with;
                    // In a game Ctrl or Shift is often held for the game itself.
                    if active && !self.used && (self.kept || !on.their_start && (on.win_only || on.win && !self.with)) {
                        // Again, for those who hold Win back and give it to Windows only after the other key.
                        out.mask = true;
                        if !self.kept && !self.with {
                            // A tool may replay the whole tap after the finger is up. Windows still
                            // needs the mask, but toggling our Start again would undo the first tap.
                            if injected && tap.is_some_and(|t| now.wrapping_sub(t) <= WIN_REPLAY_MS) {
                                return out;
                            }
                            self.win_tap = self.by_hand.then_some(now);
                            out.key = Some(Key::Win);
                        }
                    }
                }
                return out;
            }
            VK_LMENU | VK_RMENU | VK_MENU => {
                if !down {
                    if on.switching {
                        out.key = Some(Key::SwitchDone);
                    }
                    out.mask = std::mem::take(&mut self.alt_kept);
                    self.alt_left = false;
                }
                self.alt = down;
                // Not for the release or the repeats of an Alt that Windows never saw.
                self.used |= self.win && (self.held_alt || down && (injected || !was));
                return out;
            }
            VK_LSHIFT | VK_RSHIFT | VK_SHIFT => {
                if down && !self.shift {
                    (self.shift_async, self.shift_at) = (false, now);
                }
                // The other one may still be held.
                self.shift = SHIFTS.iter().any(|v| self.down[v.0 as usize]);
                self.with |= self.win && down;
                return out;
            }
            VK_LCONTROL | VK_RCONTROL | VK_CONTROL => {
                self.used |= self.win && down;
                return out;
            }
            _ => {}
        }
        // Together with another key they can be the shortcut of a program, and Windows takes them for the volume if nobody does.
        let plain = !self.win && !self.alt && !self.shift && !self.down[VK_LCONTROL.0 as usize] && !self.down[VK_RCONTROL.0 as usize];
        if on.volume && plain {
            let k = match v {
                VK_VOLUME_UP => Some(Key::VolumeUp),
                VK_VOLUME_DOWN => Some(Key::VolumeDown),
                VK_VOLUME_MUTE => Some(Key::Mute),
                _ => None,
            };
            if let Some(k) = k {
                return Verdict { swallow: true, mask: false, key: (down && !(was && k == Key::Mute)).then_some(k) };
            }
        }
        if v == VK_TAB && self.alt && !self.win && on.alt_tab {
            self.alt_left |= on.locked;
            if self.alt_left {
                return out;
            }
            self.alt_kept = true;
            return Verdict { swallow: true, mask: false, key: down.then_some(Key::Switch(self.shift)) };
        }
        // Not with AltGr, which is Ctrl and Alt together: it types.
        if on.above_tab && self.alt && !self.win && !self.down[VK_LCONTROL.0 as usize] && !self.down[VK_RCONTROL.0 as usize] {
            // Windows has no such key, and our switcher would not be seen.
            if on.locked {
                return out;
            }
            // Its release alone may belong to a press from before Alt.
            self.alt_kept |= down;
            return Verdict { swallow: true, mask: false, key: down.then_some(Key::SwitchApp(self.shift)) };
        }
        // Ctrl+Esc is the standard Windows fallback for Start; Ctrl+Shift+Esc stays Task Manager.
        if (on.win || on.win_only) && !on.their_start && v == VK_ESCAPE && !self.win && !self.alt && !self.shift && (self.down[VK_LCONTROL.0 as usize] || self.down[VK_RCONTROL.0 as usize]) {
            return Verdict { swallow: true, mask: false, key: (down && !was).then_some(Key::Win) };
        }
        if on.switching && self.alt {
            self.alt_kept = true;
            // AltGr is Ctrl and Alt together, and types.
            let ctrl = self.down[VK_RCONTROL.0 as usize] || self.down[VK_LCONTROL.0 as usize] && !self.down[VK_RMENU.0 as usize];
            // Ctrl+W closes a window here as it does a tab elsewhere.
            let k = if v == VK_W && ctrl { VK_DELETE } else { v };
            // Holding the key does not close one after the other.
            return Verdict { swallow: true, mask: false, key: (down && !(was && k == VK_DELETE)).then_some(Key::SwitchKey(k.0)) };
        }
        if self.win {
            let ctrl = self.down[VK_LCONTROL.0 as usize] || self.down[VK_RCONTROL.0 as usize];
            if !self.alt && ctrl && !self.shift && vk == 0x56 && on.win {
                self.kept = true;
                return Verdict { swallow: true, mask: down && !was, key: (down && !was).then_some(Key::Sound) };
            }
            if !self.alt && !ctrl {
                let k = match vk {
                    0x56 if on.clips && !self.shift => Some(Key::Clips),
                    _ if !on.win => None,
                    0x31..=0x39 => Some(Key::App(vk as usize - 0x31, self.shift)),
                    0x41 if !self.shift => Some(Key::Quick),
                    0x42 if !self.shift => Some(Key::Tray),
                    0x58 if !self.shift => Some(Key::System),
                    0x4E if on.notes && !self.shift => Some(Key::Notifications),
                    // Win+Shift+S is a screenshot and stays with Windows.
                    0x53 | 0x51 if on.search && !self.shift => Some(Key::Search),
                    _ => None,
                };
                if let Some(k) = k {
                    self.kept = true;
                    // At once: under load the release of Win may get to Windows without us.
                    return Verdict { swallow: true, mask: down && !was, key: (down && !was).then_some(k) };
                }
            }
            if down {
                self.used = true;
            } else if !was {
                // Another program kept the press, as the choice of screens does with the P of Win+P. So Win was not pressed alone.
                self.kept = true;
            }
            if self.hidden {
                self.win_at = now;
                let alone = !self.alt && !self.down[VK_LCONTROL.0 as usize] && !self.down[VK_RCONTROL.0 as usize];
                if alone && native(v, self.shift) {
                    return Verdict { swallow: true, mask: false, key: (down && !was).then_some(Key::Native(vk, self.shift)) };
                }
            }
        }
        out
    }
}

/// Whether Windows may type differently after this key. `h` is from before it. Nobody has to be right here: whoever is told
/// looks for themselves.
fn may_change_language(vk: u16, down: bool, h: Held, modes: bool) -> bool {
    let several = [h.win, h.alt, h.shift, h.ctrl].iter().filter(|x| **x).count() > 1;
    match VIRTUAL_KEY(vk) {
        // Win+Space changes it when Win is let go.
        VK_LWIN | VK_RWIN => !down,
        VK_LSHIFT | VK_RSHIFT | VK_SHIFT => !down && (several || modes),
        VK_LMENU | VK_RMENU | VK_MENU | VK_LCONTROL | VK_RCONTROL | VK_CONTROL => !down && several,
        VK_SPACE => !down && (h.win || modes && (h.ctrl || h.shift)),
        // The key above Tab does it in Thailand.
        VK_OEM_3 => !down,
        VK_CAPITAL => !down && modes,
        // Keys for input methods. Some of them are never let go, as far as Windows says.
        VIRTUAL_KEY(0x15..=0x1A | 0x1C..=0x1F | 0xF0..=0xF6) => down && modes,
        _ => false,
    }
}

/// The shortcuts of Windows that the shell can carry out by itself.
fn native(v: VIRTUAL_KEY, shift: bool) -> bool {
    if shift {
        matches!(v, VK_S | VK_LEFT | VK_RIGHT)
    } else {
        matches!(v, VK_D | VK_E | VK_G | VK_I | VK_L | VK_M | VK_P | VK_R | VK_UP | VK_DOWN | VK_LEFT | VK_RIGHT)
    }
}

thread_local! {
    static STATE: RefCell<(Machine, Option<Post<Key>>)> = RefCell::new((Machine::default(), None));
}

const OURS: usize = 0x534d_4f4f;

/// Windows did not take the last key that we slipped in, see `On::deaf`.
static REFUSED: AtomicBool = AtomicBool::new(false);

/// Whether to try out if Windows takes our keys before it sees Win. Other programs see that key too, and some lose the next
/// letter over it. So only in a game, and outside of one after Windows has refused a key.
fn should_probe_deaf(vk: u16, down: bool, win_held: bool, other_mod_held: bool, on: &On, refused: bool) -> bool {
    down && matches!(VIRTUAL_KEY(vk), VK_LWIN | VK_RWIN) && !win_held && !on.their_start && (on.win_only || on.win && refused && !other_mod_held)
}

/// False if Windows did not take it.
fn mask_key() -> bool {
    const NOTHING: VIRTUAL_KEY = VIRTUAL_KEY(0xE8);
    let taken = unsafe { SendInput(&[press(NOTHING, false), press(NOTHING, true)], size_of::<INPUT>() as i32) == 2 };
    REFUSED.store(!taken, Relaxed);
    taken
}

fn press(v: VIRTUAL_KEY, up: bool) -> INPUT {
    let mut flags = if up { KEYEVENTF_KEYUP } else { Default::default() };
    if matches!(v, VK_LEFT | VK_RIGHT | VK_LWIN) {
        // Without this the arrows are those of the number pad.
        flags |= KEYEVENTF_EXTENDEDKEY;
    }
    INPUT { r#type: INPUT_KEYBOARD, Anonymous: INPUT_0 { ki: KEYBDINPUT { wVk: v, dwFlags: flags, dwExtraInfo: OURS, ..Default::default() } } }
}
/// A shortcut from the first key down to the last one up.
fn strokes(with: &[VIRTUAL_KEY], key: VIRTUAL_KEY) -> Vec<(VIRTUAL_KEY, bool)> {
    let down = with.iter().map(|k| (*k, false));
    down.chain([(key, false), (key, true)]).chain(with.iter().rev().map(|k| (*k, true))).collect()
}
/// Press a shortcut of Windows for the user. `false` if Windows does not take it, as while a program that runs as administrator
/// is in front, or if a key is held that would make another one of it.
pub fn shortcut(with: &[VIRTUAL_KEY], key: VIRTUAL_KEY) -> bool {
    if held(&[VK_LWIN, VK_RWIN, VK_SHIFT, VK_CONTROL, VK_MENU]) {
        return false;
    }
    // All at once, so that no key can stay down, whatever happens to us in between.
    let all = strokes(with, key);
    let send = |s: &[(VIRTUAL_KEY, bool)]| unsafe { SendInput(&s.iter().map(|(k, up)| press(*k, *up)).collect::<Vec<_>>(), size_of::<INPUT>() as i32) } as usize;
    let sent = send(&all);
    if (1..all.len()).contains(&sent) {
        send(&all[with.len() + 1..]);
    }
    sent == all.len()
}
fn held(keys: &[VIRTUAL_KEY]) -> bool {
    keys.iter().any(|k| unsafe { GetAsyncKeyState(k.0 as i32) } < 0)
}
/// Press Ctrl+Esc for the user. False if Windows did not take it.
pub(crate) fn ctrl_esc() -> bool {
    unsafe { SendInput(&[press(VK_CONTROL, false), press(VK_ESCAPE, false), press(VK_ESCAPE, true), press(VK_CONTROL, true)], size_of::<INPUT>() as i32) == 4 }
}
/// Press Ctrl+V for the user.
pub fn paste() {
    unsafe {
        SendInput(&[press(VK_CONTROL, false), press(VK_V, false), press(VK_V, true), press(VK_CONTROL, true)], size_of::<INPUT>() as i32);
    }
}
/// The right to come to the front a moment later, when a program that runs as administrator may be there: Windows takes no
/// input from us then. It lets whoever's hotkey is pressed come forward, so one is pressed that is on no keyboard.
pub struct Right;
impl Right {
    pub fn earn() -> Right {
        const NOWHERE: VIRTUAL_KEY = VIRTUAL_KEY(0x97);
        unsafe {
            // Ctrl may still be down, from Ctrl+Esc.
            for (id, with) in [(1, Default::default()), (2, MOD_CONTROL)] {
                let _ = RegisterHotKey(None, id, with, NOWHERE.0 as u32);
            }
            SendInput(&[press(NOWHERE, false), press(NOWHERE, true)], size_of::<INPUT>() as i32);
        }
        Right
    }
}
impl Drop for Right {
    fn drop(&mut self) {
        for id in [1, 2] {
            let _ = unsafe { UnregisterHotKey(None, id) };
        }
    }
}
/// Is something held down that would turn Ctrl+V into something else, or Enter, which would repeat?
pub fn busy() -> bool {
    held(&[VK_LWIN, VK_RWIN, VK_SHIFT, VK_CONTROL, VK_MENU, VK_RETURN, VK_V])
}

/// Is the user pressing Ctrl+V right now?
pub fn pasting_by_hand() -> bool {
    [VK_CONTROL, VK_V].iter().all(|k| unsafe { GetAsyncKeyState(k.0 as i32) } < 0)
}

unsafe extern "system" fn hook(code: i32, w: WPARAM, l: LPARAM) -> LRESULT {
    unsafe {
        let mut passed = None;
        if code == HC_ACTION as i32 {
            let k = &*(l.0 as *const KBDLLHOOKSTRUCT);
            if k.dwExtraInfo != OURS {
                let down = matches!(w.0 as u32, WM_KEYDOWN | WM_SYSKEYDOWN);
                let injected = k.flags.contains(LLKHF_INJECTED);
                let mut on = On {
                    win_only: WIN_ONLY.load(Relaxed),
                    win: WIN.load(Relaxed),
                    their_start: THEIR_START.load(Relaxed),
                    alt_tab: ALT_TAB.load(Relaxed),
                    volume: VOLUME.load(Relaxed),
                    clips: CLIPS.load(Relaxed),
                    search: SEARCH.load(Relaxed),
                    notes: NOTES.load(Relaxed),
                    switching: SWITCHING.load(Relaxed),
                    // By its place on the keyboard.
                    above_tab: k.scanCode == 0x29 && !k.flags.contains(LLKHF_EXTENDED) && SAME_APP.load(Relaxed),
                    deaf: false,
                    locked: false,
                };
                let held = |v: VIRTUAL_KEY| GetAsyncKeyState(v.0 as i32) < 0;
                let vk = k.vkCode as u16;
                let v = VIRTUAL_KEY(vk);
                if v == VK_SNAPSHOT || down && v == VK_S && held(VK_SHIFT) && (held(VK_LWIN) || held(VK_RWIN)) {
                    SNIP.store(GetTickCount64(), Relaxed);
                }
                if matches!(v, VK_CAPITAL | VK_NUMLOCK) && LOCKS.load(Relaxed) {
                    // A remapper may keep the key from Windows, and then the lock does not turn, whatever
                    // the finger does. So the hint follows the lock, not the key: only when the state we are
                    // told of has actually turned do we speak of it. Asking at the release as well is how a
                    // thread that asks is told how the key stands, see the last time it turned.
                    let (seen, lock) = if v == VK_NUMLOCK { (&LOCK_SEEN.1, true) } else { (&LOCK_SEEN.0, false) };
                    let is = (GetKeyState(v.0 as i32) & 1) as u8 + 1;
                    let was = seen.swap(is, Relaxed);
                    if was != 0 && was != is {
                        STATE.with_borrow(|(_, post)| post.iter().for_each(|p| p(Key::Lock(lock, is == 2))));
                    }
                }
                let mods = || Held { win: held(VK_LWIN) || held(VK_RWIN), alt: held(VK_MENU), shift: held(VK_SHIFT), ctrl: held(VK_CONTROL) };
                let mut h = mods();
                if STATE.with_borrow(|(m, _)| m.alt_kept_back(vk, down, h, &on)) {
                    // The others first: whoever keeps Alt back sends it now, and Windows knows of it before we go on.
                    let r = CallNextHookEx(None, code, w, l);
                    if r.0 != 0 {
                        // Theirs, and so is its release.
                        STATE.with_borrow_mut(|(m, _)| (m.down[vk as usize & 255], m.eaten[vk as usize & 255]) = (true, false));
                        return r;
                    }
                    passed = Some(r);
                    h = mods();
                }
                let language = LANGUAGE.load(Relaxed);
                if language > 0 && may_change_language(vk, down, h, language > 1) {
                    STATE.with_borrow(|(_, post)| post.iter().for_each(|p| p(Key::Language)));
                }
                let probe = STATE.with_borrow_mut(|(m, post)| {
                    m.agree(vk, h, k.time);
                    if on.switching && !m.alt && !h.alt {
                        // Alt was released where we could not see it.
                        SWITCHING.store(false, Relaxed);
                        if let Some(p) = post.as_ref() {
                            p(Key::SwitchDone);
                        }
                    }
                    let other_mod = h.ctrl || h.alt || h.shift || m.alt || m.shift || m.down[VK_LCONTROL.0 as usize] || m.down[VK_RCONTROL.0 as usize];
                    should_probe_deaf(vk, down, m.win, other_mod, &on, REFUSED.load(Relaxed))
                });
                on.locked = (v == VK_TAB && on.alt_tab || on.above_tab) && down && !on.switching && crate::wins::front_is_locked();
                // Tried out before it matters: once Windows has seen Win it is too late.
                on.deaf = probe && !mask_key();
                let v = STATE.with_borrow_mut(|(m, _)| m.step(vk, down, &on, k.time, injected));
                if v.key == Some(Key::Native(VK_S.0, true)) {
                    SNIP.store(GetTickCount64(), Relaxed);
                }
                // First of all: what the shell does with the key may bring a program to the front that runs as administrator,
                // and with that in front Windows takes no keys from us.
                if v.mask {
                    mask_key();
                }
                if let Some(key) = v.key {
                    // Before the shell gets to it, so the next key already goes to the switcher.
                    if matches!(key, Key::Switch(_) | Key::SwitchApp(_)) {
                        SWITCHING.store(true, Relaxed);
                    }
                    STATE.with_borrow(|(_, post)| {
                        if let Some(p) = post {
                            p(key);
                        }
                    });
                }
                let owed = STATE.with_borrow_mut(|(m, _)| m.owed(vk, down, passed.is_some()));
                if v.swallow {
                    if owed {
                        CallNextHookEx(None, code, w, l);
                    }
                    return LRESULT(1);
                }
            }
        }
        passed.unwrap_or_else(|| CallNextHookEx(None, code, w, l))
    }
}

/// Install the hook. Does nothing if it is already there. If Windows refuses, the next call tries again.
pub fn start(post: Post<Key>) {
    if THREAD.load(Relaxed) != 0 {
        return;
    }
    let (tx, rx) = std::sync::mpsc::channel();
    crate::util::thread("keys", move || unsafe {
        let _ = SetThreadPriority(GetCurrentThread(), THREAD_PRIORITY_TIME_CRITICAL);
        STATE.set((Machine::default(), Some(post)));
        let Ok(h) = SetWindowsHookExW(WH_KEYBOARD_LL, Some(hook), None, 0) else { return };
        THREAD.store(GetCurrentThreadId(), Relaxed);
        let _ = tx.send(());
        let mut m = MSG::default();
        while GetMessageW(&mut m, None, 0, 0).as_bool() {}
        let _ = UnhookWindowsHookEx(h);
        THREAD.store(0, Relaxed);
    });
    let _ = rx.recv_timeout(std::time::Duration::from_secs(2));
}
/// Remove the hook entirely.
pub fn stop() {
    let t = THREAD.load(Relaxed);
    if t != 0 {
        unsafe {
            let _ = PostThreadMessageW(t, WM_QUIT, WPARAM(0), LPARAM(0));
        }
        for _ in 0..50 {
            if THREAD.load(Relaxed) == 0 {
                break;
            }
            std::thread::sleep(std::time::Duration::from_millis(2));
        }
        SWITCHING.store(false, Relaxed);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    const ALL: On =
        On { win_only: false, win: true, their_start: false, alt_tab: true, volume: true, clips: true, search: true, notes: true, switching: false, above_tab: false, deaf: false, locked: false };
    fn run(m: &mut Machine, on: &On, keys: &[(u16, bool)]) -> Vec<Verdict> {
        keys.iter().map(|k| m.step(k.0, k.1, on, 0, false)).collect()
    }
    const LWIN: u16 = VK_LWIN.0;
    const ALT: u16 = VK_LMENU.0;
    const TAB: u16 = VK_TAB.0;

    #[test]
    fn volume_keys_with_another_one_are_left_to_whoever_wants_them() {
        const UP: u16 = VK_VOLUME_UP.0;
        for with in [VK_LCONTROL, VK_RCONTROL, VK_LSHIFT, VK_RSHIFT, VK_LMENU].map(|v| v.0) {
            let v = run(&mut Machine::default(), &ALL, &[(with, true), (UP, true), (UP, false), (with, false), (UP, true), (UP, false)]);
            assert_eq!(v.iter().map(|v| (v.swallow, v.key)).collect::<Vec<_>>()[1..3], [(false, None); 2], "{with:#x}");
            assert_eq!((v[4].swallow, v[4].key, v[5].swallow), (true, Some(Key::VolumeUp), true), "{with:#x}");
        }
    }
    #[test]
    fn the_start_menu_of_windows_gets_its_keys() {
        const CTRL: u16 = VK_LCONTROL.0;
        const ESC: u16 = VK_ESCAPE.0;
        let theirs = On { their_start: true, ..ALL };
        for on in [&theirs, &On { their_start: true, deaf: true, ..ALL }, &On { their_start: true, win_only: true, win: false, ..ALL }] {
            for keys in [[(LWIN, true), (LWIN, false)].as_slice(), &[(CTRL, true), (ESC, true), (ESC, false), (CTRL, false)]] {
                assert!(run(&mut Machine::default(), on, keys).iter().all(|v| *v == Verdict::default()));
            }
        }
        // Win+A is still ours, and must not open it.
        let v = run(&mut Machine::default(), &theirs, &[(LWIN, true), (0x41, true), (0x41, false), (LWIN, false)]);
        assert_eq!((v[1].key, v[3].mask, v[3].key), (Some(Key::Quick), true, None));
    }
    #[test]
    fn win_alone_opens_start_and_hides_it_from_windows() {
        let v = run(&mut Machine::default(), &ALL, &[(LWIN, true), (LWIN, true), (LWIN, false)]);
        assert_eq!(v[2], Verdict { swallow: false, mask: true, key: Some(Key::Win) });
        assert!(v.iter().all(|v| !v.swallow));
    }
    #[test]
    fn only_some_keys_change_the_language() {
        let none = Held { win: false, alt: false, shift: false, ctrl: false };
        let shift = Held { shift: true, ..none };
        let says = |v: VIRTUAL_KEY, down, h, modes| may_change_language(v.0, down, h, modes);
        // Alt+Shift, Ctrl+Shift and Win+Space, when they are let go.
        for (v, h) in [(VK_LSHIFT, Held { alt: true, ..shift }), (VK_LMENU, Held { alt: true, ..shift }), (VK_LCONTROL, Held { ctrl: true, ..shift }), (VK_LWIN, Held { win: true, ..none })] {
            assert_eq!([says(v, true, h, false), says(v, false, h, false)], [false, true]);
        }
        // Capital letters are written all the time. Only an input method takes Shift for more.
        assert_eq!([says(VK_LSHIFT, false, shift, false), says(VK_LSHIFT, false, shift, true)], [false, true]);
        assert_eq!([says(VK_KANJI, true, none, false), says(VK_KANJI, true, none, true)], [false, true]);
        assert!(!says(VK_ESCAPE, true, none, true) && !says(VK_A, false, shift, true) && !says(VK_SPACE, false, none, true));
    }
    #[test]
    fn a_shortcut_lets_go_of_every_key() {
        let (ctrl, win) = (VK_LCONTROL, VK_LWIN);
        assert_eq!(strokes(&[ctrl, win], VK_RIGHT), [(ctrl, false), (win, false), (VK_RIGHT, false), (VK_RIGHT, true), (win, true), (ctrl, true)]);
        assert_eq!(strokes(&[win], VK_TAB), [(win, false), (VK_TAB, false), (VK_TAB, true), (win, true)]);
    }
    #[test]
    fn windows_shortcuts_stay_with_windows() {
        // Win+E, Win+Shift+S
        for keys in [&[(LWIN, true), (0x45, true), (0x45, false), (LWIN, false)][..], &[(LWIN, true), (VK_LSHIFT.0, true), (0x53, true), (0x53, false), (VK_LSHIFT.0, false), (LWIN, false)]] {
            assert!(run(&mut Machine::default(), &ALL, keys).iter().all(|v| *v == Verdict::default()));
        }
    }
    #[test]
    fn game_mode_keeps_win_combinations_native() {
        let on = On { win_only: true, win: false, alt_tab: false, volume: false, clips: false, notes: false, ..ALL };
        for win in [LWIN, VK_RWIN.0] {
            let press = [(win, true), (win, false)];
            assert_eq!(run(&mut Machine::default(), &on, &press)[1], Verdict { swallow: false, mask: true, key: Some(Key::Win) });
            for key in [VK_A.0, VK_S.0, VK_V.0, VK_E.0, VK_1.0] {
                let chord = [(win, true), (key, true), (key, false), (win, false)];
                assert!(run(&mut Machine::default(), &on, &chord).iter().all(|v| *v == Verdict::default()));
            }
        }
        let keys = [(ALT, true), (TAB, true), (TAB, false), (ALT, false), (VK_VOLUME_UP.0, true), (VK_VOLUME_UP.0, false)];
        assert!(run(&mut Machine::default(), &on, &keys).iter().all(|v| *v == Verdict::default()));
    }
    #[test]
    fn when_windows_takes_no_keys_from_us() {
        for on in [On { deaf: true, ..ALL }, On { deaf: true, win_only: true, win: false, clips: false, notes: false, ..ALL }] {
            // On its own: Windows hears nothing of it, so it cannot open its Start either.
            let v = run(&mut Machine::default(), &on, &[(LWIN, true), (LWIN, true), (LWIN, false)]);
            assert!(v.iter().all(|v| v.swallow));
            assert_eq!((v[0].key, v[1].key, v[2].key), (None, None, Some(Key::Win)));
            // What Windows would do with it is left to the shell, and what nobody can do goes to the game.
            let v = run(&mut Machine::default(), &on, &[(LWIN, true), (VK_E.0, true), (VK_E.0, false), (VK_W.0, true), (VK_W.0, false), (LWIN, false), (VK_E.0, true)]);
            assert_eq!((v[1].key, v[1].swallow, v[2].swallow), (Some(Key::Native(VK_E.0, false)), true, true));
            assert!(v[3..5].iter().all(|v| *v == Verdict::default()));
            assert_eq!((v[5].swallow, v[5].key), (true, None), "Start must not open afterwards");
            assert_eq!(v[6], Verdict::default());
        }
        let v = run(&mut Machine::default(), &On { deaf: true, ..ALL }, &[(LWIN, true), (0x33, true), (0x33, false), (LWIN, false)]);
        assert_eq!((v[1].key, v[3].key), (Some(Key::App(2, false)), None));
        // To a side, and with Shift to the next screen, whichever of the two is let go first.
        for arrow in [VK_LEFT.0, VK_RIGHT.0] {
            let on = On { deaf: true, ..ALL };
            let v = run(&mut Machine::default(), &on, &[(LWIN, true), (arrow, true), (arrow, true), (LWIN, false), (arrow, false), (arrow, true)]);
            assert_eq!((v[1].key, v[2].key, v[3].key), (Some(Key::Native(arrow, false)), None, None));
            assert!(v[..5].iter().all(|v| v.swallow) && v[5] == Verdict::default());
            let shift = VK_LSHIFT.0;
            let v = run(&mut Machine::default(), &on, &[(LWIN, true), (shift, true), (arrow, true), (shift, false), (arrow, false), (LWIN, false)]);
            assert_eq!((v[2].key, v[5].key), (Some(Key::Native(arrow, true)), None));
            assert!([0, 2, 4, 5].iter().all(|n| v[*n].swallow) && !v[1].swallow && !v[3].swallow, "Windows knows Shift and needs its release");
            // Where Windows takes our keys, it does all of it by itself.
            let v = run(&mut Machine::default(), &ALL, &[(LWIN, true), (arrow, true), (arrow, false), (LWIN, false)]);
            assert!(v.iter().all(|v| *v == Verdict::default()));
        }
        // Win left to Windows stays with Windows, whatever becomes of our keys.
        let v = run(&mut Machine::default(), &On { deaf: true, win: false, ..ALL }, &[(LWIN, true), (LWIN, false)]);
        assert!(v.iter().all(|v| !v.swallow && v.key.is_none()));
        // Several while it is held, although Windows says that it is not.
        let mut m = Machine::default();
        let on = On { deaf: true, ..ALL };
        let none = Held { win: false, alt: false, shift: false, ctrl: false };
        let mut at = |vk: u16, down: bool, now: u32| {
            m.agree(vk, none, now);
            m.step(vk, down, &on, now, false)
        };
        at(LWIN, true, 0);
        for t in [1000, 3000, 6000] {
            assert_eq!(at(VK_UP.0, true, t).key, Some(Key::Native(VK_UP.0, false)));
            at(VK_UP.0, false, t + 50);
        }
        assert_eq!(at(VK_E.0, true, 20_000), Verdict::default(), "nobody holds it for that long");
    }
    #[test]
    fn game_switcher_works_with_or_without_start() {
        for win_only in [false, true] {
            let on = On { win_only, win: false, volume: false, clips: false, notes: false, ..ALL };
            let mut m = Machine::default();
            let start = run(&mut m, &on, &[(ALT, true), (TAB, true)]);
            assert_eq!(start[1], Verdict { swallow: true, mask: false, key: Some(Key::Switch(false)) });
            let switching = On { switching: true, ..on };
            let next = run(&mut m, &switching, &[(TAB, false), (VK_LSHIFT.0, true), (TAB, true), (TAB, false), (VK_LSHIFT.0, false), (ALT, false)]);
            assert!(next[0].swallow);
            assert_eq!(next[2].key, Some(Key::Switch(true)));
            assert_eq!(next[5].key, Some(Key::SwitchDone));
        }
    }
    #[test]
    fn numbered_apps() {
        let v = run(&mut Machine::default(), &ALL, &[(LWIN, true), (0x33, true), (0x33, true), (0x33, false), (LWIN, false)]);
        assert_eq!(v[1], Verdict { swallow: true, mask: true, key: Some(Key::App(2, false)) });
        assert_eq!(v[2], Verdict { swallow: true, ..Default::default() }, "holding the key does not repeat");
        assert_eq!(v[4], Verdict { swallow: false, mask: true, key: None }, "start must not open afterwards");
    }
    #[test]
    fn win_x_opens_one_menu_and_no_start() {
        let v = run(&mut Machine::default(), &ALL, &[(LWIN, true), (VK_X.0, true), (VK_X.0, true), (VK_X.0, false), (LWIN, false)]);
        assert_eq!(v[1], Verdict { swallow: true, mask: true, key: Some(Key::System) });
        assert!(v[2].swallow && v[3].swallow && v[2..].iter().all(|v| v.key.is_none()));
        assert_eq!(run(&mut Machine::default(), &On { win: false, ..ALL }, &[(LWIN, true), (VK_X.0, true)])[1], Verdict::default());
    }
    #[test]
    fn win_n_opens_notifications() {
        let v = run(&mut Machine::default(), &ALL, &[(LWIN, true), (0x4E, true), (0x4E, false), (LWIN, false)]);
        assert_eq!(v[1], Verdict { swallow: true, mask: true, key: Some(Key::Notifications) });
        assert!(v[2].swallow);
        assert_eq!(v[3], Verdict { swallow: false, mask: true, key: None });
        // With nothing to show here, it stays with Windows.
        let v = run(&mut Machine::default(), &On { search: false, ..ALL }, &[(LWIN, true), (0x53, true), (0x53, false), (LWIN, false)]);
        assert!(v.iter().all(|v| *v == Verdict::default()), "Win+S is that of Windows");
        let v = run(&mut Machine::default(), &On { notes: false, ..ALL }, &[(LWIN, true), (0x4E, true), (0x4E, false), (LWIN, false)]);
        assert!(v.iter().all(|v| *v == Verdict::default()));
    }
    #[test]
    fn what_was_copied() {
        const V: u16 = 0x56;
        let press = [(LWIN, true), (V, true), (V, true), (V, false), (LWIN, false)];
        // With and without the Windows key itself; neither opens the Start menu of Windows afterwards.
        for on in [ALL, On { win: false, ..ALL }] {
            let v = run(&mut Machine::default(), &on, &press);
            assert_eq!(v[1], Verdict { swallow: true, mask: true, key: Some(Key::Clips) });
            assert_eq!((v[2].key, v[2].swallow, v[3].swallow), (None, true, true));
            assert_eq!(v[4], Verdict { swallow: false, mask: true, key: None });
        }
        // Otherwise the list of Windows opens, and Win+Shift+V is somebody else's.
        for (on, keys) in [(On { clips: false, ..ALL }, &press[..]), (ALL, &[(LWIN, true), (VK_LSHIFT.0, true), (V, true), (V, false)])] {
            assert!(run(&mut Machine::default(), &on, keys).iter().all(|v| *v == Verdict::default()));
        }
        // Nothing else is touched when only this is on.
        let v = run(&mut Machine::default(), &On { win: false, ..ALL }, &[(LWIN, true), (0x33, true), (0x33, false), (LWIN, false)]);
        assert!(v.iter().all(|v| *v == Verdict::default()));
    }
    #[test]
    fn sound_shortcut() {
        const CTRL: u16 = VK_LCONTROL.0;
        const V: u16 = 0x56;
        // Ctrl then Win then V.
        let v = run(&mut Machine::default(), &ALL, &[(CTRL, true), (LWIN, true), (V, true), (V, true), (V, false), (LWIN, false), (CTRL, false)]);
        assert_eq!(v[2], Verdict { swallow: true, mask: true, key: Some(Key::Sound) });
        assert_eq!((v[3].key, v[3].swallow, v[4].swallow), (None, true, true));
        assert_eq!(v[5], Verdict { swallow: false, mask: true, key: None }, "start must not open afterwards");
        // Win then Ctrl then V.
        let v = run(&mut Machine::default(), &ALL, &[(LWIN, true), (CTRL, true), (V, true), (V, false), (CTRL, false), (LWIN, false)]);
        assert_eq!(v[2], Verdict { swallow: true, mask: true, key: Some(Key::Sound) });
        assert!(v[3].swallow);
        // Ctrl+Win+Shift+V and win: false stay with Windows.
        for (on, keys) in [
            (ALL, &[(CTRL, true), (LWIN, true), (VK_LSHIFT.0, true), (V, true), (V, false), (VK_LSHIFT.0, false), (LWIN, false), (CTRL, false)][..]),
            (On { win: false, ..ALL }, &[(CTRL, true), (LWIN, true), (V, true), (V, false), (LWIN, false), (CTRL, false)][..]),
        ] {
            assert!(run(&mut Machine::default(), &on, keys).iter().all(|v| *v == Verdict::default()));
        }
    }
    #[test]
    fn alt_tab() {
        let mut m = Machine::default();
        let v = run(&mut m, &ALL, &[(ALT, true), (TAB, true)]);
        assert_eq!(v[1].key, Some(Key::Switch(false)));
        let on = On { switching: true, ..ALL };
        let v = run(&mut m, &on, &[(TAB, false), (0x31, true), (ALT, false)]);
        assert_eq!(v[1], Verdict { swallow: true, mask: false, key: Some(Key::SwitchKey(0x31)) });
        assert_eq!(v[2], Verdict { swallow: false, mask: true, key: Some(Key::SwitchDone) });
    }
    #[test]
    fn letting_go_of_alt_after_a_choice_does_not_switch_twice() {
        for choice in [Some(VK_RETURN), Some(VK_2), None] {
            let mut m = Machine::default();
            run(&mut m, &ALL, &[(ALT, true), (TAB, true), (TAB, false)]);
            if let Some(k) = choice {
                let v = run(&mut m, &On { switching: true, ..ALL }, &[(k.0, true)]);
                assert_eq!(v[0].key, Some(Key::SwitchKey(k.0)));
                assert!(run(&mut m, &ALL, &[(k.0, false)])[0].swallow);
            }
            // Enter, a number or a click has already closed the switcher.
            assert_eq!(run(&mut m, &ALL, &[(ALT, false)])[0], Verdict { swallow: false, mask: true, key: None });
        }
    }
    #[test]
    fn alt_tab_is_left_to_windows_where_only_it_can_switch() {
        let mut m = Machine::default();
        let locked = On { locked: true, ..ALL };
        assert!(run(&mut m, &locked, &[(ALT, true), (TAB, true), (TAB, false)]).iter().all(|v| *v == Verdict::default()));
        let above = On { above_tab: true, ..locked };
        assert_eq!(m.step(VK_OEM_3.0, true, &above, 0, false), Verdict::default(), "and the key above Tab to the app");
        // The list of Windows is in front now.
        assert!(run(&mut m, &ALL, &[(TAB, true), (TAB, false), (ALT, false)]).iter().all(|v| *v == Verdict::default()));
        assert_eq!(run(&mut m, &ALL, &[(ALT, true), (TAB, true)])[1].key, Some(Key::Switch(false)));
    }
    #[test]
    fn alt_and_the_key_above_tab() {
        const KEY: u16 = VK_OEM_3.0;
        // `on.above_tab` is about one key, so each is typed with its own.
        let typed = |on: &On, keys: &[(u16, bool)]| {
            let (mut m, mut switching) = (Machine::default(), false);
            let one = |k: &(u16, bool)| {
                let v = m.step(k.0, k.1, &On { switching, above_tab: on.above_tab && k.0 == KEY, ..ALL }, 0, false);
                switching |= matches!(v.key, Some(Key::Switch(_) | Key::SwitchApp(_)));
                v
            };
            keys.iter().map(one).collect::<Vec<_>>()
        };
        let on = On { above_tab: true, ..ALL };
        let v = typed(&on, &[(ALT, true), (KEY, true), (KEY, false), (VK_LSHIFT.0, true), (KEY, true), (KEY, false), (VK_LSHIFT.0, false), (TAB, true), (TAB, false), (ALT, false)]);
        assert_eq!((v[1].key, v[4].key, v[7].key), (Some(Key::SwitchApp(false)), Some(Key::SwitchApp(true)), Some(Key::Switch(false))));
        assert!([1, 2, 4, 5].iter().all(|n| v[*n].swallow));
        assert_eq!(v[9], Verdict { swallow: false, mask: true, key: Some(Key::SwitchDone) });
        // Alt let go first: the release still goes where the press went.
        let v = typed(&on, &[(ALT, true), (KEY, true), (ALT, false), (KEY, false), (KEY, true), (KEY, false)]);
        assert!(v[3].swallow && v[4..] == [Verdict::default(), Verdict::default()]);
        // Pressed before Alt, on its own, with AltGr, with Win, or switched off, it is not ours.
        for (on, keys) in [
            (&on, &[(KEY, true), (ALT, true), (KEY, false), (ALT, false)][..]),
            (&on, &[(KEY, true), (KEY, false)]),
            (&on, &[(VK_LCONTROL.0, true), (VK_RMENU.0, true), (KEY, true), (KEY, false), (VK_LCONTROL.0, false), (VK_RMENU.0, false)]),
            (&on, &[(LWIN, true), (ALT, true), (KEY, true), (KEY, false), (ALT, false), (LWIN, false)]),
            (&ALL, &[(ALT, true), (KEY, true), (KEY, false), (ALT, false)]),
        ] {
            assert!(typed(on, keys).iter().all(|v| *v == Verdict::default()), "{keys:?}");
        }
    }
    #[test]
    fn ctrl_w_closes_a_window_in_the_switcher() {
        const CTRL: u16 = VK_LCONTROL.0;
        const W: u16 = VK_W.0;
        let on = On { switching: true, ..ALL };
        let close = Some(Key::SwitchKey(VK_DELETE.0));
        let mut m = Machine::default();
        run(&mut m, &ALL, &[(ALT, true), (TAB, true), (TAB, false)]);
        let v = run(&mut m, &on, &[(W, true), (W, false), (CTRL, true), (W, true), (W, true), (W, false), (CTRL, false), (W, true), (W, false), (ALT, false)]);
        assert_eq!((v[0].key, v[3].key, v[4].key, v[7].key), (Some(Key::SwitchKey(W)), close, None, Some(Key::SwitchKey(W))), "only with Ctrl, and once");
        assert!(v[3].swallow && v[4].swallow && v[5].swallow && !v[2].swallow && !v[6].swallow);
        assert_eq!(v[9].key, Some(Key::SwitchDone));
        let v = run(&mut m, &on, &[(ALT, true), (VK_DELETE.0, true), (VK_DELETE.0, true), (VK_DELETE.0, false), (VK_DELETE.0, true)]);
        assert_eq!((v[1].key, v[2].key, v[4].key), (close, None, close), "Delete does the same");
        // The keyboard sends Ctrl with AltGr.
        let mut m = Machine::default();
        run(&mut m, &ALL, &[(CTRL, true), (VK_RMENU.0, true), (TAB, true), (TAB, false)]);
        assert_eq!(run(&mut m, &on, &[(W, true)])[0].key, Some(Key::SwitchKey(W)));
    }
    #[test]
    fn releases_follow_their_presses() {
        const CTRL: u16 = VK_LCONTROL.0;
        const W: u16 = 0x57;
        let mut m = Machine::default();
        // AltGr is Ctrl and Alt together; W was held before.
        run(&mut m, &ALL, &[(W, true), (CTRL, true), (VK_RMENU.0, true), (TAB, true)]);
        let on = On { switching: true, ..ALL };
        let v = run(&mut m, &on, &[(W, true), (W, false), (CTRL, false), (TAB, false), (0x31, true), (VK_RMENU.0, false)]);
        assert!(v[0].swallow, "repeats belong to the switcher");
        assert!(!v[1].swallow && !v[2].swallow, "Windows saw these go down");
        assert!(v[3].swallow, "and this one it did not");
        assert!(run(&mut m, &ALL, &[(0x31, false)])[0].swallow, "even when the switcher is gone");
        // Win+3, and Win is let go first: what repeats now is typed.
        let v = run(&mut m, &ALL, &[(LWIN, true), (0x33, true), (LWIN, false), (0x33, true), (0x33, false)]);
        assert!(v[1].swallow && !v[3].swallow && !v[4].swallow);
    }
    #[test]
    fn a_release_that_never_came() {
        let mut m = Machine::default();
        // Win+L; Win is let go on the lock screen.
        run(&mut m, &ALL, &[(LWIN, true), (0x4C, true)]);
        m.agree(0x41, Held { win: false, alt: false, shift: false, ctrl: false }, 100);
        assert_eq!(m.step(0x41, true, &ALL, 100, false), Verdict::default(), "just the letter a");
    }
    #[test]
    fn deferred_win_and_injected_replay_for_win_space() {
        let no_win = Held { win: false, alt: false, shift: false, ctrl: false };
        let mut m = Machine::default();
        assert_eq!(m.step(LWIN, true, &ALL, 0, false), Verdict::default());
        m.agree(VK_SPACE.0, no_win, 110);
        assert_eq!(m.step(VK_SPACE.0, true, &ALL, 110, false), Verdict::default());
        // A downstream hook (e.g. PowerToys) re-injects Win down.
        assert_eq!(m.step(LWIN, true, &ALL, 110, true), Verdict::default());
        assert_eq!(m.step(LWIN, false, &ALL, 220, false), Verdict::default());
        m.agree(VK_SPACE.0, no_win, 236);
        assert_eq!(m.step(VK_SPACE.0, false, &ALL, 236, false), Verdict::default());
    }
    #[test]
    fn deferred_win_and_injected_replay_for_win_v_passthrough_and_kept() {
        const V: u16 = 0x56;
        let no_win = Held { win: false, alt: false, shift: false, ctrl: false };

        // Passthrough (clips: false): system Win+V opens and releasing Win neither masks nor opens Start.
        let mut m = Machine::default();
        let off = On { clips: false, ..ALL };
        assert_eq!(m.step(LWIN, true, &off, 0, false), Verdict::default());
        m.agree(V, no_win, 200);
        assert_eq!(m.step(V, true, &off, 200, false), Verdict::default());
        assert_eq!(m.step(LWIN, true, &off, 200, true), Verdict::default());
        assert_eq!(m.step(V, false, &off, 300, false), Verdict::default());
        assert_eq!(m.step(LWIN, false, &off, 360, false), Verdict::default());

        // Kept (clips: true): Win+V is swallowed and emits Key::Clips; releasing Win only masks.
        let mut m = Machine::default();
        assert_eq!(m.step(LWIN, true, &ALL, 0, false), Verdict::default());
        m.agree(V, no_win, 200);
        assert_eq!(m.step(V, true, &ALL, 200, false), Verdict { swallow: true, mask: true, key: Some(Key::Clips) });
        assert_eq!(m.step(LWIN, true, &ALL, 200, true), Verdict::default());
        assert_eq!(m.step(V, false, &ALL, 300, false), Verdict { swallow: true, mask: false, key: None });
        assert_eq!(m.step(LWIN, false, &ALL, 360, false), Verdict { swallow: false, mask: true, key: None });
    }
    #[test]
    fn a_win_tap_replayed_after_release_masks_windows_without_toggling_twice() {
        let toggle = Verdict { swallow: false, mask: true, key: Some(Key::Win) };
        for win in [LWIN, VK_RWIN.0] {
            let mut m = Machine::default();
            let mut tap = |at: u32, injected| {
                assert_eq!(m.step(win, true, &ALL, at.wrapping_sub(5), injected), Verdict::default());
                m.step(win, false, &ALL, at, injected)
            };
            assert_eq!(tap(u32::MAX - 15, false), toggle);
            assert_eq!(tap(15, true), Verdict { swallow: false, mask: true, key: None });
            assert_eq!(tap(30, true), toggle, "only the first replay belongs to the physical tap");
            assert_eq!(tap(60, false), toggle);
            assert_eq!(tap(90, false), toggle, "two quick physical taps are two presses");
            assert_eq!(tap(90 + WIN_REPLAY_MS + 10, true), toggle, "a later software tap stands alone");
        }
    }
    #[test]
    fn a_win_key_sent_by_a_program() {
        let mut m = Machine::default();
        let mut sent = |vk, down| m.step(vk, down, &ALL, 0, true);
        assert_eq!(sent(LWIN, true), Verdict::default());
        assert_eq!(sent(LWIN, false), Verdict { swallow: false, mask: true, key: Some(Key::Win) });
        sent(LWIN, true);
        assert_eq!(sent(0x56, true), Verdict { swallow: true, mask: true, key: Some(Key::Clips) });
        sent(0x56, false);
        assert_eq!(sent(LWIN, false), Verdict { swallow: false, mask: true, key: None });
        // The next one is by hand again, and only the finger ends it.
        assert_eq!(m.step(LWIN, true, &ALL, 0, false), Verdict::default());
        assert_eq!(m.step(LWIN, false, &ALL, 0, true), Verdict::default());
        assert_eq!(m.step(LWIN, false, &ALL, 0, false).key, Some(Key::Win));
    }
    #[test]
    fn a_key_that_someone_else_kept_is_not_win_alone() {
        // While the choice of screens of Windows is open, it keeps the press of P in Win+P, and only its release gets here.
        const P: u16 = VK_P.0;
        let mut m = Machine::default();
        let chord = [(LWIN, true), (P, true), (P, false), (LWIN, false)];
        assert!(run(&mut m, &ALL, &chord).iter().all(|v| *v == Verdict::default()));
        for _ in 0..2 {
            let v = run(&mut m, &ALL, &[(LWIN, true), (P, false), (LWIN, false)]);
            assert_eq!(v[2], Verdict { swallow: false, mask: true, key: None });
        }
        assert_eq!(run(&mut m, &ALL, &[(LWIN, true), (LWIN, false)])[1].key, Some(Key::Win), "Win alone still opens Start");
    }
    #[test]
    fn stray_win_release_does_not_open_start() {
        let v = run(&mut Machine::default(), &ALL, &[(LWIN, false)]);
        assert_eq!(v[0], Verdict::default());
    }
    #[test]
    fn agree_clearing_win_suppresses_start_on_release() {
        let mut m = Machine::default();
        assert_eq!(m.step(LWIN, true, &ALL, 0, false), Verdict::default());
        // After 2s without Windows reporting Win held, agree() clears win and marks used.
        m.agree(VK_SPACE.0, Held { win: false, alt: false, shift: false, ctrl: false }, 2500);
        assert_eq!(m.step(VK_SPACE.0, true, &ALL, 2500, false), Verdict::default());
        assert_eq!(m.step(VK_SPACE.0, false, &ALL, 2510, false), Verdict::default());
        assert_eq!(m.step(LWIN, false, &ALL, 2520, false), Verdict::default());
    }
    #[test]
    fn both_win_keys_held() {
        let mut m = Machine::default();
        let v = run(&mut m, &ALL, &[(LWIN, true), (VK_RWIN.0, true), (0x33, true), (VK_RWIN.0, false), (LWIN, false)]);
        assert_eq!(v[0], Verdict::default());
        assert_eq!(v[1], Verdict::default());
        assert_eq!(v[2], Verdict { swallow: true, mask: true, key: Some(Key::App(2, false)) });
        assert_eq!(v[3], Verdict::default());
        assert_eq!(v[4], Verdict { swallow: false, mask: true, key: None });
    }
    #[test]
    fn win_release_after_modifiers_or_without_press() {
        const CTRL: u16 = VK_LCONTROL.0;
        const SHIFT: u16 = VK_LSHIFT.0;
        // Modifiers held before Win, or Shift pressed with Win, must not open Start on Win release.
        for keys in [
            &[(CTRL, true), (LWIN, true), (LWIN, false), (CTRL, false)][..],
            &[(ALT, true), (LWIN, true), (LWIN, false), (ALT, false)][..],
            &[(SHIFT, true), (LWIN, true), (LWIN, false), (SHIFT, false)][..],
            &[(LWIN, true), (SHIFT, true), (SHIFT, false), (LWIN, false)][..],
        ] {
            assert!(run(&mut Machine::default(), &ALL, keys).iter().all(|v| !v.swallow && !v.mask && v.key.is_none()));
        }
        // Win+Shift+1 still launches a new window and masks Windows Start on release, in either modifier order.
        for keys in [
            &[(LWIN, true), (SHIFT, true), (0x31, true), (0x31, false), (SHIFT, false), (LWIN, false)][..],
            &[(SHIFT, true), (LWIN, true), (0x31, true), (0x31, false), (LWIN, false), (SHIFT, false)][..],
        ] {
            let v = run(&mut Machine::default(), &ALL, keys);
            assert_eq!(v[2], Verdict { swallow: true, mask: true, key: Some(Key::App(0, true)) });
            let release = v.iter().zip(keys).find(|(_, k)| *k == &(LWIN, false)).unwrap().0;
            assert_eq!(*release, Verdict { swallow: false, mask: true, key: None });
        }
        // Alt was let go where we could not see it, over a program running as administrator.
        let mut m = Machine::default();
        m.step(ALT, true, &ALL, 0, false);
        m.agree(LWIN, Held { win: false, alt: false, shift: false, ctrl: false }, 0);
        assert_eq!(run(&mut m, &ALL, &[(LWIN, true), (LWIN, false)])[1].key, Some(Key::Win));
    }
    #[test]
    fn ctrl_esc_opens_start() {
        const CTRL: u16 = VK_LCONTROL.0;
        const ESC: u16 = VK_ESCAPE.0;
        let v = run(&mut Machine::default(), &ALL, &[(CTRL, true), (ESC, true), (ESC, true), (ESC, false), (CTRL, false)]);
        assert_eq!(v[1], Verdict { swallow: true, mask: false, key: Some(Key::Win) });
        assert_eq!(v[2], Verdict { swallow: true, ..Default::default() }, "holding the key does not repeat");
        assert!(v[3].swallow && !v[4].swallow);
        // During a game too, where only Win alone is ours.
        let game = On { win_only: true, win: false, alt_tab: false, volume: false, clips: false, notes: false, ..ALL };
        let v = run(&mut Machine::default(), &game, &[(CTRL, true), (ESC, true), (ESC, false), (CTRL, false)]);
        assert_eq!(v[1], Verdict { swallow: true, mask: false, key: Some(Key::Win) });
        assert!(v[2].swallow && !v[3].swallow);
        let v = run(&mut Machine::default(), &game, &[(CTRL, true), (VK_LSHIFT.0, true), (ESC, true), (ESC, false)]);
        assert!(v.iter().all(|v| *v == Verdict::default()));
        // Ctrl+Shift+Esc stays Task Manager, and handing Win back to Windows leaves Ctrl+Esc alone.
        let v = run(&mut Machine::default(), &ALL, &[(CTRL, true), (VK_LSHIFT.0, true), (ESC, true), (ESC, false)]);
        assert!(v.iter().all(|v| *v == Verdict::default()));
        let v = run(&mut Machine::default(), &On { win: false, ..ALL }, &[(CTRL, true), (ESC, true), (ESC, false), (CTRL, false)]);
        assert!(v.iter().all(|v| *v == Verdict::default()));
    }
    #[test]
    fn ctrl_win_in_either_order_emits_no_mask_or_key() {
        const CTRL: u16 = VK_LCONTROL.0;
        for on in [ALL, On { win: false, ..ALL }] {
            for keys in [
                &[(LWIN, true), (CTRL, true), (CTRL, false), (LWIN, false)][..],
                &[(LWIN, true), (CTRL, true), (LWIN, false), (CTRL, false)][..],
                &[(CTRL, true), (LWIN, true), (LWIN, false), (CTRL, false)][..],
                &[(CTRL, true), (LWIN, true), (CTRL, false), (LWIN, false)][..],
            ] {
                assert!(run(&mut Machine::default(), &on, keys).iter().all(|v| *v == Verdict::default()));
            }
        }
    }
    #[test]
    fn no_key_is_tried_out_where_windows_takes_them() {
        let game = On { win_only: true, win: false, ..ALL };
        let off = On { win: false, ..ALL };
        for win in [LWIN, VK_RWIN.0] {
            // Win+Space on the desktop: nothing extra for the program that is typed into.
            assert!(!should_probe_deaf(win, true, false, false, &ALL, false));
            // After a game that is still running refused one.
            assert!(should_probe_deaf(win, true, false, false, &ALL, true));
            assert!(!should_probe_deaf(win, true, false, true, &ALL, true), "Ctrl+Win belongs to others");
            for refused in [false, true] {
                assert!(should_probe_deaf(win, true, false, false, &game, refused));
                assert!(should_probe_deaf(win, true, false, true, &game, refused), "Ctrl held for the game");
                assert!(!should_probe_deaf(win, true, false, false, &off, refused));
                for on in [&ALL, &game] {
                    assert!(!should_probe_deaf(win, true, true, false, on, refused), "held");
                    assert!(!should_probe_deaf(win, false, false, false, on, refused), "let go");
                }
            }
        }
        for other in [VK_LCONTROL.0, 0x41] {
            assert!(!should_probe_deaf(other, true, false, false, &game, true));
        }
    }
    #[test]
    fn win_with_ctrl_held_opens_nothing_in_a_game() {
        let game = On { win_only: true, win: false, ..ALL };
        let v = run(&mut Machine::default(), &game, &[(VK_LCONTROL.0, true), (LWIN, true), (LWIN, false), (VK_LCONTROL.0, false)]);
        assert_eq!(v[2], Verdict { swallow: false, mask: true, key: None });
    }
    #[test]
    fn alt_shift_tab_goes_backwards_whatever_windows_knows_of_shift() {
        let held = |shift| Held { win: false, alt: true, shift, ctrl: false };
        let tab = |m: &mut Machine, shift, now| {
            m.agree(TAB, held(shift), now);
            m.step(TAB, true, &ALL, now, false).key
        };
        let mut m = Machine::default();
        m.step(ALT, true, &ALL, 0, false);
        assert_eq!(tab(&mut m, true, 5), Some(Key::Switch(true)), "held since before we could see it");
        assert_eq!(tab(&mut m, false, 6), Some(Key::Switch(false)), "let go of where we could not see it");
        m.step(VK_LSHIFT.0, true, &ALL, 10, false);
        assert_eq!(tab(&mut m, false, 20), Some(Key::Switch(true)), "Windows is late");
        assert_eq!(tab(&mut m, false, 2500), Some(Key::Switch(false)), "but not that late");
    }
    #[test]
    fn letting_go_of_one_shift_leaves_the_other() {
        let mut m = Machine::default();
        let keys = [(ALT, true), (VK_LSHIFT.0, true), (VK_RSHIFT.0, true), (VK_RSHIFT.0, false), (TAB, true), (VK_LSHIFT.0, false), (TAB, true)];
        let v = run(&mut m, &ALL, &keys);
        assert_eq!((v[4].key, v[6].key), (Some(Key::Switch(true)), Some(Key::Switch(false))));
    }
    #[test]
    fn everything_off_changes_nothing() {
        let off = On { win: false, alt_tab: false, volume: false, clips: false, notes: false, ..ALL };
        let v = run(&mut Machine::default(), &off, &[(LWIN, true), (0x31, true), (0x56, true), (LWIN, false), (ALT, true), (TAB, true), (ALT, false), (VK_VOLUME_UP.0, true)]);
        assert!(v.iter().all(|v| *v == Verdict::default()));
    }

    // A remapping tool such as PowerToys that swaps Win and Alt, as on a Mac keyboard. A hook installed after the
    // tool's sees the key as it was typed, then what the tool sends in its place, and Windows never learns of the first.
    // The keys on the right may be swapped for the ones on the left, or for each other.
    const SWAPPED: [[(u16, u16); 4]; 2] = [[(LWIN, ALT), (ALT, LWIN), (VK_RWIN.0, ALT), (VK_RMENU.0, LWIN)], [(LWIN, ALT), (ALT, LWIN), (VK_RWIN.0, VK_RMENU.0), (VK_RMENU.0, VK_RWIN.0)]];
    #[derive(Clone, Copy, Debug)]
    enum Order {
        NoRemap,
        SmoothFirst,
        ToolFirst,
    }
    const BOTH: [Order; 2] = [Order::SmoothFirst, Order::ToolFirst];
    /// Types the keys; what the shell was told, and how often the Start menu of Windows would open.
    fn type_keys(order: Order, keys: &[(u16, bool)]) -> (Vec<Key>, usize) {
        let [left, same] = SWAPPED.map(|table| type_on(&table, order, keys));
        assert_eq!(left, same, "{order:?} {keys:?}: the right keys swapped for left or for right ones");
        left
    }
    fn type_on(table: &[(u16, u16)], order: Order, keys: &[(u16, bool)]) -> (Vec<Key>, usize) {
        let (mut m, mut system, mut on) = (Machine::default(), [false; 256], ALL);
        let (mut told, mut alone, mut starts, mut now) = (vec![], false, 0, 0);
        for &(typed, down) in keys {
            now += 10;
            let sent = match order {
                Order::NoRemap => typed,
                _ => table.iter().find(|s| s.0 == typed).map_or(typed, |s| s.1),
            };
            let mut see = |m: &mut Machine, vk: u16, injected: bool, system: &[bool; 256], on: &mut On| {
                let held = |k: &[VIRTUAL_KEY]| k.iter().any(|k| system[k.0 as usize]);
                m.agree(vk, Held { win: held(&[VK_LWIN, VK_RWIN]), alt: held(&[VK_LMENU, VK_RMENU]), shift: held(&[VK_LSHIFT]), ctrl: held(&[VK_LCONTROL]) }, now);
                let v = m.step(vk, down, on, now, injected);
                if let Some(k) = v.key {
                    on.switching = matches!(k, Key::Switch(_) | Key::SwitchKey(_));
                    told.push(k);
                }
                v
            };
            if matches!(order, Order::SmoothFirst) && sent != typed {
                assert!(!see(&mut m, typed, false, &system, &mut on).swallow);
            }
            let v = see(&mut m, sent, sent != typed, &system, &mut on);
            if v.mask {
                alone = false;
            }
            if v.swallow {
                continue;
            }
            if sent == LWIN || sent == VK_RWIN.0 {
                if !down {
                    starts += usize::from(std::mem::take(&mut alone));
                } else if !system[sent as usize] {
                    alone = !system[ALT as usize] && !system[VK_RMENU.0 as usize];
                }
            } else {
                alone = false;
            }
            system[sent as usize] = down;
        }
        (told, starts)
    }
    fn chord(keys: &[u16]) -> Vec<(u16, bool)> {
        keys.iter().map(|k| (*k, true)).chain(keys.iter().rev().map(|k| (*k, false))).collect()
    }
    /// The keys that act as Win once swapped, and those that act as Alt.
    const AS_WIN: [u16; 2] = [ALT, VK_RMENU.0];
    const AS_ALT: [u16; 2] = [LWIN, VK_RWIN.0];

    #[test]
    fn a_remapped_win_key_alone_opens_our_start() {
        for order in BOTH {
            for k in AS_WIN {
                assert_eq!(type_keys(order, &chord(&[k])), (vec![Key::Win], 0), "{order:?} {k}");
                // Held long enough to repeat.
                assert_eq!(type_keys(order, &[(k, true), (k, true), (k, true), (k, false)]), (vec![Key::Win], 0), "{order:?} {k} held");
            }
        }
    }
    #[test]
    fn shortcuts_with_a_remapped_win_key() {
        for order in BOTH {
            for k in AS_WIN {
                // The remapped key let go after and before the other one.
                for keys in [chord(&[k, 0x31]), vec![(k, true), (0x31, true), (k, false), (0x31, false)]] {
                    assert_eq!(type_keys(order, &keys), (vec![Key::App(0, false)], 0), "{order:?} {k}");
                }
                assert_eq!(type_keys(order, &chord(&[k, 0x45])), (vec![], 0), "{order:?} {k} E");
            }
        }
    }
    #[test]
    fn a_win_key_remapped_to_alt() {
        for order in BOTH {
            for k in AS_ALT {
                assert_eq!(type_keys(order, &chord(&[k])), (vec![], 0), "{order:?} {k}");
                assert_eq!(type_keys(order, &chord(&[k, TAB])), (vec![Key::Switch(false), Key::SwitchDone], 0), "{order:?} {k} Tab");
            }
        }
    }
    #[test]
    fn a_press_of_alt_after_a_lost_release_still_counts() {
        let none = Held { win: false, alt: false, shift: false, ctrl: false };
        let alt_held = Held { alt: true, ..none };
        // The Win key after it may be a real one, or one sent by a program, as for a button of a mouse.
        for (deaf, sent) in [(false, false), (false, true), (true, false), (true, true)] {
            for (win, alt) in [(LWIN, ALT), (LWIN, VK_RMENU.0), (VK_RWIN.0, ALT), (VK_RWIN.0, VK_RMENU.0)] {
                let on = On { deaf, ..ALL };
                let mut m = Machine::default();
                // Let go of where we could not see it, as over a program running as administrator.
                m.agree(alt, none, 0);
                m.step(alt, true, &on, 0, false);
                // Later: Win down, the same Alt down, Win up.
                m.agree(win, none, 5000);
                m.step(win, true, &on, 5000, sent);
                m.agree(alt, none, 5010);
                m.step(alt, true, &on, 5010, false);
                m.agree(win, alt_held, 5020);
                let v = m.step(win, false, &on, 5020, sent);
                assert_eq!((v.key, v.mask), (None, false), "deaf {deaf}, sent {sent}, Win {win}, Alt {alt}");
            }
        }
    }
    #[test]
    fn a_lost_release_does_not_hide_an_alt_that_a_tool_sends() {
        let none = Held { win: false, alt: false, shift: false, ctrl: false };
        let mut m = Machine::default();
        m.agree(ALT, none, 0);
        m.step(ALT, true, &ALL, 0, false);
        // Later the typed Win key, the Alt sent in its place, and Tab.
        m.agree(LWIN, none, 5000);
        m.step(LWIN, true, &ALL, 5000, false);
        m.agree(ALT, none, 5000);
        m.step(ALT, true, &ALL, 5000, true);
        m.agree(TAB, Held { alt: true, ..none }, 5010);
        assert_eq!(m.step(TAB, true, &ALL, 5010, false).key, Some(Key::Switch(false)));
    }
    #[test]
    fn an_alt_that_another_program_sends_only_with_the_next_key() {
        let none = Held { win: false, alt: false, shift: false, ctrl: false };
        let alt_held = Held { alt: true, ..none };
        for (key, on, told) in [(TAB, ALL, Key::Switch(false)), (VK_OEM_3.0, On { above_tab: true, ..ALL }, Key::SwitchApp(false))] {
            let mut m = Machine::default();
            // Typed, but Windows does not get it.
            m.agree(ALT, none, 0);
            assert!(!m.alt_kept_back(ALT, true, none, &on));
            m.step(ALT, true, &ALL, 0, false);
            assert!(m.alt_kept_back(key, true, none, &on));
            assert!(!m.alt_kept_back(key, true, alt_held, &on), "Windows knows of it");
            assert!(!m.alt_kept_back(key, false, none, &on));
            assert!(!m.alt_kept_back(0x41, true, none, &ALL), "nothing of ours");
            // The other program saw the key and sent Alt.
            m.agree(ALT, none, 3000);
            m.step(ALT, true, &ALL, 3000, true);
            m.agree(key, alt_held, 3000);
            assert_eq!(m.step(key, true, &on, 3000, false), Verdict { swallow: true, mask: false, key: Some(told) });
            // It has seen the press, so it gets the release too, but not those of the presses after that.
            assert!(!m.owed(key, true, true));
            assert!(!m.owed(key, true, false), "a repeat");
            assert!(!m.owed(0x41, false, false), "another key");
            assert!(m.owed(key, false, false));
            assert!(!m.owed(key, true, false) && !m.owed(key, false, false));
            // Nobody sent it: it was let go of where we could not see it.
            let mut m = Machine::default();
            m.step(ALT, true, &ALL, 0, false);
            m.agree(key, none, 10);
            assert_eq!(m.step(key, true, &on, 10, false), Verdict::default());
            assert!(!m.alt_kept_back(key, true, none, &on));
        }
        let mut m = Machine::default();
        m.step(ALT, true, &ALL, 0, false);
        assert!(!m.alt_kept_back(TAB, true, none, &On { alt_tab: false, ..ALL }), "Alt+Tab is left to Windows");
    }
    #[test]
    fn real_win_and_alt_together_open_nothing() {
        // Also when both are remapped: what one key types, the tool sends for the other.
        for order in [Order::NoRemap, Order::SmoothFirst, Order::ToolFirst] {
            for keys in [[ALT, LWIN], [LWIN, ALT]] {
                let [a, b] = keys;
                assert_eq!(type_keys(order, &chord(&keys)), (vec![], 0), "{order:?} {keys:?}");
                assert_eq!(type_keys(order, &[(a, true), (b, true), (a, false), (b, false)]), (vec![], 0), "{order:?} {keys:?}");
            }
        }
        assert_eq!(type_keys(Order::NoRemap, &chord(&[LWIN])), (vec![Key::Win], 0));
    }
}
