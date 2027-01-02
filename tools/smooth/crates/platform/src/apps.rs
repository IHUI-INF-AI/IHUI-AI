//! Installed apps, their icons, and what is pinned to the Windows taskbar.
use crate::image::{self, Pixels};
use crate::util::{reg_bytes, reg_keys, reg_text, reg_u32, take};
use crate::Post;
use smooth_core::removal::{self, Entries, Entry, Remove};
use smooth_core::tasks::{Shortcut, EXPLORER};
use std::path::{Path, PathBuf};
use windows::core::*;
use windows::Win32::Foundation::*;
use windows::Win32::Graphics::Gdi::DeleteObject;
use windows::Win32::Storage::EnhancedStorage::*;
use windows::Win32::Storage::FileSystem::{FindCloseChangeNotification, FindFirstChangeNotificationW, FindNextChangeNotification, FILE_NOTIFY_CHANGE_DIR_NAME, FILE_NOTIFY_CHANGE_FILE_NAME};
use windows::Win32::Storage::Packaging::Appx::{GetStagedPackageOrigin, PackageOrigin, PackageOrigin_Inbox};
use windows::Win32::System::Com::*;
use windows::Win32::System::Environment::ExpandEnvironmentStringsW;
use windows::Win32::System::Registry::{
    RegCloseKey, RegNotifyChangeKeyValue, RegOpenKeyExW, HKEY, HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE, KEY_NOTIFY, KEY_READ, REG_NOTIFY_CHANGE_LAST_SET, REG_NOTIFY_CHANGE_NAME,
};
use windows::Win32::System::Threading::{CreateEventW, WaitForMultipleObjects, INFINITE};
use windows::Win32::UI::Shell::*;
use windows::Win32::UI::WindowsAndMessaging::{DestroyIcon, HICON};

#[derive(Clone, Debug, Default, PartialEq)]
pub struct App {
    /// The name Windows knows it by, valid under `shell:AppsFolder`; a `steam:` link for games.
    pub id: String,
    pub name: String,
    /// The program behind the shortcut, if there is one.
    pub target: String,
    /// That program starts other apps too, and only the arguments of the shortcut say which.
    pub shared: bool,
    /// The folder of a package or a game.
    pub place: String,
    /// The folder it is in, in the Start menu of Windows. Only found out when asked for.
    pub folder: String,
    pub remove: Remove,
}

fn prop(i: &IShellItem2, k: &PROPERTYKEY) -> String {
    unsafe { i.GetString(k).map(take).unwrap_or_default() }
}

/// Known to Windows by these names, but not to the bindings.
const fn package(pid: u32) -> PROPERTYKEY {
    PROPERTYKEY { fmtid: GUID::from_u128(0x9F4C2855_9F79_4B39_A8D0_E1D42DE1D5F3), pid }
}
const PACKAGE_PLACE: PROPERTYKEY = package(15);
const PACKAGE_NAME: PROPERTYKEY = package(21);
/// The small picture of a package, as its manifest names it.
const PACKAGE_LOGO: PROPERTYKEY = PROPERTYKEY { fmtid: GUID::from_u128(0x86D40B4D_9069_443C_819A_2A54090DCCEC), pid: 2 };

/// Shortcuts that hand something to a common program, such as a prepared command prompt, must
/// not claim every window of that program. Where there are only such shortcuts, none of them can claim all
/// of its windows. The flag says whether the shortcut has arguments.
fn own_targets(v: Vec<(App, bool)>) -> Vec<App> {
    let windows = std::env::var("SystemRoot").unwrap_or_default().to_lowercase();
    let plain: std::collections::HashSet<String> = v.iter().filter(|a| !a.1).map(|a| a.0.target.to_lowercase()).collect();
    // A shortcut that is there twice is still one app.
    let mut names: std::collections::HashMap<String, std::collections::HashSet<String>> = Default::default();
    for (a, _) in v.iter().filter(|a| a.1) {
        names.entry(a.target.to_lowercase()).or_default().insert(a.name.to_lowercase());
    }
    v.into_iter()
        .map(|(mut a, args)| {
            let t = a.target.to_lowercase();
            if args && (t.starts_with(&windows) || plain.contains(&t)) {
                a.target.clear();
            }
            a.shared = args && !a.target.is_empty() && names[&t].len() > 1;
            a
        })
        .collect()
}

/// The shortcuts on the desktop, the user's own and those for everybody.
fn shortcuts(dir: &Path) -> Vec<PathBuf> {
    let ours = |p: &PathBuf| p.extension().is_some_and(|e| e.eq_ignore_ascii_case("lnk") || e.eq_ignore_ascii_case("url"));
    let mut v: Vec<_> = std::fs::read_dir(dir).into_iter().flatten().flatten().map(|f| f.path()).filter(ours).collect();
    v.sort();
    v
}
fn desktops() -> impl Iterator<Item = PathBuf> {
    [&FOLDERID_Desktop, &FOLDERID_PublicDesktop].into_iter().filter_map(known_dir)
}
/// Without the shortcuts that go by the name of a known app. Windows takes some milliseconds to read one, and most
/// programs have one in the Start menu too.
fn unknown(files: Vec<PathBuf>, known: &[(App, bool)]) -> Vec<PathBuf> {
    let names: std::collections::HashSet<String> = known.iter().map(|a| a.0.name.to_lowercase()).collect();
    files.into_iter().filter(|f| !f.file_stem().is_some_and(|n| names.contains(&n.to_string_lossy().to_lowercase()))).collect()
}
/// Many games put a shortcut there and none into the Start menu.
fn on_desktop(known: &[(App, bool)]) -> Vec<(App, bool)> {
    let files = unknown(desktops().flat_map(|d| shortcuts(&d)).collect(), known);
    let found = files.into_iter().filter_map(|path| {
        let id = path.to_string_lossy().into_owned();
        let app = App { name: path.file_stem()?.to_string_lossy().into_owned(), ..Default::default() };
        if path.extension()?.eq_ignore_ascii_case("url") {
            return starts_a_game(&crate::util::read(&path)?).then_some((App { id, ..app }, false));
        }
        let i = item(&id).ok()?.cast::<IShellItem2>().ok()?;
        let target = prop(&i, &PKEY_Link_TargetParsingPath);
        // Asking for a file on the network could wake a computer that sleeps.
        let program = target.to_lowercase().ends_with(".exe") && !target.starts_with("\\\\") && Path::new(&target).is_file();
        program.then(|| (App { id, target, ..app }, !prop(&i, &PKEY_Link_Arguments).is_empty()))
    });
    found.collect()
}
/// Launchers have addresses of their own, such as `com.epicgames.launcher://`. The games of Steam come from Steam.
fn starts_a_game(url: &str) -> bool {
    let link = url.lines().find_map(|l| l.trim().strip_prefix("URL=")).unwrap_or_default().to_lowercase();
    link.split_once("://").is_some_and(|(scheme, _)| !matches!(scheme, "" | "http" | "https" | "file" | "ftp" | "steam"))
}
/// Without those that go by the name of a known app, or only start the program of one.
fn new_ones(known: &[(App, bool)], found: Vec<(App, bool)>) -> Vec<(App, bool)> {
    let same = |a: &str, b: &str| !a.is_empty() && a.to_lowercase() == b.to_lowercase();
    let mut out: Vec<(App, bool)> = vec![];
    for (a, args) in found {
        if !known.iter().chain(&out).any(|(k, _)| same(&a.name, &k.name) || !args && same(&a.target, &k.target)) {
            out.push((a, args));
        }
    }
    out
}

