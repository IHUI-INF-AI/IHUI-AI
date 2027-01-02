//! "Dentist tomorrow 3pm" / "Dentysta jutro 15:30" → a title, a day and maybe a time. The words come from the files of the
//! languages, see `Words`.
use crate::date::Date;
use crate::i18n::{locales, plural, without_accents, words, Locale, Words};

#[derive(Clone, Debug, PartialEq)]
pub struct Entry {
    pub title: String,
    pub day: Date,
    /// Minutes after midnight. `None` means a thing to do, not an appointment.
    pub minutes: Option<i64>,
}

type Say<'a> = &'a [&'static Words];
type Of = fn(&Words) -> &Vec<&'static str>;

fn has(say: Say, of: Of, word: &str) -> bool {
    say.iter().any(|w| of(w).contains(&word))
}
/// One of these words, by its letters alone. A tone mark (`ชั่วโมง`), a sign that joins two letters (`ঘণ্টা`) and a point (`ชม.`) are none.
fn spelled(say: Say, of: Of, letters: &str) -> bool {
    !letters.is_empty() && say.iter().flat_map(|w| of(w)).any(|p| p.chars().filter(|c| c.is_alphabetic()).eq(letters.chars()))
}
/// How many of the words from `at` on are one of these phrases, the longest one counts.
fn phrase(say: Say, of: Of, low: &[String], at: usize) -> Option<usize> {
    let fits = |p: &str| {
        let n = p.split(' ').count();
        (at + n <= low.len() && p.split(' ').zip(&low[at..]).all(|(p, l)| means(say, l, p))).then_some(n)
    };
    say.iter().flat_map(|w| of(w)).filter_map(|p| fits(p)).max()
}
/// The word itself, or with something short that the language puts behind it.
fn means(say: Say, written: &str, word: &str) -> bool {
    written.strip_prefix(word).is_some_and(|end| end.is_empty() || has(say, |w| &w.particles, end))
}
/// How many of the last words are one of these phrases.
fn ends_with(say: Say, of: Of, low: &[String]) -> usize {
    let fits = |p: &str| {
        let n = p.split(' ').count();
        (n <= low.len() && p.split(' ').eq(low[low.len() - n..].iter().map(String::as_str))).then_some(n)
    };
    say.iter().flat_map(|w| of(w)).filter_map(|p| fits(p)).max().unwrap_or(0)
}

/// Words for the evening of today begin here: "tonight", "heute Abend".
fn evening(say: Say, low: &[String], at: usize) -> bool {
    phrase(say, |w| &w.tonight, low, at).is_some()
}

/// `15:30`, `3pm`, `15h30`, `下午3点半`.
struct Time {
    h: i64,
    m: Option<i64>,
    pm: Option<bool>,
    /// Said to be a time by more than its digits.
    sure: bool,
    /// Written like a price.
    dotted: bool,
    /// What follows the hour is a word for it, so minutes may still come.
    open: bool,
}
impl Time {
    fn read(say: Say, tok: &str) -> Option<Time> {
        let tok = without_ending(say, tok);
        let tok = say.iter().flat_map(|w| &w.particles).filter_map(|p| tok.strip_suffix(p)).min_by_key(|t| t.len()).unwrap_or(tok);
        let cut = |of: Of| say.iter().flat_map(|w| of(w)).find_map(|p| tok.strip_suffix(p).or_else(|| tok.strip_prefix(p)));
        let (body, pm) = match (cut(|w| &w.pm), cut(|w| &w.am)) {
            (Some(t), _) => (t.trim(), Some(true)),
            (_, Some(t)) => (t.trim(), Some(false)),
            _ => (tok, None),
        };
        let digits = body.bytes().take_while(u8::is_ascii_digit).count();
        let (h, rest) = body.split_at(digits);
        let mut t = Time { h: h.parse().ok().filter(|_| digits <= 2)?, m: None, pm, sure: pm.is_some(), dotted: false, open: false };
        if rest.is_empty() {
            return Some(t);
        }
        t.sure = true;
        if let Some(m) = rest.strip_prefix([':', '.']) {
            t.m = Some(m.parse().ok().filter(|_| m.len() == 2 && m.bytes().all(|c| c.is_ascii_digit()))?);
            t.dotted = rest.starts_with('.') && pm.is_none();
            return Some(t);
        }
        let m = say.iter().flat_map(|w| &w.clock).filter_map(|c| rest.strip_prefix(c)).min_by_key(|m| m.len())?;
        t.open = m.is_empty();
        t.m = if m.is_empty() { None } else { Some(minutes(say, m)?) };
        Some(t)
    }
    fn minutes(&self) -> Option<i64> {
        let h = match self.pm {
            Some(p) if self.h <= 12 => self.h % 12 + if p { 12 } else { 0 },
            Some(false) => return None,
            _ => self.h,
        };
        let m = self.m.unwrap_or(0);
        (h < 24 && m < 60).then_some(h * 60 + m)
    }
}
/// Some languages put an ending behind a number: `15:30'da`, `15te`.
fn without_ending<'a>(say: Say, tok: &'a str) -> &'a str {
    let tok = tok.split_once(['\'', '’']).filter(|t| !t.1.is_empty() && t.1.chars().all(char::is_alphabetic)).map_or(tok, |t| t.0);
    let ends = say.iter().flat_map(|w| &w.endings).filter_map(|e| tok.strip_suffix(e));
    ends.into_iter().find(|t| t.ends_with(|c: char| c.is_ascii_digit())).unwrap_or(tok)
}
/// The part after the hour: `30`, `30分`, or half of it.
fn minutes(say: Say, m: &str) -> Option<i64> {
    // What may stand behind the hour may stand behind its minutes: `30분에`.
    let m = say.iter().flat_map(|w| &w.particles).filter_map(|p| m.strip_suffix(p)).min_by_key(|t| t.len()).unwrap_or(m);
    if ["半", "반"].contains(&m) {
        return Some(30);
    }
    let n = m.bytes().take_while(u8::is_ascii_digit).count();
    ((1..=2).contains(&n) && (n == 2 && m.len() == 2 || has(say, |w| &w.minutes, &m[n..]))).then(|| m[..n].parse().ok())?
}

/// How a part of the day can begin that is also said beside a number of other things: "Abends 2 Tabletten".
const ORDINARY: [&str; 35] = [
    "am",
    "in",
    "en",
    "por",
    "ce",
    "cet",
    "matin",
    "soir",
    "morgens",
    "vormittag",
    "vormittags",
    "nachmittag",
    "nachmittags",
    "abend",
    "abends",
    "früh",
    "rano",
    "wieczorem",
    "po",
    "popołudniu",
    "przed",
    "утром",
    "днем",
    "днём",
    "вечером",
    "di",
    "del",
    "della",
    "ráno",
    "večer",
    "dopoledne",
    "odpoledne",
    "de",
    "à",
    "pela",
];
/// A time that begins at this word: minutes after midnight, how many words it takes, and whether it could be a price.
fn time_at(say: Say, low: &[String], at: usize) -> Option<(i64, usize, bool)> {
    // The part of the day and how many words it takes: "pm", "de la tarde".
    let half = |i: usize| {
        let pm = phrase(say, |w| &w.pm, low, i).map(|n| (true, n));
        pm.or_else(|| Some((false, phrase(say, |w| &w.am, low, i)?)))
    };
    let mut i = at;
    // With what stands before the hour: "navečer u 8". But "I am at 5:30" has no part of the day.
    let joined = |i: usize| if low[at] == "am" { 0 } else { phrase(say, |w| &w.at, low, i).unwrap_or(0) };
    let before = half(at).map(|(pm, n)| (pm, n + joined(at + n)));
    i += before.map_or(0, |h| h.1);
    let mut t = Time::read(say, low.get(i)?)?;
    i += 1;
    if low.get(i).is_some_and(|w| say.iter().flat_map(|s| &s.clock).any(|c| means(say, w, c))) {
        // "15 Uhr", or "15.30 Uhr"
        (t.sure, t.open, t.dotted) = (true, t.m.is_none(), false);
        i += 1;
    }
    if t.open {
        if let Some(m) = low.get(i).and_then(|m| minutes(say, m)) {
            t.m = Some(m);
            i += 1;
        }
    }
    // In front of a mere number these are ordinary words: "Arzt am 3 Mai", "I am 5 minutes late", "In the evening 3 friends
    // come", "Por la noche 3 pastillas", "Ce soir 6 personnes". Not so "in the evening at 7".
    if let Some(n) = phrase(say, |w| &w.half, low, i).filter(|_| t.m.is_none()) {
        t.m = Some(30);
        i += n;
    }
    let before = before.filter(|(_, n)| t.sure || !ORDINARY.contains(&low[at].as_str()) || ends_with(say, |w| &w.at, &low[..at + n]) > 0);
    let after = half(i).filter(|_| before.is_none() && t.pm.is_none());
    i += after.map_or(0, |h| h.1);
    t.pm = t.pm.or(before.or(after).map(|h| h.0));
    t.dotted &= t.pm.is_none();
    (t.sure || t.pm.is_some()).then_some(())?;
    // "Movie tonight at 8:30". The same hours as in `plain_hour`.
    if t.pm.is_none() && (5..=11).contains(&t.h) && (0..low.len()).any(|i| evening(say, low, i)) {
        t.pm = Some(true);
    }
    i += low.get(i).is_some_and(|w| has(say, |w| &w.endings, w)) as usize;
    Some((t.minutes()?, i - at, t.dotted))
}

/// An hour that nothing but its place makes one: "tomorrow at 5", "tonight at 8", "at noon". Minutes, and how many words it takes.
fn plain_hour(say: Say, low: &[String], at: usize, beside_day: bool, today: Date) -> Option<(i64, usize)> {
    let number = |w: &str| w.len() <= 2 && w.bytes().all(|b| b.is_ascii_digit());
    let said = phrase(say, |w| &w.plain, low, at).unwrap_or(0);
    // The number may belong to it: "a la 1", as "a la 2" is something else.
    let i = at + said - (said > 1 && number(&low[at + said - 1])) as usize;
    let half = |i: usize| phrase(say, |w| &w.half, low, i);
    let before_day = |end: usize| {
        let next = end + phrase(say, |w| &w.joiners, low, end).unwrap_or(0);
        next < low.len() && day_at(say, low, next, today).is_some_and(|d| d.0.is_some())
    };
    // "at noon", "ao meio-dia", and "na obed", which without a day beside it can also be what the bread is for.
    let noon = |i: usize| phrase(say, |w| &w.midday, low, i).map(|n| i + n);
    if let Some(end) = noon(at + said).or_else(|| noon(at)) {
        let end_half = end + half(end).unwrap_or(0);
        let minutes = if end_half > end { 12 * 60 + 30 } else { 12 * 60 };
        return (said > 0 || beside_day || before_day(end_half)).then_some((minutes, end_half - at));
    }
    let word = without_ending(say, low.get(i)?);
    let half = half(i + 1);
    let mut end = i + 1 + half.unwrap_or(0);
    // "a las 15 horas" counts to twenty-four.
    let hours = low.get(end).is_some_and(|w| has(say, |w| &w.hours, w));
    end += hours as usize;
    end += (said > 0 && low.get(end).is_some_and(|w| has(say, |w| &w.endings, w))) as usize;
    let next = end + phrase(say, |w| &w.joiners, low, end).unwrap_or(0);
    // "at 5 pm" and "um 15 Uhr" say it all, "de las 9 a las 11" and "a las 9 y diez" are not understood.
    let part = phrase(say, |w| &w.am, low, end).or_else(|| phrase(say, |w| &w.pm, low, end)).or_else(|| phrase(say, |w| &w.clock, low, end)).is_some();
    let more = |i: usize| low.get(i).is_some_and(|w| has(say, |w| &w.more, w));
    let range = at > 0 && (more(at - 1) || more(at) && number(&low[at - 1]));
    if said == 0 || !(beside_day || end == low.len() || before_day(end)) || part || range || more(end) {
        return None;
    }
    let digits = word.trim_end_matches('.');
    let h: i64 = digits.parse().ok().filter(|_| number(digits))?;
    let h = match h {
        5..=11 if beside_day && ends_with(say, |w| &w.tonight, &low[..at]) > 0 || evening(say, low, next) && before_day(end) => h + 12,
        // Nobody means the middle of the night without saying so.
        1..=6 if !word.starts_with('0') && !hours => h + 12,
        _ => h,
    };
    (h < 24).then_some((h * 60 + half.map_or(0, |_| 30), end - at))
}

