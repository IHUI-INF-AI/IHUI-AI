//! What each piece of glass shows. Views only read the state; clicking returns an `Act`.
pub mod bar;
pub mod clips;
pub mod home;
pub mod marks;
pub mod menu;
pub mod note;
pub mod quick;
pub mod settings;
pub mod start;
pub mod switcher;
pub mod update;
pub mod welcome;
pub mod widgets;

use crate::state::*;
use crate::ui::{Ctx, Ui};
use smooth_compose::painter::Shared;

/// Parts of the state. A view is painted again only when one of its parts changed.
pub mod topic {
    pub const CLOCK: u32 = 1;
    pub const MEDIA: u32 = 1 << 1;
    pub const SOUND: u32 = 1 << 2;
    pub const NET: u32 = 1 << 3;
    pub const POWER: u32 = 1 << 4;
    pub const CPU: u32 = 1 << 5;
    pub const APPS: u32 = 1 << 6;
    pub const ICONS: u32 = 1 << 7;
    pub const NOTES: u32 = 1 << 8;
    pub const TRAY: u32 = 1 << 9;
    pub const WEATHER: u32 = 1 << 10;
    pub const AGENDA: u32 = 1 << 11;
    pub const LISTS: u32 = 1 << 12;
    pub const TIMER: u32 = 1 << 13;
    pub const SEARCH: u32 = 1 << 14;
    pub const LIMITS: u32 = 1 << 15;
    pub const GITHUB: u32 = 1 << 16;
    pub const SCREEN: u32 = 1 << 17;
    pub const WALL: u32 = 1 << 18;
    pub const EDIT: u32 = 1 << 19;
    pub const PRIVACY: u32 = 1 << 20;
    pub const PILL: u32 = 1 << 21;
    pub const VIEW: u32 = 1 << 22;
    pub const UPDATE: u32 = 1 << 23;
    pub const PLAYERS: u32 = 1 << 24;
    pub const MEMORY: u32 = 1 << 25;
    pub const DISKS: u32 = 1 << 26;
    pub const TRAFFIC: u32 = 1 << 27;
    pub const GPU: u32 = 1 << 30;
    pub const STATS: u32 = CPU | MEMORY | DISKS | TRAFFIC | GPU;
    pub const KEYBOARD: u32 = 1 << 28;
    /// Another second on the clock of the bar.
    pub const SECOND: u32 = 1 << 29;
    pub const ALL: u32 = u32::MAX;
}

/// What a surface is called, for those who cannot see it.
pub fn title(st: &State, w: &What) -> String {
    use smooth_core::i18n::tr;
    match w {
        What::Home => tr("Home").into(),
        What::Player => tr("Music").into(),
        What::StartFolder(_) => st.start_folder().map_or_else(|| tr("Folder").into(), |f| f.name.clone()),
        What::Calendar => tr("Calendar").into(),
        What::Start => tr("Start").into(),
        What::Code => tr("Login code").into(),
        What::Clips => tr("Clipboard").into(),
        What::Shot => tr("Screenshot").into(),
        What::Update => tr("New version").into(),
        What::Quick(_) => tr("Quick settings").into(),
        What::Weather => tr("Weather").into(),
        What::Windows(id) => st.app_name(id),
        What::Carried(w) => st.wins.iter().find(|x| x.hwnd == *w).map_or(String::new(), |x| x.title.clone()),
        What::Settings(_) => tr("Settings").into(),
        What::Welcome(_) => smooth_core::APP.into(),
        What::Switcher => tr("Switch windows").into(),
        What::Menu(Menu::Uninstall(id)) => menu::question(st, id),
        What::Menu(Menu::End(p)) => menu::ending(st, p),
        What::Menu(Menu::Reset(p)) => settings::reset(*p).0.into(),
        What::Menu(Menu::Keyboard) => tr("Keyboard language").into(),
        What::Menu(Menu::Desktops) => tr("Virtual desktops").into(),
        What::Menu(_) => tr("Menu").into(),
        What::Tip(t) => t.clone(),
        What::Note => tr("Notifications").into(),
        What::Island(i) | What::Widget(i) => settings::island_name(*i).into(),
    }
}

