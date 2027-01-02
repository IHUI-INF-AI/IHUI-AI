//! The mouse and the keyboard.
use crate::acts::At;
use crate::app::{App, Tick};
use crate::drop::{self, Does, Hint, Load};
use crate::jobs::Msg;
use crate::layout::GAP;
use crate::overlay::{in_the_middle, Cargo, Panel, Side, Slot};
use crate::state::*;
use crate::surface::{DragIcon, Place, Poke, Pull};
use crate::ui::{g, Role};
use crate::uia::Ask;
use crate::views::topic;
use crate::win::{self, Button, Ev, Touch};
use smooth_compose::reading::starts_rtl;
use smooth_core::config::{Bar, General, Island, Scrolling, TrayDrop, Wheel};
use smooth_core::edit::{Move, TextBox};
use smooth_core::finger::{self, Finger, Lift, Step, Under};
use smooth_core::i18n::{plural, tr};
use smooth_core::layout::{drop_at, drop_index, move_item, Item, Seat};
use smooth_core::start::{Drag, Target, Tile};
use smooth_core::tasks::pointer_moved;
use smooth_core::{rect, Rect};
use smooth_platform::{apps, audio, clipboard, keys, util, wins};
use std::sync::atomic::Ordering::Relaxed;
use std::time::{Duration, Instant};
use windows::Win32::UI::Input::KeyboardAndMouse::*;

/// What the held mouse button is doing. Screens are given by their input window.
pub enum Grab {
    None,
    /// Pressed on a place; it counts when released on the same one.
    Press {
        win: isize,
        slot: Slot,
        place: Place,
        label: String,
        /// The window it is about. Two can have the same title.
        window: Option<isize>,
        button: Button,
        /// Whether Shift was held.
        shift: bool,
        x: f32,
        y: f32,
        drag: Option<String>,
        pin: Option<Tile>,
        take: Option<u64>,
    },
    /// The slider and its box, and whether it is one of the thick ones.
    Slide(Slide, Rect, bool),
    Text(Field, Slot),
    /// A list by the mark at its edge, and how far down the mark.
    Scroll(Slot, f32),
    /// An app being moved along the bar, by its picture.
    App(String, isize),
    /// A tile of Start, and its picture once it moves.
    Start {
        win: isize,
        slot: Slot,
        icon: Option<DragIcon>,
    },
    /// A tray icon on the pointer. `State::tray_drag` knows more.
    Tray,
    /// Pressed on an island where it has no button.
    Rim(Island, f32, f32),
    /// An island being moved, and how far from its middle it is held.
    Island(Island, f32),
    /// A window hanging on the pointer by its picture.
    Window,
    /// Pressed beside the switcher, which is gone. Whoever lies there is not to get the release alone.
    Beside,
    /// The settings, taken where there is nothing to click: where the pointer was, and how far from the middle they were.
    Sheet((f32, f32), (f32, f32)),
}

/// Where something from another program can go when it rests on something of the bar.
#[derive(Debug, PartialEq)]
enum Reach {
    Window(isize),
    /// First something has to be chosen there: one of the windows of an app, or an app that had no room on the bar.
    Panel(What),
    Desktop,
}
fn reach(st: &State, monitor: isize, slot: Slot, act: &Act) -> Option<Reach> {
    match (slot, act) {
        (Slot::Bar(_) | Slot::Pop, Act::App(id)) => match st.windows_on(id, monitor)[..] {
            [] => None,
            [w] => Some(Reach::Window(w.hwnd)),
            _ => Some(Reach::Panel(What::Windows(id.clone()))),
        },
        (Slot::Bar(_), Act::Toggle(w @ What::Widget(Island::Apps))) => Some(Reach::Panel(w.clone())),
        (Slot::Bar(_), Act::ShowDesktop) => Some(Reach::Desktop),
        (Slot::Pop, Act::Window(w)) | (Slot::Bar(_) | Slot::Pop, Act::One(_, w)) => Some(Reach::Window(*w)),
        _ => None,
    }
}
/// What becomes of files that are let go there. The stash gets what has no such place.
#[derive(Debug, PartialEq)]
enum Goal {
    /// On the bar, behind this app or first of all.
    Pin(Option<String>),
    Open(String),
    Bin,
}

/// A finger, and what it came down on.
pub struct Touching {
    win: isize,
    finger: Finger,
    /// Where it came down, in pixels of the desktop.
    from: (i32, i32),
    on: Option<(Slot, Option<Place>)>,
    /// What it came down on is shown pressed.
    felt: bool,
}
/// How long what a finger has called stays without another touch: the bar from the edge, a panel that takes no keyboard.
pub const RESTS: Duration = Duration::from_secs(4);

/// Pointer travel that turns a click into a drag.
const APP_DRAG: f32 = 5.0;
/// How long an app rests on another one before the folder of the two shows.
const GROUP_DELAY: u64 = 220;
const ISLAND_DRAG: f32 = 9.0;
const TAKE_DRAG: f32 = 6.0;
/// A click on a preview may be a hurried one.
const WINDOW_DRAG: f32 = 14.0;
/// How long the pill shows the volume or the brightness.
const LEVEL: Duration = Duration::from_millis(1500);

impl App {
    fn index(&self, win: isize) -> Option<usize> {
        self.screens.iter().position(|s| s.input == win)
    }

    pub fn input(&mut self, e: Ev) {
        match e {
            // The pointer has not moved then, only what is under it.
            Ev::Move(..) | Ev::Leave(_) if self.finger.is_some() => {}
            Ev::Move(h, x, y) => {
                self.touched = None;
                self.moved(h, x, y)
            }
            Ev::Leave(h) => {
                // Automatic checks only pretend to have a pointer, so Windows says it is not here.
                if matches!(self.grab, Grab::None) && !self.run.hands_off && !self.dropping {
                    if let Some(n) = self.index(h) {
                        self.point(n, None);
                    }
                }
            }
            Ev::Press(h, b, x, y) => self.press(h, b, x, y),
            Ev::Release(h, b, x, y) => self.release(h, b, x, y),
            // Letting go ourselves also reports this, perhaps after the next press.
            Ev::Lost if !win::captured() => self.let_go(),
            Ev::Wheel(h, d, x, y) => self.wheel(h, d, x, y),
            Ev::Touch(h, t, x, y) => self.touch(h, t, x, y),
            // Somebody else may use it as well.
            Ev::Keyboard(h, at) if self.keyboard == Some(h) => self.make_room(h, at),
            Ev::Key(k) => self.key_down(k),
            Ev::Char(c) => self.typed(c),
            Ev::Ime(ime) => self.ime(ime),
            _ => {}
        }
    }

    // The mouse.

    /// The pointer moved on screen `n`; if the bar is away, see whether it is being called.
    fn at_the_edge(&mut self, n: usize) {
        // What is full screen has the edge to itself: a video has buttons there, and in a game the
        // pointer goes anywhere without being seen.
        if self.screens[n].side == Side::Here || self.waiting(Tick::Reveal) || self.covered.contains(&self.screens[n].m.id) {
            return;
        }
        // While the bar is away, a panel in the middle of the screen hears the pointer too.
        if !self.at_edge(&self.screens[n]) {
            return;
        }
        if self.st.cfg.bar.edge_glow {
            let at = self.screens[n].along(self.last);
            self.screens[n].touched(self.motion, at);
        }
        self.after(Tick::Reveal, 30);
    }
    fn moved(&mut self, h: isize, sx: i32, sy: i32) {
        let Some(n) = self.index(h) else { return };
        let pos = (sx, sy);
        self.last = pos;
        if self.switch_cursor.is_some() && pointer_moved(&mut self.switch_cursor, pos) && matches!(self.hover, Some((_, Slot::Sheet, _))) {
            // Re-evaluate hover if a synthetic move already cached the spot under the still cursor.
            self.hover = None;
        }
        if matches!(self.grab, Grab::Window) {
            return self.haul();
        }
        self.at_the_edge(n);
        let (x, y) = self.screens[n].desktop_point(sx, sy);
        let along = |p: (f32, f32)| self.screens[n].edge.turn(p).0;
        let at = along((x, y));
        match &self.grab {
            Grab::None => {
                self.point(n, Some((x, y)));
                self.point_clip();
            }
            Grab::Press { slot, place, x: px, y: py, take: Some(id), button: Button::Left, .. } => {
                if (x - px).hypot(y - py) > TAKE_DRAG {
                    let (id, slot, place, scale) = (*id, *slot, *place, self.screens[n].scale);
                    self.grab = Grab::None;
                    self.squeeze(n, slot, false);
                    self.feel(n, slot, place, None);
                    self.point(n, None);
                    self.take_out(id, scale);
                }
            }
            Grab::Press { win, slot, place, x: px, y: py, pin: Some(pin), button: Button::Left, .. } => {
                if *win == h && (x - px).hypot(y - py) > APP_DRAG {
                    let (slot, place, pin) = (*slot, *place, pin.clone());
                    self.hide_tip();
                    self.feel(n, slot, place, None);
                    let icon = self.screens[n].with(&self.st, self.motion, slot, |cx, s| s.page.drag_icon(cx, &pin)).and_then(Result::ok);
                    self.point(n, None);
                    self.st.pin_drag = Drag::new(&self.st.start_pins(), self.st.start_folder, &pin);
                    self.grab = Grab::Start { win: h, slot, icon };
                    self.dirty |= topic::SEARCH;
                    self.drag_pin(n, x, y);
                }
            }
            Grab::Press { slot, place, x: px, y: py, drag, button, .. } => {
                let far = (x - px).hypot(y - py);
                if *button != Button::Left {
                    return;
                }
                match (slot, drag.clone()) {
                    (Slot::Bar(Island::Apps), Some(key)) if far > APP_DRAG && !self.st.cfg.bar.locked => {
                        let place = *place;
                        self.hide_tip();
                        self.feel(n, Slot::Bar(Island::Apps), place, None);
                        self.grab = Grab::App(key, h);
                        self.drag_app(n, at);
                    }
                    (slot, Some(key)) if far > APP_DRAG && *slot != Slot::Bar(Island::Apps) && !self.st.cfg.bar.locked => {
                        let (slot, place) = (*slot, *place);
                        self.hide_tip();
                        self.squeeze(n, slot, false);
                        self.feel(n, slot, place, None);
                        self.point(n, None);
                        self.grab = Grab::Tray;
                        self.st.tray_drag = Some(TrayDrag { key, pinned: slot == Slot::Bar(Island::Tray), to: TrayDrop::Keep });
                        self.dirty |= topic::TRAY;
                        self.drag_tray();
                    }
                    (Slot::Bar(i), None) if far > ISLAND_DRAG && self.can_drag(n, *i) => {
                        let (i, place, from) = (*i, *place, along((*px, *py)));
                        self.squeeze(n, Slot::Bar(i), false);
                        self.feel(n, Slot::Bar(i), place, None);
                        self.take_island(n, i, from, at);
                    }
                    (Slot::Pop, None) if far > WINDOW_DRAG && matches!(self.panel(), Some(What::Windows(_))) => {
                        let (place, px, py) = (*place, *px, *py);
                        let Some((Act::Window(win), r)) = self.screens[n].spot(Slot::Pop, place).map(|(s, r)| (s.act.clone(), r)) else { return };
                        let home = self.screens[n].nest().unwrap_or_default();
                        self.feel(n, Slot::Pop, place, None);
                        self.close(false);
                        self.point(n, None);
                        // An earlier press does not count.
                        util::pressed(VK_ESCAPE);
                        self.grab = Grab::Window;
                        self.shown.cargo = Some(Cargo { win, at: self.last, grip: (px - r.x, py - r.y), home, to: None });
                        self.haul();
                    }
                    _ => {}
                }
            }
            Grab::Slide(s, r, thick) => {
                let (s, r, thick) = (s.clone(), *r, *thick);
                self.slide(&s, r, thick, x);
            }
            Grab::Text(f, slot) => {
                let (f, slot) = (*f, *slot);
                self.place_caret(n, slot, f, x, true);
            }
            Grab::Scroll(slot, d) => {
                let (slot, d) = (*slot, *d);
                self.scroll_to(n, slot, y - d);
            }
            Grab::App(..) => self.drag_app(n, at),
            Grab::Start { .. } => self.drag_pin(n, x, y),
            Grab::Rim(i, px, py) => {
                if (x - px).hypot(y - py) > ISLAND_DRAG && self.can_drag(n, *i) {
                    self.take_island(n, *i, along((*px, *py)), at);
                }
            }
            Grab::Island(i, grip) => self.drag_island(n, *i, at - grip),
            Grab::Window | Grab::Beside => {}
            Grab::Tray => self.drag_tray(),
            Grab::Sheet(from, was) => {
                let by = (was.0 + x - from.0, was.1 + y - from.1);
                self.st.settings_at = self.screens[n].move_settings(&self.st, self.motion, by);
            }
        }
    }

    /// The tray icon on the pointer follows it, and the others make room where it would go.
    fn drag_tray(&mut self) {
        let Some(d) = &self.st.tray_drag else { return };
        let (sx, sy) = self.last;
        let on = self.screens.iter().find(|s| (s.m.x..s.m.x + s.m.w).contains(&sx) && (s.m.y..s.m.y + s.m.h).contains(&sy));
        let to = on.map_or(TrayDrop::Keep, |s| s.tray_drop(&self.st, s.desktop_point(sx, sy), &d.key, d.pinned));
        let picture = self.st.tray.iter().position(|t| t.pin_key == d.key).and_then(|i| self.st.icon(&format!("tray:{i}")));
        if let Some(b) = picture {
            for s in &mut self.screens {
                let _ = s.hold(self.motion, &b, (24.0, 24.0), self.last, 0.0);
            }
        }
        // The one that has made room is under the pointer now, and is not asked to go back.
        let mine = matches!(&to, TrayDrop::Among(k) if *k == d.key);
        if let Some(d) = self.st.tray_drag.as_mut().filter(|d| d.to != to && !mine) {
            d.to = to;
            self.dirty |= topic::TRAY;
        }
    }
    fn drop_tray(&mut self, keep: bool) {
        for s in &mut self.screens {
            s.let_go(self.motion, true);
        }
        self.dirty |= topic::TRAY;
        let row: Vec<String> = self.st.tray_icons().into_iter().map(|i| self.st.tray[i].pin_key.clone()).collect();
        let Some(d) = self.st.tray_drag.take().filter(|_| !keep) else { return };
        self.set(|c| {
            d.pins(&mut c.bar);
            if matches!(d.to, TrayDrop::Among(_)) {
                c.bar.tray_order = smooth_core::layout::reorder(&c.bar.tray_order, &row);
            }
        });
    }
    /// Icons have come or gone: the one on the pointer may be among them, and a panel without any has nothing to show.
    pub fn check_tray(&mut self) {
        if self.st.tray_drag.as_ref().is_some_and(|d| !self.st.tray.iter().any(|t| t.available() && t.pin_key == d.key)) {
            win::capture(None);
            self.let_go();
        }
        let empty = |s: &crate::overlay::Overlay| s.m.id == self.st.monitor && crate::views::bar::other_tray(&self.st, s.ctx).is_empty();
        if self.st.tray_drag.is_none() && self.panel() == Some(&What::Widget(Island::Tray)) && self.screens.iter().any(empty) {
            self.close(!self.soft);
        }
    }