/// A short form right after a joiner of its own language: "on sat", "w pt". "à mon frère" has nothing to do with Monday.
fn joined(say: Say, low: &[String], at: usize) -> bool {
    say.iter().any(|w| w.short.contains(&low[at].as_str()) && ends_with(&[*w], |w| &w.joiners, &low[..at]) > 0)
}
/// A short form is a day after a joiner ("on sat", "w pt"), or when it is not the first word and nothing but a time follows
/// it ("Dentist sat 3pm", "Dentist sat at 3"). Never right after an article: "the sun", "la mer".
fn means_day(say: Say, low: &[String], at: usize, n: usize, today: Date) -> bool {
    if joined(say, low, at) {
        return true;
    }
    let rest = at + n;
    let time = || {
        let at = rest + phrase(say, |w| &w.at, low, rest).unwrap_or(0);
        time_at(say, low, at).map(|t| at + t.1).or_else(|| Some(rest + plain_hour(say, low, rest, true, today)?.1))
    };
    at > 0 && !has(say, |w| &w.articles, &low[at - 1]) && (rest == low.len() || time() == Some(low.len()))
}
/// A month that is named from `at` on, how many words that takes, and whether nothing else is written like this behind the
/// number of a day. `behind`: one stands in front of it. If not, accents must be right: "Marco 5" is not `março`.
fn month_at(say: Say, low: &[String], at: usize, behind: bool) -> Option<(u8, usize, bool)> {
    // "mar" is March in English, but Tuesday in Spanish.
    if say.iter().flat_map(|w| &w.days).any(|d| d.contains(&low[at].as_str())) {
        return None;
    }
    // Turkish puts an ending behind a name: 5 Ocak'ta. English does not.
    let name = |w: &str| {
        let ending = |end: &str| !["s", "ll", "d", "re", "ve"].contains(&end) && end.chars().all(char::is_alphabetic);
        // And Catalan a short word in front of it: 5 d'abril.
        match w.split_once(['\'', '’']) {
            Some(("d", month)) => month,
            Some((month, end)) if ending(end) => month,
            _ => w,
        }
        .to_string()
    };
    let next: Vec<String> = low[at..].iter().take(2).map(|w| name(w)).collect();
    let next_plain: Vec<String> = next.iter().map(|w| without_accents(w)).collect();
    let fits = |name: &str, next: &[String]| {
        let n = name.split(' ').count();
        (n <= next.len() && name.split(' ').zip(next).all(|(part, w)| means(say, w, part))).then_some(n)
    };
    let months = say.iter().flat_map(|w| w.months.iter().zip(1..).flat_map(move |(names, m)| names.iter().map(move |n| (*w, n, m))));
    let found = months.filter_map(|(w, name, m)| {
        let n = fits(&name.name, &next).or_else(|| fits(&name.without_accents, &next_plain).filter(|_| behind))?;
        // "5 stycznia" is a date, but "5 tháng 2" can be five months, and "10 December songs" are none in English.
        let only = !name.short && !name.name.contains(|c: char| c.is_ascii_digit()) && (name.inflected || !w.month_first);
        Some((m, n, only))
    });
    found.max_by_key(|m| (m.1, m.2))
}
/// `5`, `5.`, `5th`, `5日`: the day of a month, and whether more than its digits says so.
fn day_number(say: Say, word: &str) -> Option<(u8, bool)> {
    let digits = word.bytes().take_while(u8::is_ascii_digit).count();
    let (n, end) = word.split_at(digits);
    let n = n.parse().ok().filter(|n| digits <= 2 && (1..=31).contains(n))?;
    let sure = say.iter().flat_map(|w| &w.ordinals).any(|o| means(say, end, o));
    (sure || end.is_empty() || end == ".").then_some((n, sure))
}
fn valid(y: i32, m: u8, d: u8) -> Option<Date> {
    Some(Date::new(y, m, d)).filter(|x| d <= x.month_len())
}
fn iso_date(word: &str) -> Option<Date> {
    if word.len() != 10 || word.as_bytes()[4] != b'-' || word.as_bytes()[7] != b'-' {
        return None;
    }
    Date::parse(word)
}
/// `2027-01-05`, `1月5日`, `2027年1月5日`: a year if there is one, the month and the day.
fn date_in_one(say: Say, word: &str) -> Option<(Option<i32>, u8, u8)> {
    if let Some(d) = iso_date(word) {
        return Some((Some(d.y), d.m, d.d));
    }
    let (year, rest) = match word.split_once(['年', '년']) {
        Some((y, rest)) => (Some(y.parse().ok().filter(|_| y.len() == 4)?), rest),
        None => (None, word),
    };
    let months = say.iter().flat_map(|w| w.months.iter().zip(1..)).flat_map(|(names, m)| names.iter().map(move |n| (&n.name, m)));
    months.filter(|(name, _)| name.starts_with(|c: char| c.is_ascii_digit())).find_map(|(name, m)| {
        let (d, sure) = day_number(say, rest.strip_prefix(name.as_str())?)?;
        // Without a year it can be one that has a February 29.
        (sure && valid(year.unwrap_or(2028), m, d).is_some()).then_some((year, m, d))
    })
}
/// A date that begins at this word, and how many words it takes: "Jan 5", "the 5th of January 2027", "5. Januar". No day when
/// that one is over: then it is only mentioned, and nobody would find there what is added now. `sure`: what stands in front of
/// it already says that it is one.
fn date_at(say: Say, low: &[String], at: usize, today: Date, sure: bool) -> Option<(Option<Date>, usize)> {
    // Without a year it is the next one, which for February 29 can be some years ahead.
    let when = |y: Option<i32>, m: u8, d: u8| match y {
        Some(y) => valid(y, m, d).map(|x| Some(x).filter(|x| *x >= today)),
        None => (today.y..=today.y + 8).filter_map(|y| valid(y, m, d)).find(|x| *x >= today).map(Some),
    };
    if low.get(at)? == "the" {
        day_number(say, low.get(at + 1)?)?;
        // "The 5 May report" is about something else, as is "the May 5 report" below.
        return date_at(say, low, at + 1, today, sure).filter(|(_, n)| at + 1 + n == low.len() || day_number(say, &low[at + 1]).is_some_and(|d| d.1)).map(|(d, n)| (d, n + 1));
    }
    // Other numbers of four digits are not years: "Jan 5 1500 m".
    let year = |i: usize| {
        let w = low.get(i)?;
        let ends = say.iter().flat_map(|s| &s.year).copied().chain(["年", "년", "."]);
        let w = ends.filter_map(|end| w.strip_suffix(end)).min_by_key(|w| w.len()).unwrap_or(w);
        w.parse::<i32>().ok().filter(|y| w.len() == 4 && (1900..2200).contains(y))
    };
    let of = |i: usize| i + low.get(i).is_some_and(|w| has(say, |s| &s.of, w)) as usize;
    // "2028. január 5."
    let first = year(at);
    let from = at + first.is_some() as usize;
    // A number alone behind the month, and only a joiner of a language that writes it like this makes it a date.
    let mut month_first = false;
    let (y, m, d, mut end, mut sure) = if let Some((y, m, d)) = low.get(from).and_then(|w| date_in_one(say, w)) {
        (first.or(y), m, d, from + 1, true)
    } else if let Some((d, th)) = day_number(say, low.get(from)?) {
        let i = of(from + 1);
        let (m, n, only) = (i < low.len()).then(|| month_at(say, low, i, true))??;
        (first, m, d, i + n, sure || th || i > from + 1 || only)
    } else {
        let (m, n, _) = month_at(say, low, from, false).filter(|_| at == 0 || low[at - 1] != "the")?;
        let word = low.get(from + n)?;
        let (d, th) = day_number(say, word)?;
        // In Lithuanian what stands behind the number is a word of its own: gegužės 3 d.
        let apart = |w: &&'static Words| w.month_first && w.ordinals.iter().any(|o| low.get(from + n + 1).is_some_and(|x| x == o));
        let own = say.iter().any(apart);
        let (th, end) = (th || own, from + n + 1 + own as usize);
        // "May 5 pm" is an hour, but "1월 5일 오후 3시" is a day with one behind it.
        let hour = [phrase(say, |w| &w.am, low, end), phrase(say, |w| &w.pm, low, end)].iter().any(Option::is_some);
        if !th && hour && time_at(say, low, end).is_none() {
            return None;
        }
        month_first = true;
        (first, m, d, end, sure || th || word.ends_with('.'))
    };
    let last = year(of(end)).filter(|_| y.is_none());
    if last.is_some() {
        end = of(end) + 1;
        end += low.get(end).is_some_and(|w| has(say, |s| &s.year, w)) as usize;
    }
    let y = y.or(last);
    let day = when(y, m, d)?;
    // "5 Ocak Salı": the name of that same day says nothing new.
    if let Some(n) = day.and_then(|day| weekday_at(say, low, end, day)) {
        (end, sure) = (end + n, true);
    }
    // A month and a number in the middle of a text are not enough: "In May 5 days off".
    let time_before = || (1..=at.min(3)).any(|n| time_at(say, low, at - n).is_some_and(|t| t.1 == n));
    let time_behind = || time_at(say, low, end + phrase(say, |w| &w.at, low, end).unwrap_or(0)).is_some();
    let joined = || {
        let joins = |w: &&'static Words| ends_with(&[*w], |w| &w.joiners, &low[..at]) > 0 && (w.month_first || !month_first);
        ends_with(say, |w| &w.date_joiners, &low[..at]) > 0 || say.iter().any(joins)
    };
    let meant = sure || y.is_some() || at == 0 || end == low.len() || time_behind() || joined() || time_before();
    meant.then_some((day, end - at))
}
/// How many words from `at` on are the name of the weekday that `day` is.
fn weekday_at(say: Say, low: &[String], at: usize, day: Date) -> Option<usize> {
    let names = say.iter().filter_map(|w| w.days.get(day.weekday())).flatten();
    let fits = |p: &str| {
        let n = p.split(' ').count();
        (at + n <= low.len() && p.split(' ').zip(&low[at..]).all(|(p, w)| means(say, w, p))).then_some(n)
    };
    names.filter_map(|p| fits(p)).max()
}
/// A day that begins at this word, how many words it takes, and whether it is a date. No day: see `date_at`.
fn day_at(say: Say, low: &[String], at: usize, today: Date) -> Option<(Option<Date>, usize, bool)> {
    let near: [(Of, i64); 4] = [(|w| &w.today, 0), (|w| &w.tonight, 0), (|w| &w.tomorrow, 1), (|w| &w.after_tomorrow, 2)];
    let near = near.into_iter().filter_map(|(of, days)| Some((Some(today.add(days)), phrase(say, of, low, at)?, false)));
    let days: [Of; 7] = [|w| &w.days[0], |w| &w.days[1], |w| &w.days[2], |w| &w.days[3], |w| &w.days[4], |w| &w.days[5], |w| &w.days[6]];
    let named = days.into_iter().enumerate().filter_map(|(wd, of)| {
        let n = phrase(say, of, low, at)?;
        let short = has(say, |w| &w.short, &low[at]);
        // "Tuesday, January 5" is one day. A short form can also be a name: "Dinner with Sam Jan 5".
        let next = at + n + phrase(say, |w| &w.date_joiners, low, at + n).unwrap_or(0);
        if let Some((d, more)) = date_at(say, low, next, today, true) {
            if !short || d.is_some_and(|d| d.weekday() == wd) || joined(say, low, at) {
                return Some((d, next + more - at, true));
            }
        }
        if short && !means_day(say, low, at, n, today) {
            return None;
        }
        let ahead = (wd as i64 - today.weekday() as i64).rem_euclid(7);
        Some((Some(today.add(if ahead == 0 { 7 } else { ahead })), n, false))
    });
    let date = date_at(say, low, at, today, false).map(|(d, n)| (d, n, true));
    near.chain(named).chain(date).max_by_key(|d| d.1)
}

/// Puts spaces behind a day and a time that some languages write together with the rest: `明日の15時に歯医者`, `明天下午3点看牙医`.
/// Only at the beginning, or it would find some inside of words.
fn apart(w: &'static Words, part: &str) -> String {
    let mut out = String::new();
    let mut rest = part;
    let half = |t: &str| w.am.iter().chain(&w.pm).filter(|h| t.starts_with(**h)).map(|h| h.len()).max();
    loop {
        let days = [&w.today, &w.tonight, &w.tomorrow, &w.after_tomorrow].into_iter().chain(&w.days).flatten();
        let day = days.filter(|d| rest.starts_with(**d)).map(|d| d.len()).max();
        // The longest one: `1月5日`, `2027年12月24日`.
        let date = || {
            let ends = rest.char_indices().map(|(i, c)| i + c.len_utf8()).take(11);
            let ends = ends.filter(|end| !w.particles.iter().any(|p| rest[..*end].ends_with(p)));
            ends.filter(|end| date_in_one(&[w], &rest[..*end]).is_some()).last()
        };
        let time = || {
            let from = half(rest).unwrap_or(0);
            let ends = rest.char_indices().map(|(i, c)| i + c.len_utf8()).filter(|end| *end > from).take(9);
            let ends = ends.filter(|end| !w.particles.iter().any(|p| rest[..*end].ends_with(p)));
            ends.filter(|end| Time::read(&[w], &rest[..*end]).is_some_and(|t| t.sure && t.h < 24)).last()
        };
        let Some(end) = day.or_else(date).or_else(time) else { break };
        let goes_on = |t: &str| t.starts_with(|c: char| c.is_ascii_digit()) || half(t).is_some();
        let mut tail = &rest[end..];
        // `明日の15時` is one time, but `明日の会議の資料` is about the meeting.
        if let Some(t) = w.particles.iter().filter_map(|p| tail.strip_prefix(p).filter(|t| *p != "の" || goes_on(t))).min_by_key(|t| t.len()) {
            tail = t;
        }
        // Where there are such particles, a day without one is the beginning of something else: `今日中に`, or a name.
        if !w.particles.is_empty() && tail.len() + end == rest.len() && !tail.is_empty() && !goes_on(tail) {
            break;
        }
        out += &rest[..end];
        out.push(' ');
        rest = tail;
    }
    out + rest
}

