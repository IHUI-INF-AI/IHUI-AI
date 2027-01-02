//! What was copied, newest first: texts, files, pictures, codes from messages.
use crate::color::Color;
use crate::i18n::tr;
use crate::search::plain;
use serde::{Deserialize, Serialize, Serializer};
use std::collections::HashSet;
use std::path::{Path, PathBuf};
use std::time::{Duration, Instant, SystemTime};

/// The clipboard can report the same capture more than once. Use the stash's
/// content identity, never a global cooldown that would swallow different shots.
#[derive(Default)]
pub struct ShotOffers {
    offered: Vec<(u64, Instant)>,
    last: Option<Instant>,
}

impl ShotOffers {
    pub fn accept(&mut self, id: u64, now: Instant) -> bool {
        // Two different captures can arrive while a duplicate of the first is still on its way.
        self.offered.retain(|&(_, at)| now.saturating_duration_since(at) < Duration::from_millis(1250));
        if self.offered.iter().any(|&(last, _)| last == id) {
            return false;
        }
        self.offered.push((id, now));
        self.last = Some(now);
        true
    }

    pub fn recent(&self, now: Instant) -> bool {
        self.last.is_some_and(|at| now.saturating_duration_since(at) < Duration::from_secs(5))
    }
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub enum StashKind {
    Text(String),
    Files(Vec<String>),
    /// A PNG in the stash folder.
    Image(String),
    Code {
        code: String,
        from: String,
    },
}

/// What is known about a picture besides its name.
#[derive(Clone, Copy, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct Picture {
    pub w: u32,
    pub h: u32,
    pub bytes: u64,
    /// Taken of the screen, and not copied from somewhere.
    pub shot: bool,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct StashItem {
    pub id: u64,
    #[serde(default)]
    pub at: i64,
    #[serde(default)]
    pub pinned: bool,
    pub kind: StashKind,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub picture: Option<Picture>,
}

/// A part of the list.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Sort {
    #[default]
    All,
    Pictures,
    Texts,
    Files,
}
impl Sort {
    pub const ALL: [Sort; 4] = [Sort::All, Sort::Pictures, Sort::Texts, Sort::Files];
}

impl StashItem {
    /// The picture that stands for it: itself, or the first one among copied files.
    pub fn face(&self) -> Option<&str> {
        match &self.kind {
            StashKind::Image(p) => Some(p),
            StashKind::Files(f) => f.iter().find(|f| is_picture(f)).map(String::as_str),
            _ => None,
        }
    }
    pub fn shot(&self) -> bool {
        self.picture.is_some_and(|p| p.shot)
    }
    /// The address, when the text is nothing else.
    pub fn link(&self) -> Option<&str> {
        let StashKind::Text(t) = &self.kind else { return None };
        let t = t.trim();
        let web = ["https://", "http://"].iter().any(|s| t.get(..s.len()).is_some_and(|p| p.eq_ignore_ascii_case(s)));
        (web && t.len() > 10 && !t.contains(char::is_whitespace)).then_some(t)
    }
    /// The colour, when the text is `#rrggbb` and nothing else.
    pub fn color(&self) -> Option<Color> {
        let StashKind::Text(t) = &self.kind else { return None };
        let t = t.trim();
        (t.len() == 7 && t.starts_with('#')).then(|| Color::parse(t)).flatten()
    }
    /// The beginning of a text in one line.
    pub fn line(&self) -> String {
        let t = match &self.kind {
            StashKind::Text(t) => t,
            StashKind::Code { code, .. } => code,
            _ => return String::new(),
        };
        // Someone may have copied a book.
        let head: String = t.trim_start().chars().take(400).collect();
        head.split_whitespace().collect::<Vec<_>>().join(" ")
    }
    pub fn is(&self, s: Sort) -> bool {
        match s {
            Sort::All => true,
            Sort::Pictures => self.face().is_some(),
            Sort::Texts => matches!(self.kind, StashKind::Text(_) | StashKind::Code { .. }),
            Sort::Files => matches!(self.kind, StashKind::Files(_)),
        }
    }
    /// What a search looks through.
    fn words(&self) -> String {
        const FAR: usize = 20_000;
        let mut t = match &self.kind {
            StashKind::Text(t) => t[..t.char_indices().nth(FAR).map_or(t.len(), |c| c.0)].to_string(),
            StashKind::Files(f) => f.iter().flat_map(|f| [f.as_str(), "\n"]).collect(),
            StashKind::Code { code, from } => format!("{code}\n{from}\ncode\n{}", tr("Code")),
            StashKind::Image(_) => String::new(),
        };
        if self.face().is_some() {
            t += &format!("\npicture\n{}", tr("Picture"));
        }
        if self.shot() {
            t += &format!("\nscreenshot\n{}", tr("Screenshot"));
        }
        if self.link().is_some() {
            t += "\nlink";
        }
        if self.color().is_some() {
            t += &format!("\ncolor\n{}", tr("Colours"));
        }
        plain(&t)
    }
    fn weight(&self) -> u64 {
        match &self.kind {
            StashKind::Image(_) => self.picture.map_or(0, |p| p.bytes),
            StashKind::Text(t) => t.len() as u64,
            _ => 0,
        }
    }
    /// Something that is worthless in a few minutes, and nobody's business.
    fn passing(&self) -> bool {
        matches!(self.kind, StashKind::Code { .. }) && !self.pinned
    }
    fn is_image(&self) -> bool {
        matches!(self.kind, StashKind::Image(_))
    }
}

