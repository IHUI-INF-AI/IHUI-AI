//! The program: one thread that waits, hears what happened, changes the state and repaints
//! what the change touched. Between events it sleeps.
use crate::ask::Audience;
use crate::icons::FACE;
use crate::jobs::{self, Link, Loader, Msg};
use crate::overlay::{floats, in_the_middle, Overlay, Panel, Scene, Shown, Side, Slot};
use crate::state::*;
use crate::surface::{Place, Poke, LEAP};
use crate::ui::g;
use crate::update::Answer;
use crate::views::{self, bar, topic};
use crate::win::{self, Call, Ev};
use smooth_compose::{Bitmap, Gfx};
use smooth_core::agents::{Agent, Maker, Phase};
use smooth_core::blink::{Blinks, REST};
use smooth_core::color::Color;
use smooth_core::config::{
    Agents, AppsAs, AppsOn, Backing, Config, Corner, DiskShows, Edge, Glass, GpuShows, Hide, Island, MotionSpeed, MotionStyle, Scrolling, Showing, Shows, StartButton, Symbol, TellOn, Theme, Tile,
};
use smooth_core::edit::TextBox;
use smooth_core::i18n::{comma, pair, tr};
use smooth_core::jumps::{has_recent, Group};
use smooth_core::lyrics::{self, Song};
use smooth_core::release::{Memory, News, Version};
use smooth_core::stash::StashKind;
use smooth_core::store::{self, KeptTimer};
use smooth_core::tray_menu::{self, Foreground, MenuFocus};
use smooth_core::usage::{self, Turn};
use smooth_core::{rect, Rect};
use smooth_motion::{Motion, Speed, Style};
use smooth_platform as os;
use smooth_platform::{audio, badges, keyboard, keys, media, net, notify, power, stats, taskbar, tray, util, vault, wins};
use std::collections::{HashMap, HashSet};
use std::path::{Path, PathBuf};
use std::rc::Rc;
use std::sync::atomic::Ordering::Relaxed;
use std::sync::mpsc::{Receiver, Sender};
use std::time::{Duration, Instant, SystemTime};
use windows::core::Result;
use windows::Win32::System::WinRT::*;
use windows::Win32::UI::Input::KeyboardAndMouse::{VK_LBUTTON, VK_MBUTTON, VK_RBUTTON};
use windows::Win32::UI::WindowsAndMessaging::*;

/// Milliseconds until the next whole minute, plus a short margin so `local_now()` has crossed it.
fn ms_until_next_minute(now_secs: i64, subsec_millis: u32) -> u64 {
    let secs_left = (60 - now_secs.rem_euclid(60)) as u64;
    secs_left * 1000 - (subsec_millis as u64).min(999) + 20
}

fn next_due_reminder(st: &State, last: i64, now: i64, reminded: &HashSet<(i64, String)>, include_own: bool) -> Option<(i64, String, String, Option<String>)> {
    let before = st.cfg.home.remind_minutes * 60;
    if before == 0 {
        return None;
    }
    let events = st.events.iter().filter(|e| !e.all_day).map(|e| (e.start, e.title.as_str(), e.place.as_str(), e.link.as_deref()));
    let own = include_own.then(|| st.own.iter().filter(|e| !e.is_all_day()).map(|e| (e.start, e.title.as_str(), "", None))).into_iter().flatten();
    let (start, title, place, link) = events
        .chain(own)
        .filter(|(start, title, _, _)| (smooth_core::date::soon(*start, before, last, now) || smooth_core::date::soon(*start, 0, last, now)) && !reminded.iter().any(|(s, t)| s == start && t == title))
        .min_by_key(|(start, title, _, link)| (*start, link.is_none(), *title))?;
    let body = [&st.clock(smooth_core::date::minutes(start)), place].join("  ").trim_end().to_owned();
    Some((start, title.to_owned(), body, link.map(str::to_owned)))
}

/// Milliseconds until the computer is measured again; `None` when nobody would see it. `looks`: how often it was since somebody could see it.
fn measure_every(on_bar: bool, opened: bool, game: bool, looks: u32) -> Option<u64> {
    match () {
        _ if !on_bar && !opened => None,
        // What is there may be old. The processor's load needs two looks.
        _ if looks == 0 => Some(0),
        _ if looks == 1 => Some(250),
        _ if opened => Some(1000),
        // A game needs the computer more than the bar does.
        _ if game => Some(5000),
        _ => Some(2000),
    }
}

/// A game in exclusive full screen minimizes itself when a panel takes its keyboard, and Windows then hands that to the next
/// window. Nobody chose that window, so the panel may have the keyboard back. `opened`: how long ago the panel took it.
fn lost_to_nobody(opened: Option<Duration>, game_minimized: bool, clicked: bool) -> bool {
    opened.is_some_and(|t| t < Duration::from_millis(1500)) && game_minimized && !clicked
}

/// Whether a mouse button was pressed since this was last asked.
fn clicked() -> bool {
    // All of them are asked, so that none is remembered for the next time.
    [VK_LBUTTON, VK_RBUTTON, VK_MBUTTON].map(util::pressed).contains(&true)
}

/// Things that happen at a time.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Tick {
    Minute,
    Second,
    /// The next second on the clock of the bar.
    Clock,
    Stats,
    /// Something the pill shows has run out.
    Pill,
    /// The pause was more than the gap between two songs.
    Song,
    Windows,
    /// Does a window that has just come belong on the bar by now?
    Newcomer,
    /// Try again to load pictures that failed.
    Icons,
    /// Is anything covering a screen?
    Look,
    Cover,
    /// The room for windows has changed.
    Rooms,
    /// The pointer has rested on the preview of a window.
    Peek,
    /// Whether a panel got the keyboard back from the window after a game.
    Regain,
    Tip,
    /// The pointer has rested on the music in the pill.
    Keys,
    /// The next line of the song.
    Line,
    /// Ask for the words of what has been playing for a moment.
    Lyrics,
    /// A shortcut has rested over another shortcut.
    StartGroup,
    /// The pointer left a preview.
    Unhover,
    /// Nothing has come of what was started.
    Passing,
    /// Check the last window switch after the other thread has handled it.
    Activation,
    /// Put what was chosen where the user was writing.
    Paste,
    /// The picture of a screenshot reaches the pill.
    Land,
    /// Does a banner that was put away have to come back?
    Banner,
    /// What is being dragged hangs straight again.
    Level,
    /// A list has stopped, so readers of the screen can be told where everything is now.
    Rested,
    /// Icons that blinked may have stopped.
    Blinks,
    /// What was plugged in has had time to get its letter.
    Drives,
    Reveal,
    /// A finger has rested long enough to mean the right button.
    Hold,
    /// Is the window on the pointer still wanted there?
    Haul,
    /// Icons of what is being started hop again.
    Hop,
    Switcher,
    Apps,
    Files,
    Towns,
    Rescan,
    /// Switch night light, once the clicks have stopped.
    Night,
    /// Read the batteries of the devices with a ring.
    Devices,
    Weather,
    Calendars,
    Github,
    Limits,
    Agents,
    /// Has somebody else changed the settings file?
    Reread,
    /// Is there a new version?
    Update,
    /// What an update has left behind can go.
    Clean,
    Save,
    Restyle,
    /// The sliders for the place and the size of the bar are at rest.
    Settled,
    Display,
    Trim,
    /// The second click of a double click on a tray icon did not come.
    TrayClick,
    /// Give a tray app time to take focus or finish exiting.
    TrayMenu,
    /// The Start menu of Windows is there although the key is ours.
    Start,
    /// Has a program done something about the click on its message?
    Answer,
}

struct TrayMenu {
    window: isize,
    pid: u32,
    input: isize,
    focus: MenuFocus,
}

/// How often painting is tried again after it failed, with twice the time in between each time: a minute in all. After
/// that it waits for something that has everything painted.
const PAINT_AGAIN: u32 = 8;
/// After this many failures the taskbar comes back while we keep trying.
const GIVE_BACK: u32 = 3;
/// How long a login code is offered.
const CODE: Duration = Duration::from_secs(45);
/// How long the pill of an upright bar lies there for what has just begun.
const TOLD: Duration = Duration::from_millis(3500);
/// How often to look for a new version, in milliseconds.
const LOOK: u64 = 6 * 60 * 60_000;

const CONFIG: &str = "config.toml";
const TODOS: &str = "todos.json";
const OWN: &str = "events.json";
const STASH: &str = "stash.json";
const SCREEN: &str = "screen.json";
const HABITS: &str = "habits.json";

/// Where the agents of a program come from.
#[derive(Default)]
struct AgentsOf {
    /// When these were last written.
    at: Vec<Option<(u64, SystemTime)>>,
    /// The files that tell about the sessions of GitHub Copilot.
    files: Vec<PathBuf>,
    looked: Option<Instant>,
    /// They could be read before, so what is different is news.
    known: bool,
}

/// What must be written to disk.
#[derive(Default)]
pub struct Unsaved {
    pub config: bool,
    pub todos: bool,
    pub own: bool,
    pub stash: bool,
    pub screen: bool,
    pub habits: bool,
}

/// Something is being started. Until its window comes, the keyboard stays where it was, and that may be
/// with us. Windows lets the new window have it only sometimes: not after the next key, and that is
/// already the release of Enter; and not if a program hands the work to a copy that is running, as browsers do.
struct Passing {
    /// Who had the keyboard at the start, and who gets it back if nothing comes.
    holder: isize,
    before: isize,
    /// The windows that were open then.
    known: Vec<isize>,
}

/// Replace the pictures of the screens. Returns whether any of them changed.
fn replace_pictures(have: &mut HashMap<isize, Rc<Bitmap>>, new: Vec<(isize, os::image::Pixels)>) -> bool {
    let same = new.len() == have.len() && new.iter().all(|(id, p)| have.get(id).is_some_and(|b| (b.w, b.h) == (p.w, p.h) && b.bgra == p.bgra));
    if !same {
        *have = new.into_iter().map(|(id, p)| (id, Bitmap::new(p.w, p.h, p.bgra))).collect();
    }
    !same
}

/// About the batteries of Bluetooth devices.
struct Devices {
    /// Whether Windows tells about those that come and go.
    watched: bool,
    /// One has come since they were read.
    fresh: bool,
    /// When to read them again.
    next: Instant,
}

pub struct Services {
    pub audio: Sender<audio::Cmd>,
    pub media: Sender<media::Cmd>,
    pub net: Sender<net::Cmd>,
    /// While something needs them.
    pub notes: Option<Sender<notify::Cmd>>,
    /// The same for the numbers on the icons.
    pub badges: Option<Sender<notify::Cmd>>,
    pub keyboard: Option<Sender<keyboard::Ask>>,
    pub desks: Option<os::desks::Watch>,
    pub light: Sender<power::Cmd>,
    pub power: Sender<power::Pick>,
    pub stats: Sender<Option<stats::Ask>>,
    pub clips: Sender<()>,
    pub loader: Loader,
}
impl Services {
    pub fn notes(&self, c: notify::Cmd) {
        if let Some(to) = &self.notes {
            let _ = to.send(c);
        }
    }
}

/// How it was started.
#[derive(Clone, Copy, Default)]
pub struct Run {
    /// Beside the Windows taskbar: no keys taken, nothing hidden.
    pub trial: bool,
    /// Never take the keyboard; for automatic checks.
    pub hands_off: bool,
    /// Only on these screens: the first is bit 0. None of them means whatever the settings say.
    pub screens: u32,
}

pub struct App {
    pub gfx: Rc<Gfx>,
    pub st: State,
    pub motion: Motion,
    pub run: Run,
    pub link: Link,
    rx: Receiver<Msg>,
    host: isize,
    pub to: Services,
    pub screens: Vec<Overlay>,
    pub shown: Shown,
    pub dirty: u32,
    /// How many times something of the network was switched on or off.
    pub switched: u32,
    /// Whether the audio thread keeps an eye on the microphones.
    microphones: bool,
    /// What the network thread keeps an eye on.
    watched: net::Watch,
    timers: Vec<(Tick, Instant)>,
    /// What to show if no other song follows.
    next_track: Option<media::Track>,
    pub unsaved: Unsaved,
    writer: store::Writer,
    lister: wins::Lister,
    icon_retries: smooth_core::icons::Retries,
    walls: HashMap<isize, Rc<Bitmap>>,
    /// How full each limit was at the last look: account, limit, length.
    used_up: HashMap<(String, String, i64), f32>,
    /// The files with limits of one's own.
    sources: Vec<(String, Option<os::files::Watch>)>,
    agents: [AgentsOf; Maker::ALL.len()],
    /// The app whose message was clicked, and the window that was in front then.
    pub unanswered: Option<(String, isize)>,
    blinks: Blinks<(isize, u32)>,
    // The pointer and the keyboard.
    pub hover: Option<(isize, Slot, Option<Place>)>,
    /// Another program's file or text hangs on it, over our windows.
    pub dropping: bool,
    /// The list whose edge it is at.
    pub edge: Option<(isize, Slot)>,
    /// The window that is shown whole while pointing at its preview, or 0 for the desktop.
    pub peeked: Option<isize>,
    /// Where it is, on which input window.
    pub pointer: Option<(isize, f32, f32)>,
    /// Where the last event had it, on the desktop.
    pub last: (i32, i32),
    /// Cursor position when the switcher opened; hover selection waits until it moves.
    pub switch_cursor: Option<(i32, i32)>,
    /// Where and when a click opened the panel.
    pub opened: Option<((i32, i32), Instant)>,
    /// The screen the windows to choose from were gathered for.
    pub switch_on: isize,
    /// The finger on a touch screen.
    pub finger: Option<crate::input::Touching>,
    /// Where it was last, and when. The pointer stays behind while a finger is used.
    pub touched: Option<((i32, i32), Instant)>,
    /// The window for which the keyboard on the screen was called.
    pub keyboard: Option<isize>,
    /// Parts of a wheel step not used yet.
    pub turned: i32,
    /// The wheel where a whole swipe is one step.
    pub steps: smooth_core::wheel::Steps,
    /// The window the wheel went to last, and when.
    pub flipped: Option<(isize, Instant)>,
    pub grab: crate::input::Grab,
    pub focus_tray: bool,
    pub focus: Option<(isize, Slot, Place)>,
    /// What the place with the focus is called.
    pub focus_name: String,
    /// The last key pressed what has the focus, so the letter it makes is not for the field.
    pub key_used: bool,
    /// The panel was opened by pointing, so it leaves with the pointer and never takes the keyboard.
    pub soft: bool,
    /// Whose keyboard it was before a panel took it.
    pub before: isize,
    /// When a panel took the keyboard from a game, until it is lost again.
    took_from_game: Option<Instant>,
    active: bool,
    tray_menu: Option<TrayMenu>,
    passing: Option<Passing>,
    // The world outside.
    /// Screens covered by something that is full screen, and those where a window reaches the bar.
    pub covered: Vec<isize>,
    reached: Vec<isize>,
    /// The screen where the pointer called the bar back.
    pub revealed: Option<isize>,
    pub game: bool,
    /// Windows is in Xbox mode, which has no place for a taskbar.
    xbox: bool,
    /// The taskbar of Explorer that knows of us.
    explorer: isize,
    rooms: taskbar::Rooms,
    visible: bool,
    /// How often the computer was measured since the numbers came into view.
    looks: u32,
    /// The player whose sound moves the bars.
    listening: Option<String>,
    /// Whether the volume of single programs can be seen.
    mixing: bool,
    /// Songs whose words were asked for, `None` until there is an answer.
    songs: HashMap<String, Option<Vec<Song>>>,
    /// The song to ask for next.
    wish: String,
    /// Whether somebody can see the words.
    sings: bool,
    used: (String, i64),
    /// The last notification shown, and when.
    said: (String, Instant),
    /// How many times in a row the screens could not be set up.
    failed: u32,
    /// How often in a row not everything could be painted.
    unpainted: u32,
    /// What the pill of an upright bar has said last, see `State::pill_news`.
    told: Option<String>,
    pub tray_click: Option<(usize, Instant)>,
    pub tray_hover: tray::Hover,
    /// Apps being started, how many windows each had before, and how many hops are left.
    starting: Vec<(String, usize, u32)>,
    pub switch_all: Vec<isize>,
    activation: Option<wins::Activation>,
    /// The windows by when they were used, the last one first. Also those that are in no list right now, because they
    /// are on another virtual desktop.
    pub recent: Vec<isize>,
    // What was copied; see `clips`.
    pub pasting: Option<crate::clips::Pasting>,
    pub flight: Option<crate::clips::Flight>,
    pub shots: smooth_core::stash::ShotOffers,
    /// The Start menu of Windows; see `start`.
    pub theirs: crate::start::Theirs,
    /// What Windows shows the volume in, and whether the pill does it instead.
    bubble: (isize, smooth_core::bubble::Bubble),
    keyboard_notice: smooth_core::keyboard::Notice,
    /// Where the sound went when it was last heard of.
    output: String,
    banner: smooth_core::banner::Banner,
    /// The last version of a screenshot that is being drawn on.
    pub sketch: Option<u64>,
    /// What is being dragged into another program.
    pub taking: Option<crate::clips::Taking>,
    /// Bring what is selected into view after the next painting.
    pub reveal: bool,
    /// One of our own events that was just written down, to scroll to.
    pub written: Option<usize>,
    apps_at: Option<Instant>,
    /// How long to wait before each further look at them, the next one last.
    apps_again: Vec<u64>,
    /// When the settings file was written that we know.
    config_at: Option<SystemTime>,
    devices: Devices,
    /// About updates, from one run to the next.
    memory: Memory,
    /// The pins the order of the apps was made for.
    pins_were: Vec<String>,
    /// Last local timestamp checked by `Tick::Minute`.
    reminded_at: i64,
    /// Last local timestamp checked for external calendar events.
    calendars_reminded_at: i64,
    /// Events already reminded as `(start, title)`, preventing duplicates on DST fallback or sync.
    reminded: HashSet<(i64, String)>,
    quit: bool,
}

pub fn file(name: &str) -> PathBuf {
    util::data_dir().join(name)
}

fn written(path: &Path) -> Option<SystemTime> {
    path.metadata().ok()?.modified().ok()
}

/// The battery, with the energy saver as Windows last told us (`State::saver`). Newer versions of Windows can have it on
/// while the flag that comes with the battery says it is off.
fn with_saver(b: Option<power::Battery>, told: u8) -> Option<power::Battery> {
    b.map(|b| power::Battery { saver: b.saver || told != 0, ..b })
}
fn power_source_changed(before: Option<power::Battery>, after: Option<power::Battery>) -> bool {
    before.map(|b| (b.plugged, b.saver)) != after.map(|b| (b.plugged, b.saver))
}
/// Both the pill and the player omit the progress line when the length is unknown.
fn progress_moves(playing: bool, position: f64, duration: f64) -> bool {
    playing && duration > 0.0 && position < duration
}

/// What a song is remembered by.
fn song_key(t: &media::Track) -> String {
    format!("{}\n{}", t.title, lyrics::lookup_artist(&t.app, &t.artist))
}

/// The names of the apps that share a program with others, for `tasks::match_window`.
fn shared(apps: &[os::apps::App]) -> Vec<&str> {
    apps.iter().map(|a| if a.shared { a.name.as_str() } else { "" }).collect()
}

impl App {
    pub fn new(run: Run) -> Result<App> {
        let _ = std::fs::create_dir_all(util::data_dir());
        let config_at = written(&file(CONFIG));
        let cfg = Config::load(&file(CONFIG));
        let look = util::system_look();
        win::register()?;
        let host = win::host()?;
        let (link, rx) = Link::new(host);
        let gfx = patiently(Gfx::new)?;
        gfx.shared.set_family(&cfg.look.font);
        let mut st = State::new(cfg, look);
        st.user = util::user_name();
        st.todos = store::load(&file(TODOS));
        st.own = store::load(&file(OWN));
        st.stash = store::load_with(&file(STASH), vault::unseal);
        st.stash.most = Some(st.cfg.feeds.remember);
        st.screen = store::load(&file(SCREEN));
        st.habits = store::load(&file(HABITS));
        st.contrast = util::contrast();
        st.battery = power::battery();
        st.claude_ready = crate::install::claude_ready();
        st.autostart = crate::install::autostart();
        st.installed = crate::install::installed();
        media::quiet(&st.cfg.pill.quiet);
        let to = Services {
            audio: audio::start(link.post(Msg::Sound)),
            media: media::start(link.post(Msg::Track), link.post(Msg::Players)),
            net: net::start(link.post(Msg::Net), link.post(|()| Msg::Device)),
            notes: st.cfg.reads_notifications().then(|| notify::start(link.post(Msg::Notes))),
            badges: st.cfg.bar.badges.then(|| badges::start(link.post(Msg::Numbers))),
            keyboard: None,
            desks: None,
            light: power::brightness(link.post(Msg::Screens)),
            power: power::schemes(link.post(Msg::Schemes)),
            stats: jobs::stats(&link),
            clips: jobs::clips(&link),
            loader: Loader::new(&link),
        };
        let writer = {
            let link = link.clone();
            store::Writer::new(move |p| link.send(Msg::NotSaved(p.to_path_buf())))
        };
        let start_now = st.now;
        let mut a = App {
            gfx,
            st,
            motion: Motion::default(),
            run,
            link,
            rx,
            host,
            to,
            screens: vec![],
            shown: Shown::default(),
            dirty: topic::ALL,
            switched: 0,
            microphones: false,
            watched: Default::default(),
            timers: vec![],
            next_track: None,
            unsaved: Unsaved::default(),
            writer,
            lister: wins::Lister::default(),
            icon_retries: Default::default(),
            walls: HashMap::new(),
            used_up: HashMap::new(),
            sources: vec![],
            agents: Default::default(),
            unanswered: None,
            blinks: Default::default(),
            hover: None,
            edge: None,
            dropping: false,
            peeked: None,
            pointer: None,
            last: (0, 0),
            switch_cursor: None,
            opened: None,
            switch_on: 0,
            finger: None,
            touched: None,
            keyboard: None,
            key_used: false,
            turned: 0,
            steps: Default::default(),
            flipped: None,
            grab: crate::input::Grab::None,
            focus_tray: false,
            focus: None,
            focus_name: String::new(),
            soft: false,
            before: 0,
            took_from_game: None,
            passing: None,
            active: false,
            tray_menu: None,
            covered: vec![],
            reached: vec![],
            revealed: None,
            game: false,
            xbox: false,
            explorer: taskbar::main_bar(),
            rooms: taskbar::Rooms::now(),
            visible: true,
            looks: 0,
            listening: None,
            mixing: false,
            songs: HashMap::new(),
            wish: String::new(),
            sings: false,
            used: (String::new(), util::now()),
            said: (String::new(), Instant::now()),
            failed: 0,
            unpainted: 0,
            told: None,
            tray_click: None,
            tray_hover: Default::default(),
            starting: vec![],
            switch_all: vec![],
            activation: None,
            recent: vec![],
            pasting: None,
            flight: None,
            shots: Default::default(),
            theirs: Default::default(),
            bubble: Default::default(),
            keyboard_notice: Default::default(),
            output: String::new(),
            banner: Default::default(),
            sketch: None,
            taking: None,
            reveal: false,
            written: None,
            apps_at: None,
            apps_again: vec![],
            config_at,
            devices: Devices { watched: false, fresh: false, next: Instant::now() },
            memory: store::load(&crate::update::memory_file()),
            pins_were: vec![],
            reminded_at: start_now,
            calendars_reminded_at: start_now,
            reminded: HashSet::new(),
            quit: false,
        };
        a.tidy();
        if a.st.stash.forget_codes() {
            a.unsaved.stash = true;
            a.after(Tick::Save, 1000);
        }
        crate::clips::sweep(&a.st.stash);
        a.look();
        a.windows();
        patiently(|| {
            a.gfx.recover();
            a.build()
        })?;
        // take_over reserves space after asking Explorer to hide its bar. Reserving it
        // in build would queue a strip helper per screen ahead of that request.
        a.take_over();
        // Everything else arrives while the bar is already there.
        a.banners();
        wins::watch(a.link.post(Msg::Windows));
        wins::watch_xbox(a.link.post(Msg::Xbox));
        os::privacy::watch(a.link.post(Msg::InUse));
        if a.st.cfg.alerts.downloads {
            os::downloads::watch(a.link.post(Msg::Downloaded));
        }
        os::apps::watch(a.link.post(|()| Msg::AppsChanged));
        let link = a.link.clone();
        // To the very end.
        std::mem::forget(os::files::watch(&util::data_dir(), move || link.send(Msg::DataChanged)));
        a.watch_sources();
        a.refresh_apps();
        os::wallpaper::watch(a.link.post(|()| Msg::DesktopChanged));
        a.wallpaper();
        a.power();
        let now = Instant::now();
        for t in [Tick::Minute, Tick::Weather, Tick::Calendars, Tick::Github, Tick::Limits, Tick::Agents, Tick::Look] {
            a.at(t, now);
        }
        a.look_at_keyboard();
        a.look_for_drives();
        a.arrived();
        if !a.st.cfg.general.welcomed && !run.hands_off {
            a.open(What::Welcome(0), None, None);
        }
        Ok(a)
    }

