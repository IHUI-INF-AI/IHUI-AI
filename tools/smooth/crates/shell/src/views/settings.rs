//! Settings. Each page is a list of rows; every change applies at once.
use super::bar::{limit, utc};
use super::welcome::mark;
use crate::ask::{Outcome, Who};
use crate::state::*;
use crate::ui::*;
use smooth_core::config::*;
use smooth_core::date::minutes;
use smooth_core::i18n::{capital, english, percent, plural, tr, weekday_alone};
use smooth_core::release::Version;
use smooth_core::search::mentions;
use smooth_core::stash::Stash;
use smooth_core::tasks::Aside;
use smooth_core::usage::seats;
use smooth_core::{rect, Rect};
use std::rc::Rc;

pub const W: f32 = 880.0;
pub const H: f32 = 620.0;
const NAV: f32 = 216.0;
const ROW_PAD: f32 = 16.0;
const ROW_RADIUS: f32 = 14.0;

fn page(p: Page) -> (char, &'static str) {
    match p {
        Page::General => (g::SETTINGS, tr("General")),
        Page::Look => (g::BRUSH, tr("Appearance")),
        Page::Bar => (g::BAR, tr("Bar")),
        Page::Islands => (g::ISLANDS, tr("Islands")),
        Page::Apps => (g::APPS, tr("Apps and windows")),
        Page::Home => (g::HOME, tr("Home panel")),
        Page::Quick => (g::SLIDERS, tr("Quick settings")),
        Page::Search => (g::SEARCH, tr("Start and search")),
        Page::Alerts => (g::BELL, tr("Notifications")),
        Page::Keys => (g::KEYBOARD, tr("Shortcuts")),
        Page::Ai => (g::BOLT, tr("AI limits")),
        Page::Feeds => (g::GLOBE, tr("Weather and accounts")),
        Page::Privacy => (g::SHIELD, tr("Privacy")),
        Page::About => (g::INFO, tr("About")),
    }
}

pub fn draw(ui: &mut Ui, p: Page) {
    let c = ui.c;
    let mut a = ui.p.area();
    let mut nav = a.cut_left(NAV).inset(12.0, 14.0);
    let mut top = nav.cut_top(46.0);
    top.cut_left(8.0);
    mark(ui, top.cut_left(22.0).center(20.0, 20.0));
    top.cut_left(10.0);
    ui.text(smooth_core::APP, top, 15.0, 600, c.text);
    nav.cut_top(4.0);
    ui.field(nav.cut_top(34.0), Field::Find, tr("Find a setting"), Some(g::SEARCH), 13.0);
    nav.cut_top(8.0);
    let step = (nav.h / Page::ALL.len() as f32).min(38.0);
    let finding = finding(ui.st);
    for x in Page::ALL {
        let r = nav.cut_top(step).inset(0.0, 1.0);
        let on = x == p && !finding;
        let (gl, name) = page(x);
        if on {
            ui.out.ring = Some((r, 12.0));
        }
        ui.spot(r, name, 12.0, Act::Open(What::Settings(x))).role = Role::Radio(on);
        let mut q = r.inset(11.0, 0.0);
        ui.p.icon(gl, q.cut_left(18.0), 15.0, if on { c.accent } else { c.dim });
        q.cut_left(11.0);
        ui.text(name, q, 13.0, if on { 600 } else { 400 }, c.text);
        if x == Page::About && ui.st.update.newer().is_some() {
            ui.p.circle(r.right() - 14.0, r.cy(), 3.5, c.accent);
        }
    }
    ui.p.fill(rect(a.x, a.y + 16.0, 1.0, a.h - 32.0), 0.0, c.line);
    let mut a = a.inset(26.0, 16.0);
    let mut head = a.cut_top(42.0);
    ui.icon_button(head.cut_right(34.0).center(32.0, 32.0), g::CLOSE, tr("Close"), Act::Close);
    ui.text(if finding { tr("Find a setting") } else { page(p).1 }, head, 20.0, 600, c.text);
    a.cut_top(8.0);
    // Measure the page by laying it out without painting.
    let h = 1e5 - fill(ui, rect(0.0, 0.0, a.w, 1e5), true, p);
    if finding && h == 0.0 {
        ui.center(tr("Nothing found"), a.center(a.w, 60.0), 13.5, 400, c.dim);
    }
    ui.out.body = Some((a, h + 12.0));
}

pub fn body(ui: &mut Ui, p: Page) {
    let a = ui.p.area();
    fill(ui, a, false, p);
}

/// Whether something is looked for, instead of a page being shown.
pub fn finding(st: &State) -> bool {
    !st.query(Field::Find).trim().is_empty()
}
/// The rows of a page, or those of all pages that have to do with what is looked for. Returns the height that is left.
fn fill(ui: &mut Ui, a: Rect, dry: bool, p: Page) -> f32 {
    let mut l = List { ui, a, dry, warn: false, lost: None, find: None };
    if !finding(l.ui.st) {
        rows(&mut l, p);
        return l.a.h;
    }
    for p in Page::ALL {
        l.find = Some(Find { page: Some(p), section: "" });
        rows(&mut l, p);
    }
    l.a.h
}

struct List<'u, 'a, 'p> {
    ui: &'u mut Ui<'a, 'p>,
    a: Rect,
    dry: bool,
    /// What the next row says below its title is a warning.
    warn: bool,
    /// The islands without room on the screen the settings are on, once somebody has asked.
    lost: Option<Vec<Island>>,
    /// Set while only the rows are wanted that have to do with what is looked for.
    find: Option<Find>,
}
struct Find {
    /// Whose name goes above the next row; none once it stands there.
    page: Option<Page>,
    section: &'static str,
}

type Pick<'x> = (&'x str, bool, Change);

impl List<'_, '_, '_> {
    fn section(&mut self, s: &'static str) {
        if let Some(f) = &mut self.find {
            f.section = s;
            return;
        }
        self.a.cut_top(8.0);
        let r = self.a.cut_top(28.0);
        if !self.dry {
            self.ui.text(s, r.inset(4.0, 0.0), 12.5, 600, self.ui.c.dim);
        }
    }
    /// Whether this row has to do with what is looked for. Above the first one of a page goes the name of the page.
    fn wanted(&mut self, title: &str, sub: &str) -> bool {
        let Some(f) = &mut self.find else { return true };
        // Those who read about a setting in English find it in every language.
        let texts = [title, sub, f.section].map(|t| [t, english(t).unwrap_or("")]).concat();
        let q = self.ui.st.query(Field::Find);
        if !mentions(&q, &texts) {
            return false;
        }
        if let Some(p) = f.page.take() {
            self.a.cut_top(8.0);
            let r = self.a.cut_top(28.0);
            if !self.dry {
                let (name, c) = (page(p).1, self.ui.c);
                let w = self.ui.p.measure(name, 12.5, 600) + 30.0;
                let r = rect(r.x - 4.0, r.y, w, r.h);
                self.ui.spot(r, name, 9.0, Act::Open(What::Settings(p)));
                self.ui.text(name, r.inset(8.0, 0.0), 12.5, 600, c.dim);
                self.ui.p.icon(g::RIGHT, rect(r.right() - 20.0, r.y, 12.0, r.h), 9.0, c.dim);
            }
        }
        true
    }
    /// Inline controls use the padded content area. A switch uses the entire card.
    fn row(&mut self, title: &str, sub: &str, ctl: f32) -> Option<Rect> {
        self.card(title, sub, ctl).map(|r| r.inset(ROW_PAD, 0.0))
    }
    fn card(&mut self, title: &str, sub: &str, ctl: f32) -> Option<Rect> {
        let warn = std::mem::take(&mut self.warn);
        if !self.wanted(title, sub) {
            return None;
        }
        // Away from its page a row says where it belongs. There is a network island and a symbol for the network.
        let sub = self.find.as_ref().filter(|_| sub.is_empty()).map_or(sub, |f| f.section);
        let r = self.a.cut_top(if sub.is_empty() { 50.0 } else { 62.0 }).inset(0.0, 3.0);
        if self.dry {
            return None;
        }
        let c = self.ui.c;
        self.ui.plate(r, ROW_RADIUS, c.card);
        let q = r.inset(ROW_PAD, 0.0);
        let w = q.w - ctl - 14.0;
        if sub.is_empty() {
            self.ui.text(title, rect(q.x, q.y, w, q.h), 13.5, 400, c.text);
        } else {
            self.ui.text(title, rect(q.x, q.y + 9.0, w, 20.0), 13.5, 400, c.text);
            self.ui.text(sub, rect(q.x, q.y + 29.0, w, 18.0), 12.0, 400, if warn { c.warn } else { c.faint });
        }
        Some(r)
    }
    /// What to say about an island on the screen the settings are on: nothing, or that it has no room there.
    fn room(&mut self, i: Island) -> &'static str {
        let ui = &self.ui;
        self.warn = self.lost.get_or_insert_with(|| crate::layout::no_room(ui.st, ui.p.shared(), ui.ctx)).contains(&i);
        if self.warn {
            tr("Not enough room on this screen")
        } else {
            ""
        }
    }
    fn toggle(&mut self, title: &str, sub: &str, on: bool, f: fn(&mut Config)) {
        self.switch(title, sub, on, Act::Set(Rc::new(f)));
    }
    fn switch(&mut self, title: &str, sub: &str, on: bool, act: Act) {
        if let Some(r) = self.card(title, sub, 44.0) {
            self.ui.toggle(r, ROW_PAD, ROW_RADIUS, on, title, act);
        }
    }
    fn pick(&mut self, title: &str, sub: &str, items: &[Pick]) {
        self.choose(title, sub, &items.iter().map(|(l, on, f)| (l.to_string(), *on, Act::Set(f.clone()))).collect::<Vec<_>>());
    }
    fn choose(&mut self, title: &str, sub: &str, items: &[(String, bool, Act)]) {
        let texts = items.iter().map(|i| self.ui.p.measure(&i.0, 12.5, 600) + 26.0);
        let (sum, widest) = texts.fold((0.0, 0.0), |(sum, widest): (f32, f32), w| (sum + w, widest.max(w)));
        // Where equal parts take too much, `segments` shares by need, and the rest is for the words beside it.
        let most = (self.a.w - 2.0 * ROW_PAD) * 0.62;
        let even = widest * items.len() as f32;
        let w = if even <= most { even } else { sum.min(most) };
        let Some(q) = self.row(title, sub, w) else { return };
        let r = rect(q.right() - w, q.cy() - 17.0, w, 34.0);
        let from = self.ui.out.spots.len();
        self.ui.segments(r, items);
        // Whoever cannot see the row hears which one it is.
        self.ui.out.spots[from..].iter_mut().for_each(|s| s.detail = title.into());
    }
    /// A choice among many, which opens as a menu under the pointer.
    fn select(&mut self, title: &str, sub: &str, label: &str, widest: f32, menu: Menu) {
        let w = (widest + 68.0).min((self.a.w - 2.0 * ROW_PAD) * 0.5);
        let Some(q) = self.row(title, sub, w) else { return };
        let r = rect(q.right() - w, q.cy() - 16.0, w, 32.0);
        self.ui.p.icon(g::DOWN, rect(r.right() - 30.0, r.y, 20.0, r.h), 12.0, self.ui.c.dim);
        self.ui.button(r.inset(0.0, 0.0), None, label, Kind::Normal, Act::Open(What::Menu(menu))).detail = title.into();
    }
    /// A slider with the number it stands for.
    fn amount(&mut self, title: &str, label: &str, at: f32, slide: Slide) {
        let Some(q) = self.row(title, "", 250.0) else { return };
        self.ui.slider(rect(q.right() - 198.0, q.cy() - 14.0, 132.0, 28.0), at, None, title, slide);
        let color = self.ui.c.text;
        self.ui.right(label, rect(q.right() - 58.0, q.y, 58.0, q.h), 12.5, 400, color);
    }
    fn button(&mut self, title: &str, sub: &str, label: &str, act: Act) {
        let w = self.ui.p.measure(label, 13.0, 600) + 32.0;
        if let Some(q) = self.row(title, sub, w) {
            self.ui.button(rect(q.right() - w, q.cy() - 16.0, w, 32.0), None, label, Kind::Normal, act).detail =
                [title, sub].iter().filter(|s| !s.is_empty()).map(|s| s.to_string()).collect::<Vec<_>>().join(", ");
        }
    }
    fn field(&mut self, title: &str, sub: &str, f: Field, hint: &str) {
        let w = (self.a.w - 2.0 * ROW_PAD) * 0.36;
        if let Some(q) = self.row(title, sub, w) {
            self.ui.field(rect(q.right() - w, q.cy() - 17.0, w, 34.0), f, hint, None, 13.0);
            if let Some(s) = self.ui.out.spots.last_mut() {
                s.detail = title.into();
            }
        }
    }
    fn note(&mut self, s: &str) {
        if self.find.is_some() {
            return;
        }
        let w = self.a.w - 8.0;
        let h = self.ui.p.shared().measure(s, 12.5, 400, Some(w)).1;
        let r = self.a.cut_top(h + 12.0);
        if !self.dry {
            self.ui.para(s, rect(r.x + 4.0, r.y + 4.0, w, h), 12.5, self.ui.c.dim);
        }
    }
}