/// How long a picture that is on no list stays. The list may have been lost, and somebody may bring it back.
const STRAY: Duration = Duration::from_secs(30 * 86400);

/// The names in the paths of a list, to compare folders with. Not whole paths: everything may have been moved.
pub fn names(items: &[StashItem]) -> HashSet<String> {
    let paths = items.iter().flat_map(|i| match &i.kind {
        StashKind::Image(p) => std::slice::from_ref(p),
        StashKind::Files(f) => f,
        _ => &[],
    });
    paths.flat_map(|p| p.split(['\\', '/'])).map(str::to_lowercase).collect()
}
/// Pictures in the stash folder `dir` that are on no list, each a file or the folder it has for itself.
/// `lost` is where a list goes that could not be read.
pub fn strays(dir: &Path, names: &HashSet<String>, lost: &Path, now: SystemTime) -> Vec<PathBuf> {
    let old = |p: &Path| p.metadata().and_then(|m| m.modified()).ok().and_then(|t| now.duration_since(t).ok()).is_some_and(|d| d > STRAY);
    if lost.exists() && !old(lost) {
        return vec![];
    }
    let ours = |name: &str| {
        let sum = name.strip_suffix(".png").unwrap_or(name);
        sum.len() == 16 && sum.bytes().all(|b| b.is_ascii_hexdigit()) && !names.contains(name)
    };
    // Not through a link: what is behind it lies elsewhere.
    let all = std::fs::read_dir(dir).into_iter().flatten().flatten().filter(|e| e.file_type().is_ok_and(|t| !t.is_symlink()));
    all.filter(|e| ours(&e.file_name().to_string_lossy().to_lowercase())).map(|e| e.path()).filter(|p| old(p)).collect()
}

/// Lines read from a picture as one text. Between the signs of Chinese and Japanese the reader leaves spaces that nobody wrote.
pub fn read_text(lines: &[String]) -> String {
    let sign = |c: char| matches!(c, '\u{3000}'..='\u{30ff}' | '\u{3400}'..='\u{9fff}' | '\u{ff00}'..='\u{ffef}');
    let joined = |l: &String| {
        let c: Vec<char> = l.trim().chars().collect();
        (0..c.len()).filter(|&i| !(c[i] == ' ' && sign(c[i - 1]) && sign(c[i + 1]))).map(|i| c[i]).collect::<String>()
    };
    lines.iter().map(joined).filter(|l| !l.is_empty()).collect::<Vec<_>>().join("\r\n")
}

