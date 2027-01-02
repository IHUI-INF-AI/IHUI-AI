//! Which app buttons the bar shows, and matching windows to apps.

/// The app that is also the desktop.
pub const EXPLORER: &str = "Microsoft.Windows.Explorer";

/// Whether a foreground change should schedule a window-list refresh: either in game mode,
/// or when a top-level app window took focus that is missing from the current list.
pub fn refresh_on_foreground(game: bool, known: bool, ours: bool, stays: bool) -> bool {
    game || !known && !ours && stays
}

#[derive(Clone, Debug, Default, PartialEq)]
pub struct Task {
    pub id: String,
    pub windows: Vec<isize>,
    pub pinned: bool,
}

/// `order` is the user's arrangement and survives between calls; new apps go to its end.
/// `windows` are `(window, app id)`, front to back.
pub fn arrange(order: &mut Vec<String>, pins: &[String], windows: &[(isize, String)], hidden: &[String]) -> Vec<Task> {
    let mut seen = std::collections::HashSet::new();
    order.retain(|id| (pins.contains(id) || windows.iter().any(|w| w.1 == *id)) && seen.insert(id.clone()));
    for p in pins {
        if !order.contains(p) {
            // After the pin before it, so that pins keep their order when nothing was moved.
            let i = pins.iter().position(|x| x == p).unwrap_or(0);
            let at = pins[..i].iter().rev().find_map(|q| order.iter().position(|o| o == q)).map_or(0, |x| x + 1);
            order.insert(at, p.clone());
        }
    }
    // Older windows are at the back.
    for (_, id) in windows.iter().rev() {
        if !order.contains(id) {
            order.push(id.clone());
        }
    }
    order.iter().filter(|id| !hidden.contains(id)).map(|id| Task { id: id.clone(), windows: windows.iter().filter(|w| w.1 == *id).map(|w| w.0).collect(), pinned: pins.contains(id) }).collect()
}

/// Why a window that could have a place on the taskbar has none.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
pub enum Aside {
    /// Its program asked Windows to leave it out.
    Asked,
    /// Clicks go through it to whatever is below.
    ClickThrough,
}

/// Whether a window has a place on the bar and in Alt+Tab. `always` are the apps that are shown whatever they ask for.
pub fn shown(app: &str, aside: Option<Aside>, always: &[String]) -> bool {
    aside.is_none() || always.iter().any(|a| a == app)
}

/// The apps with windows that are left out, each once. The order does not depend on which window is in front.
pub fn left_out<'a>(windows: impl Iterator<Item = (&'a str, Option<Aside>)>) -> Vec<(String, Aside)> {
    let mut out: Vec<_> = windows.filter(|w| !w.0.is_empty()).filter_map(|(app, aside)| Some((app.to_string(), aside?))).collect();
    out.sort();
    out.dedup_by(|b, a| a.0 == b.0);
    out
}

/// Apps that had no window and have one now.
pub fn opened<'a>(before: &'a [Task], now: &'a [Task]) -> impl Iterator<Item = &'a Task> {
    now.iter().filter(|t| !t.windows.is_empty() && !before.iter().any(|b| b.id == t.id && !b.windows.is_empty()))
}

/// The window of an app to bring forward when one of its messages is clicked: the one in use, or else the
/// one that was used last. `windows` are front to back.
pub fn to_show(windows: &[isize], active: isize) -> Option<isize> {
    windows.iter().find(|w| **w == active).or(windows.first()).copied()
}

/// Whether the title of a window names the song, as that of a browser does for the page in front.
pub fn names(title: &str, song: &str) -> bool {
    let song = song.trim();
    !song.is_empty() && title.to_lowercase().contains(&song.to_lowercase())
}

/// The window of a player to bring forward: the one that names the song, or else any.
pub fn playing(song: &str, windows: &[(isize, &str)], active: isize) -> Option<isize> {
    let all = |named: bool| windows.iter().filter(|w| !named || names(w.1, song)).map(|w| w.0).collect::<Vec<_>>();
    to_show(&all(true), active).or_else(|| to_show(&all(false), active))
}

/// A click outside a menu only closes it, unless it asks for a different app's menu.
pub fn switch_menu(open: Option<&str>, requested: Option<&str>) -> bool {
    matches!((open, requested), (Some(a), Some(b)) if a != b)
}

/// The `n` apps that were used last and are not among `tasks`, as buttons to start them again. `lately`: all that come into
/// question, the last one first.
pub fn recent<'a>(tasks: &[Task], lately: impl Iterator<Item = &'a str>, n: usize) -> Vec<Task> {
    let mut out: Vec<Task> = vec![];
    for id in lately {
        if out.len() == n {
            break;
        }
        if !tasks.iter().chain(&out).any(|t| t.id == id) {
            out.push(Task { id: id.into(), ..Default::default() });
        }
    }
    out
}

/// The window next to `now` in the list, around its ends.
pub fn beside(windows: &[isize], now: isize, back: bool) -> Option<isize> {
    let i = windows.iter().position(|w| *w == now)?;
    let step = if back { windows.len() - 1 } else { 1 };
    Some(windows[(i + step) % windows.len()])
}

/// Window `h` is in use now. `recent` are the windows by when they were used, the last one first.
pub fn used(recent: &mut Vec<isize>, h: isize) {
    if recent.first() != Some(&h) {
        recent.retain(|w| *w != h);
        recent.insert(0, h);
    }
}

/// The windows for Alt+Tab, the last used first. Stacking alone does not tell: a window that stays on top, such as a
/// video in a small window, is in front of the ones in use. `windows` are front to back, and those that were never used
/// keep that order at the end.
pub fn by_use(windows: &[isize], recent: &[isize]) -> Vec<isize> {
    let mut out = windows.to_vec();
    out.sort_by_key(|w| recent.iter().position(|r| r == w).unwrap_or(recent.len()));
    out
}

/// Only the windows that are here, or all of them if none is: there would be nothing to choose from.
pub fn nearby(mut windows: Vec<isize>, here: impl Fn(isize) -> bool) -> Vec<isize> {
    if windows.iter().any(|w| here(*w)) {
        windows.retain(|w| here(*w));
    }
    windows
}