/// `page` is the day that is meant when the text names none.
pub fn parse(text: &str, today: Date, page: Date) -> Option<Entry> {
    read(&words(), text, today, page)
}
fn read(say: Say, text: &str, today: Date, page: Date) -> Option<Entry> {
    let mut text = text.to_string();
    // Somebody may write Chinese and Japanese. What the words of one do not take apart is left for the other.
    let close: Vec<_> = say.iter().filter(|w| w.no_spaces).collect();
    if !close.is_empty() {
        let split = |p: &str| {
            // They share some words, but only Japanese has these letters, and particles.
            let kana = p.contains(|c| ('\u{3040}'..='\u{30ff}').contains(&c)) && close.iter().any(|w| !w.particles.is_empty());
            close.iter().filter(|w| !kana || !w.particles.is_empty()).map(|w| apart(w, p)).find(|t| t != p).unwrap_or(p.into())
        };
        text = narrow(&text).split_whitespace().map(|p| split(p) + " ").collect();
    }
    let toks: Vec<&str> = text.split_whitespace().collect();
    // The point of a large Turkish `İ` is a sign of its own when it is small.
    let low: Vec<String> = toks.iter().map(|t| bare(&narrow(t)).to_lowercase().replace('\u{307}', "")).collect();
    let mut day = None;
    let mut minutes = None;
    // The places of the words that make the title.
    let mut words: Vec<usize> = Vec::new();
    let drop_joiner = |words: &mut Vec<usize>, date: bool| {
        let last: Vec<String> = words.iter().map(|i| low[*i].clone()).collect();
        let more = if date { ends_with(say, |w| &w.date_joiners, &last) } else { 0 };
        words.truncate(words.len() - ends_with(say, |w| &w.joiners, &last).max(more));
    };
    // "12.50" may be a price. It is a time next to a day or after "at", so until then it stays a word: its place, and the time.
    let mut maybe: Option<(usize, i64)> = None;
    let mut after_day = false;
    let mut i = 0;
    while i < toks.len() {
        let beside_day = std::mem::take(&mut after_day);
        if minutes.is_none() {
            if let Some((m, n, dotted)) = time_at(say, &low, i) {
                if dotted && !beside_day && ends_with(say, |w| &w.at, &low[..i]) == 0 {
                    maybe = Some((words.len(), m));
                    words.push(i);
                    i += 1;
                    continue;
                }
                minutes = Some(m);
                drop_joiner(&mut words, false);
                i += n;
                continue;
            }
        }
        if let Some((m, n)) = plain_hour(say, &low, i, beside_day, today).filter(|_| minutes.is_none()) {
            minutes = Some(m);
            i += n;
            continue;
        }
        if day.is_none() {
            if let Some((d, n, date)) = day_at(say, &low, i, today) {
                if d.is_none() {
                    words.extend(i..i + n);
                    i += n;
                    continue;
                }
                day = d;
                after_day = true;
                if let Some((_, m)) = maybe.filter(|m| minutes.is_none() && m.0 + 1 == words.len()) {
                    minutes = Some(m);
                    words.pop();
                }
                drop_joiner(&mut words, date);
                i += n;
                continue;
            }
        }
        words.push(i);
        i += 1;
    }
    let title = words.iter().map(|i| toks[*i]).collect::<Vec<_>>().join(" ").trim_matches([',', '،', ' ']).to_string();
    (!title.is_empty()).then_some(Entry { title, day: day.unwrap_or(page), minutes })
}

/// What a sum with days comes to.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Sum {
    Day(Date),
    /// So many lie between two of them.
    Days(u64),
}
/// `today + 90`, `friday - 2 days`, `24.12. - today`.
pub fn sum(text: &str, today: Date) -> Option<Sum> {
    total(&words(), text, today)
}
fn total(say: Say, text: &str, today: Date) -> Option<Sum> {
    let low: Vec<String> = narrow(text).replace('+', " + ").split_whitespace().map(|t| bare(t).to_lowercase().replace('\u{307}', "")).collect();
    // Written like this it may also be over.
    let day = |at: usize| {
        let one = iso_date(low.get(at)?).or_else(|| pointed(&low[at], today));
        one.map(|d| (d, at + 1)).or_else(|| day_at(say, &low, at, today).and_then(|(d, n, _)| Some((d?, at + n))))
    };
    let (from, at) = day(0)?;
    let sign = match low.get(at)?.as_str() {
        "+" => 1,
        "-" | "\u{2013}" | "\u{2212}" => -1,
        _ => return None,
    };
    let rest = low[at + 1..].concat();
    let (n, unit) = rest.split_at(rest.find(|c: char| !c.is_ascii_digit()).unwrap_or(rest.len()));
    if let Some(n) = n.parse().ok().filter(|n| *n < 1_000_000) {
        if matches!(unit, "" | "d" | "day" | "days") || plural(n, "day", "days").to_lowercase().replace(' ', "") == rest {
            return Some(Sum::Day(from.add(sign * n as i64)));
        }
    }
    let (to, end) = day(at + 1).filter(|_| sign < 0)?;
    (end == low.len()).then(|| Sum::Days(from.days().abs_diff(to.days())))
}

/// `24.12.`, the next one, `1.2.2027` and `2027.2.1`. Without the last point `24.12` is a number.
fn pointed(word: &str, today: Date) -> Option<Date> {
    let short = word.strip_suffix('.');
    let parts = short.unwrap_or(word).split('.').map(|p| p.parse().ok()).collect::<Option<Vec<i32>>>()?;
    let at = |y, m: i32, d: i32| valid(y, m as u8, d as u8).filter(|_| (1..=12).contains(&m) && (1..=31).contains(&d));
    match parts[..] {
        [d, m] if short.is_some() => (today.y..=today.y + 8).filter_map(|y| at(y, m, d)).find(|x| *x >= today),
        [y @ 1900..2200, m, d] | [d, m, y @ 1900..2200] => at(y, m, d),
        _ => None,
    }
}
/// A word without the signs around it: `tomorrow.`, `3pm!`, `@3pm`. The points of `p.m.` and of `3.` belong to them.
fn bare(word: &str) -> &str {
    let word = word.trim_matches([',', ';']);
    let word = word.strip_prefix('@').filter(|w| w.starts_with(|c: char| c.is_ascii_digit())).unwrap_or(word);
    let end = word.trim_end_matches(['.', '!', '?']);
    let word = word.trim_end_matches(['!', '?']);
    if word.ends_with('.') && (end.contains('.') || end.bytes().all(|b| b.is_ascii_digit())) {
        word
    } else {
        end
    }
}
/// Read full-width characters, local digits and Arabic punctuation as their ASCII equivalents.
pub(crate) fn narrow(text: &str) -> String {
    let one = |c: char| match c {
        '\u{ff01}'..='\u{ff5e}' => char::from_u32(c as u32 - 0xfee0).unwrap_or(c),
        '\u{3000}' => ' ',
        '\u{660}'..='\u{669}' | '\u{6f0}'..='\u{6f9}' => (b'0' + (c as u32 & 15) as u8) as char,
        '\u{66b}' => '.',
        '०'..='९' => (b'0' + (c as u32 - '०' as u32) as u8) as char,
        '০'..='৯' => (b'0' + (c as u32 - '০' as u32) as u8) as char,
        '،' => ',',
        '؛' => ';',
        c => c,
    };
    text.chars().map(one).collect()
}
/// `timer 25`, `minutnik 1h 30m`, `10分タイマー` → seconds. The word may be of any language, nothing else is written like this.
pub fn timer(text: &str) -> Option<i64> {
    let text = narrow(text.trim()).to_lowercase();
    locales().iter().map(Locale::words).find_map(|w| {
        // Take the longest match. 计时 also starts 计时器 and ends 倒计时.
        let rest = w
            .timer
            .iter()
            .filter_map(|t| {
                let behind = text.strip_prefix(t).filter(|r| w.no_spaces || r.starts_with(char::is_whitespace));
                behind.or_else(|| text.strip_suffix(t).filter(|_| w.no_spaces))
            })
            .min_by_key(|r| r.len())?;
        length(&[words(), vec![w]].concat(), rest)
    })
}
/// `25`, `10m`, `1h 30`, `1h 30m 15s`, `90s`, `1:30`, `1:30:00` → seconds.
pub fn duration(text: &str) -> Option<i64> {
    length(&words(), &narrow(text))
}
fn length(say: Say, text: &str) -> Option<i64> {
    let t = text.trim().to_lowercase();
    // Reject negative lengths instead of losing a minus or reading "1:-30" as 30 seconds.
    if t.contains(['-', '−']) {
        return None;
    }
    if let Ok(m) = t.parse::<i64>() {
        return (1..=1440).contains(&m).then(|| m * 60);
    }
    if t.contains(':') {
        let parts = t.split(':').map(|p| p.trim().parse::<i64>().ok()).collect::<Option<Vec<_>>>()?;
        let v = match parts[..] {
            [m, s @ 0..60] => m.checked_mul(60)?.checked_add(s)?,
            [h, m @ 0..60, s @ 0..60] => h.checked_mul(3600)?.checked_add(m * 60 + s)?,
            _ => return None,
        };
        return (v > 0 && v <= DAY_MAX).then_some(v);
    }
    let (mut total, mut num) = (0i64, String::new());
    let mut unit = String::new();
    let mut last_k = 0i64;
    let mut flush = |num: &mut String, unit: &mut String| -> Option<()> {
        if num.is_empty() && unit.is_empty() {
            return Some(());
        }
        let k = match unit.as_str() {
            // The unit after the last one goes without saying.
            "" if last_k == 3600 => 60,
            "" if last_k == 60 => 1,
            // Only letters were collected below.
            u if spelled(say, |w| &w.hours, u) => 3600,
            u if spelled(say, |w| &w.minutes, u) => 60,
            u if spelled(say, |w| &w.seconds, u) => 1,
            _ => return None,
        };
        last_k = k;
        let secs = (num.replace(',', ".").parse::<f64>().ok()? * k as f64).round();
        if !(0.0..=DAY_MAX as f64).contains(&secs) {
            return None;
        }
        total = total.checked_add(secs as i64)?;
        num.clear();
        unit.clear();
        Some(())
    };
    let mut last = ' ';
    let mut chars = t.chars().peekable();
    while let Some(c) = chars.next() {
        let before = std::mem::replace(&mut last, c);
        // A fraction can start a number (".5h", "1h .5m"), but the comma in "1h,30m" separates units.
        let fraction = matches!(c, '.' | ',') && before.is_whitespace() && chars.peek().is_some_and(char::is_ascii_digit);
        if c.is_ascii_digit() || fraction {
            if !unit.is_empty() {
                flush(&mut num, &mut unit)?;
            } else if !num.is_empty() && before.is_whitespace() {
                return None;
            }
            num.push(c);
        } else if matches!(c, '.' | ',') && !num.is_empty() && unit.is_empty() {
            // "1.5h", or "2,5 min" the way it is written in Polish.
            num.push(c);
        } else if c.is_alphabetic() {
            unit.push(c);
        } else if !c.is_whitespace() && !num.is_empty() && unit.is_empty() {
            // "5-10 min" is not 510 of them.
            return None;
        }
    }
    flush(&mut num, &mut unit)?;
    (total > 0 && total <= DAY_MAX).then_some(total)
}
const DAY_MAX: i64 = 86_400;