macro_rules! picks {
    ($cur:expr, $a:ident . $b:ident; $($label:expr => $val:expr),+ $(,)?) => {
        &[$(($label, $cur == $val, Rc::new(|c: &mut Config| c.$a.$b = $val) as Change)),+]
    };
}

pub fn calendar_name(of: Calendar) -> &'static str {
    match of {
        Calendar::Off => tr("Off"),
        Calendar::Gregorian => tr("Gregorian calendar"),
        Calendar::Persian => tr("Persian calendar"),
        Calendar::Islamic => tr("Islamic calendar"),
        Calendar::Hebrew => tr("Hebrew calendar"),
        Calendar::Chinese => tr("Chinese lunar calendar"),
        Calendar::Vietnamese => tr("Vietnamese lunar calendar"),
        Calendar::Korean => tr("Korean lunar calendar"),
    }
}

/// A way to show the date is called what it looks like today.
pub fn date_name(st: &State, d: DateShows) -> String {
    if d == DateShows::Off {
        tr("Off").into()
    } else {
        st.bar_date(d)
    }
}

/// The ways of the pill to rest, with their names.
pub fn at_rest() -> [(AtRest, &'static str); 6] {
    [
        (AtRest::Greeting, tr("Greeting")),
        (AtRest::Date, tr("Date")),
        (AtRest::Weather, tr("Weather")),
        (AtRest::Words, tr("Your own words")),
        (AtRest::Dot, tr("Only a dot")),
        (AtRest::Nothing, tr("Nothing")),
    ]
}

/// How much of the limits the bar can show.
pub fn details() -> [(Detail, &'static str); 5] {
    [(Detail::Rings, tr("Only rings")), (Detail::Apart, tr("A ring for each account")), (Detail::Numbers, tr("Numbers")), (Detail::Marks, tr("Symbols too")), (Detail::Names, tr("Names too"))]
}

pub fn island_name(i: Island) -> &'static str {
    match i {
        Island::Status => tr("Clock and status"),
        Island::Tray => tr("Tray icons"),
        Island::Desktops => tr("Virtual desktops"),
        Island::Pill => tr("Pill"),
        Island::Apps => tr("Apps"),
        Island::Memory => tr("Memory"),
        Island::Cpu => tr("Processor"),
        Island::Gpu => tr("Graphics card"),
        Island::Disk => tr("Disks"),
        Island::Network => tr("Network"),
        Island::Ai => tr("AI limits"),
        Island::Github => "GitHub",
        Island::ScreenTime => tr("Screen time"),
        Island::Wallpaper => tr("Wallpaper"),
        Island::ShowDesktop => tr("Show desktop"),
    }
}

/// The keys whose settings are on a page.
fn keys_of(p: Page) -> &'static [&'static str] {
    match p {
        Page::General => &[
            "general.language",
            "general.size",
            "general.clock",
            "general.week",
            "general.calendar",
            "general.second_calendar",
            "general.replace_taskbar",
            "games.step_aside",
            "tools.task_manager",
            "tools.file_manager",
            "tools.settings",
        ],
        Page::Look => &[
            "look.theme",
            "look.glass",
            "look.tint",
            "look.shadows",
            "look.corners",
            "look.border",
            "look.accent",
            "look.font",
            "look.animations",
            "look.style",
            "look.speed",
            "look.marquee",
            "look.saving",
            "look.album_colour",
        ],
        Page::Bar => &[
            "bar.edge",
            "bar.all_screens",
            "bar.screens",
            "bar.apps_on",
            "bar.floating_panels",
            "bar.hide",
            "bar.edge_glow",
            "bar.line",
            "bar.on_alert",
            "bar.reserve_space",
            "bar.distance",
            "bar.backing",
            "bar.locked",
            "bar.scrolling",
        ],
        Page::Islands => &[
            "bar.order",
            "bar.left",
            "bar.right",
            "bar.meters",
            "bar.disk",
            "bar.drive",
            "bar.adapter",
            "bar.bits",
            "bar.gpu",
            "bar.card",
            "bar.desktops",
            "bar.tray_arrow",
            "status.seconds",
            "status.date",
            "status.two_lines",
            "status.calendar",
            "status.hidden",
            "status.battery_percent",
            "status.devices",
            "status.keyboard",
            "status.keyboard_pill",
            "pill.at_rest",
            "pill.brightness",
            "pill.changes",
            "pill.music",
            "pill.keys",
            "pill.progress",
            "pill.player",
            "pill.lyrics",
            "home.new_songs",
        ],
        Page::Apps => &[
            "bar.icon_size",
            "bar.magnify",
            "bar.growth",
            "bar.hop",
            "bar.round_icons",
            "bar.recycle_bin",
            "bar.middle_click_closes",
            "bar.several",
            "bar.wheel",
            "bar.marks",
            "bar.recent",
            "bar.titles",
            "bar.labels",
            "bar.jumps",
            "bar.badges",
            "bar.previews",
            "bar.peek",
            "switcher.place",
            "switcher.by_click",
            "switcher.this_screen",
        ],
        Page::Home => &[
            "home.media",
            "home.timer",
            "home.stash",
            "home.todo",
            "home.notifications",
            "home.calendar",
            "home.focus_minutes",
            "home.break_minutes",
            "home.timers",
            "home.remind_minutes",
            "home.ring",
        ],
        Page::Quick => &["quick.tiles", "quick.percent", "quick.all_screens", "quick.chime", "quick.drives"],
        Page::Search => &[
            "search.engine",
            "search.files",
            "search.everything",
            "search.windows_start",
            "search.start_at",
            "search.start_size",
            "search.pinned",
            "search.recent",
            "search.places",
            "search.all_apps",
            "search.apps_as",
            "search.folders",
            "bar.start_button",
        ],
        Page::Alerts => &[
            "alerts.do_not_disturb",
            "alerts.quiet_shared",
            "alerts.in_pill",
            "alerts.card",
            "alerts.only_ours",
            "alerts.flashing",
            "alerts.screen",
            "alerts.codes",
            "alerts.over_full",
            "alerts.seconds",
            "alerts.agents",
            "alerts.copilot",
            "alerts.opencode",
            "alerts.shots",
            "alerts.downloads",
        ],
        Page::Keys => &["general.win_key", "general.alt_tab", "general.media_keys", "general.clips_key", "general.search_key", "switcher.same_app"],
        Page::Ai => &["ai.t3", "ai.claude", "ai.codex", "ai.ask_claude", "ai.ask_codex", "ai.orca", "ai.number", "ai.both", "ai.count", "ai.detail", "ai.grouped", "ai.warn"],
        Page::Feeds => &["weather.units", "weather.air"],
        Page::Privacy => &["feeds.clipboard", "feeds.skip_secrets", "feeds.forget_days", "feeds.remember"],
        Page::About => &["general.updates"],
    }
}
/// What starts over with a page and what that is called. With About it is everything that is on a page.
pub fn reset(p: Page) -> (&'static str, Vec<&'static str>) {
    match p {
        Page::About => (tr("Reset all settings"), Page::ALL.into_iter().flat_map(keys_of).copied().collect()),
        p => (tr("Reset this page"), keys_of(p).into()),
    }
}

fn rows(l: &mut List, p: Page) {
    page_rows(l, p);
    let (what, keys) = reset(p);
    let cfg = &l.ui.st.cfg;
    // While something is looked for this is done for every page, and then only what is found is worth the time.
    if l.find.is_some() || cfg.reset(&keys) != *cfg {
        l.a.cut_top(8.0);
        l.button(what, tr("What you pinned, hid or named stays"), tr("Reset"), Act::Open(What::Menu(Menu::Reset(p))));
    }
}
fn page_rows(l: &mut List, p: Page) {
    match p {
        Page::General => general(l),
        Page::Look => look(l),
        Page::Bar => bar(l),
        Page::Islands => islands(l),
        Page::Apps => apps(l),
        Page::Home => home(l),
        Page::Quick => quick(l),
        Page::Search => search(l),
        Page::Alerts => alerts(l),
        Page::Keys => keys(l),
        Page::Ai => ai(l),
        Page::Feeds => feeds(l),
        Page::Privacy => privacy(l),
        Page::About => about(l),
    }
}