/// Identity used in the stash's picture folder names.
pub fn picture_sum(w: u32, h: u32, bgra: &[u8]) -> u64 {
    let (chunks, tail) = bgra.as_chunks::<8>();
    let mix = |sum: u64, chunk: &[u8; 8]| (sum.rotate_left(5) ^ u64::from_le_bytes(*chunk)).wrapping_mul(0x517c_c1b7_2722_0a95);
    let sum = chunks.iter().fold(w as u64 * 31 + h as u64, mix);
    // An odd number of BGRA pixels leaves four bytes. The original hash ignored
    // them, so a different last pixel could reuse the saved copy of another picture.
    if tail.is_empty() {
        sum
    } else {
        let mut last = [0; 8];
        last[..tail.len()].copy_from_slice(tail);
        mix(sum, &last)
    }
}

#[cfg(test)]
mod picture_sum_tests {
    use super::*;

    #[test]
    fn different_final_pixels_get_different_stash_entries() {
        let a = [0, 0, 255, 255];
        let b = [255, 0, 0, 255];
        let mut stash = Stash::default();
        let item = |pixels: &[u8]| StashKind::Image(format!("{:016x}/Picture.png", picture_sum(1, 1, pixels)));
        stash.push(item(&a), 1, None);
        let first = stash.items[0].id;
        stash.push(item(&b), 2, None);
        assert_eq!(stash.items.len(), 2, "different pixels must not reuse the same picture path");
        let second = stash.items[0].id;
        assert_ne!(second, first);
        let mut offers = ShotOffers::default();
        let now = Instant::now();
        assert!(offers.accept(first, now));
        assert!(offers.accept(second, now + Duration::from_millis(140)), "different captures are never coalesced by the preview");
        stash.push(item(&a), 3, None);
        assert_eq!(stash.items.len(), 2, "an identical picture still deduplicates");
        assert_eq!(stash.items[0].id, first);
    }

    #[test]
    fn last_pixel_of_a_larger_odd_picture_is_part_of_its_identity() {
        let a = [0, 0, 0, 255, 20, 30, 40, 255, 50, 60, 70, 255];
        for i in 8..12 {
            let mut b = a;
            b[i] -= 1;
            assert_ne!(picture_sum(3, 1, &a), picture_sum(3, 1, &b), "byte {i} must count");
        }
    }

    #[test]
    fn existing_even_picture_names_do_not_change() {
        let bytes = [0, 0, 0, 255, 20, 30, 40, 255];
        let old = (63u64.rotate_left(5) ^ u64::from_le_bytes(bytes)).wrapping_mul(0x517c_c1b7_2722_0a95);
        assert_eq!(picture_sum(2, 1, &bytes), old);
    }
}

/// Is this file a picture, by its name?
pub fn is_picture(path: &str) -> bool {
    let end = path.rsplit(['\\', '/']).next().and_then(|n| n.rsplit_once('.')).map(|(_, e)| e.to_ascii_lowercase());
    matches!(end.as_deref(), Some("png" | "jpg" | "jpeg" | "gif" | "webp" | "bmp" | "tif" | "tiff" | "heic" | "avif" | "ico"))
}

/// Did a picture on the clipboard come from a program that takes screenshots? Windows does some of it
/// through helpers; for those `keys` counts, the seconds since the keys for a screenshot were pressed.
pub fn is_shot(program: &str, keys: Option<u64>) -> bool {
    let p = program.rsplit(['\\', '/']).next().unwrap_or("").to_ascii_lowercase();
    // `snow_shot` in one version, `snowshot` in another.
    let p = p.strip_suffix(".exe").unwrap_or(&p).replace(['-', '_', ' '], "");
    const TAKERS: [&str; 18] = [
        "snippingtool",
        "screenclippinghost",
        "screensketch",
        "sharex",
        "greenshot",
        "lightshot",
        "flameshot",
        "picpick",
        "snagit",
        "snipaste",
        "pixpin",
        "snowshot",
        "sniplite",
        "ksnip",
        "gyazo",
        "monosnap",
        "fscapture",
        "winsnap",
    ];
    const HELPERS: [&str; 7] = ["", "explorer", "csrss", "svchost", "dllhost", "shellexperiencehost", "applicationframehost"];
    TAKERS.iter().any(|t| p.starts_with(t)) || HELPERS.contains(&p.as_str()) && keys.is_some_and(|s| s <= 60)
}

