//! What programs offer in the menu of their button on the taskbar: recent folders, sites, things to do.

#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Jump {
    pub label: String,
    /// Empty for a file that the program itself opens.
    pub exe: String,
    pub args: String,
}
/// Without a title these are the tasks of the program, which stay the same.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Group {
    pub title: String,
    pub jumps: Vec<Jump>,
}

/// Windows names the file of a program after the CRC-64 of its id in capitals.
pub fn file_name(id: &str) -> String {
    let mut c = u64::MAX;
    for b in id.to_uppercase().encode_utf16().flat_map(u16::to_le_bytes) {
        c ^= b as u64;
        for _ in 0..8 {
            c = if c & 1 == 1 { c >> 1 ^ 0x92C6_4265_D321_39A4 } else { c >> 1 };
        }
    }
    format!("{c:x}.customDestinations-ms")
}

/// Does the program list anything recent itself? Many only have tasks and leave the files to Windows.
pub fn has_recent(groups: &[Group]) -> bool {
    groups.iter().any(|g| !g.title.is_empty() && g.jumps.iter().any(|j| !j.label.is_empty()))
}
/// Files as lines of a menu, by their names. Where two have the same one, the folder tells them apart.
pub fn documents(files: Vec<String>) -> Vec<Jump> {
    let names: Vec<_> = files.iter().map(|f| f.rsplit('\\').next().unwrap_or_default().to_string()).collect();
    let twice = |n: &str| names.iter().filter(|x| x.eq_ignore_ascii_case(n)).count() > 1;
    let label = |n: &str, f: &str| if twice(n) { format!("{n} — {}", f[..f.len() - n.len()].trim_end_matches('\\')) } else { n.to_string() };
    files.iter().zip(&names).map(|(f, n)| Jump { label: label(n, f), exe: String::new(), args: f.clone() }).collect()
}

/// What fits in a menu: the program's own order, no more than `most` in all, without `known`, which the menu has already.
/// Its tasks are few, so they come before a long list of files takes all the room.
pub fn fit(groups: &[Group], most: usize, known: &[&str]) -> Vec<Group> {
    let mut left = most;
    let mut take = |g: &Group| {
        let fresh = g.jumps.iter().filter(|j| !j.label.is_empty() && !(g.title.is_empty() && known.iter().any(|k| k.to_lowercase() == j.label.to_lowercase())));
        let jumps: Vec<_> = fresh.take(left).cloned().collect();
        left -= jumps.len();
        Group { title: g.title.clone(), jumps }
    };
    let tasks: Vec<_> = groups.iter().map(|g| g.title.is_empty().then(|| take(g))).collect();
    let mut out: Vec<Group> = groups.iter().zip(tasks).map(|(g, t)| t.unwrap_or_else(|| take(g))).collect();
    out.retain(|g| !g.jumps.is_empty());
    out
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn files_are_named_like_windows_does() {
        assert_eq!(file_name("Microsoft.VisualStudioCode"), "1ced32d74a95c7bc.customDestinations-ms");
        assert_eq!(file_name("chrome"), "5d696d521de238c3.customDestinations-ms");
    }
    #[test]
    fn a_menu_takes_what_fits() {
        let g = |title: &str, labels: &[&str]| Group { title: title.into(), jumps: labels.iter().map(|l| Jump { label: l.to_string(), ..Default::default() }).collect() };
        let all = [g("", &["New Window", "Agents"]), g("Recent", &["a", "", "New window", "b", "c"]), g("More", &["d"])];
        assert_eq!(fit(&all, 4, &["New window"]), [g("", &["Agents"]), g("Recent", &["a", "New window", "b"])]);
        assert_eq!(fit(&all, 0, &[]), []);
        assert_eq!(fit(&[all[1].clone(), all[0].clone()], 3, &[]), [g("Recent", &["a"]), all[0].clone()]);
        assert!(has_recent(&all) && !has_recent(&[all[0].clone(), g("Recent", &[""])]));
    }
    #[test]
    fn files_with_the_same_name_say_where_they_are() {
        let files = [r"D:\My work\画板.slnx", r"C:\One\Demo.sln", r"C:\Two\DEMO.sln"].map(String::from);
        let all = documents(files.to_vec());
        assert_eq!(all.iter().map(|j| j.label.as_str()).collect::<Vec<_>>(), ["画板.slnx", r"Demo.sln — C:\One", r"DEMO.sln — C:\Two"]);
        assert!(all.iter().zip(&files).all(|(j, f)| j.exe.is_empty() && j.args == *f));
    }
}
