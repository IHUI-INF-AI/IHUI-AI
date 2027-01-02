//! How an app is taken off the computer. Windows keeps a list of uninstallers and a list of apps, and
//! nothing that ties them together. A wrong guess removes the wrong program, so in doubt there is none.
use crate::search::fold;

/// One line of the list behind "Installed apps".
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Entry {
    /// Its place in the registry, to see later whether it is still there.
    pub key: String,
    pub name: String,
    /// The folder it was installed to, if it says so.
    pub place: String,
    pub icon: String,
    pub command: String,
}

#[derive(Clone, Debug, Default, PartialEq)]
pub enum Remove {
    /// A part of Windows, or not a program at all.
    #[default]
    No,
    /// The full name of a package.
    Package(String),
    /// The number Steam knows a game by.
    Steam(String),
    /// Its own uninstaller.
    Entry(Entry),
    /// It has none that is known for sure. The list of Windows has to do.
    List,
}

fn path(s: &str) -> String {
    s.trim().trim_matches('"').replace('/', "\\").trim_end_matches('\\').to_lowercase()
}
/// `C:\Apps\Mail\mail.exe,0` → the path without the number of the icon.
fn icon(s: &str) -> String {
    match s.rsplit_once(',') {
        Some((p, n)) if n.trim().parse::<i32>().is_ok() => path(p),
        _ => path(s),
    }
}
fn inside(file: &str, folder: &str) -> bool {
    file.strip_prefix(folder).is_some_and(|r| r.starts_with('\\'))
}
/// A folder many programs share says nothing about one of them.
fn shared(folder: &str) -> bool {
    let all = ["program files", "program files (x86)", "programs", "programdata", "common files", "windows", "users", "appdata", "local", "roaming", "games", "package cache"];
    let v: Vec<&str> = folder.split('\\').collect();
    v.len() < 2 || v.len() == 3 && v[1] == "users" || all.contains(v.last().unwrap()) || v[1] == "windows"
}
/// "Version" in our languages, without accents and in small letters.
const VERSION: [&str; 30] = [
    "version",
    "versione",
    "versao",
    "verze",
    "verzio",
    "wersja",
    "версия",
    "surum",
    "版本",
    "バージョン",
    "버전",
    "versi",
    "versio",
    "versie",
    "versija",
    "versioon",
    "versiune",
    "versjon",
    "verzia",
    "verzija",
    "razlicica",
    "εκδοση",
    "нұсқа",
    "версія",
    "الاصدار",
    "اصدار",
    "نسخه",
    "संस्करण",
    "ভার্সন",
    "เวอร์ชัน",
];
/// The name without what changes from version to version: `7-Zip 24.08 (x64)` → `7-zip`.
fn plain(name: &str) -> String {
    let (mut s, mut depth) = (String::new(), 0);
    for c in name.chars() {
        match c {
            '(' => depth += 1,
            ')' if depth > 0 => depth -= 1,
            c if depth == 0 => s.extend(fold(c).to_lowercase()),
            _ => {}
        }
    }
    let extra = |w: &&str| {
        let v = w.trim_start_matches('v');
        let number = v.contains('.') && v.chars().all(|c| c.is_ascii_digit() || c == '.');
        !number && !["x64", "x86", "64-bit", "32-bit", "-"].contains(w) && !VERSION.contains(w)
    };
    let s = s.split_whitespace().filter(extra).collect::<Vec<_>>().join(" ");
    s.strip_prefix("microsoft ").map(String::from).unwrap_or(s)
}