/// Which of the windows of `by_use` Alt+Tab begins with: the one that was in use before this one. The last one itself
/// if it is not what is in front, because it was minimized or something without a place in the list is there, such as
/// the desktop.
pub fn begin(windows: &[isize], recent: &[isize], minimized: bool, back: bool) -> usize {
    let n = windows.len().max(1);
    let away = minimized || windows.first() != recent.first();
    match (back, away) {
        (true, _) => n - 1,
        (false, true) => 0,
        (false, false) => 1 % n,
    }
}

/// After keyboard navigation, wait for actual pointer movement before hover may choose a window again.
pub fn hold_switcher_hover(origin: &mut Option<(i32, i32)>, pointed: &mut Option<isize>, at: (i32, i32)) {
    *origin = Some(at);
    *pointed = None;
}

/// Has the pointer moved more than the slop around its saved position? Release the hold when it has.
pub fn pointer_moved(origin: &mut Option<(i32, i32)>, at: (i32, i32)) -> bool {
    match *origin {
        Some(start) if (at.0 - start.0).abs().max((at.1 - start.1).abs()) <= 4 => false,
        Some(_) => {
            *origin = None;
            true
        }
        None => true,
    }
}

/// Take window `gone` out of a list in which number `chosen` is selected. Returns the number that is selected now: the
/// same window as before, or else the one that takes its place.
pub fn leave(list: &mut Vec<isize>, chosen: usize, gone: isize) -> usize {
    let before = list.iter().position(|w| *w == gone).is_some_and(|i| i < chosen);
    list.retain(|w| *w != gone);
    (chosen - before as usize).min(list.len().saturating_sub(1))
}

/// Put apps behind another one in the arrangement, or first of all. Those that have a place already leave it.
pub fn put(order: &mut Vec<String>, ids: &[String], after: Option<&str>) {
    // Behind one that is itself on its way, the place counts and not the app.
    let at = after.and_then(|a| order.iter().position(|o| o == a)).map_or(0, |i| order[..=i].iter().filter(|o| !ids.contains(o)).count());
    order.retain(|o| !ids.contains(o));
    order.splice(at..at, ids.iter().cloned());
}

/// The arguments that make a program open files: its own come first, then every path in quotes.
pub fn arguments(own: &str, files: &[String]) -> String {
    let quoted = files.iter().map(|f| {
        // A backslash before the last quote would make that a part of the path, as in `"C:\"`.
        let end = f.len() - f.trim_end_matches('\\').len();
        format!("\"{f}{}\"", "\\".repeat(end))
    });
    let own = Some(own.trim().to_string()).filter(|o| !o.is_empty());
    own.into_iter().chain(quoted).collect::<Vec<_>>().join(" ")
}

/// What is left of `tasks` for a screen that shows only its own windows. `pins`: whether pinned apps stay without one.
pub fn only(tasks: &[Task], pins: bool, here: impl Fn(isize) -> bool) -> Vec<Task> {
    let own = tasks.iter().map(|t| Task { id: t.id.clone(), windows: t.windows.iter().copied().filter(|w| here(*w)).collect(), pinned: t.pinned });
    own.filter(|t| !t.windows.is_empty() || pins && t.pinned).collect()
}

/// An icon for every window, where the one of its app was. `opened`: the windows as they came, so that a click does not
/// change their places.
pub fn apart(tasks: Vec<Task>, opened: &[isize]) -> Vec<Task> {
    let each = |mut t: Task| {
        t.windows.sort_by_key(|w| opened.iter().position(|o| o == w));
        let one = |w: &isize| Task { id: t.id.clone(), windows: vec![*w], pinned: t.pinned };
        if t.windows.is_empty() {
            vec![t]
        } else {
            t.windows.iter().map(one).collect()
        }
    };
    tasks.into_iter().flat_map(each).collect()
}

/// Pins first and in their order, then the rest as it was. For when the pins become known after the open windows.
pub fn pins_first(order: &mut [String], pins: &[String]) {
    order.sort_by_key(|id| pins.iter().position(|p| p == id).unwrap_or(pins.len()));
}

/// First Start shortcut for each Steam manifest. Both lists supply (id, name).
pub fn steam_shortcuts<'a>(apps: impl Iterator<Item = (&'a str, &'a str)>, games: impl Iterator<Item = (&'a str, &'a str)>) -> Vec<Option<usize>> {
    let mut games = games.peekable();
    if games.peek().is_none() {
        return vec![];
    }
    let mut ids = std::collections::HashMap::new();
    let mut names = std::collections::HashMap::new();
    for (i, (id, name)) in apps.enumerate() {
        if id.starts_with("steam://rungameid/") {
            ids.entry(id).or_insert(i);
        } else {
            names.entry(name).or_insert(i);
        }
    }
    // Either kind can match. Keep the earlier shortcut, as a scan in Start order would.
    games.map(|(id, name)| ids.get(id).into_iter().chain(names.get(name)).min().copied()).collect()
}

/// Finds the installed app a window belongs to. `apps` are `(id, program behind the shortcut)`.
pub fn match_app(aumid: &str, exe: &str, apps: &[(&str, &str)]) -> Option<usize> {
    let same = |a: &str, b: &str| a.eq_ignore_ascii_case(b);
    if !aumid.is_empty() {
        if let Some(i) = apps.iter().position(|a| same(a.0, aumid)) {
            return Some(i);
        }
    }
    if exe.is_empty() {
        return None;
    }
    // Folder windows do not say whose they are.
    if exe.to_lowercase().ends_with("\\explorer.exe") {
        if let Some(i) = apps.iter().position(|a| same(a.0, EXPLORER)) {
            return Some(i);
        }
    }
    if let Some(i) = apps.iter().position(|a| same(a.1, exe)) {
        return Some(i);
    }
    // Launchers that update themselves: `…\Name\Update.exe` or `…\Name\Name.exe` starts `…\Name\app-1.2\Name.exe`.
    let split = |p: &str| p.rfind('\\').map(|i| (p[..=i].to_lowercase(), p[i + 1..].to_lowercase()));
    let (dir, name) = split(exe)?;
    let same_name = apps.iter().position(|a| split(a.1).is_some_and(|(d, n)| (n == "update.exe" || n == name) && dir.starts_with(&d)));
    // Games are below the folder of Steam, but they are not Steam.
    if same_name.is_some() || dir.contains("\\steamapps\\") {
        return same_name;
    }
    // Programs that leave their windows to a helper further down: `…\Steam.exe` to `…\bin\steamwebhelper.exe`,
    // `…\Name.Launcher.exe` to `…\v1.2\Name.Client.exe`.
    apps.iter().position(|a| {
        split(a.1).is_some_and(|(d, n)| {
            let own = own_name(&n);
            own.len() > 2 && name.starts_with(own) && dir.len() > d.len() && dir.starts_with(&d)
        })
    })
}