    // Time.

    /// Do this at `when`; an earlier appointment is kept.
    pub fn at(&mut self, t: Tick, when: Instant) {
        match self.timers.iter_mut().find(|x| x.0 == t) {
            Some(x) => x.1 = x.1.min(when),
            None => self.timers.push((t, when)),
        }
    }
    pub fn after(&mut self, t: Tick, ms: u64) {
        self.at(t, Instant::now() + Duration::from_millis(ms));
    }
    /// Do this `ms` from now, however often it was asked for before.
    pub fn later(&mut self, t: Tick, ms: u64) {
        self.cancel(t);
        self.after(t, ms);
    }
    pub fn cancel(&mut self, t: Tick) {
        self.timers.retain(|x| x.0 != t);
    }
    pub fn waiting(&self, t: Tick) -> bool {
        self.timers.iter().any(|x| x.0 == t)
    }

    pub fn main_loop(&mut self) {
        while !self.quit {
            let next = self.settle();
            // The compositor sends what was changed from inside `GetMessageW`. Waiting in any
            // other way, however similar, leaves its changes lying around until something else happens.
            unsafe {
                let mut m = MSG::default();
                let due = next.is_some_and(|t| t <= Instant::now());
                if !due {
                    let ms = next.map_or(60_000, |t| t.saturating_duration_since(Instant::now()).as_millis().min(60_000) as u32 + 1);
                    SetTimer(Some(util::hwnd(self.host)), 1, ms, None);
                    if !GetMessageW(&mut m, None, 0, 0).as_bool() {
                        self.quit = true;
                    }
                    // Without this the key that wakes us up types nothing.
                    let _ = TranslateMessage(&m);
                    DispatchMessageW(&m);
                }
                while PeekMessageW(&mut m, None, 0, 0, PM_REMOVE).as_bool() {
                    if m.message == WM_QUIT {
                        self.quit = true;
                    }
                    let _ = TranslateMessage(&m);
                    DispatchMessageW(&m);
                }
            }
            while let Some(e) = win::next() {
                self.event(e);
            }
            self.link.awake();
            while let Ok(m) = self.rx.try_recv() {
                self.message(m);
            }
            let now = Instant::now();
            let due: Vec<Tick> = self.timers.iter().filter(|t| t.1 <= now).map(|t| t.0).collect();
            for t in due {
                self.cancel(t);
                self.tick(t);
            }
        }
        self.leave();
        smooth_compose::let_go();
    }

    /// Repaint what changed and find out when something happens next.
    fn settle(&mut self) -> Option<Instant> {
        if self.dirty != 0 {
            if self.dirty & topic::TRAY != 0 {
                self.check_tray();
            }
            self.tell();
            self.aside();
            let dirty = std::mem::take(&mut self.dirty);
            self.refresh(dirty);
            if self.renew_tip() {
                self.refresh(topic::VIEW);
            }
        }
        if self.peeked.is_some_and(|h| !self.looks_at(h)) {
            self.end_peek();
        }
        let now = Instant::now();
        let mut next = None::<Instant>;
        for s in &mut self.screens {
            if let Some(t) = s.tick(now) {
                next = Some(next.map_or(t, |n| n.min(t)));
            }
        }
        // Scrolling paints on its own, without a refresh.
        self.fetch();
        self.timers.iter().map(|t| t.1).chain(next).chain(smooth_compose::rest(now)).min()
    }

    /// The pill of an upright bar says in full what has just begun, before it goes on in short.
    fn tell(&mut self) {
        let news = self.st.cfg.bar.edge.upright().then(|| self.st.pill_news()).flatten();
        if news != self.told {
            self.st.told_until = news.is_some().then(|| Instant::now() + TOLD);
            self.told = news;
        }
    }

    fn refresh(&mut self, dirty: u32) {
        let mut failed = false;
        let mut whole = dirty == topic::ALL;
        for s in &mut self.screens {
            failed |= s.refresh(&self.st, self.motion, &self.shown, dirty).is_err();
        }
        // The graphics device can be taken away at any time: a driver update, a crash, sleep.
        if failed && self.gfx.recover() {
            for s in &mut self.screens {
                s.recover_thumbs();
            }
            self.restyle();
            (failed, whole) = (false, true);
            for s in &mut self.screens {
                failed |= s.refresh(&self.st, self.motion, &self.shown, topic::ALL).is_err();
            }
        }
        if !failed {
            // Others may have been painted while the one that failed was not asked.
            if whole {
                self.unpainted = 0;
            }
        } else if self.unpainted < PAINT_AGAIN {
            // What has changed is forgotten by now, and a page may be half done, so everything starts over.
            self.after(Tick::Restyle, 250 << self.unpainted);
            self.unpainted += 1;
        }
        self.take_off();
        if std::mem::take(&mut self.reveal) {
            if let Some((n, slot)) = self.front() {
                let _ = self.screens[n].with(&self.st, self.motion, slot, |cx, s| {
                    let what = s.what.clone();
                    s.page.reveal(cx, &what)
                });
            }
        }
        if let Some(i) = self.written.take().and_then(|k| self.st.agenda(self.st.day).iter().position(|e| e.4 == Some(k))) {
            if let Some((n, slot)) = self.front() {
                let _ = self.screens[n].with(&self.st, self.motion, slot, |cx, s| {
                    let what = s.what.clone();
                    s.page.reveal_event(cx, &what, i)
                });
            }
        }
        self.check_focus();
        self.demand();
        self.aim();
        crate::uia::publish(self);
    }

    /// Load the pictures that were missing while painting.
    fn fetch(&mut self) {
        let wanted: Vec<String> = self.st.wanted.borrow_mut().drain().collect();
        if !wanted.is_empty() {
            self.thin_out();
        }
        for k in wanted {
            // Remember that it is on its way, or it would be asked for with every repaint.
            if self.st.icons.borrow_mut().insert(k.clone(), None).is_none() {
                let window = self.icon_window(&k);
                self.to.loader.load(k, window);
            }
        }
    }

    fn icon_window(&self, key: &str) -> Option<isize> {
        icon_window_for(&self.st.tasks, key, |id| self.st.profile(id).filter(|p| p.icon.is_empty()).map(|p| p.app.as_str()))
    }

    fn schedule_icon_retry(&mut self) {
        self.cancel(Tick::Icons);
        if let Some(when) = self.icon_retries.next_due() {
            self.at(Tick::Icons, when);
        }
    }

    /// Can one of these islands be seen on some screen? One that found no room there cannot. Next to a game it can, on
    /// another screen.
    fn shows(&self, which: impl Fn(Island) -> bool) -> bool {
        self.visible && self.screens.iter().any(|s| s.side == Side::Here && s.bar.iter().any(|b| which(b.0)))
    }
    /// Start and stop whatever costs something, depending on what is on show.
    fn demand(&mut self) {
        self.media_keys();
        let widget = match self.shown.panel.as_ref().map(|p| &p.what) {
            Some(What::Widget(i)) => Some(*i),
            _ => None,
        };
        // Nobody reads a panel while the screen is off, though it may still be open.
        if let Some(ms) = measure_every(self.shows(Island::meter), self.visible && widget.is_some_and(Island::meter), self.game, self.looks) {
            if !self.waiting(Tick::Stats) {
                self.after(Tick::Stats, ms);
            }
        } else {
            self.cancel(Tick::Stats);
            if std::mem::take(&mut self.looks) > 0 {
                let _ = self.to.stats.send(None);
            }
        }
        if !(self.st.cfg.status.seconds && self.st.cfg.status.shows(Symbol::Clock) && self.shows(|i| i == Island::Status)) {
            self.cancel(Tick::Clock);
        } else if !self.waiting(Tick::Clock) {
            self.after(Tick::Clock, 0);
        }
        self.look_at_devices();
        let mixing = match self.panel() {
            Some(What::Quick(Quick::Sound)) => true,
            Some(What::Quick(Quick::Main)) => self.st.mixer,
            Some(What::Home) => self.st.cfg.home.media && self.st.track.is_some(),
            Some(What::Player) => true,
            _ => false,
        };
        if mixing != std::mem::replace(&mut self.mixing, mixing) {
            let _ = self.to.audio.send(audio::Cmd::Watch(mixing));
        }
        let sings = self.sings();
        if sings && !self.sings {
            self.later(Tick::Line, 0);
        } else if let Some(ms) = self.next_line().filter(|_| sings) {
            self.later(Tick::Line, ms);
        } else {
            self.cancel(Tick::Line);
        }
        self.sings = sings;
        if self.st.cfg.bar.zone(Island::Desktops).is_none() && self.st.cfg.bar.scrolling != Scrolling::Desktops {
            self.to.desks = None;
        } else if self.to.desks.is_none() {
            self.to.desks = os::desks::watch(self.link.post(Msg::Desks));
        }
        // The second hand: a running timer, or a song that is being looked at.
        let card = self.music_card();
        let playing = self.st.track.as_ref().is_some_and(|t| t.playing);
        let running = self.st.timer.as_ref().filter(|t| t.paused.is_none()).map(|t| t.left());
        if let Some(left) = running {
            let ms = left.subsec_millis() as u64;
            let up = self.st.timer.as_ref().is_some_and(|t| t.counts_up());
            self.after(
                Tick::Second,
                if up {
                    1002 - ms
                } else if ms > 988 || left.is_zero() {
                    1
                } else {
                    ms + 2
                },
            );
        } else if (card || self.progress()) && self.st.track.as_ref().is_some_and(|t| progress_moves(t.playing, t.now(), t.duration)) {
            self.after(Tick::Second, 1000);
        }
        let light = self.tells_brightness();
        smooth_platform::indicator::replace(light, || self.link.post(Msg::Brightness));
        // When does what the pill shows run out?
        let now = Instant::now();
        let st = &self.st;
        let ends = [
            st.volume_until,
            st.keyboard_until,
            st.song_until,
            st.told_until,
            st.light.map(|l| l.1),
            st.hint.as_ref().map(|h| h.until),
            st.toast.as_ref().map(|t| t.until),
            st.code.as_ref().map(|c| c.until),
            st.shot.map(|s| s.until),
            st.gives_way(),
        ];
        if let Some(t) = ends.into_iter().flatten().filter(|t| *t > now).min() {
            self.cancel(Tick::Pill);
            self.at(Tick::Pill, t);
        }
        // Also during a game: a screen that it covers shows no wave, and the others are still looked at. While the keys of
        // the music are there, the wave is only away for a moment.
        let wave = self.st.keys.is_some() || self.screens.iter().any(|s| s.has_wave());
        let dance = self.visible && playing && !self.motion.reduced && !self.st.saving() && wave;
        let player = self.st.track.as_ref().filter(|_| dance).map(|t| t.app.clone());
        if player != self.listening {
            self.listening = player.clone();
            if let Some(app) = player {
                audio::listen(app, self.link.post(Msg::Levels));
            } else {
                audio::stop_listening();
                self.st.levels = [0.0; os::audio::BANDS];
                let time = if self.motion.reduced { Duration::from_millis(1) } else { Duration::from_millis(250) };
                for s in &self.screens {
                    s.levels(&[0.0; 5], time);
                }
            }
        }
    }

    fn tick(&mut self, t: Tick) {
        match t {
            Tick::StartGroup => self.arm_start_group(),
            Tick::Minute => {
                self.st.now = util::local_now();
                let was_day = self.reminded_at.div_euclid(86_400);
                let last = std::mem::replace(&mut self.reminded_at, self.st.now);
                self.remind_between(last, self.st.now, true);
                self.dirty |= topic::CLOCK | topic::AGENDA;
                if self.st.now.div_euclid(86_400) != was_day {
                    self.dirty |= topic::GITHUB;
                    if !self.st.cfg.feeds.github.is_empty() {
                        self.later(Tick::Github, 0);
                    }
                }
                self.power();
                self.look_at_keyboard();
                self.screen_time();
                self.expire_clips();
                let into = SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_or(0, |d| d.subsec_millis());
                self.after(Tick::Minute, ms_until_next_minute(self.st.now, into));
            }
            Tick::Clock => {
                self.st.now = util::local_now();
                self.dirty |= topic::SECOND;
                // Right when the second changes, or the clock would now and then skip one.
                let into = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_or(0, |d| d.subsec_millis());
                self.after(Tick::Clock, 1005 - into as u64);
            }
            Tick::Second => {
                if self.st.timer.as_ref().is_some_and(|t| t.over()) {
                    self.timer_done();
                }
                // Include the final tick that draws the completed line, even when no further tick is due.
                let song = self.st.track.as_ref().is_some_and(|t| t.playing && t.duration > 0.0) && (self.progress() || self.music_card());
                self.dirty |= topic::TIMER | if song { topic::MEDIA } else { 0 };
            }
            Tick::Stats => {
                self.looks = self.looks.saturating_add(1);
                let widget = match self.shown.panel.as_ref().map(|p| &p.what) {
                    Some(What::Widget(i)) => Some(*i),
                    _ => None,
                };
                let (disk, gpu) = (self.shows(|i| i == Island::Disk), self.shows(|i| i == Island::Gpu));
                let (disks, card) = (widget == Some(Island::Disk), widget == Some(Island::Gpu));
                let ask = stats::Ask {
                    disks: disks || disk,
                    disk_activity: disks || disk && self.st.cfg.bar.disk == DiskShows::Activity,
                    adapter: self.st.cfg.bar.adapter.clone(),
                    gpu: card || gpu,
                    card: self.st.cfg.bar.card.clone(),
                    celsius: card || gpu && self.st.cfg.bar.gpu == GpuShows::Temperature,
                    top: match widget {
                        Some(Island::Memory) => Some(stats::By::Memory),
                        Some(Island::Cpu) => Some(stats::By::Cpu),
                        Some(Island::Gpu) => Some(stats::By::Gpu),
                        _ => None,
                    }
                    .map(|by| (by, self.st.wins.iter().map(|w| w.pid).collect())),
                };
                let _ = self.to.stats.send(Some(ask));
            }
            Tick::Song => {
                let t = self.next_track.take();
                self.track(t);
            }
            Tick::Pill => {
                let now = Instant::now();
                let hovered = self.hover.and_then(|(w, slot, _)| {
                    let s = self.screens.iter().find(|s| s.input == w)?;
                    s.surface(slot).is_some_and(|f| matches!(f.what, What::Island(Island::Pill) | What::Note)).then_some((s.m.id, slot))
                });
                expire_toast(&mut self.st, hovered, now);
                if self.st.code.as_ref().is_some_and(|c| c.until <= now) {
                    self.st.code = None;
                    if self.soft && self.panel() == Some(&What::Code) {
                        self.close(false);
                    }
                }
                self.shot_expires();
                self.dirty |= topic::PILL | topic::NOTES;
            }
            Tick::Paste => self.go_on_pasting(),
            Tick::Land => self.land(),
            Tick::Banner => {
                if self.banner.missed() {
                    wins::let_banner();
                }
            }
            Tick::Level => self.level(),
            Tick::Rested => crate::uia::publish(self),
            Tick::Windows | Tick::Newcomer => {
                self.windows();
                self.look_around();
            }
            Tick::Activation => {
                if let Some(request) = self.activation.take() {
                    self.check_activation(request.check());
                }
            }
            Tick::Icons => {
                if !self.visible {
                    return;
                }
                let due = due_icon_reloads(&self.st.icons.borrow(), &mut self.icon_retries, Instant::now());
                for k in due {
                    let window = self.icon_window(&k);
                    self.to.loader.load(k, window);
                }
                self.schedule_icon_retry();
            }
            Tick::Passing => {
                if let Some(p) = self.passing.take() {
                    let ours = self.screens.iter().any(|s| s.input == p.holder);
                    if ours && wins::foreground() == p.holder && self.shown.panel.is_none() && wins::exists(p.before) {
                        self.activate(p.before);
                    }
                }
            }
            Tick::Haul => self.haul(),
            Tick::Look => {
                // Win+Shift+Arrow moves a window to another screen without a word.
                let own = self.screens.len() > 1 && self.st.cfg.bar.apps_on != AppsOn::Everywhere;
                if own && self.st.wins.iter().any(|w| wins::monitor_of(w.hwnd) != w.monitor) {
                    self.windows();
                }
                self.look_around();
                // Explorer does not always say so when a strip is gone.
                for s in &mut self.screens {
                    s.check_strip(&self.st);
                }
                if self.to.keyboard.is_some() {
                    // Over a program that runs as administrator no keys are heard.
                    self.look_at_keyboard();
                }
                self.after(Tick::Look, self.pause());
            }
            Tick::Regain => {
                // It did not come back, so the panel would stay open without it.
                let front = wins::foreground();
                if self.shown.panel.is_some() && !self.soft && !self.panel().is_some_and(in_the_middle) && !self.screens.iter().any(|s| s.input == front) {
                    self.close(false);
                }
            }
            Tick::Cover => taskbar::cover_again(),
            Tick::Tip => self.show_tip(),
            Tick::Peek => self.peek_now(),
            Tick::Line => self.dirty |= topic::MEDIA,
            Tick::Lyrics => self.ask_lyrics(),
            // Nothing may change between press and release.
            Tick::Keys if !matches!(self.grab, crate::input::Grab::None) => self.after(Tick::Keys, 140),
            Tick::Keys => {
                if let Some((monitor, width)) = self.over_music() {
                    self.st.keys = Some(Keys { monitor, width, hold: false });
                    self.dirty |= topic::PILL;
                }
            }
            Tick::Unhover => {
                if self.soft && self.shown.menu.is_none() && matches!(self.grab, crate::input::Grab::None) {
                    self.close(false);
                }
            }
            Tick::Reveal => {
                // A window may have come into the corner by now.
                self.look_around();
                if let Some(s) = self.screens.iter().find(|s| s.side != Side::Here && !self.covered.contains(&s.m.id) && self.at_edge(s)) {
                    self.revealed = Some(s.m.id);
                    self.look_around();
                }
            }
            Tick::Hold => self.finger_held(),
            Tick::Hop => self.hop(),
            Tick::Switcher => self.open_switcher(),
            Tick::Apps => {
                self.apps_at = None;
                self.refresh_apps();
                if let Some(ms) = self.apps_again.pop() {
                    self.after(Tick::Apps, ms);
                }
            }
            Tick::Files => {
                let q = self.st.query(Field::Search).trim().to_string();
                if self.st.cfg.search.files && q.chars().count() >= 2 {
                    jobs::files(&self.link, q, self.st.cfg.search.everything);
                }
            }
            Tick::Towns => {
                let q = self.st.draft(Field::Town).trim().to_string();
                if q.chars().count() >= 2 {
                    jobs::towns(&self.link, &q);
                }
            }
            Tick::Rescan => {
                let cmd = match self.panel() {
                    Some(What::Quick(Quick::Wifi)) => net::Cmd::Scan,
                    Some(What::Quick(Quick::Bluetooth)) => net::Cmd::Devices,
                    _ => return,
                };
                let _ = self.to.net.send(cmd);
                self.after(Tick::Rescan, 10_000);
            }
            Tick::Night => {
                if let Some(on) = self.st.night {
                    os::night::switch(on);
                }
                self.st.night = os::night::get();
                self.dirty |= topic::POWER;
            }
            Tick::Devices => {
                let _ = self.to.net.send(net::Cmd::Devices);
                // A headset only tells its battery some time after it has connected.
                let secs = if std::mem::take(&mut self.devices.fresh) { 15 } else { 600 };
                self.devices.next = Instant::now() + Duration::from_secs(secs);
                self.look_at_devices();
            }
            Tick::Weather => {
                if let Some(t) = &self.st.cfg.weather.town {
                    jobs::weather(&self.link, t, self.st.cfg.weather.air);
                    self.after(Tick::Weather, 30 * 60_000);
                }
            }
            Tick::Calendars => {
                let urls = self.st.cfg.feeds.calendars.clone();
                if !urls.is_empty() {
                    jobs::calendars(&self.link, urls);
                    self.after(Tick::Calendars, 30 * 60_000);
                }
            }
            Tick::Github => {
                if !self.st.cfg.feeds.github.is_empty() {
                    jobs::github(&self.link, &self.st.cfg.feeds.github);
                    // On the bar it is looked at all the time.
                    let minutes = if self.st.cfg.bar.zone(Island::Github).is_some() { 15 } else { 60 };
                    self.after(Tick::Github, minutes * 60_000);
                }
            }
            Tick::Limits => {
                let by = match self.panel() {
                    Some(What::Widget(Island::Ai) | What::Settings(Page::Ai)) => Audience::Panel,
                    _ if self.shows(|i| i == Island::Ai) => Audience::Bar,
                    _ => Audience::Nobody,
                };
                jobs::limits(&self.link, &self.st.cfg.ai, by);
                self.after(Tick::Limits, if self.st.cfg.bar.zone(Island::Ai).is_some() { 60_000 } else { 600_000 });
            }
            Tick::Agents => {
                Maker::ALL.into_iter().for_each(|by| self.look_at_agents(by));
                if self.st.cfg.alerts.any_agents() {
                    self.after(Tick::Agents, self.pause());
                }
            }
            Tick::Update => {
                if self.st.cfg.general.updates {
                    if !self.st.update.busy() {
                        crate::update::look(&self.link);
                    }
                    self.after(Tick::Update, LOOK);
                }
            }
            Tick::Clean if self.st.update.busy() => {}
            Tick::Clean => crate::update::clean(),
            Tick::Save => self.save(),
            Tick::Reread => self.reread(),
            Tick::Restyle => self.restyle(),
            // Everything is built anew for another size, which would pull a slider from under the pointer.
            Tick::Settled if matches!(self.grab, crate::input::Grab::Slide(..)) => self.after(Tick::Settled, 300),
            Tick::Settled => {
                if let Some(size) = self.st.size.take() {
                    self.set(|c| c.general.size = size);
                }
                self.reserve();
                self.look_around();
            }
            Tick::Display => self.rebuild(),
            // Not while Explorer still has a screen to go.
            Tick::Rooms if !taskbar::calm(Duration::from_millis(100)) => self.after(Tick::Rooms, 100),
            Tick::Rooms => self.rooms.follow(),
            Tick::Drives => self.look_for_drives(),
            Tick::Trim => {
                if self.shown.panel.is_none() {
                    self.thin_out();
                    self.gfx.trim();
                    util::give_back();
                }
            }
            Tick::TrayClick => {
                self.tray_click = None;
                let ours = self.screens.iter().any(|s| s.input == wins::foreground());
                if !ours && !self.soft && self.tray_menu.is_none() && self.panel().is_some_and(|p| matches!(p, What::Quick(_) | What::Widget(Island::Tray))) {
                    self.close(false);
                }
            }
            Tick::TrayMenu => self.tray_foreground(true),
            Tick::Start => self.replace_start(),
            Tick::Answer => {
                if let Some((id, _)) = self.unanswered.take().filter(|u| u.1 == wins::foreground()) {
                    self.bring_any(&id);
                }
            }
            Tick::Blinks => {
                if self.blinks.rest(Instant::now()) {
                    self.after(Tick::Blinks, REST.as_millis() as u64);
                }
                let blinks = &self.blinks;
                self.st.blinking.retain(|_, i| blinks.on(&(i.hwnd, i.uid)));
                self.dirty |= topic::APPS;
            }
        }
    }