/// Fill in the folders of the Start menu. The app list of Windows does not tell them, only the shortcuts it is made of.
pub fn sort_into_folders(apps: &mut [App]) {
    // As Windows shows it, which can be in another language than on the disk.
    let shown = |p: &Path| item(&p.to_string_lossy()).and_then(|i| unsafe { i.GetDisplayName(SIGDN_NORMALDISPLAY) }).map(take).ok();
    fn walk(at: &Path, folder: Option<&str>, depth: u32, shown: &dyn Fn(&Path) -> Option<String>, skip: &[PathBuf], out: &mut Vec<(String, Option<String>)>) {
        for f in std::fs::read_dir(at).into_iter().flatten().flatten() {
            let p = f.path();
            if f.file_type().is_ok_and(|t| t.is_dir()) {
                if depth < 5 && !skip.contains(&p) {
                    // Windows shows one level: what is in a folder of a folder is in the first one.
                    let name = folder.map(str::to_string).or_else(|| shown(&p));
                    walk(&p, name.as_deref(), depth + 1, shown, skip, out);
                }
            } else if p.extension().is_some_and(|e| ["lnk", "url", "appref-ms"].iter().any(|x| e.eq_ignore_ascii_case(x))) {
                out.extend(shown(&p).map(|n| (smooth_core::applist::shortcut_name(&n).to_owned(), folder.map(str::to_string))));
            }
        }
    }
    // What starts with Windows is not in its list.
    let skip: Vec<PathBuf> = [&FOLDERID_Startup, &FOLDERID_CommonStartup].into_iter().filter_map(known_dir).collect();
    let mut out = vec![];
    for root in [&FOLDERID_CommonPrograms, &FOLDERID_Programs].into_iter().filter_map(known_dir) {
        walk(&root, None, 0, &shown, &skip, &mut out);
    }
    let homes = smooth_core::applist::homes(out);
    for a in apps.iter_mut().filter(|a| !a.id.contains('!')) {
        a.folder = homes.get(&a.name.to_lowercase()).cloned().unwrap_or_default();
    }
}

/// Everything in the Start menu's app list, and the programs on the desktop.
pub fn installed() -> Vec<App> {
    let read = || -> Result<Vec<(App, bool)>> {
        unsafe {
            let folder: IShellItem = SHGetKnownFolderItem(&FOLDERID_AppsFolder, KF_FLAG_DEFAULT, None)?;
            let list: IEnumShellItems = folder.BindToHandler(None, &BHID_EnumItems)?;
            let mut out = vec![];
            loop {
                let mut one = [None];
                let mut n = 0;
                if list.Next(&mut one, Some(&mut n)).is_err() || n == 0 {
                    break;
                }
                let Some(i) = one[0].take() else { break };
                let Ok(id) = i.GetDisplayName(SIGDN_PARENTRELATIVEPARSING) else { continue };
                let Ok(name) = i.GetDisplayName(SIGDN_NORMALDISPLAY) else { continue };
                let i = i.cast::<IShellItem2>().ok();
                let get = |k| i.as_ref().map(|i| prop(i, k)).unwrap_or_default();
                let name = take(name);
                let mut a = App { id: take(id), name: smooth_core::applist::shortcut_name(&name).to_owned(), target: get(&PKEY_Link_TargetParsingPath), ..Default::default() };
                if a.id.contains('!') {
                    a.place = get(&PACKAGE_PLACE);
                    a.remove = removable(get(&PACKAGE_NAME));
                }
                out.push((a, !get(&PKEY_Link_Arguments).is_empty()));
            }
            Ok(out)
        }
    };
    let mut v = read().unwrap_or_default();
    v.extend(new_ones(&v, on_desktop(&v)));
    let mut v = own_targets(v);
    // Manuals and web links next to programs only get in the way.
    v.retain(|a| {
        let t = a.target.to_lowercase();
        !(t.starts_with("http") || a.id.starts_with("http") || [".url", ".chm", ".txt", ".pdf", ".html", ".htm", ".rtf"].iter().any(|e| t.ends_with(e)))
    });
    let entries = Entries::new(entries());
    let windows = std::env::var("SystemRoot").unwrap_or_default().to_lowercase() + "\\";
    for a in v.iter_mut().filter(|a| !a.id.contains('!')) {
        // What only starts a part of Windows can still have been installed.
        let own = a.target.get(1..3) == Some(":\\") && !a.target.to_lowercase().starts_with(&windows);
        a.remove = match (a.id.strip_prefix(STEAM), entries.find(&a.name, if own { &a.target } else { "" })) {
            (Some(n), _) => Remove::Steam(n.into()),
            (_, Some(e)) => Remove::Entry(e.clone()),
            _ if own => Remove::List,
            _ => Remove::No,
        };
    }
    with_explorer(v)
}
/// Windows can leave Explorer out of its list, and then a pin of it had neither a picture nor anything to start.
/// A list with nothing in it could not be read, and stays empty, as pins are only held against one that could.
fn with_explorer(mut v: Vec<App>) -> Vec<App> {
    if !v.is_empty() && !v.iter().any(|a| a.id.eq_ignore_ascii_case(EXPLORER)) {
        let target = crate::util::explorer();
        v.push(App { id: EXPLORER.into(), name: crate::wins::describe(&target), target, ..Default::default() });
    }
    v
}
fn removable(full: String) -> Remove {
    // Windows says no to these, although they come from the Store.
    let needed = ["Microsoft.SecHealthUI_", "Microsoft.DesktopAppInstaller_"].iter().any(|n| full.starts_with(n));
    let mut from = PackageOrigin::default();
    let known = !full.is_empty() && unsafe { GetStagedPackageOrigin(&HSTRING::from(&full), &mut from) }.is_ok();
    if known && !needed && from != PackageOrigin_Inbox {
        Remove::Package(full)
    } else {
        Remove::No
    }
}

const LISTS: [(HKEY, &str); 3] = [
    (HKEY_LOCAL_MACHINE, r"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall"),
    (HKEY_LOCAL_MACHINE, r"SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall"),
    (HKEY_CURRENT_USER, r"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall"),
];
/// What "Installed apps" in the settings of Windows lists, except packages.
fn entries() -> Vec<Entry> {
    let mut out = vec![];
    for (n, (root, list)) in LISTS.into_iter().enumerate() {
        for k in reg_keys(root, list) {
            let at = format!("{list}\\{k}");
            let text = |v| reg_text(root, &at, v).unwrap_or_default();
            let on = |v| reg_u32(root, &at, v) == Some(1);
            let name = text("DisplayName");
            if name.is_empty() || on("SystemComponent") || on("NoRemove") || !text("ParentKeyName").is_empty() {
                continue;
            }
            let mut command = removal::msi(&text("UninstallString"));
            if command.is_empty() && on("WindowsInstaller") {
                command = format!("MsiExec.exe /X{k}");
            }
            if !command.is_empty() {
                out.push(Entry { key: format!("{n}{k}"), name, place: text("InstallLocation"), icon: text("DisplayIcon"), command });
            }
        }
    }
    out
}
/// Whether an entry is still in the list.
pub fn listed(e: &Entry) -> bool {
    let list = e.key.get(..1).and_then(|n| LISTS.get(n.parse::<usize>().ok()?));
    list.is_some_and(|(root, list)| reg_text(*root, &format!("{list}\\{}", &e.key[1..]), "DisplayName").is_some())
}

/// Start whatever removes an app. `Ok(false)`: somebody has thought better of it.
/// A package is gone when this returns; everything else asks its own questions and takes its time.
pub fn uninstall(r: &Remove) -> std::result::Result<bool, String> {
    let (program, args) = match r {
        Remove::No | Remove::List => return Ok(false),
        Remove::Package(full) => {
            use windows::Management::Deployment::PackageManager;
            let gone = PackageManager::new().and_then(|m| m.RemovePackageAsync(&HSTRING::from(full))).and_then(|o| o.join());
            let error = gone.and_then(|d| Ok((d.ExtendedErrorCode()?, d.ErrorText()?))).map_err(|e| e.message())?;
            return if error.0.is_ok() { Ok(true) } else { Err(Error::from(error.0).message()) };
        }
        Remove::Steam(n) => (format!("steam://uninstall/{n}"), String::new()),
        Remove::Entry(e) => removal::split(&e.command, |p| Path::new(p).is_file()),
    };
    if crate::util::run(&program, &args, false) {
        return Ok(true);
    }
    // Asked through Explorer, there is no error that would say more.
    if crate::wins::raised() {
        return Err(String::new());
    }
    let e = Error::from_thread();
    if e.code() == ERROR_CANCELLED.to_hresult() {
        Ok(false)
    } else {
        Err(e.message())
    }
}