fn general(l: &mut List) {
    let st = l.ui.st;
    let cfg = &st.cfg;
    l.section(tr("Basics"));
    let all = smooth_core::i18n::locales();
    let label = smooth_core::i18n::find(&cfg.general.language).map_or(tr("Auto"), |l| l.name());
    let widest = all.iter().map(|l| l.name()).chain([tr("Auto")]).map(|n| l.ui.p.measure(n, 13.0, 600)).fold(0.0, f32::max);
    l.select(tr("Language"), "", label, widest, Menu::Language);
    l.field(tr("What to call you"), "", Field::Name, st.user.split(' ').next().unwrap_or(""));
    let size = st.size.unwrap_or(cfg.general.size);
    l.amount(tr("Size"), &format!("{size}%"), (size - General::SIZE_MIN) / (General::SIZE_MAX - General::SIZE_MIN), Slide::Size);
    l.pick(tr("Clock"), "", picks!(cfg.general.clock, general.clock; tr("Automatic") => Clock::Auto, tr("24 h") => Clock::H24, tr("12 h") => Clock::H12));
    let [monday, saturday, sunday] = [0, 5, 6].map(|w| capital(weekday_alone(w)));
    l.pick(tr("First day of the week"), "", picks!(cfg.general.week, general.week; tr("Automatic") => Week::Auto, &monday => Week::Monday, &saturday => Week::Saturday, &sunday => Week::Sunday));
    let widest = Calendar::ALL.iter().map(|of| l.ui.p.measure(calendar_name(*of), 13.0, 600)).fold(0.0, f32::max);
    l.select(tr("Calendar"), "", calendar_name(cfg.general.calendar), widest, Menu::Calendar);
    // The one in use already is no second one.
    let second = Some(cfg.general.second_calendar).filter(|of| *of != cfg.general.calendar).unwrap_or(Calendar::Off);
    l.select(tr("Second calendar"), tr("Such as lunar days, below those of the month"), calendar_name(second), widest, Menu::SecondCalendar);
    l.section("Windows");
    if !st.installed {
        l.button(tr("Install Smooth"), tr("Copies it to your programs and adds it to Start and to Installed apps"), tr("Install"), Act::Install);
    }
    l.switch(tr("Start with Windows"), "", st.autostart, Act::Autostart(!st.autostart));
    l.toggle(tr("Replace the taskbar"), tr("The Windows taskbar hides while this runs"), cfg.general.replace_taskbar, |c| c.general.replace_taskbar ^= true);
    l.toggle(tr("Step aside for games"), tr("Hides the bar in full-screen games. Win and Alt+Tab follow your shortcut settings"), cfg.games.step_aside, |c| c.games.step_aside ^= true);
    stand_ins(l);
}

/// The three programs of Windows another one can take the place of.
fn stand_ins(l: &mut List) {
    l.section(tr("Programs"));
    for (t, title) in [(Tool::TaskManager, tr("Task Manager")), (Tool::Files, tr("File manager")), (Tool::Settings, tr("Windows settings"))] {
        match l.ui.st.cfg.tools.chosen(t) {
            Some(p) => l.button(title, p, tr("Reset"), Act::Set(Rc::new(move |c| c.tools.slot(t).clear()))),
            None => l.button(title, tr("The one that comes with Windows"), tr("Choose"), Act::ChooseTool(t)),
        }
    }
}

fn look(l: &mut List) {
    let st = l.ui.st;
    let cfg = &st.cfg;
    l.section(tr("Glass"));
    // What would change nothing is not there, and the reason is.
    let own = st.contrast.is_none();
    if !own {
        l.note(tr("A contrast theme is switched on in Windows, so its colours are used here too."));
    } else {
        l.pick(tr("Theme"), "", picks!(cfg.look.theme, look.theme; tr("Dark") => Theme::Dark, tr("Light") => Theme::Light, tr("Like Windows") => Theme::Auto));
        if st.look.transparency {
            l.pick(
                tr("Background"),
                tr("Live blurs what is behind; wallpaper costs less"),
                picks!(cfg.look.glass, look.glass; tr("Live") => Glass::Live, tr("Wallpaper") => Glass::Wallpaper, tr("Solid") => Glass::Solid),
            );
            if cfg.look.glass == Glass::Live && st.saving() {
                l.note(tr("Power is being saved, so the glass is made from the wallpaper for now."));
            }
        } else {
            l.note(tr("Transparency effects are switched off in Windows, so the glass is solid."));
        }
        if let Some(q) = l.row(tr("Tint"), tr("How strongly the glass is coloured"), 230.0) {
            let r = rect(q.right() - 220.0, q.cy() - 15.0, 220.0, 30.0);
            l.ui.slider(r, (cfg.look.tint - 0.3) / 0.65, None, tr("Tint"), Slide::Tint);
        }
        l.amount(tr("Shadows"), &percent(cfg.look.shadows), cfg.look.shadows / 100.0, Slide::Shadows);
    }
    l.amount(tr("Round corners"), &percent(cfg.look.corners), cfg.look.corners / 100.0, Slide::Corners);
    if own {
        l.pick(tr("Border"), "", picks!(cfg.look.border, look.border; tr("Off") => Border::Off, tr("Normal") => Border::Normal, tr("Clearer") => Border::Clear));
    }
    l.pick(
        tr("Save power"),
        tr("Calmer, with the wallpaper as glass"),
        picks!(cfg.look.saving, look.saving; tr("Like Windows") => Saving::Windows, tr("Always") => Saving::Always, tr("Never") => Saving::Never),
    );
    if own {
        accent(l);
        l.toggle(tr("Colour from the album cover"), "", cfg.look.album_colour, |c| c.look.album_colour ^= true);
    }
    let font = Some(cfg.look.font.as_str()).filter(|f| !f.is_empty()).unwrap_or(tr("Like Windows"));
    let wide = l.ui.p.measure(font, 13.0, 600).max(100.0);
    l.select(tr("Typeface"), "", font, wide, Menu::Fonts);
    l.section(tr("Motion"));
    l.pick(tr("Animations"), "", picks!(cfg.look.animations, look.animations; tr("Like Windows") => Animations::Windows, tr("On") => Animations::On, tr("Off") => Animations::Off));
    if !st.moves() {
        if cfg.look.animations == Animations::Windows {
            l.note(tr("Animation effects are switched off in Windows, so everything appears at once here too."));
        }
        return;
    }
    l.pick(tr("Character"), "", picks!(cfg.look.style, look.style; tr("Springy") => MotionStyle::Springy, tr("Calm") => MotionStyle::Calm));
    l.pick(tr("Speed"), "", picks!(cfg.look.speed, look.speed; tr("Relaxed") => MotionSpeed::Relaxed, tr("Normal") => MotionSpeed::Normal, tr("Snappy") => MotionSpeed::Snappy));
    l.toggle(tr("Scroll long titles"), "", cfg.look.marquee, |c| c.look.marquee ^= true);
}

/// The choice of the screen that the rest of the page is about, if it is one alone. What is looked for is found among the
/// settings for all of them.
fn only(l: &mut List) -> Option<String> {
    let st = l.ui.st;
    if st.choice().is_empty() {
        return None;
    }
    let widest = st.choice().iter().map(|d| d.name.as_str()).chain([tr("All screens")]).map(|n| l.ui.p.measure(n, 13.0, 600)).fold(0.0, f32::max);
    l.select(tr("Settings for"), "", st.only().map_or(tr("All screens"), |d| &d.name), widest, Menu::Screens);
    st.only().filter(|_| l.find.is_none()).map(|d| d.key.clone())
}
/// Whether that screen has a bar. Returns what it is now.
fn has_bar(l: &mut List, key: &str) -> bool {
    let st = l.ui.st;
    let all: Vec<String> = st.displays.iter().map(|d| d.key.clone()).collect();
    let bars = st.cfg.bar.bars(&all.iter().map(|k| k.as_str()).collect::<Vec<_>>());
    let on = bars.iter().any(|n| all[*n] == key);
    let screen = key.to_owned();
    let toggle = Act::Set(Rc::new(move |c| c.bar.toggle_screen(&screen, &all.iter().map(|k| k.as_str()).collect::<Vec<_>>())));
    l.switch(tr("Bar on this screen"), if on && bars.len() == 1 { tr("One screen always keeps its bar") } else { "" }, on, toggle);
    on
}
fn hiding(l: &mut List, now: Hide, set: impl Fn(Hide) -> Change) {
    let items = [(tr("Never"), Hide::Never), (tr("When in the way"), Hide::Covered), (tr("Always"), Hide::Always)];
    l.pick(tr("Hide by itself"), tr("Touch the screen edge to bring it back"), &items.map(|(name, h)| (name, now == h, set(h))));
}
fn hiding_note(l: &mut List, now: Hide) {
    match now {
        Hide::Never => {}
        Hide::Covered => l.note(tr("The bar leaves while a window reaches it. The pill still comes out for notifications, codes and the volume.")),
        Hide::Always => l.note(tr("The pill still comes out for notifications, codes and the volume.")),
    }
}