/// All entries, prepared for being asked about many apps.
pub struct Entries(Vec<Known>);
struct Known {
    entry: Entry,
    name: String,
    place: String,
    icon: String,
    /// The folder of the uninstaller.
    home: String,
    /// Other programs live in its folder too, or everybody does.
    vague: bool,
}
impl Entries {
    pub fn new(list: Vec<Entry>) -> Entries {
        let known = |entry: Entry| {
            let tool = path(&split(&entry.command, |_| true).0);
            let home = tool.rsplit_once('\\').map_or("", |t| t.0).to_string();
            Known { name: plain(&entry.name), place: path(&entry.place), icon: icon(&entry.icon), home, vague: false, entry }
        };
        let mut v: Vec<Known> = list.into_iter().map(known).collect();
        for i in 0..v.len() {
            v[i].vague = shared(&v[i].place) || v.iter().any(|o| inside(&o.place, &v[i].place));
        }
        Entries(v)
    }
    /// The entry that belongs to an app. `file` is its program, or nothing if it only borrows somebody else's.
    pub fn find(&self, name: &str, file: &str) -> Option<&Entry> {
        let (file, name) = (path(file), plain(name));
        let score = |k: &Known| {
            let mut s = (!name.is_empty() && k.name == name) as usize * 1000;
            if file.is_empty() {
                return s;
            }
            if k.icon == file {
                s += 500;
            }
            // The deepest folder is the closest one.
            if !k.place.is_empty() {
                if !k.vague && inside(&file, &k.place) {
                    s += 200 + k.place.len().min(250);
                }
            } else if inside(&file, &k.home) && !shared(&k.home) {
                s += 200;
            }
            s
        };
        let mut best: Vec<(usize, &Entry)> = self.0.iter().map(|k| (score(k), &k.entry)).filter(|e| e.0 > 0).collect();
        best.sort_by_key(|e| std::cmp::Reverse(e.0));
        let first = *best.first()?;
        // All that fit equally well have to agree on what to start.
        best.iter().take_while(|e| e.0 == first.0).all(|e| e.1.command == first.1.command).then_some(first.1)
    }
}
/// What to ask about: the app, or what goes with it if that is known by another name.
pub fn title(app: &str, e: &Entry) -> String {
    if plain(app) == plain(&e.name) { app } else { e.name.trim() }.to_string()
}