#[derive(Clone, Debug, Default, Serialize, Deserialize)]
pub struct Stash {
    #[serde(serialize_with = "lasting")]
    pub items: Vec<StashItem>,
    #[serde(default)]
    next: u64,
    /// How many texts and files are kept, if not `OTHERS`. Takes effect with the next `push` or `tidy`.
    #[serde(skip)]
    pub most: Option<usize>,
}

/// Login codes are never written down, unless somebody pinned one.
fn lasting<S: Serializer>(items: &[StashItem], s: S) -> Result<S::Ok, S::Error> {
    s.collect_seq(items.iter().filter(|i| !i.passing()))
}

impl Stash {
    /// How many are kept unless something else is wanted, not counting pinned ones: pictures, and everything else.
    pub const PICTURES: usize = Self::pictures(Self::OTHERS);
    pub const OTHERS: usize = 150;
    /// How much all of them may take.
    const PICTURE_BYTES: u64 = 400_000_000;
    const TEXT_BYTES: u64 = 1_500_000;

    /// How many pictures go with that many texts and files. They are larger, and fewer are needed.
    pub const fn pictures(others: usize) -> usize {
        others * 2 / 5
    }
    /// The same thing copied again moves up. Returns image files that fell out.
    pub fn push(&mut self, kind: StashKind, at: i64, picture: Option<Picture>) -> Vec<String> {
        let mut new = match self.items.iter().position(|x| x.kind == kind) {
            Some(i) => self.items.remove(i),
            None => {
                // The number may be missing in the file, and two things must not have the same.
                self.next = self.items.iter().map(|i| i.id).fold(self.next, u64::max) + 1;
                StashItem { id: self.next, at, pinned: false, kind, picture: None }
            }
        };
        new.at = at;
        if let Some(p) = picture {
            new.picture = Some(Picture { shot: p.shot || new.shot(), ..p });
        }
        let image = new.is_image();
        self.items.insert(0, new);
        self.trim(image)
    }
    /// Let go of the oldest ones of a kind while there are too many. The newest always stays.
    fn trim(&mut self, image: bool) -> Vec<String> {
        let most = self.most.unwrap_or(Self::OTHERS);
        let (most, bytes) = if image { (Self::pictures(most), Self::PICTURE_BYTES) } else { (most, Self::TEXT_BYTES) };
        let mut gone = vec![];
        loop {
            let of: Vec<usize> = (0..self.items.len()).filter(|&i| !self.items[i].pinned && self.items[i].is_image() == image).collect();
            let sum: u64 = of.iter().map(|&i| self.items[i].weight()).sum();
            match of.last() {
                Some(&last) if of.len() > 1 && (of.len() > most || sum > bytes) => gone.push(self.items.remove(last)),
                _ => return images(&gone),
            }
        }
    }
    pub fn get(&self, id: u64) -> Option<&StashItem> {
        self.items.iter().find(|i| i.id == id)
    }
    pub fn remove(&mut self, id: u64) -> Vec<String> {
        let (gone, keep) = std::mem::take(&mut self.items).into_iter().partition(|i| i.id == id);
        self.items = keep;
        images(&gone)
    }
    /// Let go of what is too much, or older than that many days (0: any age), but not of what is pinned.
    /// `None` if there was nothing of the kind; otherwise its image files.
    pub fn tidy(&mut self, now: i64, days: u32) -> Option<Vec<String>> {
        let before = now - i64::from(days) * 86_400;
        // Things from versions that did not write the time down count as new.
        let old = |i: &StashItem| days > 0 && !i.pinned && i.at > 0 && i.at < before;
        let n = self.items.len();
        let (gone, keep): (Vec<_>, Vec<_>) = std::mem::take(&mut self.items).into_iter().partition(old);
        self.items = keep;
        let gone = [images(&gone), self.trim(false), self.trim(true)].concat();
        (self.items.len() < n).then_some(gone)
    }
    /// Older versions wrote login codes down. True if there were any.
    pub fn forget_codes(&mut self) -> bool {
        let n = self.items.len();
        self.items.retain(|i| !i.passing());
        self.items.len() < n
    }
    /// Pinned things survive.
    pub fn clear(&mut self) -> Vec<String> {
        self.clear_if(|_| true)
    }
    /// The same with only some of them: what somebody was looking at.
    pub fn clear_those(&mut self, ids: &[u64]) -> Vec<String> {
        self.clear_if(|i| ids.contains(&i.id))
    }
    fn clear_if(&mut self, goes: impl Fn(&StashItem) -> bool) -> Vec<String> {
        let (gone, keep) = std::mem::take(&mut self.items).into_iter().partition(|i| !i.pinned && goes(i));
        self.items = keep;
        images(&gone)
    }
    /// What fits a query, pinned ones first, then the newest. Every word has to be in there somewhere.
    pub fn find(&self, query: &str, sort: Sort) -> Vec<u64> {
        let words: Vec<String> = query.split_whitespace().map(plain).collect();
        let mut v: Vec<&StashItem> = self.items.iter().filter(|i| i.is(sort)).collect();
        if !words.is_empty() {
            v.retain(|i| {
                let t = i.words();
                words.iter().all(|w| t.contains(w.as_str()))
            });
        }
        v.sort_by_key(|i| !i.pinned);
        v.iter().map(|i| i.id).collect()
    }
}