fn bar(l: &mut List) {
    let st = l.ui.st;
    let cfg = &st.cfg;
    if let Some(key) = only(l) {
        if has_bar(l, &key) {
            let (now, all) = (cfg.bar.hide_on(&key), cfg.bar.hide);
            // What is like on the other screens goes on following them.
            hiding(l, now, |h| {
                let key = key.clone();
                Rc::new(move |c: &mut Config| c.bar.on_screen(&key, |s| s.hide = (h != all).then_some(h)))
            });
            hiding_note(l, now);
        }
        return;
    }
    l.section(tr("Position"));
    l.pick(tr("Place on the screen"), "", picks!(cfg.bar.edge, bar.edge; tr("Bottom") => Edge::Bottom, tr("Top") => Edge::Top, tr("Left") => Edge::Left, tr("Right") => Edge::Right));
    l.amount(tr("Distance from the edge"), &format!("{} px", cfg.bar.distance as u32), cfg.bar.distance / Bar::DISTANCE_MAX, Slide::Distance);
    l.toggle(tr("On every screen"), "", cfg.bar.all_screens, |c| c.bar.all_screens ^= true);
    if cfg.bar.all_screens {
        l.pick(
            tr("Open apps"),
            tr("On the bar of each screen"),
            picks!(cfg.bar.apps_on, bar.apps_on; tr("Every app") => AppsOn::Everywhere, tr("All on main") => AppsOn::MainAndOwn, tr("Only its own") => AppsOn::Own),
        );
    }
    hiding(l, cfg.bar.hide, |h| Rc::new(move |c: &mut Config| c.bar.hide = h));
    if cfg.bar.hide == Hide::Never {
        let ends = if cfg.bar.edge.upright() { tr("Maximised windows end beside it") } else { tr("Maximised windows end above it") };
        l.toggle(tr("Keep space for the bar"), ends, cfg.bar.reserve_space, |c| c.bar.reserve_space ^= true);
    }
    hiding_note(l, cfg.bar.hide);
    if cfg.bar.hide != Hide::Never || st.choice().iter().any(|d| cfg.bar.hide_on(&d.key) != Hide::Never) {
        l.toggle(tr("Glow at the screen edge"), "", cfg.bar.edge_glow, |c| c.bar.edge_glow ^= true);
        l.toggle(tr("Thin line while hidden"), tr("Shows where the bar comes out, and turns amber when a program wants you"), cfg.bar.line, |c| c.bar.line ^= true);
        l.toggle(tr("Come out when a program wants you"), tr("And stay until you have looked at it"), cfg.bar.on_alert, |c| c.bar.on_alert ^= true);
    }
    l.section(tr("Layout"));
    let layout = |to: Layout| -> Change { Rc::new(move |c: &mut Config| c.bar.arrange(to)) };
    let now = cfg.bar.layout();
    l.pick(tr("Islands"), "", &[(tr("Middle"), Layout::Middle), (tr("As in Windows"), Layout::Windows)].map(|(name, to)| (name, now == Some(to), layout(to))));
    l.pick(
        tr("Background behind the bar"),
        tr("One strip of glass from side to side"),
        picks!(cfg.bar.backing, bar.backing; tr("Off") => Backing::Off, tr("When maximised") => Backing::Filled, tr("Always") => Backing::Always),
    );
    l.toggle(tr("Lock the layout"), tr("Islands and apps stay where they are"), cfg.bar.locked, |c| c.bar.locked ^= true);
    l.button(tr("Reset the layout"), tr("The islands you see at the start come back to their places"), tr("Reset"), Act::Set(Rc::new(|c| c.bar.reset_layout())));
    if !cfg.bar.edge.upright() {
        l.toggle(tr("Floating panels"), tr("Open panels without moving the icons on the bar"), cfg.bar.floating_panels, |c| c.bar.floating_panels ^= true);
    }
    l.pick(tr("Mouse wheel over the bar"), "", picks!(cfg.bar.scrolling, bar.scrolling; tr("Volume") => Scrolling::Volume, tr("Switch desktops") => Scrolling::Desktops));
}

fn islands(l: &mut List) {
    let st = l.ui.st;
    let cfg = &st.cfg;
    if let Some(key) = only(l) {
        if !has_bar(l, &key) {
            return;
        }
        l.section(tr("On the bar of this screen"));
        for i in cfg.bar.islands().filter(|i| *i != Island::Pill && (*i != Island::Tray || cfg.bar.has_tray())) {
            let (on, key) = (cfg.bar.is_on(i, &key), key.clone());
            let act = Act::Set(Rc::new(move |c: &mut Config| {
                c.bar.on_screen(&key, |s| {
                    s.without.retain(|x| *x != i);
                    s.without.extend(on.then_some(i));
                })
            }));
            let here = st.only().is_some_and(|d| d.monitor == l.ui.ctx.monitor);
            let sub = if here { l.room(i) } else { "" };
            l.switch(island_name(i), sub, on, act);
        }
        return;
    }
    l.section(tr("On the bar"));
    if !cfg.bar.locked {
        l.note(tr("Drag islands along the bar to arrange them."));
    }
    let ends = match cfg.bar.edge.upright() {
        true => [tr("Top"), tr("Bottom")],
        // Where one reads from right to left, the first group is on the right.
        false if st.rtl => [tr("Right"), tr("Left")],
        false => [tr("Left"), tr("Right")],
    };
    for i in Island::ALL.iter().copied() {
        let now = cfg.bar.zone(i);
        let places = [(tr("Off"), None), (ends[0], Some(Zone::Left)), (tr("Middle"), Some(Zone::Middle)), (ends[1], Some(Zone::Right))];
        // The tray is there as soon as something is pinned to it.
        let places = places.iter().filter(|p| p.1.is_some() || !i.fixed() && i != Island::Tray);
        let places: Vec<_> = places
            .map(|(name, z)| {
                (*name, now == *z, {
                    let z = *z;
                    Rc::new(move |c: &mut Config| c.bar.put(i, z)) as Change
                })
            })
            .collect();
        match i {
            Island::Tray if !cfg.bar.has_tray() => {}
            _ => {
                let sub = l.room(i);
                l.pick(island_name(i), sub, &places)
            }
        }
        if i == Island::Disk && now.is_some() {
            l.pick(tr("On the disk island"), "", picks!(cfg.bar.disk, bar.disk; tr("Free space") => DiskShows::Free, tr("Activity") => DiskShows::Activity));
            // Known since the island measures them.
            if st.stats.disks.len() > 1 {
                let all = [tr("All together").to_string()].into_iter().chain(st.stats.disks.iter().map(|d| d.name())).collect::<Vec<_>>();
                let widest = all.iter().map(|n| l.ui.p.measure(n, 13.0, 600)).fold(0.0, f32::max);
                let name = match cfg.bar.drives(&st.stats.disks, |d| d.letter) {
                    [d] => d.name(),
                    _ => all[0].clone(),
                };
                l.select(tr("Drive"), "", &name, widest, Menu::Drive);
            }
        }
        if i == Island::Network && now.is_some() {
            // Its name is known from the menu, and before that from measuring it.
            let id = &cfg.bar.adapter;
            let name = match st.adapters.iter().find(|a| a.id == *id) {
                _ if id.is_empty() => tr("Automatic"),
                Some(a) => &a.name,
                None if st.stats.adapter.is_empty() => tr("Not connected"),
                None => &st.stats.adapter,
            };
            let w = l.ui.p.measure(name, 13.0, 600);
            l.select(tr("Network adapter"), "", name, w, Menu::Adapter);
            let bytes = format!("{}{}", tr("MB"), tr("/s"));
            l.pick(tr("Speeds"), "", picks!(cfg.bar.bits, bar.bits; bytes.as_str() => false, tr("Mbps") => true));
        }
        if i == Island::Gpu && now.is_some() {
            let (cards, card) = (st.cards(), cfg.bar.card.as_str());
            if cards.len() > 1 || !card.is_empty() {
                let name = match card {
                    "" => tr("Automatic"),
                    _ if cards.contains(&card) || cards.is_empty() => card,
                    _ => tr("Not connected"),
                };
                let w = l.ui.p.measure(name, 13.0, 600);
                l.select(tr("Card to show"), "", name, w, Menu::Card);
            }
            // One that was chosen may only be asleep.
            l.warn = cfg.bar.gpu == GpuShows::Temperature && card.is_empty() && st.stats.gpus.first().is_some_and(|g| g.celsius.is_none());
            let sub = if l.warn { tr("This card does not tell its temperature") } else { "" };
            l.pick(
                tr("On the graphics card island"),
                sub,
                picks!(cfg.bar.gpu, bar.gpu; tr("Load") => GpuShows::Load, tr("Video memory") => GpuShows::Memory, tr("Temperature") => GpuShows::Temperature),
            );
        }
        if i == Island::Desktops && now.is_some() {
            l.pick(tr("On the desktops island"), "", picks!(cfg.bar.desktops, bar.desktops; tr("Dots") => Desks::Dots, tr("Numbers") => Desks::Numbers));
        }
    }
    // On an upright bar there is only room for the compact form.
    if Island::ALL.iter().any(|i| i.meter() && cfg.bar.zone(*i).is_some()) && !cfg.bar.edge.upright() {
        l.pick(
            tr("Meters"),
            tr("Memory, processor and the like"),
            picks!(cfg.bar.meters, bar.meters; tr("Full") => Meters::Full, tr("Compact") => Meters::Compact, tr("Only the number") => Meters::Number),
        );
    }
    l.button(tr("Tray icons"), "", tr("Choose"), Act::Open(What::Quick(Quick::Tray)));
    l.toggle(tr("An arrow for the other tray icons"), tr("Opens them next to the bar instead of in quick settings"), cfg.bar.tray_arrow, |c| {
        c.bar.tray_arrow ^= true;
        c.bar.place_tray();
    });
    l.section(island_name(Island::Status));
    let symbol = |l: &mut List, name: &str, s: Symbol| {
        let on = cfg.status.shows(s);
        l.switch(name, "", on, Act::Set(Rc::new(move |c| c.status.show(s, !on))));
    };
    let clock = cfg.status.shows(Symbol::Clock);
    symbol(l, tr("Clock"), Symbol::Clock);
    if clock {
        l.toggle(tr("Show seconds"), "", cfg.status.seconds, |c| c.status.seconds ^= true);
    }
    let widest = DateShows::ALL.iter().map(|d| l.ui.p.measure(&date_name(st, *d), 13.0, 600)).fold(0.0, f32::max);
    l.select(tr("Date"), "", &date_name(st, cfg.status.date), widest, Menu::Date);
    if clock && cfg.status.date != DateShows::Off {
        l.toggle(tr("Date below the time"), "", cfg.status.two_lines, |c| c.status.two_lines ^= true);
    }
    l.pick(tr("A click on the clock opens"), "", picks!(cfg.status.calendar, status.calendar; tr("Home") => false, tr("Calendar") => true));
    if cfg.weather.town.is_some() {
        symbol(l, tr("Weather"), Symbol::Weather);
    }
    symbol(l, tr("Network"), Symbol::Network);
    symbol(l, tr("Sound"), Symbol::Sound);
    if st.battery.is_some() {
        symbol(l, tr("Battery"), Symbol::Battery);
        if cfg.status.shows(Symbol::Battery) {
            l.pick(
                tr("Battery percentage"),
                &tr("Low is {} or less").replace("{}", &percent(Status::LOW)),
                picks!(cfg.status.battery_percent, status.battery_percent; tr("Always") => Percentage::Always, tr("When low") => Percentage::Low, tr("Never") => Percentage::Never),
            );
        }
    }
    if st.net.bluetooth.is_some() {
        l.toggle(tr("Batteries of devices"), tr("A small ring for each one that is connected over Bluetooth"), cfg.status.devices, |c| c.status.devices ^= true);
    }
    if !super::bar::opens_quick(st) {
        l.note(tr("Right-click the bar to open the quick settings."));
    }
    symbol(l, tr("Microphone in use"), Symbol::Microphone);
    symbol(l, tr("Camera in use"), Symbol::Camera);
    l.pick(
        tr("Keyboard language"),
        tr("Automatic: when there is more than one"),
        picks!(cfg.status.keyboard, status.keyboard; tr("Automatic") => Shows::Auto, tr("Always") => Shows::Always, tr("Never") => Shows::Never),
    );
    if cfg.status.keyboard != Shows::Never {
        l.toggle(tr("Name it in the pill"), tr("For a moment, when the language changes"), cfg.status.keyboard_pill, |c| c.status.keyboard_pill ^= true);
    }
    pill(l);
}