/// What a program calls itself: `name.launcher.exe` is `name`.
fn own_name(file: &str) -> &str {
    file.trim_end_matches(".exe").trim_end_matches("launcher").trim_end_matches(['.', '-', '_', ' '])
}

/// Finds the installed app a window belongs to, also where one program starts several apps and only the arguments tell
/// which, as Overwolf does. `shared` has the names of such apps, and an empty one for each of the others. The title says
/// which one it is. If it does not, the window stays with the app it `was` with, or goes to the one named like the
/// program. Otherwise it is nobody's, which is better than the name and the icon of another app.
pub fn match_window(aumid: &str, exe: &str, title: &str, was: &str, apps: &[(&str, &str)], shared: &[&str]) -> Option<usize> {
    let i = match_app(aumid, exe, apps)?;
    let is_shared = |i: usize| shared.get(i).is_some_and(|n| !n.is_empty());
    if !is_shared(i) || apps[i].0.eq_ignore_ascii_case(aumid) {
        return Some(i);
    }
    let words = |s: &str| s.to_lowercase().split(|c: char| !c.is_alphanumeric()).filter(|w| !w.is_empty()).collect::<Vec<_>>().join(" ");
    let has = |long: &str, short: &str| !short.is_empty() && format!(" {long} ").contains(&format!(" {short} "));
    let program = apps[i].1;
    let all = || (0..apps.len()).filter(|j| is_shared(*j) && apps[*j].1.eq_ignore_ascii_case(program));
    // As much of the name as possible, and then as little else as possible.
    let title = words(title);
    let alike = |j: &usize| {
        let name = words(shared[*j]);
        let (short, long) = (name.len().min(title.len()), name.len().max(title.len()));
        (has(&title, &name) || has(&name, &title)).then_some((short, std::cmp::Reverse(long)))
    };
    let file = program.rsplit('\\').next().unwrap_or_default().to_lowercase();
    let best = all().filter_map(|j| alike(&j)).max();
    let mut titled = all().filter(|j| best.is_some() && alike(j) == best);
    // "Game" fits "Game Tracker" as well as "Game Overlay", so it says nothing.
    let titled = titled.next().filter(|first| titled.all(|j| words(shared[j]) == words(shared[*first])));
    titled.or_else(|| all().find(|j| apps[*j].0 == was)).or_else(|| all().find(|j| words(shared[*j]) == words(own_name(&file))))
}

/// Which task owns a media session? Each window supplies (task, app id, executable).
/// Some players publish only a file name. Two browser profiles can share that file.
pub fn media_owner<'a>(source: &str, windows: impl Iterator<Item = (&'a str, &'a str, &'a str)> + Clone) -> Option<&'a str> {
    if source.is_empty() {
        return None;
    }
    let same = |s: &str| source.eq_ignore_ascii_case(s);
    let mut exact = windows.clone().filter_map(|(task, app, _)| (same(app) || same(task)).then_some(task));
    if let Some(first) = exact.next() {
        return exact.all(|id| id == first).then_some(first);
    }
    let file = source.rsplit_once('.').is_some_and(|(_, ext)| ext.eq_ignore_ascii_case("exe"));
    // A browser may speak for all its profiles.
    let mut others = windows.filter_map(|(task, app, exe)| (is_profile(app, source) || same(exe) || file && exe.rsplit('\\').next().is_some_and(same)).then_some(task));
    let first = others.next()?;
    others.all(|id| id == first).then_some(first)
}

/// Which installed app is playing, when it has no window? Some players give only their file name.
/// Different programs with the same file name are left alone.
pub fn media_app(source: &str, apps: &[(&str, &str)]) -> Option<usize> {
    if let Some(i) = match_app(source, source, apps) {
        return Some(i);
    }
    if source.contains('\\') || !source.to_lowercase().ends_with(".exe") {
        return None;
    }
    let of_source = |a: &(&str, &str)| a.1.rsplit('\\').next().is_some_and(|f| f.eq_ignore_ascii_case(source));
    let first = apps.iter().position(of_source)?;
    apps.iter().filter(|a| of_source(a)).all(|a| a.1.eq_ignore_ascii_case(apps[first].1)).then_some(first)
}

/// Which program in the mixer is the one that plays? `apps` are (id, program), `place` the folder of its package. When more
/// than one could be meant it is none, rather than turning down the wrong one.
pub fn media_audio<'a>(source: &str, mixer: impl Iterator<Item = &'a str>, apps: impl Iterator<Item = (&'a str, &'a str)> + Clone, place: &str) -> Option<&'a str> {
    if source.is_empty() {
        return None;
    }
    let same = |s: &str| source.eq_ignore_ascii_case(s);
    let file = source.rsplit_once('.').is_some_and(|(_, ext)| ext.eq_ignore_ascii_case("exe"));
    let inside = |exe: &str| !place.is_empty() && exe.split_at_checked(place.len()).is_some_and(|(dir, rest)| dir.eq_ignore_ascii_case(place) && rest.starts_with('\\'));
    let mut all = mixer
        .filter(|exe| !exe.is_empty())
        .filter(|exe| same(exe) || file && exe.rsplit('\\').next().is_some_and(same) || apps.clone().any(|(id, program)| same(id) && exe.eq_ignore_ascii_case(program)) || inside(exe));
    let first = all.next()?;
    let Some(second) = all.next() else { return Some(first) };
    (inside(first) && inside(second) && all.all(inside)).then_some(first)
}

/// Something pinned to the Windows taskbar.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Shortcut {
    pub id: String,
    /// What it starts, if that is all it does. With arguments it can be anything the program does, such as a web
    /// page in a window of its own or one profile of a browser.
    pub program: String,
    /// The file of the shortcut.
    pub file: String,
}