    // What the system says.

    fn event(&mut self, e: Ev) {
        match e {
            Ev::Active(h, on) => {
                if !self.screens.iter().any(|s| s.input == h) {
                    return;
                }
                self.active = on;
                if self.tray_menu.is_some() {
                    self.tray_foreground(false);
                    return;
                }
                // The first click on an icon may bring its program forward; the second one still needs the icon.
                if !on && self.tray_click.is_some() {
                    return;
                }
                // Clicking anywhere else closes what is open. If it is on another screen, the keyboard has only gone there.
                let here = |p: &Option<Panel>| p.as_ref().is_some_and(|p| self.screen(p.monitor).is_none_or(|s| s.input == h));
                // What is in the middle of the screen is a window of its own, and stays next to the others.
                if !on && !self.soft && here(&self.shown.panel) && !self.panel().is_some_and(in_the_middle) {
                    // Only once: a game that wants the keyboard back must get it.
                    let opened = self.took_from_game.take().map(|t| t.elapsed());
                    if lost_to_nobody(opened, wins::minimized(self.before), clicked()) {
                        win::focus(h);
                        self.after(Tick::Regain, 500);
                        return;
                    }
                    self.close(false);
                } else if !on {
                    if here(&self.shown.menu) {
                        self.close_menu();
                    }
                    if matches!(self.panel(), Some(What::Settings(_) | What::Welcome(_))) {
                        // What is typed now goes elsewhere.
                        self.set_field(None);
                    }
                }
            }
            Ev::Shell(code, h) => self.shell(code, h),
            Ev::Clipboard => {
                if self.st.cfg.feeds.clipboard {
                    let _ = self.to.clips.send(());
                }
            }
            Ev::Settings(what) => {
                // SPI_SETDESKWALLPAPER
                if what == 0x14 {
                    self.wallpaper();
                }
                // SPI_SETWORKAREA
                if what == 0x2F && !self.run.trial {
                    self.later(Tick::Rooms, 200);
                }
                let dark = util::all_dark();
                if std::mem::replace(&mut self.st.all_dark, dark) != dark {
                    self.dirty |= topic::POWER;
                }
                let (look, contrast) = (util::system_look(), util::contrast());
                if (look, contrast) != (self.st.look, self.st.contrast) {
                    (self.st.look, self.st.contrast) = (look, contrast);
                    self.look();
                    self.restyle();
                    self.wallpaper();
                }
                self.region();
                self.look_at_keyboard();
                self.after(Tick::Display, 400);
            }
            // Each of our windows hears about it, but that is quickly done.
            Ev::Environment => util::thread("environment", util::renew_environment),
            Ev::Display => self.after(Tick::Display, 400),
            Ev::TimeChange => {
                self.after(Tick::Minute, 0);
                if self.waiting(Tick::Clock) {
                    self.after(Tick::Clock, 0);
                }
                if !self.st.cfg.feeds.calendars.is_empty() {
                    self.later(Tick::Calendars, 1000);
                }
            }
            Ev::Plugged => self.after(Tick::Drives, 500),
            Ev::Resumed => {
                self.after(Tick::Display, 800);
                self.after(Tick::Minute, 0);
                for t in [Tick::Weather, Tick::Calendars, Tick::Github] {
                    self.later(t, 8000);
                }
                let _ = self.to.net.send(net::Cmd::Refresh);
                self.device_came(3000);
                self.power();
                self.refresh_power();
            }
            Ev::Visible(on) => {
                self.screen_time();
                self.visible = on;
                self.look_at_keyboard();
                self.dirty |= topic::CLOCK;
                if on {
                    self.after(Tick::Display, 1500);
                    self.after(Tick::Look, 0);
                    self.schedule_icon_retry();
                    if self.st.cfg.alerts.any_agents() {
                        self.after(Tick::Agents, 0);
                    }
                }
            }
            Ev::Power => {
                if self.power() {
                    self.refresh_power();
                }
            }
            Ev::Saver(bit, on) => {
                let was = self.st.saving();
                self.st.saver = self.st.saver & !bit | if on { bit } else { 0 };
                if self.st.saving() != was {
                    self.look();
                    self.restyle();
                    self.wallpaper();
                }
                if self.power() {
                    self.refresh_power();
                }
            }
            Ev::Plan => {
                let _ = self.to.power.send(power::Pick::Refresh);
            }
            Ev::Brightness(v) => {
                let was = self.st.bright.replace(v);
                smooth_platform::indicator::told(v, was.is_some_and(|b| b != v));
                // The slider in the panel follows.
                if matches!(self.panel(), Some(What::Quick(_))) && !matches!(&self.grab, crate::input::Grab::Slide(Slide::Brightness(_), ..)) {
                    let _ = self.to.light.send(power::Cmd::Refresh);
                }
                if was.is_none() {
                    self.dirty |= topic::VIEW;
                }
            }
            Ev::Explorer => {
                // Each of our windows hears this, and also when the tray asks programs for their icons. Every strip that is
                // given back and asked for again moves maximised windows and the icons of the desktop.
                let now = taskbar::main_bar();
                if now != 0 && std::mem::replace(&mut self.explorer, now) != now {
                    smooth_platform::indicator::wake();
                    win::rehook();
                    // A new taskbar knows nothing about the old one, nor about our strips.
                    if !self.run.trial {
                        taskbar::cover_again();
                    }
                    for s in &mut self.screens {
                        s.forget_strip();
                    }
                    self.reserve();
                    self.after(Tick::Windows, 40);
                }
                self.after(Tick::Cover, 1500);
            }
            Ev::Strip => {
                for s in &mut self.screens {
                    s.check_strip(&self.st);
                }
            }
            Ev::Ending => {
                self.screen_time();
                self.save_now();
            }
            Ev::Call(Call::Quit) => self.quit(),
            Ev::Call(Call::Show) => self.open(What::Settings(Page::General), None, None),
            Ev::Drop(h, load, at, files, pictures, text) => self.dropped(h, load, at, files, pictures, text),
            Ev::Drag(h, load, at) => self.dragged(h, load, at),
            Ev::Ask(h, n, a) => self.asked(h, n, a),
            e => self.input(e),
        }
    }

    fn shell(&mut self, code: u32, h: isize) {
        /// The title or the icon of a window is another one.
        const REDRAW: u32 = 6;
        const FLASH: u32 = 0x8006;
        const LANGUAGE: u32 = 8;
        if code == LANGUAGE {
            return self.look_at_keyboard();
        }
        if code == FLASH && self.pass_to(h) {
            return;
        }
        if code == FLASH {
            let root = wins::root_owner(h);
            let front = wins::foreground();
            let front_root = if front != 0 { wins::root_owner(front) } else { 0 };
            let front_is_ours = self.screens.iter().any(|s| s.input == front || s.input == front_root);
            let flashing_app = self.st.owner.get(&h).cloned();
            let front_pid = if front != 0 && !front_is_ours && !self.st.owner.contains_key(&front_root) && !self.st.owner.contains_key(&front) { wins::app_pid(front) } else { 0 };
            let active_app = active_app_id(&self.st, front, front_root, front_is_ours, front_pid);
            match flash_action(h, root, self.st.active, front, front_root, flashing_app.as_deref(), active_app.as_deref()) {
                FlashAction::Ignore => {}
                action => {
                    if self.st.attention.insert(h) {
                        // Only a window on the bar has an icon to mark. Others may flash all day, as a hidden one of WSL does every second.
                        if let Some(id) = flashing_app {
                            self.dirty |= topic::APPS;
                            if action == FlashAction::Notify {
                                self.poke(&self.st.icon_of(&id, h), Poke::Hop(LEAP));
                                self.flashes(&id);
                            }
                        }
                    }
                }
            }
            return;
        }
        if may_come_later(code, self.st.owner.contains_key(&h)) {
            self.later(Tick::Newcomer, 1000);
        }
        if ACTIVATED.contains(&code) {
            self.activated();
            // Nothing of ours goes above what has just taken the whole screen: a game may lose it again over that. Nor above the
            // picture a screenshot tool has put there, or what is open would be seen twice.
            let full = wins::fullscreen(wins::foreground());
            for s in self.screens.iter().filter(|s| full != Some(s.m.id) && !wins::hidden(s.input, s.m.id)) {
                // A tray app's own popup must be free to appear over Quick settings.
                if !self.tray_menu.as_ref().is_some_and(|menu| menu.input == s.input) {
                    s.raise();
                }
            }
        }
        // Some programs count in their title, many times a second. A window that is not known yet cannot wait: it may have
        // had no title until now.
        let only_words = code == REDRAW && self.st.owner.contains_key(&h);
        self.after(Tick::Windows, if only_words { 500 } else { 40 });
    }
    /// How long until the next look at something that does not say when it changes. While nobody can see the screen that
    /// is seldom, but not never.
    fn pause(&self) -> u64 {
        if self.visible {
            2000
        } else {
            30_000
        }
    }
    /// One has connected or left, or may have. See to it after `ms`.
    fn device_came(&mut self, ms: u64) {
        (self.devices.next, self.devices.fresh) = (Instant::now() + Duration::from_millis(ms), true);
        self.cancel(Tick::Devices);
        self.look_at_devices();
    }
    /// The rings for batteries hear at once who comes and goes. What is left in them is read now and then, while they are seen.
    fn look_at_devices(&mut self) {
        let on = self.st.cfg.status.devices && self.visible;
        if on != self.devices.watched {
            (self.devices.watched, self.devices.next) = (on, Instant::now());
            let _ = self.to.net.send(net::Cmd::WatchDevices(on));
        }
        if on && self.shows(|i| i == Island::Status) && !self.game {
            self.at(Tick::Devices, self.devices.next);
        } else {
            self.cancel(Tick::Devices);
        }
    }
    /// See what is plugged in, if anybody wants to know.
    fn look_for_drives(&self) {
        if self.st.cfg.quick.drives {
            jobs::drives(&self.link);
        }
    }
    /// See what the window in front is typed into with, if anybody can see the answer.
    pub fn look_at_keyboard(&mut self) {
        let on = self.st.cfg.status.keyboard != Shows::Never && self.st.cfg.status.names_keyboard(&keyboard::ids());
        let seen = on && self.visible && !self.game;
        let two_ways = self.st.keyboard.layouts.iter().any(|l| smooth_core::keyboard::writes_two_ways(l.id));
        keys::LANGUAGE.store(seen as u8 + (seen && two_ways) as u8, Relaxed);
        if !on {
            if self.to.keyboard.take().is_some() {
                self.st.keyboard = Default::default();
                self.keyboard_notice = Default::default();
                self.dirty |= topic::KEYBOARD;
            }
            return;
        }
        if seen {
            // Our menu has the keyboard only for a moment, and is about the window behind it.
            let window = if self.shown.menu.is_some() && self.before != 0 { self.before } else { wins::foreground() };
            self.ask_keyboard(keyboard::Ask::Look(window));
        }
    }
    fn ask_keyboard(&mut self, a: keyboard::Ask) {
        let to = self.to.keyboard.get_or_insert_with(|| keyboard::start(self.link.post(Msg::Keyboard)));
        let _ = to.send(a);
    }
    /// The user pressed a layout shortcut.
    pub fn language_key(&mut self) {
        self.keyboard_notice.ask();
        self.look_at_keyboard();
    }
    /// Let a window type with another layout.
    pub fn type_with(&mut self, window: isize, id: isize) {
        self.keyboard_notice.ask();
        self.ask_keyboard(keyboard::Ask::Choose(window, id));
    }
    /// The next one for the window in front, or the one before.
    pub fn next_layout(&mut self, by: i32) {
        self.keyboard_notice.ask();
        self.ask_keyboard(keyboard::Ask::Next(wins::foreground(), by));
    }
    fn typed_with(&mut self, now: keyboard::Now) {
        let was = std::mem::replace(&mut self.st.keyboard, now);
        let now = &self.st.keyboard;
        let show = self.keyboard_notice.show(was.window, was.id, now.window, now.id, Instant::now());
        // Another window may well have another language, or Windows may apply it moments after switching. That is no news, only a change is.
        if self.st.cfg.status.keyboard_pill && show {
            let name = now.layout().map_or(String::new(), |l| l.name.clone());
            self.st.hush();
            self.st.keyboard_until = Some(Instant::now() + Duration::from_millis(1500));
            crate::uia::announce(self, &name);
        }
        if self.st.keyboard.refused {
            self.say(tr("Keyboard language"), tr("That did not work"));
        }
        self.dirty |= topic::KEYBOARD;
    }
    /// Something is about to be started: its window is to have the keyboard.
    pub fn expect(&mut self) {
        let known = self.st.wins.iter().filter(|w| !w.minimized).map(|w| w.hwnd).collect();
        let holder = wins::foreground();
        self.passing = Some(Passing { holder, before: self.before, known });
        // Started from the bar, the keyboard is with another program, where somebody may go on typing.
        let ours = self.screens.iter().any(|s| s.input == holder);
        self.later(Tick::Passing, if ours { 15_000 } else { 5000 });
        wins::let_forward();
    }
    /// This is the window that was started, or one that wants to come forward and may not.
    fn pass_to(&mut self, h: isize) -> bool {
        let Some(p) = self.passing.take() else { return false };
        self.cancel(Tick::Passing);
        // Somebody else has the keyboard by now, most likely the right one.
        let still = wins::foreground() == p.holder && h != p.holder;
        if still {
            self.activate(h);
        }
        still
    }
    /// Tell Windows where the icons of the windows are, so that they go there when they are minimised.
    fn aim(&self) {
        let ours = self.st.cfg.general.replace_taskbar && !self.run.trial && self.visible && !self.game;
        let at = |w: &wins::Win| {
            let monitor = if self.st.cfg.bar.all_screens { w.monitor } else { self.st.main };
            let icon = self.screens.iter().find(|s| s.m.id == monitor)?.icon(self.st.owner.get(&w.hwnd)?)?;
            Some((w.hwnd, icon))
        };
        win::aim(self.st.wins.iter().filter(|_| ours).filter_map(at).collect());
    }
    /// Let the icon of an app feel something, wherever it can be seen.
    pub fn poke(&mut self, id: &str, p: Poke) {
        // It was pressed, so at least it has to come back.
        let p = if self.st.cfg.bar.hop { p } else { Poke::Up };
        for s in self.screens.iter_mut().filter(|s| s.side == Side::Here) {
            let _ = s.with(&self.st, self.motion, Slot::Bar(Island::Apps), |cx, s| s.page.poke(cx, id, p));
        }
    }
    /// The icon hops until the app has a new window, or it takes too long.
    pub fn starts(&mut self, id: &str) {
        let had = self.open_windows(id);
        self.starting.retain(|s| s.0 != id);
        // An app that is open already may only come to the front.
        self.starting.push((id.into(), had, if had > 0 { 2 } else { 8 }));
        self.later(Tick::Hop, 0);
    }
    fn open_windows(&self, id: &str) -> usize {
        self.st.tasks.iter().find(|t| t.id == id).map_or(0, |t| t.windows.len())
    }
    fn hop(&mut self) {
        let mut list = std::mem::take(&mut self.starting);
        list.retain_mut(|(id, had, left)| {
            let on = *left > 0 && self.open_windows(id) <= *had;
            if on {
                *left -= 1;
                self.poke(id, Poke::Hop(LEAP));
            }
            on
        });
        self.starting = list;
        let time = self.motion.hop();
        if !self.starting.is_empty() && !time.is_zero() {
            self.after(Tick::Hop, time.as_millis() as u64 + 40);
        }
    }
    /// Another window came to the front.
    fn activated(&mut self) {
        let front = wins::foreground();
        let h = wins::root_owner(front);
        if self.screens.iter().any(|s| s.input == h) || h == 0 {
            return;
        }
        // A window can belong to another one and still have a place of its own in the list.
        let h = if self.st.wins.iter().any(|w| w.hwnd == front) { front } else { h };
        smooth_core::tasks::used(&mut self.recent, h);
        let mut cleared = self.st.attention.remove(&h);
        if front != h {
            cleared |= self.st.attention.remove(&front);
        }
        if self.st.active != h {
            self.screen_time();
            self.st.active = h;
            if let Some(id) = self.st.owner.get(&h) {
                self.st.blinking.remove(id);
            }
            self.dirty |= topic::APPS;
        } else if cleared {
            self.dirty |= topic::APPS;
        }
        // The time goes to the browser, not to a profile that may be gone tomorrow.
        self.used.0 = self.st.owner.get(&h).map(|id| self.st.profile(id).map_or(id, |p| &p.app).clone()).unwrap_or_default();
    }

    fn track(&mut self, t: Option<media::Track>) {
        let st = &mut self.st;
        match t.as_ref().and_then(|t| t.cover.as_ref()) {
            Some(p) if st.cover.as_ref().is_some_and(|c| std::sync::Arc::ptr_eq(&c.0, p)) => {}
            Some(p) => {
                let tint = smooth_core::color::accent(&p.rgba());
                st.cover = Some((p.clone(), Bitmap::new(p.w, p.h, p.bgra.clone()), tint));
            }
            None => st.cover = None,
        }
        // Whoever points at the pill sees the song, and it is not to jump under the pointer.
        if let Some(d) = st.song_news(t.as_ref()).filter(|_| st.keys.is_none()) {
            st.song_until = Some(Instant::now() + d);
            for s in &self.screens {
                s.land(Island::Pill, self.motion);
            }
        }
        st.silent = t.as_ref().filter(|t| !t.playing).map(|_| st.silent.unwrap_or_else(Instant::now));
        st.track = t;
        self.dirty |= topic::MEDIA;
        self.lyrics();
        if self.st.track.is_none() && self.panel() == Some(&What::Player) {
            self.close(false);
        }
    }