    /// The window on the pointer follows it, and where it would go is marked.
    pub fn haul(&mut self) {
        let Some(mut c) = self.shown.cargo else { return };
        // The keyboard belongs to another program, so nobody tells us about its keys.
        self.later(Tick::Haul, 60);
        if util::pressed(VK_ESCAPE) || !wins::exists(c.win) {
            win::capture(None);
            return self.let_go();
        }
        c.at = self.last;
        let (x, y) = c.at;
        let glass = |s: &crate::overlay::Overlay| {
            let (x, y) = s.point(x - s.m.x, y - s.m.y);
            s.hit(&self.st, x, y).is_some() || s.on_band(&self.st, x, y)
        };
        let back = c.home.contains(x as f32, y as f32) || self.screens.iter().any(glass);
        c.to = if back { None } else { wins::landing(c.win, x, y) };
        self.shown.cargo = Some(c);
        if self.dirty == 0 {
            // Nothing else has changed, so there is no need to look at everything.
            self.aside();
            for s in &mut self.screens {
                if s.haul(&self.st, self.motion, Some(&c), 0).is_err() {
                    self.dirty |= topic::VIEW;
                }
            }
        }
    }
    fn drop_window(&mut self) {
        self.dirty |= topic::VIEW;
        let Some((win, to)) = self.shown.cargo.take().and_then(|c| Some((c.win, c.to?))) else { return };
        if wins::move_to(win, &to) {
            if !self.run.hands_off {
                self.check_activation(wins::front(win));
            }
            self.after(Tick::Windows, 200);
        } else {
            self.say(tr("This window stays where it is"), tr("It runs as administrator, so Windows does not let others move it."));
        }
    }

    fn modal_allows(&self, slot: Slot) -> bool {
        if self.shown.menu.is_some() {
            slot == Slot::Menu
        } else {
            self.st.start_folder.is_none() || slot == Slot::Sheet
        }
    }

    /// The pointer is at a point of screen `n`, or has left it.
    pub fn point(&mut self, n: usize, at: Option<(f32, f32)>) {
        let win = self.screens[n].input;
        let hit = at.and_then(|(x, y)| self.screens[n].hit(&self.st, x, y)).filter(|(s, _)| self.modal_allows(*s)).map(|(s, p)| (win, s, p));
        self.pointer = at.map(|(x, y)| (win, x, y));
        let edge = hit.zip(at).filter(|((_, s, _), (x, y))| self.screens[n].edge(*s, *x, *y).is_some()).map(|(h, _)| (h.0, h.1));
        if edge != self.edge {
            for ((w, slot), on) in [(self.edge, false), (edge, true)].into_iter().filter_map(|(e, on)| Some((e?, on))) {
                if let Some(k) = self.index(w) {
                    let _ = self.screens[k].with(&self.st, self.motion, slot, |cx, s| s.page.hold(cx, on));
                }
            }
            self.edge = edge;
        }
        let over_apps = matches!(hit, Some((_, Slot::Bar(Island::Apps), _)));
        self.point_at_tray(n, hit, at);
        if hit == self.hover {
            if let (true, Some(at)) = (over_apps, at) {
                self.screens[n].lens_to(at);
            }
            return;
        }
        let was = std::mem::replace(&mut self.hover, hit);
        self.media_keys();
        // Another surface than before: that one loses its highlight.
        if let Some((w, slot, _)) = was.filter(|w| hit.is_none_or(|h| (h.0, h.1) != (w.0, w.1))) {
            if let Some(k) = self.index(w) {
                let _ = self.screens[k].with(&self.st, self.motion, slot, |cx, s| s.page.hover(cx, None));
                if let Slot::Bar(i) = slot {
                    self.screens[k].lift(i, false, self.motion);
                }
                if slot == Slot::Bar(Island::Apps) {
                    self.screens[k].magnify(None, self.motion);
                }
            }
        }
        if let Some((_, slot, place)) = hit {
            let _ = self.screens[n].with(&self.st, self.motion, slot, |cx, s| s.page.hover(cx, place));
            if let (Slot::Bar(i), true) = (slot, was.is_none_or(|w| (w.0, w.1) != (win, slot))) {
                self.screens[n].lift(i, true, self.motion);
            }
            if over_apps && !matches!(was, Some((w, Slot::Bar(Island::Apps), _)) if w == win) {
                self.screens[n].magnify(at, self.motion);
            }
        }
        let spot = hit.and_then(|(_, s, p)| self.screens[n].spot(s, p?)).map(|(s, _)| s.clone());
        win::text_cursor(spot.as_ref().is_some_and(|s| s.role == Role::Field));
        // Pointing chooses in the switcher only after the cursor has moved.
        if self.panel() == Some(&What::Switcher) && self.switch_cursor.is_none() {
            let over = spot.as_ref().and_then(|s| window_of(&s.act));
            if std::mem::replace(&mut self.st.pointed, over) != over {
                self.dirty |= topic::VIEW;
            }
            let chosen = over.filter(|_| !self.st.cfg.switcher.by_click);
            if let Some(i) = self.st.switch.iter().position(|x| Some(*x) == chosen).filter(|i| *i != self.st.selected) {
                self.st.selected = i;
                self.dirty |= topic::VIEW;
            }
        }
        self.previews(hit, spot.map(|s| (s.act, s.tip)));
        match peek_change(self.peeked, self.peek_target().map(|t| t.0), self.peek_panel_hovered()) {
            Peek::Wait => self.after(Tick::Peek, 400),
            Peek::Switch => self.peek_now(),
            Peek::End => self.end_peek(),
            // Between two previews the last one stays.
            Peek::Gap if !self.waiting(Tick::Peek) => self.after(Tick::Peek, 120),
            Peek::Gap => {}
            Peek::Keep => self.cancel(Tick::Peek),
        }
    }

    fn may_peek(&self) -> bool {
        self.st.cfg.bar.peek && !self.run.hands_off && self.shown.menu.is_none() && matches!(self.grab, Grab::None)
    }
    fn peek_panel_hovered(&self) -> bool {
        self.may_peek() && matches!(self.panel(), Some(What::Windows(_))) && matches!(self.hover, Some((_, Slot::Pop, _)))
    }
    /// Whether the pointer is still where window `h`, or the desktop, is shown whole.
    pub fn looks_at(&self, h: isize) -> bool {
        if h == 0 {
            self.peek_target().is_some_and(|t| t.0 == 0)
        } else {
            self.peek_panel_hovered() && self.st.wins.iter().any(|w| w.hwnd == h)
        }
    }

    fn peek_target(&self) -> Option<(isize, isize)> {
        let (input, slot, Some(place)) = self.hover.filter(|_| self.may_peek())? else { return None };
        let screen = &self.screens[self.index(input)?];
        match (slot, &screen.spot(slot, place)?.0.act) {
            (Slot::Bar(_), Act::ShowDesktop) => Some((0, screen.show)),
            (Slot::Pop, Act::Window(h) | Act::CloseWindow(h)) if self.peek_panel_hovered() => self.st.wins.iter().any(|w| w.hwnd == *h && !wins::elsewhere(*h)).then_some((*h, screen.show)),
            _ => None,
        }
    }
    pub fn peek_now(&mut self) {
        self.cancel(Tick::Peek);
        if let Some(target) = self.peek_target() {
            if (target.0 == 0 || wins::exists(target.0)) && wins::peek(Some(target)) {
                self.peeked = Some(target.0);
                return;
            }
        }
        self.end_peek();
    }
    pub fn end_peek(&mut self) {
        self.cancel(Tick::Peek);
        if self.peeked.take().is_some() {
            wins::peek(None);
        }
    }

    /// Tell the owner of a tray icon that the pointer is on it, with every move, as the taskbar of Windows does.
    fn point_at_tray(&mut self, n: usize, hit: Option<(isize, Slot, Option<Place>)>, at: Option<(f32, f32)>) {
        let icon = hit.and_then(|(_, s, p)| self.screens[n].spot(s, p?)).and_then(|(s, r)| match s.act {
            Act::Tray(i) if !self.run.hands_off => Some((self.st.tray.get(i)?, r)),
            _ => None,
        });
        let (Some((icon, r)), Some((x, y))) = (icon, at) else { return self.tray_hover.end() };
        let (x, y, place) = self.screens[n].on_desktop((x, y), r);
        self.tray_hover.to(icon, x, y, place);
    }

    /// Tooltips, and pictures of an app's windows when pointing at it.
    fn previews(&mut self, hit: Option<(isize, Slot, Option<Place>)>, spot: Option<(Act, Option<String>)>) {
        self.hide_tip();
        if self.dropping {
            let to = hit.zip(spot).and_then(|((w, slot, _), s)| reach(&self.st, self.screens[self.index(w)?].m.id, slot, &s.0));
            if to.is_some() {
                self.after(Tick::Tip, 450);
            }
            return;
        }
        // Whoever has just called the bar is still looking for something, not pointing at it.
        let calling = self.revealed.is_some() && self.screens.iter().any(|s| self.at_edge(s));
        let windows = match &spot {
            Some((Act::App(id), _)) => hit.filter(|h| matches!(h.1, Slot::Bar(_))).and_then(|h| self.index(h.0)).filter(|n| self.st.previewed(id, self.screens[*n].m.id)).map(|_| id.clone()),
            _ => None,
        };
        // The pictures of its windows are what one points at an app for.
        let rest = if calling { 1000 } else { [450, 250][windows.is_some() as usize] };
        if self.soft {
            let over_it = matches!(hit, Some((_, s, _)) if s == Slot::Pop || matches!(s, Slot::Bar(i) if self.panel().and_then(crate::overlay::panel_owner) == Some(i)));
            match (&windows, self.panel()) {
                (Some(a), Some(What::Windows(b))) if a == b => self.cancel(Tick::Unhover),
                // From one app to the next without waiting.
                (Some(_), Some(What::Windows(_))) => {
                    self.cancel(Tick::Unhover);
                    self.after(Tick::Tip, 60);
                }
                _ if over_it => self.cancel(Tick::Unhover),
                _ => self.after(Tick::Unhover, 260),
            }
            if windows.is_none() && spot.as_ref().is_some_and(|s| s.1.is_some()) {
                self.after(Tick::Tip, rest);
            }
        } else if self.shown.panel.is_none() && matches!(spot, Some((Act::Open(What::Shot), _))) {
            // Long enough for a pointer that only passes by.
            self.after(Tick::Tip, 140);
        } else if windows.is_some() && self.shown.panel.is_none() || windows.is_none() && spot.is_some_and(|s| s.1.is_some()) {
            self.after(Tick::Tip, rest);
        }
    }
    fn hide_tip(&mut self) {
        self.cancel(Tick::Tip);
        if self.shown.tip.take().is_some() {
            self.dirty |= topic::VIEW;
        }
    }
    /// What a bubble says can change while it is there, such as the speed an icon tells about. Returns whether it did.
    pub fn renew_tip(&mut self) -> bool {
        let Some(What::Tip(old)) = self.shown.tip.as_ref().map(|p| &p.what) else { return false };
        let now = self.hover.and_then(|(win, slot, place)| self.screens[self.index(win)?].spot(slot, place?)).and_then(|(s, r)| Some((s.tip.clone()?, r)));
        if now.as_ref().is_some_and(|(t, _)| t == old) {
            return false;
        }
        let tip = self.shown.tip.take();
        self.shown.tip = tip.zip(now).map(|(p, (t, from))| Panel { what: What::Tip(t), from, ..p });
        true
    }
    /// The pointer has rested on something long enough.
    pub fn show_tip(&mut self) {
        let Some((win, slot, Some(place))) = self.hover else { return };
        let Some(n) = self.index(win) else { return };
        if !matches!(self.grab, Grab::None) || self.shown.menu.is_some() {
            return;
        }
        let Some((s, r)) = self.screens[n].spot(slot, place).map(|(s, r)| (s.clone(), r)) else { return };
        let mon = self.screens[n].m.id;
        if self.dropping {
            // It comes forward, so that the file can be dropped there. Nothing is started or put away.
            match reach(&self.st, mon, slot, &s.act) {
                Some(Reach::Panel(w)) => self.open_soft(w, mon, r),
                // The same button brings the windows back, so not a second time.
                Some(Reach::Desktop) => {
                    if !self.run.hands_off && self.st.wins.iter().any(|w| !w.minimized) && wins::behind_desktop().is_empty() {
                        self.show_desktop();
                    }
                }
                Some(Reach::Window(w)) => {
                    if self.run.hands_off {
                        self.close(false);
                    } else {
                        self.pick_window(w);
                    }
                }
                None => {}
            }
            return;
        }
        if let (Act::App(id), Slot::Bar(_)) = (&s.act, slot) {
            if self.st.previewed(id, mon) {
                if self.soft || self.shown.panel.is_none() {
                    self.open_soft(What::Windows(id.clone()), mon, r);
                }
                return;
            }
        }
        if matches!(s.act, Act::Open(What::Shot)) && self.shown.panel.is_none() {
            return self.open_soft(What::Shot, mon, r);
        }
        if matches!(s.act, Act::Tray(_)) {
            self.tray_hover.rest();
        }
        // An open panel says more than the bubble of an island, which would lie on top of it. One that has grown out of its
        // island is in the place of that, and what is in it still has something to say.
        let own = self.panel().and_then(|w| crate::overlay::grows_from(&self.st, w));
        if matches!(slot, Slot::Bar(i) if own != Some(i)) && !self.soft && self.shown.panel.is_some() {
            return;
        }
        if let Some(t) = s.tip.filter(|t| !t.is_empty()) {
            // One inside it leaves it open, or nobody could reach its buttons.
            if self.soft && !self.shown.panel.as_ref().is_some_and(|p| p.monitor == mon && inside(slot, own)) {
                self.close(false);
            }
            self.shown.tip = Some(Panel { what: What::Tip(t), monitor: mon, from: r });
            self.dirty |= topic::VIEW;
        }
    }