#[cfg(test)]
mod tests {
    use super::*;
    fn say(codes: &[&str]) -> Vec<&'static Words> {
        codes.iter().map(|c| crate::i18n::find(c).unwrap().words()).collect()
    }
    fn some() -> Vec<&'static Words> {
        say(&["en", "pl", "ru"])
    }
    #[test]
    fn understands() {
        let t = Date::new(2026, 12, 24); // Thursday
        let p = |s: &str| read(&some(), s, t, t).map(|e| (e.title, e.day, e.minutes));
        assert_eq!(p("Dentist 3pm"), Some(("Dentist".into(), t, Some(900))));
        assert_eq!(p("Dentist at 3 pm tomorrow"), Some(("Dentist".into(), t.add(1), Some(900))));
        assert_eq!(p("Call tomorrow 00:-5"), Some(("Call 00:-5".into(), t.add(1), None)));
        assert_eq!(p("Call tomorrow 10:+5"), Some(("Call 10:+5".into(), t.add(1), None)));
        assert_eq!(p("Call tomorrow 00:05"), Some(("Call".into(), t.add(1), Some(5))));
        assert_eq!(p("Dentist at 3 pm, room 5"), Some(("Dentist room 5".into(), t, Some(900))), "as with \"3pm,\"");
        assert_eq!(p("Dentysta jutro o 15:30"), Some(("Dentysta".into(), t.add(1), Some(930))));
        assert_eq!(p("Call Sam on Friday"), Some(("Call Sam".into(), t.add(1), None)));
        assert_eq!(p("Obiad w czwartek 12.00"), Some(("Obiad".into(), t.add(7), Some(720))));
        assert_eq!(p("Стоматолог завтра в 15:30"), Some(("Стоматолог".into(), t.add(1), Some(930))));
        assert_eq!(p("Обед сегодня в 13:00"), Some(("Обед".into(), t, Some(780))));
        assert_eq!(p("Звонок послезавтра"), Some(("Звонок".into(), t.add(2), None)));
        assert_eq!(p("Обед в четверг 12:00"), Some(("Обед".into(), t.add(7), Some(720))));
        for (name, ahead) in [("понедельник", 4), ("вторник", 5), ("среду", 6), ("пятницу", 1), ("субботу", 2), ("воскресенье", 3)] {
            assert_eq!(p(&format!("Звонок в {name}")), Some(("Звонок".into(), t.add(ahead), None)));
        }
        assert_eq!(p("Buy 2 tickets"), Some(("Buy 2 tickets".into(), t, None)));
        assert_eq!(p("15:00"), None);
        assert_eq!(p("  "), None);
    }
    #[test]
    fn a_price_is_not_a_time() {
        let t = Date::new(2026, 12, 24); // Thursday
        let p = |s: &str| read(&some(), s, t, t).map(|e| (e.title, e.day, e.minutes)).unwrap();
        assert_eq!(p("Pay 12.50"), ("Pay 12.50".into(), t, None));
        assert_eq!(p("Pay 12.50 on Friday"), ("Pay 12.50".into(), t.add(1), None));
        assert_eq!(p("Pay 12.50 at 15:00"), ("Pay 12.50".into(), t, Some(900)));
        assert_eq!(p("Spend it on 12.50"), ("Spend it on 12.50".into(), t, None));
        assert_eq!(p("Obiad o 12.30"), ("Obiad".into(), t, Some(750)));
        assert_eq!(p("Lunch at 12.30"), ("Lunch".into(), t, Some(750)));
        assert_eq!(p("Lunch tomorrow at 12.30"), ("Lunch".into(), t.add(1), Some(750)));
        assert_eq!(p("Lunch tomorrow 12.30"), ("Lunch".into(), t.add(1), Some(750)));
        assert_eq!(p("Lunch 12.30 tomorrow"), ("Lunch".into(), t.add(1), Some(750)));
        assert_eq!(p("Lunch 3.30pm"), ("Lunch".into(), t, Some(930)));
        assert_eq!(p("Lunch 3.30 pm"), ("Lunch".into(), t, Some(930)));
    }
    #[test]
    fn short_day_names_only_where_a_day_is_meant() {
        let t = Date::new(2026, 12, 24); // Thursday
        let p = |s: &str| read(&some(), s, t, t).map(|e| (e.title, e.day, e.minutes));
        // After a joiner.
        assert_eq!(p("Call Sam on fri"), Some(("Call Sam".into(), t.add(1), None)));
        assert_eq!(p("Kino w pt"), Some(("Kino".into(), t.add(1), None)));
        // Not the first word, and nothing but a time after it.
        assert_eq!(p("Dentist sat 3pm"), Some(("Dentist".into(), t.add(2), Some(900))));
        assert_eq!(p("Dentist sat 3 pm"), Some(("Dentist".into(), t.add(2), Some(900))));
        assert_eq!(p("Dentysta sob 15:30"), Some(("Dentysta".into(), t.add(2), Some(930))));
        assert_eq!(p("Dentist sat"), Some(("Dentist".into(), t.add(2), None)));
        // Also with the word that belongs to the time.
        for (text, ahead, time) in [
            ("Dentist wed at 3pm", 6, 900),
            ("Dentist fri @ 3:30 pm", 1, 930),
            ("Dentist mon at 9", 4, 540),
            ("Dentist mon at 9 am", 4, 540),
            ("Dentist fri at noon", 1, 720),
            ("Dentist pt o 15:30", 1, 930),
        ] {
            assert_eq!(p(text), Some(("Dentist".into(), t.add(ahead), Some(time))), "{text}");
        }
        assert_eq!(p("They sat at 5 tables"), Some(("They sat at 5 tables".into(), t, None)));
        assert_eq!(p("They wed at 3pm in Vegas"), Some(("They wed in Vegas".into(), t, Some(900))));
        // Ordinary words.
        assert_eq!(p("Watch the sun rise"), Some(("Watch the sun rise".into(), t, None)));
        assert_eq!(p("Watch the sun"), Some(("Watch the sun".into(), t, None)));
        assert_eq!(p("Get wed in Vegas"), Some(("Get wed in Vegas".into(), t, None)));
        assert_eq!(p("Sat exam"), Some(("Sat exam".into(), t, None)));
        // Full names keep working anywhere.
        assert_eq!(p("Saturday brunch"), Some(("brunch".into(), t.add(2), None)));
        assert_eq!(p("Brunch the saturday"), Some(("Brunch the".into(), t.add(2), None)));
    }
    #[test]
    fn the_part_of_a_day_before_its_hour() {
        let t = Date::new(2026, 12, 24); // Thursday
        let all = [
            ("sv", "Bio imorgon kväll kl 8", "Bio", 1, 1200),
            ("da", "Biograf i morgen aften kl. 8", "Biograf", 1, 1200),
            ("nb", "Kino i morgen kveld kl 8:30", "Kino", 1, 1230),
            ("uk", "Кіно завтра ввечері о 7:30", "Кіно", 1, 1170),
            ("uk", "Лікар завтра вранці о 9", "Лікар", 1, 540),
            ("fi", "Elokuva huomenna illalla klo 8", "Elokuva", 1, 1200),
            ("ro", "Film mâine seara la 8", "Film", 1, 1200),
            ("el", "Σινεμά αύριο το βράδυ στις 8", "Σινεμά", 1, 1200),
            ("tr", "Sinema yarın akşam saat 8:30", "Sinema", 1, 1230),
            ("hr", "Kino sutra navečer u 8", "Kino", 1, 1200),
            ("bg", "Кино утре вечерта в 8", "Кино", 1, 1200),
            ("sk", "Kino zajtra večer o 8:30", "Kino", 1, 1230),
            ("et", "Kino homme õhtul kell 8", "Kino", 1, 1200),
            ("en", "I am at 5:30 with Bob", "I am with Bob", 0, 330),
        ];
        for (code, text, title, ahead, minutes) in all {
            let e = read(&say(&["en", code]), text, t, t).unwrap();
            assert_eq!((e.title.as_str(), e.day, e.minutes), (title, t.add(ahead), Some(minutes)), "{text}");
        }
    }
    #[test]
    fn other_languages() {
        let t = Date::new(2026, 12, 24); // Thursday
        let all = [
            ("de", "Zahnarzt morgen um 15 Uhr", "Zahnarzt", 1, Some(900)),
            ("de", "Zahnarzt übermorgen 15 Uhr 30", "Zahnarzt", 2, Some(930)),
            ("de", "Essen am Samstag 12.30 Uhr", "Essen", 2, Some(750)),
            ("de", "Arzt am 3 Mai", "Arzt", 130, None),
            ("de", "Am 3. Mai zum Arzt", "zum Arzt", 130, None),
            ("de", "Am 3 Aufgaben arbeiten morgen", "Am 3 Aufgaben arbeiten", 1, None),
            ("de", "Say I am 5 minutes late", "Say I am 5 minutes late", 0, None),
            ("de", "Zahnarzt morgen 10 am", "Zahnarzt", 1, Some(600)),
            ("ko", "치과 PM 3시", "치과", 0, Some(900)),
            ("ko", "치과 AM 12:00", "치과", 0, Some(0)),
            ("ja", "PM 3:00 歯医者", "歯医者", 0, Some(900)),
            ("de", "Kino Sa 20 Uhr", "Kino", 2, Some(1200)),
            ("de", "Film heute Abend um 8:30", "Film", 0, Some(1230)),
            ("de", "Was tun", "Was tun", 0, None),
            // Arabic says the time of day with the article: "3 العصر" is three in the afternoon.
            ("ar", "اجتماع الخميس 3 العصر", "اجتماع", 7, Some(900)),
            ("ar", "تمرين بكرة الساعة 7 الصبح", "تمرين", 1, Some(420)),
            ("ar", "قهوة 11 الصبح", "قهوة", 0, Some(660)),
            ("ar", "عشاء 8 بالليل", "عشاء", 0, Some(1200)),
            ("ar", "زيارة 11 قبل الظهر", "زيارة", 0, Some(660)),
            ("ar", "غداء 2 بعد الضهر", "غداء", 0, Some(840)),
            ("ar", "تمرين بكرة 6 الفجر", "تمرين", 1, Some(360)),
            ("ru", "Фильм сегодня вечером в 8:30", "Фильм", 0, Some(1230)),
            ("pl", "Film dziś wieczorem o 8:30", "Film", 0, Some(1230)),
            ("fr", "Dentiste demain à 15h30", "Dentiste", 1, Some(930)),
            ("fr", "déjeuner 13h", "déjeuner", 0, Some(780)),
            ("fr", "Appeler Luc après-demain", "Appeler Luc", 2, None),
            ("fr", "Dîner samedi 20 h", "Dîner", 2, Some(1200)),
            // "mon" is Monday in English, "à" stands before a day in French. Together they are no day.
            ("fr", "Téléphoner à mon frère", "Téléphoner à mon frère", 0, None),
            ("fr", "Passer à mon bureau demain à 15h", "Passer à mon bureau", 1, Some(900)),
            ("fr", "Dentiste le mar à 15h", "Dentiste", 5, Some(900)),
            ("fr", "Dentist on mon", "Dentist", 4, None),
            ("fr", "Sport après demain 18h", "Sport", 2, Some(1080)),
            ("fr", "Dîner ce soir 8h", "Dîner", 0, Some(1200)),
            ("fr", "Dîner ce soir à 8", "Dîner", 0, Some(1200)),
            ("fr", "Dîner 8h du soir", "Dîner", 0, Some(1200)),
            ("fr", "Dentiste demain matin 9h", "Dentiste", 1, Some(540)),
            ("fr", "Dîner ce soir 6 personnes", "Dîner ce soir 6 personnes", 0, None),
            ("fr", "Aller à la mer", "Aller à la mer", 0, None),
            ("fr", "Dentiste mer 15h", "Dentiste", 6, Some(900)),
            ("es", "Dentista mañana a las 15:30", "Dentista", 1, Some(930)),
            ("es", "Dentista mañana a las 3:30 p. m.", "Dentista", 1, Some(930)),
            ("es", "Dentista 12:15 a. m.", "Dentista", 0, Some(15)),
            ("es", "Dentista pasado mañana a las 9", "Dentista", 2, Some(540)),
            ("es", "Comer el sábado 14:00", "Comer", 2, Some(840)),
            ("es", "Película esta noche a las 8", "Película", 0, Some(1200)),
            ("es", "Cena a las 9 de la noche", "Cena", 0, Some(1260)),
            ("it", "Dentista domani alle ore 15:30", "Dentista", 1, Some(930)),
            ("it", "Film stasera alle 8:30", "Film", 0, Some(1230)),
            ("it", "Cena sabato alle 20:00", "Cena", 2, Some(1200)),
            ("pt", "Dentista amanhã às 15h30", "Dentista", 1, Some(930)),
            ("pt", "Ligar depois de amanhã às 9h", "Ligar", 2, Some(540)),
            ("pt", "Jantar no sábado 20:00", "Jantar", 2, Some(1200)),
            ("pt", "A segunda parte", "A segunda parte", 0, None),
            ("pt", "Depois de amanhã, 9h dentista", "dentista", 2, Some(540)),
            ("pt", "Ligar depois de comer", "Ligar depois de comer", 0, None),
            ("pt", "Filme hoje à noite às 8:30", "Filme", 0, Some(1230)),
            ("pt", "Dentista 9h amanhã", "Dentista", 1, Some(540)),
            ("cs", "Zubař zítra v 15:30", "Zubař", 1, Some(930)),
            ("cs", "Film dnes večer v 8:30", "Film", 0, Some(1230)),
            ("cs", "Oběd v sobotu 12:00", "Oběd", 2, Some(720)),
            ("hu", "Fogorvos holnap 15 óra", "Fogorvos", 1, Some(900)),
            ("hu", "Ebéd szombaton 12:30", "Ebéd", 2, Some(750)),
            ("hu", "Holnapután hívd Annát", "hívd Annát", 2, None),
            ("tr", "Dişçi yarın 15:30'da", "Dişçi", 1, Some(930)),
            ("tr", "Yemek cumartesi saat 13:00", "Yemek", 2, Some(780)),
            ("tr", "Yemek akşam 8", "Yemek", 0, Some(1200)),
            ("tr", "Bu akşam 9'da dizi", "dizi", 0, Some(1260)),
            ("tr", "Akşam 9 buçukta dizi", "dizi", 0, Some(1290)),
            ("tr", "Akşam 8 de dizi", "dizi", 0, Some(1200)),
            ("tr", "Akşam 8de dizi", "dizi", 0, Some(1200)),
            ("tr", "Yarın sabah 9'da toplantı", "toplantı", 1, Some(540)),
            ("tr", "Yarın 15:30 da dişçi", "dişçi", 1, Some(930)),
            ("tr", "Cumartesi akşamı 8'de sinema", "sinema", 2, Some(1200)),
            ("tr", "Dişçi yarın saat 3'te", "Dişçi", 1, Some(900)),
            ("tr", "Dişçi yarın saat 3 buçukta", "Dişçi", 1, Some(930)),
            ("tr", "Dişçi saat 9 buçukta", "Dişçi", 0, Some(570)),
            ("tr", "Yarın saat 15 te dişçi", "dişçi", 1, Some(900)),
            ("tr", "Dişçi saat 15te", "Dişçi", 0, Some(900)),
            ("tr", "Cumartesi günü sinema", "sinema", 2, None),
            ("tr", "Dişçi bu cuma", "Dişçi", 1, None),
            ("tr", "Dişçi önümüzdeki salı günü", "Dişçi", 5, None),
            ("tr", "Ödevi yarına yap", "Ödevi yap", 1, None),
            ("tr", "DİŞÇİ PAZARTESİ 15:00", "DİŞÇİ", 4, Some(900)),
            ("tr", "5 de elma al", "5 de elma al", 0, None),
            ("tr", "3 buçuk kilo elma al", "3 buçuk kilo elma al", 0, None),
            ("tr", "2 saat 10 dakika çalış", "2 saat 10 dakika çalış", 0, None),
            ("tr", "Saat 3 tane al", "Saat 3 tane al", 0, None),
            ("tr", "Bu kitabı oku", "Bu kitabı oku", 0, None),
            ("tr", "Annemi ara öbür gün", "Annemi ara", 2, None),
            ("ar", "طبيب الأسنان غدًا الساعة 3 مساءً", "طبيب الأسنان", 1, Some(900)),
            ("ar", "طبيب الأسنان بعد غد 15:30", "طبيب الأسنان", 2, Some(930)),
            ("ar", "غداء يوم السبت الساعة ١٣:٠٠", "غداء", 2, Some(780)),
            ("ar", "اجتماع غدا، 10 صباحا", "اجتماع", 1, Some(600)),
            ("ar", "اجتماع الساعة 9 ونصف", "اجتماع", 0, Some(570)),
            ("ar", "غداء غدًا ظهرًا", "غداء", 1, Some(720)),
            ("ar", "صلاة 1 ظهرا", "صلاة", 0, Some(780)),
            ("ar", "اتصل بالأم في الاحد", "اتصل بالأم", 3, None),
            ("ar", "طبيب 5 يناير", "طبيب", 12, None),
            ("ar", "طبيب ٥ كانون الثاني الساعة ٣ م", "طبيب", 12, Some(900)),
            ("ar", "شراء 3 تفاحات", "شراء 3 تفاحات", 0, None),
            ("ar", "الساعة 3 وربع", "الساعة 3 وربع", 0, None),
            ("fa", "دندان‌پزشک فردا ساعت ۱۵:۳۰", "دندان‌پزشک", 1, Some(930)),
            ("fa", "ناهار شنبه ساعت 1 بعد از ظهر", "ناهار", 2, Some(780)),
            ("fa", "جلسه پس‌فردا 9 صبح", "جلسه", 2, Some(540)),
            ("fa", "جلسه فردا ساعت 5", "جلسه", 1, Some(1020)),
            ("fa", "جلسه ساعت 5 و نیم", "جلسه", 0, Some(1050)),
            ("fa", "ناهار فردا ظهر", "ناهار", 1, Some(720)),
            ("fa", "تماس در سه شنبه", "تماس", 5, None),
            ("fa", "دندان‌پزشک ۵ ژانویه", "دندان‌پزشک", 12, None),
            ("fa", "خرید ۳ سیب", "خرید ۳ سیب", 0, None),
            ("vi", "Nha sĩ ngày mai lúc 15h30", "Nha sĩ", 1, Some(930)),
            ("vi", "Ăn trưa thứ bảy 12 giờ", "Ăn trưa", 2, Some(720)),
            ("vi", "Phim tối nay lúc 8:30", "Phim", 0, Some(1230)),
            ("vi", "Họp 3 giờ chiều", "Họp", 0, Some(900)),
            ("vi", "Họp 3 giờ rưỡi chiều", "Họp", 0, Some(930)),
            ("vi", "Phim đêm nay lúc 9", "Phim", 0, Some(1260)),
            ("ko", "내일 오후 3시 치과", "치과", 1, Some(900)),
            ("ko", "토요일 12시 30분 점심", "점심", 2, Some(750)),
            ("ko", "영화 오늘 밤 8시", "영화", 0, Some(1200)),
            ("ko", "내일 15:30에 치과", "치과", 1, Some(930)),
            ("ko", "토요일 12시 30분에 점심", "점심", 2, Some(750)),
            ("ko", "내일 오후 3시 30분에 치과", "치과", 1, Some(930)),
            ("ko", "내일 오후 3시 반에 치과", "치과", 1, Some(930)),
            ("zh-cn", "明天下午3点看牙医", "看牙医", 1, Some(900)),
            ("zh-cn", "周六12点半午餐", "午餐", 2, Some(750)),
            ("zh-cn", "后天 15：30 开会", "开会", 2, Some(930)),
            ("zh-cn", "今晚8点看电影", "看电影", 0, Some(1200)),
            ("zh-cn", "买2张票", "买2张票", 0, None),
            ("zh-tw", "明天下午3點30分看牙醫", "看牙醫", 1, Some(930)),
            ("zh-tw", "今晚8點看電影", "看電影", 0, Some(1200)),
            ("zh-tw", "看牙醫 星期六 15:30", "看牙醫", 2, Some(930)),
            ("ja", "明日の15時に歯医者", "歯医者", 1, Some(900)),
            ("ja", "明後日 15時30分 会議", "会議", 2, Some(930)),
            ("ja", "土曜日に買い物", "買い物", 2, None),
            ("ja", "午後３時に電話", "電話", 0, Some(900)),
            ("ja", "明日の会議の資料", "明日の会議の資料", 0, None),
            ("ja", "今夜8時に映画", "映画", 0, Some(1200)),
            ("ja", "今日中に返事", "今日中に返事", 0, None),
            ("uk", "Стоматолог завтра о 15:30", "Стоматолог", 1, Some(930)),
            ("uk", "Обід у суботу о 12:00", "Обід", 2, Some(720)),
            ("uk", "Фільм сьогодні ввечері о 8", "Фільм", 0, Some(1200)),
            ("uk", "Кіно післязавтра о 8 вечора", "Кіно", 2, Some(1200)),
            ("ca", "Dentista demà a les 15:30", "Dentista", 1, Some(930)),
            ("ca", "Dentista demà a les 3:30 p. m.", "Dentista", 1, Some(930)),
            ("ca", "Dentista 12:15 a. m.", "Dentista", 0, Some(15)),
            ("ca", "Dinar dissabte a les 14:00", "Dinar", 2, Some(840)),
            ("ca", "Sopar a les 9 del vespre", "Sopar", 0, Some(1260)),
            ("ca", "Dentista el 3 de maig", "Dentista", 130, None),
            ("ca", "Cinema aquest vespre a les 8", "Cinema", 0, Some(1200)),
            ("ca", "Metge el 5 d'abril", "Metge", 102, None),
            ("id", "Dokter gigi besok jam 15:30", "Dokter gigi", 1, Some(930)),
            ("id", "Makan siang hari Sabtu pukul 12:00", "Makan siang", 2, Some(720)),
            ("id", "Film malam ini pukul 8", "Film", 0, Some(1200)),
            ("id", "Makan malam jam 8 malam", "Makan malam", 0, Some(1200)),
            ("sk", "Zubár zajtra o 15:30", "Zubár", 1, Some(930)),
            ("sk", "Obed v sobotu o 12:00", "Obed", 2, Some(720)),
            ("sk", "Film dnes večer o 8", "Film", 0, Some(1200)),
            ("sk", "Zubár 3. mája", "Zubár", 130, None),
            ("bn", "ডেন্টিস্ট আগামীকাল 15:30", "ডেন্টিস্ট", 1, Some(930)),
            ("bn", "সিনেমা আজ রাতে 8:30", "সিনেমা", 0, Some(1230)),
            ("bn", "শনিবার বিকাল 3টায় মিটিং", "মিটিং", 2, Some(900)),
            ("th", "พรุ่งนี้ 15:30 หมอฟัน", "หมอฟัน", 1, Some(930)),
            ("th", "ดูหนัง คืนนี้ 8:30", "ดูหนัง", 0, Some(1230)),
            ("th", "ประชุม พรุ่งนี้ เวลา 9:00", "ประชุม", 1, Some(540)),
            ("kk", "Тіс дәрігері ертең сағат 15:30-да", "Тіс дәрігері", 1, Some(930)),
            ("kk", "Түскі ас сенбіде 12:00", "Түскі ас", 2, Some(720)),
            ("kk", "Фильм бүгін кешке 8:30", "Фильм", 0, Some(1230)),
            ("kk", "Кездесу 3 мамырда", "Кездесу", 130, None),
            ("nl", "Tandarts morgen om 15 uur", "Tandarts", 1, Some(900)),
            ("nl", "Lunch zaterdag om 12:30", "Lunch", 2, Some(750)),
            ("nl", "Tandarts op 3 mei", "Tandarts", 130, None),
            ("nl", "Film vanavond om 8", "Film", 0, Some(1200)),
            ("nl", "Eten om 8 uur 's avonds", "Eten", 0, Some(1200)),
            ("sv", "Tandläkare imorgon kl 15:30", "Tandläkare", 1, Some(930)),
            ("sv", "Lunch på lördag klockan 12", "Lunch", 2, Some(720)),
            ("sv", "Film i kväll kl. 8.30", "Film", 0, Some(1230)),
            ("sv", "Tandläkare den 3 maj", "Tandläkare", 130, None),
            ("da", "Tandlæge i morgen kl. 15:30", "Tandlæge", 1, Some(930)),
            ("da", "Frokost på lørdag kl. 12", "Frokost", 2, Some(720)),
            ("da", "Film i aften kl. 8", "Film", 0, Some(1200)),
            ("da", "Tandlæge den 3. maj", "Tandlæge", 130, None),
            ("nb", "Tannlege i overmorgen klokka 9:00", "Tannlege", 2, Some(540)),
            ("nb", "Lunsj på lørdag kl. 12", "Lunsj", 2, Some(720)),
            ("nb", "Film i kveld kl. 8", "Film", 0, Some(1200)),
            ("nb", "Tannlege 3. mai", "Tannlege", 130, None),
            ("fi", "Hammaslääkäri huomenna klo 15:30", "Hammaslääkäri", 1, Some(930)),
            ("fi", "Lounas lauantaina klo 12", "Lounas", 2, Some(720)),
            ("fi", "Elokuva tänä iltana klo 8", "Elokuva", 0, Some(1200)),
            ("fi", "Hammaslääkäri 3. toukokuuta", "Hammaslääkäri", 130, None),
            ("el", "Οδοντίατρος αύριο στις 15:30", "Οδοντίατρος", 1, Some(930)),
            ("el", "Φαγητό το Σάββατο στις 14:00", "Φαγητό", 2, Some(840)),
            ("el", "Ταινία απόψε στις 8", "Ταινία", 0, Some(1200)),
            ("el", "Οδοντίατρος στις 3 Μαΐου", "Οδοντίατρος", 130, None),
            ("ro", "Dentist mâine la ora 15:30", "Dentist", 1, Some(930)),
            ("ro", "Prânz sâmbătă la 12:30", "Prânz", 2, Some(750)),
            ("ro", "Film diseară la 8", "Film", 0, Some(1200)),
            ("ro", "Dentist pe 3 mai", "Dentist", 130, None),
            ("bg", "Зъболекар утре в 15:30", "Зъболекар", 1, Some(930)),
            ("bg", "Обяд в събота от 12:30", "Обяд", 2, Some(750)),
            ("bg", "Филм тази вечер в 8", "Филм", 0, Some(1200)),
            ("bg", "Зъболекар на 3 май", "Зъболекар", 130, None),
            ("hr", "Zubar sutra u 15:30", "Zubar", 1, Some(930)),
            ("hr", "Ručak u subotu u 12:30", "Ručak", 2, Some(750)),
            ("hr", "Film večeras u 8", "Film", 0, Some(1200)),
            ("hr", "Zubar 3. svibnja", "Zubar", 130, None),
            ("sr", "Zubar prekosutra u 15:30", "Zubar", 2, Some(930)),
            ("sr", "Ручак у суботу у 12:30", "Ручак", 2, Some(750)),
            ("sr", "Филм вечерас у 8", "Филм", 0, Some(1200)),
            ("sr", "Zubar 3. maja", "Zubar", 130, None),
            ("sl", "Zobar jutri ob 15:30", "Zobar", 1, Some(930)),
            ("sl", "Kosilo v soboto ob 12:30", "Kosilo", 2, Some(750)),
            ("sl", "Film nocoj ob 8", "Film", 0, Some(1200)),
            ("sl", "Zobar 3. maja", "Zobar", 130, None),
            ("lt", "Odontologas rytoj 15:30", "Odontologas", 1, Some(930)),
            ("lt", "Pietūs šeštadienį 12 val.", "Pietūs", 2, Some(720)),
            ("lt", "Filmas šiandien vakare 8:30", "Filmas", 0, Some(1230)),
            ("lt", "Odontologas gegužės 3 d.", "Odontologas", 130, None),
            ("lv", "Zobārsts rīt plkst. 15:30", "Zobārsts", 1, Some(930)),
            ("lv", "Pusdienas sestdien plkst. 12", "Pusdienas", 2, Some(720)),
            ("lv", "Filma šovakar plkst. 8", "Filma", 0, Some(1200)),
            ("lv", "Zobārsts 3. maijā", "Zobārsts", 130, None),
            ("et", "Hambaarst homme kell 15:30", "Hambaarst", 1, Some(930)),
            ("et", "Lõuna laupäeval kell 12", "Lõuna", 2, Some(720)),
            ("et", "Film täna õhtul kell 8", "Film", 0, Some(1200)),
            ("et", "Hambaarst 3. mail", "Hambaarst", 130, None),
            ("hi", "दंत चिकित्सक कल 15:30", "दंत चिकित्सक", 1, Some(930)),
            ("hi", "शनिवार को दोपहर 3 बजे मीटिंग", "मीटिंग", 2, Some(900)),
            ("hi", "दंत चिकित्सक 3 मई को", "दंत चिकित्सक", 130, None),
            ("hi", "फ़िल्म आज शाम 8:30 बजे", "फ़िल्म", 0, Some(1230)),
            ("hi", "सोमवार को मीटिंग", "मीटिंग", 4, None),
        ];
        let wrong = all.iter().filter_map(|(code, text, title, ahead, time)| {
            let e = read(&say(&["en", code]), text, t, t)?;
            let got = (e.title.as_str(), e.day.days() - t.days(), e.minutes);
            (got != (*title, *ahead, *time)).then(|| format!("{code}: {text} -> {got:?}"))
        });
        assert_eq!(wrong.collect::<Vec<_>>(), Vec::<String>::new());
    }
    #[test]
    fn signs_around_a_day_and_a_time() {
        let t = Date::new(2026, 12, 26); // Saturday
        let p = |s: &str| read(&some(), s, t, t).map(|e| (e.title, e.day.days() - t.days(), e.minutes)).unwrap();
        for s in ["Dentist 3 p.m.", "Dentist 3p.m.", "Dentist 3 p.m., please", "Dentist @3pm", "Dentist @ 3pm", "Dentist 3pm.", "Dentist 3pm!"] {
            assert_eq!((p(s).1, p(s).2), (0, Some(900)), "{s}");
        }
        assert_eq!(p("Dentist 3 p.m."), ("Dentist".into(), 0, Some(900)));
        assert_eq!(p("Dentist @3pm"), ("Dentist".into(), 0, Some(900)));
        assert_eq!(p("Dentist 9 a.m. tomorrow"), ("Dentist".into(), 1, Some(540)));
        assert_eq!(p("Dentist tomorrow at 5 a.m.!"), ("Dentist".into(), 1, Some(300)));
        assert_eq!(p("Dentist 3p.m.?"), ("Dentist".into(), 0, Some(900)));
        assert_eq!(p("Dentist tomorrow!. 3pm!."), ("Dentist".into(), 1, Some(900)));
        assert_eq!(p("Dentist tomorrow."), ("Dentist".into(), 1, None));
        assert_eq!(p("Dentist day after tomorrow"), ("Dentist".into(), 2, None));
        assert_eq!(p("Dentist the day after tomorrow at 3 p.m."), ("Dentist".into(), 2, Some(900)));
        assert_eq!(p("The day after tomorrow exam"), ("exam".into(), 2, None));
        assert_eq!(p("Dentist tomorrow! Bring the card."), ("Dentist Bring the card.".into(), 1, None));
        assert_eq!(p("Write to sam@3pm.com"), ("Write to sam@3pm.com".into(), 0, None));
        assert_eq!(p("Pay 12.50."), ("Pay 12.50.".into(), 0, None));
        assert_eq!(p("Read chapter 3."), ("Read chapter 3.".into(), 0, None));
    }
    #[test]
    fn an_hour_beside_a_day() {
        let t = Date::new(2026, 12, 26); // Saturday
        let p = |s: &str| read(&some(), s, t, t).map(|e| (e.title, e.day.days() - t.days(), e.minutes)).unwrap();
        for (text, title, ahead, time) in [
            ("Dentist tomorrow at 5", "Dentist", 1, Some(1020)),
            ("Dentist tomorrow @ 5", "Dentist", 1, Some(1020)),
            ("Dentist at 5 tomorrow", "Dentist", 1, Some(1020)),
            ("Dentist at 5 on Monday", "Dentist", 2, Some(1020)),
            ("Tomorrow at 9 dentist", "dentist", 1, Some(540)),
            ("Dentist on Monday at 10.", "Dentist", 2, Some(600)),
            ("Call Sam at 3", "Call Sam", 0, Some(900)),
            ("Dentist tomorrow at 5 pm", "Dentist", 1, Some(1020)),
            ("Dentist tomorrow at 5:30pm", "Dentist", 1, Some(1050)),
            ("Movie tonight at 8", "Movie", 0, Some(1200)),
            ("Tonight at 8 movie", "movie", 0, Some(1200)),
            ("Movie at 8 tonight", "Movie", 0, Some(1200)),
            ("Movie tonight 8pm", "Movie", 0, Some(1200)),
            ("Movie tonight at 8:30", "Movie", 0, Some(1230)),
            ("Movie tonight 8:30", "Movie", 0, Some(1230)),
            ("Movie at 8:30 tonight", "Movie", 0, Some(1230)),
            ("Movie tonight at 8.30", "Movie", 0, Some(1230)),
            ("Tonight dinner with Ann at 7:15", "dinner with Ann", 0, Some(1155)),
            ("Movie tonight 20:30", "Movie", 0, Some(1230)),
            ("Movie tonight at 12:15", "Movie", 0, Some(735)),
            ("Finish tonight, not at 8:30 am", "Finish not", 0, Some(510)),
            ("Movie today at 8:30", "Movie", 0, Some(510)),
            ("Run tomorrow morning at 6", "Run", 1, Some(360)),
            ("Run at 6 in the morning", "Run", 0, Some(360)),
            ("Dinner tomorrow evening at 7", "Dinner", 1, Some(1140)),
            ("Dinner 7 in the evening", "Dinner", 0, Some(1140)),
            ("Lunch at noon", "Lunch", 0, Some(720)),
            ("Lunch tomorrow at noon", "Lunch", 1, Some(720)),
            ("Lunch at noon on Friday", "Lunch", 6, Some(720)),
            ("Dinner in the evening at 7", "Dinner", 0, Some(1140)),
            ("In the evening 3 friends come", "In the evening 3 friends come", 0, None),
            ("Buy 2 evening dresses", "Buy 2 evening dresses", 0, None),
            ("Look at 5 houses", "Look at 5 houses", 0, None),
            ("Look at 5 houses tomorrow", "Look at 5 houses", 1, None),
            ("Buy 2 tickets tomorrow", "Buy 2 tickets", 1, None),
            ("Read about noon", "Read about noon", 0, None),
            ("Meet at 221 tomorrow", "Meet at 221", 1, None),
        ] {
            assert_eq!(p(text), (title.into(), ahead, time), "{text}");
        }
    }
    #[test]
    fn hours_the_way_they_are_said() {
        let t = Date::new(2026, 12, 24); // Thursday
        let all = [
            ("de", "Zahnarzt morgen um 9", "Zahnarzt", 1, Some(540)),
            ("de", "Zahnarzt am Montag um 3", "Zahnarzt", 4, Some(900)),
            ("de", "Kino heute Abend um 8", "Kino", 0, Some(1200)),
            ("de", "Kino morgen Abend um 8 Uhr", "Kino", 1, Some(1200)),
            ("de", "Kino morgen Abend 20 Uhr", "Kino", 1, Some(1200)),
            ("de", "Kino morgen um 8 Uhr abends", "Kino", 1, Some(1200)),
            ("de", "Arzt morgen früh um 8:30", "Arzt", 1, Some(510)),
            ("de", "Abends 2 Tabletten", "Abends 2 Tabletten", 0, None),
            ("de", "Um 5 Kisten bitten", "Um 5 Kisten bitten", 0, None),
            ("de", "Treffen morgen um 9 oder 10", "Treffen um 9 oder 10", 1, None),
            ("pl", "Dentysta jutro o 9", "Dentysta", 1, Some(540)),
            ("pl", "Dentysta jutro o godz. 15", "Dentysta", 1, Some(900)),
            ("pl", "Kino jutro o 8 wieczorem", "Kino", 1, Some(1200)),
            ("pl", "Kino jutro wieczorem o 8:30", "Kino", 1, Some(1230)),
            ("pl", "Dentysta jutro o 3 po południu", "Dentysta", 1, Some(900)),
            ("pl", "Rano 2 tabletki", "Rano 2 tabletki", 0, None),
            ("pl", "Artykuł o 3 miastach jutro", "Artykuł o 3 miastach", 1, None),
            ("ru", "Врач завтра в 9", "Врач", 1, Some(540)),
            ("ru", "Врач завтра в 9 утра", "Врач", 1, Some(540)),
            ("ru", "Кино завтра в 7 вечера", "Кино", 1, Some(1140)),
            ("ru", "Кино завтра в 7 часов вечера", "Кино", 1, Some(1140)),
            ("ru", "Кино завтра вечером в 7:30", "Кино", 1, Some(1170)),
            ("ru", "Обед в 2 часа дня", "Обед", 0, Some(840)),
            ("ru", "Отпуск 3 дня", "Отпуск 3 дня", 0, None),
            ("ru", "Вечером 2 таблетки", "Вечером 2 таблетки", 0, None),
            ("it", "Dentista domani alle 15", "Dentista", 1, Some(900)),
            ("it", "Dentista domani alle 9 e mezza", "Dentista", 1, Some(570)),
            ("it", "Cinema domani sera alle 8", "Cinema", 1, Some(1200)),
            ("it", "Cinema domani alle 8 di sera", "Cinema", 1, Some(1200)),
            ("it", "Dentista domani alle 3 del pomeriggio", "Dentista", 1, Some(900)),
            ("it", "Lavoro dalle 9 alle 11", "Lavoro dalle 9 alle 11", 0, None),
            ("cs", "Zubař zítra v 9", "Zubař", 1, Some(540)),
            ("cs", "Kino zítra v 8 večer", "Kino", 1, Some(1200)),
            ("cs", "Kino zítra večer v 8:30", "Kino", 1, Some(1230)),
            ("cs", "Oběd ve 2 odpoledne", "Oběd", 0, Some(840)),
            ("cs", "Večer 2 prášky", "Večer 2 prášky", 0, None),
            ("it", "Di sera 2 pastiglie", "Di sera 2 pastiglie", 0, None),
            ("pt", "Dentista amanhã às 9", "Dentista", 1, Some(540)),
            ("pt", "Dentista amanhã às 9 e meia", "Dentista", 1, Some(570)),
            ("pt", "Trabalho das 9 às 11", "Trabalho das 9 às 11", 0, None),
        ];
        for (code, text, title, ahead, minutes) in all {
            let e = read(&say(&["en", code]), text, t, t).unwrap();
            assert_eq!((e.title.as_str(), e.day, e.minutes), (title, t.add(ahead), minutes), "{text}");
        }
    }
    #[test]
    fn an_hour_on_its_own_in_spanish() {
        let t = Date::new(2026, 12, 24); // Thursday
        let all = [
            ("Dentista a las 9", "Dentista", 0, Some(540)),
            ("Dentista a las 9 mañana", "Dentista", 1, Some(540)),
            ("Dentista a las 9 el viernes", "Dentista", 1, Some(540)),
            ("Junta mañana a las 9 con Ana", "Junta con Ana", 1, Some(540)),
            ("Mañana a las 9 dentista", "dentista", 1, Some(540)),
            // The way it is said: nobody means the night.
            ("Comida mañana a la 1", "Comida", 1, Some(780)),
            ("Junta a las 3", "Junta", 0, Some(900)),
            ("Gimnasio a las 7", "Gimnasio", 0, Some(420)),
            // Counted to twenty-four.
            ("Tren a las 3 hrs", "Tren", 0, Some(180)),
            ("Tren a las 03", "Tren", 0, Some(180)),
            ("Junta mañana a las 17 horas", "Junta", 1, Some(1020)),
            // The part of the day is said in more than one way.
            ("Cena a las 9 en la noche", "Cena", 0, Some(1260)),
            ("Mañana a las 9 por la noche cena", "cena", 1, Some(1260)),
            ("Cena mañana por la noche a las 9", "Cena", 1, Some(1260)),
            ("Vuelo a las 3 de la madrugada", "Vuelo", 0, Some(180)),
            ("Comida a la 1 del mediodía", "Comida", 0, Some(780)),
            ("Junta a las 9 y media", "Junta", 0, Some(570)),
            ("Mañana a las 9 y media junta", "junta", 1, Some(570)),
            ("Cena a las 9 y media de la noche", "Cena", 0, Some(1290)),
            // What is counted, and what is not understood, stays as it is.
            ("Invitar a las 3 amigas", "Invitar a las 3 amigas", 0, None),
            ("Mañana llamar a las 2 clínicas", "llamar a las 2 clínicas", 1, None),
            ("Por la noche 3 pastillas", "Por la noche 3 pastillas", 0, None),
            ("Cambiar a la 2", "Cambiar a la 2", 0, None),
            ("Mañana a las 10 menos cuarto junta", "a las 10 menos cuarto junta", 1, None),
            ("Mañana a las 9 o 10 junta", "a las 9 o 10 junta", 1, None),
            ("Ir a las 25", "Ir a las 25", 0, None),
            ("Clase de las 9 a las 11", "Clase de las 9 a las 11", 0, None),
            ("Regar a las 7 y a las 8", "Regar a las 7 y a las 8", 0, None),
            ("Estudiar 3 y media horas", "Estudiar 3 y media horas", 0, None),
        ];
        let wrong = all.iter().filter_map(|(text, title, ahead, time)| {
            let e = read(&say(&["en", "es"]), text, t, t)?;
            let got = (e.title.as_str(), e.day.days() - t.days(), e.minutes);
            (got != (*title, *ahead, *time)).then(|| format!("{text} -> {got:?}"))
        });
        assert_eq!(wrong.collect::<Vec<_>>(), Vec::<String>::new());
    }
    #[test]
    fn noon_in_more_than_one_word() {
        let t = Date::new(2026, 12, 24); // Thursday
        let all = [
            ("nl", "Lunch morgen om twaalf uur", "Lunch", "2026-12-25", Some(720)),
            ("nl", "Lunch om twaalf uur", "Lunch", "2026-12-24", Some(720)),
            ("sk", "Stretnutie zajtra na obed", "Stretnutie", "2026-12-25", Some(720)),
            ("sk", "Kúpiť chlieb na obed", "Kúpiť chlieb na obed", "2026-12-24", None),
            ("pt", "Almoço ao meio-dia", "Almoço", "2026-12-24", Some(720)),
            ("pt", "Almoço amanhã ao meio-dia", "Almoço", "2026-12-25", Some(720)),
            ("pt", "Almoço ao meio-dia no sábado", "Almoço", "2026-12-26", Some(720)),
            ("pt", "Almoço amanhã ao meio-dia e meia", "Almoço", "2026-12-25", Some(750)),
            ("pt", "Trocar o pneu do carro ao lado", "Trocar o pneu do carro ao lado", "2026-12-24", None),
            ("pt", "Ligar para o Meio-dia Bar", "Ligar para o Meio-dia Bar", "2026-12-24", None),
        ];
        let wrong = all.iter().filter_map(|(code, text, title, day, time)| {
            let e = read(&say(&["en", code]), text, t, t)?;
            let got = (e.title.as_str(), e.day.key(), e.minutes);
            (got != (*title, day.to_string(), *time)).then(|| format!("{code}: {text} -> {got:?}"))
        });
        assert_eq!(wrong.collect::<Vec<_>>(), Vec::<String>::new());
    }
    #[test]
    fn parts_of_the_day_and_short_months_in_portuguese() {
        let t = Date::new(2026, 12, 24); // Thursday
        let all = [
            ("pt", "Dentista amanhã de manhã às 9", "Dentista", "2026-12-25", Some(540)),
            ("pt", "Jantar amanhã à noite às 8", "Jantar", "2026-12-25", Some(1200)),
            ("pt", "Jantar sábado à noite às 8:30", "Jantar", "2026-12-26", Some(1230)),
            ("pt", "Voo às 3 da madrugada", "Voo", "2026-12-24", Some(180)),
            ("pt", "Reunião 3h à tarde", "Reunião", "2026-12-24", Some(900)),
            ("pt", "Cinema amanhã 9h da noite", "Cinema", "2026-12-25", Some(1260)),
            ("pt", "Festa 31 dez", "Festa", "2026-12-31", None),
            ("pt", "Dentista 5 de fev às 15h", "Dentista", "2027-02-05", Some(900)),
            ("pt", "À noite 3 comprimidos", "À noite 3 comprimidos", "2026-12-24", None),
            ("pt", "De manhã 2 comprimidos", "De manhã 2 comprimidos", "2026-12-24", None),
            ("pt", "Ler à noite", "Ler à noite", "2026-12-24", None),
            ("pt", "Trocar 5 dez por 10", "Trocar 5 dez por 10", "2026-12-24", None),
        ];
        let wrong = all.iter().filter_map(|(code, text, title, day, time)| {
            let e = read(&say(&["en", code]), text, t, t)?;
            let got = (e.title.as_str(), e.day.key(), e.minutes);
            (got != (*title, day.to_string(), *time)).then(|| format!("{code}: {text} -> {got:?}"))
        });
        assert_eq!(wrong.collect::<Vec<_>>(), Vec::<String>::new());
    }
    #[test]
    fn this_day() {
        let t = Date::new(2026, 12, 23); // Wednesday
        let p = |s: &str| read(&some(), s, t, t).map(|e| (e.title, e.day.days() - t.days(), e.minutes)).unwrap();
        assert_eq!(p("Exam this Friday"), ("Exam".into(), 2, None));
        assert_eq!(p("This Friday exam"), ("exam".into(), 2, None));
        assert_eq!(p("Exam this Friday 3pm"), ("Exam".into(), 2, Some(900)));
        // Whether "next" skips one depends on who says it, so it is the nearest one too.
        assert_eq!(p("Exam next Friday"), ("Exam".into(), 2, None));
        assert_eq!(p("Exam on next Friday."), ("Exam".into(), 2, None));
        assert_eq!(p("Exam next fri 3pm"), ("Exam".into(), 2, Some(900)));
        assert_eq!(p("Exam next Thursday"), ("Exam".into(), 1, None));
        assert_eq!(p("Exam next Wednesday"), ("Exam".into(), 7, None));
        assert_eq!(p("Egzamin w ten piątek"), ("Egzamin".into(), 2, None));
        assert_eq!(p("Kino w tę sobotę"), ("Kino".into(), 3, None));
        assert_eq!(p("Read this tomorrow"), ("Read this".into(), 1, None));
        assert_eq!(p("Watch this sun rise"), ("Watch this sun rise".into(), 0, None));
        assert_eq!(p("Finish this report"), ("Finish this report".into(), 0, None));
        assert_eq!(p("Read next chapter tomorrow"), ("Read next chapter".into(), 1, None));
    }
    #[test]
    fn dates() {
        let t = Date::new(2026, 12, 24); // Thursday
        let all = [
            ("en", "Dentist Jan 5 3pm", "Dentist", "2027-01-05", Some(900)),
            ("en", "Dentist 3pm on January 5th", "Dentist", "2027-01-05", Some(900)),
            ("en", "Dentist on the 5th of January at 15:30", "Dentist", "2027-01-05", Some(930)),
            ("en", "Party 31 Dec", "Party", "2026-12-31", None),
            ("en", "Party Dec 24", "Party", "2026-12-24", None),
            ("en", "Party Dec 23", "Party", "2027-12-23", None),
            ("en", "Trip May 5, 2028", "Trip", "2028-05-05", None),
            ("en", "Trip 2027-05-05 9:00", "Trip", "2027-05-05", Some(540)),
            ("en", "Dentist Tuesday, January 5", "Dentist", "2027-01-05", None),
            ("en", "Birthday Feb 29", "Birthday", "2028-02-29", None),
            ("en", "Jan 5 dentist", "dentist", "2027-01-05", None),
            ("en", "Party sat Jan 9 with Sam", "Party with Sam", "2027-01-09", None),
            ("en", "Dentist Jan. 5", "Dentist", "2027-01-05", None),
            ("en", "Dentist Jan 5 3pm with Sam", "Dentist with Sam", "2027-01-05", Some(900)),
            ("en", "Trip Dec 25 2037", "Trip", "2037-12-25", None),
            ("en", "Dentist Jan 5 at 3pm with Sam", "Dentist with Sam", "2027-01-05", Some(900)),
            ("en", "Lunch on Jan 5 with Sam", "Lunch with Sam", "2027-01-05", None),
            ("en", "Dentist Tues Jan 5", "Dentist", "2027-01-05", None),
            ("en", "Dinner with Sam Jan 5", "Dinner with Sam", "2027-01-05", None),
            // Not dates.
            ("en", "Top 10 December songs", "Top 10 December songs", "2026-12-24", None),
            ("en", "Review the 5 May report", "Review the 5 May report", "2026-12-24", None),
            ("de", "Urlaub für Mai 5 Tage", "Urlaub für Mai 5 Tage", "2026-12-24", None),
            ("pt", "Dar ao Marco 20", "Dar ao Marco 20", "2026-12-24", None),
            ("hu", "Fogorvos 2026. január 5.", "Fogorvos 2026. január 5.", "2026-12-24", None),
            ("ko", "2026년 1월 5일 치과", "2026년 1월 5일 치과", "2026-12-24", None),
            ("tr", "Dişçi 2026 5 Ocak", "Dişçi 2026 5 Ocak", "2026-12-24", None),
            ("en", "In May 5 days off", "In May 5 days off", "2026-12-24", None),
            ("en", "Email Jan 3 times", "Email Jan 3 times", "2026-12-24", None),
            ("en", "Top 10 Dec songs", "Top 10 Dec songs", "2026-12-24", None),
            ("en", "Review 2025-01-15 report", "Review 2025-01-15 report", "2026-12-24", None),
            ("en", "Trip Dec 25 2025", "Trip Dec 25 2025", "2026-12-24", None),
            ("en", "Dinner 5 Jan's place", "Dinner 5 Jan's place", "2026-12-24", None),
            ("de", "Im Mai 5 Tage Urlaub", "Im Mai 5 Tage Urlaub", "2026-12-24", None),
            ("vi", "Nghỉ 5 tháng 2 tuần", "Nghỉ 5 tháng 2 tuần", "2026-12-24", None),
            ("vi", "Mỗi ngày 5h tập thể dục", "Mỗi ngày tập thể dục", "2026-12-24", Some(300)),
            ("pt", "Todo dia 8h academia", "Todo dia academia", "2026-12-24", Some(480)),
            ("it", "Visitare il Mar Morto", "Visitare il Mar Morto", "2026-12-24", None),
            ("ja", "2月30日に歯医者", "2月30日に歯医者", "2026-12-24", None),
            ("en", "Call May", "Call May", "2026-12-24", None),
            ("en", "Party Feb 30", "Party Feb 30", "2026-12-24", None),
            ("en", "Call May 5 pm", "Call May", "2026-12-24", Some(1020)),
            ("en", "Read the May 5 report", "Read the May 5 report", "2026-12-24", None),
            ("en", "Trip 2027-13-05", "Trip 2027-13-05", "2026-12-24", None),
            ("de", "Zahnarzt am 5. Januar um 15 Uhr", "Zahnarzt", "2027-01-05", Some(900)),
            ("fr", "Dentiste le 1er février à 15h30", "Dentiste", "2027-02-01", Some(930)),
            ("es", "Dentista el 5 de enero de 2028 a las 15:30", "Dentista", "2028-01-05", Some(930)),
            ("es", "Cena mar 20:00", "Cena", "2026-12-29", Some(1200)),
            ("it", "Dentista il 5 gennaio alle 15:30", "Dentista", "2027-01-05", Some(930)),
            ("pt", "Dentista no dia 5 de março às 9h", "Dentista", "2027-03-05", Some(540)),
            ("pl", "Dentysta 5 stycznia o 15:30", "Dentysta", "2027-01-05", Some(930)),
            ("cs", "Zubař 5. ledna v 15:30", "Zubař", "2027-01-05", Some(930)),
            ("hu", "Fogorvos január 5-én 15:30", "Fogorvos", "2027-01-05", Some(930)),
            ("tr", "Dişçi 5 Ocak'ta 15:30", "Dişçi", "2027-01-05", Some(930)),
            ("ru", "Стоматолог 5 января в 15:30", "Стоматолог", "2027-01-05", Some(930)),
            ("vi", "Nha sĩ vào ngày 5 tháng 12 lúc 15h30", "Nha sĩ", "2027-12-05", Some(930)),
            ("ko", "1월 5일 오후 3시 치과", "치과", "2027-01-05", Some(900)),
            ("ko", "1월5일에 치과", "치과", "2027-01-05", None),
            ("ja", "1月5日15時に歯医者", "歯医者", "2027-01-05", Some(900)),
            ("ja", "12月31日に買い物", "買い物", "2026-12-31", None),
            ("ja", "1月5日中に返事", "1月5日中に返事", "2026-12-24", None),
            ("de", "Zahnarzt Di 5. Okt. 15 Uhr", "Zahnarzt", "2027-10-05", Some(900)),
            ("fr", "Dentiste mar 5 janvier avec Luc", "Dentiste avec Luc", "2027-01-05", None),
            ("fr", "Dentiste 5 fevrier", "Dentiste", "2027-02-05", None),
            ("es", "Dentista el 5 de enero del 2028", "Dentista", "2028-01-05", None),
            ("pl", "Spotkanie 5 stycznia z Anną", "Spotkanie z Anną", "2027-01-05", None),
            ("hu", "Fogorvos 2028. január 5.", "Fogorvos", "2028-01-05", None),
            ("hu", "Fogorvos május 5. Annával", "Fogorvos Annával", "2027-05-05", None),
            ("fr", "Dîner avec Sam 5 janvier", "Dîner avec Sam", "2027-01-05", None),
            ("de", "Geschenk für Sun 5. Januar", "Geschenk für Sun", "2027-01-05", None),
            ("de", "Zahnarzt 5. Jan um 15 Uhr", "Zahnarzt", "2027-01-05", Some(900)),
            ("ru", "Стоматолог 5 января 2028г.", "Стоматолог", "2028-01-05", None),
            ("vi", "Nha sĩ thứ ba ngày 5 tháng 1", "Nha sĩ", "2027-01-05", None),
            ("zh-cn", "1月5日周二看牙医", "看牙医", "2027-01-05", None),
            ("tr", "Dişçi 5 KASIM", "Dişçi", "2027-11-05", None),
            ("tr", "Dişçi 5 NİSAN", "Dişçi", "2027-04-05", None),
            ("tr", "Dişçi 5 Ocak Salı 15:30", "Dişçi", "2027-01-05", Some(930)),
            ("ru", "Стоматолог 5 января 2028 года", "Стоматолог", "2028-01-05", None),
            ("ru", "Стоматолог 5-го янв", "Стоматолог", "2027-01-05", None),
            ("vi", "Nha sĩ 5 tháng 1 năm 2028", "Nha sĩ", "2028-01-05", None),
            ("ko", "2028년 1월 5일 치과", "치과", "2028-01-05", None),
            ("ja", "2028年 1月5日 歯医者", "歯医者", "2028-01-05", None),
            ("zh-cn", "1月5号下午3点看牙医", "看牙医", "2027-01-05", Some(900)),
            ("zh-tw", "2028年1月5日 看牙醫", "看牙醫", "2028-01-05", None),
        ];
        let wrong = all.iter().filter_map(|(code, text, title, day, time)| {
            let e = read(&say(&["en", code]), text, t, t)?;
            let got = (e.title.as_str(), e.day.key(), e.minutes);
            (got != (*title, day.to_string(), *time)).then(|| format!("{code}: {text} -> {got:?}"))
        });
        assert_eq!(wrong.collect::<Vec<_>>(), Vec::<String>::new());
    }
    #[test]
    fn chinese_and_japanese_side_by_side() {
        let t = Date::new(2026, 12, 24);
        let p = |s: &str| read(&say(&["en", "ja", "zh-cn"]), s, t, t).map(|e| (e.title, e.day.days() - t.days(), e.minutes)).unwrap();
        assert_eq!(p("明天下午3点看牙医"), ("看牙医".into(), 1, Some(900)));
        assert_eq!(p("明日の15時に歯医者"), ("歯医者".into(), 1, Some(900)));
        assert_eq!(p("今日中に返事"), ("今日中に返事".into(), 0, None), "by the end of today, which is no day to put it on");
    }
    #[test]
    fn a_page_of_another_day() {
        let (t, page) = (Date::new(2026, 12, 24), Date::new(2026, 12, 30));
        let p = |s: &str| read(&some(), s, t, page).map(|e| (e.title, e.day));
        assert_eq!(p("Lunch 13:00"), Some(("Lunch".into(), page)), "no day is named");
        assert_eq!(p("Lunch today 13:00"), Some(("Lunch".into(), t)));
        assert_eq!(p("Obiad dzisiaj"), Some(("Obiad".into(), t)));
        assert_eq!(p("Lunch tomorrow"), Some(("Lunch".into(), t.add(1))));
        // Only the first day counts, also when it is today.
        assert_eq!(p("Today read the Monday report"), Some(("read the Monday report".into(), t)));
    }
    #[test]
    fn sums_with_days() {
        // A Thursday.
        let t = Date::new(2026, 12, 24);
        let sum = |s: &str| total(&say(&["en", "de", "pl"]), s, t);
        let day = |y, m, d| Some(Sum::Day(Date::new(y, m, d)));
        assert_eq!(sum("today + 90"), day(2027, 3, 24));
        assert_eq!(sum("Tomorrow+2 days"), day(2026, 12, 27));
        assert_eq!(sum("heute - 10d"), day(2026, 12, 14));
        assert_eq!(sum("5 march - 1"), day(2027, 3, 4));
        assert_eq!(sum("2024-02-28 + 2"), day(2024, 3, 1));
        assert_eq!(sum("friday - today"), Some(Sum::Days(1)));
        assert_eq!(sum("today - 5 march"), Some(Sum::Days(71)));
        assert_eq!(sum("1.2.2027 - dziś"), Some(Sum::Days(39)));
        assert_eq!(sum("today - 2026-01-01"), Some(Sum::Days(357)));
        assert_eq!(sum("24.12. - today"), Some(Sum::Days(0)));
        assert_eq!(sum("1.2. - 1"), day(2027, 1, 31));
        assert_eq!(sum("2027.2.1. + 1"), day(2027, 2, 2));
        for no in ["", "+", "today", "today +", "today -", "today + tomorrow", "today + 5 apples", "today + 99999999999", "sun + moon", "today - friday lunch"] {
            assert_eq!(sum(no), None, "{no}");
        }
        for no in ["2 + 2", "100-10-20+5", "100-10-200+5", "2026-12-24-5+2", "1.2 - 1", "1.2.3 + 1", "24.13. + 1", "0.1. + 1", "30.2.2027 + 1"] {
            assert_eq!(sum(no), None, "{no}");
        }
    }
    #[test]
    fn negative_durations_are_not_timers() {
        for text in ["-5m", "1h -30m", "1h-30m", "1:-30", "-1:90", "−5m", "－5m"] {
            assert_eq!(duration(text), None, "{text}");
            assert_eq!(timer(&format!("timer {text}")), None, "{text}");
        }
        assert_eq!(duration("1h, 30m"), Some(5400));
        assert_eq!(timer("timer 1.5h"), Some(5400));
        assert_eq!(timer("timer 1:30"), Some(90));
        assert_eq!(timer("مؤقت لمدة 10 دقائق"), Some(600));
        assert_eq!(timer("تایمر ۱۰"), Some(600));
    }

    #[test]
    fn timer_seconds_stay_below_sixty_in_clock_notation() {
        for text in ["1:60", "1:90", "0:3600", "1:00:60", "1:60:00", "1440:01", "１：６０"] {
            assert_eq!(duration(text), None, "{text}");
            assert_eq!(timer(&format!("timer {text}")), None, "{text}");
        }
        for (text, seconds) in [("0:59", 59), ("１：３０", 90), ("90s", 90), ("90:00", 5400), ("1440:00", 86400), ("24:00:00", 86400)] {
            assert_eq!(duration(text), Some(seconds), "{text}");
            assert_eq!(timer(&format!("timer {text}")), Some(seconds), "{text}");
        }
    }

    #[test]
    fn durations() {
        for (s, v) in [
            ("25", 1500),
            ("10m", 600),
            ("1h 30m", 5400),
            ("1ч 30м", 5400),
            ("2 часа 5 минут", 7500),
            ("1,5 ч", 5400),
            ("90 сек", 90),
            ("1 минута 30 секунд", 90),
            ("1 минуту 1 секунду", 61),
            ("1h30", 5400),
            ("90s", 90),
            ("1:30", 90),
            ("1:30:00", 5400),
            ("0:01:05", 65),
            ("1:90:00", 0),
            ("1:2:3:4", 0),
            ("99:00:00", 0),
            ("5 min", 300),
            ("0", 0),
            ("abc", 0),
            ("99999999999999999999h", 0),
            ("1.5h", 5400),
            ("2,5 min", 150),
            ("0.5 h 10m", 2400),
            ("1..5h", 0),
            ("1.5", 0),
            ("5-10 min", 0),
            ("1 minute", 60),
            ("30 seconds", 30),
            ("2 hrs 1 second", 7201),
            ("1 godzinę 2 minuty", 3720),
            ("45 sekund", 45),
            ("5/10m", 0),
            ("1 30m", 0),
            ("1h, 30m", 5400),
            ("5m.", 300),
            ("1h,30m", 5400),
            ("1h .5m", 3630),
            (",5 min", 30),
            ("5 m", 300),
            ("5m!", 300),
            ("0:05:30", 330),
            ("1h 30", 5400),
            ("1h 30m 15s", 5415),
            ("5m 30", 330),
        ] {
            assert_eq!(length(&some(), s).unwrap_or(0), v, "{s}");
        }
        for (s, v) in [
            ("timer १5m", 900),
            ("टाइमर १५ मिनट", 900),
            ("টাইমার ১৫ মিনিট", 900),
            ("timer .5h", 1800),
            ("Timer 10 Minuten", 600),
            ("таймер 1 минуту", 60),
            ("minuteur 10 mn", 600),
            ("minuteur 1h 30min", 5400),
            ("计时10分钟", 600),
            ("计时器10分钟", 600),
            ("計時器 10 分鐘", 600),
            ("10分钟倒计时", 600),
            ("10分タイマー", 600),
            ("タイマー １時間３０分", 5400),
            ("타이머 25", 1500),
            ("zamanlayıcı 90 sn", 90),
            ("مؤقت 1 س 30 د", 5400),
            ("مؤقت ٩٠ ثانية", 90),
            ("تایمر ۱ ساعت ۳۰ دقیقه", 5400),
            ("sayac 10", 600),
            ("hẹn giờ 5 phút", 300),
            ("จับเวลา 2 ชั่วโมง", 7200),
            ("ตั้งเวลา 1ชม. 30นาที", 5400),
            ("টাইমার 2 ঘণ্টা", 7200),
            ("টাইমার 30 সেকেন্ড", 30),
            ("टाइमर 2 घण्टे", 7200),
            ("timer 1:30:00", 5400),
            ("timer", 0),
            ("timers 10", 0),
        ] {
            assert_eq!(timer(s).unwrap_or(0), v, "{s}");
        }
    }
}