    pub fn message(&mut self, m: Msg) {
        let st = &mut self.st;
        match m {
            Msg::Key(k) => self.key(k),
            Msg::Players(players) => {
                st.players = players;
                self.dirty |= topic::PLAYERS;
            }
            Msg::Track(t) => {
                if st.between_songs(t.as_ref(), self.shown.panel.is_some() || st.keys.is_some()) {
                    self.next_track = t;
                    self.after(Tick::Song, 350);
                } else {
                    self.cancel(Tick::Song);
                    self.track(t);
                }
            }
            Msg::Songs(key, found) => {
                if found.is_some() {
                    self.songs.insert(key, found);
                } else {
                    self.songs.remove(&key);
                    if self.st.music().is_some_and(|t| song_key(t) == key) {
                        // Not at once, or a server in trouble would hear from us all the time.
                        self.wish = key;
                        self.later(Tick::Lyrics, 60_000);
                    }
                }
                self.lyrics();
            }
            Msg::Levels(v) => {
                let playing = st.track.as_ref().is_some_and(|t| t.playing);
                let Some(v) = active_levels(self.listening.is_some(), playing, v) else { return };
                st.levels = v;
                let flat = v == [0.0; os::audio::BANDS];
                for s in self.screens.iter().filter(|s| flat || s.has_wave()) {
                    s.levels(&v, Duration::from_millis(60));
                }
            }
            Msg::Sound(mut s) => {
                let louder = s.stepped.take().and_then(|(exe, v)| Some((st.owner.get(&st.wins.iter().find(|w| w.exe == exe)?.hwnd)?.clone(), v)));
                // While a slider is being dragged it knows better.
                let mine = matches!(&self.grab, crate::input::Grab::Slide(Slide::Volume | Slide::App(_), ..));
                if !mine && st.sound != s {
                    let turned = st.sound.device == s.device && (st.sound.volume, st.sound.muted) != (s.volume, s.muted);
                    smooth_platform::indicator::volume_ends(s.volume <= 0.0 || s.volume >= 1.0);
                    st.sound = s;
                    self.dirty |= topic::SOUND;
                    // The first news only says how things are.
                    let there = std::mem::replace(&mut self.output, self.st.sound.device.clone());
                    if let Some(d) = self.st.sound.devices.iter().find(|d| !there.is_empty() && d.id != there && d.id == self.st.sound.device) {
                        let (glyph, name) = (if d.headphones { g::HEADPHONES } else { g::SPEAKER }, d.name.clone());
                        self.hint(glyph, &name, "");
                    }
                    if turned && self.bubble.1.volume(Instant::now()) {
                        self.instead_of_bubble();
                    }
                }
                if louder.is_some() {
                    self.volume_shown();
                    self.st.louder = louder;
                }
            }
            // One connection is reported many times.
            Msg::Device => self.device_came(1500),
            Msg::Brightness(v) => {
                if self.tells_brightness() {
                    self.brightness_shown(v);
                }
            }
            Msg::Net(mut n) => {
                if n.switched != self.switched {
                    n.keep_switches(&st.net);
                }
                if st.net != n {
                    st.net = n;
                    self.dirty |= topic::NET;
                }
            }
            Msg::Screens(v) => {
                if !matches!(&self.grab, crate::input::Grab::Slide(Slide::Brightness(_), ..)) {
                    st.screens = v;
                    self.dirty |= topic::SOUND;
                }
            }
            Msg::Schemes((mode, plans)) => {
                if (st.mode, &st.plans) != (mode, &plans) {
                    (st.mode, st.plans) = (mode, plans);
                    self.dirty |= topic::POWER;
                }
            }
            Msg::InUse(v) => {
                st.in_use = v;
                self.dirty |= topic::PRIVACY;
            }
            Msg::Xbox(on) => {
                if self.xbox != on {
                    self.xbox = on;
                    self.reserve();
                    self.look_around();
                }
            }
            // It may still be on its way when nobody wants to know any more.
            Msg::Keyboard(now) if self.to.keyboard.is_some() => self.typed_with(now),
            Msg::Keyboard(_) => {}
            Msg::Desks(d) => {
                self.st.desks = d;
                self.dirty |= topic::APPS;
            }
            Msg::Notes(e) => self.notes(e),
            Msg::Tray(e) => self.tray(e),
            Msg::Numbers(n) => {
                st.numbers = n;
                self.dirty |= topic::APPS;
            }
            Msg::NotSaved(p) => self.not_saved(&p),
            Msg::Windows(wins::Change::List) => self.after(Tick::Windows, 40),
            Msg::Windows(wins::Change::Foreground) => {
                self.tray_foreground(false);
                self.replace_start();
                self.keyboard_notice.foreground(wins::foreground(), Instant::now());
                self.look_at_keyboard();
                let front = wins::root_owner(wins::foreground());
                let known = self.st.owner.contains_key(&front);
                let ours = front == 0 || self.screens.iter().any(|s| s.input == front);
                if smooth_core::tasks::refresh_on_foreground(self.game, known, ours, !known && !ours && wins::stays(front)) {
                    self.after(Tick::Windows, 40);
                }
            }
            Msg::Windows(wins::Change::Moved) => self.after(Tick::Look, 60),
            Msg::Windows(wins::Change::Banner) => {
                self.to.notes(notify::Cmd::Look);
                if self.banner.shown(Instant::now()) {
                    wins::let_banner();
                }
                self.later(Tick::Banner, 2500);
            }
            Msg::Windows(wins::Change::Bubble(h)) => {
                self.bubble.0 = h;
                if self.bubble.1.window(Instant::now()) {
                    self.instead_of_bubble();
                }
            }
            Msg::Windows(wins::Change::Capture(h)) => {
                for s in &mut self.screens {
                    s.go_below(h);
                }
            }
            Msg::Windows(wins::Change::Taskbar) => {
                if !self.run.trial {
                    taskbar::cover();
                    self.after(Tick::Cover, 300);
                }
            }
            Msg::Stats(s, top) => {
                let was = views::bar::meters(st);
                st.cpu.push_back(s.cpu);
                st.traffic.push_back((s.down as f32, s.up as f32));
                st.gpu.next(s.gpus.iter().map(|g| (g.id, g.load)), 60);
                while st.cpu.len() > 60 {
                    st.cpu.pop_front();
                }
                while st.traffic.len() > 60 {
                    st.traffic.pop_front();
                }
                st.stats = s;
                if let Some(t) = top {
                    st.top = t;
                }
                // A curve always moves on, and a panel shows more than the bar.
                self.dirty |= if matches!(self.shown.panel.as_ref().map(|p| &p.what), Some(What::Widget(_))) {
                    topic::STATS
                } else {
                    views::bar::meters(st).iter().zip(&was).filter(|(now, was)| now != was).fold(views::bar::curves(st), |all, (m, _)| all | m.0)
                };
                // The next look is planned when something is painted, and numbers that say the same as before are not.
                if self.dirty == 0 {
                    self.demand();
                }
            }
            Msg::Copied(c) => self.copied(c),
            Msg::Brought(all, text) => self.brought(all, text),
            Msg::Downloaded(d) => self.downloaded(d),
            Msg::Dragged => self.drag_on(),
            Msg::Taken(yes) => self.taken(yes),
            Msg::Unheard(id) => {
                self.unanswered = None;
                self.show(&id);
            }
            Msg::NotOpened(name) => self.say(tr("That did not work"), &name),
            Msg::Dropped(all, after) => self.pin_dropped(&all, after.as_deref()),
            Msg::Icon(k, p) => {
                let picture = p.map(|p| Bitmap::new(p.w, p.h, p.bgra));
                if apply_icon(&mut st.icons.borrow_mut(), &mut self.icon_retries, k, picture, Instant::now()) {
                    self.dirty |= topic::ICONS;
                }
                self.schedule_icon_retry();
            }
            Msg::StartPins(v) => {
                let v = v.unwrap_or_default();
                if v.is_empty() {
                    return self.say(tr("That did not work"), tr("Windows does not tell what is pinned there"));
                }
                let apps: Vec<(&str, &str)> = st.apps.iter().map(|a| (a.id.as_str(), a.target.as_str())).collect();
                let shared = shared(&st.apps);
                let ids: Vec<String> = v.iter().map(|p| smooth_core::tasks::mend_pin(&p.id, &v, &apps, &shared)).collect();
                // The pins of the bar, which Start shows until it has its own, are on the bar anyway.
                self.set(|c| {
                    let pins = c.bar.start_pins.get_or_insert_default();
                    ids.iter().for_each(|id| pins.set_pin(id, true));
                });
                self.say(tr("The pins are in Start now"), "");
            }
            Msg::Apps(v) => {
                if st.apps == v {
                    return;
                }
                let gone = st.apps.iter().filter(|a| !v.iter().any(|b| b.id == a.id));
                // Before Windows knew a new app there was at best the icon of its window to be had. The first list
                // is no news, though: only what could not be found comes again.
                let first = st.apps.is_empty();
                let new = v.iter().filter(|a| !st.apps.iter().any(|b| b.id == a.id));
                let new = new.filter(|a| !first || matches!(st.icons.borrow().get(&a.id), Some(None)));
                let other: Vec<String> = gone.chain(new).map(|a| a.id.clone()).collect();
                if !other.is_empty() {
                    st.icons.borrow_mut().retain(|k, _| !other.contains(k));
                    self.icon_retries.retain(|k| !other.iter().any(|o| o == k));
                    self.dirty |= topic::ICONS;
                }
                st.apps = v;
                self.mend_pins();
                self.windows();
                self.schedule_icon_retry();
                self.refresh_search();
                self.dirty |= topic::APPS | topic::SEARCH;
            }
            // Whoever writes may not be done yet.
            Msg::DataChanged => self.after(Tick::Reread, 300),
            Msg::AppsChanged => {
                self.apps_changed(1200);
            }
            Msg::Uninstalled(_, name, Err(e)) => self.say(&pair(tr("That did not work"), name), &e),
            Msg::Uninstalled(id, name, Ok(())) => {
                st.apps.retain(|a| a.id != id);
                st.icons.borrow_mut().remove(&id);
                self.icon_retries.forget(&id);
                let bar = st.pins().contains(&id).then(|| st.pins().to_vec());
                if st.cfg.bar.start_pins.as_ref().is_some_and(|v| v.contains(&id)) || bar.is_some() {
                    self.set(|c| {
                        if let Some(start) = &mut c.bar.start_pins {
                            start.set_pin(&id, false);
                        }
                        if let Some(mut pins) = bar {
                            pins.retain(|p| *p != id);
                            c.bar.pins = Some(pins);
                        }
                    });
                }
                self.windows();
                self.schedule_icon_retry();
                self.refresh_search();
                self.dirty |= topic::APPS | topic::SEARCH | topic::ICONS;
                // Its shortcut may go a moment later, so rescan once it has settled.
                self.apps_changed(2000);
                self.say(&tr("{} is uninstalled").replace("{}", &name), "");
            }
            Msg::Pins(v) => {
                st.taskbar_pins = v.iter().map(|p| p.id.clone()).collect();
                st.shortcuts = v;
                self.mend_pins();
                self.windows();
            }
            Msg::Name(exe, name) => {
                st.names.insert(exe, name);
                self.dirty |= topic::APPS | topic::STATS;
            }
            Msg::Recent(v) => {
                st.recent = v;
                self.dirty |= topic::SEARCH;
            }
            Msg::Documents(turn, files) => {
                if jobs::DOCUMENTS.counts(turn) && self.shown.menu.is_some() && !files.is_empty() {
                    st.jumps.insert(0, Group { title: tr("Recent").into(), jumps: smooth_core::jumps::documents(files) });
                    self.dirty |= topic::VIEW;
                }
            }
            Msg::Files(q, v) => {
                if st.query(Field::Search).trim() == q {
                    st.results.retain(|h| !matches!(h.icon, IconRef::File(_)));
                    st.results.extend(v.iter().map(crate::search::file_hit));
                    crate::search::sort(&mut st.results);
                    self.dirty |= topic::SEARCH;
                }
            }
            Msg::Reads(yes) => {
                st.reads = Some(yes);
                self.dirty |= topic::LISTS;
            }
            Msg::Words(found) => self.words(found),
            Msg::Weather(turn, _) if !jobs::WEATHER.counts(turn) => {}
            Msg::Towns(turn, _) | Msg::Here(turn, _) if !jobs::TOWNS.counts(turn) => {}
            Msg::Events(turn, _) if !jobs::CALENDARS.counts(turn) => {}
            Msg::Github(turn, _) if !jobs::GITHUB.counts(turn) => {}
            Msg::Weather(_, w) => match w {
                Some(w) => {
                    st.weather = Some(w);
                    self.dirty |= topic::WEATHER;
                }
                // Perhaps there is no network yet.
                None => self.later(Tick::Weather, 60_000),
            },
            Msg::Here(_, Some((lat, lon))) => {
                let town = smooth_core::feeds::Town { name: tr("Where I am").into(), region: String::new(), lat, lon };
                self.set(|c| c.weather.town = Some(town));
            }
            Msg::Here(..) => self.say(tr("Windows does not tell where you are"), tr("Allow location access for desktop apps")),
            Msg::Towns(_, v) => {
                st.towns = v;
                self.dirty |= topic::VIEW;
            }
            Msg::Events(_, v) => {
                st.events = v;
                self.dirty |= topic::AGENDA;
                let now = util::local_now();
                self.st.now = now;
                let last = std::mem::replace(&mut self.calendars_reminded_at, now);
                self.remind_between(last, now, false);
            }
            Msg::Github(_, v) => {
                if st.github != v {
                    st.github = v;
                    self.dirty |= topic::GITHUB;
                }
            }
            Msg::Limits(accounts, found) => {
                if st.found.codex_since != found.codex_since {
                    // A new account's lower usage is not a reset of the previous plan.
                    self.used_up.retain(|(id, _, _), _| id != "codex");
                }
                if st.accounts != accounts || st.found != found {
                    (st.accounts, st.found) = (accounts, found);
                    self.dirty |= topic::LIMITS;
                }
                self.limits();
            }
            // Not at once, as many write in pieces.
            Msg::MoreLimits => self.after(Tick::Limits, 1000),
            Msg::Release(a) => self.newest(a),
            Msg::Fetched(v) => {
                if st.update.busy() {
                    st.update.stage = Stage::Fetching(v);
                    self.dirty |= topic::UPDATE;
                }
            }
            Msg::Updated(Ok(())) => {
                st.update.stage = Stage::Ready;
                self.dirty |= topic::UPDATE;
                self.quit();
            }
            Msg::Updated(Err(e)) => {
                if self.panel() != Some(&What::Update) {
                    self.say(tr("That did not work"), &e);
                }
                self.st.update.stage = Stage::Failed(e);
                self.dirty |= topic::UPDATE;
            }
            Msg::Agents(by, now, files) => {
                if st.cfg.alerts.of(by) != Agents::Off {
                    self.agents[by as usize].files = files;
                    self.agents(by, now);
                }
            }
            Msg::Wallpaper(small, accent, blurred) => {
                let other = replace_pictures(&mut st.desktops, small);
                let glass = replace_pictures(&mut self.walls, blurred);
                let accent = accent.unwrap_or(smooth_core::color::rgb(0x7aa2f7));
                if accent != st.accent || glass {
                    st.accent = accent;
                    self.look();
                    self.restyle();
                }
                if other {
                    self.dirty |= topic::WALL;
                }
            }
            Msg::DesktopChanged => self.wallpaper(),
            Msg::Wallpapers(v) => {
                st.wallpapers = v;
                self.dirty |= topic::WALL;
            }
            Msg::ChosenIcon(id, path) => self.set(move |c| {
                c.bar.icons.insert(id.clone(), path.clone());
                if id == crate::views::bar::START {
                    c.bar.start_button = StartButton::Picture;
                }
            }),
            Msg::ChosenTool(t, path) => self.set(move |c| *c.tools.slot(t) = path.clone()),
            Msg::Kept(Ok(())) => self.say(tr("The settings are saved"), ""),
            Msg::Kept(Err(e)) => self.say(tr("That did not work"), &e),
            Msg::Loaded(None) => self.say(tr("That did not work"), tr("This file does not hold settings of Smooth")),
            Msg::Loaded(Some(new)) => {
                // Which programs start is not for a file to say that may come from somebody else.
                self.set(|c| {
                    let general = smooth_core::config::General { welcomed: c.general.welcomed, ..new.general.clone() };
                    *c = Config { general, tools: std::mem::take(&mut c.tools), ..*new };
                });
                self.say(tr("The settings are loaded"), "");
            }
            Msg::Picked(p) => self.picked(p),
            Msg::Drives(d) => {
                if self.st.drives != d {
                    self.st.drives = d;
                    self.dirty |= topic::POWER;
                }
            }
            Msg::Ejected(d, done) => {
                self.st.ejecting.retain(|n| *n != d.number);
                self.dirty |= topic::POWER;
                if done {
                    self.st.drives.retain(|x| x.number != d.number);
                    self.say(tr("Safe to remove"), &d.name());
                } else {
                    self.say(tr("Could not be ejected"), &tr("Something on {} may still be open").replace("{}", &d.name()));
                }
                self.after(Tick::Drives, 500);
            }
            Msg::Recycled(what) => self.say(tr("Moved to the Recycle Bin"), &what),
        }
    }

    // The desktop around.

    /// What goes by the region of Windows: the digits that belong to the language there, and the day a week begins with.
    fn region(&mut self) {
        let zero = util::zero_digit(smooth_core::i18n::language_code()).unwrap_or(smooth_core::i18n::zero());
        let week = std::mem::replace(&mut self.st.week, util::first_day());
        if self.gfx.shared.set_locale(smooth_core::i18n::tag(), zero) || week != self.st.week {
            self.dirty |= topic::ALL;
        }
    }
    /// Everything about how it looks: language, colours, motion.
    pub fn look(&mut self) {
        let sys = self.st.look;
        smooth_core::i18n::set_language(smooth_core::i18n::resolve(&self.st.cfg.general.language, sys.language));
        smooth_core::i18n::set_typed(&util::typed_languages());
        self.region();
        self.st.rtl = smooth_core::i18n::rtl();
        let cfg = &self.st.cfg;
        let dark = match cfg.look.theme {
            Theme::Dark => true,
            Theme::Light => false,
            Theme::Auto => sys.dark,
        };
        let accent = match cfg.look.accent.as_str() {
            "windows" => sys.accent.map(|c| smooth_core::color::readable(smooth_core::color::rgb(c))),
            // The file can say any colour, also one that would be lost on dark glass.
            c => Color::parse(c).map(|c| if dark { smooth_core::color::readable(c) } else { c }),
        };
        let accent = accent.unwrap_or(self.st.accent);
        self.motion = Motion {
            style: if cfg.look.style == MotionStyle::Calm || self.st.saving() { Style::Calm } else { Style::Springy },
            speed: match cfg.look.speed {
                MotionSpeed::Relaxed => Speed::Relaxed,
                MotionSpeed::Normal => Speed::Normal,
                MotionSpeed::Snappy => Speed::Snappy,
            },
            reduced: !self.st.moves(),
        };
        let round = cfg.bar.round_icons;
        self.st.colour(dark, accent);
        let dark = self.st.pal.dark;
        if (crate::icons::LIGHT.swap(!dark, Relaxed) == dark) | (crate::icons::ROUND.swap(round, Relaxed) != round) {
            self.st.icons.borrow_mut().retain(|k, _| k.starts_with("tray:"));
            self.icon_retries.clear();
            self.cancel(Tick::Icons);
        }
        self.tray_pictures();
    }
    /// Without transparency in Windows there is nothing to blur, and a contrast theme wants a plain background.
    fn solid(&self) -> bool {
        !self.st.look.transparency || self.st.contrast.is_some() || self.st.cfg.look.glass == Glass::Solid
    }
    fn wallpaper_glass(&self) -> bool {
        self.st.cfg.look.glass == Glass::Wallpaper || (self.st.cfg.look.glass == Glass::Live && (!util::live_glass() || self.st.saving()))
    }
    pub fn restyle(&mut self) {
        let solid = self.solid();
        let use_wall = self.wallpaper_glass();
        for s in &mut self.screens {
            let wall = self.walls.get(&s.m.id).filter(|_| use_wall);
            let _ = s.restyle(&self.st, self.motion, solid, wall);
        }
        self.dirty = topic::ALL;
    }
    pub fn wallpaper(&self) {
        let glass = self.wallpaper_glass();
        // The accent colour needs the main screen only.
        let n = if glass || self.st.cfg.bar.zone(Island::Wallpaper).is_some() { self.screens.len() } else { 1 };
        let v = self.screens.iter().take(n).map(|s| (s.m.id, s.m.x, s.m.y, s.m.w, s.m.h)).collect();
        jobs::wallpaper(&self.link, v, glass);
    }

    /// The screens that get a bar. Notes on the way which ones there are to choose from.
    fn monitors(&mut self) -> Vec<util::Monitor> {
        let all = util::monitors();
        let displays = Display::list(&all, &util::monitor_names());
        if self.st.displays != displays {
            self.st.displays = displays;
            self.dirty = topic::ALL;
        }
        match self.run.screens {
            0 => self.with_bar(&self.st.cfg).into_iter().map(|n| all[n].clone()).collect(),
            bits => all.into_iter().enumerate().filter(|(n, _)| bits >> n & 1 == 1).map(|m| m.1).collect(),
        }
    }
    fn with_bar(&self, c: &Config) -> Vec<usize> {
        c.bar.bars(&self.st.displays.iter().map(|d| d.key.as_str()).collect::<Vec<_>>())
    }
    fn build(&mut self) -> Result<()> {
        self.screens.clear();
        // A game that changes the resolution brings us here while it has the screen.
        let full = wins::fullscreen(wins::foreground());
        for m in self.monitors() {
            let game = self.game && taken(full.as_slice(), m.id);
            self.screens.push(Overlay::new(&self.gfx, &self.st, &m, full == Some(m.id), game)?);
        }
        for s in &self.screens {
            crate::drop::accept(s.input);
        }
        self.st.monitor = self.screens.first().map_or(0, |s| s.m.id);
        self.st.main = self.st.monitor;
        self.st.bars = self.screens.iter().map(|s| s.m.id).collect();
        // The one that told may be gone.
        self.st.told_on = None;
        let px = if self.screens.iter().any(|s| s.scale > 1.55) { 96 } else { 64 };
        if crate::icons::SIZE.swap(px, Relaxed) != px {
            self.st.icons.borrow_mut().retain(|k, _| k.starts_with("tray:"));
            self.icon_retries.clear();
            self.cancel(Tick::Icons);
        }
        self.restyle();
        // Both take a while to answer, and the panel that shows them should open complete.
        let _ = self.to.light.send(power::Cmd::Refresh);
        let _ = self.to.power.send(power::Pick::Refresh);
        Ok(())
    }
    /// Screens came, went or changed size.
    fn rebuild(&mut self) {
        let same = {
            let now = self.monitors();
            now.len() == self.screens.len() && now.iter().zip(&self.screens).all(|(a, b)| *a == b.m)
        };
        if same {
            if self.gfx.recover() {
                for s in &mut self.screens {
                    s.recover_thumbs();
                }
                self.restyle();
            } else {
                for s in &mut self.screens {
                    s.check_thumbs();
                }
            }
            for s in &mut self.screens {
                s.put_back();
                s.check_strip(&self.st);
                s.settle();
            }
            return;
        }
        self.start_over();
        // The screens may still be waking up.
        self.after(Tick::Display, 2000);
    }
    pub fn start_over(&mut self) {
        self.end_peek();
        (self.shown, self.hover, self.edge, self.pointer, self.focus, self.switch_cursor) = (Shown::default(), None, None, None, None, None);
        self.st.keys = None;
        self.grab = crate::input::Grab::None;
        self.st.pin_drag = None;
        self.st.start_folder = None;
        self.cancel(Tick::StartGroup);
        self.st.tray_drag = None;
        self.gfx.recover();
        if self.build().is_ok() {
            if self.failed >= GIVE_BACK {
                self.take_over();
            } else {
                self.reserve();
            }
            self.failed = 0;
        } else {
            self.after(Tick::Display, 2000);
            self.failed += 1;
            if self.failed == GIVE_BACK && !self.run.trial {
                // Nothing to show, so nobody should have to do without the real one.
                keys::stop();
                tray::stop();
                taskbar::give_back(Duration::ZERO);
            }
        }
        self.wallpaper();
        self.look_around();
    }

    /// The words that go with what is playing, as far as they are known. Who skips through a list wants none of them, so
    /// nobody is asked before a song has played for a moment.
    fn lyrics(&mut self) {
        let song = self.st.music().filter(|t| self.st.cfg.pill.lyrics && t.duration > 0.0);
        let found = song.and_then(|t| Some((self.songs.get(&song_key(t))?, t.duration)));
        let lines = found.and_then(|(all, length)| Some(lyrics::pick(all.as_ref()?, length).map_or_else(|| [].into(), |s| s.lines.clone())));
        let wish = song.filter(|t| found.is_none() && t.playing && !self.run.hands_off).map(song_key).unwrap_or_default();
        if wish != self.wish {
            self.cancel(Tick::Lyrics);
            if !wish.is_empty() {
                self.after(Tick::Lyrics, 1200);
            }
            self.wish = wish;
        }
        if lines != self.st.lyrics {
            self.st.lyrics = lines;
            self.dirty |= topic::MEDIA;
        }
    }
    /// Once for each song.
    fn ask_lyrics(&mut self) {
        let key = std::mem::take(&mut self.wish);
        let Some(t) = self.st.music().filter(|t| song_key(t) == key) else { return };
        let url = lyrics::address(&t.title, lyrics::lookup_artist(&t.app, &t.artist), t.duration);
        if self.songs.len() > 200 {
            self.songs.clear();
        }
        self.songs.insert(key.clone(), if url.is_some() { None } else { Some(vec![]) });
        if let Some(url) = url {
            jobs::songs(&self.link, key, url);
        }
        self.lyrics();
    }
    /// Whether a panel with the music card is open.
    pub fn music_card(&self) -> bool {
        matches!(self.panel(), Some(What::Home | What::Player))
    }
    fn sings(&self) -> bool {
        let read = self.music_card() && self.st.tab == Tab::Lyrics;
        let shown = self.sees_music() && crate::views::singing(&self.st);
        (read || shown) && self.st.music().is_some_and(|t| t.playing)
    }
    fn next_line(&self) -> Option<u64> {
        let now = self.st.music()?.now();
        let next = self.st.lyrics.as_ref()?.iter().find(|l| l.at > now)?;
        Some(((next.at - now) * 1000.0) as u64 + 5)
    }
    /// Can music be seen in the pill of some screen? Next to a game it can, on another one.
    fn sees_music(&self) -> bool {
        self.visible && self.screens.iter().any(|s| s.side.shows(Island::Pill) && self.st.pill(s.m.id) == Pill::Media)
    }
    /// Whether somebody can see in the pill how far the song is.
    fn progress(&self) -> bool {
        self.st.cfg.pill.progress && self.sees_music()
    }
    /// The screen where the pointer is on music in the pill, and how wide that is. On an upright bar the pill has more to
    /// say than there is room for, whatever it is.
    fn over_music(&self) -> Option<(isize, f32)> {
        let (win, slot @ Slot::Bar(Island::Pill), _) = self.hover? else { return None };
        let s = self.screens.iter().find(|s| s.input == win)?;
        let f = s.surface(slot).filter(|f| f.what == What::Island(Island::Pill))?;
        let what = self.st.pill(s.m.id);
        if s.edge.upright() {
            return matches!(what, Pill::Media | Pill::Timer | Pill::Next(..) | Pill::Agents).then(|| (s.m.id, bar::pill_width(&self.st, &self.gfx.shared, s.ctx)));
        }
        (self.st.cfg.pill.keys && what == Pill::Media).then_some((s.m.id, f.rect.w))
    }
    /// Its keys come when the pointer rests there, not when it passes by, and go with it.
    pub fn media_keys(&mut self) {
        match (self.over_music(), self.st.keys) {
            (Some(o), Some(k)) if o.0 == k.monitor => {}
            (None, None) => self.cancel(Tick::Keys),
            (_, Some(_)) => {
                self.st.keys = None;
                self.dirty |= topic::PILL;
            }
            (Some(_), None) if !self.waiting(Tick::Keys) => self.after(Tick::Keys, 140),
            _ => {}
        }
    }
    /// Show for a moment that something small has changed.
    pub fn hint(&mut self, glyph: char, what: &str, how: &'static str) {
        if self.st.cfg.pill.changes {
            self.st.hush();
            self.st.hint = Some(Hint { glyph, what: what.into(), how, until: Instant::now() + Duration::from_millis(1800) });
            self.dirty |= topic::PILL;
        }
    }
    /// Whether the pill shows the brightness, and not Windows. That needs a bar that can be seen: on the lock screen there is none.
    fn tells_brightness(&self) -> bool {
        self.st.cfg.pill.brightness && self.st.bright.is_some() && self.visible && !self.game && !self.run.trial && !self.screens.is_empty()
    }
    /// Something other than the keys has changed the volume, and Windows is about to say so.
    fn instead_of_bubble(&mut self) {
        // Whoever leaves the volume keys to Windows wants its bubble, and in a game nothing of ours is in the way.
        if keys::VOLUME.load(Relaxed) && !self.game {
            wins::hide_bubble(self.bubble.0);
            self.volume_shown();
        }
    }
    fn take_keys(&self) {
        let g = &self.st.cfg.general;
        let on = !self.run.trial && !self.game;
        let win_only = !self.run.trial && self.game && g.win_key;
        keys::WIN_ONLY.store(win_only, Relaxed);
        keys::WIN.store(on && g.win_key, Relaxed);
        keys::THEIR_START.store(self.st.cfg.search.windows_start, Relaxed);
        let alt_tab = !self.run.trial && g.alt_tab;
        keys::ALT_TAB.store(alt_tab, Relaxed);
        keys::SAME_APP.store(alt_tab && self.st.cfg.switcher.same_app, Relaxed);
        keys::VOLUME.store(on && g.media_keys, Relaxed);
        // The list of Windows does the job when ours has nothing to show.
        let clips = g.clips_key && self.st.cfg.feeds.clipboard;
        keys::CLIPS.store(on && clips, Relaxed);
        keys::SEARCH.store(g.search_key, Relaxed);
        keys::NOTES.store(on && self.st.cfg.home.notifications, Relaxed);
        let locks = self.st.cfg.pill.changes;
        keys::LOCKS.store(on && locks, Relaxed);
        if win_only || alt_tab || on && (g.win_key || g.media_keys || clips || locks) {
            keys::start(self.link.post(Msg::Key));
        } else {
            keys::stop();
        }
    }
    /// Hide the taskbar, take the keys: whatever the settings say.
    pub fn take_over(&mut self) {
        self.take_keys();
        let g = &self.st.cfg.general;
        let on = !self.run.trial;
        if on && g.replace_taskbar {
            taskbar::hide();
            self.after(Tick::Cover, 500);
            // Better before there is a tray host of ours in between, but not at any price.
            taskbar::finish(Duration::from_millis(300));
            tray::start(self.link.post(Msg::Tray));
        } else if on {
            tray::stop();
            self.tray_hover.end();
            taskbar::give_back(Duration::ZERO);
            self.st.tray.clear();
            self.st.badges.clear();
            self.st.progress.clear();
        }
        self.reserve();
    }
    /// Keep maximised windows off the bar, or keep an eye on whether they reach it.
    fn reserve(&mut self) {
        let c = &self.st.cfg;
        // Nothing else tells that a window was maximised by its button. A hidden bar at the top or the right has to know it
        // too, to leave the window in front its buttons.
        let follow = |h: Hide| h == Hide::Covered || h == Hide::Always && matches!(c.bar.edge, Edge::Top | Edge::Right);
        wins::FOLLOW.store(c.bar.backing == Backing::Filled || self.screens.iter().any(|s| follow(self.st.hide_on(s.m.id))), Relaxed);
        let on = c.bar.reserve_space && c.general.replace_taskbar && !self.run.trial && !self.xbox;
        for s in &mut self.screens {
            s.reserve(&self.st, on && self.st.hide_on(s.m.id) == Hide::Never);
        }
    }