    fn press(&mut self, h: isize, button: Button, sx: i32, sy: i32) {
        let Some(n) = self.index(h) else { return };
        self.dropping = false;
        if matches!(self.grab, Grab::Window | Grab::Tray | Grab::Start { .. }) {
            // Any other button means "never mind".
            win::capture(None);
            return self.let_go();
        }
        let (x, y) = self.screens[n].desktop_point(sx, sy);
        self.point(n, Some((x, y)));
        self.hide_tip();
        self.tray_hover.end();
        self.end_peek();
        self.show_focus(None);
        let hit = self.screens[n].hit(&self.st, x, y);
        if let Some(menu) = self.shown.menu.as_ref().filter(|_| !matches!(hit, Some((Slot::Menu, _)))) {
            let open = match &menu.what {
                What::Menu(Menu::App(id)) => Some(id.as_str()),
                _ => None,
            };
            let requested = match (button, hit) {
                (Button::Right, Some((slot @ Slot::Bar(Island::Apps), Some(place)))) => self.screens[n].spot(slot, place).and_then(|(spot, _)| match &spot.alt {
                    Act::Open(What::Menu(Menu::App(id))) => Some(id.as_str()),
                    _ => None,
                }),
                _ => None,
            };
            // Keep the keyboard until the release replaces the menu.
            if !smooth_core::tasks::switch_menu(open, requested) {
                return self.leave_menu();
            }
        }
        if beside(self.panel(), hit) {
            self.cancel_switch();
            win::capture(Some(h));
            self.grab = Grab::Beside;
            return;
        }
        let opened = self.opened.take().filter(|_| button == Button::Left && !self.soft && self.panel().is_some());
        let spot = hit.and_then(|(slot, place)| self.screens[n].spot(slot, place?));
        if opened.is_some_and(|(from, when)| clicked_again(from, self.pointer(), when.elapsed(), spot.is_none())) {
            return self.close(true);
        }
        // Dismiss only the top layer. The click must not launch an app behind the folder.
        if self.shown.menu.is_none() && self.st.start_folder.is_some() && !matches!(hit, Some((Slot::Sheet, _))) {
            return self.show_folder(None);
        }
        let Some((slot, place)) = hit else {
            // Between the islands of a bar in one piece. Next to a panel this is outside, as anywhere else.
            if self.screens[n].on_band(&self.st, x, y) {
                if button == Button::Right {
                    self.open_menu(What::Menu(Menu::Bar), self.screens[n].m.id, x, y);
                } else if !self.panel().is_some_and(in_the_middle) {
                    self.close(true);
                }
            }
            return;
        };
        if let Some(d) = self.screens[n].edge(slot, x, y).filter(|_| button == Button::Left) {
            win::capture(Some(h));
            self.grab = Grab::Scroll(slot, d);
            return self.scroll_to(n, slot, y - d);
        }
        let Some((spot, r)) = place.and_then(|p| self.screens[n].spot(slot, p)).map(|(s, r)| (s.clone(), r)) else {
            if slot == Slot::Sheet && button == Button::Left && matches!(self.screens[n].surface(Slot::Sheet).map(|s| &s.what), Some(What::Settings(_))) {
                self.resume_tray_input(h);
                self.set_field(None);
                if wins::foreground() != h {
                    self.keep_open(h);
                }
                win::capture(Some(h));
                self.grab = Grab::Sheet((x, y), self.st.settings_at);
                return;
            }
            // On an empty part of the bar the right button still means the bar's menu.
            if self.is_island(n, slot) && button == Button::Right {
                self.open_menu(What::Menu(Menu::Bar), self.screens[n].m.id, x, y);
            } else {
                self.set_field(self.home_field().filter(|f| *f != Field::Find));
                if let (Slot::Bar(i), Button::Left, true) = (slot, button, self.is_island(n, slot)) {
                    win::capture(Some(h));
                    self.grab = Grab::Rim(i, x, y);
                }
            }
            return;
        };
        let place = place.unwrap();
        if self.st.field == Some(Field::FolderName) && !matches!(spot.act, Act::Field(Field::FolderName)) {
            self.set_field(None);
        }
        // A tray right-click hands focus over on release, after the click is confirmed.
        if button != Button::Right || !matches!(spot.alt, Act::TrayMenu(_)) {
            self.resume_tray_input(h);
        }
        // Using a panel that opened by itself makes it stay, and gives it the keyboard.
        if self.soft && button == Button::Left && matches!(spot.act, Act::Field(_)) {
            self.keep_open(h);
        }
        // Back from another window to one of ours that stayed open.
        if slot == Slot::Sheet && matches!(self.panel(), Some(What::Settings(_) | What::Welcome(_))) && wins::foreground() != h {
            self.keep_open(h);
        }
        win::capture(Some(h));
        self.grab = match (&spot.act, button) {
            (Act::Slide(s), Button::Left) => {
                let thick = spot.r.h > 26.0;
                self.slide(s, r, thick, x);
                Grab::Slide(s.clone(), r, thick)
            }
            (Act::Field(f), Button::Left) => {
                self.set_field(Some(*f));
                self.place_caret(n, slot, *f, x, win::held(VK_SHIFT));
                Grab::Text(*f, slot)
            }
            _ => {
                if button == Button::Left && matches!(slot, Slot::Bar(_)) {
                    self.squeeze(n, slot, true);
                }
                self.feel(n, slot, place, Some((x, y)));
                // Next to its icons the island of the tray is taken itself. What is below them is the edge of the screen and counts as the icon.
                let beside = slot == Slot::Bar(Island::Tray) && r.contains(x, y) && !r.center(24.0, 24.0).contains(x, y);
                let drag = spot.drag.clone().filter(|_| !beside);
                let pin = match &spot.act {
                    Act::StartTile(tile) => Some(tile.clone()),
                    _ => None,
                };
                Grab::Press { win: h, slot, place, label: spot.label.clone(), window: window_of(&spot.act), button, shift: win::held(VK_SHIFT), x, y, drag, pin, take: spot.take }
            }
        };
    }
    /// What was pressed gives way and lights up at that point; `None` when it is let go.
    fn feel(&mut self, n: usize, slot: Slot, place: Place, at: Option<(f32, f32)>) {
        let _ = self.screens[n].with(&self.st, self.motion, slot, |cx, s| {
            s.page.press(cx, place, at.map(|(x, y)| (x - s.rect.x, y - s.rect.y)))?;
            match s.page.spot(place).and_then(|p| p.pic.as_ref()) {
                Some(key) => s.page.poke(cx, key, if at.is_some() { Poke::Down } else { Poke::Up }),
                None => Ok(()),
            }
        });
    }
    /// A panel that has grown out of an island takes its place, but is not the bar.
    fn is_island(&self, n: usize, slot: Slot) -> bool {
        matches!(slot, Slot::Bar(_)) && matches!(self.screens[n].surface(slot).map(|s| &s.what), Some(What::Island(_)))
    }
    /// The glass gives way a little under the finger.
    fn squeeze(&mut self, n: usize, slot: Slot, down: bool) {
        let on = if down { self.motion.feedback() } else { self.motion.bounce() };
        let island = matches!(self.screens[n].surface(slot).map(|s| &s.what), Some(What::Island(i)) if *i != Island::Apps);
        // Letting go always counts, whatever the island has become since.
        if !down || island && !self.motion.reduced {
            let _ = self.screens[n].with(&self.st, self.motion, slot, |_, s| s.glass.press(down, on));
        }
    }

    fn release(&mut self, h: isize, button: Button, sx: i32, sy: i32) {
        let Some(n) = self.index(h) else { return };
        // A fast drag can arrive as a press and a release without an intervening move.
        if matches!(self.grab, Grab::Window | Grab::Tray | Grab::Start { .. } | Grab::Press { pin: Some(_), button: Button::Left, .. }) {
            self.moved(h, sx, sy);
        }
        let (x, y) = self.screens[n].desktop_point(sx, sy);
        let monitor = self.screens[n].m.id;
        let grab = std::mem::replace(&mut self.grab, Grab::None);
        win::capture(None);
        match grab {
            Grab::Press { win, slot, place, label, window, button: b, shift, pin, .. } if win == h && b == button => {
                self.squeeze(n, slot, false);
                self.feel(n, slot, place, None);
                let hit = self.screens[n].hit(&self.st, x, y);
                let Some((spot, from)) = self.screens[n].spot(slot, place).map(|(s, r)| (s.clone(), r)) else { return };
                // The page may have changed in the meantime; then this is a different button.
                if hit != Some((slot, Some(place))) || spot.label != label || window_of(&spot.act) != window {
                    return;
                }
                if pin.is_some() && !matches!(&spot.act, Act::StartTile(t) if Some(t) == pin.as_ref()) {
                    return;
                }
                let at = At { monitor, slot, from, x, y };
                match button {
                    Button::Left => {
                        let opens = matches!(spot.act, Act::Toggle(_));
                        self.act(spot.act.app().filter(|_| shift).cloned().map_or(spot.act, Act::NewWindow), at);
                        self.opened = opens.then(|| (self.pointer(), Instant::now()));
                    }
                    Button::Right => {
                        // The menu is about this one, so the card next to the results should be too.
                        if let Act::Result(i) = spot.act {
                            self.st.selected = i;
                            self.dirty |= topic::SEARCH;
                        }
                        let act = match (&spot.alt, slot) {
                            (Act::None, _) if self.is_island(n, slot) => Act::Open(What::Menu(Menu::Bar)),
                            (Act::TrayMenu(i), _) if win::held(VK_SHIFT) => {
                                let Some(icon) = self.st.tray.get(*i) else { return };
                                let pid = smooth_platform::tray::owner_pid(icon);
                                let end = (pid != 0 && !wins::is_shell(pid)).then_some(pid);
                                Act::Open(What::Menu(Menu::Tray(end, icon.pin_key.clone())))
                            }
                            _ => spot.alt,
                        };
                        self.act(act, at);
                    }
                    Button::Middle => match spot.act {
                        Act::App(id) if slot == Slot::Bar(Island::Apps) && self.st.cfg.bar.middle_click_closes => self.act(Act::CloseApp(id), at),
                        Act::One(_, w) if self.st.cfg.bar.middle_click_closes => self.act(Act::CloseWindow(w), at),
                        Act::App(id) | Act::One(id, _) => self.act(Act::NewWindow(id), at),
                        Act::Window(w) | Act::CloseWindow(w) => self.close_window(w),
                        _ => {}
                    },
                }
            }
            Grab::Press { slot, place, .. } => {
                self.squeeze(n, slot, false);
                self.feel(n, slot, place, None);
            }
            Grab::Slide(s, ..) => self.slide_end(&s),
            Grab::App(id, _) => self.drop_app(n, &id),
            Grab::Start { win, .. } => {
                self.cancel(Tick::StartGroup);
                self.dirty |= topic::SEARCH;
                if let Some(d) = self.st.pin_drag.take().filter(|d| win == h && button == Button::Left && d.folder == self.st.start_folder && self.panel() == Some(&What::Start)) {
                    let mut pins = self.st.start_pins();
                    if d.finish(&mut pins, tr("New folder")) {
                        self.arrange(|p| *p = pins);
                    }
                }
            }
            Grab::Island(..) => {
                self.shown.held = None;
                self.dirty |= topic::VIEW;
            }
            Grab::Window => self.drop_window(),
            Grab::Tray => self.drop_tray(false),
            _ => {}
        }
        // What was pressed may have taken the bar off this screen.
        if let Some(n) = self.screens.iter().position(|s| s.m.id == monitor) {
            self.point(n, Some((x, y)));
        }
    }
    /// The button was released where we could not see it.
    pub fn let_go(&mut self) {
        match std::mem::replace(&mut self.grab, Grab::None) {
            Grab::None => {}
            Grab::Press { win, slot, place, .. } => {
                if let Some(n) = self.index(win) {
                    self.squeeze(n, slot, false);
                    self.feel(n, slot, place, None);
                }
            }
            Grab::Slide(s, ..) => self.slide_end(&s),
            Grab::App(id, win) => {
                if let Some(n) = self.index(win) {
                    self.drop_app(n, &id);
                }
            }
            Grab::Start { win, .. } => {
                self.cancel(Tick::StartGroup);
                self.st.pin_drag = None;
                self.dirty |= topic::SEARCH;
                if let Some(n) = self.index(win) {
                    self.point(n, None);
                }
            }
            Grab::Island(..) => {
                self.shown.held = None;
                self.dirty |= topic::VIEW;
            }
            Grab::Window => {
                self.shown.cargo = None;
                self.dirty |= topic::VIEW;
            }
            Grab::Tray => self.drop_tray(true),
            Grab::Text(..) | Grab::Sheet(..) | Grab::Scroll(..) | Grab::Rim(..) | Grab::Beside => {}
        }
    }

    /// Whether that slider fills up from the right. A song runs from left to right in every language.
    fn leftward(&self, s: &Slide) -> bool {
        self.st.rtl && !matches!(s, Slide::Seek)
    }
    fn slide(&mut self, s: &Slide, r: Rect, thick: bool, x: f32) {
        let x = if self.leftward(s) { r.x + r.right() - x } else { x };
        let v = if thick { (x - r.x - r.h / 2.0) / (r.w - r.h) } else { (x - r.x) / r.w };
        self.slide_to(s, v.clamp(0.0, 1.0));
    }
    pub fn slide_to(&mut self, s: &Slide, v: f32) {
        match s {
            Slide::Volume => {
                if self.st.sound.muted && v > 0.0 {
                    let _ = self.to.audio.send(audio::Cmd::ToggleMute);
                }
                (self.st.sound.volume, self.st.sound.muted) = (v, false);
                let _ = self.to.audio.send(audio::Cmd::Volume(v));
                self.dirty |= topic::SOUND;
            }
            Slide::App(exe) => {
                for x in self.st.sound.sessions.iter_mut().filter(|x| x.exe.eq_ignore_ascii_case(exe)) {
                    (x.volume, x.muted) = (v, v <= 0.001);
                }
                let _ = self.to.audio.send(audio::Cmd::Session(exe.clone(), v));
                self.dirty |= topic::SOUND;
            }
            Slide::Brightness(m) => {
                let all = self.st.cfg.quick.all_screens;
                for x in self.st.screens.iter_mut().filter(|x| all || x.monitor == *m) {
                    x.level = v;
                    let _ = self.to.light.send(smooth_platform::power::Cmd::Set(x.monitor, v));
                }
                self.dirty |= topic::SOUND;
            }
            Slide::Seek => {
                if let Some(t) = &mut self.st.track {
                    (t.position, t.at) = (t.duration * v as f64, Instant::now());
                    self.dirty |= topic::MEDIA;
                }
            }
            Slide::Distance => self.set(|c| c.bar.distance = (Bar::DISTANCE_MAX * v).round()),
            // The slider itself would be another one in the middle of being dragged.
            Slide::Size => {
                self.st.size = Some(General::size_at(v));
                self.dirty |= topic::VIEW;
            }
            Slide::Tint => self.set(|c| c.look.tint = 0.3 + 0.65 * v),
            Slide::Growth => self.set(|c| c.bar.growth = ((Bar::GROWTH_MIN + (Bar::GROWTH_MAX - Bar::GROWTH_MIN) * v) * 20.0).round() / 20.0),
            Slide::Recent => self.set(|c| c.bar.recent = (Bar::RECENT_MAX as f32 * v).round() as u8),
            Slide::Shadows => self.set(|c| c.look.shadows = (v * 20.0).round() * 5.0),
            Slide::Corners => self.set(|c| c.look.corners = (v * 20.0).round() * 5.0),
            Slide::IconSize => self.set(|c| c.bar.icon_size = (Bar::ICON_SIZE_MIN + (Bar::ICON_SIZE_MAX - Bar::ICON_SIZE_MIN) * v).round()),
        }
    }
    fn slide_end(&mut self, s: &Slide) {
        match (s, &self.st.track) {
            // A song is moved once, when the finger lifts.
            (Slide::Seek, Some(t)) => {
                let _ = self.to.media.send(smooth_platform::media::Cmd::Seek(t.position));
            }
            // And so are the windows that end above the bar.
            (Slide::Distance | Slide::Size, _) => self.later(Tick::Settled, 300),
            (Slide::Volume, _) if self.st.cfg.quick.chime => {
                let _ = self.to.audio.send(audio::Cmd::Chime);
            }
            _ => {}
        }
    }