fn images(v: &[StashItem]) -> Vec<String> {
    v.iter()
        .filter_map(|i| match &i.kind {
            StashKind::Image(f) => Some(f.clone()),
            _ => None,
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn a_picture_on_no_list_goes_after_a_while() {
        let dir = std::env::temp_dir().join(format!("smooth-strays-{}", std::process::id()));
        let (known, stray) = ("0123456789abcdef", "fedcba9876543210");
        for f in [known, stray, "holiday"] {
            std::fs::create_dir_all(dir.join(f)).unwrap();
        }
        for f in ["00000000000000aa.png", "notes.txt"] {
            std::fs::write(dir.join(f), "x").unwrap();
        }
        let mut s = Stash::default();
        // The folder has another name by now.
        s.push(StashKind::Image(format!(r"D:\Old\stash\{}\Picture.png", known.to_uppercase())), 1, None);
        let (names, lost) = (names(&s.items), dir.join("stash.bad"));
        let gone = |days: u64| {
            let mut v: Vec<_> = strays(&dir, &names, &lost, SystemTime::now() + Duration::from_secs(days * 86400)).iter().map(|p| p.file_name().unwrap().to_string_lossy().into_owned()).collect();
            v.sort();
            v
        };
        assert!(gone(29).is_empty());
        assert_eq!(gone(31), ["00000000000000aa.png", stray]);
        // The list was lost only now, whatever the age of the pictures.
        std::fs::File::create(&lost).unwrap().set_modified(SystemTime::now() + Duration::from_secs(20 * 86400)).unwrap();
        assert!(gone(31).is_empty());
        assert_eq!(gone(51).len(), 2);
        std::fs::remove_dir_all(&dir).unwrap();
    }
    #[test]
    fn a_number_is_never_given_twice() {
        let mut s: Stash = serde_json::from_str(r#"{"items":[{"id":7,"kind":{"Text":"a"}}]}"#).unwrap();
        s.push(StashKind::Text("b".into()), 1, None);
        assert_eq!(s.items.iter().map(|i| i.id).collect::<Vec<_>>(), [8, 7]);
    }
    #[test]
    fn one_flight_per_capture_not_one_per_clipboard_message() {
        let mut offers = ShotOffers::default();
        let now = Instant::now();
        let at = |ms| now + Duration::from_millis(ms);
        assert!(!offers.recent(now));
        assert!(offers.accept(1, now));
        assert!(!offers.accept(1, at(140)));
        assert!(!offers.accept(1, at(600)));
        assert!(offers.accept(2, at(610)));
        assert!(!offers.accept(2, at(700)));
        assert!(offers.accept(2, at(1910)));
        assert!(offers.recent(at(1920)));
        assert!(!offers.recent(at(6910)));
    }

    #[test]
    fn a_late_duplicate_cannot_replace_a_newer_screenshot() {
        let mut offers = ShotOffers::default();
        let now = Instant::now();
        let at = |ms| now + Duration::from_millis(ms);
        assert!(offers.accept(1, now));
        assert!(offers.accept(2, at(500)));
        assert!(!offers.accept(1, at(900)), "the first capture is still in its own duplicate window");
        assert!(!offers.accept(2, at(1000)));
        // A new copy of the first capture outside its original window is welcome.
        assert!(offers.accept(1, at(1250)));
        assert!(!offers.accept(2, at(1690)));
        assert!(!offers.accept(1, at(2000)));
        assert!(offers.recent(at(6249)));
        assert!(!offers.recent(at(6250)), "rejected duplicate offers do not prolong the notification window");
        assert!(offers.accept(2, at(6250)));
    }

    fn text(t: &str) -> StashKind {
        StashKind::Text(t.into())
    }
    fn image(n: impl std::fmt::Display) -> StashKind {
        StashKind::Image(format!("{n}.png"))
    }
    const SHOT: Picture = Picture { w: 8, h: 6, bytes: 900, shot: true };

    #[test]
    fn moves_up_and_forgets() {
        let mut s = Stash::default();
        for i in 0..Stash::OTHERS {
            assert!(s.push(text(&format!("{i}")), 2, None).is_empty());
        }
        let id = s.items[5].id;
        let again = s.items[5].kind.clone();
        s.push(again, 3, None);
        assert_eq!((s.items.len(), s.items[0].id, s.items[0].at), (Stash::OTHERS, id, 3), "the same thing, higher up");
        s.push(text("one more"), 4, None);
        assert_eq!((s.items.len(), s.items.iter().any(|i| i.kind == text("0"))), (Stash::OTHERS, false));
        s.items[0].pinned = true;
        s.clear();
        assert_eq!(s.items.len(), 1);
    }
    #[test]
    fn texts_do_not_push_pictures_out() {
        let mut s = Stash::default();
        s.push(image("a"), 1, Some(SHOT));
        for i in 0..Stash::OTHERS + 5 {
            assert!(s.push(text(&format!("{i}")), 2, None).is_empty());
        }
        let gone: Vec<_> = (0..Stash::PICTURES).flat_map(|i| s.push(image(i), 3, Some(SHOT))).collect();
        assert_eq!(gone, ["a.png"]);
    }
    #[test]
    fn holds_as_many_as_are_wanted() {
        let mut s = Stash::default();
        for i in 0..Stash::OTHERS {
            s.push(text(&format!("{i}")), 1, None);
        }
        (0..30).for_each(|i| drop(s.push(image(i), 1, Some(SHOT))));
        s.items.last_mut().unwrap().pinned = true;
        s.most = Some(50);
        assert_eq!(s.tidy(1, 0).unwrap().len(), 10, "20 pictures go with 50 others");
        assert_eq!((s.items.len(), s.items.last().unwrap().line()), (20 + 50 + 1, "0".into()), "what is pinned does not count");
        s.push(text("new"), 2, None);
        assert_eq!(s.items.len(), 71);
        s.most = Some(500);
        assert_eq!(s.tidy(1, 0), None);
        (0..200).for_each(|i| drop(s.push(text(&format!("more {i}")), 3, None)));
        assert_eq!(s.items.len(), 271);
    }
    #[test]
    fn big_pictures_make_room() {
        let big = Some(Picture { bytes: Stash::PICTURE_BYTES / 2, ..SHOT });
        let mut s = Stash::default();
        assert!(s.push(image(1), 1, big).is_empty() && s.push(image(2), 2, big).is_empty());
        s.items[1].pinned = true;
        assert!(s.push(image(3), 3, big).is_empty(), "what is pinned does not count");
        assert_eq!(s.push(image(4), 4, big), ["2.png"]);
        assert_eq!(s.push(image(5), 5, Some(Picture { bytes: Stash::PICTURE_BYTES * 2, ..SHOT })), ["3.png", "4.png"], "the newest stays, whatever it weighs");
    }
    #[test]
    fn a_picture_stays_a_screenshot() {
        let mut s = Stash::default();
        s.push(image(1), 1, Some(SHOT));
        s.push(image(1), 2, Some(Picture { shot: false, ..SHOT }));
        s.push(image(1), 3, None);
        assert_eq!((s.items.len(), s.items[0].picture), (1, Some(SHOT)));
    }
    #[test]
    fn finds() {
        let mut s = Stash::default();
        s.push(text("Zażółć gęślą jaźń"), 1, None);
        s.push(image(1), 2, Some(SHOT));
        s.push(image(2), 3, Some(Picture { shot: false, ..SHOT }));
        s.push(StashKind::Files(vec![r"C:\Trip\Beach.JPG".into(), r"C:\Trip\plan.pdf".into()]), 4, None);
        s.push(text("https://example.com/plan"), 5, None);
        s.items[4].pinned = true;
        let all: Vec<u64> = s.find("", Sort::All);
        assert_eq!(all, [1, 5, 4, 3, 2], "pinned first, then the newest");
        assert_eq!(s.find("gesla ZAZ", Sort::All), [1]);
        assert_eq!(s.find("screenshot", Sort::All), [2]);
        assert_eq!(s.find("picture", Sort::All), [4, 3, 2]);
        assert_eq!(s.find("plan", Sort::All), [5, 4]);
        assert_eq!(s.find("plan", Sort::Files), [4]);
        s.push(text("#2f7cf6"), 6, None);
        assert_eq!(s.find("colour", Sort::All), [6]);
        s.remove(6);
        assert_eq!(s.find("", Sort::Pictures), [4, 3, 2]);
        assert_eq!(s.find("", Sort::Texts), [1, 5]);
        assert!(s.find("plan nothing", Sort::All).is_empty());
    }
    #[test]
    fn knows_what_it_is() {
        let of = |k| StashItem { id: 1, at: 0, pinned: false, kind: k, picture: None };
        assert_eq!(of(text(" https://a.example/x \n")).link(), Some("https://a.example/x"));
        assert_eq!(of(text("see https://a.example/x")).link(), None);
        assert!(of(text("#7aa2f7")).color().is_some() && of(text("#7aa2f")).color().is_none() && of(text("#general")).color().is_none());
        assert_eq!(of(text("  one\r\n\ttwo  ")).line(), "one two");
        assert_eq!(of(StashKind::Files(vec!["a.txt".into(), "b.png".into()])).face(), Some("b.png"));
        assert!(is_picture(r"C:\a.b\c.PnG") && !is_picture(r"C:\a.png\c") && !is_picture("png"));
    }
    #[test]
    fn text_from_a_picture_is_put_together() {
        let read = |l: &[&str]| read_text(&l.iter().map(|l| l.to_string()).collect::<Vec<_>>());
        assert_eq!(read(&["Two words ", "", "and more"]), "Two words\r\nand more");
        assert_eq!(read(&["設 定 を 開 く", "Windows の 設 定 11"]), "設定を開く\r\nWindows の設定 11");
        assert_eq!(read(&["설정 열기", " "]), "설정 열기");
        assert_eq!(read(&[]), "");
    }
    #[test]
    fn copied_web_links_have_case_insensitive_schemes() {
        let of = |t: &str| StashItem { id: 1, at: 0, pinned: false, kind: text(t), picture: None };
        let urls = ["https://Example.com/Path?Q=A", "HTTPS://Example.com/Path?Q=A", "hTtP://Example.com/Path?Q=A"];
        for url in urls {
            assert_eq!(of(&format!(" {url} ")).link(), Some(url));
        }
        for not_a_link in ["see HTTPS://example.com", "HTTPS://example.com and more", "FTP://example.com/x", "https://", "abcde🌐example.com"] {
            assert_eq!(of(not_a_link).link(), None);
        }
        let mut s = Stash::default();
        s.push(text("HTTPS://example.com/AbC"), 1, None);
        s.push(text("an unrelated note"), 2, None);
        assert_eq!(s.find("link", Sort::All), [1]);
    }
    #[test]
    fn screenshots() {
        for (program, keys, is) in [
            (r"C:\Program Files\WindowsApps\Microsoft.ScreenSketch\SnippingTool\SnippingTool.exe", None, true),
            ("ShareX.exe", None, true),
            // It has changed its name from one version to the next.
            (r"C:\Program Files\Snow Shot\snowshot.exe", None, true),
            (r"C:\Program Files\Snow Shot\bin\snow_shot.exe", None, true),
            ("snow_shot_mini.exe", None, true),
            ("SnipLite.exe", None, true),
            ("sniplite_2.0_full.exe", None, true),
            (r"C:\Windows\explorer.exe", Some(3), true),
            ("", Some(60), true),
            ("", Some(61), false),
            ("", None, false),
            // Someone pressed the keys, gave up, and copied a picture from a page.
            ("msedge.exe", Some(5), false),
        ] {
            assert_eq!(is_shot(program, keys), is, "{program}");
        }
    }
    #[test]
    fn login_codes_are_not_written_down() {
        let code = |c: &str| StashKind::Code { code: c.into(), from: "Bank".into() };
        let mut s = Stash::default();
        s.push(text("a"), 1, None);
        s.push(code("111222"), 2, None);
        s.push(code("333444"), 3, None);
        s.items[0].pinned = true;
        let kept = serde_json::to_string(&s).unwrap();
        assert!(!kept.contains("111222") && kept.contains("333444") && s.items.len() == 3, "{kept}");
        assert_eq!(serde_json::from_str::<Stash>(&kept).unwrap().next, 3, "the next one gets a number of its own");
        assert!(s.forget_codes() && !s.forget_codes() && s.items.len() == 2);
    }
    #[test]
    fn only_what_was_found_is_cleared() {
        let mut s = Stash::default();
        for (n, t) in ["red car", "red house", "blue car"].into_iter().enumerate() {
            s.push(text(t), n as i64, None);
        }
        s.push(StashKind::Image("red.png".into()), 3, None);
        s.items.iter_mut().find(|i| i.kind == text("red house")).unwrap().pinned = true;
        let red = s.find("red", Sort::Texts);
        assert_eq!((red.len(), s.clear_those(&red).len()), (2, 0));
        assert_eq!(s.items.iter().map(|i| i.line()).collect::<Vec<_>>(), ["", "blue car", "red house"], "what was not on the list stays, and so does what is pinned");
        assert_eq!(s.clear_those(&s.find("", Sort::Pictures)), ["red.png"], "the file of a picture goes with it");
        assert!(s.clear_those(&[]).is_empty() && s.items.len() == 2);
    }
    #[test]
    fn old_things_go_unless_they_are_pinned() {
        const DAY: i64 = 86_400;
        let mut s = Stash::default();
        for (k, at) in [(image("old"), DAY), (text("kept"), DAY), (text("old"), DAY), (text("no time"), 0), (text("new"), 9 * DAY)] {
            s.push(k, at, None);
        }
        s.items.iter_mut().find(|i| i.kind == text("kept")).unwrap().pinned = true;
        assert_eq!(s.tidy(400 * DAY, 0), None, "never");
        assert_eq!(s.tidy(8 * DAY, 7), None, "not old enough yet");
        assert_eq!(s.tidy(8 * DAY + 1, 7), Some(vec!["old.png".to_string()]));
        assert_eq!(s.items.iter().map(|i| i.line()).collect::<Vec<_>>(), ["new", "no time", "kept"]);
        assert_eq!(s.tidy(8 * DAY + 1, 7), None);
    }
    #[test]
    fn reads_what_older_versions_wrote() {
        let s: Stash = serde_json::from_str(r#"{"items":[{"id":7,"at":5,"pinned":true,"kind":{"Image":"x.png"}}],"next":7}"#).unwrap();
        assert_eq!((s.items[0].picture, s.items[0].pinned), (None, true));
        assert!(!serde_json::to_string(&s).unwrap().contains("picture"));
    }
}