    pub fn refresh_apps(&mut self) {
        if self.apps_at.is_none_or(|t| t.elapsed().as_secs() > 600) {
            self.apps_at = Some(Instant::now());
            let search = &self.st.cfg.search;
            jobs::apps(&self.link, search.folders && search.apps_as == AppsAs::List);
        }
    }
    /// Look at the apps again in `ms`, and twice more: Windows takes some seconds to put a new shortcut into its own
    /// list, or to drop one, and does not say when it has.
    fn apps_changed(&mut self, ms: u64) {
        self.apps_at = None;
        self.apps_again = vec![10_000, 4000];
        self.later(Tick::Apps, ms);
    }
    fn refresh_search(&mut self) {
        if self.panel() != Some(&What::Start) {
            return;
        }
        let q = self.st.query(Field::Search).to_string();
        if q.trim().is_empty() {
            return;
        }
        self.st.results = crate::search::refresh(&self.st, &q, &self.st.results);
        self.st.selected = self.st.selected.min(self.st.results.len().saturating_sub(1));
    }

    /// Exchange pins that cannot be started for the apps they stand for.
    fn mend_pins(&mut self) {
        let st = &mut self.st;
        let apps: Vec<(&str, &str)> = st.apps.iter().map(|a| (a.id.as_str(), a.target.as_str())).collect();
        let shared = shared(&st.apps);
        let mend = |v: &[String]| smooth_core::tasks::mend(v, &st.shortcuts, &apps, &shared);
        let bar = st.cfg.bar.pins.as_deref().map(mend);
        let mut start = st.cfg.bar.start_pins.clone();
        if let Some(pins) = &mut start {
            pins.mend(|id| smooth_core::tasks::mend_pin(id, &st.shortcuts, &apps, &shared));
        }
        st.taskbar_pins = mend(&st.taskbar_pins);
        self.set(|c| (c.bar.pins, c.bar.start_pins) = (bar, start));
    }

    /// Pin what was dropped between the apps to that place.
    fn pin_dropped(&mut self, all: &[smooth_core::tasks::Shortcut], after: Option<&str>) {
        let st = &mut self.st;
        let apps: Vec<(&str, &str)> = st.apps.iter().map(|a| (a.id.as_str(), a.target.as_str())).collect();
        let shared = shared(&st.apps);
        let mut ids: Vec<String> = vec![];
        for id in all.iter().map(|s| smooth_core::tasks::stands_for(s, &apps, &shared)) {
            if !ids.contains(&id) {
                ids.push(id);
            }
        }
        smooth_core::tasks::put(&mut st.order, &ids, after);
        let pins = st.order.iter().filter(|o| ids.contains(o) || st.pins().contains(o)).cloned().collect();
        self.set(|c| {
            c.bar.pins = Some(pins);
            c.bar.hidden_apps.retain(|h| !ids.contains(h));
        });
    }

    /// Read the list of windows and match them with apps.
    pub fn windows(&mut self) {
        let (on_bar, in_switcher) = wins::all_desktops();
        let all = self.lister.list(on_bar || in_switcher);
        let st = &mut self.st;
        let apps: Vec<(&str, &str)> = st.apps.iter().map(|a| (a.id.as_str(), a.target.as_str())).collect();
        let shared = shared(&st.apps);
        let pins = st.pins().to_vec();
        let mut owner = HashMap::new();
        for (w, _) in &all {
            let was = st.owner.get(&w.hwnd).map_or("", |o| o);
            let own = smooth_core::tasks::own_shortcut(&w.aumid, &st.shortcuts, &apps).map(str::to_string);
            // The profiles of a browser stay apart, as soon as they say what they are.
            let mut profile = |app: &str| {
                if smooth_core::tasks::is_profile(&w.aumid, app) && !st.profiles.contains_key(&w.aumid) {
                    st.profiles.extend(wins::profile(w.hwnd, app).map(|p| (w.aumid.clone(), p)));
                }
                st.profiles.contains_key(&w.aumid)
            };
            let id = own.unwrap_or_else(|| {
                let app = match smooth_core::tasks::match_window(&w.aumid, &w.exe, &w.title, was, &apps, &shared) {
                    Some(i) if profile(apps[i].0) => &w.aumid,
                    Some(i) => apps[i].0,
                    // A pinned program that is not in the app list goes by its path.
                    None if !w.exe.is_empty() => &w.exe,
                    None => &w.aumid,
                };
                smooth_core::tasks::pinned_as(app, &pins, &st.shortcuts).to_string()
            });
            owner.insert(w.hwnd, id);
        }
        let left_out = smooth_core::tasks::left_out(all.iter().map(|(w, aside)| (owner[&w.hwnd].as_str(), *aside)));
        for id in owner.values() {
            if id.contains(":\\") && !st.apps.iter().any(|a| a.id == *id) && !st.names.contains_key(id) {
                st.names.insert(id.clone(), util::file_stem(id));
                jobs::describe(&self.link, id.clone());
            }
        }
        let list: Vec<wins::Win> = all
            .into_iter()
            .filter(|(w, aside)| smooth_core::tasks::shown(&owner[&w.hwnd], *aside, &st.cfg.bar.always_show))
            .map(|(mut w, _)| {
                // Match the original title first. Only the UI needs a fallback.
                if w.title.trim().is_empty() {
                    w.title = st.app_name(&owner[&w.hwnd]);
                }
                w
            })
            .collect();
        // From here on the others do not exist.
        owner.retain(|h, _| list.iter().any(|w| w.hwnd == *h));
        st.away = list.iter().map(|w| w.hwnd).filter(|h| !on_bar && wins::elsewhere(*h)).collect();
        let pairs: Vec<(isize, String)> = list.iter().filter(|w| !st.away.contains(&w.hwnd)).map(|w| (w.hwnd, owner[&w.hwnd].clone())).collect();
        if st.cfg.bar.pins.is_none() && self.pins_were != pins {
            // The taskbar's pins arrive after the first look at the windows, and again with better ids. An arrangement
            // of one's own is in the settings.
            smooth_core::tasks::pins_first(&mut st.order, &pins);
            self.pins_were.clone_from(&pins);
        }
        let mut tasks = smooth_core::tasks::arrange(&mut st.order, &pins, &pairs, &st.cfg.bar.hidden_apps);
        if st.cfg.bar.recent > 0 {
            for t in smooth_core::tasks::opened(&tasks, &st.tasks) {
                st.closed.retain(|c| *c != t.id);
                st.closed.insert(0, t.id.clone());
            }
            let known = |id: &&str| st.apps.iter().any(|a| a.id == **id) && !st.cfg.bar.hidden_apps.iter().any(|h| h == *id);
            let lately = st.closed.iter().map(String::as_str).chain(st.screen.lately()).filter(known);
            tasks.extend(smooth_core::tasks::recent(&tasks, lately, st.cfg.bar.recent.into()));
        }
        let mut retried = false;
        for t in smooth_core::tasks::opened(&st.tasks, &tasks) {
            let key = st.profile(&t.id).map_or(t.id.as_str(), |p| if p.icon.is_empty() { &p.app } else { &p.icon }).to_string();
            let failed = matches!(st.icons.borrow().get(&key), Some(None));
            let direct = key.contains(":\\") && st.icons.borrow().contains_key(&key);
            if failed || direct {
                // Its picture was looked for while there was no window to ask, or its earlier load failed.
                self.icon_retries.forget(&key);
                retried = true;
                self.to.loader.load(key, t.windows.first().copied());
            }
        }
        if tasks != st.tasks || list != st.wins {
            self.dirty |= topic::APPS;
        }
        if left_out != st.left_out {
            // The settings list them.
            st.left_out = left_out;
            self.dirty |= topic::VIEW;
        }
        st.attention.retain(|h| owner.contains_key(h));
        st.opened.retain(|h| owner.contains_key(h));
        // Older windows are at the back.
        let new: Vec<isize> = list.iter().rev().map(|w| w.hwnd).filter(|h| !st.opened.contains(h)).collect();
        st.opened.extend(new);
        (st.wins, st.owner, st.tasks) = (list, owner, tasks);
        if retried {
            self.schedule_icon_retry();
        }
        self.recent.retain(|h| wins::exists(*h));
        for h in self.switch_all.clone() {
            if !self.st.wins.iter().any(|w| w.hwnd == h) {
                self.unlist(h);
            }
        }
        self.activated();
        // The last window of the app that is being looked at is gone, so there is nothing to look at.
        if matches!(self.panel(), Some(What::Windows(id)) if !self.st.owner.values().any(|o| o == id)) {
            self.close(!self.soft);
        }
        // Nor is there anything left when all apps have room on the bar again.
        if self.panel() == Some(&What::Widget(Island::Apps)) {
            let sh = &self.gfx.shared;
            if self.screens.iter().any(|s| s.m.id == self.st.monitor && !crate::layout::more_apps(&self.st, sh, s.ctx)) {
                self.close(!self.soft);
            }
        }
        if let Some(p) = &self.passing {
            // The question of Windows about an administrator belongs to what was started, and may wait minimized.
            let asks = |w: &&wins::Win| if w.minimized { wins::is_consent(w.hwnd) } else { !p.known.contains(&w.hwnd) };
            let h = self.st.wins.iter().find(asks).map(|w| w.hwnd);
            if let Some(h) = h {
                self.pass_to(h);
            }
        }
    }

    /// Step aside on screens where something covers everything; respect the Start and switcher preferences in games.
    pub fn look_around(&mut self) {
        let foreground = wins::foreground();
        // Start takes focus from the game. Keep checking the window it will return to.
        let front = if self.game && self.panel().is_some() && self.before != 0 && self.screens.iter().any(|s| s.input == foreground) { self.before } else { foreground };
        let mut covered: Vec<isize> = vec![];
        let behind = wins::behind_desktop();
        let scaled = wins::scaled();
        self.reached.clear();
        for s in &self.screens {
            let reaches = |w: &wins::Win| wins::reaches(w.hwnd, s.m.id, s.area(&self.st));
            if self.st.hide_on(s.m.id) == Hide::Covered && in_sight(&self.st.wins, &behind).any(reaches) {
                self.reached.push(s.m.id);
            }
            // What is in front on that screen decides, not only what has the keyboard.
            let top = in_sight(&self.st.wins, &behind).find(|w| w.monitor == s.m.id).map(|w| w.hwnd);
            let full = [Some(front).filter(|h| !behind.contains(h)), top].into_iter().flatten().any(|h| wins::fullscreen(h) == Some(s.m.id) && !wins::lies_over(h, s.input));
            let desktop = || wins::desktop_shown(rect(s.m.x as f32, s.m.y as f32, s.m.w as f32, s.m.h as f32));
            if self.xbox || scaled.contains(&s.m.id) || full && !desktop() {
                covered.push(s.m.id);
            }
        }
        for s in &mut self.screens {
            // What is full screen has no bar next to it.
            let filled = self.st.cfg.bar.backing == Backing::Filled && !covered.contains(&s.m.id) && self.st.wins.iter().any(|w| !w.minimized && wins::fills(w.hwnd, s.m.id));
            if std::mem::replace(&mut s.filled, filled) != filled {
                self.dirty |= topic::VIEW;
            }
        }
        let front_is_game = !covered.is_empty() && {
            let exe = self.st.wins.iter().find(|w| w.hwnd == front).map(|w| w.exe.to_lowercase()).unwrap_or_default();
            let known = exe.contains("\\steamapps\\common\\") || self.st.cfg.games.exes.iter().any(|e| exe.ends_with(&e.to_lowercase())) || wins::listed_game(&exe);
            let large = || wins::fullscreen(front).is_some() || scaled.contains(&wins::monitor_of(front));
            self.xbox || known && large() || wins::game_running()
        };
        let front_is_shell_overlay = self.game && !front_is_game && wins::shell_overlay(front);
        let game = step_aside_game(self.st.cfg.games.step_aside, self.game, !covered.is_empty(), front_is_game, front_is_shell_overlay);
        let changed = game != self.game;
        if changed {
            self.game = game;
            if game {
                self.close(false);
                self.take_keys();
            } else {
                self.take_over();
            }
            self.dirty |= topic::CLOCK;
        }
        for s in &mut self.screens {
            let there = matches!(s.edge, Edge::Top | Edge::Right) && self.st.hide_on(s.m.id) != Hide::Never;
            let on = there && self.st.wins.iter().any(|w| !w.minimized && wins::reaches(w.hwnd, s.m.id, s.corner()));
            s.spare(&self.st, on);
        }
        if let Some(m) = self.revealed {
            // Shown by the pointer at the edge; hidden again once the pointer is elsewhere.
            let near = !covered.contains(&m) && self.screens.iter().any(|s| s.m.id == m && self.near(s));
            let busy = self.shown.panel.is_some() || self.shown.menu.is_some() || !matches!(self.grab, crate::input::Grab::None) || self.in_tray_menu();
            if !near && !busy {
                self.revealed = None;
            } else {
                self.after(Tick::Look, 400);
            }
        }
        let moved = std::mem::replace(&mut self.covered, covered) != self.covered;
        if self.game || changed || moved {
            self.leave_to_game();
        }
        // The settings stay open next to other windows, but not on top of a video.
        if self.shown.panel.as_ref().is_some_and(|p| matches!(p.what, What::Settings(_)) && self.covered.contains(&p.monitor) && wins::fullscreen(front) == Some(p.monitor)) {
            self.close(false);
        }
        self.aside();
    }
    /// Show as much of the bar on each screen as is wanted there.
    pub fn aside(&mut self) {
        for n in 0..self.screens.len() {
            let id = self.screens[n].m.id;
            let full = if self.game { taken(&self.covered, id) } else { self.covered.contains(&id) };
            if self.screens[n].keep_off(&self.st, full) {
                self.dirty |= topic::CLOCK;
            }
            let s = &self.screens[n];
            let away = full || self.st.hide_on(id) == Hide::Always || self.reached.contains(&id);
            // It does not leave from under the pointer, except for something that is full screen.
            if away && !full && s.side == Side::Here && self.revealed.is_none() && self.near(s) {
                self.revealed = Some(id);
                self.after(Tick::Look, 400);
            }
            // As the taskbar of Windows does, until somebody has looked.
            let called = away && !full && self.st.cfg.bar.on_alert && self.st.alerts(id) && !self.quiet();
            let s = &self.screens[n];
            let panel = self.shown.panel.as_ref().filter(|p| p.monitor == id).map(|p| in_the_middle(&p.what));
            let cargo = self.shown.cargo.as_ref().is_some_and(|c| s.concerns(c)) || self.taking.as_ref().is_some_and(|t| s.touches(t.size, t.at));
            let menu = self.shown.menu.as_ref().is_some_and(|p| p.monitor == id);
            // A screenshot preview can float above the pill while the other islands stay hidden.
            let shot = panel.is_some() && self.panel() == Some(&What::Shot);
            // Nor does the pill, while it is pointed at.
            let pointed = s.side == Side::Pill && matches!(self.hover, Some((w, Slot::Bar(Island::Pill), _)) if w == s.input);
            let side = Side::of(Scene {
                away,
                revealed: self.revealed == Some(id),
                used: called || panel == Some(false) && !shot || panel.is_none() && menu,
                middle: panel == Some(true) || cargo || s.card(&self.st).is_some() || self.shown.picker.as_ref().is_some_and(|p| p.monitor == id),
                news: pointed || shot || self.news(id, full),
            });
            if s.side != side {
                let from = self.along(&self.screens[n]);
                self.screens[n].step_aside(&self.st, self.motion, side, from);
                self.dirty |= topic::CLOCK;
            }
            if pointed {
                self.after(Tick::Look, 400);
            }
        }
    }
    /// Has the pill something to say that is worth coming out for? Over a video only the volume and the brightness are,
    /// unless notifications are wanted there too.
    fn news(&self, monitor: isize, full: bool) -> bool {
        let (st, now) = (&self.st, Instant::now());
        let secs = Duration::from_secs(st.cfg.alerts.seconds as u64);
        // A code is offered for longer than anyone wants the pill in the way.
        let code = st.code.as_ref().is_some_and(|c| c.until > now && (c.copied || c.until - now + secs > CODE));
        let shot = st.shot.is_some_and(|s| s.until > now) || st.hint.as_ref().is_some_and(|h| h.until > now);
        let song = st.music().is_some() && st.song_until.is_some_and(|t| t > now);
        let typing = st.keyboard_until.is_some_and(|t| t > now);
        let level = [st.volume_until, st.light.map(|l| l.1)].into_iter().flatten().any(|t| t > now);
        let toast = st.cfg.alerts.card == Corner::Off && st.toast.as_ref().is_some_and(|t| t.until > now);
        let told = st.tells(monitor) && (code || toast);
        level || (!full || st.cfg.alerts.over_full) && told || !full && (shot || song || typing)
    }
    /// Where the pointer is on the desktop, or where a finger was a moment ago. Automatic checks only pretend to have one.
    pub fn pointer(&self) -> (i32, i32) {
        match self.touched {
            _ if self.run.hands_off => self.last,
            Some((at, when)) if when.elapsed() < crate::input::RESTS => at,
            _ => util::cursor(),
        }
    }
    /// How far the pointer is from the edge the bar is at, if it is on that screen.
    pub fn depth(&self, s: &Overlay) -> Option<i32> {
        let (x, y) = self.pointer();
        (util::monitor_at(x, y) == s.m.id).then(|| s.off_edge((x, y)))
    }
    /// Where along the bar the pointer is, if it is on that screen.
    fn along(&self, s: &Overlay) -> Option<f32> {
        let (x, y) = self.pointer();
        (util::monitor_at(x, y) == s.m.id).then(|| s.along((x, y)))
    }
    pub fn at_edge(&self, s: &Overlay) -> bool {
        self.depth(s).is_some_and(|d| (d as f32) <= (6.0 * s.scale).max(4.0)) && !s.spares(self.pointer())
    }
    fn near(&self, s: &Overlay) -> bool {
        // The pill of an upright bar can be much deeper than the others.
        let on_it = s.edge.upright() && matches!(self.hover, Some((w, Slot::Bar(_), _)) if w == s.input);
        on_it || self.depth(s).is_some_and(|d| (d as f32) < (72.0 + self.st.cfg.bar.distance) * s.scale)
    }

    fn power(&mut self) -> bool {
        let before = self.st.battery;
        let b = with_saver(power::battery(), self.st.saver);
        if b != before {
            self.st.battery = b;
            self.dirty |= topic::POWER;
        }
        power_source_changed(before, b)
    }
    fn refresh_power(&mut self) {
        let _ = self.to.power.send(power::Pick::Refresh);
        let _ = self.to.light.send(power::Cmd::Refresh);
    }
    /// Give the time since the last look to the app that was in front, unless nobody was there.
    fn screen_time(&mut self) {
        let now = util::now();
        let secs = now - self.used.1;
        self.used.1 = now;
        if self.visible && (1..=300).contains(&secs) && util::idle_seconds() < 180 && !self.used.0.is_empty() {
            let id = self.used.0.clone();
            self.st.screen.add(self.st.today(), &id, secs);
            self.unsaved.screen = true;
            self.after(Tick::Save, 60_000);
            self.dirty |= topic::SCREEN;
        }
    }

    // Panels.

    pub fn panel(&self) -> Option<&What> {
        self.shown.panel.as_ref().map(|p| &p.what)
    }
    /// The screen to open something on when nobody said which.
    pub fn here(&self) -> isize {
        let (x, y) = util::cursor();
        let m = util::monitor_at(x, y);
        if self.screens.iter().any(|s| s.m.id == m) {
            m
        } else {
            self.st.monitor
        }
    }
    pub fn screen(&self, id: isize) -> Option<&Overlay> {
        self.screens.iter().find(|s| s.m.id == id)
    }