    fn drag_pin(&mut self, n: usize, x: f32, y: f32) {
        let Grab::Start { win, slot, icon } = &self.grab else { return };
        let screen = &self.screens[n];
        if screen.input != *win {
            return;
        }
        let Some(s) = screen.surface(*slot) else { return };
        if let Some(icon) = icon {
            icon.move_to(x - s.rect.x, y - s.rect.y, screen.scale);
        }
        let cell = s.page.pin_cell(x - s.rect.x, y - s.rect.y);
        let outside = self.st.start_folder.is_some() && !s.rect.contains(x, y) && screen.hit(&self.st, x, y).is_some_and(|(slot, _)| screen.surface(slot).is_some_and(|s| s.what == What::Start));
        let Some(d) = &mut self.st.pin_drag else { return };
        let old = (d.gap, d.target);
        d.aim(cell, outside);
        if old == (d.gap, d.target) {
            return;
        }
        let target = d.target;
        if let Some(icon) = icon.as_ref().filter(|_| matches!(old.1, Target::Group(_)) != matches!(target, Target::Group(_))) {
            icon.grouping(matches!(target, Target::Group(_)), self.motion);
        }
        self.cancel(Tick::StartGroup);
        if matches!(target, Target::Wait(_)) {
            self.after(Tick::StartGroup, GROUP_DELAY);
        }
        self.dirty |= topic::SEARCH;
    }

    pub fn arm_start_group(&mut self) {
        let Grab::Start { icon, .. } = &self.grab else { return };
        let Some(d) = self.st.pin_drag.as_mut().filter(|d| matches!(d.target, Target::Wait(_))) else { return };
        d.arm();
        if let Some(icon) = icon {
            icon.grouping(true, self.motion);
        }
        self.dirty |= topic::SEARCH;
    }

    /// `x`: where along the bar the pointer is, also for the two after this.
    fn drag_app(&mut self, n: usize, x: f32) {
        let Grab::App(key, _) = &self.grab else { return };
        let key = key.clone();
        let (scale, edge) = (self.screens[n].scale, self.screens[n].edge);
        let Some(s) = self.screens[n].surface(Slot::Bar(Island::Apps)) else { return };
        let start = edge.turn((s.rect.x, s.rect.y)).0;
        // In the order of the icons, which can be from right to left.
        let way = if crate::layout::mirrored(&self.st) { -1.0 } else { 1.0 };
        let all: Vec<_> = s.page.out.spots.iter().filter_map(|p| Some((p, p.drag.as_ref()?, p.act.app()?))).collect();
        let Some(from) = all.iter().position(|c| *c.1 == key) else { return };
        let centres: Vec<(String, f32)> = all.iter().map(|(p, _, id)| (id.to_string(), way * (edge.turn(p.r.center_point()).0 + start))).collect();
        // Not over the Start button or another island.
        let at = way * (way * x).clamp(centres[0].1, centres[centres.len() - 1].1) - start;
        let _ = self.screens[n].with(&self.st, self.motion, Slot::Bar(Island::Apps), |_, s| s.page.carry(edge, &key, at, scale));
        // The others make room.
        let to = drop_index(&centres.iter().map(|c| c.1).collect::<Vec<_>>(), from, way * x);
        // The windows of an app stay together.
        if centres[to].0 != centres[from].0 {
            let place = |st: &State, k: &str| st.order.iter().position(|o| o == k);
            if let (Some(a), Some(b)) = (place(&self.st, &centres[from].0), place(&self.st, &centres[to].0)) {
                move_item(&mut self.st.order, a, b);
                self.windows();
            }
        }
    }
    fn drop_app(&mut self, n: usize, _id: &str) {
        let _ = self.screens[n].with(&self.st, self.motion, Slot::Bar(Island::Apps), |_, s| s.page.held = None);
        self.dirty |= topic::APPS;
        let pins: Vec<String> = self.st.order.iter().filter(|o| self.st.pins().contains(o)).cloned().collect();
        if pins != self.st.pins() {
            self.set(|c| c.bar.pins = Some(pins));
        }
    }
    /// Can this island be dragged now? The settings may stay open meanwhile: they are what says that it can.
    fn can_drag(&self, n: usize, i: Island) -> bool {
        !self.st.cfg.bar.locked && self.screens[n].side == Side::Here && self.is_island(n, Slot::Bar(i)) && (self.soft || self.panel().is_none_or(in_the_middle))
    }
    /// Take an island that was pressed at `px`; it stays under the pointer the way it was taken.
    fn take_island(&mut self, n: usize, i: Island, px: f32, x: f32) {
        let Some(r) = self.screens[n].island(i) else { return };
        let grip = px - self.screens[n].seat(r).middle();
        self.hide_tip();
        // On an upright bar it is carried in short.
        self.st.keys = None;
        if self.soft {
            self.close(false);
        }
        self.grab = Grab::Island(i, grip);
        self.drag_island(n, i, x - grip);
    }
    /// The island is held with its middle at `x`, and the others make room where it would go.
    fn drag_island(&mut self, n: usize, i: Island, x: f32) {
        self.shown.held = Some((self.screens[n].m.id, i, x));
        self.dirty |= topic::VIEW;
        let (s, bar) = (&self.screens[n], &self.st.cfg.bar);
        let item = |i: Island, r: Rect| match i {
            Island::Pill if s.edge.upright() => Item { kind: i, w: crate::views::bar::pill_slot(&self.st, &self.gfx.shared) },
            _ => Item { kind: i, w: s.edge.turn((r.w, r.h)).0 },
        };
        let Some(held) = s.island(i).map(|r| item(i, r)) else { return };
        // What has found no room on this screen keeps its place next to the others.
        let rows = Bar::ZONES.map(|z| s.bar.iter().filter(|b| bar.zone(b.0) == Some(z)).map(|b| item(b.0, b.1.rect)).collect::<Vec<_>>());
        let Some(now) = rows.iter().enumerate().find_map(|(z, r)| Some((z, r.iter().position(|k| k.kind == i)?))) else { return };
        let others = rows.map(|r| r.into_iter().filter(|k| k.kind != i).collect::<Vec<_>>());
        let whole = s.edge.turn((s.ctx.w, s.ctx.h)).0;
        // From where the bar begins.
        let x = if crate::layout::mirrored(&self.st) { whole - x } else { x };
        let to = drop_at([&others[0], &others[1], &others[2]], held, x, now, whole, GAP, bar.distance);
        if to != now {
            let after = to.1.checked_sub(1).map(|k| others[to.0][k].kind);
            self.set(|c| c.bar.move_to(i, Bar::ZONES[to.0], after));
        }
    }

    fn scroll_to(&mut self, n: usize, slot: Slot, y: f32) {
        let _ = self.screens[n].with(&self.st, self.motion, slot, |cx, s| {
            let what = s.what.clone();
            s.page.drag(cx, &what, y - s.rect.y)
        });
        self.rests();
    }
    /// A list was moved, and nothing else has changed.
    fn rests(&mut self) {
        if crate::uia::listening() {
            self.later(Tick::Rested, 100);
        }
    }
    fn wheel(&mut self, h: isize, turn: win::Wheel, sx: i32, sy: i32) {
        let Some(n) = self.index(h) else { return };
        let (x, y) = self.screens[n].desktop_point(sx, sy);
        let Some((slot, place)) = self.screens[n].hit(&self.st, x, y) else { return };
        if !self.modal_allows(slot) {
            return;
        }
        // Not those in a list, which has to scroll on when one of them comes along.
        let over = place.filter(|p| matches!(p, Place::Chrome(_))).and_then(|p| Some(self.screens[n].spot(slot, p)?.0.act.clone()));
        if let Some(Act::Slide(s)) = over {
            if let Some(v) = self.stands(&s) {
                self.turned += turn.delta;
                let steps = self.turned / 60;
                if steps != 0 {
                    self.turned -= steps * 60;
                    self.slide_to(&s, (v + steps as f32 / 100.0).clamp(0.0, 1.0));
                }
                return;
            }
        }
        let act = place.filter(|_| matches!(slot, Slot::Bar(_))).and_then(|p| self.screens[n].spot(slot, p)).map(|(s, _)| &s.act);
        match act {
            // The program may turn something itself while the pointer is on its icon.
            Some(Act::Tray(_)) => return,
            Some(act) if act.app().is_some() && self.st.cfg.bar.wheel != Wheel::Nothing => {
                let (id, monitor) = (act.app().cloned().unwrap_or_default(), self.screens[n].m.id);
                return self.wheel_over(id, monitor, turn.delta);
            }
            _ => {}
        }
        let island = self.screens[n].surface(slot).and_then(|s| if let What::Island(i) = s.what { Some(i) } else { None });
        let keyboard = place.and_then(|p| self.screens[n].spot(slot, p)).is_some_and(|(s, _)| matches!(s.act, Act::Open(What::Menu(Menu::Keyboard))));
        if island == Some(Island::Desktops) || island.is_some() && !keyboard && self.st.cfg.bar.scrolling == Scrolling::Desktops {
            // Down is on to the next one, as in a list.
            let steps = self.steps.turn(turn.delta, turn.fine, Instant::now());
            return self.next_desk(-steps as isize);
        }
        if matches!(island, Some(Island::Pill | Island::Status)) {
            // Fine wheels send many small steps.
            self.turned += turn.delta;
            if keyboard {
                let steps = self.turned / 120;
                if steps != 0 {
                    self.turned -= steps * 120;
                    self.next_layout(-steps);
                }
                return;
            }
            let steps = self.turned / 60;
            if steps != 0 {
                self.turned -= steps * 60;
                self.volume(steps);
            }
            return;
        }
        let leaves = self.screens[n].surface(slot).filter(|s| s.page.out.leaves.zip(s.local(x, y)).is_some_and(|(r, (x, y))| r.contains(x, y)));
        if let Some(whole) = leaves.map(|s| s.what == What::Calendar || self.st.month) {
            self.turned += turn.delta;
            let steps = self.turned / 120;
            if steps != 0 {
                self.turned -= steps * 120;
                self.st.day = self.st.leaf(-steps as i64, whole);
                self.dirty |= topic::VIEW;
            }
            return;
        }
        let _ = self.screens[n].with(&self.st, self.motion, slot, |cx, s| {
            let (what, at) = (s.what.clone(), s.local(x, y));
            s.page.scroll(cx, &what, at, turn)
        });
        self.rests();
        self.hover = None;
        if matches!(self.grab, Grab::Start { .. }) {
            self.drag_pin(n, x, y);
        } else {
            self.point(n, Some((x, y)));
            self.point_clip();
        }
    }
    /// The wheel over an app of the bar.
    fn wheel_over(&mut self, id: String, monitor: isize, delta: i32) {
        let notch = if self.st.cfg.bar.wheel == Wheel::Windows { 120 } else { 60 };
        self.turned += delta;
        let steps = self.turned / notch;
        self.turned -= steps * notch;
        let all = self.windows_of(&id, monitor);
        if steps == 0 || all.is_empty() {
            return;
        }
        if self.st.cfg.bar.wheel == Wheel::Volume {
            if let Some(w) = self.st.wins.iter().find(|w| w.hwnd == all[0]) {
                let _ = self.to.audio.send(audio::Cmd::SessionStep(w.exe.clone(), steps));
            }
            return;
        }
        // A window takes a moment to come forward, and a touchpad does not wait for it.
        let last = self.flipped.map(|(h, t)| (h, t.elapsed().as_millis()));
        if last.is_some_and(|l| l.1 < 120) {
            return;
        }
        let now = last.filter(|l| l.1 < 600).map_or(self.st.active, |l| l.0);
        let mut row = all.clone();
        row.sort_by_key(|w| self.st.opened.iter().position(|o| o == w));
        // An app that is not in use comes forward with the window used last.
        let to = smooth_core::tasks::beside(&row, now, steps > 0).unwrap_or(all[0]);
        if to != now {
            self.flipped = Some((to, Instant::now()));
            self.pick_window(to);
        }
    }
    /// Where a slider stands, if the wheel may turn it.
    fn stands(&self, s: &Slide) -> Option<f32> {
        match s {
            Slide::Volume => Some(self.st.sound.volume),
            Slide::Brightness(m) => self.st.screens.iter().find(|x| x.monitor == *m).map(|x| x.level),
            Slide::App(exe) => self.st.sound.sessions.iter().find(|x| x.exe.eq_ignore_ascii_case(exe)).map(|x| x.volume),
            _ => None,
        }
    }
    /// Scroll Start to the apps with a letter. `keys`: the keyboard goes along.
    pub fn go_to_letter(&mut self, monitor: isize, l: char, keys: bool) {
        let Some(y) = crate::views::start::letters(&self.st).into_iter().find(|x| x.0 == l).map(|x| x.1) else { return };
        let Some(n) = self.screens.iter().position(|s| s.m.id == monitor) else { return };
        let is_start = |s: &Slot| self.screens[n].surface(*s).is_some_and(|s| s.what == What::Start);
        let Some(slot) = [Slot::Sheet, Slot::Pop, Slot::Bar(Island::Pill)].into_iter().find(is_start) else { return };
        let first = self.screens[n].with(&self.st, self.motion, slot, |cx, s| s.page.jump(cx, &What::Start, y));
        if let (Some(Ok(Some(p))), true) = (first, keys) {
            self.focus_on(n, slot, p);
        }
    }
    /// Louder or quieter, and show how much.
    pub fn volume(&mut self, steps: i32) {
        let _ = self.to.audio.send(audio::Cmd::Step(steps));
        self.st.sound.volume = (self.st.sound.volume + steps as f32 / 100.0).clamp(0.0, 1.0);
        if steps > 0 {
            self.st.sound.muted = false;
        }
        self.volume_shown();
    }
    pub fn volume_shown(&mut self) {
        self.st.hush();
        self.st.volume_until = Some(Instant::now() + LEVEL);
        self.st.louder = None;
        self.dirty |= topic::SOUND | topic::PILL;
    }
    pub fn brightness_shown(&mut self, percent: u8) {
        self.st.hush();
        self.st.light = Some((percent as f32 / 100.0, Instant::now() + LEVEL));
        self.dirty |= topic::PILL;
    }