/// The pins, with those that cannot be started exchanged for the app they stand for. That is a helper pinned
/// from its window, or a name that only the shortcut on the taskbar uses. If the program is in no list of apps, it
/// goes by its path, and if there is more to it than the program, by the shortcut. A pin that nobody recognises
/// stays as it is. `shared` as in `match_window`.
pub fn mend(pins: &[String], shortcuts: &[Shortcut], apps: &[(&str, &str)], shared: &[&str]) -> Vec<String> {
    let mut out: Vec<String> = vec![];
    for p in pins {
        let id = mend_pin(p, shortcuts, apps, shared);
        if !out.contains(&id) {
            out.push(id);
        }
    }
    out
}

pub fn mend_pin(p: &str, shortcuts: &[Shortcut], apps: &[(&str, &str)], shared: &[&str]) -> String {
    let known = apps.iter().any(|a| a.0 == p);
    let shortcut = shortcuts.iter().find(|s| s.id == p);
    let exe = if p.contains(":\\") { p } else { shortcut.map_or("", |s| &s.program) };
    let app = if known { None } else { match_window("", exe, "", "", apps, shared) };
    match app {
        Some(i) => apps[i].0,
        None if known || apps.is_empty() => p,
        None if exe.is_empty() => shortcut.map_or(p, |s| &s.file),
        None => exe,
    }
    .to_string()
}

/// The app that a shortcut or a program stands for when somebody puts it on the bar. One in no list of apps goes by its
/// program, which outlives the shortcut, or by the shortcut when there is more to it. `shared` as in `match_window`.
pub fn stands_for(s: &Shortcut, apps: &[(&str, &str)], shared: &[&str]) -> String {
    let known = |id: &str| apps.iter().position(|a| !id.is_empty() && a.0.eq_ignore_ascii_case(id));
    let app = known(&s.id).or_else(|| known(&s.file)).or_else(|| match_window("", &s.program, "", "", apps, shared));
    app.map_or(if s.program.is_empty() { &*s.file } else { &s.program }, |i| apps[i].0).to_string()
}

/// A window that names itself like a shortcut on the taskbar belongs to that one: it is how the profiles of a browser
/// stay apart. Apps in the list keep their own names.
pub fn own_shortcut<'a>(aumid: &str, shortcuts: &'a [Shortcut], apps: &[(&str, &str)]) -> Option<&'a str> {
    let s = shortcuts.iter().find(|s| !aumid.is_empty() && s.id.eq_ignore_ascii_case(aumid))?;
    (s.program.is_empty() && !s.file.is_empty() && !apps.iter().any(|a| a.0.eq_ignore_ascii_case(aumid))).then_some(&s.file)
}

/// Whether an id is that of one profile of the browser `app`: they add the profile to their own id, after a dot. The first
/// profile goes by the id of the browser.
pub fn is_profile(id: &str, app: &str) -> bool {
    !app.is_empty() && id.get(..app.len()).is_some_and(|a| a.eq_ignore_ascii_case(app)) && id[app.len()..].starts_with('.')
}

/// The file in the name of an icon: `C:\Icons\a.ico,0`.
pub fn icon_file(icon: &str) -> &str {
    let file = icon.rsplit_once(',').filter(|(_, n)| n.trim().parse::<i32>().is_ok()).map_or(icon, |(f, _)| f);
    file.trim().trim_matches('"')
}