    /// Open a panel. `from`: what it belongs to; found out when not given.
    pub fn open(&mut self, what: What, monitor: Option<isize>, from: Option<Rect>) {
        if matches!(self.grab, crate::input::Grab::Start { .. }) {
            win::capture(None);
            self.let_go();
        }
        if what != What::Start {
            self.st.start_folder = None;
        }
        self.clear_tray_menu();
        self.close_menu();
        self.cancel(Tick::Unhover);
        // A screen that has just lost its bar cannot show anything.
        let monitor = monitor.filter(|m| self.screen(*m).is_some()).unwrap_or_else(|| match &self.shown.panel {
            Some(p) => p.monitor,
            None => self.here(),
        });
        let island = match &what {
            What::Widget(i) => *i,
            What::Weather | What::Calendar | What::Quick(_) => Island::Status,
            What::Start if floats(&self.st, &what) => Island::Apps,
            What::Windows(_) => Island::Apps,
            _ => Island::Pill,
        };
        let from = from.or_else(|| {
            let s = self.screen(monitor)?;
            if !floats(&self.st, &what) {
                return Some(s.island(island).unwrap_or_else(|| s.anchor(&self.st)));
            }
            // Keyboard shortcuts and deeper Quick settings pages use the same button as a click.
            let target = if matches!(what, What::Quick(_)) { &What::Quick(Quick::Main) } else { &what };
            let Some(bar) = s.surface(Slot::Bar(island)).or_else(|| s.surface(Slot::Bar(Island::Pill))) else { return Some(s.anchor(&self.st)) };
            let button = bar.page.out.spots.iter().find(|b| matches!(&b.act, Act::Toggle(w) if w == target));
            Some(button.map_or(bar.rect, |b| b.r.offset(bar.rect.x, bar.rect.y)))
        });
        let fresh = self.panel() != Some(&what);
        let was = std::mem::take(&mut self.soft);
        self.theirs.replaced(self.shown.panel.as_ref().map(|p| &p.what), &what);
        self.shown.panel = Some(Panel { what: what.clone(), monitor, from: from.unwrap_or(rect(0.0, 0.0, 0.0, 0.0)) });
        self.cover();
        // Before the keyboard: a hidden window cannot have it.
        self.leave_to_game();
        self.passing = None;
        self.shown.tip = None;
        self.st.monitor = monitor;
        self.show_focus(None);
        self.set_field(None);
        if fresh {
            if what == What::Start {
                self.theirs.opened();
            }
            self.switch_cursor = matches!(what, What::Switcher).then(|| self.pointer());
        }
        // Choosing the page that is there already ends a search for a setting.
        if fresh || was || matches!(what, What::Settings(_)) {
            self.prepare(&what);
        }
        self.dirty |= topic::VIEW;
        // A game can keep recentering the pointer until it loses foreground focus.
        let switcher = what == What::Switcher;
        if !self.run.hands_off && (!switcher || self.game || wins::fullscreen(wins::foreground()).is_some() || win::cursor_confined()) {
            if let Some(h) = self.screen(monitor).map(|s| s.input) {
                let front = wins::foreground();
                if front != h {
                    if !self.screens.iter().any(|s| s.input == front) {
                        self.before = front;
                    }
                    win::focus(h);
                    if self.game {
                        // Clicks in the game do not count.
                        clicked();
                        self.took_from_game = Some(Instant::now());
                    }
                } else if self.before == 0 {
                    // The click that opened it brought us forward already.
                    self.before = self.st.active;
                }
                if switcher && wins::foreground() == h {
                    win::release_cursor();
                    self.switch_cursor = Some(self.pointer());
                }
            }
        }
    }
    /// Open by pointing: no keyboard, and it leaves with the pointer.
    pub fn open_soft(&mut self, what: What, monitor: isize, from: Rect) {
        self.theirs.replaced(self.shown.panel.as_ref().map(|p| &p.what), &what);
        self.shown.panel = Some(Panel { what, monitor, from });
        self.shown.tip = None;
        self.soft = true;
        self.dirty |= topic::VIEW;
    }
    /// Say which of the tiles are being looked at. Nobody reads anything for the others.
    fn watch(&mut self, panel: Option<&What>) {
        let main = matches!(panel, Some(What::Quick(Quick::Main)));
        let has = |t| main && self.st.cfg.quick.tiles.contains(&t);
        let microphones = has(Tile::Microphones);
        let net = net::Watch { hotspot: has(Tile::Hotspot), vpn: has(Tile::Vpn) || matches!(panel, Some(What::Quick(Quick::Vpn))) };
        if std::mem::replace(&mut self.microphones, microphones) != microphones {
            let _ = self.to.audio.send(audio::Cmd::WatchMicrophones(microphones));
        }
        if std::mem::replace(&mut self.watched, net) != net {
            let _ = self.to.net.send(net::Cmd::Watch(net));
        }
    }
    /// Have ready what a panel is going to show.
    fn prepare(&mut self, w: &What) {
        self.watch(Some(w));
        self.st.mixer = false;
        if self.st.reads.is_none() && matches!(w, What::Clips | What::Shot | What::Home) {
            jobs::reads(&self.link);
        }
        if matches!(w, What::Quick(Quick::Main | Quick::Tray) | What::Widget(Island::Tray)) {
            tray::ask_again();
        }
        match w {
            What::Start => {
                self.st.start_folder = None;
                self.st.drafts.insert(Field::Search, TextBox::default());
                (self.st.results, self.st.selected) = (vec![], 0);
                self.st.can_hibernate = util::session::can_hibernate();
                self.st.open_folders.clear();
                self.st.user_picture = util::account_picture();
                self.set_field(Some(Field::Search));
                self.refresh_apps();
                if self.st.cfg.search.recent {
                    jobs::recent(&self.link);
                }
            }
            What::Clips => self.open_clips(),
            What::Home | What::Calendar => {
                // Without the music card there would be no button to leave them.
                if !self.st.cfg.home.media && self.st.tab == Tab::Lyrics {
                    self.st.tab = Tab::Stash;
                }
                self.st.day = self.st.today();
                self.st.unfolded = None;
                self.st.now = util::local_now();
            }
            What::Quick(q) => {
                let _ = self.to.power.send(power::Pick::Refresh);
                let _ = self.to.light.send(power::Cmd::Refresh);
                match q {
                    Quick::Wifi | Quick::Bluetooth => {
                        self.forget_password();
                        self.after(Tick::Rescan, 0);
                    }
                    Quick::Main => {
                        self.look_for_drives();
                        self.st.all_dark = util::all_dark();
                        // Until it is written down, our own change is the newer one.
                        if !self.waiting(Tick::Night) {
                            self.st.night = os::night::get();
                        }
                        let _ = self.to.net.send(net::Cmd::Refresh);
                        // The tile names the one that is connected.
                        let _ = self.to.net.send(net::Cmd::Devices);
                    }
                    _ => {}
                }
            }
            What::Update if self.st.update.release.is_none() => self.look_for_update(),
            What::Weather => self.st.forecast = 0,
            What::Widget(Island::Wallpaper) => jobs::wallpapers(&self.link),
            What::Widget(Island::Ai) => self.after(Tick::Limits, 0),
            What::Widget(Island::ScreenTime) => {
                self.st.screen_day = 0;
                self.screen_time();
            }
            What::Widget(i) if i.meter() => {
                self.st.top.clear();
                // How hard each program works needs two looks, as the processor's load does.
                self.looks = 0;
                self.later(Tick::Stats, 0);
            }
            What::Settings(_) => {
                self.st.drafts.remove(&Field::Find);
                let c = &self.st.cfg;
                for (f, t) in [(Field::Name, &c.general.name), (Field::Words, &c.pill.words), (Field::Engine, &c.search.own), (Field::Github, &c.feeds.github)] {
                    self.st.drafts.insert(f, TextBox::new(t));
                }
                self.st.autostart = crate::install::autostart();
                self.st.claude_ready = crate::install::claude_ready();
            }
            _ => {}
        }
    }
    /// Close what is open. `back`: return the keyboard to whoever had it.
    pub fn close(&mut self, back: bool) {
        self.end_peek();
        if matches!(self.grab, crate::input::Grab::Start { .. }) {
            win::capture(None);
            self.let_go();
        }
        self.clear_tray_menu();
        self.close_menu();
        self.shown.tip = None;
        let Some(p) = self.shown.panel.take() else { return };
        self.cover();
        match p.what {
            What::Switcher => self.clear_switch(),
            What::Start => self.theirs.closed(),
            _ => {}
        }
        self.commit_field();
        self.set_field(None);
        self.st.start_folder = None;
        self.forget_password();
        self.st.only = None;
        if matches!(p.what, What::Welcome(_)) && !self.st.cfg.general.welcomed {
            self.set(|c| c.general.welcomed = true);
        }
        self.watch(None);
        self.show_focus(None);
        self.soft = false;
        self.switch_cursor = None;
        self.dirty |= topic::VIEW;
        self.later(Tick::Trim, 5000);
        if back {
            self.hand_back();
        }
        self.before = 0;
        self.took_from_game = None;
        self.leave_to_game();
    }
    /// While the switcher is open a click anywhere is about it, on every screen. It has no focus to lose that would tell of
    /// a click beside it.
    fn cover(&mut self) {
        let on = self.panel() == Some(&What::Switcher);
        for s in &mut self.screens {
            s.cover(&self.st, on);
        }
    }
    /// On the screen of a game nothing of ours takes clicks, unless it was called there. The bar on another screen
    /// still does: a click that went through it would hit whatever is behind, and take the game's screen for nothing.
    fn leave_to_game(&self) {
        for s in &self.screens {
            let called = !self.soft && self.shown.panel.as_ref().is_some_and(|p| p.monitor == s.m.id);
            s.vanish(self.game && !called && taken(&self.covered, s.m.id));
        }
    }
    /// Let the target process finish switching without blocking the shell. A second choice
    /// replaces the first even if the first process is still busy.
    pub fn activate(&mut self, h: isize) {
        self.end_peek();
        self.check_activation(wins::activate(h));
    }

    pub fn check_activation(&mut self, request: Option<wins::Activation>) {
        self.activation = request;
        self.cancel(Tick::Activation);
        if self.activation.is_some() {
            self.after(Tick::Activation, 40);
        }
    }

    /// Return the keyboard to whoever had it, if it is still with us.
    fn hand_back(&mut self) {
        let mine = wins::foreground();
        if self.before != 0 && self.screens.iter().any(|s| s.input == mine) {
            // The window that was in front may be the one that was just closed.
            let next = Some(self.before).filter(|w| wins::exists(*w)).or_else(|| self.st.wins.iter().find(|w| !w.minimized && wins::exists(w.hwnd) && !wins::elsewhere(w.hwnd)).map(|w| w.hwnd));
            if let Some(w) = next {
                self.activate(w);
            }
        }
        self.before = 0;
    }
    pub fn forget_password(&mut self) {
        (self.st.wifi_ask, self.st.wifi_open, self.st.wifi_forget) = (None, None, None);
        self.st.wifi_show = false;
        self.st.drafts.remove(&Field::WifiPassword);
    }
    pub fn close_menu(&mut self) {
        if self.shown.menu.take().is_some() {
            self.show_focus(None);
            self.dirty |= topic::VIEW;
        }
    }
    /// Close the menu when nothing comes after it that would have the keyboard.
    pub fn leave_menu(&mut self) {
        self.close_menu();
        // An open panel goes on using it. One that opened by itself never had it.
        if self.shown.panel.is_none() || self.soft {
            self.hand_back();
        }
    }
    pub fn open_menu(&mut self, what: What, monitor: isize, x: f32, y: f32) {
        self.clear_tray_menu();
        // What was asked for another menu does not belong into this one.
        jobs::DOCUMENTS.next();
        if let What::Menu(Menu::App(id) | Menu::One(id, _)) = &what {
            self.st.jumps = if self.st.cfg.bar.jumps { smooth_platform::jumps::read(id) } else { vec![] };
            if self.st.cfg.bar.jumps && !has_recent(&self.st.jumps) && self.st.app(id).is_some() && smooth_platform::apps::opens_files(id) {
                jobs::documents(&self.link, id.clone());
            }
        }
        if let What::Menu(Menu::App(id) | Menu::One(id, _)) = &what {
            self.st.in_tray = self.windows_behind(id).is_empty() && self.icon_behind(id).is_some();
        }
        if what == What::Menu(Menu::Fonts) {
            self.st.fonts = self.gfx.shared.families();
        }
        self.shown.tip = None;
        self.cancel(Tick::Tip);
        self.show_focus(None);
        match what {
            What::Menu(Menu::Power) => self.st.can_hibernate = util::session::can_hibernate(),
            What::Menu(Menu::Adapter) => self.st.adapters = stats::adapters(),
            _ => {}
        }
        self.shown.menu = Some(Panel { what, monitor, from: rect(x, y, 0.0, 0.0) });
        self.dirty |= topic::VIEW;
        if !self.run.hands_off {
            if let Some(h) = self.screen(monitor).map(|s| s.input) {
                let front = wins::foreground();
                if front != h {
                    if !self.screens.iter().any(|s| s.input == front) {
                        self.before = front;
                    }
                    win::focus(h);
                } else if self.before == 0 {
                    // The click that opened it brought us forward already.
                    self.before = self.st.active;
                }
            }
        }
    }
    /// Whether this is already open, in any of its variants.
    pub fn is_open(&self, w: &What, monitor: isize) -> bool {
        self.shown.panel.as_ref().is_some_and(|p| p.monitor == monitor && (p.what == *w || matches!((&p.what, w), (What::Quick(_), What::Quick(_)))))
    }

    // Things that happen to the user.

    fn notes(&mut self, e: notify::Event) {
        if self.to.notes.is_none() {
            // Read before they were switched off.
            return;
        }
        match e {
            notify::Event::Denied => self.st.notes_denied = true,
            notify::Event::All(v, new) => {
                self.st.notes_denied = false;
                self.st.notes = v;
                if !new.is_empty() {
                    self.banner.told(Instant::now());
                }
                // Even from an app that is muted. The banner may be a moment behind.
                if self.st.notes.iter().any(|n| n.asks && new.contains(&n.id)) && !wins::let_banner() {
                    self.banner.asked(Instant::now());
                }
                // Pictures of people go when their messages do.
                let notes = &self.st.notes;
                self.st.icons.borrow_mut().retain(|k, _| k.strip_prefix(FACE).is_none_or(|p| notes.iter().any(|n| n.face.as_ref().is_some_and(|f| f.path == p))));
                let fresh: Vec<_> = self.st.notes.iter().filter(|n| new.contains(&n.id) && !self.st.mutes(n)).cloned().collect();
                for n in fresh.into_iter().rev() {
                    self.toast(n);
                }
            }
        }
        self.banners();
        self.dirty |= topic::NOTES;
    }
    /// What we show needs no banner of Windows. While we may not read it, there is only the banner.
    fn banners(&self) {
        let off = self.st.cfg.hides_banners() && !self.st.notes_denied && !self.run.trial && !self.run.hands_off;
        if wins::NO_BANNERS.swap(off, Relaxed) && !off {
            wins::let_banner();
        }
    }
    /// Do others see the screen? Asked when there is something to tell, so nobody has to watch for it.
    fn shared(&self) -> bool {
        self.st.cfg.alerts.quiet_shared && os::privacy::shared()
    }
    pub fn quiet(&self) -> bool {
        self.st.cfg.alerts.do_not_disturb || self.st.timer.as_ref().is_some_and(|t| t.focus && t.paused.is_none()) || self.shared()
    }
    /// Let the pill say something.
    pub fn toast(&mut self, n: notify::Note) {
        // The same thing said twice: by a program and by the phone, or as a balloon that Windows
        // turns into a notification.
        let text = format!("{}\n{}", n.title, n.body);
        let again = self.said.0 == text && self.said.1.elapsed() < Duration::from_secs(4);
        if again && n.tray.is_some() && self.st.toast.as_ref().is_some_and(|t| self.st.same_message(&n, &t.note)) {
            // Windows was faster, but only the program itself says who wants to know about a click.
            self.st.toast.as_mut().unwrap().note.tray = n.tray.clone();
        }
        self.said = (text, Instant::now());
        if again || self.told_by_shot(&n.aumid) {
            return;
        }
        // Agents are told about by `agents`, which knows the thread. OpenCode has more to say than it writes down.
        if [Maker::T3, Maker::Copilot].iter().any(|m| self.st.cfg.alerts.of(*m) != Agents::Off && self.st.app_by(*m).is_some_and(|a| a.id == self.st.sender(&n))) {
            return;
        }
        let secs = Duration::from_secs(self.st.cfg.alerts.seconds as u64);
        if self.st.cfg.alerts.codes {
            if let Some(d) = smooth_core::codes::find(&format!("{}\n{}", n.title, n.body)) {
                let from = if n.title.is_empty() { n.app.clone() } else { n.title.clone() };
                self.keep(StashKind::Code { code: d.clone(), from: from.clone() });
                if self.shared() {
                    return;
                }
                self.st.code = Some(Code { digits: d, from, copied: false, until: Instant::now() + CODE });
                self.st.told_on = self.teller();
                self.dirty |= topic::PILL;
                return;
            }
        }
        if self.st.cfg.alerts.in_pill && !self.quiet() {
            self.st.toast = Some(Toast { note: n, until: Instant::now() + secs, to: To::Sender });
            self.st.told_on = self.teller();
            self.dirty |= topic::NOTES;
        }
    }
    /// Whoever only flashes says nothing, but can be named.
    fn flashes(&mut self, id: &str) {
        let told = self.st.toast.as_ref().is_some_and(|t| self.st.sender(&t.note) == id);
        let alerts = &self.st.cfg.alerts;
        if alerts.flashing && !told && !alerts.muted.iter().chain(&alerts.no_flash).any(|m| m == id) {
            let app = self.st.app_name(id);
            let body = tr("Wants your attention").into();
            self.toast(notify::Note { id: 0, app: app.clone(), aumid: id.into(), title: app, body, at: util::now(), face: None, click: None, source: None, tray: None, asks: false });
            if let Some(t) = self.st.toast.as_mut().filter(|t| t.note.aumid == id) {
                t.to = To::Flash;
            }
        }
    }
    /// An icon in the notification area went blank. Some messengers let it blink when somebody writes.
    fn blank(&mut self, i: tray::Icon) {
        self.after(Tick::Blinks, REST.as_millis() as u64);
        if !self.blinks.blank((i.hwnd, i.uid), Instant::now()) {
            return;
        }
        let id = self.app_behind(&i);
        if id.is_empty() || self.st.owner.get(&self.st.active) == Some(&id) {
            return;
        }
        self.poke(&id, Poke::Hop(LEAP));
        self.flashes(&id);
        self.st.blinking.insert(id, i);
        self.dirty |= topic::APPS;
    }
    fn app_behind(&self, i: &tray::Icon) -> String {
        self.st.app_of(util::process_path(tray::owner_pid(i)).unwrap_or_default())
    }
    /// The icon an app has in the notification area, unless it has several.
    pub fn icon_behind(&self, id: &str) -> Option<tray::Icon> {
        let mut all = self.st.tray.iter().filter(|i| i.available() && self.app_behind(i) == id);
        all.next().filter(|_| all.next().is_none()).cloned()
    }
    /// The screen that tells about what has just come; none if all of them do.
    fn teller(&self) -> Option<isize> {
        let on = match self.st.cfg.alerts.screen {
            TellOn::All => return None,
            TellOn::Main => self.st.main,
            TellOn::Used => {
                // What is in front may be the desktop, which is on all of them.
                let front = wins::foreground();
                let window = self.st.wins.iter().any(|w| w.hwnd == front) || self.screens.iter().any(|s| s.input == front);
                let at = self.pointer();
                if window {
                    wins::monitor_of(front)
                } else {
                    util::monitor_at(at.0, at.1)
                }
            }
        };
        self.screens.iter().any(|s| s.m.id == on).then_some(on)
    }
    /// A message of our own.
    pub fn say(&mut self, title: &str, body: &str) {
        let n = notify::Note {
            id: 0,
            app: smooth_core::APP.into(),
            aumid: String::new(),
            title: title.into(),
            body: body.into(),
            at: util::now(),
            face: None,
            click: None,
            source: None,
            tray: None,
            asks: false,
        };
        self.st.toast = Some(Toast { note: n, until: Instant::now() + Duration::from_secs(self.st.cfg.alerts.seconds as u64), to: To::Sender });
        self.st.told_on = self.teller();
        crate::uia::announce(self, &format!("{title} {body}"));
        self.dirty |= topic::NOTES;
    }
    /// Whether the tray icons are shown in a panel, which has the keyboard. On the bar they leave it where it is.
    fn tray_in_panel(&self) -> bool {
        matches!(self.panel(), Some(What::Quick(Quick::Main) | What::Widget(Island::Tray)))
    }
    /// A tray app can only take focus for its menu if the foreground app grants it. Until the menu is gone the bar stays
    /// below it.
    pub fn begin_tray_menu(&mut self, input: isize, window: isize, pid: u32) {
        if pid == 0 || self.run.hands_off {
            return;
        }
        let panel = self.tray_in_panel();
        if panel && wins::foreground() != input {
            win::focus(input);
        }
        self.tray_menu = Some(TrayMenu { window, pid, input, focus: MenuFocus::Waiting });
        self.make_way(0);
        // On the bar nothing waits to be closed, so a slow program may take its time.
        self.later(Tick::TrayMenu, if panel { 500 } else { 3000 });
    }

    pub fn resume_tray_input(&mut self, input: isize) {
        if !self.run.hands_off && self.tray_in_panel() && self.tray_menu.as_ref().is_some_and(|menu| menu.input == input) && wins::foreground() != input {
            win::focus(input);
        }
    }

    /// Is the menu of a tray icon open, or about to be? The bar does not leave from under it.
    fn in_tray_menu(&self) -> bool {
        self.tray_menu.as_ref().is_some_and(|m| matches!(m.focus, MenuFocus::Waiting) || wins::menu_of(m.pid, |h| self.st.wins.iter().any(|w| w.hwnd == h)))
    }
    fn clear_tray_menu(&mut self) {
        self.tray_menu = None;
        self.cancel(Tick::TrayMenu);
        self.make_way(0);
    }
    /// What a tray icon opens may lie where the bar is, and not all of it stays on top by itself. The bar goes below it, but
    /// not below a window that is there to stay.
    fn make_way(&mut self, front: isize) {
        let menu = self.tray_menu.as_ref().filter(|m| m.focus == MenuFocus::App && !wins::stays(front));
        for s in &mut self.screens {
            s.make_way(if menu.is_some_and(|m| m.input == s.input) { front } else { 0 });
        }
    }

    fn tray_foreground(&mut self, settled: bool) {
        let front = wins::foreground();
        let front_pid = wins::pid(util::hwnd(front));
        let known = |h| self.st.wins.iter().any(|w| w.hwnd == h);
        let Some(menu) = &mut self.tray_menu else { return };
        let foreground = if front == menu.input {
            Foreground::Panel
        } else if front_pid == menu.pid || (wins::same_app(menu.pid, front_pid) && wins::menu_of(menu.pid, known)) {
            Foreground::Owner
        } else {
            Foreground::Elsewhere
        };
        match menu.focus.change(foreground, settled, wins::exists(menu.window)) {
            tray_menu::Action::KeepWaiting => {}
            tray_menu::Action::TrackOwner => {
                menu.focus = MenuFocus::App;
                self.cancel(Tick::TrayMenu);
                self.make_way(front);
            }
            tray_menu::Action::WaitForExit => self.later(Tick::TrayMenu, 120),
            tray_menu::Action::Clear => self.clear_tray_menu(),
            tray_menu::Action::Close => self.close(false),
            tray_menu::Action::Restore => {
                let input = menu.input;
                self.clear_tray_menu();
                if self.tray_in_panel() {
                    win::focus(input);
                }
            }
        }
    }