    // Text.

    /// The field that has the caret when nothing else does.
    fn home_field(&self) -> Option<Field> {
        match self.panel()? {
            What::Start if self.st.start_folder.is_some() => None,
            What::Start => Some(Field::Search),
            What::Clips => Some(Field::Clips),
            What::Settings(_) => Some(Field::Find),
            _ => None,
        }
    }
    fn composing(&self) -> bool {
        self.st.field.and_then(|f| self.st.drafts.get(&f)).is_some_and(TextBox::composing)
    }
    fn cancel_ime(&mut self) {
        let mut cleared = None;
        if let Some(f) = self.st.field {
            if let Some(t) = self.st.drafts.get_mut(&f) {
                if t.preedit.take().is_some() {
                    self.dirty |= topic::EDIT;
                    cleared = Some(f);
                }
            }
        }
        if let Some((n, _)) = self.front() {
            win::cancel_ime(self.screens[n].input);
        }
        if let Some(f) = cleared.filter(|f| live_field(*f)) {
            self.edited(f);
        }
    }
    pub fn set_field(&mut self, f: Option<Field>) {
        if self.st.field == f {
            return;
        }
        self.cancel_ime();
        self.commit_field();
        self.st.field = f;
        if let Some(f) = f {
            self.st.drafts.entry(f).or_default();
        } else if let Some(h) = self.keyboard.take() {
            let _ = win::keyboard(h, false);
            self.make_room(h, None);
        }
        self.dirty |= topic::EDIT;
    }
    fn place_caret(&mut self, n: usize, slot: Slot, f: Field, x: f32, select: bool) {
        if self.composing() {
            self.cancel_ime();
        }
        let Some((r, size)) = self.screens[n].surface(slot).and_then(|s| s.page.edit(f).map(|(r, q)| (r.offset(s.rect.x, 0.0), q))) else { return };
        let sh = self.gfx.shared.clone();
        let masked = self.st.masked(f);
        let Some(t) = self.st.drafts.get_mut(&f) else { return };
        let shown = if masked { "•".repeat(t.len()) } else { t.text.clone() };
        let rtl = starts_rtl(&shown);
        // The text ends at the right edge in a mirrored layout, whichever way it is read itself.
        let left = if self.st.rtl { r.right() - sh.typed(&shown, size, 400, rtl) } else { r.x };
        t.place(sh.char_at(&shown, size, 400, x - left, rtl), select);
        self.dirty |= topic::EDIT;
    }
    /// Whether what is in a field is read from right to left. An empty one waits for the language of the interface.
    fn reads_left(&self, f: Field) -> bool {
        let text = self.st.drafts.get(&f).map_or("", |t| &t.text);
        !self.st.masked(f) && if text.is_empty() { self.st.rtl } else { starts_rtl(text) }
    }
    /// Typing into a field; `true` when it changed the text.
    fn edit_key(&mut self, f: Field, k: VIRTUAL_KEY, ctrl: bool, shift: bool) -> bool {
        let host = self.link_host();
        let k = if self.reads_left(f) { turned(k) } else { k };
        let t = self.st.drafts.entry(f).or_default();
        let before = t.text.clone();
        match k {
            VK_LEFT => t.go(if ctrl { Move::WordLeft } else { Move::Left }, shift),
            VK_RIGHT => t.go(if ctrl { Move::WordRight } else { Move::Right }, shift),
            VK_HOME => t.go(Move::Start, shift),
            VK_END => t.go(Move::End, shift),
            VK_BACK => t.delete(if ctrl { Move::WordLeft } else { Move::Left }),
            VK_DELETE => t.delete(if ctrl { Move::WordRight } else { Move::Right }),
            VK_A if ctrl => t.select_all(),
            VK_C | VK_X | VK_INSERT if ctrl => {
                let s = t.selected();
                // A password is never copied out.
                if !s.is_empty() && f != Field::WifiPassword {
                    clipboard::write(host, &clipboard::Clip::Text(s));
                    if k == VK_X {
                        t.insert("");
                    }
                }
            }
            VK_V if ctrl => {
                if let Some(s) = clipboard::read_text(host) {
                    t.insert(&s);
                }
            }
            _ => return false,
        }
        self.dirty |= topic::EDIT;
        self.st.drafts[&f].text != before
    }
    pub fn ime(&mut self, ime: win::Ime) {
        if self.shown.menu.is_some() {
            return;
        }
        if self.st.field.is_none() {
            self.set_field(self.home_field());
        }
        let Some(f) = self.st.field else { return };
        self.show_focus(None);
        match ime {
            win::Ime::Preedit(s, cursor) => {
                let t = self.st.drafts.entry(f).or_default();
                let before = live_field(f).then(|| t.display_text());
                t.set_preedit(&s, cursor);
                let changed = before.is_some_and(|b| b != t.display_text());
                self.dirty |= topic::EDIT;
                if changed {
                    self.edited(f);
                }
            }
            win::Ime::Commit(s) => {
                let t = self.st.drafts.entry(f).or_default();
                let had_preedit = t.composing();
                let changed = !s.is_empty() || (had_preedit && live_field(f));
                t.commit_preedit(&s);
                self.dirty |= topic::EDIT;
                if changed {
                    self.edited(f);
                }
            }
            win::Ime::End => {
                if let Some(t) = self.st.drafts.get_mut(&f) {
                    if t.preedit.take().is_some() {
                        self.dirty |= topic::EDIT;
                        if live_field(f) {
                            self.edited(f);
                        }
                    }
                }
            }
        }
    }
    pub fn typed(&mut self, c: char) {
        if self.key_used || c.is_control() || win::held(VK_CONTROL) && !win::held(VK_MENU) {
            return;
        }
        if let Some(m) = &self.shown.menu {
            let (letters, monitor) = (m.what == What::Menu(Menu::Letters), m.monitor);
            let l = c.to_uppercase().next().unwrap_or(c);
            if letters && crate::views::start::letters(&self.st).iter().any(|x| x.0 == l) {
                self.close_menu();
                self.go_to_letter(monitor, l, true);
            } else if !letters {
                self.menu_letter(l);
            }
            return;
        }
        if self.st.field.is_none() {
            self.set_field(self.home_field());
        }
        let Some(f) = self.st.field else { return };
        self.show_focus(None);
        self.st.drafts.entry(f).or_default().insert(c.encode_utf8(&mut [0; 4]));
        self.dirty |= topic::EDIT;
        self.edited(f);
    }
    /// The text of a field is different now.
    pub fn edited(&mut self, f: Field) {
        match f {
            Field::Search => {
                let q = self.st.query(f).into_owned();
                (self.st.results, self.st.selected) = (crate::search::results(&self.st, &q), 0);
                self.later(Tick::Files, 120);
                self.dirty |= topic::SEARCH;
            }
            Field::Town => self.later(Tick::Towns, 350),
            Field::Filter => self.filter_switcher(),
            Field::Clips => self.first_clip(),
            _ => {}
        }
    }

    // The keyboard.