fn pill(l: &mut List) {
    let st = l.ui.st;
    let cfg = &st.cfg;
    l.section(tr("Pill"));
    let rests = at_rest();
    let widest = rests.iter().map(|r| l.ui.p.measure(r.1, 13.0, 600)).fold(0.0, f32::max);
    let label = rests.iter().find(|r| r.0 == cfg.pill.at_rest).map_or("", |r| r.1);
    let about = if cfg.pill.at_rest == AtRest::Nothing { tr("It comes back for music, timers and notifications") } else { tr("What it shows while nothing is going on") };
    l.select(tr("The pill at rest"), about, label, widest, Menu::AtRest);
    match cfg.pill.at_rest {
        AtRest::Words => l.field(tr("Your own words"), tr("Without any, it greets you"), Field::Words, &super::bar::greeting(st)),
        AtRest::Weather if cfg.weather.town.is_none() => l.button(tr("Town"), tr("Weather comes from Open-Meteo once you choose one"), tr("Choose"), Act::Open(What::Settings(Page::Feeds))),
        _ => {}
    }
    l.toggle(tr("Music"), tr("What plays is listed below, so that you can leave it out"), cfg.pill.music, |c| c.pill.music ^= true);
    if cfg.pill.music {
        let mut all: Vec<&String> = cfg.pill.quiet.iter().chain(st.players.iter().map(|p| &p.app)).collect();
        all.sort();
        all.dedup();
        for app in all {
            let (on, app) = (!cfg.pill.quiet.contains(app), app.clone());
            let title = tr("Music from {}").replace("{}", &super::home::player_name(st, &app));
            l.switch(&title, "", on, Act::Set(Rc::new(move |c| if on { c.pill.quiet.push(app.clone()) } else { c.pill.quiet.retain(|q| *q != app) })));
        }
        l.toggle(tr("Show new songs in the pill"), tr("For a moment, also while it shows something else"), cfg.home.new_songs, |c| c.home.new_songs ^= true);
    }
    if cfg.pill.music {
        l.toggle(tr("Keys for the music"), tr("Previous, pause and next while you point at the pill"), cfg.pill.keys, |c| c.pill.keys ^= true);
        l.toggle(tr("How far the song is"), tr("A thin line at the bottom of the pill"), cfg.pill.progress, |c| c.pill.progress ^= true);
        l.toggle(tr("The player on its own"), tr("A click on the music opens only the player instead of all of Home"), cfg.pill.player, |c| c.pill.player ^= true);
        l.toggle(tr("Lyrics"), tr("Title and artist of what plays go to lrclib.net"), cfg.pill.lyrics, |c| c.pill.lyrics ^= true);
    }
    if st.bright.is_some() {
        l.toggle(tr("Brightness"), tr("The pill shows it instead of the Windows bubble"), cfg.pill.brightness, |c| c.pill.brightness ^= true);
    }
    l.toggle(tr("Small changes"), tr("Caps Lock, Num Lock and another sound output show for a moment"), cfg.pill.changes, |c| c.pill.changes ^= true);
}

fn apps(l: &mut List) {
    let st = l.ui.st;
    let cfg = &st.cfg;
    l.section(tr("On the bar"));
    l.toggle(tr("Middle-click to close an app"), tr("Closes all its windows instead of opening a new one"), cfg.bar.middle_click_closes, |c| c.bar.middle_click_closes ^= true);
    l.pick(tr("Several windows of an app"), "", picks!(cfg.bar.several, bar.several; tr("Next one") => Several::Next, tr("Show all") => Several::Show, tr("An icon each") => Several::Apart));
    if cfg.bar.several == Several::Apart && !cfg.bar.edge.upright() {
        l.toggle(tr("Titles next to the icons"), tr("While there is room for them"), cfg.bar.titles, |c| c.bar.titles ^= true);
    }
    l.pick(tr("Scrolling over an app"), "", picks!(cfg.bar.wheel, bar.wheel; tr("Off") => Wheel::Nothing, tr("Its windows") => Wheel::Windows, tr("Volume") => Wheel::Volume));
    let n = cfg.bar.recent;
    l.amount(tr("Recently used apps"), &n.to_string(), n as f32 / Bar::RECENT_MAX as f32, Slide::Recent);
    l.toggle(tr("Recycle Bin"), tr("Behind the apps, to drop files on"), cfg.bar.recycle_bin, |c| c.bar.recycle_bin ^= true);
    l.toggle(tr("Show names while pointing"), "", cfg.bar.labels, |c| c.bar.labels ^= true);
    l.toggle(tr("What apps offer in their menu"), tr("Recent folders and the like, on a right click"), cfg.bar.jumps, |c| c.bar.jumps ^= true);
    l.toggle(tr("Show badges on apps"), tr("Such as unread messages, or how far a copy is"), cfg.bar.badges, |c| c.bar.badges ^= true);
    if cfg.bar.several != Several::Apart {
        let which = picks!(cfg.bar.previews, bar.previews; tr("Always") => Previews::Always, tr("Several windows") => Previews::Several, tr("Off") => Previews::Never);
        l.pick(tr("Window previews"), tr("While pointing at an app"), which);
    }
    l.toggle(tr("Peek at windows"), tr("Shows a window while pointing at its preview, and the desktop at its button"), cfg.bar.peek, |c| c.bar.peek ^= true);
    for id in &cfg.bar.hidden_apps {
        let k = id.clone();
        l.button(&st.app_name(id), tr("Hidden from the bar"), tr("Show again"), Act::Set(Rc::new(move |c| c.bar.hidden_apps.retain(|x| *x != k))));
    }
    l.section(tr("Icons of the apps"));
    let size = cfg.bar.icon_size;
    l.amount(tr("App icon size"), &format!("{} px", size as u32), (size - Bar::ICON_SIZE_MIN) / (Bar::ICON_SIZE_MAX - Bar::ICON_SIZE_MIN), Slide::IconSize);
    l.toggle(tr("Magnify icons"), "", cfg.bar.magnify, |c| c.bar.magnify ^= true);
    if cfg.bar.magnify {
        let v = (cfg.bar.growth - Bar::GROWTH_MIN) / (Bar::GROWTH_MAX - Bar::GROWTH_MIN);
        l.amount(tr("How much they grow"), &smooth_core::i18n::percent((cfg.bar.growth * 100.0).round() as u8), v, Slide::Growth);
    }
    if cfg.look.style == MotionStyle::Springy {
        l.toggle(tr("Let icons hop"), tr("On a click, while an app starts and when it wants attention"), cfg.bar.hop, |c| c.bar.hop ^= true);
    }
    l.toggle(tr("Round off square icons"), "", cfg.bar.round_icons, |c| c.bar.round_icons ^= true);
    l.pick(tr("Marks under open apps"), "", picks!(cfg.bar.marks, bar.marks; tr("Dots") => Marks::Dots, tr("Lines") => Marks::Lines, tr("Off") => Marks::None));
    switcher(l);
    // Those that were chosen stay in the list while they are closed, or they could not be switched off.
    let closed = cfg.bar.always_show.iter().filter(|id| !st.left_out.iter().any(|a| a.0 == **id)).map(|id| (id, None));
    let apps: Vec<_> = st.left_out.iter().map(|(id, why)| (id, Some(*why))).chain(closed).collect();
    if !apps.is_empty() {
        l.section(tr("Always show"));
        l.note(tr("Windows of these apps stay out of the bar and Alt+Tab, as in Windows. Switch on the ones you miss."));
    }
    for (id, why) in apps {
        let (k, on) = (id.clone(), cfg.bar.always_show.contains(id));
        let sub = match why {
            Some(Aside::Asked) => tr("Asks to be left out"),
            Some(Aside::ClickThrough) => tr("Lets clicks through"),
            None => "",
        };
        l.switch(
            &st.app_name(id),
            sub,
            on,
            Act::Set(Rc::new(move |c| {
                if on {
                    c.bar.always_show.retain(|x| *x != k);
                } else if !c.bar.always_show.contains(&k) {
                    c.bar.always_show.push(k.clone());
                }
            })),
        );
    }
}

fn switcher(l: &mut List) {
    let cfg = &l.ui.st.cfg;
    if !cfg.general.alt_tab {
        return;
    }
    l.section("Alt+Tab");
    l.pick(tr("Place on the screen"), "", picks!(cfg.switcher.place, switcher.place; tr("Middle") => SwitcherAt::Middle, tr("At the bar") => SwitcherAt::Bar));
    l.toggle(tr("Only windows of this screen"), tr("The one the pointer is on"), cfg.switcher.this_screen, |c| c.switcher.this_screen ^= true);
    l.toggle(tr("Choose only by click"), tr("Pointing at a window does not select it"), cfg.switcher.by_click, |c| c.switcher.by_click ^= true);
}

fn home(l: &mut List) {
    let st = l.ui.st;
    let cfg = &st.cfg;
    l.section(tr("What the pill opens"));
    l.toggle(tr("Music"), "", cfg.home.media, |c| c.home.media ^= true);
    l.toggle(tr("Timer and focus"), "", cfg.home.timer, |c| c.home.timer ^= true);
    l.toggle(tr("Stash"), tr("Remembers what you copied"), cfg.home.stash, |c| c.home.stash ^= true);
    l.toggle(tr("To do"), "", cfg.home.todo, |c| c.home.todo ^= true);
    l.toggle(tr("Notifications"), "", cfg.home.notifications, |c| c.home.notifications ^= true);
    l.toggle(tr("Calendar"), "", cfg.home.calendar, |c| c.home.calendar ^= true);
    l.section(tr("Timer and focus"));
    l.toggle(tr("Ring when the time is up"), "", cfg.home.ring, |c| c.home.ring ^= true);
    l.pick(tr("Quick timers"), tr("Minutes"), picks!(cfg.home.timers, home.timers; "3 · 10" => [3, 10], "5 · 15" => [5, 15], "10 · 30" => [10, 30], "20 · 60" => [20, 60]));
    l.pick(tr("Focus"), tr("Minutes"), picks!(cfg.home.focus_minutes, home.focus_minutes; "15" => 15, "25" => 25, "45" => 45, "60" => 60, "90" => 90));
    l.pick(tr("Break after focus"), tr("Starts by itself"), picks!(cfg.home.break_minutes, home.break_minutes; tr("Off") => 0, "5" => 5, "10" => 10, "15" => 15));
    l.section(tr("Calendar"));
    l.pick(tr("Remind before events"), tr("Minutes"), picks!(cfg.home.remind_minutes, home.remind_minutes; tr("Off") => 0, "5" => 5, "10" => 10, "15" => 15, "30" => 30, "60" => 60));
}