    /// Programs draw them for the taskbar of Windows, sometimes only in black or only in white.
    fn tray_pictures(&self) {
        let mut icons = self.st.icons.borrow_mut();
        icons.retain(|k, _| !k.starts_with("tray:"));
        for (i, t) in self.st.tray.iter().enumerate() {
            let b = t.image.as_ref().map(|p| {
                let lit = if self.st.pal.dark { os::image::for_dark(p) } else { os::image::for_light(p) };
                Bitmap::new(p.w, p.h, lit.map_or_else(|| p.bgra.clone(), |l| l.bgra))
            });
            icons.insert(format!("tray:{i}"), b);
        }
    }
    fn tray(&mut self, e: tray::Event) {
        match e {
            tray::Event::Icons(mut v) => {
                // Without words of its own, an icon goes by the name of its program.
                for i in v.iter_mut().filter(|i| i.available() && i.tip.trim().is_empty()) {
                    i.tip = self.st.app_name(&self.app_behind(i));
                }
                let blank = |i: &tray::Icon| i.image.as_ref().is_some_and(|p| p.bgra.iter().all(|b| *b == 0));
                let seen = |i: &tray::Icon| self.st.tray.iter().any(|o| (o.hwnd, o.uid) == (i.hwnd, i.uid) && !blank(o));
                let gone: Vec<_> = v.iter().filter(|i| i.available() && blank(i) && seen(i)).cloned().collect();
                self.st.tray = v;
                gone.into_iter().for_each(|i| self.blank(i));
                self.tray_pictures();
                self.dirty |= topic::TRAY;
            }
            tray::Event::Badges(all) => {
                self.st.badges = all.into_iter().map(|(w, p)| (w, Bitmap::new(p.w, p.h, p.bgra.clone()))).collect();
                self.dirty |= topic::APPS;
            }
            tray::Event::Progress(all) => {
                self.st.progress = all;
                self.dirty |= topic::APPS;
            }
            tray::Event::Balloon { hwnd, title, body, icon } => {
                // Its icon may be one from before we started, which nobody told us about.
                let id = self.st.app_of(util::process_path(tray::window_pid(hwnd)).unwrap_or_default());
                if !self.st.cfg.alerts.muted.contains(&id) {
                    let app = self.st.app_name(&id);
                    self.toast(notify::Note { id: 0, app, aumid: id, title, body, at: util::now(), face: None, click: None, source: None, tray: icon, asks: false });
                }
            }
        }
    }
    /// Say when a limit is nearly used up, and when it is back.
    fn limits(&mut self) {
        let now = util::now();
        let seats = usage::seats(&self.st.cfg.ai, &self.st.accounts);
        let mut news = vec![];
        for (p, seat) in self.st.accounts.iter().zip(seats) {
            for w in &p.windows {
                let is = w.current(now);
                let was = self.used_up.insert((p.id.clone(), w.label.clone(), w.length), is.used);
                if let Some(t) = was.and_then(|was| usage::turn(was, is.used)).filter(|_| seat != Showing::Hidden) {
                    news.push((p.name.clone(), t, is));
                }
            }
        }
        if self.st.cfg.ai.warn && !self.quiet() {
            for (name, t, w) in news {
                let what = views::widgets::window_name(&w);
                let limit = |used| views::bar::limit(&self.st.cfg.ai, used);
                match t {
                    Turn::NearlyOut if w.resets_at > now => {
                        self.say(&pair(name, tr("limit nearly used up")), &pair(&what, limit(w.used) + comma() + &tr("resets in {}").replace("{}", &smooth_core::i18n::span(w.resets_at - now))))
                    }
                    Turn::NearlyOut => self.say(&pair(name, tr("limit nearly used up")), &pair(&what, limit(w.used))),
                    Turn::Fresh => self.say(&pair(name, tr("limit is back")), &what),
                }
            }
        }
    }
    /// Asks for the agents of a program when it has written something, or forgets them when nobody wants to know.
    fn look_at_agents(&mut self, by: Maker) {
        /// How often to look without a sign. A session of GitHub Copilot may be new, and one of any program may have died without a word.
        const AGAIN: Duration = Duration::from_secs(15);
        let of = &mut self.agents[by as usize];
        if self.st.cfg.alerts.of(by) == Agents::Off {
            if of.looked.is_some() {
                *of = Default::default();
                self.agents(by, None);
            }
            return;
        }
        let at = match by {
            Maker::T3 => vec![os::agents::root().and_then(|r| os::agents::stamp(&r))],
            Maker::Copilot => os::copilot::stamp(&of.files),
            Maker::OpenCode => vec![os::opencode::database().and_then(|f| os::opencode::stamp(&f))],
        };
        if at != of.at || of.looked.is_none_or(|t| by != Maker::T3 && t.elapsed() > AGAIN) {
            (of.at, of.looked) = (at, Some(Instant::now()));
            jobs::agents(&self.link, by);
        }
    }
    /// Agents have moved on. What matters most is told, unless the user is looking at it anyway.
    fn agents(&mut self, by: Maker, now: Option<Vec<Agent>>) {
        let known = std::mem::replace(&mut self.agents[by as usize].known, now.is_some());
        let now = now.unwrap_or_default();
        let all = self.st.agents.get_or_insert_default();
        let was: Vec<Agent> = all.extract_if(.., |a| a.by == by).collect();
        all.extend(now.iter().cloned());
        all.sort_by_key(|a| a.by as u8);
        if was == now {
            return;
        }
        self.dirty |= topic::APPS | topic::PILL;
        // What was there at the first look is no news.
        if !known {
            return;
        }
        let mut news = smooth_core::agents::news(&was, &now);
        news.retain(|a| a.phase.wanted(self.st.cfg.alerts.of(by)));
        let Some(a) = news.into_iter().max_by_key(|a| (a.phase.waits(), a.phase == Phase::Failed)).cloned() else { return };
        let app = self.st.program(&a).map_or(String::new(), |a| a.id.clone());
        let looking = match a.within[..] {
            [] => !app.is_empty() && self.st.owner.get(&self.st.active) == Some(&app),
            _ => self.st.window(&a).is_some_and(|w| w.hwnd == self.st.active),
        };
        if looking || self.quiet() {
            return;
        }
        let body = [views::bar::doing(a.phase), a.project.as_str()].into_iter().filter(|t| !t.is_empty()).collect::<Vec<_>>().join(" · ");
        self.say(&a.title, &body);
        if let Some(t) = &mut self.st.toast {
            (t.note.app, t.note.aumid, t.to) = (by.name().into(), app, To::Thread(a.id));
        }
    }
    // New versions.

    /// The first moments of this copy. If it is an update, or one that had to be taken back, that is worth a word.
    fn arrived(&mut self) {
        let kept = file("timer.json");
        if kept.exists() {
            let t: KeptTimer = store::load(&kept);
            if let Some(ms) = t.now(util::now()) {
                let left = Duration::from_millis(ms as u64);
                let mut timer = Timer { total: t.total, ends: Instant::now(), paused: Some(left), focus: t.focus };
                if !t.paused {
                    timer.go_on();
                }
                self.st.timer = Some(timer);
            } else {
                let _ = std::fs::remove_file(kept);
            }
        }
        let was = self.memory.clone();
        let own = Version::own();
        let news = self.memory.begin(own);
        if self.memory != was {
            crate::install::refresh();
            let _ = store::save(&crate::update::memory_file(), &self.memory);
        }
        // Whoever has just updated may ask at once what is new. Otherwise there is no hurry, and maybe no network yet.
        self.after(Tick::Update, if news == Some(News::Updated) { 1000 } else { 40_000 });
        // By then the old copy has seen that this one is well.
        self.after(Tick::Clean, 40_000);
        let own = own.to_string();
        match news {
            Some(News::Updated) => self.say_update(&tr("Smooth is now {}").replace("{}", &own), tr("Click to see what is new")),
            Some(News::Failed(v)) => self.say_update(&tr("Smooth {} did not start").replace("{}", &v), &tr("So this is {} again").replace("{}", &own)),
            None => {}
        }
    }
    /// A word about a version; a click on it shows more.
    fn say_update(&mut self, title: &str, body: &str) {
        self.say(title, body);
        if let Some(t) = &mut self.st.toast {
            t.to = To::Update;
            t.until += Duration::from_secs(6);
        }
    }
    pub fn look_for_update(&mut self) {
        if !self.st.update.busy() {
            self.st.update.stage = Stage::Looking;
            self.dirty |= topic::UPDATE;
            crate::update::look(&self.link);
        }
        if self.st.cfg.general.updates {
            // The only start there is when this was switched on after the program had started.
            self.later(Tick::Update, LOOK);
        }
    }
    fn newest(&mut self, a: Answer) {
        let u = &mut self.st.update;
        if u.busy() {
            return;
        }
        let asked = u.stage == Stage::Looking;
        u.stage = Stage::Rest;
        match a {
            Answer::Newest(r) => (u.release, u.looked) = (Some(r), Some(util::local_now())),
            Answer::Nothing => u.looked = Some(util::local_now()),
            Answer::Silence => {
                if asked {
                    u.stage = Stage::Failed(tr("GitHub does not answer").into());
                }
                self.later(Tick::Update, 30 * 60_000);
            }
        }
        self.dirty |= topic::UPDATE;
        // Told once for each version, and not while somebody wants quiet. A later look tells it then.
        let Some(v) = self.st.update.newer().map(|r| r.version) else { return };
        let looking = asked || matches!(self.panel(), Some(What::Update));
        if (looking || !self.quiet() && !self.game) && self.memory.tell(v) {
            let _ = store::save(&crate::update::memory_file(), &self.memory);
            if looking {
                return;
            }
            self.say_update(&tr("Smooth {} is here").replace("{}", &v.to_string()), tr("Click to see what is new"));
        }
    }
    /// Written down at once, so that it goes on after an update, a restart of Windows or a crash.
    pub fn timer_changed(&mut self) {
        self.cancel(Tick::Second);
        self.dirty |= topic::TIMER;
        let kept = file("timer.json");
        if let Some(t) = &self.st.timer {
            let t = KeptTimer { total: t.total, left: t.left().as_millis() as i64, at: util::now(), paused: t.paused.is_some(), focus: t.focus };
            let _ = store::save(&kept, &t);
        } else {
            let _ = std::fs::remove_file(kept);
        }
    }

    /// Tell about what will begin, for whoever wants that.
    fn remind_between(&mut self, last: i64, now: i64, include_own: bool) {
        self.reminded.retain(|(start, _)| *start > now - 86_400);
        if self.shared() {
            return;
        }
        let Some((start, title, body, link)) = next_due_reminder(&self.st, last, now, &self.reminded, include_own) else {
            return;
        };
        self.reminded.insert((start, title.clone()));
        let _ = unsafe { windows::Win32::System::Diagnostics::Debug::MessageBeep(MB_ICONASTERISK) };
        self.say_long(&title, &body, To::Event(link));
    }
    /// Say something that somebody who has just left the desk should still find.
    fn say_long(&mut self, title: &str, body: &str, to: To) {
        self.say(title, body);
        if let Some(t) = &mut self.st.toast {
            (t.to, t.until) = (to, t.until.max(Instant::now() + Duration::from_secs(20)));
        }
    }
    fn timer_done(&mut self) {
        let Some(t) = self.st.timer.take() else { return };
        if self.st.cfg.home.ring {
            audio::ring(true);
        } else {
            let _ = unsafe { windows::Win32::System::Diagnostics::Debug::MessageBeep(MB_ICONASTERISK) };
        }
        let rest = if t.focus { self.st.cfg.home.break_minutes * 60 } else { 0 };
        let mut body = smooth_core::i18n::exact(t.total);
        if rest > 0 {
            self.st.timer = Some(Timer::new(rest, false));
            body = pair(tr("Break"), smooth_core::i18n::exact(rest));
        }
        // Nothing was said of them while they came.
        let since = util::now() - t.total;
        let missed = self.st.notes.iter().filter(|n| t.focus && n.at >= since && !self.st.mutes(n));
        let missed = smooth_core::toast::callers(&missed.map(|n| n.app.as_str()).collect::<Vec<_>>());
        if !missed.is_empty() {
            body = tr("Meanwhile: {}").replace("{}", &missed);
            self.st.tab = Tab::Notes;
        }
        self.say_long(if t.focus { tr("Focus is over") } else { tr("Time is up") }, &body, To::Timer(t.focus));
        self.timer_changed();
    }

    // Settings and files.

    /// Change the settings and do whatever follows from the change.
    pub fn set(&mut self, f: impl FnOnce(&mut Config)) {
        let was = self.st.cfg.clone();
        f(&mut self.st.cfg);
        self.changed(was);
    }
    /// Apart from `set`, or the program would hold a copy of all this for every one of its callers.
    fn changed(&mut self, was: Config) {
        self.st.cfg.repair();
        let now = self.st.cfg.clone();
        if was == now {
            return;
        }
        self.unsaved.config = true;
        self.after(Tick::Save, 400);
        if was.look != now.look || was.general.language != now.general.language || was.bar.round_icons != now.bar.round_icons {
            if was.look.font != now.look.font {
                self.gfx.shared.set_family(&now.look.font);
            }
            self.look();
            if (was.look.glass, was.look.saving) != (now.look.glass, now.look.saving) {
                self.wallpaper();
            }
            self.after(Tick::Restyle, 25);
        }
        if was.general.size != now.general.size || was.bar.edge != now.bar.edge || self.with_bar(&was) != self.with_bar(&now) {
            let open = self.shown.panel.clone();
            self.start_over();
            // Stay in the settings while trying things out.
            if let Some(p) = open {
                self.open(p.what, Some(p.monitor), None);
            }
        }
        let g = |c: &Config| {
            let g = &c.general;
            let hides: Vec<Hide> = self.st.displays.iter().map(|d| c.bar.hide_on(&d.key)).collect();
            let keys = (g.win_key, c.search.windows_start, g.alt_tab, g.media_keys, g.clips_key && c.feeds.clipboard, g.search_key);
            (hides, g.replace_taskbar, keys, c.home.notifications, c.bar.reserve_space, c.bar.hide, c.bar.backing)
        };
        if g(&was) != g(&now) {
            self.take_over();
            self.look_around();
        } else if other_keys(&was, &now) {
            self.take_keys();
        }
        if other_room(&was, &now) {
            // A slider changes it many times in a row.
            self.later(Tick::Settled, 300);
        }
        if !now.alerts.shots || !now.feeds.clipboard {
            self.drop_shot();
        }
        if was.pill.quiet != now.pill.quiet {
            media::quiet(&now.pill.quiet);
            let _ = self.to.media.send(media::Cmd::Sessions);
        }
        if was.alerts.downloads != now.alerts.downloads {
            os::downloads::stop();
            if now.alerts.downloads {
                os::downloads::watch(self.link.post(Msg::Downloaded));
            }
        }
        if was.pill != now.pill {
            self.lyrics();
        }
        self.st.stash.most = Some(now.feeds.remember);
        if was.weather.town != now.weather.town {
            self.st.weather = None;
            self.st.towns.clear();
            // What is still on its way is about the town before.
            jobs::WEATHER.next();
            jobs::TOWNS.next();
            self.later(Tick::Weather, 0);
        }
        if was.weather.air != now.weather.air {
            self.later(Tick::Weather, 0);
        }
        if was.feeds.calendars != now.feeds.calendars {
            self.st.events.clear();
            jobs::CALENDARS.next();
            self.later(Tick::Calendars, 0);
        }
        if now.reads_notifications() != self.to.notes.is_some() {
            self.to.notes(notify::Cmd::Stop);
            self.to.notes = now.reads_notifications().then(|| notify::start(self.link.post(Msg::Notes)));
            self.st.notes.clear();
            self.st.notes_denied = false;
        }
        self.banners();
        if was.bar.badges != now.bar.badges {
            if let Some(old) = self.to.badges.take() {
                let _ = old.send(notify::Cmd::Stop);
            }
            self.to.badges = now.bar.badges.then(|| badges::start(self.link.post(Msg::Numbers)));
            self.st.numbers.clear();
        }
        if was.status.keyboard != now.status.keyboard {
            self.look_at_keyboard();
        }
        if (was.search.folders, was.search.apps_as) != (now.search.folders, now.search.apps_as) {
            self.apps_at = None;
            self.refresh_apps();
        }
        if Maker::ALL.iter().any(|m| was.alerts.of(*m) != now.alerts.of(*m)) {
            self.after(Tick::Agents, 0);
        }
        if was.ai != now.ai {
            self.watch_sources();
            self.after(Tick::Limits, 0);
        }
        if now.general.updates && !was.general.updates {
            self.look_for_update();
        }
        if was.feeds.github != now.feeds.github {
            self.st.github.clear();
            jobs::GITHUB.next();
            self.later(Tick::Github, 0);
        }
        if was.bar.pins != now.bar.pins || was.bar.hidden_apps != now.bar.hidden_apps || was.bar.always_show != now.bar.always_show || was.bar.recent != now.bar.recent {
            self.windows();
        }
        if was.bar.pins != now.bar.pins || was.bar.start_pins != now.bar.start_pins {
            crate::search::pins_changed(&mut self.st);
        }
        if was.bar.adapter != now.bar.adapter {
            self.st.traffic.clear();
            self.later(Tick::Stats, 0);
        }
        let shows = |c: &Config, i| c.bar.zone(i).map(|_| (c.bar.disk, c.bar.gpu, c.bar.card.clone()));
        if [Island::Disk, Island::Gpu].into_iter().any(|i| shows(&now, i).is_some() && shows(&now, i) != shows(&was, i)) {
            self.looks = 0;
            self.later(Tick::Stats, 0);
        }
        if was.bar.icons != now.bar.icons || was.bar.magnify != now.bar.magnify || was.bar.growth != now.bar.growth || was.bar.icon_size != now.bar.icon_size {
            self.after(Tick::Restyle, 0);
        }
        if now.bar.zone(Island::Wallpaper).is_some() && was.bar.zone(Island::Wallpaper).is_none() {
            self.wallpaper();
        }
        self.dirty = topic::ALL;
    }

    fn watch_sources(&mut self) {
        let files: Vec<&String> = self.st.cfg.ai.sources.iter().filter(|s| !s.starts_with("https://")).collect();
        self.sources.retain(|w| files.contains(&&w.0));
        for f in files {
            if !self.sources.iter().any(|w| w.0 == *f) {
                self.sources.push((f.clone(), jobs::watch_source(&self.link, f)));
            }
        }
    }
    /// Take over what somebody else wrote into the settings file, and leave the file as it is. What was changed in the program
    /// and is not written yet comes first.
    fn reread(&mut self) {
        let path = file(CONFIG);
        if self.unsaved.config || written(&path) == self.config_at {
            return;
        }
        // Not what is about to be replaced by our own newer one.
        self.writer.finish();
        let at = written(&path);
        if at.is_none() {
            return;
        }
        // Busy for a moment: whoever writes it may be halfway through.
        let Ok(bytes) = std::fs::read(&path) else { return self.after(Tick::Reread, 1000) };
        self.config_at = at;
        // In whatever way it was saved: the `>` of PowerShell writes what Notepad calls Unicode. What is no text changes nothing.
        if let Some(c) = smooth_core::store::text(&bytes).and_then(|t| Config::changed(&t)) {
            self.set(|now| *now = c);
            self.unsaved.config = false;
        }
    }

    pub fn save(&mut self) {
        let u = std::mem::take(&mut self.unsaved);
        let (st, to) = (&self.st, &self.writer);
        let mut ok = true;
        if u.config {
            ok &= st.cfg.text().and_then(|t| to.write(file(CONFIG), t.into_bytes(), |b| b)).is_ok();
        }
        if u.todos {
            ok &= to.save(file(TODOS), &st.todos).is_ok();
        }
        if u.own {
            ok &= to.save(file(OWN), &st.own).is_ok();
        }
        if u.stash {
            ok &= serde_json::to_vec(&st.stash).is_ok_and(|b| to.write(file(STASH), b, vault::seal).is_ok());
        }
        if u.screen {
            ok &= to.save(file(SCREEN), &st.screen).is_ok();
        }
        if u.habits {
            ok &= to.save(file(HABITS), &st.habits).is_ok();
        }
        if !ok {
            // The disk may be full or busy; what is not written yet is not forgotten.
            self.unsaved = u;
            self.later(Tick::Save, 30_000);
        }
    }
    /// The same for a file that could not be written on the other thread.
    fn not_saved(&mut self, path: &Path) {
        let u = &mut self.unsaved;
        match path.file_name().and_then(|n| n.to_str()) {
            Some(CONFIG) => u.config = true,
            Some(TODOS) => u.todos = true,
            Some(OWN) => u.own = true,
            Some(STASH) => u.stash = true,
            Some(SCREEN) => u.screen = true,
            Some(HABITS) => u.habits = true,
            _ => return,
        }
        self.after(Tick::Save, 30_000);
    }
    /// Save, and wait for the disk: the program or the computer may be gone in a moment.
    pub fn save_now(&mut self) {
        self.save();
        self.writer.finish();
    }

    pub fn quit(&mut self) {
        self.quit = true;
    }
    fn leave(&mut self) {
        self.end_peek();
        wins::let_banner();
        // From now on nobody is told that this copy is running, so another one can take its place.
        win::destroy(self.host);
        self.screen_time();
        self.save_now();
        audio::stop_listening();
        keys::stop();
        tray::stop();
        smooth_platform::indicator::stop();
        self.tray_hover.end();
        self.screens.clear();
        if !self.run.trial {
            taskbar::give_back(Duration::from_secs(2));
            self.rooms.clone().follow_soon();
        }
    }

    // For the parts of the program that live in other files.

    pub fn link_host(&self) -> isize {
        self.host
    }
    /// Whose keyboard it was before a panel took it, or 0.
    pub fn before(&self) -> isize {
        self.before
    }
}

/// What the shell hook says when a window has come, and when one is in front.
const CREATED: u32 = 1;
const ACTIVATED: [u32; 2] = [4, 0x8004];

/// May a window that is not on the bar still get there without anybody saying so? Some programs show it first and ask for
/// its place on the taskbar afterwards.
fn may_come_later(code: u32, on_bar: bool) -> bool {
    !on_bar && (code == CREATED || ACTIVATED.contains(&code))
}

/// Whether Smooth should step aside for a game.
/// While already stepped aside, keep hands off as long as a native Windows shell overlay (Start
/// menu, Search, Task View) holds foreground focus so a second `Win` press closes the native menu
/// instead of opening Smooth's bar and Start menu underneath it.
fn step_aside_game(enabled: bool, was_game: bool, covered: bool, front_is_game: bool, front_is_shell_overlay: bool) -> bool {
    enabled && (covered && front_is_game || was_game && front_is_shell_overlay)
}

/// Whether the bar needs more or less room now, apart from what `take_over` and `start_over` see to.
fn other_room(was: &Config, now: &Config) -> bool {
    was.bar.distance != now.bar.distance
}

/// Whether a change is about keys that are taken, and nothing else `take_over` sees to.
fn other_keys(was: &Config, now: &Config) -> bool {
    (was.pill.changes, was.switcher.same_app) != (now.pill.changes, now.switcher.same_app)
}

/// Does a game have this screen? One that is not seen on any may have them all.
fn taken(covered: &[isize], screen: isize) -> bool {
    covered.is_empty() || covered.contains(&screen)
}

/// Start the interface and stay in it until the end.
pub fn start(run: Run) -> Result<()> {
    unsafe { RoInitialize(RO_INIT_SINGLETHREADED)? };
    // Animations need it for as long as the thread runs.
    let _queue =
        unsafe { CreateDispatcherQueueController(DispatcherQueueOptions { dwSize: size_of::<DispatcherQueueOptions>() as u32, threadType: DQTYPE_THREAD_CURRENT, apartmentType: DQTAT_COM_STA })? };
    // For dragging things onto the bar.
    unsafe { windows::Win32::System::Ole::OleInitialize(None)? };
    App::new(run)?.main_loop();
    Ok(())
}

/// Right after the computer has started the graphics may not be ready yet.
fn patiently<T>(mut make: impl FnMut() -> Result<T>) -> Result<T> {
    for _ in 0..10 {
        if let Ok(made) = make() {
            return Ok(made);
        }
        std::thread::sleep(Duration::from_secs(2));
    }
    make()
}

/// The windows that can cover something. `behind`: those the desktop was raised over.
fn in_sight<'a>(wins: &'a [wins::Win], behind: &'a [isize]) -> impl Iterator<Item = &'a wins::Win> {
    wins.iter().filter(|w| !w.minimized && !behind.contains(&w.hwnd) && !wins::elsewhere(w.hwnd))
}

fn active_levels(listening: bool, playing: bool, incoming: [f32; os::audio::BANDS]) -> Option<[f32; os::audio::BANDS]> {
    (listening && playing).then_some(incoming)
}

/// Find a live window handle for an icon key, skipping earlier matching tasks that currently have no windows.
fn icon_window_for<'a>(tasks: &[smooth_core::tasks::Task], key: &str, mut base_app: impl FnMut(&str) -> Option<&'a str>) -> Option<isize> {
    tasks.iter().filter(|t| t.id == key || base_app(&t.id) == Some(key)).find_map(|t| t.windows.first().copied())
}

/// Keys whose retry is due and whose cache slot is still pending (`Some(None)`).
/// Entries that already loaded or were evicted are dropped from the retry tracker.
fn due_icon_reloads(icons: &HashMap<String, Option<Rc<Bitmap>>>, retries: &mut smooth_core::icons::Retries, now: Instant) -> Vec<String> {
    let mut due = vec![];
    for k in retries.take_due(now) {
        if matches!(icons.get(&k), Some(None)) {
            due.push(k);
        } else {
            retries.forget(&k);
        }
    }
    due
}

/// Apply a completed icon load without clobbering an existing picture or poisoning an evicted slot.
/// Returns `true` when the cache gained a picture and views need repainting.
fn apply_icon(icons: &mut HashMap<String, Option<Rc<Bitmap>>>, retries: &mut smooth_core::icons::Retries, key: String, picture: Option<Rc<Bitmap>>, now: Instant) -> bool {
    match picture {
        Some(bmp) => {
            // Whatever is still in use will be asked for again.
            if icons.len() > 500 {
                icons.retain(|k, _| k.starts_with("tray:"));
                retries.clear();
            }
            retries.forget(&key);
            icons.insert(key, Some(bmp));
            true
        }
        None => {
            match icons.get(&key) {
                Some(None) => {
                    retries.failed(&key, now);
                }
                Some(Some(_)) | None => {
                    retries.forget(&key);
                }
            }
            false
        }
    }
}

/// Whether the pointer is on what shows the current notification: the corner card, or the pill on a screen that shows
/// that notification and is not covered by a newer screenshot.
fn toast_pointed(st: &State, hovered: Option<(isize, Slot)>, now: Instant) -> bool {
    let Some(t) = &st.toast else { return false };
    match hovered {
        Some((monitor, Slot::Note)) => st.cfg.alerts.card != Corner::Off && st.tells(monitor),
        Some((monitor, Slot::Bar(Island::Pill))) => st.cfg.alerts.card == Corner::Off && st.tells(monitor) && !st.shot.is_some_and(|s| s.until > now && s.until > t.until),
        _ => false,
    }
}