    fn key_down(&mut self, k: u16) {
        let k = VIRTUAL_KEY(k);
        self.key_used = false;
        if matches!(self.grab, Grab::Start { .. }) {
            self.key_used = true;
            if k == VK_ESCAPE {
                win::capture(None);
                self.let_go();
            }
            return;
        }
        if self.composing() {
            return;
        }
        let (ctrl, shift) = (win::held(VK_CONTROL), win::held(VK_SHIFT));
        if self.shown.panel.is_none() && self.shown.menu.is_none() {
            return;
        }
        let menu = self.shown.menu.is_some();
        let letters = self.shown.menu.as_ref().is_some_and(|m| m.what == What::Menu(Menu::Letters));
        let searching = self.panel() == Some(&What::Start) && !self.st.query(Field::Search).trim().is_empty();
        match k {
            VK_LEFT | VK_RIGHT | VK_UP | VK_DOWN if ctrl && !menu && self.move_tile(k) => return,
            VK_ESCAPE if menu => return self.leave_menu(),
            VK_ESCAPE if self.st.start_folder.is_some() => {
                if self.st.field == Some(Field::FolderName) {
                    self.st.drafts.remove(&Field::FolderName);
                    return self.set_field(None);
                }
                return self.show_folder(None);
            }
            VK_ESCAPE if self.st.peek && self.panel() == Some(&What::Clips) => return self.peek(),
            VK_ESCAPE => {
                match self.st.field {
                    Some(f) if !self.st.query(f).is_empty() && live_field(f) => {
                        self.st.drafts.insert(f, TextBox::default());
                        self.dirty |= topic::EDIT;
                        self.edited(f);
                    }
                    Some(Field::WifiPassword) => {
                        self.set_field(None);
                        self.forget_password();
                        self.dirty |= topic::VIEW;
                    }
                    _ => self.close(true),
                }
                return;
            }
            _ if self.clips_key(k, ctrl) => return,
            VK_TAB => return self.step(if shift { -1 } else { 1 }),
            VK_LEFT | VK_RIGHT if searching && !menu && !ctrl && !shift && self.search_side(k) => return,
            // The letters stand in rows, other menus are read down.
            VK_UP | VK_DOWN if menu && !letters => return self.step(if k == VK_UP { -1 } else { 1 }),
            VK_UP | VK_DOWN if searching && self.focus.is_none() => {
                let n = self.st.results.len().min(crate::views::start::ROWS);
                if n > 0 {
                    self.st.selected = (self.st.selected + if k == VK_UP { n - 1 } else { 1 }) % n;
                    self.dirty |= topic::SEARCH;
                }
                return;
            }
            VK_RETURN if self.focus.is_none() => {
                if searching {
                    let hit = self.st.results.get(self.st.selected).cloned();
                    if let Some(h) = hit {
                        self.chose(&h);
                        let admin = h.more.iter().find(|m| ctrl && matches!(m.2, Act::Admin(_))).map(|m| m.2.clone());
                        self.act(admin.unwrap_or(h.act), self.keyboard());
                    }
                } else if let Some(f) = self.st.field {
                    self.submit(f);
                } else if let Some(What::Welcome(n)) = self.panel() {
                    let next = if *n < 2 { Act::Open(What::Welcome(n + 1)) } else { Act::Close };
                    self.act(next, self.keyboard());
                }
                return;
            }
            VK_RETURN | VK_SPACE if self.focus.is_some() => {
                self.key_used = true;
                return self.press_focus(false);
            }
            VK_APPS | VK_F10 if (k == VK_APPS || shift) && !menu => return self.press_focus(true),
            _ => {}
        }
        if let (Some(f), None) = (self.st.field, self.focus) {
            if self.edit_key(f, k, ctrl, shift) {
                self.edited(f);
            }
            if !matches!(k, VK_UP | VK_DOWN) {
                return;
            }
        }
        match k {
            VK_LEFT | VK_RIGHT if self.nudge(if k == VK_LEFT { -0.05 } else { 0.05 }) => {}
            VK_LEFT => self.go(-1.0, 0.0),
            VK_RIGHT => self.go(1.0, 0.0),
            VK_UP => self.go(0.0, -1.0),
            VK_DOWN => self.go(0.0, 1.0),
            _ => {}
        }
    }
    /// The arrow that means the same in a row that begins at the right.
    pub fn ahead(&self, k: VIRTUAL_KEY) -> VIRTUAL_KEY {
        if self.st.rtl {
            turned(k)
        } else {
            k
        }
    }
    /// Ctrl and an arrow move the pin that has the focus.
    fn move_tile(&mut self, k: VIRTUAL_KEY) -> bool {
        let k = self.ahead(k);
        let Some((w, slot, p)) = self.focus else { return false };
        let Some(Act::StartTile(tile)) = self.index(w).and_then(|n| self.screens[n].spot(slot, p)).map(|s| s.0.act.clone()) else { return false };
        let folder = self.st.start_folder;
        let row = crate::views::start::cols(&self.st, folder.is_some()) as isize;
        let by = match k {
            VK_LEFT => -1,
            VK_RIGHT => 1,
            VK_UP => -row,
            _ => row,
        };
        self.arrange(|p| {
            p.shift(folder, &tile, by);
        });
        // The pins come first in the list, so the focus goes with it.
        let at = self.st.start_pins().tiles(folder).and_then(|t| t.iter().position(|t| *t == tile));
        self.focus = at.map(|i| (w, slot, Place::Body(i)));
        true
    }
    /// From the search field to the buttons of the selected result, and back. `false`: the arrow belongs to the text.
    fn search_side(&mut self, k: VIRTUAL_KEY) -> bool {
        // In the field the text says which way is on.
        let leftward = if self.focus.is_none() { self.reads_left(Field::Search) } else { self.st.rtl };
        let on = (k == VK_RIGHT) != leftward;
        let Some((n, slot)) = self.front() else { return false };
        let Some(s) = self.screens[n].surface(slot) else { return false };
        let order = s.page.order();
        let open = order.iter().position(|p| s.page.spot(*p).is_some_and(|spot| opens_result(&spot.act, spot.role, self.st.selected)));
        let Some(open) = open else { return false };
        let focus = self.focus.filter(|f| f.1 == slot).and_then(|f| order.iter().position(|p| *p == f.2));
        if on {
            if focus.is_none() && !self.st.drafts.get(&Field::Search).is_some_and(at_end) {
                return false;
            }
            if focus.is_none_or(|i| i < open) {
                self.focus_on(n, slot, order[open]);
            }
        } else if focus.is_some_and(|i| i >= open) {
            self.show_focus(None);
            self.set_field(Some(Field::Search));
        } else {
            return false;
        }
        true
    }
    /// An action started from the keyboard happens on the open panel.
    pub fn keyboard(&self) -> At {
        let monitor = self.shown.panel.as_ref().map_or(self.st.monitor, |p| p.monitor);
        let r = self.screens.iter().find(|s| s.m.id == monitor).map(|s| s.anchor(&self.st)).unwrap_or_default();
        At { monitor, slot: Slot::Pop, from: r, x: r.cx(), y: r.y }
    }
    /// The surface that has the keyboard.
    pub fn front(&self) -> Option<(usize, Slot)> {
        let p = self.shown.menu.as_ref().or(self.shown.panel.as_ref())?;
        let n = self.screens.iter().position(|s| s.m.id == p.monitor)?;
        let slot = [Slot::Menu, Slot::Sheet, Slot::Pop].into_iter().find(|s| self.screens[n].surface(*s).is_some());
        Some((n, slot.or_else(|| crate::overlay::grows_from(&self.st, &p.what).map(Slot::Bar))?))
    }
    /// Move the focus along the reading order.
    fn step(&mut self, by: isize) {
        let Some((n, slot)) = self.front() else { return };
        let Some(s) = self.screens[n].surface(slot) else { return };
        let all = s.page.order();
        if all.is_empty() {
            return;
        }
        let now = self.focus.filter(|f| f.1 == slot).and_then(|f| all.iter().position(|p| *p == f.2));
        let next = match now {
            Some(i) => (i as isize + by).rem_euclid(all.len() as isize) as usize,
            None if by < 0 => all.len() - 1,
            // From a field to what comes after it.
            None => {
                let field = self.st.field.and_then(|f| all.iter().position(|p| matches!(s.page.spot(*p).map(|s| &s.act), Some(Act::Field(g)) if *g == f)));
                field.map_or(0, |i| (i + 1) % all.len())
            }
        };
        self.focus_on(n, slot, all[next]);
    }
    /// Move the focus to the nearest place in a direction.
    fn go(&mut self, dx: f32, dy: f32) {
        let Some((n, slot)) = self.front() else { return };
        let Some(s) = self.screens[n].surface(slot) else { return };
        let all: Vec<(Place, Rect)> = s.page.order().into_iter().filter_map(|p| Some((p, s.page.place(p)?))).collect();
        let here = match self.focus.filter(|f| f.1 == slot).and_then(|f| s.page.place(f.2)) {
            Some(r) => r,
            None => match self.st.field.and_then(|f| s.page.edit(f)) {
                Some((r, _)) => r,
                None => return self.step(1),
            },
        };
        let best = all
            .into_iter()
            .filter_map(|(p, r)| {
                let (ox, oy) = (r.cx() - here.cx(), r.cy() - here.cy());
                let (along, across) = if dx != 0.0 { (ox * dx, (oy.abs() - (r.h + here.h) / 2.0).max(0.0)) } else { (oy * dy, (ox.abs() - (r.w + here.w) / 2.0).max(0.0)) };
                let edge = if dx != 0.0 { along - (r.w + here.w) / 2.0 } else { along - (r.h + here.h) / 2.0 };
                (edge > -4.0 && along > 1.0).then(|| (p, edge.max(0.0) + across * 3.0 + if dx != 0.0 { oy.abs() } else { ox.abs() } * 0.2))
            })
            .min_by(|a, b| a.1.total_cmp(&b.1));
        if let Some((p, _)) = best {
            self.focus_on(n, slot, p);
        }
    }
    /// To the next entry of the menu that begins with a letter.
    fn menu_letter(&mut self, l: char) {
        let Some((n, Slot::Menu)) = self.front() else { return };
        let Some(s) = self.screens[n].surface(Slot::Menu) else { return };
        let order = s.page.order();
        let from = self.focus.filter(|f| f.1 == Slot::Menu).and_then(|f| order.iter().position(|p| *p == f.2)).map_or(0, |i| i + 1);
        let begins = |p: &&Place| s.page.spot(**p).is_some_and(|s| s.label.chars().next().is_some_and(|c| c.to_uppercase().next() == Some(l)));
        if let Some(p) = order[from..].iter().chain(&order[..from]).find(begins).copied() {
            self.focus_on(n, Slot::Menu, p);
        }
    }
    fn focus_on(&mut self, n: usize, slot: Slot, p: Place) {
        let act = self.screens[n].spot(slot, p).map(|s| s.0.act.clone());
        if let Some(Act::Field(f)) = act {
            // A field shows its own caret.
            self.show_focus(None);
            self.set_field(Some(f));
            return;
        }
        if self.st.field.is_some() && self.st.field != self.home_field() {
            self.set_field(None);
        }
        self.show_focus(Some((self.screens[n].input, slot, p)));
    }
    pub fn show_focus(&mut self, f: Option<(isize, Slot, Place)>) {
        if f.is_none() && self.focus.is_none() {
            return;
        }
        if let Some((w, slot, _)) = self.focus.filter(|o| f.is_none_or(|n| (n.0, n.1) != (o.0, o.1))) {
            if let Some(n) = self.index(w) {
                let _ = self.screens[n].with(&self.st, self.motion, slot, |cx, s| s.page.focus(cx, &s.what.clone(), None));
            }
        }
        self.focus = f;
        if let Some((w, slot, p)) = f {
            if let Some(n) = self.index(w) {
                let _ = self.screens[n].with(&self.st, self.motion, slot, |cx, s| s.page.focus(cx, &s.what.clone(), Some(p)));
                self.focus_name = self.screens[n].spot(slot, p).map(|s| s.0.label.clone()).unwrap_or_default();
            }
        }
        crate::uia::focused(self);
    }
    /// Where something opens that nobody has pointed at: below its button, or beside the middle of one on an upright bar.
    fn below(&self, slot: Slot, r: Rect) -> (f32, f32) {
        if matches!(slot, Slot::Bar(_)) && self.st.cfg.bar.edge.upright() {
            r.center_point()
        } else {
            (if self.st.rtl { r.right() } else { r.x }, r.bottom())
        }
    }
    fn press_focus(&mut self, menu: bool) {
        let Some((w, slot, p)) = self.focus else { return };
        let Some(n) = self.index(w) else { return };
        let Some((s, r)) = self.screens[n].spot(slot, p).map(|(s, r)| (s.clone(), r)) else { return };
        // Shift+F10 opens the normal menu, never the Shift+right click action (End task).
        let act = if menu { s.alt } else { s.act };
        if let Act::Letter(l) = act {
            self.close_menu();
            return self.go_to_letter(self.screens[n].m.id, l, true);
        }
        let (x, y) = if matches!(act, Act::Tray(_) | Act::TrayMenu(_)) { r.center_point() } else { self.below(slot, r) };
        self.act(act, At { monitor: self.screens[n].m.id, slot, from: r, x, y });
    }
    /// Arrow keys on a slider change it.
    fn nudge(&mut self, by: f32) -> bool {
        let Some((w, slot, p)) = self.focus else { return false };
        let Some(n) = self.index(w) else { return false };
        let Some((Act::Slide(s), v)) = self.screens[n].spot(slot, p).map(|(s, _)| (s.act.clone(), s.value)) else { return false };
        self.slide_to(&s, (v + if self.leftward(&s) { -by } else { by }).clamp(0.0, 1.0));
        self.slide_end(&s);
        true
    }
    /// After repainting: places have new numbers or are gone, and pages may be new.
    pub fn check_focus(&mut self) {
        // A list changed under its chrome: a place kept by number would be another control.
        let swapped: Vec<(isize, Slot)> = self.screens.iter_mut().flat_map(|s| s.swapped().into_iter().map(move |slot| (s.input, slot))).collect();
        if let Some((w, slot, p)) = self.focus.filter(|f| swapped.contains(&(f.0, f.1))) {
            // The tab that was pressed is still there, and the keyboard goes on from it.
            let name = self.index(w).and_then(|n| self.screens[n].spot(slot, p)).map(|s| s.0.label.as_str());
            if name != Some(self.focus_name.as_str()) {
                self.show_focus(None);
            }
        }
        if self.hover.is_some_and(|h| swapped.contains(&(h.0, h.1))) {
            self.hover = None;
        }
        if self.panel() == Some(&What::Switcher) && self.switch_cursor.is_none() {
            // Once a window has closed, there is another one at the same place.
            let over = self.hover.and_then(|(w, s, p)| window_of(&self.screens[self.index(w)?].spot(s, p?)?.0.act));
            if over != self.st.pointed {
                self.hover = None;
            }
        }
        if std::mem::take(&mut self.focus_tray) && matches!(self.panel(), Some(What::Quick(Quick::Main) | What::Widget(Island::Tray))) && self.shown.menu.is_none() {
            if let Some((n, slot)) = self.front() {
                let p = self.screens[n].surface(slot).and_then(|s| first_tray(s.page.order().into_iter().filter_map(|p| Some((p, &s.page.spot(p)?.act)))));
                if let Some(p) = p {
                    self.focus_on(n, slot, p);
                }
            }
        } else if let Some((w, slot, p)) = self.focus {
            let there = self.index(w).is_some_and(|n| self.screens[n].spot(slot, p).is_some());
            self.show_focus(there.then_some((w, slot, p)));
        }
        if let (Some((w, x, y)), Grab::None) = (self.pointer, &self.grab) {
            if let Some(n) = self.index(w) {
                let over = self.hover;
                let hit = self.screens[n].hit(&self.st, x, y).map(|(s, p)| (w, s, p));
                if hit == over {
                    if let Some((_, slot, place)) = over {
                        let _ = self.screens[n].with(&self.st, self.motion, slot, |cx, s| s.page.hover(cx, place));
                    }
                } else {
                    self.point(n, Some((x, y)));
                }
            }
        }
        if self.st.field.is_some() {
            if let Some((n, slot)) = self.front() {
                let s = &self.screens[n];
                if let Some(r) = s.surface(slot).and_then(|f| Some(f.page.caret()?.offset(f.rect.x, f.rect.y))) {
                    let r = crate::surface::px(r, s.scale);
                    win::caret(s.input, r.x as i32 - s.input_bounds.0, r.y as i32 - s.input_bounds.1, r.h as i32);
                }
            }
        }
    }

    // Keys pressed anywhere, from the hook.