const STEAM: &str = "steam://rungameid/";
fn steam_libs() -> Vec<PathBuf> {
    use smooth_core::feeds::vdf;
    let Some(root) = reg_text(HKEY_CURRENT_USER, r"Software\Valve\Steam", "SteamPath") else { return vec![] };
    let mut libs = vec![PathBuf::from(&root)];
    if let Some(t) = crate::util::read(PathBuf::from(&root).join("steamapps/libraryfolders.vdf")) {
        libs.extend(vdf(&t, "path").into_iter().map(PathBuf::from));
    }
    let mut seen = std::collections::HashSet::new();
    libs.retain(|p| seen.insert(p.to_string_lossy().replace('/', "\\").trim_end_matches('\\').to_lowercase()));
    libs
}
/// Installed Steam games.
pub fn steam() -> Vec<App> {
    use smooth_core::feeds::vdf;
    let mut out: Vec<App> = vec![];
    let mut seen = std::collections::HashSet::new();
    for l in steam_libs() {
        for f in std::fs::read_dir(l.join("steamapps")).into_iter().flatten().flatten() {
            let n = f.file_name().to_string_lossy().into_owned();
            if !(n.starts_with("appmanifest_") && n.ends_with(".acf")) {
                continue;
            }
            let Some(t) = crate::util::read(f.path()) else { continue };
            if let (Some(id), Some(name)) = (vdf(&t, "appid").first(), vdf(&t, "name").first()) {
                if name.starts_with("Steamworks") || !seen.insert(id.to_string()) {
                    continue;
                }
                let place = vdf(&t, "installdir").first().map(|d| l.join("steamapps/common").join(d).to_string_lossy().replace('/', "\\")).unwrap_or_default();
                let remove = Remove::Steam(id.to_string());
                let id = format!("{STEAM}{id}");
                out.push(App { id, name: name.to_string(), place, remove, ..Default::default() });
            }
        }
    }
    out
}

fn item(id: &str) -> Result<IShellItem> {
    unsafe {
        let direct = id.contains(":\\") || id.starts_with("\\\\") || id.starts_with("::");
        let p = if direct { id.to_string() } else { format!("shell:AppsFolder\\{id}") };
        let listed = SHCreateItemFromParsingName(&HSTRING::from(p), None);
        listed.or_else(|e| if id == EXPLORER { SHCreateItemFromParsingName(&HSTRING::from(crate::util::explorer()), None) } else { Err(e) })
    }
}

/// The program behind a shortcut, and the arguments it is started with.
fn behind(id: &str) -> (String, String) {
    let Some(i) = item(id).ok().and_then(|i| i.cast::<IShellItem2>().ok()) else { return Default::default() };
    // Windows fills in `%windir%` and the like for a shortcut, but not for a program.
    let mut args = vec![0u16; 32_768];
    unsafe { ExpandEnvironmentStringsW(&HSTRING::from(prop(&i, &PKEY_Link_Arguments)), Some(&mut args)) };
    (prop(&i, &PKEY_Link_TargetParsingPath), crate::util::text(&args))
}

/// The best of the pictures in a folder that are meant to stand without a coloured plate, on a dark ground or a `light` one.
/// Their names tell them apart: `Logo.targetsize-48_altform-unplated.png`.
fn unplated<'a>(names: impl Iterator<Item = &'a str>, stem: &str, px: u32, light: bool) -> Option<&'a str> {
    let form = if light { "altform-lightunplated" } else { "altform-unplated" };
    let theme = if light { "theme-dark" } else { "theme-light" };
    let fits = names.filter_map(|n| {
        let low = n.to_lowercase();
        let marks: Vec<&str> = low.strip_prefix(&stem.to_lowercase())?.strip_prefix('.')?.strip_suffix(".png")?.split('_').collect();
        let other = marks.iter().any(|m| *m == theme || m.starts_with("contrast-") && *m != "contrast-standard");
        let number = |mark: &str| marks.iter().find_map(|m| m.strip_prefix(mark)?.parse::<u32>().ok());
        // Without a size of its own it is 44 pixels, times the scale.
        let size = number("targetsize-").unwrap_or_else(|| number("scale-").unwrap_or(100) * 44 / 100);
        // The smallest ones are too coarse to be better than a plate.
        (marks.contains(&form) && !other && size >= 24).then_some((size, n))
    });
    // The next bigger one, or else the biggest there is.
    fits.min_by_key(|(size, _)| if *size >= px { (0, *size) } else { (1, u32::MAX - size) }).map(|f| f.1)
}
/// Whether default unplated art keeps its contrast on a pale bar: enough solid ink is dark or
/// colourful rather than near-white. A white monochrome mark would vanish on light glass, so the
/// fallback to that art is refused then.
fn unplated_reads_on_light(p: &Pixels) -> bool {
    let (mut ink, mut strong) = (0u64, 0u64);
    for q in p.bgra.as_chunks::<4>().0 {
        if q[3] < 200 {
            continue;
        }
        ink += 1;
        let (b, g, r) = (q[0] as u32, q[1] as u32, q[2] as u32);
        let lum = (2126 * r + 7152 * g + 722 * b) / 10000;
        let sat = r.max(g).max(b) - r.min(g).min(b);
        if lum < 190 || sat > 40 {
            strong += 1;
        }
    }
    ink == 0 || strong * 100 >= ink * 35
}
/// The icon of a packaged app without the plate Windows puts behind it for the Start menu. Its own taskbar shows it like this.
fn bare(id: &str, px: i32, light: bool) -> Option<Pixels> {
    if !id.contains('!') || id.contains('\\') {
        return None;
    }
    let i: IShellItem2 = item(id).ok()?.cast().ok()?;
    let (logo, name) = (prop(&i, &PACKAGE_LOGO), prop(&i, &PACKAGE_NAME));
    if logo.is_empty() || name.is_empty() {
        return None;
    }
    // The manifest may name a place that only the index of the package knows.
    let mut buf = [0u16; 1024];
    let ask = format!("@{{{name}?ms-resource:///Files/{}}}", logo.replace('\\', "/"));
    let real = unsafe { SHLoadIndirectString(&HSTRING::from(ask), &mut buf, None) }.is_ok().then(|| PathBuf::from(crate::util::text(&buf)));
    // Pictures for a certain scale can be in a package of their own, and these in the main one.
    let main = Path::new(&prop(&i, &PACKAGE_PLACE)).join(&logo);
    real.into_iter().chain([main]).filter(|p| p.is_absolute()).find_map(|p| {
        let stem = p.file_name()?.to_str()?.split('.').next()?.to_string();
        let dir = p.parent()?;
        let names: Vec<String> = std::fs::read_dir(dir).ok()?.flatten().filter_map(|f| f.file_name().into_string().ok()).collect();
        // The light-specific art is preferred on a pale bar. When the app ships none, its default
        // unplated picture may still be a dark or colourful mark (the Settings gear is grey), in
        // which case it is better than the plate Windows hands back; only a white mark is refused.
        let (best, themed) = match unplated(names.iter().map(String::as_str), &stem, px as u32, light) {
            Some(f) => (f, true),
            None if light => (unplated(names.iter().map(String::as_str), &stem, px as u32, false)?, false),
            None => return None,
        };
        let pic = image::load(&dir.join(best).to_string_lossy(), px as u32).ok()?;
        if light && !themed && !unplated_reads_on_light(&pic) {
            return None;
        }
        Some(pic)
    })
}

/// The icon of an app id or of any file. `px` is the wanted size in pixels, `light` what it is to be seen on.
pub fn icon(id: &str, px: i32, light: bool) -> Option<Pixels> {
    if let Some(app) = id.strip_prefix(STEAM) {
        return steam_icon(app, px);
    }
    if let Some(p) = bare(id, px, light) {
        return Some(image::trim(p));
    }
    unsafe {
        let it = item(id).ok()?;
        let own = match drawn(&it, px, false) {
            // Shortcuts to an address do this. Many games have one.
            Err(e) if e.code() == E_NOINTERFACE => {
                let id = id.to_string();
                apart(move || drawn(&item(&id).ok()?, px, true).ok()?).flatten()
            }
            p => p.ok().flatten(),
        };
        if let Some(p) = own {
            return Some(image::trim(p));
        }
        // A stale icon location on a shortcut can leave only the generic shell picture.
        if Path::new(id).extension().is_some_and(|ext| ext.eq_ignore_ascii_case("lnk")) {
            if let Some(p) = target_icon(&it, px) {
                return Some(image::trim(p));
            }
        }
        let f: IShellItemImageFactory = it.cast().ok()?;
        let b = f.GetImage(SIZE { cx: px, cy: px }, SIIGBF_ICONONLY).ok()?;
        let p = image::from_hbitmap(b);
        let _ = DeleteObject(b.into());
        p.map(image::trim)
    }
}
fn target_icon(link: &IShellItem, px: i32) -> Option<Pixels> {
    let target = prop(&link.cast().ok()?, &PKEY_Link_TargetParsingPath);
    // Never follow another shortcut or ask for a network file.
    if target.get(1..3) != Some(":\\") || !Path::new(&target).extension()?.eq_ignore_ascii_case("exe") {
        return None;
    }
    in_file(&HSTRING::from(target), 0, px)
}