pub fn topics(w: &What) -> u32 {
    use smooth_core::config::Island as I;
    use topic::*;
    match w {
        What::Island(I::Pill) => PILL | MEDIA | TIMER | NOTES | ICONS | AGENDA | CLOCK | SOUND | LISTS | KEYBOARD | WEATHER,
        What::Island(I::Status) => CLOCK | SECOND | NET | SOUND | POWER | WEATHER | PRIVACY | KEYBOARD,
        What::Island(I::Tray) | What::Widget(I::Tray) => TRAY | ICONS,
        What::Island(I::ShowDesktop) => 0,
        What::Island(I::Desktops) => APPS,
        What::Island(I::Apps) | What::Widget(I::Apps) => APPS | ICONS,
        What::Island(I::Memory) => MEMORY,
        What::Island(I::Cpu) => CPU,
        What::Island(I::Gpu) => GPU,
        What::Island(I::Disk) => DISKS,
        What::Island(I::Network) => TRAFFIC,
        What::Widget(I::Memory | I::Cpu | I::Gpu | I::Disk | I::Network) => STATS | ICONS,
        What::Island(I::Ai) | What::Widget(I::Ai) => LIMITS | CLOCK,
        What::Island(I::Github) | What::Widget(I::Github) => GITHUB,
        What::Island(I::ScreenTime) | What::Widget(I::ScreenTime) => SCREEN | ICONS | VIEW,
        What::Island(I::Wallpaper) | What::Widget(I::Wallpaper) => WALL | ICONS,
        What::Widget(_) => VIEW,
        What::Home => MEDIA | SOUND | TIMER | NOTES | ICONS | AGENDA | CLOCK | LISTS | EDIT | VIEW | UPDATE,
        What::Player => MEDIA | SOUND | ICONS | VIEW,
        What::Start | What::StartFolder(_) => SEARCH | ICONS | APPS | EDIT | VIEW,
        What::Calendar => AGENDA | CLOCK | EDIT | VIEW,
        What::Code => PILL | VIEW,
        What::Clips => LISTS | ICONS | EDIT | VIEW | CLOCK,
        What::Shot => PILL | LISTS | ICONS | VIEW,
        What::Update => UPDATE | VIEW,
        What::Switcher => VIEW | ICONS | EDIT,
        What::Quick(_) => SOUND | NET | POWER | PRIVACY | TRAY | ICONS | VIEW | EDIT | TIMER,
        What::Weather => WEATHER | VIEW,
        What::Windows(_) => APPS | ICONS | PLAYERS | MEDIA,
        What::Carried(_) => APPS | ICONS,
        What::Menu(Menu::Keyboard) => VIEW | KEYBOARD,
        What::Menu(Menu::Desktops) => VIEW | APPS,
        What::Menu(_) => VIEW,
        What::Tip(_) => 0,
        What::Note => NOTES | ICONS,
        What::Settings(_) | What::Welcome(_) => VIEW | EDIT | ICONS | UPDATE | PLAYERS,
    }
}

/// What a surface is, in two parts: the panel around the list, and the list in it. The month
/// in Home is in neither: opening it only makes the panel taller, painted in place.
pub struct Key {
    shell: String,
    content: String,
}

/// How much of a surface a change replaces.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Change {
    /// The same list: paint in place.
    InPlace,
    /// The same panel, another list in it: the chrome stays, only the list cross-fades. An island has no list: what is
    /// different on it cross-fades.
    Content,
    /// Another panel: the whole page cross-fades.
    Page,
}

pub fn change(old: &Key, new: &Key) -> Change {
    if old.shell != new.shell {
        Change::Page
    } else if old.content != new.content {
        Change::Content
    } else {
        Change::InPlace
    }
}

pub fn key(st: &State, w: &What, monitor: isize) -> Key {
    use smooth_core::config::Island as I;
    let (shell, content) = match w {
        What::Island(I::Pill) => (
            match st.pill(monitor) {
                Pill::Media => format!("m{}", st.track.as_ref().map_or("", |t| if t.duration > 0.0 { t.title.as_str() } else { t.app.as_str() })),
                Pill::Shot => format!("s{}", st.shot.map_or(0, |s| s.id)),
                Pill::Toast => st.toast.as_ref().map_or(String::new(), |t| format!("t{}{}", t.note.id, t.note.title)),
                Pill::Hint => st.hint.as_ref().map_or(String::new(), |h| format!("h{}{}", h.what, h.how)),
                Pill::Idle => format!("{:?}", st.cfg.pill.at_rest),
                p => format!("{p:?}"),
            },
            match st.keys {
                _ if st.pill(monitor) != Pill::Media => String::new(),
                Some(k) if k.monitor == monitor => "keys".into(),
                _ => {
                    if bar::singing(st) {
                        "words".into()
                    } else {
                        String::new()
                    }
                }
            } + if st.pill_lies(monitor) { " lies" } else { "" },
        ),
        What::Island(i) => (format!("{i:?}"), String::new()),
        What::Note => (st.toast.as_ref().map_or(String::new(), |t| format!("note{}{}", t.note.id, t.note.title)), String::new()),
        What::Home => ("home".into(), format!("{:?}", st.tab)),
        What::Player => ("player".into(), (st.tab == Tab::Lyrics).to_string()),
        What::Clips => (format!("clips{}", st.peek), format!("{:?}", st.sort)),
        // The results are chrome, not a list, and the panel changes size: a page change.
        What::Start => (format!("start{}", st.draft(Field::Search).trim().is_empty()), String::new()),
        What::Update => (format!("update{:?}", std::mem::discriminant(&st.update.stage)), String::new()),
        What::Settings(_) if settings::finding(st) => ("settings".into(), "find".into()),
        What::Settings(p) => ("settings".into(), format!("{p:?}")),
        What::Tip(_) => ("tip".into(), String::new()),
        w => (format!("{w:?}"), String::new()),
    };
    Key { shell, content }
}