    pub fn key(&mut self, k: keys::Key) {
        use keys::Key;
        let toggle = |a: &mut App, w: What, any: bool| {
            let here = a.here();
            let open = a.shown.panel.as_ref().filter(|_| !a.soft).map(|p| (&p.what, p.monitor));
            match answer(open, &w, here, any) {
                Answer::Close => a.close(true),
                Answer::Open => a.open(w, Some(here), None),
                Answer::Move => {
                    // The keyboard goes back to the same window as before.
                    let before = a.before;
                    a.close(false);
                    a.before = before;
                    a.open(w, Some(here), None)
                }
            }
        };
        match k {
            Key::Language => self.language_key(),
            Key::Win => toggle(self, What::Start, true),
            Key::System => {
                let here = self.here();
                if self.shown.menu.as_ref().is_some_and(|m| m.what == What::Menu(Menu::System) && m.monitor == here) {
                    return self.leave_menu();
                }
                // The keyboard goes back to the same window as before.
                let before = self.before;
                self.close(false);
                self.before = before;
                let from = self.screen(here).and_then(|s| {
                    let bar = s.surface(Slot::Bar(Island::Apps)).or_else(|| s.surface(Slot::Bar(Island::Pill)))?;
                    let button = bar.page.out.spots.iter().find(|b| matches!(b.act, Act::Toggle(What::Start)));
                    Some(button.map_or(bar.rect, |b| b.r.offset(bar.rect.x, bar.rect.y)))
                });
                if let Some(r) = from {
                    self.open_menu(What::Menu(Menu::System), here, r.cx(), r.cy());
                }
            }
            Key::Search => toggle(self, What::Start, false),
            Key::Clips => toggle(self, What::Clips, false),
            Key::Sound => toggle(self, What::Quick(Quick::Sound), false),
            Key::Quick => toggle(self, What::Quick(Quick::Main), false),
            Key::Notifications => {
                if self.screen(self.here()).is_some_and(|s| crate::views::crowded_out(&self.st, s.ctx)) {
                    self.st.month = false;
                }
                if self.panel() == Some(&What::Home) && self.st.tab != Tab::Notes {
                    self.set_field(None);
                    self.st.tab = Tab::Notes;
                    self.open(What::Home, Some(self.here()), None);
                } else {
                    self.st.tab = Tab::Notes;
                    toggle(self, What::Home, false);
                }
            }
            Key::Tray => {
                let here = self.here();
                let arrow = self.screens.iter().any(|s| s.m.id == here && !crate::views::bar::other_tray(&self.st, s.ctx).is_empty());
                self.open(if arrow { What::Widget(Island::Tray) } else { What::Quick(Quick::Main) }, Some(here), None);
                // The icons only have places once the panel has been painted.
                self.focus_tray = true;
            }
            Key::App(n, new) => {
                // Counted along the bar of the main screen, whatever the others show.
                let at = At { monitor: self.st.main, ..self.keyboard() };
                if let Some(id) = self.st.apps_on(at.monitor).get(n).map(|t| t.id.clone()) {
                    self.act(if new { Act::NewWindow(id) } else { Act::App(id) }, at);
                }
            }
            Key::VolumeUp => self.volume(2),
            Key::VolumeDown => self.volume(-2),
            Key::Mute => {
                let _ = self.to.audio.send(audio::Cmd::ToggleMute);
                self.st.sound.muted ^= true;
                self.volume_shown();
            }
            Key::Lock(num, on) => self.hint(g::KEYBOARD, if num { "Num Lock" } else { "Caps Lock" }, if on { tr("On") } else { tr("Off") }),
            Key::Switch(back) | Key::SwitchApp(back) => {
                // Not the list that is left while typing: nothing may match that.
                if self.switch_all.is_empty() {
                    self.begin_switch(back, matches!(k, Key::SwitchApp(_)));
                } else {
                    self.choose(if back { -1 } else { 1 });
                }
            }
            Key::Native(k, shift) => self.native(VIRTUAL_KEY(k), shift),
            Key::SwitchKey(k) => self.switch_key(VIRTUAL_KEY(k)),
            Key::SwitchDone => {
                if let Some(&h) = self.st.switch.get(self.st.selected) {
                    self.pick_window(h);
                } else {
                    self.cancel_switch();
                }
            }
        }
    }
    /// What Windows does with Win and a letter. Only asked for when Windows did not get to see the keys.
    fn native(&mut self, k: VIRTUAL_KEY, shift: bool) {
        let program = match k {
            VK_L => return util::session::lock(),
            VK_UP | VK_DOWN => return wins::resize(wins::foreground(), k == VK_UP),
            VK_LEFT | VK_RIGHT => {
                let (h, right) = (wins::foreground(), k == VK_RIGHT);
                // Not the desktop, which is a window too.
                if self.st.wins.iter().any(|w| w.hwnd == h) {
                    util::thread("move", move || if shift { wins::next_screen(h, right) } else { wins::halve(h, right) });
                }
                return;
            }
            VK_S if shift => "ms-screenclip:".into(),
            VK_G => "ms-gamebar:".into(),
            VK_I => "ms-settings:".into(),
            VK_P => util::system("DisplaySwitch.exe"),
            VK_E => util::files(),
            VK_R => return self.run_dialog(),
            VK_D | VK_M => return self.show_desktop(),
            _ => return,
        };
        self.close(false);
        let (link, tools) = (self.link.clone(), self.st.cfg.tools.clone());
        util::thread("open", move || crate::acts::tell(&link, crate::acts::launch(&tools, &program), crate::acts::named(&program)));
    }
    /// Gather the windows to choose from. `same`: only those of the app in front.
    fn begin_switch(&mut self, back: bool, same: bool) {
        use smooth_core::tasks::{begin, by_use, nearby};
        self.windows();
        self.switch_on = self.here();
        let st = &mut self.st;
        let everywhere = wins::all_desktops().1;
        let stacked: Vec<isize> = st.wins.iter().map(|w| w.hwnd).filter(|h| everywhere || !wins::elsewhere(*h)).collect();
        let mut list = by_use(&stacked, &self.recent);
        if same {
            let app = self.recent.first().and_then(|h| st.owner.get(h));
            list.retain(|h| app.is_some() && st.owner.get(h) == app);
        } else if st.cfg.switcher.this_screen {
            list = nearby(list, |h| st.wins.iter().any(|w| w.hwnd == h && w.monitor == self.switch_on));
        }
        let minimized = list.first().is_some_and(|h| wins::minimized(*h));
        st.selected = begin(&list, &self.recent, minimized, back);
        st.switch = list.clone();
        self.switch_all = list;
        st.drafts.remove(&Field::Filter);
        // A quick press switches at once, without showing anything.
        self.after(Tick::Switcher, 90);
    }
    fn choose(&mut self, by: isize) {
        let n = self.st.switch.len();
        if n > 0 {
            self.keyboard_select((self.st.selected as isize + by).rem_euclid(n as isize) as usize);
        }
    }
    /// The keyboard takes over from hover until the pointer really moves again.
    fn keyboard_select(&mut self, i: usize) {
        self.st.selected = i;
        if !self.st.cfg.switcher.by_click {
            let at = self.pointer();
            smooth_core::tasks::hold_switcher_hover(&mut self.switch_cursor, &mut self.st.pointed, at);
        }
        self.dirty |= topic::VIEW;
    }
    pub fn open_switcher(&mut self) {
        if keys::SWITCHING.load(Relaxed) && !self.switch_all.is_empty() {
            self.open(What::Switcher, Some(self.switch_on), None);
        }
    }
    /// Give the chosen window the keyboard before a focused panel can hide and return it
    /// to the previous app. A quick Alt+Tab has no switcher panel to close.
    pub fn pick_window(&mut self, h: isize) {
        self.activate(h);
        if !self.switch_all.is_empty() && self.panel() != Some(&What::Switcher) {
            self.clear_switch();
        } else {
            self.close(false);
        }
    }
    fn cancel_switch(&mut self) {
        if self.panel() == Some(&What::Switcher) {
            self.close(true);
        } else {
            self.clear_switch();
        }
    }
    pub fn clear_switch(&mut self) {
        self.cancel(Tick::Switcher);
        keys::SWITCHING.store(false, Relaxed);
        self.st.switch.clear();
        self.st.pointed = None;
        self.switch_all.clear();
    }
    /// Ask a window to close.
    pub fn close_window(&mut self, h: isize) {
        wins::close(h);
        self.after(Tick::Windows, 200);
        if matches!(self.panel(), Some(What::Windows(_))) {
            // It may ask whether to save first, so its picture stays until it is really gone.
            return;
        }
        self.st.wins.retain(|x| x.hwnd != h);
        self.unlist(h);
        self.dirty |= topic::ALL;
    }
    /// A window that is gone leaves the switcher too.
    pub fn unlist(&mut self, h: isize) {
        if !self.switch_all.contains(&h) {
            return;
        }
        self.switch_all.retain(|x| *x != h);
        self.st.selected = smooth_core::tasks::leave(&mut self.st.switch, self.st.selected, h);
        self.dirty |= topic::VIEW;
        if self.switch_all.is_empty() {
            self.cancel_switch();
        }
    }
    fn switch_key(&mut self, k: VIRTUAL_KEY) {
        let filter = !self.st.query(Field::Filter).is_empty();
        match self.ahead(k) {
            VK_ESCAPE => return self.cancel_switch(),
            VK_LEFT => return self.choose(-1),
            VK_RIGHT => return self.choose(1),
            VK_UP | VK_DOWN => return self.go_switcher(if k == VK_UP { -1.0 } else { 1.0 }),
            VK_DELETE => {
                if let Some(h) = self.st.switch.get(self.st.selected).copied() {
                    self.keyboard_select(self.st.selected);
                    self.close_window(h);
                }
                return;
            }
            VK_RETURN => return self.key(keys::Key::SwitchDone),
            VIRTUAL_KEY(0x31..=0x39) if !filter => {
                let i = (k.0 - VK_1.0) as usize;
                if i < self.st.switch.len() {
                    self.st.selected = i;
                    self.key(keys::Key::SwitchDone);
                }
                return;
            }
            VK_BACK => self.st.drafts.entry(Field::Filter).or_default().delete(Move::Left),
            _ => {
                let mut state = [0u8; 256];
                let mut buf = [0u16; 4];
                let text = unsafe {
                    let _ = GetKeyboardState(&mut state);
                    // Alt is held during Alt+Tab; clear it unless Ctrl is down too (AltGr).
                    if state[VK_CONTROL.0 as usize] & 0x80 == 0 {
                        state[VK_MENU.0 as usize] = 0;
                        state[VK_LMENU.0 as usize] = 0;
                        state[VK_RMENU.0 as usize] = 0;
                    }
                    let scan = MapVirtualKeyW(k.0 as u32, MAPVK_VK_TO_VSC);
                    // Flag 4 leaves Windows' dead-key state alone.
                    let n = ToUnicode(k.0 as u32, scan, Some(&state), &mut buf, 4);
                    (n > 0).then(|| String::from_utf16_lossy(&buf[..n as usize]))
                };
                let Some(s) = text.filter(|s| !s.is_empty() && s.chars().all(|c| c.is_alphanumeric() || c == ' ')) else { return };
                self.st.drafts.entry(Field::Filter).or_default().insert(&s.to_lowercase());
            }
        }
        self.filter_switcher();
    }
    /// One row up or down.
    fn go_switcher(&mut self, dy: f32) {
        let Some((n, slot)) = self.front() else { return };
        let Some(s) = self.screens[n].surface(slot) else { return };
        // The windows come first, in their order; behind them is the button of the one that is pointed at.
        let windows = &s.page.out.spots[..self.st.switch.len().min(s.page.out.spots.len())];
        let Some(here) = windows.get(self.st.selected).map(|s| s.r) else { return };
        let best = windows.iter().enumerate().filter(|(_, s)| (s.r.y - here.y) * dy > 1.0).min_by(|a, b| {
            let d = |r: &Rect| (r.y - here.y).abs() * 10.0 + (r.cx() - here.cx()).abs();
            d(&a.1.r).total_cmp(&d(&b.1.r))
        });
        if let Some((i, _)) = best {
            self.keyboard_select(i);
        }
    }
    fn filter_switcher(&mut self) {
        use smooth_core::search::{other_layout, score, score_exact};
        let q = self.st.query(Field::Filter).trim().to_string();
        let other = other_layout(&q);
        let st = &self.st;
        let fits = |h: &isize| {
            let Some(w) = st.wins.iter().find(|w| w.hwnd == *h) else { return false };
            let app = st.owner.get(h).map(|o| st.app_name(o)).unwrap_or_default();
            let mistaken = |o: &str| score_exact(o, &app).or(score_exact(o, &w.title)).is_some();
            q.is_empty() || score(&q, &app).or(score_exact(&q, &w.title)).is_some() || other.as_deref().is_some_and(mistaken)
        };
        let v: Vec<isize> = self.switch_all.iter().filter(|h| fits(h)).copied().collect();
        self.st.switch = v;
        self.keyboard_select(0);
        self.dirty |= topic::EDIT;
        if self.waiting(Tick::Switcher) {
            self.later(Tick::Switcher, 0);
        }
    }

    /// Put a panel that opened by itself under the user's control.
    fn keep_open(&mut self, h: isize) {
        self.soft = false;
        self.cancel(Tick::Unhover);
        if !self.run.hands_off {
            let front = wins::foreground();
            if !self.screens.iter().any(|s| s.input == front) {
                self.before = front;
            }
            win::focus(h);
        }
    }

    // A finger on a touch screen.

    /// It does what the mouse does, but is only there while it presses: nothing lights up before, no preview opens because
    /// it was lifted there, and moving it scrolls.
    fn touch(&mut self, h: isize, t: Touch, sx: i32, sy: i32) {
        let Some(n) = self.index(h) else { return };
        let (at, now) = (self.screens[n].desktop_point(sx, sy), Instant::now());
        if t != Touch::Lost {
            self.touched = Some(((sx, sy), now));
        }
        if t == Touch::Down {
            self.finger_lost();
            // The mouse is busy.
            if !matches!(self.grab, Grab::None) {
                return;
            }
            self.last = (sx, sy);
            self.at_the_edge(n);
            self.point(n, None);
            let on = self.screens[n].hit(&self.st, at.0, at.1);
            let spot = on.and_then(|(s, p)| self.screens[n].spot(s, p?)).map(|(s, _)| (matches!(s.act, Act::Slide(_)), s.take.is_some()));
            let under = match (on, spot) {
                (Some((slot, _)), _) if self.pull(n, slot, at, Pull::Stop) => Under::Moving,
                (_, Some((true, _))) => Under::Slider,
                // Windows only drags out of our windows what a mouse holds.
                (Some((slot, _)), Some((_, false)) | None) if self.is_island(n, slot) => [Under::Bar, Under::Column][self.screens[n].edge.upright() as usize],
                _ => Under::Page,
            };
            self.finger = Some(Touching { win: h, finger: Finger::down(under, at, now), from: (sx, sy), on, felt: false });
            if under != Under::Moving {
                self.finger_feels(Some(at));
                self.later(Tick::Hold, finger::HOLD.as_millis() as u64);
            }
            return;
        }
        let Some(f) = self.finger.as_mut().filter(|f| f.win == h) else { return };
        let (from, on) = (f.from, f.on);
        let start = self.screens[n].desktop_point(from.0, from.1);
        match t {
            Touch::Down => {}
            Touch::Lost => self.finger_lost(),
            Touch::Move => {
                let step = f.finger.moved(at, now);
                if !f.finger.resting() {
                    self.cancel(Tick::Hold);
                    self.finger_feels(None);
                }
                match step {
                    Step::Nothing => {}
                    Step::Take => {
                        self.press(h, Button::Left, from.0, from.1);
                        self.moved(h, sx, sy);
                    }
                    Step::Follow => self.moved(h, sx, sy),
                    Step::Scroll(by) => _ = on.is_some_and(|(slot, _)| self.pull(n, slot, start, Pull::By(by))),
                }
            }
            Touch::Up => {
                let lift = f.finger.lift(now);
                self.cancel(Tick::Hold);
                self.finger_feels(None);
                self.finger = None;
                match lift {
                    Lift::Nothing => {}
                    Lift::Tap => {
                        let field = on.and_then(|(s, p)| self.screens[n].spot(s, p?)).is_some_and(|(s, _)| matches!(s.act, Act::Field(_)));
                        self.click(h, Button::Left, from);
                        if field && self.st.field.is_some() && !self.run.hands_off && win::keyboard(h, true).is_ok() {
                            self.keyboard = Some(h);
                        }
                    }
                    Lift::Drop => {
                        self.release(h, Button::Left, sx, sy);
                        self.gone(h);
                    }
                    Lift::Push(speed) => _ = on.is_some_and(|(slot, _)| self.pull(n, slot, start, Pull::Push(speed))),
                }
            }
        }
    }
    /// The finger has not moved for a while: what the right button would do, if that is anything.
    pub fn finger_held(&mut self) {
        let Some((win, from, on)) = self.finger.as_ref().filter(|f| f.finger.resting()).map(|f| (f.win, f.from, f.on)) else { return };
        let Some(n) = self.index(win) else { return };
        let menu = match on {
            Some((slot, place)) => self.is_island(n, slot) || place.and_then(|p| self.screens[n].spot(slot, p)).is_some_and(|(s, _)| !matches!(s.alt, Act::None)),
            None => {
                let (x, y) = self.screens[n].desktop_point(from.0, from.1);
                self.screens[n].on_band(&self.st, x, y)
            }
        };
        if menu {
            self.finger_feels(None);
            if let Some(f) = &mut self.finger {
                f.finger.spend();
            }
            self.click(win, Button::Right, from);
        }
    }
    fn finger_lost(&mut self) {
        let Some(f) = &self.finger else { return };
        let (win, dragging) = (f.win, f.finger.dragging());
        self.cancel(Tick::Hold);
        self.finger_feels(None);
        self.finger = None;
        if dragging {
            win::capture(None);
            self.let_go();
            self.gone(win);
        }
    }
    /// What is under the finger gives way at once, before it is known what the finger wants.
    fn finger_feels(&mut self, at: Option<(f32, f32)>) {
        let Some(f) = self.finger.as_mut().filter(|f| f.felt != at.is_some()) else { return };
        f.felt = at.is_some();
        let (win, Some((slot, Some(place)))) = (f.win, f.on) else { return };
        if let Some(n) = self.index(win) {
            self.feel(n, slot, place, at);
        }
    }
    fn click(&mut self, h: isize, button: Button, (x, y): (i32, i32)) {
        self.press(h, button, x, y);
        self.release(h, button, x, y);
        self.gone(h);
    }
    /// Nobody is pointing any more.
    fn gone(&mut self, h: isize) {
        if let Some(n) = self.index(h) {
            self.point(n, None);
        }
        // What leaves with the pointer has none to wait for.
        if self.soft {
            self.later(Tick::Unhover, RESTS.as_millis() as u64);
        }
    }
    /// Returns whether there is a list, or with `Stop` whether one was still moving.
    fn pull(&mut self, n: usize, slot: Slot, (x, y): (f32, f32), does: Pull) -> bool {
        let done = self.screens[n].with(&self.st, self.motion, slot, |cx, s| {
            let (what, at) = (s.what.clone(), s.local(x, y));
            s.page.finger(cx, &what, at, does)
        });
        self.rests();
        matches!(done, Some(Ok(true)))
    }
    /// The keyboard on the screen covers a part of it, or nothing any more.
    fn make_room(&mut self, h: isize, keyboard: Option<(i32, i32, i32, i32)>) {
        if let Some(n) = self.index(h) {
            self.screens[n].make_room(keyboard);
            self.dirty |= topic::VIEW;
        }
    }

    // Dragging from other programs.