/// The pin an app is on the bar as. It can be the file of a shortcut that has the name of the app, and then its windows
/// go there instead of next to it. Two such shortcuts, say of two profiles, leave open which one is meant.
pub fn pinned_as<'a>(app: &'a str, pins: &'a [String], shortcuts: &[Shortcut]) -> &'a str {
    let pin = |id: &str| pins.iter().find(|p| p.eq_ignore_ascii_case(id));
    if let Some(p) = pin(app) {
        return p;
    }
    let mut files = shortcuts.iter().filter(|s| !app.is_empty() && s.id.eq_ignore_ascii_case(app)).filter_map(|s| pin(&s.file));
    files.next().filter(|f| files.all(|o| o == *f)).map_or(app, |f| f)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn alt_tab_goes_back_to_a_window_that_is_out_of_sight() {
        let windows = [1, 2, 3];
        let first = |recent: &[isize], minimized| windows[begin(&windows, recent, minimized, false)];
        assert_eq!(first(&[1, 2, 3], false), 2, "the one before");
        assert_eq!(first(&[1, 2, 3], true), 1, "it was minimized, and nothing else is in front");
        assert_eq!(first(&[9, 1, 2, 3], false), 1, "the desktop is in front");
        assert_eq!(windows[begin(&windows, &[1], false, true)], 3, "backwards");
        assert_eq!((begin(&[1], &[1], false, false), begin(&[], &[], false, false)), (0, 0));
    }
    #[test]
    fn a_screen_without_windows_offers_those_of_the_others() {
        assert_eq!(nearby(vec![3, 1, 2], |w| w < 3), [1, 2]);
        assert_eq!(nearby(vec![3, 1, 2], |w| w > 3), [3, 1, 2]);
    }
    #[test]
    fn closing_a_window_keeps_the_choice() {
        let left = |chosen, gone| {
            let mut v = vec![1, 2, 3, 4];
            let n = leave(&mut v, chosen, gone);
            v[n]
        };
        assert_eq!((left(2, 1), left(2, 4)), (3, 3), "another one: still the same window");
        assert_eq!((left(1, 2), left(3, 4)), (3, 3), "itself: the next one, or at the end the one before");
        assert_eq!(left(2, 9), 3, "one that is not there");
        assert_eq!(leave(&mut vec![1], 0, 1), 0);
    }
    #[test]
    fn one_click_can_replace_an_app_menu_but_not_reopen_it() {
        let discord = Some("discord");
        let spotify = Some("spotify");
        assert!(switch_menu(discord, spotify));
        assert!(!switch_menu(spotify, spotify));
        assert!(!switch_menu(spotify, None));
        assert!(!switch_menu(None, discord));
    }
    fn s(v: &[&str]) -> Vec<String> {
        v.iter().map(|x| x.to_string()).collect()
    }
    fn ids(t: &[Task]) -> String {
        t.iter().map(|t| t.id.as_str()).collect()
    }
    #[test]
    fn steam_shortcuts_match_by_id_or_by_name_for_ordinary_links() {
        let id = "steam://rungameid/10";
        let other = "steam://rungameid/20";
        let apps = [(id, "Game"), ("Shortcut", "Other")];
        let games = [(id, "Game "), (id, "Game: Edition"), (other, "Game"), (other, "Other"), (other, "Missing")];
        assert_eq!(steam_shortcuts(apps.into_iter(), games.into_iter()), [Some(0), Some(0), None, Some(1), None]);
    }
    #[test]
    fn the_first_matching_shortcut_wins() {
        let id = "steam://rungameid/10";
        let game = (id, "Game");
        let link = ("Shortcut", "Game");
        for apps in [[link, game, game], [game, link, link], [link, link, game], [game, game, link]] {
            assert_eq!(steam_shortcuts(apps.into_iter(), std::iter::once(game)), [Some(0)]);
        }
    }
    #[test]
    fn a_message_shows_the_window_in_use() {
        assert_eq!(to_show(&[], 7), None);
        assert_eq!(to_show(&[1, 2], 7), Some(1));
        // Already in front: that one stays, instead of the next one coming or it being put away.
        assert_eq!(to_show(&[1], 1), Some(1));
        assert_eq!(to_show(&[1, 2], 2), Some(2));
    }
    #[test]
    fn a_window_on_top_does_not_take_the_place_of_the_last_used_one() {
        let (video, browser, game, notes) = (1, 2, 3, 4);
        let mut recent = vec![];
        for h in [notes, game, browser] {
            used(&mut recent, h);
        }
        // The video stays in front of everything, but nobody went to it.
        assert_eq!(by_use(&[video, browser, game, notes], &recent), [browser, game, notes, video]);
        // Back and forth between two windows.
        used(&mut recent, game);
        assert_eq!(by_use(&[video, game, browser, notes], &recent), [game, browser, notes, video]);
        // Once it was clicked it counts like any other.
        used(&mut recent, video);
        used(&mut recent, game);
        assert_eq!(by_use(&[video, game, browser, notes], &recent), [game, video, browser, notes]);
    }
    #[test]
    fn keyboard_navigation_holds_hover_again_after_it_was_released() {
        let mut origin = Some((100, 100));
        assert!(pointer_moved(&mut origin, (120, 100)));
        let mut pointed = Some(1);
        // The pointer chose a window. A later keyboard choice must not be replaced by a new hit under the same pointer.
        hold_switcher_hover(&mut origin, &mut pointed, (120, 100));
        assert_eq!(pointed, None);
        assert!(!pointer_moved(&mut origin, (120, 100)));
        assert!(!pointer_moved(&mut origin, (124, 97)));
        assert!(pointer_moved(&mut origin, (125, 100)));
        assert_eq!(origin, None);
        pointed = Some(3);
        hold_switcher_hover(&mut origin, &mut pointed, (125, 100));
        assert_eq!((origin, pointed), (Some((125, 100)), None));
    }
    #[test]
    fn windows_that_were_never_used_keep_their_order() {
        assert_eq!(by_use(&[5, 6, 7], &[]), [5, 6, 7]);
        // One that is not in the list, such as the desktop, or a window on another virtual desktop, changes nothing.
        assert_eq!(by_use(&[5, 6, 7], &[9, 7]), [7, 5, 6]);
        assert_eq!(by_use(&[], &[9]), [0; 0]);
    }
    #[test]
    fn a_window_is_remembered_once() {
        let mut recent = vec![];
        for h in [1, 1, 2, 1] {
            used(&mut recent, h);
        }
        assert_eq!(recent, [1, 2]);
    }
    #[test]
    fn files_are_handed_over_in_quotes() {
        assert_eq!(arguments("", &s(&[r"C:\a b\c.txt"])), r#""C:\a b\c.txt""#);
        assert_eq!(arguments(" --profile=\"One Two\" ", &s(&[r"C:\a.txt", r"D:\b.txt"])), r#"--profile="One Two" "C:\a.txt" "D:\b.txt""#);
        assert_eq!(arguments("", &s(&[r"C:\", r"D:\x"])), r#""C:\\" "D:\x""#, "a disk keeps its quote");
    }
    #[test]
    fn what_is_dropped_between_apps_gets_a_place_there() {
        let put = |ids: &[&str], after| {
            let mut order = s(&["a", "b", "c"]);
            super::put(&mut order, &s(ids), after);
            order.concat()
        };
        assert_eq!([put(&["x"], None), put(&["x", "y"], Some("b")), put(&["x"], Some("c"))], ["xabc", "abxyc", "abcx"]);
        assert_eq!([put(&["a"], Some("b")), put(&["c"], None), put(&["b"], Some("b"))], ["bac", "cab", "abc"], "one that is there moves");
        assert_eq!(put(&["x"], Some("gone")), "xabc");
    }
    #[test]
    fn a_shortcut_stands_for_an_app_or_else_for_itself() {
        let apps = [("Notes", r"C:\Notes\notes.exe"), ("Web", r"C:\Web\web.exe")];
        let of = |id: &str, program: &str| stands_for(&Shortcut { id: id.into(), program: program.into(), file: r"C:\Desk\x.lnk".into() }, &apps, &["", ""]);
        assert_eq!([of("notes", ""), of("", r"c:\web\WEB.exe")], ["Notes", "Web"]);
        assert_eq!(of(r"C:\Tool\t.exe", r"C:\Tool\t.exe"), r"C:\Tool\t.exe", "the program stays when the shortcut is thrown away");
        assert_eq!(of("Web.Profile2", ""), r"C:\Desk\x.lnk", "with arguments only the shortcut knows them");
    }
    #[test]
    fn apps_used_lately_come_once_and_not_next_to_themselves() {
        let tasks = [Task { id: "a".into(), pinned: true, ..Default::default() }];
        let of = |n| ids(&recent(&tasks, ["b", "a", "b", "c", "d"].into_iter(), n));
        assert_eq!((of(0), of(2), of(9)), (String::new(), "bc".into(), "bcd".into()));
    }
    #[test]
    fn the_wheel_goes_around_the_windows() {
        let w = [10, 20, 30];
        assert_eq!((beside(&w, 20, false), beside(&w, 20, true)), (Some(30), Some(10)));
        assert_eq!((beside(&w, 30, false), beside(&w, 10, true)), (Some(10), Some(30)));
        assert_eq!((beside(&[7], 7, true), beside(&w, 7, false), beside(&[], 7, true)), (Some(7), None, None));
    }
    #[test]
    fn every_window_can_have_its_own_icon() {
        let t = |id: &str, windows: &[isize]| Task { id: id.into(), windows: windows.to_vec(), pinned: id == "b" };
        let all = apart(vec![t("a", &[7, 5]), t("b", &[]), t("c", &[6])], &[5, 6, 7]);
        assert_eq!(all, [t("a", &[5]), t("a", &[7]), t("b", &[]), t("c", &[6])], "in the order they were opened");
    }
    #[test]
    fn apps_that_were_opened() {
        let t = |id: &str, windows: &[isize]| Task { id: id.into(), windows: windows.to_vec(), pinned: false };
        let before = [t("a", &[]), t("b", &[1]), t("c", &[2])];
        let now = [t("a", &[3]), t("b", &[1, 4]), t("c", &[]), t("d", &[5]), t("e", &[])];
        assert_eq!(opened(&before, &now).map(|t| t.id.as_str()).collect::<String>(), "ad");
        assert_eq!(opened(&now, &now).count(), 0);
    }
    #[test]
    fn only_a_chosen_app_is_shown_against_its_will() {
        let always = s(&["chat"]);
        assert!(shown("notes", None, &always));
        assert!(shown("chat", Some(Aside::Asked), &always) && shown("chat", Some(Aside::ClickThrough), &always));
        assert!(!shown("notes", Some(Aside::Asked), &always));
        assert!(!shown("chat", Some(Aside::Asked), &[]), "left out unless somebody says otherwise");
    }
    #[test]
    fn apps_left_out_are_listed_once_and_stand_still() {
        let w = [("game", Some(Aside::ClickThrough)), ("notes", None), ("chat", Some(Aside::ClickThrough)), ("", Some(Aside::Asked)), ("chat", Some(Aside::Asked))];
        let list = left_out(w.into_iter());
        assert_eq!(list, [("chat".to_string(), Aside::Asked), ("game".into(), Aside::ClickThrough)]);
        assert_eq!(left_out(w.into_iter().rev()), list, "another window came to the front");
    }
    #[test]
    fn pins_first_then_open_ones() {
        let mut o = vec![];
        let w = [(1, "x".to_string()), (2, "b".into()), (3, "y".into()), (4, "x".into())];
        let t = arrange(&mut o, &s(&["a", "b"]), &w, &[]);
        assert_eq!(ids(&t), "abxy");
        assert_eq!((t[2].windows.as_slice(), t[2].pinned, t[0].windows.len()), (&[1, 4][..], false, 0));
        // Moved by the user: the arrangement holds, a closed app leaves, a new pin finds its place.
        o = s(&["x", "a", "b", "y"]);
        let t = arrange(&mut o, &s(&["a", "c", "b"]), &w[..2], &[]);
        assert_eq!(ids(&t), "xacb");
        assert_eq!(ids(&arrange(&mut o, &s(&["a"]), &w, &s(&["x"]))), "aby");
    }
    #[test]
    fn a_screen_with_only_its_own_windows() {
        let w = [(1, "x".to_string()), (2, "b".into()), (3, "y".into()), (4, "x".into())];
        let all = arrange(&mut vec![], &s(&["a", "b"]), &w, &[]);
        let there = only(&all, false, |h| h == 3 || h == 4);
        assert_eq!(ids(&there), "xy");
        assert_eq!(there[0].windows, [4], "not the one on the other screen");
        let main = only(&all, true, |h| h == 1);
        assert_eq!((ids(&main).as_str(), main[1].windows.len()), ("abx", 0), "pins stay, without a mark");
    }
    #[test]
    fn a_helper_belongs_to_its_app() {
        let apps = [("Steam", r"C:\Steam\steam.exe"), ("Vpn", r"C:\P\Vpn\Vpn.Launcher.exe"), ("Go", r"C:\P\go.exe")];
        assert_eq!(match_app("", r"C:\Steam\bin\cef\steamwebhelper.exe", &apps), Some(0));
        assert_eq!(match_app("", r"C:\P\Vpn\v5.1\Vpn.Client.exe", &apps), Some(1));
        assert_eq!(match_app("", r"C:\Steam\steamapps\common\World\steamworld.exe", &apps), None, "a game is not Steam");
        assert_eq!(match_app("", r"C:\Steam\steamreport.exe", &apps), None, "next to the app, not below it");
        assert_eq!(match_app("", r"C:\P\Other\gopher.exe", &apps), None, "too short a name to go by");
    }
    #[test]
    fn apps_with_the_same_launcher_stay_apart() {
        let (launcher, window) = (r"C:\Overwolf\OverwolfLauncher.exe", r"C:\Overwolf\0.300\OverwolfBrowser.exe");
        let apps = [("Meta", launcher), ("Notes", r"C:\Notes\notes.exe"), ("Guide", launcher), ("Maps", launcher)];
        let shared = ["MetaTFT", "", "Travel Guide - Genshin", "Travel Guide"];
        let of = |title: &str, was: &str| match_window("", window, title, was, &apps, &shared).map(|i| apps[i].0);
        assert_eq!(of("MetaTFT", ""), Some("Meta"));
        assert_eq!(of("Travel Guide - Genshin", ""), Some("Guide"), "not the first one, and the longer name");
        assert_eq!(of("travel guide | Home", ""), Some("Maps"));
        assert_eq!(of("Genshin", ""), Some("Guide"), "a part of the name");
        // A title that says nothing.
        assert_eq!(of("Loading", ""), None, "nobody's, rather than somebody else's");
        assert_eq!(of("MetaTFTs", ""), None, "whole words only");
        assert_eq!(of("", ""), None);
        assert_eq!(of("Loading", "Guide"), Some("Guide"), "it was known before");
        assert_eq!(of("MetaTFT", "Guide"), Some("Meta"), "the title knows better");
        assert_eq!(of("Loading", "Notes"), None, "another program");
        // A name of its own decides, and other programs are as before.
        assert_eq!(match_window("guide", window, "MetaTFT", "", &apps, &shared), Some(2));
        assert_eq!(match_window("", r"C:\Notes\notes.exe", "MetaTFT", "", &apps, &shared), Some(1));
        assert_eq!(match_window("", window, "Loading", "", &apps, &[]), Some(0));
        // Pinned from such a window, it does not become the first app either.
        assert_eq!(mend(&s(&[window, "Guide"]), &[], &apps, &shared), s(&[window, "Guide"]));
    }
    #[test]
    fn a_title_that_fits_two_apps_names_none() {
        let launcher = r"C:\Overwolf\OverwolfLauncher.exe";
        let window = r"C:\Overwolf\0.300\OverwolfBrowser.exe";
        let apps = [("Tracker", launcher), ("Overlay", launcher)];
        let shared = ["Game Tracker", "Game Overlay"];
        let of = |title: &str, was: &str| match_window("", window, title, was, &apps, &shared).map(|i| apps[i].0);
        assert_eq!(of("Game", ""), None);
        assert_eq!(of("Game", "Tracker"), Some("Tracker"), "it stays where it was");
        assert_eq!(of("Game", "Overlay"), Some("Overlay"));
        assert_eq!(of("Game Tracker", "Overlay"), Some("Tracker"), "a clear title still counts more");
        // The same shortcut twice is one app, whichever is taken.
        let twice = [("A", launcher), ("B", launcher), ("Safe", launcher)];
        assert_eq!(match_window("", window, "Paint", "", &twice, &["Paint", "PAINT", "Paint safe mode"]), Some(0));
    }
    #[test]
    fn an_app_with_a_second_shortcut_keeps_its_windows() {
        let apps = [("Safe", r"C:\Paint\Paint.exe"), ("Paint", r"C:\Paint\Paint.exe")];
        let shared = ["Paint (safe mode)", "Paint"];
        let of = |title: &str| match_window("", apps[0].1, title, "", &apps, &shared).map(|i| apps[i].0);
        assert_eq!(of("cat.png"), Some("Paint"), "named like the program");
        assert_eq!(of("cat.png - Paint"), Some("Paint"));
        assert_eq!(mend(&s(&[apps[0].1]), &[], &apps, &shared), s(&["Paint"]));
    }
    #[test]
    fn pins_that_cannot_be_started_are_exchanged() {
        let apps = [("Edge", r"C:\Edge\msedge.exe"), ("Steam", r"C:\Steam\steam.exe"), ("Vpn", r"C:\P\Vpn\Vpn.Launcher.exe")];
        let shortcuts = [("Vpn.Taskbar", r"C:\P\Vpn\Vpn.Launcher.exe"), ("Only.Pinned", r"D:\only.exe"), ("Edge", r"C:\old.exe")];
        let shortcuts = shortcuts.map(|(id, exe)| Shortcut { id: id.into(), program: exe.into(), file: format!(r"C:\Pins\{id}.lnk") });
        let pins = s(&["Edge", r"C:\Steam\bin\cef\steamwebhelper.exe", "Vpn.Taskbar", "Gone", r"C:\other.exe", "Steam", "Only.Pinned"]);
        let good = mend(&pins, &shortcuts, &apps, &[]);
        assert_eq!(good, s(&["Edge", "Steam", "Vpn", "Gone", r"C:\other.exe", r"D:\only.exe"]));
        assert_eq!(mend(&good, &shortcuts, &apps, &[]), good);
        assert_eq!(mend(&pins, &shortcuts, &[], &[]), pins, "before the apps are known");
    }
    #[test]
    fn profiles_of_a_browser_stay_apart() {
        let apps = [("Browser", r"C:\B\browser.exe")];
        let own = |n: u8| Shortcut { id: format!("Browser.UserData.Profile{n}"), program: String::new(), file: format!(r"C:\Pins\{n}\Browser.lnk") };
        let shortcuts = [own(1), own(2), Shortcut { id: "Browser".into(), program: String::new(), file: r"C:\Pins\Browser.lnk".into() }];
        let pins = s(&["Browser.UserData.Profile1", "Browser", "Browser.UserData.Profile2"]);
        assert_eq!(mend(&pins, &shortcuts, &apps, &[]), s(&[r"C:\Pins\1\Browser.lnk", "Browser", r"C:\Pins\2\Browser.lnk"]));
        assert_eq!(own_shortcut("Browser.UserData.Profile2", &shortcuts, &apps), Some(r"C:\Pins\2\Browser.lnk"));
        assert_eq!(own_shortcut("Browser", &shortcuts, &apps), None, "an app of its own");
        assert_eq!(own_shortcut("", &shortcuts, &apps), None);
        assert_eq!(own_shortcut("Browser.UserData.Profile3", &shortcuts, &apps), None);
    }
    #[test]
    fn windows_go_to_the_shortcut_their_app_is_pinned_as() {
        let of = |id: &str, file: &str| Shortcut { id: id.into(), program: String::new(), file: file.into() };
        let shortcuts = [of("Browser", r"C:\Pins\Browser.lnk"), of("Browser.Page", r"C:\Pins\Page.lnk"), of("Mail", r"C:\Pins\1.lnk"), of("Mail", r"C:\Pins\2.lnk")];
        let pinned = |app: &str, pins: &[&str]| pinned_as(app, &s(pins), &shortcuts).to_string();
        assert_eq!(pinned("browser", &[r"C:\Pins\Browser.lnk"]), r"C:\Pins\Browser.lnk");
        assert_eq!(pinned("Browser", &[r"C:\Pins\Browser.lnk", "Browser"]), "Browser", "pinned under its own name too");
        assert_eq!(pinned("Browser", &[r"C:\Pins\Page.lnk"]), "Browser", "a page of it is something else");
        assert_eq!(pinned("Mail", &[r"C:\Pins\1.lnk", r"C:\Pins\2.lnk"]), "Mail", "either of two");
        assert_eq!(pinned("", &[r"C:\Pins\Browser.lnk"]), "");
    }
    #[test]
    fn pins_that_come_late_still_lead() {
        let w = [(1, "c".to_string()), (2, "x".into()), (3, "a".into())];
        let mut o = vec![];
        arrange(&mut o, &[], &w, &[]);
        let pins = s(&["a", "b", "c"]);
        pins_first(&mut o, &pins);
        assert_eq!(ids(&arrange(&mut o, &pins, &w, &[])), "abcx");
    }
    #[test]
    fn a_profile_is_named_after_its_browser() {
        assert!(is_profile("Browser.UserData.Profile3", "Browser") && is_profile("browser.Profile 2", "Browser"));
        for (id, app) in [("Browser", "Browser"), ("BrowserBeta", "Browser"), ("BrowserBeta.Profile1", "Browser"), ("", "Browser"), ("Browser.Profile1", ""), ("é", "x")] {
            assert!(!is_profile(id, app), "{id} {app}");
        }
    }
    #[test]
    fn icons_are_files_with_a_number() {
        let all = [(r"C:\P 3\b.ico,0", r"C:\P 3\b.ico"), (r"C:\b.exe,-12", r"C:\b.exe"), (r"C:\a, b\c.ico", r"C:\a, b\c.ico"), ("", "")];
        assert!(all.iter().all(|(icon, file)| icon_file(icon) == *file));
    }
    #[test]
    fn media_owner_needs_one_task_even_with_several_windows() {
        let work = ("work.lnk", "Browser.Work", r"C:\Apps\Browser.exe");
        let home = ("home.lnk", "Browser.Home", work.2);
        let windows = [work, home, work];
        assert_eq!(media_owner("browser.WORK", windows.into_iter()), Some("work.lnk"));
        assert_eq!(media_owner("browser.exe", windows.into_iter()), None);
        assert_eq!(media_owner(work.2, windows.into_iter()), None);
        assert_eq!(media_owner("BROWSER.exe", [work, work].into_iter()), Some("work.lnk"));
        assert_eq!(media_owner("", [("task", "", "")].into_iter()), None);
        assert_eq!(media_owner("Browser", [work].into_iter()), Some("work.lnk"), "its only profile");
        assert_eq!(media_owner("Browser", windows.into_iter()), None);
    }

    #[test]
    fn a_player_without_a_window_is_found_by_its_file_name() {
        let spotify = (r"C:\U\Spotify\Spotify.exe", r"C:\U\Spotify\Spotify.exe");
        let apps = [("Brave", r"C:\Brave\brave.exe"), spotify, ("NotSpotify", r"C:\Other\MySpotify.exe")];
        assert_eq!(media_app("Spotify.exe", &apps), Some(1));
        assert_eq!(media_app("spotify.EXE", &apps), Some(1));
        assert_eq!(media_app("brave", &apps), Some(0));
        assert_eq!(media_app("vlc.exe", &apps), None);
        assert_eq!(media_app("Spotify", &apps), None);
        assert_eq!(media_app("", &[("a", "")]), None);
        assert_eq!(media_app("Spotify.exe", &[spotify, ("Shortcut", spotify.1)]), Some(0));
        assert_eq!(media_app("Spotify.exe", &[spotify, ("Copy", r"D:\Old\Spotify.exe")]), None);
    }
    #[test]
    fn only_the_volume_of_the_player_itself() {
        let (player, other) = (r"C:\Apps\Player.exe", r"D:\Tools\Player.exe");
        let mixer = ["", player, other, r"C:\Apps2\Game.exe"];
        let apps = [("Music.App", player), ("Browser", other)];
        let find = |source, place| media_audio(source, mixer.into_iter(), apps.into_iter(), place);
        assert_eq!((find("music.app", ""), find(other, "")), (Some(player), Some(other)));
        assert_eq!(find("Store!Music", r"C:\Apps"), Some(player));
        assert_eq!((find("player.exe", ""), find("", ""), find("Unknown", "")), (None, None, None));
        assert_eq!(media_audio("PLAYER.EXE", ["", player].into_iter(), apps.into_iter(), ""), Some(player));
        let pkg = r"C:\Program Files\WindowsApps\AppleInc.AppleMusicWin_1.5.0.0_x64__nzyj5cx40ttqa";
        let (agent, ui) = (
            r"C:\Program Files\WindowsApps\AppleInc.AppleMusicWin_1.5.0.0_x64__nzyj5cx40ttqa\AMPLibraryAgent.exe",
            r"C:\Program Files\WindowsApps\AppleInc.AppleMusicWin_1.5.0.0_x64__nzyj5cx40ttqa\AppleMusic.exe",
        );
        assert_eq!(media_audio("AppleInc.AppleMusicWin_nzyj5cx40ttqa!App", [agent, ui].into_iter(), [].into_iter(), pkg), Some(agent));
        assert_eq!(media_audio("AppleInc.AppleMusicWin_nzyj5cx40ttqa!App", [agent, other].into_iter(), [("AppleInc.AppleMusicWin_nzyj5cx40ttqa!App", other)].into_iter(), pkg), None);
    }
    #[test]
    fn the_window_with_the_song_in_its_title() {
        let all = [(1, "Mail - Browser"), (2, "Northern Lights - Videos - Browser"), (3, "NORTHERN LIGHTS live - Browser")];
        assert_eq!([1, 2, 3].map(|active| playing("Northern Lights", &all, active)), [Some(2), Some(2), Some(3)]);
        assert_eq!([1, 3].map(|active| playing("In another tab", &all, active)), [Some(1), Some(3)]);
        assert_eq!((playing(" ", &all, 9), playing("Northern Lights", &[], 1)), (Some(1), None));
    }
    #[test]
    fn whose_window() {
        let apps = [
            ("Brave", r"C:\Brave\brave.exe"),
            ("Discord.Discord", r"C:\L\Discord\Update.exe"),
            ("Edge", r"C:\Edge\msedge.exe"),
            ("Kit", r"C:\Windows\explorer.exe"),
            ("Microsoft.Windows.Explorer", ""),
        ];
        assert_eq!(match_app("", r"C:\Windows\Explorer.EXE", &apps), Some(4));
        assert_eq!(match_app("brave", r"C:\other.exe", &apps), Some(0));
        assert_eq!(match_app("", r"c:\edge\MSEDGE.exe", &apps), Some(2));
        assert_eq!(match_app("", r"C:\L\Discord\app-1.0\Discord.exe", &apps), Some(1));
        let apps = [("Discord.Discord", r"C:\L\Discord\Discord.exe")];
        assert_eq!(match_app("", r"C:\L\discord\app-1.0\Discord.exe", &apps), Some(0));
        assert_eq!(match_app("", r"C:\L\Discord\app-1.0\Tool.exe", &apps), None);
        assert_eq!(match_app("Unknown", r"C:\L\tool.exe", &apps), None);
        assert_eq!(match_app("", "", &[("a", "")]), None);
    }
    #[test]
    fn unknown_foreground_app_window_triggers_refresh() {
        assert!(refresh_on_foreground(true, true, false, false), "game mode keeps refreshing");
        assert!(refresh_on_foreground(false, false, false, true), "missing app window restored to foreground");
        assert!(!refresh_on_foreground(false, true, false, true), "already known");
        assert!(!refresh_on_foreground(false, false, true, true), "our own window");
        assert!(!refresh_on_foreground(false, false, false, false), "desktop, popup, or non-taskbar window");
    }
}