fn quick(l: &mut List) {
    let st = l.ui.st;
    let there = |t: &Tile, wide| t.wide() == wide && super::quick::useful(st, *t);
    for (wide, title) in [(true, tr("Wide tiles")), (false, tr("Small tiles"))] {
        l.section(title);
        let shown: Vec<Tile> = st.cfg.quick.tiles.iter().copied().filter(|t| there(t, wide)).collect();
        for (i, t) in shown.iter().enumerate() {
            tile(l, *t, Some((i > 0, i + 1 < shown.len())));
        }
        for t in Tile::ALL.iter().filter(|t| there(t, wide) && !shown.contains(t)) {
            tile(l, *t, None);
        }
    }
    l.toggle(tr("Sticks and disks to eject"), tr("A line for each one, only while it is plugged in"), st.cfg.quick.drives, |c| c.quick.drives ^= true);
    l.section(tr("Sliders"));
    l.toggle(tr("Show percentages"), "", st.cfg.quick.percent, |c| c.quick.percent ^= true);
    l.toggle(tr("One brightness slider for all screens"), "", st.cfg.quick.all_screens, |c| c.quick.all_screens ^= true);
    l.toggle(tr("Sound after changing the volume"), "", st.cfg.quick.chime, |c| c.quick.chime ^= true);
}

/// `places`: whether there is another one before and after it, if it is shown.
fn tile(l: &mut List, t: Tile, places: Option<(bool, bool)>) {
    let name = super::quick::tile(t).1;
    let detail = if t == Tile::DarkMode { tr("Of Windows and the apps") } else { "" };
    let Some(r) = l.card(name, detail, 120.0) else { return };
    l.ui.toggle(r, ROW_PAD, ROW_RADIUS, places.is_some(), name, Act::Set(Rc::new(move |c| c.quick.toggle(t))));
    let Some((before, after)) = places else { return };
    let mut a = rect(r.right() - ROW_PAD - 122.0, r.cy() - 16.0, 68.0, 32.0);
    for (there, back, glyph, label) in [(before, true, g::UP, tr("Move up")), (after, false, g::DOWN, tr("Move down"))] {
        let b = a.cut_left(34.0).center(32.0, 32.0);
        if there {
            l.ui.icon_button(b, glyph, label, Act::Set(Rc::new(move |c| c.quick.step(t, back)))).detail = name.into();
        }
    }
}

fn search(l: &mut List) {
    let st = l.ui.st;
    let cfg = &st.cfg;
    l.section(tr("Search"));
    let name = Engine::KNOWN.iter().find(|k| k.0 == cfg.search.engine).map_or(tr("Another one"), |k| k.1);
    let widest = Engine::KNOWN.iter().map(|k| k.1).chain([tr("Another one")]).map(|n| l.ui.p.measure(n, 13.0, 600)).fold(0.0, f32::max);
    l.select(tr("Search the web with"), "", name, widest, Menu::Engine);
    if cfg.search.engine == Engine::Own {
        let fits = cfg.search.own.is_empty() || site(&cfg.search.own).is_some();
        l.field(tr("Address of the search"), if fits { tr("With %s where your words go") } else { tr("This is not an address with %s in it") }, Field::Engine, "https://example.com/?q=%s");
    }
    l.toggle(tr("Find files"), tr("Uses the index Windows already keeps"), cfg.search.files, |c| c.search.files ^= true);
    if cfg.search.files {
        l.toggle("Everything", tr("While that program is running, it finds the files, on all disks"), cfg.search.everything, |c| c.search.everything ^= true);
    }
    l.section(tr("Start"));
    let look = |to: StartButton| Act::Set(Rc::new(move |c: &mut Config| c.bar.start_button = to));
    let now = cfg.bar.start_button;
    let mut buttons = vec![
        (smooth_core::APP.to_string(), now == StartButton::Smooth, look(StartButton::Smooth)),
        (tr("Squares").into(), now == StartButton::Squares, look(StartButton::Squares)),
        // Choosing it again is the way to another one.
        (tr("Picture…").into(), now == StartButton::Picture, Act::ChooseIcon(super::bar::START.into())),
    ];
    if cfg.general.win_key {
        buttons.push((tr("No button").into(), now == StartButton::Hidden, look(StartButton::Hidden)));
    }
    l.choose(tr("Start button"), if now == StartButton::Hidden && cfg.general.win_key { tr("The Windows key still opens Start") } else { "" }, &buttons);
    l.toggle(tr("Use the Start menu of Windows"), if cfg.general.search_key { tr("Win+S still opens this one") } else { "" }, cfg.search.windows_start, |c| c.search.windows_start ^= true);
    // Floating panels are at their buttons, and so is Start then.
    let places = [(tr("At the pill"), StartAt::Pill), (tr("In the middle"), StartAt::Middle), (tr("At its button"), StartAt::Button)];
    let places = &places[cfg.bar.floats() as usize..];
    let now = places.iter().map(|p| p.1).find(|p| *p == cfg.search.start_at).unwrap_or(StartAt::Button);
    let put = |to: StartAt| -> Change { Rc::new(move |c: &mut Config| c.search.start_at = to) };
    l.pick(tr("Where Start opens"), "", &places.iter().map(|(name, to)| (*name, now == *to, put(*to))).collect::<Vec<_>>());
    l.pick(tr("Size of Start"), "", picks!(cfg.search.start_size, search.start_size; tr("Small") => StartSize::Small, tr("Normal") => StartSize::Normal, tr("Large") => StartSize::Large));
    l.toggle(tr("Show pinned apps"), "", cfg.search.pinned, |c| c.search.pinned ^= true);
    if cfg.search.pinned {
        l.button(tr("Pins of the Windows menu"), tr("Adds them to those here, once. What is in a folder comes as single apps"), tr("Take over"), Act::TakePins);
    }
    l.toggle(tr("Show recent files"), "", cfg.search.recent, |c| c.search.recent ^= true);
    l.toggle(tr("Folders beside the power button"), tr("Documents, downloads and pictures"), cfg.search.places, |c| c.search.places ^= true);
    l.toggle(tr("Show all apps"), tr("Without them only the pinned ones; search still finds everything"), cfg.search.all_apps, |c| c.search.all_apps ^= true);
    if cfg.search.all_apps {
        l.pick(tr("Arrange all apps"), "", picks!(cfg.search.apps_as, search.apps_as; tr("Grid") => AppsAs::Grid, tr("List") => AppsAs::List));
        if cfg.search.apps_as == AppsAs::List {
            l.toggle(tr("Folders of the Windows menu"), tr("Apps that Windows keeps together stay together"), cfg.search.folders, |c| c.search.folders ^= true);
        }
        for id in &cfg.search.hidden {
            let k = id.clone();
            l.button(&st.app_name(id), tr("Hidden from Start"), tr("Show again"), Act::Set(Rc::new(move |c| c.search.hidden.retain(|x| *x != k))));
        }
    }
    l.section(tr("Good to know"));
    l.note(tr("Type a sum to calculate it, “timer 10” to start a timer, “yt”, “gh”, “wiki” or “maps” and a few words to search there."));
}

fn alerts(l: &mut List) {
    let st = l.ui.st;
    let cfg = &st.cfg;
    l.section(tr("Notifications"));
    l.toggle(tr("Do not disturb"), tr("New ones wait quietly in the home panel"), cfg.alerts.do_not_disturb, |c| c.alerts.do_not_disturb ^= true);
    l.toggle(tr("Quiet while the screen is shared"), tr("Or recorded, or shown the same by a projector"), cfg.alerts.quiet_shared, |c| c.alerts.quiet_shared ^= true);
    let places = [(tr("Off"), None), (tr("Pill"), Some(Corner::Off)), ("↖", Some(Corner::TopLeft)), ("↗", Some(Corner::TopRight)), ("↙", Some(Corner::BottomLeft)), ("↘", Some(Corner::BottomRight))];
    let place = cfg.alerts.in_pill.then_some(cfg.alerts.card);
    let set = |p: Option<Corner>| Rc::new(move |c: &mut Config| (c.alerts.in_pill, c.alerts.card) = (p.is_some(), p.unwrap_or(Corner::Off))) as Change;
    l.pick(tr("Show new ones"), tr("In the pill or in a corner of the screen"), &places.map(|(name, p)| (name, p == place, set(p))));
    if cfg.bar.all_screens {
        l.pick(tr("On which screen"), "", picks!(cfg.alerts.screen, alerts.screen; tr("All screens") => TellOn::All, tr("Main screen") => TellOn::Main, tr("The one in use") => TellOn::Used));
    }
    l.pick(tr("For how long"), "", picks!(cfg.alerts.seconds, alerts.seconds; tr("4 s") => 4, tr("6 s") => 6, tr("10 s") => 10, tr("20 s") => 20));
    l.toggle(tr("Over full screen"), tr("New ones and login codes also show over a video or a game"), cfg.alerts.over_full, |c| c.alerts.over_full ^= true);
    l.toggle(tr("Offer login codes"), tr("A code from a message is one click from the clipboard"), cfg.alerts.codes, |c| c.alerts.codes ^= true);
    l.toggle(tr("Screenshots"), tr("They wait in the pill for a moment, to be dragged where you need them"), cfg.alerts.shots, |c| c.alerts.shots ^= true);
    l.toggle(tr("Downloads"), tr("A file waits in the pill once it is complete, to be opened or dragged away"), cfg.alerts.downloads, |c| c.alerts.downloads ^= true);
    l.section("T3 Code");
    l.pick(
        tr("Agents"),
        if st.found.t3.is_some() { tr("The pill tells, a click opens the thread") } else { tr("T3 Code is not on this computer") },
        picks!(cfg.alerts.agents, alerts.agents; tr("Off") => Agents::Off, tr("When needed") => Agents::Needed, tr("Also when done") => Agents::All),
    );
    if st.found.copilot || cfg.alerts.copilot != Agents::Off {
        l.section("GitHub Copilot");
        l.pick(
            tr("Agents"),
            tr("The pill tells, a click opens its window"),
            picks!(cfg.alerts.copilot, alerts.copilot; tr("Off") => Agents::Off, tr("When needed") => Agents::Needed, tr("Also when done") => Agents::All),
        );
    }
    if st.found.opencode || cfg.alerts.opencode != Agents::Off {
        l.section("OpenCode");
        l.pick(
            tr("Agents"),
            tr("Cannot tell when it asks for permission"),
            picks!(cfg.alerts.opencode, alerts.opencode; tr("Off") => Agents::Off, tr("When needed") => Agents::Needed, tr("Also when done") => Agents::All),
        );
    }
    l.section(tr("From other programs"));
    for id in &cfg.alerts.muted {
        let k = id.clone();
        l.button(&st.app_name(id), tr("New ones wait quietly in the home panel"), tr("Remove"), Act::Set(Rc::new(move |c| c.alerts.muted.retain(|x| *x != k))));
    }
    for id in &cfg.alerts.no_flash {
        let k = id.clone();
        l.button(&st.app_name(id), tr("Ignore when it flashes"), tr("Remove"), Act::Set(Rc::new(move |c| c.alerts.no_flash.retain(|x| *x != k))));
    }
    if st.notes_denied {
        l.button(tr("Windows is not sharing notifications"), tr("Allow access in Windows settings"), tr("Open settings"), Act::Url("ms-settings:privacy-notifications".into()));
    }
    if cfg.alerts.in_pill {
        l.toggle(tr("Hide the banners of Windows"), tr("Except for calls, alarms and reminders, which have buttons"), cfg.alerts.only_ours, |c| c.alerts.only_ours ^= true);
        l.toggle(tr("When a window or a tray icon flashes"), tr("Some messengers do nothing else when somebody writes"), cfg.alerts.flashing, |c| c.alerts.flashing ^= true);
    }
}