/// Size in units of the interface, before scaling.
pub fn size(st: &State, sh: &Shared, ctx: Ctx, w: &What) -> (f32, f32) {
    match w {
        What::Island(i) => bar::size(st, sh, ctx, *i),
        What::Home => home::size(st, ctx),
        What::Player => home::player_size(st),
        What::Calendar => home::month_size(st, ctx),
        What::Start => start::size(st, ctx),
        What::StartFolder(_) => start::folder_size(st, ctx),
        What::Code => bar::CODE_SIZE,
        What::Clips => clips::size(ctx),
        What::Shot => clips::shot_size(st),
        What::Update => update::size(st, sh, ctx),
        What::Switcher => switcher::size(st, ctx),
        What::Quick(q) => quick::size(st, ctx, *q),
        What::Widget(_) | What::Weather | What::Windows(_) => widgets::size(st, ctx, w),
        What::Carried(_) => widgets::PREVIEW,
        What::Menu(m) => menu::size(st, sh, ctx, m),
        What::Note => note::size(st, sh),
        What::Tip(t) => (sh.measure(t, 12.5, 400, None).0.min(640.0).ceil() + 22.0 + if swatch(t).is_some() { 22.0 } else { 0.0 }, 30.0),
        What::Settings(_) => (settings::W.min(ctx.w - 24.0), settings::H.min(ctx.h - 90.0)),
        What::Welcome(_) => welcome::SIZE,
    }
}

/// Whether one simply takes the place of the other, as colours under a moving pointer do.
pub fn flows(a: &What, b: &What) -> bool {
    matches!((a, b), (What::Tip(a), What::Tip(b)) if swatch(a).is_some() && swatch(b).is_some())
}
/// A tip that names a colour shows it too.
fn swatch(t: &str) -> Option<smooth_core::color::Color> {
    t.starts_with('#').then(|| smooth_core::color::Color::parse(t)).flatten()
}

/// Corner radius of glass of that size.
pub fn radius(st: &State, what: &What, (w, h): (f32, f32)) -> f32 {
    let round = match what {
        What::Island(_) => (w.min(h) / 2.0).min(24.0),
        What::Menu(_) | What::Widget(smooth_core::config::Island::Tray) => 18.0,
        What::Carried(_) => 15.0,
        What::Tip(_) => 11.0,
        What::Widget(_) | What::Weather | What::Calendar | What::Windows(_) | What::Note => 24.0,
        _ => 28.0,
    };
    round * st.cfg.look.corners / 100.0
}

pub fn draw(ui: &mut Ui, w: &What) {
    match w {
        What::Island(i) => bar::draw(ui, *i),
        What::Home => home::draw(ui),
        What::Player => home::draw_player(ui),
        What::Calendar => home::month(ui),
        What::Start => start::draw(ui),
        What::StartFolder(_) => start::folder(ui),
        What::Code => bar::code(ui),
        What::Clips => clips::draw(ui),
        What::Shot => clips::shot(ui),
        What::Update => update::draw(ui),
        What::Switcher => switcher::draw(ui),
        What::Quick(q) => quick::draw(ui, *q),
        What::Widget(_) | What::Weather | What::Windows(_) | What::Carried(_) => widgets::draw(ui, w),
        What::Menu(m) => menu::draw(ui, m),
        What::Note => note::draw(ui),
        What::Tip(t) => {
            let mut a = ui.p.area();
            if let Some(c) = swatch(t) {
                a.cut_left(9.0);
                ui.p.fill(a.cut_left(16.0).center(16.0, 16.0), 5.0, c);
            }
            ui.center(t, a.inset(6.0, 0.0), 12.5, 400, ui.c.text)
        }
        What::Settings(p) => settings::draw(ui, *p),
        What::Welcome(n) => welcome::draw(ui, *n),
    }
}