/// Is there an icon in this program, or in what a shortcut names? Some only give one to their windows.
pub fn has_icon(path: &str) -> bool {
    let any = |p: PCWSTR| unsafe { ExtractIconExW(p, -1, None, None, 0) > 0 };
    let named = || unsafe {
        let x: IExtractIconW = item(path).ok()?.BindToHandler(None, &BHID_SFUIObject).ok()?;
        let (mut file, mut index, mut how) = ([0u16; 1024], 0, 0);
        x.GetIconLocation(GIL_FORSHELL, &mut file, &mut index, &mut how).ok()?;
        (how & GIL_NOTFILENAME == 0 && file[0] != 0 && any(PCWSTR(file.as_ptr()))).then_some(())
    };
    let own = if path.to_lowercase().ends_with(".lnk") { named().is_some() } else { any(PCWSTR(HSTRING::from(path).as_ptr())) };
    // Windows lists many programs by a folder it knows, as in `{1AC14E77-…}\cmd.exe`. That is no place on the disk.
    own || any(PCWSTR(HSTRING::from(behind(path).0).as_ptr()))
}
/// Some handlers refuse to work on a thread that shares its objects with others.
fn apart<T: Send + 'static>(f: impl FnOnce() -> T + Send + 'static) -> Option<T> {
    let own = std::thread::spawn(move || unsafe {
        let _ = CoInitializeEx(None, COINIT_APARTMENTTHREADED);
        let r = f();
        CoUninitialize();
        r
    });
    own.join().ok()
}
/// Is this place on a drive? It can come as an address, too.
fn on_a_drive(place: &str) -> bool {
    place.strip_prefix("file:///").unwrap_or(place).get(1..2) == Some(":")
}
/// The icon straight from the file it is in. The usual way leaves every icon it has touched in a
/// list of the shell's, at 256×256 and for as long as the process lives: 48 MB for all apps here.
/// With `near` only from a drive: a shortcut that was downloaded must not lead to a computer of somebody else.
fn drawn(it: &IShellItem, px: i32, near: bool) -> Result<Option<Pixels>> {
    unsafe {
        let x: IExtractIconW = it.BindToHandler(None, &BHID_SFUIObject)?;
        let (mut path, mut index, mut flags) = ([0u16; 1024], 0, 0);
        x.GetIconLocation(GIL_FORSHELL, &mut path, &mut index, &mut flags)?;
        if near && !on_a_drive(&crate::util::text(&path)) {
            return Ok(None);
        }
        if flags & GIL_NOTFILENAME == 0 {
            return Ok(in_file(PCWSTR(path.as_ptr()), index, px));
        }
        let mut h = HICON::default();
        // Nothing comes back for a size the program does not have, and the usual way puts a frame around a small icon.
        for s in [px, 128, 64, 48, 32] {
            x.Extract(PCWSTR(path.as_ptr()), index as u32, Some(&mut h), None, s as u32)?;
            if !h.is_invalid() {
                break;
            }
        }
        let p = image::from_hicon(h);
        let _ = DestroyIcon(h);
        Ok(p)
    }
}
fn in_file(path: impl Param<PCWSTR>, index: i32, px: i32) -> Option<Pixels> {
    unsafe {
        let mut h = HICON::default();
        SHDefExtractIconW(path, index, 0, Some(&mut h), None, px as u32).ok().ok()?;
        let p = image::from_hicon(h);
        let _ = DestroyIcon(h);
        p
    }
}
/// A small preview of a file: the picture itself, a page, a video frame, or else its icon.
pub fn preview(path: &str, px: i32) -> Option<Pixels> {
    unsafe {
        let f: IShellItemImageFactory = item(path).ok()?.cast().ok()?;
        let b = f.GetImage(SIZE { cx: px, cy: px }, SIIGBF_RESIZETOFIT).ok()?;
        let p = image::from_hbitmap(b);
        let _ = DeleteObject(b.into());
        p
    }
}
/// Open a file the way "Open with" does, in the program whose name has `part` in it. Newer versions of the Snipping
/// Tool take files in no other way.
fn open_with(path: &str, part: &str) -> bool {
    let (path, part) = (path.to_string(), part.to_string());
    let own = apart(move || {
        let done = invoke(&path, &part).is_ok();
        if done {
            // Leaving at once would take the request along.
            std::thread::sleep(std::time::Duration::from_secs(2));
        }
        done
    });
    own.unwrap_or(false)
}
fn invoke(path: &str, part: &str) -> Result<()> {
    unsafe {
        let ext = path.rfind('.').map(|i| &path[i..]).unwrap_or_default();
        let all: IEnumAssocHandlers = SHAssocEnumHandlers(&HSTRING::from(ext), ASSOC_FILTER_NONE)?;
        loop {
            let (mut one, mut n) = ([None], 0);
            if all.Next(&mut one, Some(&mut n)).is_err() || n == 0 {
                return Err(E_FAIL.into());
            }
            let Some(h) = one[0].take() else { continue };
            if h.GetName().map(take).is_ok_and(|name| name.to_lowercase().contains(part)) {
                let data: IDataObject = item(path)?.BindToHandler(None, &BHID_DataObject)?;
                return h.Invoke(&data);
            }
        }
    }
}
/// Open a picture where it can be drawn on: in the Snipping Tool, or in whatever edits pictures here.
pub fn draw_on(path: &str) -> bool {
    // The Snipping Tool would get the rights of an administrator from us, and the desktop cannot hand it a file. It can
    // with Paint; not every Windows has something else that edits pictures.
    if crate::wins::raised() {
        return open_files("Microsoft.Paint_8wekyb3d8bbwe!App", "", &[path.into()]);
    }
    unsafe {
        let snip = || -> Result<u32> {
            let m: IApplicationActivationManager = CoCreateInstance(&ApplicationActivationManager, None, CLSCTX_ALL)?;
            let one: IShellItemArray = SHCreateShellItemArrayFromShellItem(&item(path)?)?;
            m.ActivateForFile(w!("Microsoft.ScreenSketch_8wekyb3d8bbwe!App"), &one, w!("open"))
        };
        // `ActivateForFile` comes second: with some versions it reports success and nothing opens.
        open_with(path, "screensketch") || snip().is_ok() || crate::util::edit(path)
    }
}
/// What a program that sends notifications calls itself; empty if nobody knows.
pub fn sender_name(id: &str) -> String {
    let key = format!(r"Software\Classes\AppUserModelId\{id}");
    let own = [HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE].into_iter().find_map(|root| reg_text(root, &key, "DisplayName"));
    own.filter(|n| !n.is_empty() && !n.starts_with("ms-resource:") && !n.starts_with('@')).or_else(|| unsafe { item(id).ok()?.GetDisplayName(SIGDN_NORMALDISPLAY).ok().map(take) }).unwrap_or_default()
}
/// Who hears about clicks on the notifications of a program: a class it names in the registry, in its package or in its
/// shortcut.
pub fn listener(id: &str) -> Option<GUID> {
    let key = format!(r"Software\Classes\AppUserModelId\{id}");
    if let Some(c) = [HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE].into_iter().find_map(|root| class(&reg_text(root, &key, "CustomActivator")?)) {
        return Some(c);
    }
    if id.is_empty() {
        return None;
    }
    if let Some((_, app)) = id.split_once('!') {
        let place = prop(&item(id).ok()?.cast().ok()?, &PACKAGE_PLACE);
        return class(&smooth_core::toast::listener(&crate::util::read(Path::new(&place).join("AppxManifest.xml"))?, app)?);
    }
    fn find(at: &Path, id: &str, depth: u32) -> Option<GUID> {
        let (folders, files): (Vec<_>, Vec<_>) = std::fs::read_dir(at).ok()?.flatten().map(|f| f.path()).partition(|p| p.is_dir());
        let own = files.iter().filter(|p| p.extension().is_some_and(|e| e.eq_ignore_ascii_case("lnk"))).find_map(|p| {
            // Windows takes its time with each. Most of them do not even have the name in them.
            let name: Vec<u8> = id.encode_utf16().flat_map(u16::to_le_bytes).collect();
            std::fs::read(p).ok()?.windows(name.len()).any(|b| b == name).then_some(())?;
            let i: IShellItem2 = item(&p.to_string_lossy()).ok()?.cast().ok()?;
            unsafe { i.GetCLSID(&PKEY_AppUserModel_ToastActivatorCLSID) }.ok().filter(|_| prop(&i, &PKEY_AppUserModel_ID) == id)
        });
        own.or_else(|| folders.iter().filter(|_| depth < 5).find_map(|f| find(f, id, depth + 1)))
    }
    [&FOLDERID_Programs, &FOLDERID_CommonPrograms].into_iter().filter_map(known_dir).find_map(|d| find(&d, id, 0))
}
/// Written with or without the braces around it.
fn class(s: &str) -> Option<GUID> {
    let digits: String = s.trim().trim_start_matches('{').trim_end_matches('}').split('-').collect();
    (digits.len() == 32).then(|| u128::from_str_radix(&digits, 16).ok()).flatten().map(GUID::from_u128)
}
/// The picture a program registered for its notifications, when it is no app Windows knows.
pub fn sender_icon(id: &str) -> Option<Pixels> {
    let key = format!(r"Software\Classes\AppUserModelId\{id}");
    let path = [HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE].into_iter().find_map(|root| reg_text(root, &key, "IconUri"))?;
    image::load(&path, 128).ok()
}
fn steam_icon(app: &str, px: i32) -> Option<Pixels> {
    // The picture in the library is a flat one, where the ground of the icon has become black.
    let own = LISTS.into_iter().find_map(|(root, list)| reg_text(root, &format!(r"{list}\Steam App {app}"), "DisplayIcon"));
    let own = own.filter(|f| Path::new(f).is_absolute() && f.to_lowercase().ends_with(".ico"));
    if let Some(p) = own.and_then(|f| in_file(&HSTRING::from(f), 0, px)) {
        return Some(image::trim(p));
    }
    let root = PathBuf::from(reg_text(HKEY_CURRENT_USER, r"Software\Valve\Steam", "SteamPath")?);
    let dir = root.join("appcache/librarycache").join(app);
    // Newer Steam keeps the square icon under a hashed name.
    let hashed = std::fs::read_dir(&dir).into_iter().flatten().flatten().map(|f| f.path()).find(|p| p.extension().is_some_and(|e| e == "jpg") && p.file_stem().is_some_and(|s| s.len() == 40));
    let old = root.join(format!("appcache/librarycache/{app}_icon.jpg"));
    let file = hashed.or(old.exists().then_some(old));
    match file {
        Some(f) => image::load(&f.to_string_lossy(), px as u32).ok(),
        None => icon(&root.join("steam.exe").to_string_lossy().replace('/', "\\"), px, false),
    }
}