fn keys(l: &mut List) {
    let st = l.ui.st;
    let cfg = &st.cfg;
    l.section(tr("Taken over from Windows"));
    l.toggle(tr("Windows key"), tr("Start, Win+1–9, Win+A, Win+N, Win+B, Win+S, Win+X"), cfg.general.win_key, |c| c.general.win_key ^= true);
    l.toggle("Alt+Tab", tr("Live window switcher; type to filter, Del or Ctrl+W closes"), cfg.general.alt_tab, |c| c.general.alt_tab ^= true);
    if cfg.general.alt_tab {
        l.toggle(tr("Alt and the key above Tab"), tr("Goes through the windows of the app in front"), cfg.switcher.same_app, |c| c.switcher.same_app ^= true);
    }
    l.toggle(tr("Volume keys"), tr("The pill shows the volume instead of the Windows bubble"), cfg.general.media_keys, |c| c.general.media_keys ^= true);
    l.toggle("Win+V", if cfg.feeds.clipboard { tr("What you copied, with pictures and a search") } else { tr("Needs “Remember what I copy”, under Privacy") }, cfg.general.clips_key, |c| {
        c.general.clips_key ^= true
    });
    if cfg.general.win_key {
        l.toggle("Win+S", tr("Opens this search. Switched off, that of Windows"), cfg.general.search_key, |c| c.general.search_key ^= true);
    }
    l.section(tr("All shortcuts"));
    for (k, t) in [
        ("Win", tr("Start and search")),
        ("Win + 1…9", tr("Open or switch to an app on the bar")),
        ("Win + Shift + 1…9", tr("New window of that app")),
        ("Win + A", tr("Quick settings")),
        ("Win + X", tr("System tools")),
        ("Win + N", tr("Notifications")),
        ("Win + B", tr("Apps in the background")),
        ("Win + V", tr("What you copied")),
        ("Win + Ctrl + V", tr("Sound")),
        ("Alt + Tab", tr("Switch windows")),
        ("Ctrl + ↵", tr("Open a result as administrator")),
        ("Esc", tr("Close")),
    ] {
        if let Some(q) = l.row(t, "", 190.0) {
            let w = l.ui.p.measure(k, 12.5, 600) + 20.0;
            let r = rect(q.right() - w, q.cy() - 13.0, w, 26.0);
            l.ui.plate(r, 8.0, l.ui.c.track);
            l.ui.center(k, r, 12.5, 600, l.ui.c.dim);
        }
    }
    l.note(tr("While a window that runs as administrator is in front, Windows keeps these keys to itself."));
}

/// How it went when a program was asked for its limits.
fn asked(o: Outcome, who: Who) -> String {
    match o {
        Outcome::None | Outcome::Limits => tr("Starts it for a moment now and then. That costs nothing from the limit"),
        Outcome::Missing if who == Who::Claude => tr("Claude Code was not found on this computer"),
        Outcome::Missing => tr("Codex was not found on this computer"),
        Outcome::Old => tr("Your Claude Code is too old for this. Please update it"),
        Outcome::Silent => return tr("{} did not answer. Smooth will try again").replace("{}", if who == Who::Claude { "Claude Code" } else { "Codex" }),
        Outcome::Nothing => tr("It named no limits. Is it up to date and signed in with a plan?"),
        Outcome::Spent => tr("Stopped until Smooth restarts, as asking was not free"),
    }
    .into()
}
fn ai(l: &mut List) {
    let st = l.ui.st;
    let cfg = &st.cfg;
    l.section(tr("Where the numbers come from"));
    match st.found.t3 {
        Some(n) => {
            let sub = if cfg.ai.t3 { format!("{} {}", tr("Found:"), plural(n as u64, "account with limits", "accounts with limits")) } else { tr("Nothing is read").into() };
            l.toggle("T3 Code", &sub, cfg.ai.t3, |c| c.ai.t3 ^= true)
        }
        None => {
            l.row("T3 Code", tr("Not on this PC. It knows the limits of all accounts you use in it"), 0.0);
        }
    }
    if cfg.ai.orca || st.found.orca.is_some() {
        let sub = match st.found.orca {
            Some(n) if cfg.ai.orca => format!("{} {}", tr("Found:"), plural(n as u64, "account with limits", "accounts with limits")),
            _ => tr("Nothing is read").into(),
        };
        l.toggle("Orca", &sub, cfg.ai.orca, |c| c.ai.orca ^= true);
    }
    let (now, sub) = match (cfg.ai.claude, st.claude_ready, st.found.claude) {
        (true, true, _) => (Claude::Code, tr("Connected: limits update while you use it")),
        (true, _, true) => (Claude::App, tr("Claude Code also tells when limits start over")),
        (false, _, true) => (Claude::Off, tr("Nothing is read")),
        // It is asked instead of connected.
        (true, ..) if cfg.ai.ask_claude => (Claude::Code, tr("Reads your limits from Claude Code, never your account")),
        _ => (Claude::Off, tr("Reads your limits from Claude Code, never your account")),
    };
    let mut ways = vec![(tr("Off"), Claude::Off), (tr("App"), Claude::App), ("Claude Code", Claude::Code)];
    ways.retain(|w| w.1 != Claude::App || st.found.claude);
    l.choose("Claude", sub, &ways.into_iter().map(|(n, c)| (n.to_string(), now == c, Act::Claude(c))).collect::<Vec<_>>());
    l.toggle(tr("Ask Claude Code for its limits"), &asked(st.found.asked[Who::Claude as usize], Who::Claude), cfg.ai.claude && cfg.ai.ask_claude, |c| {
        c.ai.ask_claude = !(c.ai.claude && c.ai.ask_claude);
        c.ai.claude |= c.ai.ask_claude;
    });
    l.toggle("Codex", tr("Reads what it writes down on this PC"), cfg.ai.codex, |c| {
        c.ai.codex ^= true;
        c.ai.ask_codex &= c.ai.codex;
    });
    l.toggle(tr("Ask Codex for its limits"), &asked(st.found.asked[Who::Codex as usize], Who::Codex), cfg.ai.codex && cfg.ai.ask_codex, |c| {
        c.ai.ask_codex = !(c.ai.codex && c.ai.ask_codex);
        c.ai.codex |= c.ai.ask_codex;
    });
    for (i, s) in cfg.ai.sources.iter().enumerate() {
        let name = if s.starts_with("https://") { short_url(s) } else { smooth_platform::util::file_stem(s) };
        let sub = match st.found.own.get(i) {
            Some(0) => tr("No limits in there").to_string(),
            Some(n) => plural(*n as u64, "account with limits", "accounts with limits"),
            None => String::new(),
        };
        let gone = s.clone();
        l.button(&name, &sub, tr("Remove"), Act::Set(Rc::new(move |c| c.ai.sources.retain(|x| *x != gone))));
    }
    l.field(tr("Something else"), tr("A JSON file or an https:// address"), Field::Limits, "C:\\…\\limits.json");
    l.button(tr("Example of such a file"), tr("Any program or script can write one"), tr("Copy"), Act::Copy(EXAMPLE.into()));
    if !st.accounts.is_empty() {
        l.section(tr("Accounts"));
        for (p, seat) in st.accounts.iter().zip(seats(&cfg.ai, &st.accounts)) {
            let left = match &p.shown(&cfg.ai, utc(st))[..] {
                [] => p.balance.as_ref().map_or(String::new(), |b| tr("{} left").replace("{}", &b.text())),
                [w] => limit(&cfg.ai, w.used),
                all => all.iter().map(|w| super::bar::percent(cfg.ai.shown(w.used / 100.0))).collect::<Vec<_>>().join(" · "),
            };
            let sub = [&p.maker, &left].into_iter().filter(|s| !s.is_empty() && **s != p.name).cloned().collect::<Vec<_>>().join(smooth_core::i18n::comma());
            let to = |s: Showing| -> Change {
                let id = p.id.clone();
                Rc::new(move |c: &mut Config| {
                    c.ai.accounts.insert(id.clone(), s);
                })
            };
            l.pick(&p.name, &sub, &[(tr("On the bar"), Showing::Bar), (tr("In the panel"), Showing::Panel), (tr("Hidden"), Showing::Hidden)].map(|(n, s)| (n, seat == s, to(s))));
        }
    }
    l.section(tr("On the bar"));
    let all = details();
    let widest = all.iter().map(|d| l.ui.p.measure(d.1, 13.0, 600)).fold(0.0, f32::max);
    let label = all.iter().find(|d| d.0 == cfg.ai.detail).map_or("", |d| d.1);
    l.select(tr("How much to show"), tr("A click always shows everything"), label, widest, Menu::Limits);
    l.pick(tr("Numbers and rings show"), "", picks!(cfg.ai.count, ai.count; tr("What is left") => Count::Left, tr("What is used") => Count::Used));
    l.toggle(tr("Session and week together"), tr("Each account has a ring of its own, the session around the week"), cfg.ai.both, |c| c.ai.both ^= true);
    if !cfg.ai.both {
        l.pick(tr("Which limit"), "", picks!(cfg.ai.number, ai.number; tr("The most used") => Number::Fullest, tr("Session") => Number::Session, tr("Week") => Number::Week));
    }
    l.toggle(tr("Accounts of one service together"), tr("In short lines, for those who have many"), cfg.ai.grouped, |c| c.ai.grouped ^= true);
    let on = cfg.bar.zone(Island::Ai).is_some();
    let sub = l.room(Island::Ai);
    l.switch(tr("Show this island"), sub, on, Act::Set(Rc::new(move |c| c.bar.put(Island::Ai, (!on).then_some(Zone::Middle)))));
    l.section(tr("Notifications"));
    l.toggle(tr("Tell me about my limits"), tr("When one is nearly used up, and when it is back"), cfg.ai.warn, |c| c.ai.warn ^= true);
}