pub use bar::singing;
pub use home::{crowded_out, day, day_row};
/// The scrolled part, if `draw` declared one. The area is as wide as the window onto it.
pub fn body(ui: &mut Ui, w: &What) {
    match w {
        What::Home | What::Player => home::body(ui),
        What::Start => start::body(ui),
        What::StartFolder(_) => start::folder_body(ui),
        What::Clips => clips::body(ui),
        What::Quick(q) => quick::body(ui, *q),
        What::Settings(p) => settings::body(ui, *p),
        What::Update => update::body(ui),
        What::Menu(m) => menu::body(ui, m),
        What::Widget(_) | What::Weather | What::Windows(_) => widgets::body(ui, w),
        _ => {}
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn a_live_media_title_change_stays_on_the_same_page() {
        let look = smooth_platform::util::SystemLook { dark: true, transparency: true, animations: true, h24: true, language: "en", accent: None };
        let mut st = State::new(Default::default(), look);
        let mut call = crate::state::tests::track("chrome", true);
        call.duration = 0.0;
        st.track = Some(call);
        let pill = |st: &State| key(st, &What::Island(smooth_core::config::Island::Pill), 0);
        let first = pill(&st);
        st.track.as_mut().unwrap().title = "Call 2".into();
        assert_eq!(change(&first, &pill(&st)), Change::InPlace, "live metadata changes update the same surface");
        st.track.as_mut().unwrap().app = "meet".into();
        assert_eq!(change(&first, &pill(&st)), Change::Page, "another app is another source");
        st.track = Some(crate::state::tests::track("player", true));
        let song = pill(&st);
        st.track.as_mut().unwrap().title = "Another song".into();
        assert_eq!(change(&song, &pill(&st)), Change::Page, "a new finite track still cross-fades");
    }
    #[test]
    fn only_the_list_changes_under_the_same_chrome() {
        let look = smooth_platform::util::SystemLook { dark: true, transparency: true, animations: true, h24: true, language: "en", accent: None };
        let mut st = State::new(Default::default(), look);
        let home = key(&st, &What::Home, 0);
        st.tab = Tab::Todo;
        let todo = key(&st, &What::Home, 0);
        assert_eq!(change(&home, &todo), Change::Content);
        st.month = true;
        assert_eq!(change(&todo, &key(&st, &What::Home, 0)), Change::InPlace);
        assert_eq!(change(&key(&st, &What::Settings(Page::General), 0), &key(&st, &What::Settings(Page::Look), 0)), Change::Content);
        let clips = key(&st, &What::Clips, 0);
        st.sort = smooth_core::stash::Sort::Pictures;
        assert_eq!(change(&clips, &key(&st, &What::Clips, 0)), Change::Content);
        let start = key(&st, &What::Start, 0);
        st.start_folder = Some(1);
        assert_eq!(change(&start, &key(&st, &What::Start, 0)), Change::InPlace);
        assert_eq!(change(&key(&st, &What::Quick(Quick::Main), 0), &key(&st, &What::Quick(Quick::Wifi), 0)), Change::Page);
        assert_eq!(change(&key(&st, &What::Welcome(0), 0), &key(&st, &What::Welcome(1), 0)), Change::Page);
        assert_eq!(change(&home, &key(&st, &What::Settings(Page::General), 0)), Change::Page);
        let tip = |t: &str| What::Tip(t.into());
        assert_eq!(change(&key(&st, &tip("12 MB/s"), 0), &key(&st, &tip("13 MB/s"), 0)), Change::InPlace);
        assert!(flows(&tip("#ff0000"), &tip("#ff0011")) && !flows(&tip("One icon"), &tip("Another")));
        let pill = |st: &State, monitor| key(st, &What::Island(smooth_core::config::Island::Pill), monitor);
        st.track = Some(crate::state::tests::track("player", true));
        let plain = pill(&st, 1);
        st.keys = Some(Keys { monitor: 1, width: 200.0, hold: false });
        assert_eq!((change(&plain, &pill(&st, 1)), change(&plain, &pill(&st, 2))), (Change::Content, Change::InPlace));
        // The words take the place of the title, and that of the next line is no news.
        let line = |at| smooth_core::lyrics::Line { at, text: "La".into() };
        st.lyrics = Some([line(0.0), line(1.0)].into());
        let words = pill(&st, 2);
        assert_eq!((change(&plain, &words), change(&words, &pill(&st, 1))), (Change::Content, Change::Content));
        st.track.as_mut().unwrap().position = 1.5;
        assert_eq!(change(&words, &pill(&st, 2)), Change::InPlace);
    }
}