/// A command line as a program and the rest. `exists` settles where an unquoted path with spaces ends.
pub fn split(line: &str, exists: impl Fn(&str) -> bool) -> (String, String) {
    let line = line.trim();
    let cut = |at: usize, skip: usize| (line[..at].trim_matches('"').to_string(), line[at + skip..].trim().to_string());
    if let Some(end) = line.strip_prefix('"').and_then(|r| r.find('"')) {
        return cut(end + 1, 1);
    }
    let ends = |p: &str| [".exe", ".cmd", ".bat", ".com"].iter().any(|x| p.to_lowercase().ends_with(x));
    let stops = || line.char_indices().filter(|c| c.1 == ' ').map(|c| c.0).chain([line.len()]);
    // Only what is a program by its name: `C:\Program` must never be tried.
    let whole = stops().find(|i| ends(&line[..*i]) && exists(&line[..*i])).or_else(|| stops().find(|i| ends(&line[..*i])));
    cut(whole.or(stops().next()).unwrap_or(0), 0)
}
/// Windows Installer writes down how to change a program. This is how to remove it.
pub fn msi(line: &str) -> String {
    let line = line.trim();
    let (program, args) = split(line, |_| true);
    let name = program.rsplit('\\').next().unwrap_or_default();
    if !["msiexec", "msiexec.exe"].iter().any(|n| name.eq_ignore_ascii_case(n)) {
        return line.to_string();
    }
    // `/I{…}`, `/i {…}` and `/I "{…}"` are all the same to it.
    let install = |i: &usize| {
        let product = args.get(*i..*i + 2).filter(|s| s.eq_ignore_ascii_case("/i")).map(|_| args[*i + 2..].trim_start_matches([' ', '"']));
        product.is_some_and(|p| p.starts_with('{')) && (*i == 0 || args[..*i].ends_with(' '))
    };
    match (0..args.len()).find(install) {
        Some(i) => format!("{}{}/X{}", &line[..line.len() - args.len()], &args[..i], &args[i + 2..]),
        None => line.to_string(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn e(name: &str, place: &str, icon: &str, command: &str) -> Entry {
        Entry { key: format!("{name}|{command}"), name: name.into(), place: place.into(), icon: icon.into(), command: command.into() }
    }
    fn found(l: &[Entry], name: &str, file: &str) -> Option<&'static str> {
        Entries::new(l.to_vec()).find(name, file).map(|e| &*e.name.clone().leak())
    }
    #[test]
    fn by_name_icon_and_place() {
        let l = [
            e("7-Zip 24.08 (x64)", "", r"C:\Program Files\7-Zip\7zFM.exe", r#""C:\Program Files\7-Zip\Uninstall.exe""#),
            e("Microsoft Visual Studio Code (User)", r"C:\Users\a\AppData\Local\Programs\Microsoft VS Code\", "", r#""C:\Users\a\AppData\Local\Programs\Microsoft VS Code\unins000.exe""#),
            e("Dock version 3.1", "", "", r"D:\Dock App\uninst.exe"),
            e("Mail", r"C:\Program Files\", "", r"C:\Program Files\Mail\un.exe"),
        ];
        assert_eq!(found(&l, "7-Zip File Manager", r"C:\Program Files\7-Zip\7zFM.exe"), Some("7-Zip 24.08 (x64)"));
        assert_eq!(found(&l, "7-Zip Help", r"C:\Program Files\7-Zip\7-zip.chm"), Some("7-Zip 24.08 (x64)"));
        assert_eq!(found(&l, "Visual Studio Code", r"c:\users\a\appdata\local\programs\microsoft vs code\Code.exe"), Some("Microsoft Visual Studio Code (User)"));
        assert_eq!(found(&l, "Dock", r"E:\elsewhere\dock.exe"), Some("Dock version 3.1"));
        assert_eq!(found(&l, "Dock Tool", r"D:\Dock App\tool.exe"), Some("Dock version 3.1"));
        assert_eq!(found(&[e("Microsoft Drive", "", "", r"C:\x\1.2\setup.exe /u")], "Drive", r"C:\x\drive.exe"), Some("Microsoft Drive"));
        // The folder of all programs says nothing about any of them.
        assert_eq!(found(&l, "Paint", r"C:\Program Files\Paint\paint.exe"), None);
        assert_eq!(found(&l, "Paint", ""), None);
    }
    #[test]
    fn the_word_version_in_every_language() {
        for l in crate::i18n::locales() {
            let word = l.text("Version");
            // It is two words in Vietnamese.
            assert!(word.contains(' ') || plain(&format!("Dock {word} 3.1")) == "dock", "{}: {word}", l.code);
        }
    }
    #[test]
    fn the_neighbour_is_left_alone() {
        let l = [
            e("Loop Hero", r"C:\Program Files (x86)\Steam\steamapps\common\Loop Hero", "", r#""C:\Program Files (x86)\Steam\steam.exe" steam://uninstall/1282730"#),
            e("Portal", r"C:\Program Files (x86)\Steam\steamapps\common\Portal", "", r#""C:\Program Files (x86)\Steam\steam.exe" steam://uninstall/400"#),
            // Says it lives where all the others do.
            e("Launcher", r"D:\Stuff", "", r"D:\Stuff\Launcher\un.exe"),
            e("Editor", r"D:\Stuff\Editor", "", r"D:\Stuff\Editor\un.exe"),
            e("Twin A", "", "", r"D:\Twins\un.exe /a"),
            e("Twin B", "", "", r"D:\Twins\un.exe /b"),
        ];
        assert_eq!(found(&l, "Steam", r"C:\Program Files (x86)\Steam\steam.exe"), None);
        assert_eq!(found(&l, "Portable", r"D:\Stuff\Portable\p.exe"), None);
        assert_eq!(found(&l, "Editor", r"D:\Stuff\Editor\e.exe"), Some("Editor"));
        assert_eq!(found(&l, "Twin", r"D:\Twins\twin.exe"), None);
        assert_eq!(found(&l, "Twin B", r"D:\Twins\b.exe"), Some("Twin B"));
        // Listed twice, the first of them does not outvote the other, whatever the order.
        let (a, b) = (e("Twin A", "", "", r"D:\Twins\un.exe /a"), e("Twin B", "", "", r"D:\Twins\un.exe /b"));
        for l in [[&a, &a, &b], [&a, &b, &a], [&b, &a, &a]] {
            assert_eq!(found(&l.map(Entry::clone), "Twin", r"D:\Twins\twin.exe"), None);
        }
        assert_eq!(found(&[a.clone(), a], "Twin", r"D:\Twins\twin.exe"), Some("Twin A"));
        // A part of a name is not the name, and a longer folder is another one.
        assert_eq!(found(&l, "Edit", r"D:\Stuff\Editor2\e.exe"), None);
    }
    #[test]
    fn a_web_app_is_not_its_browser() {
        let l = [
            e("Browser", r"C:\Program Files\B\Application", r"C:\Program Files\B\Application\b.exe,0", r#""C:\Program Files\B\Application\1.2\setup.exe" --uninstall"#),
            e("Notes", r"C:\Users\a\AppData\Local\B\Web", "", r#""C:\Program Files\B\Application\b.exe" --uninstall-app-id=x"#),
        ];
        // Borrowed programs come without a path.
        assert_eq!(found(&l, "Notes", ""), Some("Notes"));
        assert_eq!(found(&l, "Other notes", ""), None);
        assert_eq!(found(&l, "Browser", r"C:\Program Files\B\Application\b.exe"), Some("Browser"));
    }
    #[test]
    fn command_lines() {
        let real = |p: &str| p == r"C:\Program Files\My App\uninst.exe" || p == r"C:\Program";
        let s = |l: &str| split(l, real);
        let t = |a: &str, b: &str| (a.to_string(), b.to_string());
        assert_eq!(s(r#""C:\A b\u.exe"  /uninstall "x y""#), t(r"C:\A b\u.exe", r#"/uninstall "x y""#));
        assert_eq!(s(r"C:\Program Files\My App\uninst.exe -fC:\x.isu"), t(r"C:\Program Files\My App\uninst.exe", r"-fC:\x.isu"));
        assert_eq!(s(r"C:\Gone app\u.exe /S"), t(r"C:\Gone app\u.exe", "/S"));
        assert_eq!(s("MsiExec.exe /X{1}"), t("MsiExec.exe", "/X{1}"));
        assert_eq!(s("winget uninstall x"), t("winget", "uninstall x"));
        assert_eq!(s(""), t("", ""));
        assert_eq!(s("\""), t("", ""));
        assert_eq!(s("\"ż"), t("ż", ""));
        assert_eq!(msi("MsiExec.exe /I{AB}"), "MsiExec.exe /X{AB}");
        assert_eq!(msi("MsiExec.exe /X{AB}"), "MsiExec.exe /X{AB}");
        assert_eq!(msi(r"C:\a.exe /i{AB}"), r"C:\a.exe /i{AB}");
        assert_eq!(msi(r"C:\İ\MsiExec.exe /I{AB}"), r"C:\İ\MsiExec.exe /X{AB}");
        assert_eq!(msi(r"C:\İİ\MsiExec.exe /I{Я}"), r"C:\İİ\MsiExec.exe /X{Я}");
        assert_eq!(msi("MsiExec.exe /I {AB}"), "MsiExec.exe /X {AB}");
        assert_eq!(msi("msiexec /qb /i \"{AB}\" /norestart"), "msiexec /qb /X \"{AB}\" /norestart");
        assert_eq!(msi(r#""C:\Program Files\msiexec.exe" /I {AB}"#), r#""C:\Program Files\msiexec.exe" /X {AB}"#);
        for other in [r"C:\Tools\msiexec-helper.exe /I{AB}", r#"helper.exe "MsiExec.exe" /I{AB}"#, r"MsiExec.exe /L*v C:\Logs\/I{AB}.log", r"MsiExec.exe /i C:\setup.msi"] {
            assert_eq!(msi(other), other);
        }
    }
    #[test]
    fn the_question_names_what_goes() {
        assert_eq!(title("Dock", &e("Dock version 3.1", "", "", "")), "Dock");
        assert_eq!(title("7-Zip Help", &e("7-Zip 24.08", "", "", "")), "7-Zip 24.08");
    }
}