/// Keeps a notification open while what shows it is pointed at, and clears it once its time is up.
fn expire_toast(st: &mut State, hovered: Option<(isize, Slot)>, now: Instant) {
    if toast_pointed(st, hovered, now) {
        if let Some(t) = &mut st.toast {
            t.until = t.until.max(now + Duration::from_secs(1));
        }
    }
    if st.toast.as_ref().is_some_and(|t| t.until <= now) {
        st.toast = None;
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum FlashAction {
    /// The flashing window (or its root owner) is already in front.
    Ignore,
    /// Another window of the active app flashed: mark the window without hopping or popping a pill notice.
    MarkOnly,
    /// A background app flashed: mark the window, hop its icon, and show the pill notice.
    Notify,
}

/// The app currently in front, using `front_pid` to recognise newly opened unowned dialogs before `Tick::Windows` runs.
fn active_app_id(st: &State, front: isize, front_root: isize, front_is_ours: bool, front_pid: u32) -> Option<String> {
    if front == 0 || front_is_ours {
        return st.owner.get(&st.active).cloned();
    }
    for h in [front_root, front] {
        if h != 0 {
            if let Some(id) = st.owner.get(&h) {
                return Some(id.clone());
            }
        }
    }
    if front_pid != 0 {
        if let Some(w) = st.wins.iter().find(|w| w.pid == front_pid) {
            return st.owner.get(&w.hwnd).cloned();
        }
    }
    None
}

/// How to respond to a `HSHELL_FLASH` for `flashing` (whose root owner is `flashing_root`).
fn flash_action(flashing: isize, flashing_root: isize, active: isize, front: isize, front_root: isize, flashing_app: Option<&str>, active_app: Option<&str>) -> FlashAction {
    let same_window = flashing == active || (flashing_root != 0 && flashing_root == active) || (front != 0 && (flashing == front || (flashing_root != 0 && flashing_root == front_root)));
    if same_window {
        return FlashAction::Ignore;
    }
    if flashing_app.is_some_and(|id| active_app == Some(id)) {
        return FlashAction::MarkOnly;
    }
    FlashAction::Notify
}

#[cfg(test)]
mod tests {
    use super::*;

    /// As Counter-Strike 2 does in exclusive full screen, with the window of Steam behind it.
    #[test]
    fn a_panel_survives_a_game_that_minimizes_itself() {
        let ms = |n| Some(Duration::from_millis(n));
        assert!(lost_to_nobody(ms(400), true, false));
        // A click elsewhere, a game that is still there, much later, or no game at all: the panel closes as always.
        assert!(!lost_to_nobody(ms(400), true, true));
        assert!(!lost_to_nobody(ms(400), false, false));
        assert!(!lost_to_nobody(ms(5000), true, false));
        assert!(!lost_to_nobody(None, true, false));
    }

    #[test]
    fn progress_ticks_only_while_a_line_can_move() {
        assert!(!progress_moves(true, 10.0, 0.0));
        assert!(!progress_moves(false, 10.0, 60.0));
        assert!(!progress_moves(true, 60.0, 60.0));
        assert!(progress_moves(true, 59.9, 60.0));
        assert!(progress_moves(true, 0.0, 60.0));
    }

    #[test]
    fn a_bar_next_to_a_game_is_still_measured() {
        assert_eq!(measure_every(true, false, true, 30), Some(5000));
        assert_eq!(measure_every(true, false, false, 30), Some(2000));
        assert_eq!(measure_every(false, true, true, 30), Some(1000));
        assert_eq!(measure_every(false, false, true, 30), None);
    }
    /// Such as when Win brings the bar back over a game.
    #[test]
    fn old_numbers_are_replaced_at_once() {
        assert_eq!(measure_every(true, false, true, 0), Some(0));
        assert_eq!(measure_every(true, false, true, 1), Some(250));
        assert_eq!(measure_every(true, false, true, 2), Some(5000));
    }

    #[test]
    fn only_new_windows_are_looked_at_again() {
        let codes = [CREATED, 2, ACTIVATED[0], 6, ACTIVATED[1], 0x8006];
        assert_eq!(codes.map(|c| may_come_later(c, false)), [true, false, true, false, true, false]);
        assert_eq!(codes.map(|c| may_come_later(c, true)), [false; 6]);
    }

    #[test]
    fn every_screen_has_its_own_wallpaper() {
        let picture = |c: u8| os::image::Pixels { w: 1, h: 1, bgra: vec![c, c, c, 255] };
        let mut have = HashMap::new();
        assert!(replace_pictures(&mut have, vec![(1, picture(10)), (2, picture(20))]));
        assert_eq!((have[&1].bgra[0], have[&2].bgra[0]), (10, 20));
        assert!(!replace_pictures(&mut have, vec![(1, picture(10)), (2, picture(20))]), "nothing to draw again");
        // A slideshow changes one of them, then a screen is unplugged.
        assert!(replace_pictures(&mut have, vec![(1, picture(10)), (2, picture(30))]));
        assert_eq!((have[&1].bgra[0], have[&2].bgra[0]), (10, 30));
        assert!(replace_pictures(&mut have, vec![(1, picture(10))]) && !have.contains_key(&2));
    }

    #[test]
    fn a_game_behind_the_desktop_covers_nothing() {
        let win = |hwnd, minimized| wins::Win { hwnd, title: String::new(), aumid: String::new(), exe: String::new(), pid: 1, minimized, monitor: 1 };
        let all = [win(1, true), win(2, false), win(3, false)];
        let seen = |behind: &[isize]| in_sight(&all, behind).map(|w| w.hwnd).collect::<Vec<_>>();
        assert_eq!((seen(&[]), seen(&[2])), (vec![2, 3], vec![3]));
    }

    #[test]
    fn step_aside_survives_native_start_menu_until_focus_leaves() {
        // Enter game mode when a fullscreen game covers a screen.
        assert!(step_aside_game(true, false, true, true, false));
        // Native Start opens over a borderless fullscreen game (still covered) -> stay stepped aside.
        assert!(step_aside_game(true, true, true, false, true));
        // Native Start opens after an exclusive fullscreen game minimizes (not covered) -> stay stepped aside.
        assert!(step_aside_game(true, true, false, false, true));
        // Focus leaves native Start for the desktop or a regular app -> exit game mode.
        assert!(!step_aside_game(true, true, false, false, false));
        assert!(!step_aside_game(true, true, true, false, false));
        // Native Start opened outside a game (or over a non-game fullscreen video) -> never enter game mode.
        assert!(!step_aside_game(true, false, false, false, true));
        assert!(!step_aside_game(true, false, true, false, true));
        // Disabling the setting exits game mode immediately even while native Start is open.
        assert!(!step_aside_game(false, true, true, true, false));
        assert!(!step_aside_game(false, true, true, false, true));
    }
    #[test]
    fn windows_get_their_room_back_when_the_distance_is_reset() {
        let mut was = Config::default();
        was.bar.distance = 24.0;
        let now = was.reset(&["bar.distance"]);
        assert!(other_room(&was, &now) && other_room(&now, &was));
        assert!(!other_room(&was, &was.with("bar.magnify=false").unwrap()));
    }

    #[test]
    fn a_switch_for_a_key_counts_at_once() {
        let was = Config::default();
        for change in ["pill.changes=true", "switcher.same_app=true"] {
            let now = was.with(change).unwrap();
            assert!(other_keys(&was, &now) && other_keys(&now, &was), "{change}");
        }
        assert!(!other_keys(&was, &was.with("switcher.by_click=true").unwrap()), "no key has to do with it");
    }
    #[test]
    fn a_game_has_only_the_screens_it_covers() {
        assert!(taken(&[1], 1) && !taken(&[1], 2));
        assert!(taken(&[], 1) && taken(&[], 2));
    }
    #[test]
    fn stale_levels_after_pause_are_ignored() {
        let live = [0.7, 0.5, 0.9, 0.4, 0.6];
        assert_eq!(active_levels(true, true, live), Some(live));
        assert_eq!(active_levels(false, false, live), None);
        assert_eq!(active_levels(true, false, live), None);
        assert_eq!(active_levels(false, true, live), None);
    }
    fn bat(percent: u8, charging: bool, plugged: bool, saver: bool, minutes: Option<u32>) -> power::Battery {
        power::Battery { percent, charging, plugged, saver, minutes }
    }

    #[test]
    fn power_source_changed_tracks_ac_saver_and_presence() {
        let dc = Some(bat(80, false, false, false, Some(240)));
        let ac = Some(bat(80, false, true, false, Some(240)));
        assert!(power_source_changed(dc, ac));
        assert!(power_source_changed(ac, dc));

        let dc_saver = Some(bat(80, false, false, true, Some(240)));
        assert!(power_source_changed(dc, dc_saver));
        assert!(power_source_changed(dc_saver, dc));

        assert!(power_source_changed(None, dc));
        assert!(power_source_changed(dc, None));
    }

    #[test]
    fn battery_shows_the_saver_that_only_a_notification_tells() {
        let off = Some(bat(80, false, false, false, Some(240)));
        let on = Some(bat(80, false, false, true, Some(240)));
        assert_eq!(with_saver(off, 0), off);
        // 1 is the older notification, 2 the newer one, see `Ev::Saver`.
        for told in 1..=3 {
            assert_eq!(with_saver(off, told), on);
            assert!(power_source_changed(off, with_saver(off, told)));
        }
        assert_eq!(with_saver(on, 0), on);
        assert_eq!(with_saver(None, 2), None);
    }

    #[test]
    fn power_source_changed_ignores_level_charging_or_none() {
        let base = Some(bat(80, false, false, false, Some(240)));
        assert!(!power_source_changed(base, Some(bat(79, false, false, false, Some(240)))));
        assert!(!power_source_changed(base, Some(bat(80, false, false, false, Some(230)))));
        assert!(!power_source_changed(base, Some(bat(80, true, false, false, Some(240)))));
        assert!(!power_source_changed(base, Some(bat(81, true, false, false, None))));
        assert!(!power_source_changed(None, None));
    }

    #[test]
    fn failed_icon_load_schedules_retry_and_preserves_existing_pictures() {
        let mut icons: HashMap<String, Option<Rc<Bitmap>>> = HashMap::new();
        let mut retries = smooth_core::icons::Retries::default();
        let t0 = Instant::now();
        let at = |secs| t0 + Duration::from_secs(secs);

        // Pending load fails -> stays None in cache to avoid repaint spam, schedules bounded retry, no repaint needed.
        icons.insert("QQ".into(), None);
        assert!(!apply_icon(&mut icons, &mut retries, "QQ".into(), None, t0));
        assert!(matches!(icons.get("QQ"), Some(None)));
        assert_eq!(retries.next_due(), Some(at(2)));

        // Retry succeeds -> bitmap cached, retry cleared, repaint requested.
        let bmp = Bitmap::new(1, 1, vec![1, 2, 3, 255]);
        assert!(apply_icon(&mut icons, &mut retries, "QQ".into(), Some(bmp.clone()), at(2)));
        assert!(icons.get("QQ").and_then(|v| v.as_ref()).is_some_and(|b| Rc::ptr_eq(b, &bmp)));
        assert_eq!(retries.next_due(), None);

        // A later failed reload (e.g. hung window on reopen) must not overwrite a valid cached bitmap.
        assert!(!apply_icon(&mut icons, &mut retries, "QQ".into(), None, at(10)));
        assert!(icons.get("QQ").and_then(|v| v.as_ref()).is_some_and(|b| Rc::ptr_eq(b, &bmp)));
        assert_eq!(retries.next_due(), None);

        // A stale failure arriving after cache eviction must not poison the cleared cache.
        assert!(!apply_icon(&mut icons, &mut retries, "Evicted".into(), None, at(10)));
        assert!(!icons.contains_key("Evicted"));
        assert_eq!(retries.next_due(), None);
    }

    #[test]
    fn non_task_icon_retries_are_bounded_without_resetting_attempts() {
        let mut icons: HashMap<String, Option<Rc<Bitmap>>> = HashMap::new();
        let mut retries = smooth_core::icons::Retries::default();
        let t0 = Instant::now();
        let at = |secs| t0 + Duration::from_secs(secs);

        // A Pill/Toast/Media key not in `st.tasks` must still run through bounded backoff and stop permanently.
        icons.insert("face:toast.png".into(), None);
        assert!(!apply_icon(&mut icons, &mut retries, "face:toast.png".into(), None, t0));

        for due_sec in [2, 7, 22, 67] {
            assert_eq!(retries.next_due(), Some(at(due_sec)));
            assert_eq!(due_icon_reloads(&icons, &mut retries, at(due_sec)), vec!["face:toast.png"]);
            assert!(matches!(icons.get("face:toast.png"), Some(None)), "cache marker stays so repaints do not re-trigger");
            assert!(!apply_icon(&mut icons, &mut retries, "face:toast.png".into(), None, at(due_sec)));
        }

        // After 4 retries, no further timer is scheduled and the entry stays cached as None (no infinite loop).
        assert_eq!(retries.next_due(), None);
        assert!(due_icon_reloads(&icons, &mut retries, at(1000)).is_empty());
        assert!(matches!(icons.get("face:toast.png"), Some(None)));
    }

    #[test]
    fn icon_window_skips_empty_matching_tasks_to_find_live_window() {
        let task = |id: &str, windows: &[isize]| smooth_core::tasks::Task { id: id.into(), windows: windows.to_vec(), pinned: windows.is_empty() };
        let tasks = [task("Chrome", &[]), task("Chrome.Profile2", &[]), task("Chrome.Profile3", &[42]), task("Chrome.Profile4", &[99])];
        let base = |id: &str| match id {
            "Chrome.Profile2" | "Chrome.Profile3" => Some("Chrome"),
            _ => None,
        };
        assert_eq!(icon_window_for(&tasks, "Chrome", base), Some(42));
        assert_eq!(icon_window_for(&tasks[..2], "Chrome", base), None);

        let same_id = [task("App", &[]), task("App", &[77])];
        assert_eq!(icon_window_for(&same_id, "App", |_| None), Some(77));
    }

    #[test]
    fn ms_until_next_minute_eliminates_subsecond_drift() {
        assert_eq!(ms_until_next_minute(15, 800), 44_220);
        assert_eq!(ms_until_next_minute(0, 25), 59_995);
        assert_eq!(ms_until_next_minute(59, 995), 25);
        assert_eq!(ms_until_next_minute(59, 0), 1020);
    }

    #[test]
    fn reminder_survives_external_st_now_updates() {
        let mut st = State::new(Config::default(), util::SystemLook { dark: true, transparency: true, animations: true, h24: true, language: "en", accent: None });
        st.cfg.home.remind_minutes = 10;
        let start = smooth_core::date::Date::new(2026, 12, 24).at(15 * 60);
        let before = 600;
        st.events.push(smooth_core::ics::Event { start, end: start + 1800, all_day: false, title: "Sync".into(), place: "Room 2".into(), link: None });
        // Simulate Tick::Clock / Home / Calendar / Clips advancing st.now right at the reminder second.
        st.now = start - before;
        let got = next_due_reminder(&st, start - before - 60, st.now, &HashSet::new(), true);
        assert_eq!(got.map(|(_, t, _, _)| t), Some("Sync".into()));
    }

    #[test]
    fn reminder_deduplicates_dst_fallback_and_calendar_sync() {
        let mut st = State::new(Config::default(), util::SystemLook { dark: true, transparency: true, animations: true, h24: true, language: "en", accent: None });
        st.cfg.home.remind_minutes = 10;
        let start = smooth_core::date::Date::new(2026, 10, 25).at(2 * 60 + 30);
        st.events.push(smooth_core::ics::Event { start, end: start + 1800, all_day: false, title: "On-call".into(), place: String::new(), link: None });
        st.own.push(smooth_core::store::OwnEvent { start: start + 60, title: "Local".into(), all_day: Some(false) });

        // Calendar sync (`include_own = false`) catches the ICS event but ignores own events.
        let mut reminded = HashSet::new();
        let first = next_due_reminder(&st, start - 660, start - 540, &reminded, false).unwrap();
        assert_eq!(first.1, "On-call");
        reminded.insert((first.0, first.1.clone()));

        // Replaying the same window (DST fallback or repeated sync) does not duplicate it.
        assert_eq!(next_due_reminder(&st, start - 660, start - 540, &reminded, false), None);
        // Own event is still picked up on Tick::Minute (`include_own = true`).
        let second = next_due_reminder(&st, start - 660, start - 540, &reminded, true).unwrap();
        assert_eq!(second.1, "Local");
    }

    #[test]
    fn reminder_falls_back_to_start_if_lead_window_was_missed() {
        let mut st = State::new(Config::default(), util::SystemLook { dark: true, transparency: true, animations: true, h24: true, language: "en", accent: None });
        st.cfg.home.remind_minutes = 10;
        let start = smooth_core::date::Date::new(2026, 12, 24).at(14 * 60);
        st.events.push(smooth_core::ics::Event { start, end: start + 1800, all_day: false, title: "Late added".into(), place: String::new(), link: None });

        // Lead time (13:50) already passed before the event existed; fires at start (14:00).
        assert_eq!(next_due_reminder(&st, start - 60, start, &HashSet::new(), true).map(|(_, t, _, _)| t), Some("Late added".into()));
        // If it was already reminded at lead time, it does not fire again at start.
        let reminded = HashSet::from([(start, "Late added".into())]);
        assert_eq!(next_due_reminder(&st, start - 60, start, &reminded, true), None);
    }

    #[test]
    fn midnight_own_event_reminds_only_when_not_all_day() {
        let mut st = State::new(Config::default(), util::SystemLook { dark: true, transparency: true, animations: true, h24: true, language: "en", accent: None });
        st.cfg.home.remind_minutes = 10;
        let midnight = smooth_core::date::Date::new(2026, 12, 25).at(0);

        st.own = vec![smooth_core::store::OwnEvent { start: midnight, title: "Legacy".into(), all_day: None }];
        assert_eq!(next_due_reminder(&st, midnight - 660, midnight - 600, &HashSet::new(), true), None);

        st.own = vec![smooth_core::store::OwnEvent { start: midnight, title: "Holiday".into(), all_day: Some(true) }];
        assert_eq!(next_due_reminder(&st, midnight - 660, midnight - 600, &HashSet::new(), true), None);

        st.own = vec![smooth_core::store::OwnEvent { start: midnight, title: "Deploy".into(), all_day: Some(false) }];
        assert_eq!(next_due_reminder(&st, midnight - 660, midnight - 600, &HashSet::new(), true).map(|(_, t, _, _)| t), Some("Deploy".into()));
    }

    fn test_state_with_toast(until: Instant) -> State {
        let mut st = State::new(Config::default(), util::SystemLook { dark: true, transparency: true, animations: true, h24: true, language: "en", accent: None });
        let note = notify::Note { id: 1, app: "Mail".into(), aumid: String::new(), title: "Hi".into(), body: "Body".into(), at: 0, face: None, click: None, source: None, tray: None, asks: false };
        st.toast = Some(Toast { note, until, to: To::Sender });
        st
    }

    #[test]
    fn pill_toast_stays_while_pill_is_pointed_at() {
        let now = Instant::now();
        let mut st = test_state_with_toast(now + Duration::from_secs(5));
        // Hovering early does not shorten the remaining duration.
        expire_toast(&mut st, Some((1, Slot::Bar(Island::Pill))), now);
        assert_eq!(st.toast.as_ref().map(|t| t.until), Some(now + Duration::from_secs(5)));

        // At timeout, hovering the pill keeps the notification visible.
        let at_end = now + Duration::from_secs(5);
        expire_toast(&mut st, Some((1, Slot::Bar(Island::Pill))), at_end);
        assert_eq!(st.toast.as_ref().map(|t| t.until), Some(at_end + Duration::from_secs(1)));

        // Moving to another island or leaving lets it dismiss once time is up.
        let after = at_end + Duration::from_secs(1);
        expire_toast(&mut st, Some((1, Slot::Bar(Island::Apps))), after);
        assert!(st.toast.is_none());
    }

    #[test]
    fn toast_hover_matches_screen_mode_and_shot_priority() {
        let now = Instant::now();

        // Multi-monitor: only a screen showing the toast holds it open.
        let mut st = test_state_with_toast(now);
        st.told_on = Some(1);
        expire_toast(&mut st, Some((1, Slot::Bar(Island::Pill))), now);
        assert!(st.toast.is_some());
        expire_toast(&mut st, Some((2, Slot::Bar(Island::Pill))), now + Duration::from_secs(1));
        assert!(st.toast.is_none());

        // Corner card mode: hovering the pill does not hold the card, hovering the card does.
        let mut st = test_state_with_toast(now);
        st.cfg.alerts.card = Corner::TopRight;
        st.told_on = Some(1);
        expire_toast(&mut st, Some((1, Slot::Note)), now);
        assert!(st.toast.is_some());
        expire_toast(&mut st, Some((1, Slot::Bar(Island::Pill))), now + Duration::from_secs(1));
        assert!(st.toast.is_none());

        // A newer screenshot covering the pill lets the hidden toast expire.
        let mut st = test_state_with_toast(now);
        st.shot = Some(Shot { id: 1, until: now + Duration::from_secs(5), away: false });
        expire_toast(&mut st, Some((1, Slot::Bar(Island::Pill))), now);
        assert!(st.toast.is_none());

        // An older screenshot behind the toast does not prevent holding the toast.
        let mut st = test_state_with_toast(now);
        st.shot = Some(Shot { id: 2, until: now, away: false });
        expire_toast(&mut st, Some((1, Slot::Bar(Island::Pill))), now);
        assert!(st.toast.is_some());
    }

    #[test]
    fn flash_ignores_active_window_and_owned_modal_dialogs() {
        // An owned modal dialog flashing while its owner is active.
        assert_eq!(flash_action(20, 10, 10, 20, 10, Some("app"), Some("app")), FlashAction::Ignore);
        // The owner flashing while its owned modal dialog is in front, even before `st.active` updates.
        assert_eq!(flash_action(10, 10, 99, 20, 10, Some("app"), Some("app")), FlashAction::Ignore);
        // An unowned warning dialog flashing while already in front, before `st.active` updates.
        assert_eq!(flash_action(20, 20, 10, 20, 20, Some("app"), Some("app")), FlashAction::Ignore);
        // Another window of the same active app (e.g. unowned warning dialog) does not trigger a pill notice.
        assert_eq!(flash_action(20, 20, 10, 10, 10, Some("app"), Some("app")), FlashAction::MarkOnly);
        // A different background app still notifies normally.
        assert_eq!(flash_action(30, 30, 10, 10, 10, Some("other"), Some("app")), FlashAction::Notify);
        // When the desktop is in front (`active_app == None`), a background app flash still notifies.
        assert_eq!(flash_action(10, 10, 99, 99, 99, Some("app"), None), FlashAction::Notify);
    }

    #[test]
    fn active_app_id_resolves_new_unowned_dialogs_without_matching_desktop() {
        let mut st = State::new(Config::default(), util::SystemLook { dark: true, transparency: true, animations: true, h24: true, language: "en", accent: None });
        st.wins.push(wins::Win { hwnd: 10, title: "Editor".into(), aumid: String::new(), exe: String::new(), pid: 4242, minimized: false, monitor: 1 });
        st.owner.insert(10, "editor".into());
        st.active = 10;

        // Owned dialog whose root owner is in `st.owner`.
        assert_eq!(active_app_id(&st, 20, 10, false, 0).as_deref(), Some("editor"));
        // Brand-new unowned dialog not yet in `st.owner`, matched via its process ID.
        assert_eq!(active_app_id(&st, 21, 21, false, 4242).as_deref(), Some("editor"));
        // Desktop / shell foreground (`front_pid == 0`) does not fall back to stale `st.active`.
        assert_eq!(active_app_id(&st, 30, 30, false, 0), None);
        // Smooth's own overlay window falls back to `st.active`.
        assert_eq!(active_app_id(&st, 40, 40, true, 0).as_deref(), Some("editor"));
    }
}