    pub fn dragged(&mut self, h: isize, load: Load, at: Option<(i32, i32)>) {
        let Some(n) = self.index(h) else { return };
        match at {
            Some((sx, sy)) => {
                self.last = (sx, sy);
                self.at_the_edge(n);
                let (x, y) = self.screens[n].desktop_point(sx, sy);
                self.dropping = true;
                self.point(n, Some((x, y)));
                drop::hint(self.goal(n, x, y, load).map(|g| match g {
                    Goal::Bin => Hint { does: Does::Move, text: tr("Recycle Bin").into() },
                    Goal::Pin(_) => Hint { does: Does::Link, text: tr("Pin to the bar").into() },
                    Goal::Open(id) => Hint { does: Does::Copy, text: tr("Open with {}").replace("{}", &self.st.app_name(&id)) },
                }));
                let on_pill = load != Load::Other && matches!(self.screens[n].hit(&self.st, x, y), Some((Slot::Bar(Island::Pill), _)));
                if on_pill && self.shown.panel.is_none() && self.st.cfg.home.stash {
                    (self.st.tab, self.st.day) = (Tab::Stash, self.st.today());
                    if let (m, Some(r)) = (self.screens[n].m.id, self.screens[n].island(Island::Pill)) {
                        self.open_soft(What::Home, m, r);
                    }
                }
                self.cancel(Tick::Unhover);
            }
            None => {
                self.point(n, None);
                self.dropping = false;
                self.after(Tick::Unhover, 350)
            }
        }
    }
    fn goal(&self, n: usize, x: f32, y: f32, load: Load) -> Option<Goal> {
        let (slot, place) = self.screens[n].hit(&self.st, x, y)?;
        let files = matches!(load, Load::Files | Load::Programs);
        let on = place.and_then(|p| self.screens[n].spot(slot, p)).map(|s| &s.0.act);
        if files && matches!(on, Some(Act::Url(to)) if to == crate::views::bar::BIN) {
            return Some(Goal::Bin);
        }
        if load == Load::Programs && slot == Slot::Bar(Island::Apps) && !self.st.cfg.bar.locked {
            let s = self.screens[n].surface(slot)?;
            let along = |p: (f32, f32)| self.screens[n].edge.turn(p).0;
            let at = along((x - s.rect.x, y - s.rect.y));
            let mut before = s.page.out.spots.iter().filter(|p| along(p.r.center_point()) < at).filter_map(|p| p.act.app().cloned());
            return Some(Goal::Pin(before.next_back()));
        }
        on?.app().filter(|id| files && apps::opens_files(id)).map(|id| Goal::Open(id.clone()))
    }
    fn recycle(&self, files: Vec<String>) {
        let name = std::path::Path::new(&files[0]).file_name().map_or(files[0].clone(), |n| n.to_string_lossy().into());
        let what = if files.len() == 1 { name } else { plural(files.len() as u64, "item", "items") };
        let link = self.link.clone();
        util::thread("recycle", move || {
            if util::recycle(&files) {
                link.send(Msg::Recycled(what));
            }
        });
    }
    pub fn dropped(&mut self, h: isize, load: Load, at: (i32, i32), files: Vec<String>, pictures: Vec<Vec<u8>>, text: Option<String>) {
        use smooth_core::stash::StashKind;
        let goal = self.index(h).and_then(|n| {
            let (x, y) = self.screens[n].desktop_point(at.0, at.1);
            self.goal(n, x, y, load)
        });
        self.dragged(h, load, None);
        match goal.filter(|_| !files.is_empty()) {
            Some(Goal::Bin) => return self.recycle(files),
            Some(Goal::Open(id)) => return self.open_files(id, files),
            Some(Goal::Pin(after)) => {
                let link = self.link.clone();
                util::thread("shortcuts", move || link.send(Msg::Dropped(files.iter().map(|f| apps::shortcut(f)).collect(), after)));
                return self.later(Tick::Unhover, 350);
            }
            None => {}
        }
        if !files.is_empty() {
            self.keep(StashKind::Files(files));
        } else if !pictures.is_empty() {
            crate::jobs::bring(&self.link, pictures, text);
        } else if let Some(t) = text.filter(|t| !t.trim().is_empty()) {
            self.keep(StashKind::Text(t));
        }
        self.later(Tick::Unhover, 1200);
    }
    /// Asked for by a screen reader.
    pub fn asked(&mut self, h: isize, id: usize, what: Ask) {
        let Some((slot, place)) = crate::uia::decode(id) else { return };
        if !self.modal_allows(slot) {
            return;
        }
        let Some(n) = self.index(h) else { return };
        let Some((s, r)) = self.screens[n].spot(slot, place).map(|(s, r)| (s.clone(), r)) else { return };
        match (what, &s.act) {
            (Ask::Focus, _) => self.focus_on(n, slot, place),
            (Ask::Value(v), Act::Slide(x)) => {
                self.slide_to(x, v);
                self.slide_end(x);
            }
            (Ask::Text(t), Act::Field(f)) => {
                self.set_field(Some(*f));
                self.st.drafts.insert(*f, TextBox::new(&t));
                self.dirty |= topic::EDIT;
                self.edited(*f);
            }
            _ => {
                let (x, y) = self.below(slot, r);
                self.act(s.act, At { monitor: self.screens[n].m.id, slot, from: r, x, y })
            }
        }
    }

    /// Beside the pointer, far enough for its shadow not to change the colour being picked.
    pub fn cursor_tip(&mut self, text: String, x: i32, y: i32) {
        let id = util::monitor_at(x, y);
        let Some(s) = self.screens.iter().find(|s| s.m.id == id) else { return };
        let (ux, uy) = s.point(x - s.m.x, y - s.m.y);
        let from = if s.edge.upright() {
            // It goes to the side anyway, away from the bar.
            let p = s.seat(rect(ux, uy, 0.0, 0.0));
            s.edge.place((s.ctx.w, s.ctx.h), Seat { off: p.off + if p.off + 180.0 > s.ctx.w { -170.0 } else { 31.0 }, ..p })
        } else {
            let side = if ux + 180.0 > s.ctx.w { -90.0 } else { 90.0 };
            rect(ux + side - 20.0, uy + 10.0, 40.0, 20.0)
        };
        self.shown.picker = Some(Panel { what: What::Tip(text), monitor: id, from });
        self.dirty |= topic::VIEW;
    }
}

/// What moving the pointer means for the window that is shown whole.
#[derive(Debug, PartialEq)]
enum Peek {
    Wait,
    Switch,
    Keep,
    Gap,
    End,
}

fn peek_change(current: Option<isize>, target: Option<isize>, inside: bool) -> Peek {
    match (current, target, inside) {
        (None, Some(_), _) => Peek::Wait,
        (Some(_), None, true) => Peek::Gap,
        (Some(_), None, false) => Peek::End,
        (Some(a), Some(b), _) if a != b => Peek::Switch,
        _ => Peek::Keep,
    }
}

fn turned(k: VIRTUAL_KEY) -> VIRTUAL_KEY {
    match k {
        VK_LEFT => VK_RIGHT,
        VK_RIGHT => VK_LEFT,
        k => k,
    }
}
fn at_end(t: &TextBox) -> bool {
    t.anchor == t.caret && t.caret == t.len()
}

/// Fields whose results update live as the user types, including during IME composition.
fn live_field(f: Field) -> bool {
    matches!(f, Field::Search | Field::Filter | Field::Clips | Field::Find)
}

/// The result and the button that opens it have the same action, but different roles.
fn opens_result(act: &Act, role: Role, selected: usize) -> bool {
    role == Role::Button && matches!(act, Act::Result(i) if *i == selected)
}

/// A click beside the switcher only closes it, on the bar too.
fn beside(open: Option<&What>, hit: Option<(Slot, Option<Place>)>) -> bool {
    open == Some(&What::Switcher) && !matches!(hit, Some((Slot::Sheet, _)))
}

/// Whether that is in the open panel: beside the bar, or in the island `own` that has grown into it.
fn inside(slot: Slot, own: Option<Island>) -> bool {
    slot == Slot::Pop || matches!(slot, Slot::Bar(i) if own == Some(i))
}

/// The window a button is about.
fn window_of(act: &Act) -> Option<isize> {
    match act {
        Act::Window(h) | Act::CloseWindow(h) => Some(*h),
        _ => None,
    }
}

fn first_tray<'a>(mut spots: impl Iterator<Item = (Place, &'a Act)>) -> Option<Place> {
    spots.find_map(|(p, a)| matches!(a, Act::Tray(_)).then_some(p))
}

/// What a key for a panel does.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Answer {
    Open,
    Close,
    /// What is open is on another screen than the pointer.
    Move,
}
/// `open`: the panel that is open and its screen. `any`: the key closes every panel, not only its own.
fn answer(open: Option<(&What, isize)>, key: &What, here: isize, any: bool) -> Answer {
    match open {
        Some((w, _)) if !any && w != key => Answer::Open,
        Some((_, screen)) if screen == here => Answer::Close,
        Some(_) => Answer::Move,
        None => Answer::Open,
    }
}

/// Whether a click is meant for the button that opened the panel, which may have grown over it: at once whatever is there now,
/// later only where there is nothing to click.
fn clicked_again(from: (i32, i32), at: (i32, i32), since: Duration, empty: bool) -> bool {
    !pointer_moved(&mut Some(from), at) && (empty || since < Duration::from_millis(500))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_button_in_what_opened_by_pointing_leaves_it_open() {
        let look = smooth_platform::util::SystemLook { dark: true, transparency: true, animations: true, h24: true, language: "en", accent: None };
        let mut st = State::new(Default::default(), look);
        let own = |st: &State| crate::overlay::grows_from(st, &What::Shot);
        assert!(inside(Slot::Bar(Island::Pill), own(&st)), "the card has grown out of the pill");
        assert!(!inside(Slot::Bar(Island::Status), own(&st)));
        st.cfg.bar.floating_panels = true;
        assert!(inside(Slot::Pop, own(&st)) && !inside(Slot::Bar(Island::Pill), own(&st)), "it is beside the pill");
    }

    #[test]
    fn a_whole_window_shows_after_a_rest_and_changes_at_once() {
        assert_eq!(peek_change(None, Some(1), true), Peek::Wait);
        assert_eq!(peek_change(Some(1), Some(1), true), Peek::Keep);
        assert_eq!(peek_change(Some(1), None, true), Peek::Gap);
        assert_eq!(peek_change(Some(1), Some(2), true), Peek::Switch);
        assert_eq!(peek_change(Some(2), None, false), Peek::End);
        assert_eq!(peek_change(None, None, true), Peek::Keep);
        assert_eq!(peek_change(None, None, false), Peek::Keep);
    }
    #[test]
    fn right_enters_the_selected_results_actions_only_after_editing() {
        let mut t = TextBox::new("докер");
        assert!(at_end(&t));
        t.go(Move::Left, false);
        assert!(!at_end(&t));
        t.go(Move::End, true);
        assert!(!at_end(&t));
        assert!(!opens_result(&Act::Result(1), Role::Radio(true), 1));
        assert!(!opens_result(&Act::Result(0), Role::Button, 1));
        assert!(opens_result(&Act::Result(1), Role::Button, 1));
    }

    #[test]
    fn a_second_click_closes_what_has_grown_over_the_button() {
        let (at, soon, later) = ((500, 300), Duration::from_millis(200), Duration::from_secs(3));
        assert!(clicked_again(at, (502, 299), soon, false) && clicked_again(at, at, later, true));
        assert!(!clicked_again(at, at, later, false), "by now it is meant for what is there");
        assert!(!clicked_again(at, (540, 300), soon, true));
    }

    #[test]
    fn a_dragged_file_brings_one_window_forward_or_offers_all() {
        let look = util::SystemLook { dark: true, transparency: true, animations: true, h24: true, language: "en", accent: None };
        let mut st = State::new(Default::default(), look);
        (st.main, st.bars) = (1, vec![1, 2]);
        let (bar, app) = (Slot::Bar(Island::Apps), Act::App("a".into()));
        assert_eq!(reach(&st, 1, bar, &app), None, "nothing is started");
        for hwnd in [1, 2] {
            st.owner.insert(hwnd, "a".into());
            st.wins.push(wins::Win { hwnd, title: String::new(), aumid: String::new(), exe: String::new(), pid: 1, minimized: false, monitor: hwnd });
        }
        assert_eq!(reach(&st, 1, bar, &app), Some(Reach::Panel(What::Windows("a".into()))));
        assert_eq!(reach(&st, 1, Slot::Pop, &Act::Window(2)), Some(Reach::Window(2)));
        assert_eq!(reach(&st, 1, Slot::Pop, &Act::CloseWindow(2)), None);
        st.cfg.bar.apps_on = smooth_core::config::AppsOn::Own;
        assert_eq!(reach(&st, 1, bar, &app), Some(Reach::Window(1)));
        // Those without room on the bar come out, and the desktop.
        let more = What::Widget(Island::Apps);
        assert_eq!(reach(&st, 1, bar, &Act::Toggle(more.clone())), Some(Reach::Panel(more)));
        assert_eq!(reach(&st, 1, Slot::Pop, &app), Some(Reach::Window(1)));
        assert_eq!(reach(&st, 1, Slot::Bar(Island::Status), &Act::ShowDesktop), Some(Reach::Desktop));
    }

    #[test]
    fn win_b_skips_controls_and_hidden_icons() {
        let controls = [(Place::Chrome(0), &Act::Wifi(true))];
        assert_eq!(first_tray(controls.into_iter()), None);
        let icons = [(Place::Chrome(1), &Act::Tray(3)), (Place::Chrome(2), &Act::Tray(6))];
        assert_eq!(first_tray(controls.into_iter().chain(icons)), Some(Place::Chrome(1)));
    }

    #[test]
    fn a_key_opens_its_panel_where_the_pointer_is() {
        let (start, home, clips) = (What::Start, What::Home, What::Clips);
        assert_eq!(answer(None, &start, 1, true), Answer::Open);
        assert_eq!(answer(Some((&start, 1)), &start, 1, true), Answer::Close);
        assert_eq!(answer(Some((&start, 1)), &start, 2, true), Answer::Move);
        // The Windows key closes whatever is open, but only on its own screen.
        assert_eq!(answer(Some((&home, 1)), &start, 1, true), Answer::Close);
        assert_eq!(answer(Some((&home, 1)), &start, 2, true), Answer::Move);
        assert_eq!(answer(Some((&start, 1)), &clips, 1, false), Answer::Open);
        assert_eq!(answer(Some((&clips, 1)), &clips, 2, false), Answer::Move);
    }

    #[test]
    fn a_click_beside_the_switcher_closes_it() {
        let switcher = Some(&What::Switcher);
        assert!(beside(switcher, None) && beside(switcher, Some((Slot::Bar(Island::Apps), Some(Place::Chrome(0))))));
        assert!(!beside(switcher, Some((Slot::Sheet, None))), "between two windows of the list");
        assert!(!beside(None, None) && !beside(Some(&What::Start), None));
    }
    #[test]
    fn switcher_ignores_still_cursor_until_it_moves() {
        let mut origin = Some((500, 300));
        assert!(!pointer_moved(&mut origin, (500, 300)));
        assert!(!pointer_moved(&mut origin, (504, 297)));
        assert_eq!(origin, Some((500, 300)));
        assert!(pointer_moved(&mut origin, (505, 300)));
        assert_eq!(origin, None);
        assert!(pointer_moved(&mut origin, (500, 300)));
    }
}