fn feeds(l: &mut List) {
    let st = l.ui.st;
    let cfg = &st.cfg;
    l.section(tr("Weather"));
    match &cfg.weather.town {
        Some(t) => l.button(&t.name, &t.region, tr("Remove"), Act::Set(Rc::new(|c| c.weather.town = None))),
        None => {
            l.field(tr("Town"), tr("Weather comes from Open-Meteo once you choose one"), Field::Town, tr("Search for a town"));
            for t in st.towns.iter().take(6) {
                l.button(&t.name, &t.region, tr("Choose"), Act::Town(t.clone()));
            }
            if st.towns.is_empty() {
                l.button(tr("Where I am"), tr("Asks Windows once, to about a kilometre"), tr("Choose"), Act::Here);
            }
        }
    }
    l.pick(tr("Units"), "", picks!(cfg.weather.units, weather.units; "°C" => Units::Celsius, "°F" => Units::Fahrenheit));
    if cfg.weather.town.is_some() {
        l.toggle(tr("Air quality"), tr("With °C by the European index, with °F by the American one"), cfg.weather.air, |c| c.weather.air ^= true);
    }
    l.section(tr("Calendars"));
    for (i, u) in cfg.feeds.calendars.iter().enumerate() {
        l.button(
            &short_url(u),
            tr("Refreshes every half hour"),
            tr("Remove"),
            Act::Set(Rc::new(move |c| {
                if i < c.feeds.calendars.len() {
                    c.feeds.calendars.remove(i);
                }
            })),
        );
    }
    l.field(tr("Add a calendar"), tr("Private .ics address from Google, Outlook or Apple"), Field::Calendar, "https://… or C:\\…ics");
    l.note(tr("Holidays come the same way: from the .ics address of a calendar with those of your country."));
    l.section(tr("Accounts"));
    l.field("GitHub", tr("Shows public contributions of this user"), Field::Github, tr("User name"));
}

fn privacy(l: &mut List) {
    let st = l.ui.st;
    let cfg = &st.cfg;
    l.section(tr("What stays here"));
    l.note(tr("There is no account and no tracking. Notes, clipboard and screen time live in one folder on this PC and are never sent anywhere."));
    l.note(tr("Login codes are forgotten when Smooth closes, unless you pin one. Notifications are only read while the home panel, the pill or login codes need them."));
    l.toggle(tr("Remember what I copy"), tr("Passwords from password managers are always skipped"), cfg.feeds.clipboard, |c| c.feeds.clipboard ^= true);
    if cfg.feeds.clipboard {
        l.toggle(tr("Leave out keys and tokens"), tr("Text that looks like an access key or a private key is not remembered"), cfg.feeds.skip_secrets, |c| c.feeds.skip_secrets ^= true);
    }
    // Things can also be dragged there while copying is not remembered.
    l.pick(tr("Forget copied things after"), tr("What you keep stays"), picks!(cfg.feeds.forget_days, feeds.forget_days; tr("Never") => 0, tr("1 day") => 1, tr("1 week") => 7, tr("1 month") => 30));
    l.pick(
        tr("How many copied things are remembered"),
        &tr("And up to {} pictures").replace("{}", &Stash::pictures(cfg.feeds.remember).to_string()),
        picks!(cfg.feeds.remember, feeds.remember; "50" => 50, "150" => 150, "500" => 500),
    );
    l.section(tr("What goes online"));
    l.note(tr("GitHub is asked for new versions, unless you switch that off. The rest only if you switch it on: weather (Open-Meteo), calendars at the addresses you add, public contributions from GitHub. Web searches open in your browser."));
    l.note(tr("Lyrics come from lrclib.net, also only if you switch them on. It is told the title and the artist of each song, once."));
    l.button(tr("Your data"), "", tr("Open folder"), Act::Url(smooth_platform::util::data_dir().to_string_lossy().into_owned()));
    l.button(tr("Settings in a file"), tr("For another PC or to be safe. The addresses of your calendars are in it too"), tr("Save…"), Act::KeepSettings);
    l.button(tr("Settings from a file"), tr("Takes the place of what is set now"), tr("Load…"), Act::LoadSettings);
}

fn about(l: &mut List) {
    let st = l.ui.st;
    let cfg = &st.cfg;
    l.section(smooth_core::APP);
    let u = &st.update;
    let title = format!("{} {}", tr("Version"), Version::own());
    let last = || u.looked.map_or(String::new(), |t| tr("looked at {}").replace("{}", &st.clock(minutes(t))));
    match (&u.stage, u.newer()) {
        (Stage::Fetching(_) | Stage::Ready, _) => drop(l.row(&title, tr("Fetching the new version"), 0.0)),
        (_, Some(r)) => l.button(&title, &tr("Smooth {} is here").replace("{}", &r.version.to_string()), tr("See what is new"), Act::Open(What::Update)),
        (Stage::Looking, _) => drop(l.row(&title, tr("Looking for a new version…"), 0.0)),
        (Stage::Failed(e), _) => l.button(&title, e, tr("Look again"), Act::LookForUpdate),
        (Stage::Rest, None) if u.looked.is_some() => l.button(&title, &format!("{} · {}", tr("This is the newest version"), last()), tr("Look again"), Act::LookForUpdate),
        (Stage::Rest, None) => l.button(&title, "", tr("Look for a new one"), Act::LookForUpdate),
    }
    l.toggle(tr("Look for new versions"), tr("Asks GitHub a few times a day; nothing is installed by itself"), cfg.general.updates, |c| c.general.updates ^= true);
    l.note(tr("Free software under the GPL 3.0 licence. An independent project, not connected with Microsoft."));
    l.button(tr("Quit"), tr("The Windows taskbar comes back at once"), tr("Quit"), Act::Quit);
}

/// Limits from anywhere, in the format of `usage::own`.
const EXAMPLE: &str = r#"{"name": "Budget", "windows": [{"label": "Tokens", "used": 40, "of": 200, "resets_at": "2027-02-01", "minutes": 43200}]}"#;

fn accent(l: &mut List) {
    let st = l.ui.st;
    let cur = st.cfg.look.accent.clone();
    let Some(q) = l.row(tr("Accent"), tr("Automatic follows the wallpaper"), 321.0) else { return };
    let c = l.ui.c;
    let choices = ["", "windows", "#7aa2f7", "#a78bfa", "#f472b6", "#fb7185", "#fb923c", "#facc15", "#4ade80", "#2dd4bf", "#ffffff"];
    let mut x = q.right();
    for hex in choices.iter().rev() {
        let r = rect(x - 28.0, q.cy() - 13.0, 26.0, 26.0);
        x -= 29.0;
        let letter = match *hex {
            "" => "A",
            "windows" => "W",
            _ => "",
        };
        let own = st.look.accent.filter(|_| *hex == "windows").map(|c| smooth_core::color::readable(smooth_core::color::rgb(c)));
        let col = own.or(smooth_core::color::Color::parse(hex)).unwrap_or(st.accent);
        l.ui.p.circle(r.cx(), r.cy(), 10.0, col);
        if *hex == "#ffffff" {
            // It would be lost on light glass.
            l.ui.p.ring(r.cx(), r.cy(), 9.6, 1.0, 1.0, c.faint, c.faint);
        }
        if !letter.is_empty() {
            l.ui.center(letter, r, 11.0, 600, smooth_core::color::rgb(0x101014));
        }
        if *hex == cur {
            l.ui.p.ring(r.cx(), r.cy(), 12.6, 1.8, 1.0, c.text, c.text);
        }
        let v = hex.to_string();
        let name = match *hex {
            "" => tr("Automatic"),
            "windows" => tr("As in Windows"),
            _ => hex,
        };
        l.ui.spot(r, name, 13.0, Act::Set(Rc::new(move |c| c.look.accent = v.clone()))).role = Role::Radio(*hex == cur);
    }
}

/// Where a calendar comes from, without what is secret in its address.
fn short_url(u: &str) -> String {
    match u.split_once("://") {
        Some((_, rest)) => format!("{}/…", rest.split('/').next().unwrap_or(rest)),
        None => u.rsplit('\\').next().unwrap_or(u).into(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn every_setting_is_on_one_page_or_stays_when_all_start_over() {
        // What people have put together themselves, or what is not on a page at all.
        let stays = [
            "general.name",
            "general.welcomed",
            "games.exes",
            "bar.pins",
            "bar.start_pins",
            "bar.hidden_apps",
            "bar.always_show",
            "bar.icons",
            "bar.profiles",
            "bar.tray_pins",
            "bar.tray_order",
            "bar.by_tray",
            "bar.tray_hidden",
            "pill.words",
            "pill.quiet",
            "search.own",
            "search.hidden",
            "alerts.muted",
            "alerts.no_flash",
            "weather.town",
            "feeds.github",
            "feeds.calendars",
            "ai.sources",
            "ai.accounts",
        ];
        let on_pages = reset(Page::About).1;
        let mut all: Vec<&str> = on_pages.iter().chain(&stays).copied().collect();
        all.sort();
        assert!(all.windows(2).all(|w| w[0] != w[1]), "twice: {all:?}");
        let first = serde_json::to_value(Config::default()).unwrap();
        for (section, keys) in first.as_object().unwrap() {
            for key in keys.as_object().unwrap().keys() {
                let name = format!("{section}.{key}");
                assert!(all.contains(&name.as_str()), "{name} is on no page, see keys_of");
            }
        }
        // A key that was renamed would not be reset any more.
        for name in on_pages {
            let (section, key) = name.split_once('.').unwrap();
            assert!(!first[section][key].is_null(), "{name}");
        }
    }
}