pub fn launch(id: &str, admin: bool) -> bool {
    if id.starts_with("steam:") {
        return crate::util::open(id);
    }
    // Not every Windows lists it, and the desktop, which opens it then, does not say so.
    if id == EXPLORER && !admin && crate::wins::raised() {
        return crate::util::open(&crate::util::explorer());
    }
    let direct = id.contains(":\\");
    if admin && !direct {
        // Only a real program can be started as administrator.
        let (target, args) = behind(id);
        if !target.is_empty() {
            return crate::util::run(&target, &args, true);
        }
        return crate::util::run(&format!("shell:AppsFolder\\{id}"), "", true);
    }
    crate::util::run(&if direct { id.to_string() } else { format!("shell:AppsFolder\\{id}") }, "", admin) || id == EXPLORER && crate::util::run(&crate::util::explorer(), "", admin)
}

/// Whether files can be handed to it. A game of Steam is a link, and Explorer shows files but opens none itself.
pub fn opens_files(id: &str) -> bool {
    !id.starts_with("steam:") && id != EXPLORER
}
/// Open files with an app. `exe` is what its windows belong to, for an app that Windows has no entry for.
pub fn open_files(id: &str, exe: &str, files: &[String]) -> bool {
    let args = |own: &str| smooth_core::tasks::arguments(own, files);
    // A program, or a shortcut, which adds its own arguments by itself.
    if id.contains(":\\") {
        return crate::util::run(id, &args(""), false);
    }
    if id.contains('!') {
        // Asked for by us, even an app from the Store gets our rights. The desktop can only pass the files as arguments.
        if crate::wins::raised() {
            return crate::util::run(&format!("shell:AppsFolder\\{id}"), &args(""), false);
        }
        // It says yes to the usual way, but may open without the picture.
        if id.starts_with("Microsoft.ScreenSketch_") && files.iter().all(|f| open_with(f, "screensketch")) {
            return true;
        }
        return packaged(id, files, &args("")).is_ok();
    }
    let (target, own) = behind(id);
    if target.contains(":\\") {
        return crate::util::run(&target, &args(&own), false);
    }
    !exe.is_empty() && crate::util::run(exe, &args(""), false)
}
/// Apps from the Store get files from Windows, if they have said that they open such ones. The others may still
/// look at their arguments.
fn packaged(id: &str, files: &[String], args: &str) -> Result<()> {
    unsafe {
        let m: IApplicationActivationManager = CoCreateInstance(&ApplicationActivationManager, None, CLSCTX_ALL)?;
        let id = HSTRING::from(id);
        let open = || -> Result<u32> {
            let ids: Vec<_> = files.iter().map(|f| ILCreateFromPathW(&HSTRING::from(f))).filter(|p| !p.is_null()).collect();
            let all = SHCreateShellItemArrayFromIDLists(&ids.iter().map(|p| *p as *const _).collect::<Vec<_>>());
            ids.iter().for_each(|p| ILFree(Some(*p)));
            m.ActivateForFile(&id, &all?, w!("open"))
        };
        open().or_else(|_| m.ActivateApplication(&id, &HSTRING::from(args), AO_NONE)).map(|_| ())
    }
}

/// Programs and shortcuts, which somebody who drags them to the bar wants to have there.
pub fn starts_something(file: &str) -> bool {
    Path::new(file).extension().is_some_and(|e| ["exe", "lnk", "url", "appref-ms"].iter().any(|x| e.eq_ignore_ascii_case(x)))
}
/// What is behind such a file. A program is its own shortcut.
pub fn shortcut(file: &str) -> Shortcut {
    let program = file.to_lowercase().ends_with(".exe").then(|| file.to_string());
    let read = || shortcut_of(&item(file).ok()?.cast().ok()?);
    program.map(|p| Shortcut { id: p.clone(), program: p, file: file.into() }).or_else(|| game_link(file)).or_else(read).unwrap_or_else(|| Shortcut { file: file.into(), ..Default::default() })
}

const TASKBAND: &str = r"Software\Microsoft\Windows\CurrentVersion\Explorer\Taskband";
/// What is pinned to the Windows taskbar, in its order.
pub fn taskbar_pins() -> Vec<Shortcut> {
    let blob = reg_bytes(HKEY_CURRENT_USER, TASKBAND, "Favorites").unwrap_or_default();
    let mut out: Vec<Shortcut> = vec![];
    let mut at = 0;
    // Records of: one byte, a length, an item id list. 0xFF ends them.
    while at + 5 <= blob.len() && blob[at] != 0xFF {
        let n = u32::from_le_bytes(blob[at + 1..at + 5].try_into().unwrap()) as usize;
        let Some(list) = blob.get(at + 5..at + 5 + n) else { break };
        if let Some(p) = pin(list) {
            if !out.iter().any(|o| o.id == p.id) {
                out.push(p);
            }
        }
        at += 5 + n;
    }
    out
}
fn pin(list: &[u8]) -> Option<Shortcut> {
    use windows::Win32::UI::Shell::Common::ITEMIDLIST;
    // Check the chain of lengths before letting the shell walk it.
    let mut at = 0;
    loop {
        let n = u16::from_le_bytes(list.get(at..at + 2)?.try_into().ok()?) as usize;
        if n == 0 {
            break;
        }
        if n < 2 {
            return None;
        }
        at += n;
    }
    shortcut_of(&unsafe { SHCreateItemFromIDList(list.as_ptr() as *const ITEMIDLIST) }.ok()?)
}
fn shortcut_of(i: &IShellItem2) -> Option<Shortcut> {
    let target = prop(i, &PKEY_Link_TargetParsingPath);
    let mut id = prop(i, &PKEY_AppUserModel_ID);
    if id.is_empty() {
        id = target.clone();
    }
    let file = unsafe { i.GetDisplayName(SIGDN_FILESYSPATH) }.map(take).unwrap_or_default();
    if id.is_empty() {
        id = file.clone();
    }
    let plain = prop(i, &PKEY_Link_Arguments).is_empty();
    (!id.is_empty()).then_some(Shortcut { id, program: if plain { target } else { String::new() }, file })
}

/// What is pinned in the Start menu of Windows 11, through the command Windows itself has for writing that down.
/// Takes a second or two.
pub fn start_pins() -> Option<Vec<Shortcut>> {
    use smooth_core::start::{exported, Exported};
    let pins = exported(&start_layout()?)?;
    let found = pins.into_iter().filter_map(|p| match p {
        Exported::App(id) => item(&id).ok().map(|_| Shortcut { id, ..Default::default() }),
        Exported::Link(file) => {
            let mut b = vec![0u16; 32_768];
            unsafe { ExpandEnvironmentStringsW(&HSTRING::from(file), Some(&mut b)) };
            let file = crate::util::text(&b);
            game_link(&file).or_else(|| shortcut_of(&item(&file).ok()?.cast().ok()?))
        }
    });
    Some(found.collect())
}
/// A game is known by its link.
fn game_link(file: &str) -> Option<Shortcut> {
    let text = file.to_lowercase().ends_with(".url").then(|| crate::util::read(file))??;
    Some(Shortcut { id: game(&text)?.into(), ..Default::default() })
}
fn game(shortcut: &str) -> Option<&str> {
    shortcut.lines().find_map(|l| l.strip_prefix("URL=")).map(str::trim).filter(|u| u.starts_with(STEAM))
}
fn start_layout() -> Option<String> {
    use std::os::windows::process::CommandExt;
    use std::process::{Command, Stdio};
    let path = std::env::temp_dir().join(format!("smooth-{}-start.json", std::process::id()));
    let mut c = Command::new(crate::util::system(r"WindowsPowerShell\v1.0\powershell.exe"));
    // The path is not a part of the command, so nothing in it can be taken for one.
    c.args(["-NoLogo", "-NoProfile", "-NonInteractive", "-Command", "Export-StartLayout -Path $env:SMOOTH_LAYOUT"]).env("SMOOTH_LAYOUT", &path);
    let c = c.creation_flags(windows::Win32::System::Threading::CREATE_NO_WINDOW.0).stdin(Stdio::null()).stdout(Stdio::null()).stderr(Stdio::null());
    let mut p = c.spawn().ok()?;
    for _ in 0..200 {
        if !matches!(p.try_wait(), Ok(None)) {
            break;
        }
        std::thread::sleep(std::time::Duration::from_millis(100));
    }
    // It has long ended, or it never will.
    let _ = p.kill();
    let _ = p.wait();
    let json = crate::util::read(&path);
    let _ = std::fs::remove_file(path);
    json
}

/// Where Windows keeps a shortcut to each document that was opened.
fn recent_dir() -> Option<PathBuf> {
    Some(PathBuf::from(std::env::var_os("APPDATA")?).join(r"Microsoft\Windows\Recent"))
}
fn recent_links(dir: &Path) -> impl Iterator<Item = PathBuf> {
    std::fs::read_dir(dir).into_iter().flatten().flatten().map(|f| f.path()).filter(|f| f.extension().is_some_and(|e| e == "lnk"))
}
/// Take a document off that list, as Windows does it: the shortcuts to it go, never the document.
pub fn forget_recent(path: &str) {
    if let Some(dir) = recent_dir() {
        forget(&dir, path);
    }
}
fn forget(dir: &Path, path: &str) {
    for f in recent_links(dir).filter(|f| link_target(&f.to_string_lossy()).is_some_and(|t| t.eq_ignore_ascii_case(path))) {
        let _ = std::fs::remove_file(f);
    }
}
/// Recently used documents, newest first: name and full path.
pub fn recent(max: usize) -> Vec<(String, String)> {
    let Some(dir) = recent_dir() else { return vec![] };
    let mut v: Vec<_> = recent_links(&dir).filter_map(|f| Some((f.metadata().ok()?.modified().ok()?, f))).collect();
    v.sort_by_key(|x| std::cmp::Reverse(x.0));
    let mut out: Vec<(String, String)> = vec![];
    for (_, p) in v.into_iter().take(max * 4) {
        if let Some(t) = link_target(&p.to_string_lossy()) {
            let path = Path::new(&t);
            // Do not wake a sleeping network share just to list it.
            if !t.starts_with("\\\\") && path.is_file() && !out.iter().any(|o| o.1 == t) {
                out.push((path.file_name().unwrap_or_default().to_string_lossy().into_owned(), t));
            }
        }
        if out.len() == max {
            break;
        }
    }
    out
}
fn link_target(lnk: &str) -> Option<String> {
    unsafe {
        let i: IShellItem2 = SHCreateItemFromParsingName(&HSTRING::from(lnk), None).ok()?;
        Some(prop(&i, &PKEY_Link_TargetParsingPath)).filter(|t| !t.is_empty())
    }
}

/// Put a shortcut to a program in a folder.
pub fn write_link(at: &Path, exe: &str, args: &str, about: &str) -> Result<()> {
    unsafe {
        let l: IShellLinkW = CoCreateInstance(&ShellLink, None, CLSCTX_INPROC_SERVER)?;
        l.SetPath(&HSTRING::from(exe))?;
        l.SetArguments(&HSTRING::from(args))?;
        l.SetDescription(&HSTRING::from(about))?;
        l.cast::<IPersistFile>()?.Save(&HSTRING::from(at.as_os_str()), true)
    }
}

enum Source {
    Dir(HANDLE),
    /// Files come and go there all day, so only the shortcuts among them are news.
    Desktop(HANDLE, PathBuf, Vec<PathBuf>),
    Reg(HKEY, HANDLE),
}
impl Source {
    fn dir(path: &Path, subtree: bool) -> Option<Source> {
        Source::changes(path, subtree).map(Source::Dir)
    }
    fn desktop(path: PathBuf) -> Option<Source> {
        let h = Source::changes(&path, false)?;
        let there = shortcuts(&path);
        Some(Source::Desktop(h, path, there))
    }
    fn changes(path: &Path, subtree: bool) -> Option<HANDLE> {
        let h = unsafe { FindFirstChangeNotificationW(&HSTRING::from(path.as_os_str()), subtree, FILE_NOTIFY_CHANGE_FILE_NAME | FILE_NOTIFY_CHANGE_DIR_NAME) }.ok()?;
        (!h.is_invalid()).then_some(h)
    }
    fn reg(root: HKEY, path: &str) -> Option<Source> {
        unsafe {
            let mut key = HKEY::default();
            RegOpenKeyExW(root, &HSTRING::from(path), None, KEY_NOTIFY | KEY_READ, &mut key).ok().ok()?;
            let Ok(event) = CreateEventW(None, false, false, None) else {
                let _ = RegCloseKey(key);
                return None;
            };
            let s = Source::Reg(key, event);
            s.arm().then_some(s)
        }
    }
    fn handle(&self) -> HANDLE {
        match self {
            Source::Dir(h) | Source::Desktop(h, ..) | Source::Reg(_, h) => *h,
        }
    }
    /// Has something happened that matters?
    fn news(&mut self) -> bool {
        let Source::Desktop(_, path, was) = self else { return true };
        let now = shortcuts(path);
        std::mem::replace(was, now) != *was
    }
    fn arm(&self) -> bool {
        unsafe {
            match self {
                Source::Dir(h) | Source::Desktop(h, ..) => FindNextChangeNotification(*h).is_ok(),
                Source::Reg(key, event) => RegNotifyChangeKeyValue(*key, false, REG_NOTIFY_CHANGE_NAME | REG_NOTIFY_CHANGE_LAST_SET, Some(*event), true).is_ok(),
            }
        }
    }
}
impl Drop for Source {
    fn drop(&mut self) {
        unsafe {
            match self {
                Source::Dir(h) | Source::Desktop(h, ..) => {
                    let _ = FindCloseChangeNotification(*h);
                }
                Source::Reg(key, event) => {
                    // Cancel any pending notification on the key before closing its event handle.
                    let _ = RegCloseKey(*key);
                    let _ = CloseHandle(*event);
                }
            }
        }
    }
}

pub(crate) fn known_dir(id: &GUID) -> Option<PathBuf> {
    unsafe { SHGetKnownFolderPath(id, KF_FLAG_DEFAULT, None).ok().map(take).filter(|p| !p.is_empty()).map(PathBuf::from) }
}
fn steam_dirs() -> Vec<PathBuf> {
    steam_libs().into_iter().map(|l| l.join("steamapps")).filter(|d| d.is_dir()).take(8).collect()
}

fn wait_loop(mut sources: Vec<Source>, stop: Option<HANDLE>, post: Post<()>) {
    while !sources.is_empty() {
        let mut handles: Vec<HANDLE> = sources.iter().map(Source::handle).collect();
        if let Some(s) = stop {
            handles.push(s);
        }
        let r = unsafe { WaitForMultipleObjects(&handles, false, INFINITE) };
        let i = r.0.wrapping_sub(WAIT_OBJECT_0.0) as usize;
        if i >= sources.len() {
            break;
        }
        let (goes_on, news) = (sources[i].arm(), sources[i].news());
        if !goes_on {
            sources.remove(i);
        }
        if news {
            post(());
        }
    }
}

/// Reports whenever apps are installed, removed or pinned to the taskbar; sleeps in between.
pub fn watch(post: Post<()>) {
    crate::util::thread("apps-watch", move || {
        let mut sources = vec![];
        for id in [&FOLDERID_StartMenu, &FOLDERID_CommonStartMenu] {
            if let Some(dir) = known_dir(id) {
                sources.extend(Source::dir(&dir, true));
            }
        }
        for dir in steam_dirs() {
            sources.extend(Source::dir(&dir, false));
        }
        sources.extend(desktops().filter_map(Source::desktop));
        const PACKAGES: &str = r"Software\Classes\Local Settings\Software\Microsoft\Windows\CurrentVersion\AppModel\Repository\Packages";
        for (root, path) in [(HKEY_CURRENT_USER, PACKAGES), (HKEY_CURRENT_USER, TASKBAND)].into_iter().chain(LISTS) {
            sources.extend(Source::reg(root, path));
        }
        wait_loop(sources, None, post);
    });
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn reads_the_number_of_a_class() {
        let g = GUID::from_u128(0x849d5497_0c74_4be8_a4e0_6f1b2a4f2c11);
        assert_eq!(class("849D5497-0c74-4be8-a4e0-6f1b2a4f2c11"), Some(g));
        assert_eq!(class("{849d5497-0c74-4be8-a4e0-6f1b2a4f2c11} "), Some(g));
        for s in ["", "{}", "849d5497", "849d5497-0c74-4be8-a4e0-6f1b2a4f2c1x"] {
            assert_eq!(class(s), None, "{s}");
        }
        assert_eq!(listener(""), None);
        assert_eq!(listener("Smooth.No.Such.App"), None);
    }
    #[test]
    fn a_shortcut_with_arguments_does_not_own_the_program() {
        let a = |n: &str, t: &str| App { id: n.into(), name: n.into(), target: t.into(), ..Default::default() };
        let cmd = format!("{}\\system32\\cmd.exe", std::env::var("SystemRoot").unwrap());
        let v = own_targets(vec![(a("Build prompt", &cmd), true), (a("Mail", r"C:\B\brave.exe"), true), (a("Brave", r"C:\B\brave.exe"), false), (a("Discord", r"C:\D\Update.exe"), true)]);
        assert_eq!(v.iter().map(|a| a.target.is_empty()).collect::<Vec<_>>(), [true, true, false, false]);
        assert!(v.iter().all(|a| !a.shared));
    }
    #[test]
    fn apps_that_differ_only_in_their_arguments_share_a_program() {
        let a = |n: &str, t: &str| App { id: n.into(), name: n.into(), target: t.into(), ..Default::default() };
        let launcher = r"C:\O\Launcher.exe";
        let v = own_targets(vec![
            (a("Meta", launcher), true),
            (a("Guide", &launcher.to_uppercase()), true),
            (a("Discord", r"C:\D\Update.exe"), true),
            (a("Discord", r"C:\D\Update.exe"), true),
            (a("Notes", r"C:\N\notes.exe"), false),
            (a("Notes 2", r"C:\N\notes.exe"), false),
            (a("Package!App", ""), false),
        ]);
        assert_eq!(v.iter().map(|a| a.shared).collect::<Vec<_>>(), [true, true, false, false, false, false, false]);
        assert_eq!(v[0].target, launcher, "it can still be shown in its folder");
    }
    #[test]
    fn the_desktop_adds_only_what_is_new() {
        let a = |n: &str, t: &str, args| (App { id: n.into(), name: n.into(), target: t.into(), ..Default::default() }, args);
        let known = [a("Launcher", r"D:\L\Launcher.exe", false), a("Mail", "", false)];
        let found = vec![
            a("Play the game", r"D:\G\Game.exe", false),
            a("Start it", r"d:\l\launcher.exe", false),
            a("mail", r"C:\M\m.exe", false),
            a("Another profile", r"D:\L\Launcher.exe", true),
            a("The game again", r"D:\G\Game.exe", false),
            a("A link", "", false),
        ];
        let names: Vec<_> = new_ones(&known, found).into_iter().map(|a| a.0.name).collect();
        assert_eq!(names, ["Play the game", "Another profile", "A link"]);
    }
    #[test]
    fn shortcuts_of_known_apps_are_not_read() {
        let known = ["Mail", "Żagle 2.0"].map(|n| (App { name: n.into(), ..Default::default() }, false));
        let files = ["mail.lnk", "Mail 2.lnk", "ŻAGLE 2.0.LNK", "Żagle.lnk", "MAIL.url", "Game.url"].map(|f| Path::new(r"C:\Users\a\Desktop").join(f));
        let left = unknown(files.to_vec(), &known);
        assert_eq!(left, [&files[1], &files[3], &files[5]].map(PathBuf::clone));
    }
    #[test]
    fn only_links_of_launchers_are_games() {
        assert!(starts_a_game("[InternetShortcut]\r\nIconIndex=0\r\nURL=com.epicgames.launcher://apps/x?action=launch\r\n"));
        for other in ["https://example.com", "HTTP://example.com", "file:///C:/a.exe", "steam://rungameid/1", "://x", r"C:\a.exe", ""] {
            assert!(!starts_a_game(&format!("[InternetShortcut]\nURL={other}")), "{other}");
        }
        assert!(!starts_a_game("BASEURL=game://x"));
    }
    #[test]
    fn other_files_on_the_desktop_are_no_news() {
        let dir = std::env::temp_dir().join(format!("smooth-desktop-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let mut s = Source::desktop(dir.clone()).unwrap();
        std::fs::write(dir.join("a.png"), "").unwrap();
        assert!(!s.news());
        std::fs::write(dir.join("Game.LNK"), "").unwrap();
        assert!(s.news() && !s.news());
        drop(s);
        std::fs::remove_dir_all(&dir).unwrap();
    }
    #[test]
    fn unplated_ink_that_reads_on_light_is_told_from_a_white_mark() {
        let grey = [120u8, 120, 120, 255];
        let blue = [200, 120, 20, 255];
        let gear = Pixels { w: 2, h: 2, bgra: [grey, blue, grey, blue].concat() };
        assert!(unplated_reads_on_light(&gear), "a grey and blue gear contrasts with white");
        let white = Pixels { w: 2, h: 2, bgra: vec![255; 16] };
        assert!(!unplated_reads_on_light(&white), "a white mark would vanish on a light bar");
        let empty = Pixels { w: 1, h: 1, bgra: vec![0; 4] };
        assert!(unplated_reads_on_light(&empty), "no ink is not a reason to refuse");
    }
    #[test]
    fn the_picture_without_a_plate() {
        let names = [
            "Logo.scale-200.png",
            "Logo.targetsize-48.png",
            "Logo.targetsize-16_altform-unplated.png",
            "Logo.targetsize-32_altform-unplated.png",
            "logo.targetsize-256_altform-unplated.png",
            "Logo.targetsize-64_altform-unplated_contrast-black.png",
            "Logo.targetsize-48_altform-lightunplated.png",
            "LogoBig.targetsize-64_altform-unplated.png",
        ];
        let best = |px, light| unplated(names.into_iter(), "Logo", px, light);
        assert_eq!(best(24, false), Some(names[3]));
        assert_eq!(best(64, false), Some(names[4]));
        assert_eq!(best(64, true), Some(names[6]));
        assert_eq!(unplated(names[..5].iter().copied(), "Logo", 64, true), None, "white on white would not be seen");
        assert_eq!(unplated(names[..4].iter().copied(), "Logo", 64, false), Some(names[3]));
        assert_eq!(unplated(names[..3].iter().copied(), "Logo", 64, false), None);
        let scaled = ["logo.scale-100_altform-unplated.png", "logo.scale-200_altform-unplated.png", "logo.scale-400_altform-unplated.png"];
        assert_eq!(unplated(scaled.into_iter(), "Logo", 64, false), Some(scaled[1]));
    }
    #[test]
    fn explorer_is_there_also_when_windows_does_not_list_it() {
        let v = with_explorer(with_explorer(vec![App::default()]));
        assert!(v.len() == 2 && v[1].id == EXPLORER && Path::new(&v[1].target).is_file());
        assert!(with_explorer(vec![]).is_empty());
        let listed = App { id: EXPLORER.to_lowercase(), ..Default::default() };
        assert_eq!(with_explorer(vec![listed.clone()]), [listed]);
    }
    #[test]
    fn programs_with_and_without_an_icon() {
        let _ = unsafe { CoInitializeEx(None, COINIT_APARTMENTTHREADED) };
        assert!(has_icon(&format!("{}\\explorer.exe", std::env::var("SystemRoot").unwrap())));
        assert!(!has_icon(&std::env::current_exe().unwrap().to_string_lossy()), "tests are built without one");
        assert!(has_icon(r"{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\cmd.exe"), "how the Start menu calls it");
    }
    #[test]
    fn a_shortcut_can_borrow_the_icon_of_its_target() {
        let _ = unsafe { CoInitializeEx(None, COINIT_APARTMENTTHREADED) };
        let path = std::env::temp_dir().join(format!("smooth-target-icon-{}.lnk", std::process::id()));
        write_link(&path, &crate::util::explorer(), "", "").unwrap();
        let link = item(&path.to_string_lossy()).unwrap();
        let picture = target_icon(&link, 48);
        let _ = std::fs::remove_file(path);
        assert!(picture.is_some());
    }
    #[test]
    fn a_shortcut_of_a_program_without_an_icon_has_none_either() {
        let _ = unsafe { CoInitializeEx(None, COINIT_APARTMENTTHREADED) };
        let windows = std::env::var("SystemRoot").unwrap();
        let dir = std::env::temp_dir().join(format!("smooth-link-icons-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        let exe = std::env::current_exe().unwrap();
        let bare = dir.join("bare.lnk");
        write_link(&bare, &exe.to_string_lossy(), "", "").unwrap();
        let custom = dir.join("custom.lnk");
        write_link(&custom, &exe.to_string_lossy(), "", "").unwrap();
        unsafe {
            let l: IShellLinkW = CoCreateInstance(&ShellLink, None, CLSCTX_INPROC_SERVER).unwrap();
            l.SetPath(&HSTRING::from(exe.as_os_str())).unwrap();
            l.SetIconLocation(&HSTRING::from(format!(r"{windows}\explorer.exe")), 0).unwrap();
            l.cast::<IPersistFile>().unwrap().Save(&HSTRING::from(custom.as_os_str()), true).unwrap();
        }
        assert!(!has_icon(&bare.to_string_lossy()), "the program and its shortcut icon have none");
        assert!(has_icon(&custom.to_string_lossy()), "the shortcut names an icon of its own");
        assert!(has_icon(&format!(r"{windows}\explorer.exe")));
        let _ = std::fs::remove_dir_all(&dir);
    }
    #[test]
    fn icons_from_other_computers_are_left_alone() {
        assert!(on_a_drive(r"C:\Games\x.exe") && on_a_drive("file:///D:/Games/x.ico"));
        for p in [r"\\server\x.ico", "//server/x.ico", r"\\?\UNC\server\x.ico", "file://server/x.ico", "file:////server/x.ico", "file:///%5C%5Cserver/x.ico", "https://a.b/x.ico", ""] {
            assert!(!on_a_drive(p), "{p}");
        }
    }
    #[test]
    fn a_shortcut_to_an_address_has_the_icon_it_names() {
        let _ = unsafe { CoInitializeEx(None, COINIT_MULTITHREADED) };
        let windows = std::env::var("SystemRoot").unwrap();
        let (file, program) = (std::env::temp_dir().join(format!("smooth-address-{}.url", std::process::id())), format!(r"{windows}\explorer.exe"));
        std::fs::write(&file, format!("[InternetShortcut]\r\nURL=com.epicgames.launcher://apps/x?action=launch\r\nIconIndex=0\r\nIconFile={program}\r\n")).unwrap();
        let (is, should) = (icon(&file.to_string_lossy(), 64, false), icon(&program, 64, false));
        std::fs::remove_file(&file).unwrap();
        let (is, should) = (is.unwrap(), should.unwrap());
        assert!((is.w, is.h) == (should.w, should.h) && is.bgra == should.bgra);
    }
    #[test]
    fn a_document_is_forgotten_but_not_deleted() {
        let dir = std::env::temp_dir().join(format!("smooth-recent-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let file = |n: &str| {
            let p = dir.join(n);
            std::fs::write(&p, n).unwrap();
            p.to_string_lossy().into_owned()
        };
        let (plan, other, d) = (file("Plan.txt"), file("Plan.txt.bak"), dir.clone());
        let (done, wait) = std::sync::mpsc::channel();
        crate::util::thread("forget", move || {
            for (link, to) in [("Plan.lnk", &plan), ("Plan (2).lnk", &plan), ("Other.lnk", &other)] {
                write_link(&d.join(link), to, "", "").unwrap();
            }
            // As Windows writes it down: the temporary folder may have a short name here.
            let t = link_target(&d.join("Plan.lnk").to_string_lossy()).unwrap();
            forget(&d, &t.to_uppercase());
            done.send(()).unwrap();
        });
        let done = wait.recv_timeout(std::time::Duration::from_secs(20));
        let mut left: Vec<_> = std::fs::read_dir(&dir).unwrap().flatten().map(|f| f.file_name().into_string().unwrap()).collect();
        left.sort();
        let _ = std::fs::remove_dir_all(&dir);
        assert_eq!(done, Ok(()));
        assert_eq!(left, ["Other.lnk", "Plan.txt", "Plan.txt.bak"]);
    }
    #[test]
    fn dir_watcher_hears_added_and_removed_shortcuts() {
        use std::sync::mpsc::channel;
        use std::time::Duration;
        use windows::Win32::System::Threading::SetEvent;
        let dir = std::env::temp_dir().join(format!("smooth-apps-watch-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        let stop = unsafe { CreateEventW(None, true, false, None) }.unwrap();
        let stop_raw = stop.0 as isize;
        let (tx, rx) = channel();
        let (ready_tx, ready_rx) = channel();
        let watch_dir = dir.clone();
        let handle = std::thread::spawn(move || {
            let src = Source::dir(&watch_dir, true).unwrap();
            let _ = ready_tx.send(());
            wait_loop(
                vec![src],
                Some(HANDLE(stop_raw as _)),
                std::sync::Arc::new(move |()| {
                    let _ = tx.send(());
                }),
            );
        });
        ready_rx.recv_timeout(Duration::from_secs(2)).unwrap();
        let file = dir.join("demo.lnk");
        std::fs::write(&file, b"x").unwrap();
        assert!(rx.recv_timeout(Duration::from_secs(2)).is_ok(), "adding a shortcut notifies");
        while rx.try_recv().is_ok() {}
        std::fs::remove_file(&file).unwrap();
        assert!(rx.recv_timeout(Duration::from_secs(2)).is_ok(), "removing a shortcut notifies");
        unsafe {
            let _ = SetEvent(stop);
        }
        handle.join().unwrap();
        unsafe {
            let _ = CloseHandle(stop);
        }
        let _ = std::fs::remove_dir_all(&dir);
    }
    #[test]
    fn a_shortcut_keeps_its_arguments() {
        let _ = unsafe { CoInitializeEx(None, COINIT_APARTMENTTHREADED) };
        let windows = std::env::var("SystemRoot").unwrap();
        let at = std::env::temp_dir().join(format!("smooth-arguments-{}.lnk", std::process::id()));
        write_link(&at, &format!(r"{windows}\System32\cmd.exe"), r#"/k dir "%SystemRoot%\Fonts""#, "").unwrap();
        let (target, args) = behind(&at.to_string_lossy());
        let _ = std::fs::remove_file(&at);
        assert_eq!(target.to_lowercase(), format!(r"{windows}\System32\cmd.exe").to_lowercase());
        assert_eq!(args, format!(r#"/k dir "{windows}\Fonts""#));
    }
}
