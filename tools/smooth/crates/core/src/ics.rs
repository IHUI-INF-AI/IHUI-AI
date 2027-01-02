//! Reads calendars in iCalendar form and lists what happens between two days.
use crate::date::{Date, DAY};
use std::collections::{BinaryHeap, HashSet};
use std::io::Read;
use std::path::Path;

/// More than anybody has, but a file from the internet can say anything: that ten thousand things happen every day,
/// say, with a novel for a title.
const EVENTS: usize = 20_000;
/// How many entries of a calendar are looked at, besides those that are over.
const ENTRIES: usize = 100_000;
const TITLE: usize = 300;
const PLACE: usize = 1000;
/// Nothing lasts longer than a hundred years, in seconds.
const LONGEST: i64 = 36_525 * DAY;
/// No two clocks in the world are further apart.
const APART: i64 = 2 * DAY;
/// How many times all the rules of a calendar may be asked for their next day.
const STEPS: u32 = 2_000_000;
const ZONE_STEPS: u32 = 400_000;

#[derive(Clone, Debug, PartialEq)]
pub struct Event {
    pub title: String,
    pub place: String,
    /// Local seconds.
    pub start: i64,
    pub end: i64,
    pub all_day: bool,
    /// Where it takes place, if that is a video call.
    pub link: Option<String>,
}

/// The address of a video call in a text. Any other address is somebody's guess at what one might want to read.
pub fn meeting(text: &str) -> Option<&str> {
    const HOSTS: [&str; 12] = [
        "zoom.us",
        "meet.google.com",
        "teams.microsoft.com",
        "teams.live.com",
        "webex.com",
        "whereby.com",
        "meet.jit.si",
        "gotomeeting.com",
        "discord.gg",
        "telemost.yandex.ru",
        "meeting.tencent.com",
        "vc.feishu.cn",
    ];
    text.match_indices("https://").find_map(|(i, _)| {
        let end = |c: char| c.is_whitespace() || c.is_control() || matches!(c, '"' | '<' | '>' | '\\' | ')');
        let url = text[i..].split(end).next()?.trim_end_matches(['.', ',', ';']);
        let host = url[8..].split(['/', '?', '#']).next()?;
        // `zoom.us.example.com` and `https://zoom.us@example.com` lead elsewhere.
        HOSTS.iter().any(|h| host == *h || host.strip_suffix(h).is_some_and(|s| s.ends_with('.') && !s.contains('@'))).then_some(url)
    })
}

#[derive(Default, Clone)]
struct Raw<'a> {
    title: String,
    place: String,
    link: Option<String>,
    /// By the clocks of its zone, as is everything with one. The other times are local seconds.
    start: Option<(i64, bool, Option<&'a Zone>)>,
    end: Option<(i64, Option<&'a Zone>)>,
    length: Option<i64>,
    // Time units are elapsed even when they add up to a whole number of days.
    elapsed_length: bool,
    rule: String,
    skip: Vec<i64>,
    /// Further days besides those of the rule.
    more: Vec<Extra<'a>>,
    recurrence_id: Option<i64>,
    uid: String,
    cancelled: bool,
}

#[derive(Clone)]
struct Extra<'a> {
    start: i64,
    zone: Option<&'a Zone>,
    /// A period can give this occurrence its own end, in local seconds.
    end: Option<i64>,
}

impl Raw<'_> {
    /// It was over before `t` and does not come again. Not so one that says something about a day of another.
    fn over(&self, t: i64) -> bool {
        let once = self.rule.is_empty() && self.more.is_empty() && self.recurrence_id.is_none();
        let end = |start: i64| self.end.map_or(start + self.length.unwrap_or(DAY), |e| e.0.max(start));
        once && self.start.is_none_or(|s| end(s.0) < t)
    }
}

fn unescape(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    let mut rest = s.chars();
    while let Some(c) = rest.next() {
        match if c == '\\' { rest.next() } else { None } {
            Some('n' | 'N') => out.push(' '),
            Some(sign @ (',' | ';' | '\\')) => out.push(sign),
            // Nothing that needs one, so it stands for itself.
            Some(other) => out.extend([c, other]),
            None => out.push(c),
        }
    }
    out.trim().to_string()
}

/// A line as name, parameters and value. A colon in quotes belongs to a parameter.
fn property(line: &str) -> Option<(String, &str, &str)> {
    let mut quoted = false;
    let at = line.find(|c| {
        quoted ^= c == '"';
        c == ':' && !quoted
    })?;
    let (name, params) = line[..at].split_once(';').unwrap_or((&line[..at], ""));
    Some((name.to_ascii_uppercase(), params, &line[at + 1..]))
}

/// `TZID=Europe/Warsaw` among the parameters.
fn tzid(params: &str) -> Option<&str> {
    params.split(';').filter_map(|p| p.split_once('=')).find(|p| p.0.eq_ignore_ascii_case("TZID")).map(|p| p.1.trim_matches('"'))
}

/// `-0500` in seconds.
fn offset(v: &str) -> Option<i64> {
    let n = |a: usize| v.get(a..a + 2)?.parse::<i64>().ok();
    let t = n(1)? * 3600 + n(3)? * 60 + n(5).unwrap_or(0);
    match v.get(..1)? {
        "+" => Some(t),
        "-" => Some(-t),
        _ => None,
    }
}

/// A time zone, the way the calendar describes it.
#[derive(Default)]
struct Zone {
    name: String,
    /// When its clocks change, in UTC, and how far ahead of UTC they are before and after.
    changes: Vec<(i64, i64, i64)>,
}

impl Zone {
    fn ahead(&self, changed: usize) -> i64 {
        match changed {
            0 => self.changes.first().map_or(0, |c| c.1),
            n => self.changes[n - 1].2,
        }
    }
    /// What its clocks show at a moment in UTC.
    fn clock(&self, utc: i64) -> i64 {
        utc + self.ahead(self.changes.partition_point(|c| c.0 <= utc))
    }
    /// The moment in UTC when its clocks show `t`. When they are put back that happens twice, and the first time counts.
    /// When they are put forward some times never come, and are taken as if the clocks had not changed yet.
    fn utc(&self, t: i64) -> i64 {
        t - self.ahead(self.changes.partition_point(|c| c.0 + c.1.max(c.2) <= t))
    }
}

/// The time zones a calendar describes, with the changes of their clocks until `hi`.
fn zones(text: &str, hi: i64) -> Vec<Zone> {
    // UTC needs no description.
    let mut all = vec![Zone { name: "UTC".into(), changes: vec![] }];
    let mut blocks = text.split("\nBEGIN:VTIMEZONE\n").skip(1).peekable();
    if blocks.peek().is_none() {
        return all;
    }
    // A period that starts in or before the window can end after another clock change.
    let hi = text
        .lines()
        .filter(|line| line.get(..6).is_some_and(|p| p.eq_ignore_ascii_case("RDATE;")))
        .filter_map(property)
        .filter(|(_, params, _)| tzid(params).is_some())
        .flat_map(|(_, _, val)| val.split(','))
        .filter_map(|value| {
            let (start, end) = value.split_once('/')?;
            let (start, day) = stamp(start, &|u| u)?;
            if day || start >= hi {
                return None;
            }
            let end = length(end).map(|len| start + len).or_else(|| stamp(end, &|u| u).map(|(t, _)| t))?;
            Some((end + APART).min(hi + LONGEST))
        })
        .fold(hi, i64::max);
    let mut steps = ZONE_STEPS;
    for block in blocks {
        let block = block.split("\nEND:VTIMEZONE").next().unwrap_or("");
        let mut zone = Zone::default();
        // Standard time and summer time have a part each.
        for part in block.split("\nBEGIN:") {
            let (mut from, mut to, mut start, mut rule, mut dates) = (None, None, None, String::new(), vec![]);
            for (name, _, val) in part.lines().filter_map(property) {
                match name.as_str() {
                    "TZID" => zone.name = unescape(val),
                    "TZOFFSETFROM" => from = offset(val),
                    "TZOFFSETTO" => to = offset(val),
                    "DTSTART" => start = stamp(val, &|u| u),
                    "RRULE" => rule = val.to_ascii_uppercase(),
                    "RDATE" => dates.extend(val.split(',').filter_map(|v| stamp(v, &|u| u))),
                    _ => {}
                }
            }
            let (Some(from), Some(to), Some((start, _))) = (from, to, start) else { continue };
            // The clocks still show the old time when they change.
            let mut add = |t: i64| zone.changes.push((t - from, from, to));
            dates.iter().for_each(|d| add(d.0));
            repeat(&rule, start, i64::MIN, hi, &|u| u + from, &mut steps, &mut add);
        }
        zone.changes.sort();
        if !zone.changes.is_empty() {
            all.push(zone);
        }
    }
    all
}

/// `20261224T150000Z`, `20261224T150000`, `20261224`. Returns local seconds and "is a whole day".
fn stamp(v: &str, to_local: &dyn Fn(i64) -> i64) -> Option<(i64, bool)> {
    let n = |a: usize, b: usize| v.get(a..b)?.parse::<i64>().ok();
    let d = Date::new(n(0, 4)? as i32, n(4, 6)? as u8, n(6, 8)? as u8);
    if !(1..=12).contains(&d.m) || d.d == 0 || d.d > d.month_len() {
        return None;
    }
    if v.len() < 15 {
        return Some((d.days() * DAY, true));
    }
    // Some write midnight as 24:00, and there are seconds with the number 60.
    let (h, m, s) = (n(9, 11)?, n(11, 13)?, n(13, 15)?);
    if !(0..=24).contains(&h) || !(0..60).contains(&m) || !(0..=60).contains(&s) {
        return None;
    }
    let t = d.days() * DAY + h * 3600 + m * 60 + s;
    Some((if v.ends_with(['Z', 'z']) { to_local(t) } else { t }, false))
}

/// `PT1H30M`, `P2D`, `P1W` → seconds. Negative lengths and months are not lengths an event can have.
fn length(v: &str) -> Option<i64> {
    let v = v.trim();
    let v = v.strip_prefix('+').unwrap_or(v).strip_prefix('P')?;
    let (mut total, mut num, mut time, mut any) = (0i64, String::new(), false, false);
    for c in v.chars() {
        let k = match c {
            '0'..='9' => {
                num.push(c);
                continue;
            }
            'T' if num.is_empty() && !time => {
                time = true;
                continue;
            }
            'W' | 'D' if !time => DAY * if c == 'W' { 7 } else { 1 },
            'H' if time => 3600,
            'M' if time => 60,
            'S' if time => 1,
            _ => return None,
        };
        total = total.checked_add(num.parse::<i64>().ok()?.checked_mul(k)?)?;
        num.clear();
        any = true;
    }
    (any && num.is_empty()).then_some(total.min(LONGEST))
}

/// Whether this is a calendar with nothing missing at its end, as there is after a connection that broke off. Some servers
/// put a note of their own behind it.
pub fn whole(text: &str) -> bool {
    let last = text.lines().rev().map(str::trim).find(|l| ["BEGIN:VCALENDAR", "END:VCALENDAR"].iter().any(|p| l.eq_ignore_ascii_case(p)));
    last.is_some_and(|l| l.len() == "END:VCALENDAR".len())
}

/// The lines of a calendar: the long ones put together again, and what begins or ends a part in capitals.
fn unfold(text: &str) -> String {
    let mut out = String::with_capacity(text.len());
    for line in text.lines() {
        if let Some(rest) = line.strip_prefix([' ', '\t']) {
            out.push_str(rest);
            continue;
        }
        out.push('\n');
        let from = out.len();
        out.push_str(line);
        if ["BEGIN:", "END:"].iter().any(|p| line.get(..p.len()).is_some_and(|l| l.eq_ignore_ascii_case(p))) {
            out[from..].make_ascii_uppercase();
        }
    }
    out
}

/// Read a local calendar, including files saved as Unicode by Windows editors.
/// Use the same size limit as a calendar from the web. Never parse half of a file.
pub fn read_file(path: &Path, most: usize) -> Option<String> {
    let mut b = Vec::new();
    std::fs::File::open(path).ok()?.take((most as u64).saturating_add(1)).read_to_end(&mut b).ok()?;
    if b.len() > most {
        return None;
    }
    if b.starts_with(&[0xff, 0xfe]) || b.starts_with(&[0xfe, 0xff]) {
        let little = b[0] == 0xff;
        let (pairs, tail) = b[2..].as_chunks::<2>();
        if !tail.is_empty() {
            return None;
        }
        let units = pairs.iter().map(|&pair| if little { u16::from_le_bytes(pair) } else { u16::from_be_bytes(pair) });
        return char::decode_utf16(units).collect::<Result<String, _>>().ok();
    }
    if b.starts_with(&[0xef, 0xbb, 0xbf]) {
        b.drain(..3);
    }
    String::from_utf8(b).ok()
}

/// Everything touching `from..to` (days, `to` excluded). `to_local` turns UTC seconds into local ones.
pub fn events(text: &str, from: Date, to: Date, to_local: &dyn Fn(i64) -> i64) -> Vec<Event> {
    let unfolded = unfold(text);
    let (lo, hi) = (from.days() * DAY, to.days() * DAY);
    let zones = zones(&unfolded, hi + APART);
    // A time, whether it is a whole day, and the zone it is written in. Whole days are the same everywhere, and a time in a
    // zone nobody has described is taken as a local one.
    let read = |params: &str, val: &str| {
        let (t, day) = stamp(val, &|u| u)?;
        let name = if val.ends_with(['Z', 'z']) { Some("UTC") } else { tzid(params) };
        Some((t, day, zones.iter().find(|z| !day && name == Some(z.name.as_str()))))
    };
    let here = |t: i64, zone: Option<&Zone>| zone.map_or(t, |z| to_local(z.utc(t)));
    let local = |params: &str, val: &str| read(params, val).map(|(t, _, zone)| here(t, zone));
    let extra = |params: &str, v: &str| {
        let (from, until) = v.split_once('/').map_or((v, None), |(from, until)| (from, Some(until)));
        let (start, day, zone) = read(params, from)?;
        let end = match until {
            None => None,
            Some(_) if day => return None,
            Some(until) => {
                let end = if let Some(len) = length(until).filter(|&len| len > 0) {
                    // Days and weeks advance the clock of the event's zone. Hours, minutes and
                    // seconds are elapsed time, even when the clocks change (RFC 5545, 3.3.6).
                    let nominal = length(until.split('T').next()?).unwrap_or(0).min(len);
                    zone.map_or(start + len, |z| to_local(z.utc(start + nominal) + len - nominal))
                } else {
                    let (end, day, there) = read(params, until)?;
                    let later = match (zone, there) {
                        (Some(a), Some(b)) => a.utc(start) < b.utc(end),
                        _ => here(start, zone) < here(end, there),
                    };
                    if day || !later {
                        return None;
                    }
                    here(end, there)
                };
                Some(end)
            }
        };
        Some(Extra { start, zone, end })
    };
    let mut raws: Vec<Raw> = Vec::new();
    let mut cur: Option<Raw> = None;
    let mut nested = 0usize;
    for (name, params, val) in unfolded.lines().filter_map(property) {
        match (name.as_str(), val) {
            // An alarm that was never closed belongs to the event before.
            ("BEGIN", "VEVENT") => (cur, nested) = (Some(Raw::default()), 0),
            // Many years of appointments are mostly past ones.
            ("END", "VEVENT") if raws.len() < ENTRIES => raws.extend(cur.take().filter(|r| !r.over(lo - APART))),
            ("BEGIN", _) if cur.is_some() => nested += 1,
            ("END", _) if cur.is_some() => nested = nested.saturating_sub(1),
            _ => {}
        }
        let Some(r) = cur.as_mut().filter(|_| nested == 0) else { continue };
        match name.as_str() {
            "SUMMARY" => r.title = unescape(val).chars().take(TITLE).collect(),
            "LOCATION" => {
                let place = unescape(val);
                r.link = meeting(&place).map(str::to_string).or(r.link.take());
                r.place = place.chars().take(PLACE).collect();
            }
            "DESCRIPTION" | "URL" | "X-GOOGLE-CONFERENCE" | "X-MICROSOFT-SKYPETEAMSMEETINGURL" => r.link = r.link.take().or_else(|| meeting(&unescape(val)).map(str::to_string)),
            "DTSTART" => r.start = read(params, val),
            "DTEND" => r.end = read(params, val).map(|(t, _, zone)| (t, zone)),
            "DURATION" => {
                r.length = length(val);
                r.elapsed_length = length(val.split('T').next().unwrap_or("")).unwrap_or(0) == 0;
            }
            "RRULE" => r.rule = val.to_ascii_uppercase(),
            "EXDATE" => r.skip.extend(val.split(',').filter_map(|v| local(params, v))),
            "RDATE" => r.more.extend(val.split(',').filter_map(|v| extra(params, v))),
            "RECURRENCE-ID" => r.recurrence_id = local(params, val),
            "UID" => r.uid = val.to_string(),
            "STATUS" => r.cancelled = val.eq_ignore_ascii_case("CANCELLED"),
            _ => {}
        }
    }
    let moved: HashSet<(&str, i64)> = raws.iter().filter_map(|r| r.recurrence_id.map(|t| (r.uid.as_str(), t))).collect();
    let mut steps = STEPS;
    // Start, number of the event and end, with the last start on top: when more happens than fits, that one has to go.
    let mut kept: BinaryHeap<(i64, usize, i64)> = BinaryHeap::new();
    for (at, r) in raws.iter().enumerate() {
        let Some((first, all_day, zone)) = r.start else { continue };
        if r.cancelled {
            continue;
        }
        let start = here(first, zone);
        let len = (r.end.map(|(t, zone)| here(t, zone)).or(r.length.map(|l| start + l)).unwrap_or(start + if all_day { DAY } else { 0 }) - start).max(0);
        // The clocks here may change while it lasts, on one of its days and not on the others. So where the zone is known, each
        // one takes as long as the first really does. A length in days ends at the same time of the day.
        let real = match (r.end, r.length) {
            (Some((end, there)), _) => zone.zip(there).map(|(a, b)| (b.utc(end) - a.utc(first)).max(0)),
            (None, length) => length.filter(|l| r.elapsed_length || l % DAY != 0),
        };
        let span = |t: i64, zone: Option<&Zone>| {
            let start = here(t, zone);
            (start, zone.zip(real).map_or(start + len, |(z, real)| to_local(z.utc(t) + real)), false)
        };
        let mut spans = vec![];
        if r.rule.is_empty() || r.recurrence_id.is_some() {
            spans.push(span(first, zone));
        } else {
            // It repeats by the clocks of its zone. Those here may change on another day, so each one is translated by itself.
            repeat(&r.rule, first, lo - len - APART, hi + APART, &|u| zone.map_or_else(|| to_local(u), |z| z.clock(u)), &mut steps, &mut |t| spans.push(span(t, zone)));
        }
        spans.extend(r.more.iter().map(|d| d.end.map_or_else(|| span(d.start, d.zone), |end| (here(d.start, d.zone), end, true))));
        // A period takes precedence over the ordinary duration when both start together (RFC 5545).
        spans.sort_by_key(|&(start, end, period)| (start, !period, end));
        spans.dedup_by_key(|s| s.0);
        let skip: HashSet<i64> = r.skip.iter().copied().collect();
        for (s, end, _) in spans {
            let gone = skip.contains(&s) || r.recurrence_id.is_none() && moved.contains(&(r.uid.as_str(), s));
            if !gone && s < hi && (end > lo || s >= lo) {
                if kept.len() == EVENTS {
                    // The starts are in order, so the rest of this event come later still.
                    if kept.peek().is_some_and(|k| k.0 <= s) {
                        break;
                    }
                    kept.pop();
                }
                kept.push((s, at, end));
            }
        }
    }
    let mut out: Vec<Event> = kept
        .into_iter()
        .map(|(start, at, end)| {
            let r = &raws[at];
            Event { title: r.title.clone(), place: r.place.clone(), start, end, all_day: r.start.is_some_and(|x| x.1), link: r.link.clone() }
        })
        .collect();
    out.sort_by(|a, b| (a.start, &a.title).cmp(&(b.start, &b.title)));
    out
}

/// The times are by the clocks the rule goes by, and `to_local` turns UTC seconds into those.
fn repeat(rule: &str, start: i64, lo: i64, hi: i64, to_local: &dyn Fn(i64) -> i64, steps: &mut u32, push: &mut dyn FnMut(i64)) {
    let get = |k: &str| rule.split(';').find_map(|p| p.split_once('=').filter(|x| x.0 == k).map(|x| x.1));
    let step = get("INTERVAL").and_then(|v| v.parse::<i64>().ok()).unwrap_or(1).clamp(1, 10_000);
    let mut left = get("COUNT").and_then(|v| v.parse::<i64>().ok()).unwrap_or(i64::MAX);
    let until = get("UNTIL").and_then(|v| stamp(v, to_local)).map(|(t, day)| if day { t + DAY - 1 } else { t }).unwrap_or(i64::MAX);
    let (d0, tod) = (Date::of(start), start.rem_euclid(DAY));
    let names = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"];
    let mut by: Vec<(i64, usize)> = get("BYDAY")
        .map(|v| {
            v.split(',')
                .filter_map(|x| {
                    let (n, d) = x.split_at_checked(x.len().checked_sub(2)?)?;
                    Some((n.parse().unwrap_or(0), names.iter().position(|m| *m == d)?))
                })
                .collect()
        })
        .unwrap_or_default();
    // Each once, or a long list of the same would be gone through for every day.
    by.retain(|b| b.0.abs() <= 53);
    by.sort();
    by.dedup();
    let numbers = |k: &str| -> Vec<i64> {
        let mut v: Vec<i64> = get(k).map(|v| v.split(',').filter_map(|n| n.parse().ok()).filter(|n| (-366..=366).contains(n)).collect()).unwrap_or_default();
        v.sort();
        v.dedup();
        v
    };
    let (places, mut dates, mut months) = (numbers("BYSETPOS"), numbers("BYMONTHDAY"), numbers("BYMONTH"));
    let freq = get("FREQ").unwrap_or("");
    let year_days: Vec<_> = if freq == "YEARLY" { numbers("BYYEARDAY").into_iter().filter(|n| *n != 0).collect() } else { vec![] };
    // "The 20th Monday" or "the 100th day": days named without a month are counted through the whole year.
    let all_year = freq == "YEARLY" && get("BYMONTH").or(get("BYWEEKNO")).is_none() && !(by.is_empty() && dates.is_empty() && year_days.is_empty());
    if all_year {
        months.extend(1..=12);
    }
    if matches!(freq, "MONTHLY" | "YEARLY") && by.is_empty() && dates.is_empty() && year_days.is_empty() {
        dates.push(d0.d as i64);
    }
    months.retain(|m| (1..=12).contains(m));
    // Go straight to the first days that matter, unless those before have to be counted.
    let every = match freq {
        "DAILY" => step,
        "WEEKLY" => step * 7,
        _ => 0,
    };
    let skipped = if every > 0 && left == i64::MAX { ((lo.saturating_sub(start) / DAY) / every - 1).max(0) } else { 0 };
    // Month days count from either end: 1 is the first, -1 the last.
    let on_date = |day: i64, len: i64| dates.is_empty() || dates.contains(&day) || dates.contains(&(day - len - 1));
    // "The second Tuesday" is `BYDAY=TU;BYSETPOS=2` in some programs, "the last working day" in all of them.
    let placed = |days: Vec<Date>| -> Vec<Date> {
        let n = days.len() as i64;
        days.into_iter().zip(1..).filter(|(_, i)| places.is_empty() || places.contains(i) || places.contains(&(i - n - 1))).map(|d| d.0).collect()
    };
    let in_month = |d: &Date| months.is_empty() || months.contains(&(d.m as i64));
    // The days of these months that fit, each once and in order, before COUNT and UNTIL are applied.
    let fitting = |months: &[Date]| -> Vec<Date> {
        let fits = |first: &Date, day: i64| {
            let len = first.month_len() as i64;
            let w = (first.weekday() + day as usize) % 7;
            let in_year = || {
                let date = first.days() + day;
                (date - Date::new(first.y, 1, 1).days(), Date::new(first.y, 12, 31).days() - date)
            };
            if !year_days.is_empty() {
                let (before, behind) = in_year();
                if year_days.binary_search(&(before + 1)).is_err() && year_days.binary_search(&(-behind - 1)).is_err() {
                    return false;
                }
            }
            let (before, behind) = if all_year { in_year() } else { (day, len - 1 - day) };
            let (nth, from_end) = (before / 7 + 1, -(behind / 7 + 1));
            (by.is_empty() || by.iter().any(|&(n, weekday)| w == weekday && (n == 0 || n == nth || n == from_end))) && on_date(day + 1, len)
        };
        placed(months.iter().flat_map(|first| (0..first.month_len() as i64).filter(|&day| fits(first, day)).map(|day| first.add(day))).collect())
    };
    let mut emit = |d: Date| -> bool {
        let t = d.days() * DAY + tod;
        if t < start {
            return true;
        }
        if t > until || t >= hi || left <= 0 {
            return false;
        }
        if !in_month(&d) {
            return true;
        }
        left -= 1;
        if t >= lo {
            push(t);
        }
        true
    };
    // Bounded: 200 years of daily events.
    for i in 0..73_000i64 {
        if *steps == 0 {
            break;
        }
        *steps -= 1;
        let k = (skipped + i) * step;
        let go = match freq {
            // A daily rule with weekdays keeps to them: "every weekday" is `FREQ=DAILY;BYDAY=MO,TU,WE,TH,FR` in some programs.
            "DAILY" => {
                let d = d0.add(k);
                if (by.is_empty() || by.iter().any(|b| b.1 == d.weekday())) && on_date(d.d as i64, d.month_len() as i64) {
                    emit(d)
                } else {
                    d.days() * DAY < hi
                }
            }
            "WEEKLY" if by.is_empty() => emit(d0.add(7 * k)),
            "WEEKLY" => {
                // On Monday, unless the rule says otherwise. With an interval that decides which days share a week.
                let begin = get("WKST").and_then(|v| names.iter().position(|n| *n == v)).unwrap_or(0);
                let into = |weekday: usize| ((weekday + 7 - begin) % 7) as i64;
                let week = d0.add(7 * k - into(d0.weekday()));
                let mut days: Vec<i64> = by.iter().map(|b| into(b.1)).collect();
                days.sort();
                days.dedup();
                week.days() * DAY < hi && placed(days.into_iter().map(|d| week.add(d)).filter(in_month).collect()).into_iter().all(&mut emit)
            }
            "MONTHLY" => {
                let first = Date { d: 1, ..d0 }.add_months(k as i32);
                first.days() * DAY < hi && fitting(&[first]).into_iter().all(&mut emit)
            }
            // "The fourth Thursday of November". Time zones say in the same way when their clocks change.
            "YEARLY" if !months.is_empty() => {
                // It is as much work as so many months.
                *steps = steps.saturating_sub(months.len() as u32 - 1);
                let firsts: Vec<Date> = months.iter().map(|&m| Date { y: d0.y + k as i32, m: m as u8, d: 1 }).collect();
                firsts[0].days() * DAY < hi && fitting(&firsts).into_iter().all(&mut emit)
            }
            "YEARLY" => {
                let d = Date { y: d0.y + k as i32, ..d0 };
                if d.d <= d.month_len() {
                    emit(d)
                } else {
                    true
                }
            }
            _ => {
                emit(d0);
                false
            }
        };
        if !go {
            break;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn list(body: &str, from: Date, days: i64) -> Vec<(String, String)> {
        let t = format!("BEGIN:VCALENDAR\r\n{}\r\nEND:VCALENDAR", body.replace('\n', "\r\n"));
        events(&t, from, from.add(days), &|u| u + 3600).into_iter().map(|e| (e.title, format!("{} {}", Date::of(e.start).key(), crate::date::clock(crate::date::minutes(e.start), true)))).collect()
    }
    #[test]
    fn local_calendars_saved_with_a_unicode_bom_are_read() {
        let path = std::env::temp_dir().join(format!("smooth-calendar-encoding-{}.ics", std::process::id()));
        let text = "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nUID:test\r\nSUMMARY:Lịch 🗓️\r\nDTSTAMP:20261220T080000Z\r\nDTSTART:20261224T130000\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n";
        let day = Date::new(2026, 12, 24);
        let encodings = [
            text.as_bytes().to_vec(),
            [vec![0xef, 0xbb, 0xbf], text.as_bytes().to_vec()].concat(),
            [vec![0xff, 0xfe], text.encode_utf16().flat_map(u16::to_le_bytes).collect()].concat(),
            [vec![0xfe, 0xff], text.encode_utf16().flat_map(u16::to_be_bytes).collect()].concat(),
        ];
        for (i, bytes) in encodings.iter().enumerate() {
            std::fs::write(&path, bytes).unwrap();
            let got = read_file(&path, 1 << 20).map(|s| events(&s, day, day.add(1), &|u| u)).unwrap_or_default();
            assert_eq!(got.len(), 1, "encoding {i}");
            assert_eq!(got[0].title, "Lịch 🗓️");
            assert_eq!(got[0].start, day.days() * DAY + 13 * 3600);
        }
        std::fs::remove_file(path).unwrap();
    }
    #[test]
    fn bad_or_oversized_local_calendars_are_not_partially_read() {
        let path = std::env::temp_dir().join(format!("smooth-calendar-invalid-{}.ics", std::process::id()));
        for bytes in [&[0xff, 0xfe, b'A'][..], &[0xfe, 0xff, 0xd8, 0x00], &[0xff, 0xff]] {
            std::fs::write(&path, bytes).unwrap();
            assert_eq!(read_file(&path, 32), None);
        }
        std::fs::write(&path, b"123456789").unwrap();
        assert_eq!(read_file(&path, 8), None);
        assert_eq!(read_file(&path, 9).as_deref(), Some("123456789"));
        std::fs::remove_file(&path).unwrap();
        assert_eq!(read_file(&path, 9), None);
    }
    #[test]
    fn finds_the_address_of_a_video_call() {
        assert_eq!(meeting("Join: https://us02web.zoom.us/j/123?pwd=a, or call"), Some("https://us02web.zoom.us/j/123?pwd=a"));
        assert_eq!(meeting("https://example.com <https://meet.google.com/abc-defg-hij>"), Some("https://meet.google.com/abc-defg-hij"));
        for no in ["https://example.com/zoom.us", "https://zoom.us.example.com/j/1", "https://notzoom.us/j/1", "https://a@zoom.us@example.com", "https://x@.zoom.us/", "http://zoom.us/j/1", "https://"]
        {
            assert_eq!(meeting(no), None, "{no}");
        }
        let day = Date::new(2026, 12, 24);
        let of = |line: &str| events(&format!("BEGIN:VEVENT\nSUMMARY:x\nDTSTART:20261224T100000\n{line}\nEND:VEVENT"), day, day.add(1), &|u| u)[0].link.clone();
        assert_eq!(of("DESCRIPTION:Hi\\n\\nhttps://teams.microsoft.com/l/1\\nBye").as_deref(), Some("https://teams.microsoft.com/l/1"));
        assert_eq!(of("LOCATION:https://meet.jit.si/a").as_deref(), Some("https://meet.jit.si/a"));
        assert_eq!(of("LOCATION:Room 2"), None);
    }
    #[test]
    fn a_calendar_that_never_ends() {
        let from = Date::new(2026, 12, 1);
        let of = |event: &str, n: usize| events(&format!("BEGIN:VEVENT\nUID:a\n{event}\nEND:VEVENT\n").repeat(n), from, from.add(430), &|u| u);
        let long = "x".repeat(5000);
        let all = of(&format!("SUMMARY:{long}\nLOCATION:{long}\nDTSTART:19000101T100000\nRRULE:FREQ=DAILY"), 5000);
        assert_eq!((all.len(), all[0].title.len(), all[0].place.len()), (EVENTS, TITLE, PLACE));
        assert!(of(&format!("DTSTART:19000101T100000\nRRULE:FREQ=MONTHLY;BYDAY={}1MO;BYSETPOS=9", "MO,".repeat(5000)), 2000).is_empty());
        assert!(of(&format!("DTSTART:20261201T100000\nRRULE:FREQ=DAILY;UNTIL=20261231\nEXDATE:{}", (1..32).map(|d| format!("202612{d:02}T100000,")).collect::<String>().repeat(300)), 20).is_empty());
        // Old and still going on is nothing special.
        assert_eq!(of("DTSTART:19500102T100000\nRRULE:FREQ=DAILY;INTERVAL=2", 1).len(), 215);
        assert_eq!(of("DTSTART:19500102T100000\nRRULE:FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,MO,TH", 1).len(), 62);
    }
    #[test]
    fn a_full_calendar_keeps_the_first_days() {
        // Sixty events every day are more than fit. What is cut off is at the end, never one of the sixty on the first day.
        let from = Date::new(2026, 12, 1);
        let t: String = (0..60).map(|n| format!("BEGIN:VEVENT\nUID:{n}\nSUMMARY:{n}\nDTSTART:20260101T{:02}0000\nRRULE:FREQ=DAILY\nEND:VEVENT\n", n % 24)).collect();
        let all = events(&t, from, from.add(430), &|u| u);
        assert_eq!(all.len(), EVENTS);
        let first: HashSet<&str> = all.iter().filter(|e| Date::of(e.start) == from).map(|e| e.title.as_str()).collect();
        assert_eq!(first.len(), 60);
        assert!(all.windows(2).all(|w| w[0].start <= w[1].start));
        assert!(Date::of(all[EVENTS - 1].start) < from.add(340));
    }
    #[test]
    fn a_long_past_leaves_room_for_today() {
        let event = |day: &str| format!("BEGIN:VEVENT\nSUMMARY:{day}\nDTSTART:{day}T100000\nEND:VEVENT\n");
        let today = Date::new(2026, 12, 24);
        let of = |many: &str| events(&(event(many).repeat(ENTRIES) + &event("20261224")), today, today.add(1), &|u| u).len();
        assert_eq!((of("20161224"), of("20270101")), (1, 0));
    }
    #[test]
    fn signs_with_a_backslash() {
        for (written, meant) in [
            (r"\\\\srv\\new\\notes", r"\\srv\new\notes"),
            (r"Room 1\, left\; up\nBring tea\NThanks", "Room 1, left; up Bring tea Thanks"),
            (r"a\\, b", r"a\, b"),
            (r"C:\temp", r"C:\temp"),
            ("end\\", "end\\"),
        ] {
            assert_eq!(unescape(written), meant, "{written}");
        }
    }
    #[test]
    fn an_unbalanced_alarm_does_not_hide_the_next_event() {
        for alarm in ["BEGIN:VALARM", "END:VALARM"] {
            let first = format!("BEGIN:VEVENT\n{alarm}\nEND:VEVENT");
            let next = "BEGIN:VEVENT\nSUMMARY:Lunch\nDTSTART:20261224T120000\nEND:VEVENT";
            let r = list(&format!("{first}\n{next}"), Date::new(2026, 12, 24), 1);
            assert_eq!(r, [("Lunch".to_string(), "2026-12-24 12:00".to_string())]);
        }
    }
    #[test]
    fn parts_in_any_capitals() {
        for write in [str::to_uppercase as fn(&str) -> String, str::to_lowercase] {
            let zone = NEW_YORK.lines().map(|l| if l.starts_with("BEGIN") || l.starts_with("END") { write(l) } else { l.into() }).collect::<Vec<_>>().join("\n");
            let event = "SUMMARY:x\nDTSTART;TZID=America/New_York:20261207T093000";
            let r = list(&format!("{zone}\n{}\n{event}\n{}", write("Begin:VEvent"), write("End:VEvent")), Date::new(2026, 12, 7), 1);
            assert_eq!(r, [("x".to_string(), "2026-12-07 15:30".to_string())]);
        }
    }
    #[test]
    fn utc_suffix_is_case_insensitive() {
        let day = Date::new(2026, 12, 28);
        let here = |utc| utc + 330 * 60;
        for (suffix, minutes) in [("Z", 870), ("z", 870), ("", 540)] {
            let start = format!("20261228T090000{suffix}");
            let text = format!("BEGIN:VEVENT\nDTSTART:{start}\nDTEND:20261228T100000{suffix}\nEND:VEVENT");
            let found = events(&text, day, day.add(1), &here);
            assert_eq!(found.len(), 1);
            assert_eq!(found[0].start, day.at(minutes), "{start}");
            assert_eq!(found[0].end, day.at(minutes + 60), "{start}");
            assert_eq!(stamp(&start, &here), Some((day.at(minutes), false)), "{start}");
        }
    }
    #[test]
    fn single_folded_and_utc() {
        let r = list("BEGIN:VEVENT\nSUMMARY:Design\\, rev\n iew\nDTSTART:20261224T130000Z\nDTEND:20261224T140000Z\nBEGIN:VALARM\nSUMMARY:no\nEND:VALARM\nEND:VEVENT", Date::new(2026, 12, 24), 1);
        assert_eq!(r, [("Design, review".to_string(), "2026-12-24 14:00".to_string())]);
    }
    /// The way Google writes it.
    const NEW_YORK: &str = "BEGIN:VTIMEZONE\nTZID:America/New_York\nBEGIN:DAYLIGHT\nTZOFFSETFROM:-0500\nTZOFFSETTO:-0400\nDTSTART:19700308T020000\nRRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU\nEND:DAYLIGHT\nBEGIN:STANDARD\nTZOFFSETFROM:-0400\nTZOFFSETTO:-0500\nDTSTART:19701101T020000\nRRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU\nEND:STANDARD\nEND:VTIMEZONE";
    #[test]
    fn other_time_zones() {
        let at = |event: &str, from: Date, days| list(&format!("{NEW_YORK}\nBEGIN:VEVENT\nUID:a\nSUMMARY:x\n{event}\nEND:VEVENT"), from, days).into_iter().map(|e| e.1).collect::<Vec<_>>();
        let standup = "DTSTART;TZID=America/New_York:20261207T093000\nRRULE:FREQ=WEEKLY;BYDAY=MO";
        assert_eq!(at(standup, Date::new(2026, 12, 21), 7), ["2026-12-21 15:30"]);
        assert_eq!(at(standup, Date::new(2027, 3, 8), 14), ["2027-03-08 15:30", "2027-03-15 14:30"], "they change their clocks, we do not");
        assert_eq!(at("DTSTART;TZID=America/New_York:20261204T200000\nRRULE:FREQ=WEEKLY;BYDAY=FR", Date::new(2026, 12, 12), 7), ["2026-12-12 2:00"], "still Friday over there");
        assert_eq!(
            at(
                "DTSTART;TZID=America/New_York:20261207T093000\nRRULE:FREQ=DAILY;UNTIL=20261211T143000Z\nEXDATE;TZID=America/New_York:20261208T093000\nEXDATE:20261209T143000Z\nEND:VEVENT\nBEGIN:VEVENT\nUID:a\nRECURRENCE-ID;TZID=America/New_York:20261210T093000\nDTSTART;TZID=America/New_York:20261210T110000",
                Date::new(2026, 12, 7), 7),
            ["2026-12-07 15:30", "2026-12-10 17:00", "2026-12-11 15:30"]
        );
        assert_eq!(at("DTSTART;VALUE=DATE;TZID=America/New_York:20261224", Date::new(2026, 12, 24), 1), ["2026-12-24 0:00"], "a whole day stays one");
        assert_eq!(at("DTSTART;TZID=Nowhere:20261224T093000", Date::new(2026, 12, 24), 1), ["2026-12-24 9:30"]);
    }
    #[test]
    fn time_zones_of_outlook() {
        let zone = "BEGIN:VTIMEZONE\nTZID:(UTC-05:00) Eastern Time\\, US\nBEGIN:STANDARD\nDTSTART:16010101T020000\nTZOFFSETFROM:-0400\nTZOFFSETTO:-0500\nRRULE:FREQ=YEARLY;INTERVAL=1;BYDAY=1SU;BYMONTH=11\nEND:STANDARD\nBEGIN:DAYLIGHT\nDTSTART:16010101T020000\nTZOFFSETFROM:-0500\nTZOFFSETTO:-0400\nRRULE:FREQ=YEARLY;INTERVAL=1;BYDAY=2SU;BYMONTH=3\nEND:DAYLIGHT\nEND:VTIMEZONE";
        let r =
            list(&format!("{zone}\nBEGIN:VEVENT\nSUMMARY:x\nDTSTART;TZID=\"(UTC-05:00) Eastern Time, US\":20260601T093000\nRRULE:FREQ=MONTHLY;BYMONTHDAY=1\nEND:VEVENT"), Date::new(2026, 10, 15), 60);
        assert_eq!(r.iter().map(|e| e.1.as_str()).collect::<Vec<_>>(), ["2026-11-01 15:30", "2026-12-01 15:30"]);
    }
    #[test]
    fn clocks_that_change() {
        let zones = zones(&format!("\n{NEW_YORK}\n"), Date::new(2030, 1, 1).at(0));
        let ny = &zones[1];
        let utc = |m, d, minutes| crate::date::clock(crate::date::minutes(ny.utc(Date::new(2007, m, d).at(minutes))), true);
        // Both examples are from RFC 5545, 3.3.5.
        assert_eq!(utc(11, 4, 90), "5:30", "twice that night, and the first time is meant");
        assert_eq!(utc(3, 11, 150), "7:30", "never that night, so it is an hour later");
        for (m, d) in [(1, 1), (3, 10), (3, 12), (7, 1), (11, 3), (11, 5)] {
            let t = Date::new(2027, m, d).at(720);
            assert_eq!(ny.clock(ny.utc(t)), t);
        }
    }
    #[test]
    fn utc_does_not_follow_the_clocks_here() {
        let summer = Date::new(2026, 10, 25).at(60);
        let here = |utc| utc + if utc < summer { 7200 } else { 3600 };
        let t = "BEGIN:VEVENT\nDTSTART:20261019T130000Z\nRRULE:FREQ=WEEKLY\nEND:VEVENT";
        let hours: Vec<_> = events(t, Date::new(2026, 10, 19), Date::new(2026, 11, 1), &here).iter().map(|e| crate::date::minutes(e.start) / 60).collect();
        assert_eq!(hours, [15, 14]);
    }
    #[test]
    fn an_event_takes_as_long_on_the_day_the_clocks_change() {
        let ends = |event: &str, day: Date, change: i64, ahead: (i64, i64)| {
            let t = format!("BEGIN:VEVENT\n{event}\nEND:VEVENT");
            let all = events(&t, day.add(-2), day.add(3), &|utc| utc + if utc < change { ahead.0 } else { ahead.1 } * 3600);
            let clock = |t| crate::date::clock(crate::date::minutes(t), true);
            all.iter().map(|e| format!("{} – {}", clock(e.start), clock(e.end))).collect::<Vec<_>>()
        };
        let spring = Date::new(2026, 3, 29);
        for end in ["DTEND:20260328T013000Z", "DURATION:PT1H"] {
            let r = ends(&format!("DTSTART:20260328T003000Z\n{end}\nRRULE:FREQ=DAILY;COUNT=3"), spring, spring.at(60), (1, 2));
            assert_eq!(r, ["1:30 – 2:30", "1:30 – 3:30", "2:30 – 3:30"], "{end}");
        }
        let autumn = Date::new(2026, 10, 25);
        let r = ends("DTSTART:20261024T000000Z\nDTEND:20261024T030000Z\nRDATE:20261025T000000Z,20261026T000000Z", autumn, autumn.at(60), (2, 1));
        assert_eq!(r, ["2:00 – 5:00", "2:00 – 4:00", "1:00 – 4:00"]);
        let r = ends("DTSTART:20260328T100000Z\nDURATION:P1D", spring, spring.at(60), (1, 2));
        assert_eq!(r, ["11:00 – 11:00"], "a day later at the same time");
    }
    #[test]
    fn a_whole_number_of_hours_is_elapsed_time_even_across_clock_changes() {
        let day = Date::new(2026, 3, 28);
        let change = day.add(1).at(60);
        let here = |utc| utc + if utc < change { 3600 } else { 7200 };
        let event = |duration| format!("BEGIN:VEVENT\nDTSTART:20260328T100000Z\nDURATION:{duration}\nEND:VEVENT");
        let times = |duration| {
            let e = events(&event(duration), day, day.add(3), &here);
            (e[0].start, e[0].end)
        };
        assert_eq!(times("P1D"), (day.at(11 * 60), day.add(1).at(11 * 60)));
        assert_eq!(times("PT24H"), (day.at(11 * 60), day.add(1).at(12 * 60)));
        assert_eq!(times("PT1440M"), times("PT24H"));
        assert_eq!(times("PT86400S"), times("PT24H"));
        assert_eq!(times("PT48H"), (day.at(11 * 60), day.add(2).at(12 * 60)));
        let autumn = Date::new(2026, 10, 24);
        let change = autumn.add(1).at(60);
        let event = "BEGIN:VEVENT\nDTSTART:20261024T100000Z\nDURATION:PT24H\nRRULE:FREQ=DAILY;COUNT=2\nEND:VEVENT";
        let times: Vec<_> = events(event, autumn, autumn.add(3), &|u| u + if u < change { 7200 } else { 3600 }).into_iter().map(|e| (e.start, e.end)).collect();
        assert_eq!(times, [(autumn.at(12 * 60), autumn.add(1).at(11 * 60)), (autumn.add(1).at(11 * 60), autumn.add(2).at(11 * 60))]);
    }
    #[test]
    fn rules_that_name_months_and_days() {
        let days = |rule: &str, start: &str, n| {
            let r = list(&format!("BEGIN:VEVENT\nSUMMARY:x\nDTSTART:{start}\nRRULE:{rule}\nEND:VEVENT"), Date::new(2026, 11, 1), n);
            r.into_iter().map(|e| e.1.split(' ').next().unwrap().to_string()).collect::<Vec<_>>()
        };
        assert_eq!(days("FREQ=YEARLY;BYMONTH=11;BYDAY=4TH", "20251127T090000", 400), ["2026-11-26", "2027-11-25"], "Thanksgiving");
        assert_eq!(days("FREQ=YEARLY;BYMONTH=12,11;BYMONTHDAY=24", "20251124T090000", 60), ["2026-11-24", "2026-12-24"]);
        assert_eq!(days("FREQ=MONTHLY;BYMONTHDAY=1,-1", "20251101T090000", 61), ["2026-11-01", "2026-11-30", "2026-12-01", "2026-12-31"]);
        assert_eq!(days("FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=30", "20260101T090000", 400), [""; 0]);
    }
    #[test]
    fn mixed_case_rules_keep_the_weekdays_and_count() {
        let text = "BEGIN:VEVENT\nSUMMARY:Team Sync\nDTSTART:20261207T090000\nrrule:freq=Weekly;ByDay=mo,We;count=2\nEND:VEVENT";
        let r = list(text, Date::new(2026, 12, 1), 31);
        assert_eq!(r, [("Team Sync".to_string(), "2026-12-07 9:00".to_string()), ("Team Sync".to_string(), "2026-12-09 9:00".to_string())]);
    }
    #[test]
    fn a_calendar_that_was_cut_off() {
        let t = "BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n";
        assert!(whole(t) && whole(&t.to_lowercase()) && whole(&format!("{t}<!-- cached -->")));
        assert!(!whole(&t[..t.len() - 5]) && !whole("<html>") && !whole("") && !whole(&format!("{t}BEGIN:VCALENDAR\r\n")));
    }
    #[test]
    fn weeks_begin_where_the_rule_says() {
        let days = |rule: &str, start: &str, from: Date, n| {
            let r = list(&format!("BEGIN:VEVENT\nSUMMARY:x\nDTSTART:{start}\nRRULE:{rule}\nEND:VEVENT"), from, n);
            r.into_iter().map(|e| e.1.split(' ').next().unwrap().to_string()).collect::<Vec<_>>()
        };
        // Both examples are from RFC 5545, 3.8.5.3.
        let aug = |start: &str| days(&format!("FREQ=WEEKLY;INTERVAL=2;COUNT=4;BYDAY=TU,SU;WKST={start}"), "19970805T090000", Date::new(1997, 8, 1), 31);
        assert_eq!(aug("MO"), ["1997-08-05", "1997-08-10", "1997-08-19", "1997-08-24"]);
        assert_eq!(aug("SU"), ["1997-08-05", "1997-08-17", "1997-08-19", "1997-08-31"]);
        assert_eq!(days("FREQ=WEEKLY;WKST=SU;INTERVAL=2;BYDAY=SU,WE", "20261206T090000", Date::new(2026, 12, 1), 31), ["2026-12-06", "2026-12-09", "2026-12-20", "2026-12-23"]);
    }
    #[test]
    fn weekly_positions_count_only_the_selected_days() {
        let days = |rule: &str, start: &str| {
            let text = format!("BEGIN:VEVENT\nSUMMARY:x\nDTSTART:{start}T090000\nRRULE:FREQ=WEEKLY;COUNT=2;{rule}\nEND:VEVENT");
            list(&text, Date::new(2026, 12, 1), 31).into_iter().map(|e| e.1).collect::<Vec<_>>()
        };
        assert_eq!(days("BYDAY=FR,MO,WE;BYSETPOS=-1", "20261204"), ["2026-12-04 9:00", "2026-12-11 9:00"]);
        assert_eq!(days("WKST=SU;BYDAY=MO,SU;BYSETPOS=1", "20261206"), ["2026-12-06 9:00", "2026-12-13 9:00"]);
        assert_eq!(days("BYMONTH=12;BYDAY=MO,TU;BYSETPOS=1", "20261201"), ["2026-12-01 9:00", "2026-12-07 9:00"]);
    }
    #[test]
    fn weekly_with_exceptions_and_moves() {
        let r = list(
            "BEGIN:VEVENT\nUID:a\nSUMMARY:Standup\nDTSTART;TZID=Europe/Warsaw:20261130T093000\nRRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR\nEXDATE;TZID=Europe/Warsaw:20261225T093000\nEND:VEVENT\nBEGIN:VEVENT\nUID:a\nRECURRENCE-ID:20261223T093000\nSUMMARY:Standup late\nDTSTART:20261223T110000\nEND:VEVENT",
            Date::new(2026, 12, 21), 7);
        assert_eq!(r.iter().map(|x| x.1.as_str()).collect::<Vec<_>>(), ["2026-12-21 9:30", "2026-12-23 11:00"]);
    }
    #[test]
    fn every_rule_keeps_to_its_months() {
        let days = |rule: &str, start: &str, from: Date, n| {
            let r = list(&format!("BEGIN:VEVENT\nSUMMARY:x\nDTSTART:{start}\nRRULE:{rule}\nEND:VEVENT"), from, n);
            r.into_iter().map(|e| e.1.split(' ').next().unwrap().to_string()).collect::<Vec<_>>()
        };
        let year = |rule: &str, start: &str| days(rule, start, Date::new(2026, 1, 1), 365);
        assert_eq!(year("FREQ=DAILY;BYMONTHDAY=31,-1;COUNT=3", "20260131T090000"), ["2026-01-31", "2026-02-28", "2026-03-31"]);
        assert_eq!(year("FREQ=DAILY;BYMONTHDAY=1;BYDAY=SU;BYMONTH=2,4,11;COUNT=2", "20260201T090000"), ["2026-02-01", "2026-11-01"]);
        assert_eq!(year("FREQ=MONTHLY;BYMONTH=1,4,7,10;BYMONTHDAY=1", "20260101T090000"), ["2026-01-01", "2026-04-01", "2026-07-01", "2026-10-01"], "once a quarter");
        assert_eq!(year("FREQ=WEEKLY;BYDAY=MO;BYMONTH=11", "20261116T090000"), ["2026-11-16", "2026-11-23", "2026-11-30"]);
        assert_eq!(year("FREQ=DAILY;INTERVAL=10;BYMONTH=2,3;COUNT=4", "20260210T090000"), ["2026-02-10", "2026-02-20", "2026-03-02", "2026-03-12"]);
        assert_eq!(days("FREQ=DAILY;BYMONTH=1;COUNT=32", "20260101T090000", Date::new(2027, 1, 1), 31), ["2027-01-01"], "the months between do not count");
    }
    #[test]
    fn rules() {
        let one =
            |rule: &str, start: &str, from: Date, days| list(&format!("BEGIN:VEVENT\nSUMMARY:x\nDTSTART:{start}\nRRULE:{rule}\nEND:VEVENT"), from, days).into_iter().map(|x| x.1).collect::<Vec<_>>();
        assert_eq!(one("FREQ=DAILY;COUNT=3", "20261224T100000", Date::new(2026, 12, 20), 30).len(), 3);
        assert_eq!(one("FREQ=DAILY;INTERVAL=2;UNTIL=20261230", "20261224T100000", Date::new(2026, 12, 20), 30).len(), 4);
        assert_eq!(one("FREQ=MONTHLY;BYDAY=-1FR", "20261127T100000", Date::new(2026, 12, 1), 31), ["2026-12-25 10:00"]);
        assert_eq!(one("FREQ=MONTHLY;BYDAY=2TU", "20261110T100000", Date::new(2026, 12, 1), 31), ["2026-12-08 10:00"]);
        assert_eq!(one("FREQ=MONTHLY", "20260131T100000", Date::new(2026, 3, 1), 31), ["2026-03-31 10:00"]);
        assert_eq!(one("FREQ=YEARLY", "19900315", Date::new(2027, 3, 1), 31), ["2027-03-15 0:00"]);
        assert_eq!(one("FREQ=SECONDLY", "20261224T100000", Date::new(2026, 12, 24), 1).len(), 1);
    }
    #[test]
    fn dates_that_were_added() {
        let at = |body: &str| list(&format!("{NEW_YORK}\nBEGIN:VEVENT\nUID:a\nSUMMARY:x\n{body}\nEND:VEVENT"), Date::new(2026, 12, 1), 31).into_iter().map(|e| e.1).collect::<Vec<_>>();
        assert_eq!(at("DTSTART:20261201T090000\nRDATE:20261209T100000,20261217T090000\nRDATE:20261203T090000"), ["2026-12-01 9:00", "2026-12-03 9:00", "2026-12-09 10:00", "2026-12-17 9:00"]);
        assert_eq!(at("DTSTART:20261201T090000\nRRULE:FREQ=WEEKLY;COUNT=2\nRDATE:20261208T090000,20261210T090000"), ["2026-12-01 9:00", "2026-12-08 9:00", "2026-12-10 9:00"], "in both is still once");
        assert_eq!(
            at("DTSTART;TZID=America/New_York:20261201T093000\nRDATE;TZID=America/New_York:20261202T093000\nRDATE;VALUE=PERIOD:20261203T143000Z/PT1H"),
            ["2026-12-01 15:30", "2026-12-02 15:30", "2026-12-03 15:30"]
        );
        assert_eq!(at("DTSTART;VALUE=DATE:20261224\nRDATE;VALUE=DATE:20261231"), ["2026-12-24 0:00", "2026-12-31 0:00"]);
        assert_eq!(at("DTSTART:20261201T090000\nRDATE:20261209T090000,20261210T090000\nEXDATE:20261209T090000"), ["2026-12-01 9:00", "2026-12-10 9:00"]);
    }
    #[test]
    fn extra_dates_keep_their_own_lengths() {
        let event = "BEGIN:VEVENT\nDTSTART:20261201T090000Z\nDTEND:20261201T100000Z\nRRULE:FREQ=DAILY;COUNT=4\nRDATE;VALUE=PERIOD:20261202T090000Z/20261202T113000Z,20261203T090000Z/PT30M,20261205T090000Z/PT2H\nRDATE:20261202T090000Z\nEXDATE:20261205T090000Z\nEND:VEVENT";
        let day = Date::new(2026, 12, 1);
        let times: Vec<_> = events(event, day, day.add(5), &|u| u + 3600).into_iter().map(|e| (Date::of(e.start), (e.end - e.start) / 60)).collect();
        assert_eq!(times, [(day, 60), (day.add(1), 150), (day.add(2), 30), (day.add(3), 60)]);
    }
    #[test]
    fn an_extra_period_can_reach_the_calendar_from_the_day_before() {
        let event = "BEGIN:VEVENT\nDTSTART:20261201T090000\nDURATION:PT1H\nRDATE;VALUE=PERIOD:20261209T220000/20261210T020000\nEND:VEVENT";
        let day = Date::new(2026, 12, 10);
        let all = events(event, day, day.add(1), &|u| u);
        assert_eq!(all.len(), 1);
        assert_eq!((all[0].start, all[0].end), (day.add(-1).at(22 * 60), day.at(120)));
    }
    #[test]
    fn an_extra_period_uses_its_time_zone_and_duration_units() {
        let event = format!(
            "{NEW_YORK}\nBEGIN:VEVENT\nDTSTART;TZID=America/New_York:20260307T120000\nDURATION:PT1H\nRDATE;TZID=America/New_York;VALUE=PERIOD:20260307T120000/P1D,20260308T013000/PT2H\nEND:VEVENT"
        );
        let day = Date::new(2026, 3, 7);
        let times: Vec<_> = events(&event, day, day.add(3), &|u| u).into_iter().map(|e| (e.start, e.end)).collect();
        assert_eq!(times, [(day.at(17 * 60), day.add(1).at(16 * 60)), (day.add(1).at(6 * 60 + 30), day.add(1).at(8 * 60 + 30))]);
    }
    #[test]
    fn a_period_ending_beyond_the_window_uses_the_later_offset() {
        let event = format!("{NEW_YORK}\nBEGIN:VEVENT\nDTSTART;TZID=America/New_York:20260301T120000\nRDATE;TZID=America/New_York;VALUE=PERIOD:20260301T120000/20260315T120000\nEND:VEVENT");
        let day = Date::new(2026, 3, 1);
        let all = events(&event, day, day.add(1), &|u| u);
        assert_eq!(all.len(), 1);
        assert_eq!((all[0].start, all[0].end), (day.at(17 * 60), day.add(14).at(16 * 60)));
    }
    #[test]
    fn bad_periods_do_not_make_extra_events() {
        let event = "BEGIN:VEVENT\nDTSTART:20261201T090000\nDURATION:PT1H\nRDATE;VALUE=PERIOD:20261202T090000/PT0S,20261203T090000/-PT1H,20261204T090000/20261204T080000,20261205T090000/garbage,20261206/20261207\nRDATE:20261207T090000\nEND:VEVENT";
        let day = Date::new(2026, 12, 1);
        let days: Vec<_> = events(event, day, day.add(7), &|u| u).into_iter().map(|e| Date::of(e.start)).collect();
        assert_eq!(days, [day, day.add(6)]);
    }
    #[test]
    fn monthly_plain_weekdays_include_every_match() {
        let r = list("BEGIN:VEVENT\nSUMMARY:x\nDTSTART:20261207T090000\nRRULE:FREQ=MONTHLY;BYDAY=MO;COUNT=5\nEND:VEVENT", Date::new(2026, 12, 1), 50);
        assert_eq!(r.iter().map(|e| e.1.as_str()).collect::<Vec<_>>(), ["2026-12-07 9:00", "2026-12-14 9:00", "2026-12-21 9:00", "2026-12-28 9:00", "2027-01-04 9:00",]);
    }
    #[test]
    fn monthly_weekdays_are_counted_in_date_order() {
        let r = list("BEGIN:VEVENT\nSUMMARY:x\nDTSTART:20261207T090000\nRRULE:FREQ=MONTHLY;BYDAY=-1FR,1MO;COUNT=3\nEND:VEVENT", Date::new(2026, 12, 1), 62);
        assert_eq!(r.iter().map(|e| e.1.as_str()).collect::<Vec<_>>(), ["2026-12-07 9:00", "2026-12-25 9:00", "2027-01-04 9:00"]);
    }
    #[test]
    fn monthly_overlapping_weekdays_count_once() {
        let r = list("BEGIN:VEVENT\nSUMMARY:x\nDTSTART:20260803T090000\nRRULE:FREQ=MONTHLY;BYDAY=1MO,-5MO;COUNT=3\nEXDATE:20260907T090000\nEND:VEVENT", Date::new(2026, 8, 1), 92);
        assert_eq!(r.iter().map(|e| e.1.as_str()).collect::<Vec<_>>(), ["2026-08-03 9:00", "2026-10-05 9:00"]);
    }
    #[test]
    fn monthly_weekdays_respect_start_and_until() {
        let r = list("BEGIN:VEVENT\nSUMMARY:x\nDTSTART:20261209T090000\nRRULE:FREQ=MONTHLY;BYDAY=WE,MO;UNTIL=20270104T090000\nEND:VEVENT", Date::new(2026, 12, 1), 45);
        assert_eq!(
            r.iter().map(|e| e.1.as_str()).collect::<Vec<_>>(),
            ["2026-12-09 9:00", "2026-12-14 9:00", "2026-12-16 9:00", "2026-12-21 9:00", "2026-12-23 9:00", "2026-12-28 9:00", "2026-12-30 9:00", "2027-01-04 9:00",]
        );
    }
    #[test]
    fn monthly_places_among_the_weekdays() {
        let days = |rule: &str| {
            let r = list(&format!("BEGIN:VEVENT\nSUMMARY:x\nDTSTART:20261201T090000\nRRULE:FREQ=MONTHLY;{rule}\nEND:VEVENT"), Date::new(2026, 12, 1), 62);
            r.into_iter().map(|e| e.1.split(' ').next().unwrap().to_string()).collect::<Vec<_>>()
        };
        assert_eq!(days("BYDAY=TU;BYSETPOS=2"), ["2026-12-08", "2027-01-12"], "the second Tuesday");
        assert_eq!(days("BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1"), ["2026-12-31", "2027-01-29"], "the last working day");
        assert_eq!(days("BYDAY=SA,SU;BYSETPOS=1,-1;COUNT=3"), ["2026-12-05", "2026-12-27", "2027-01-02"]);
    }
    #[test]
    fn daily_keeps_to_its_weekdays() {
        let r = list("BEGIN:VEVENT\nSUMMARY:x\nDTSTART:20261221T090000\nRRULE:FREQ=DAILY;BYDAY=MO,TU,WE,TH,FR;COUNT=7\nEND:VEVENT", Date::new(2026, 12, 21), 14);
        assert_eq!(
            r.iter().map(|e| e.1.as_str()).collect::<Vec<_>>(),
            ["2026-12-21 9:00", "2026-12-22 9:00", "2026-12-23 9:00", "2026-12-24 9:00", "2026-12-25 9:00", "2026-12-28 9:00", "2026-12-29 9:00"]
        );
    }
    #[test]
    fn length_from_duration() {
        let len = |body: &str| {
            let t = format!("BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nSUMMARY:x\r\n{body}\r\nEND:VEVENT\r\nEND:VCALENDAR");
            events(&t, Date::new(2026, 12, 20), Date::new(2026, 12, 31), &|u| u).into_iter().map(|e| (e.end - e.start) / 60).collect::<Vec<_>>()
        };
        assert_eq!(len("DTSTART:20261222T090000\r\nDURATION:PT1H30M"), [90]);
        assert_eq!(len("DTSTART;VALUE=DATE:20261222\r\nDURATION:P2D"), [2 * 24 * 60]);
        assert_eq!(len("DTSTART:20261222T090000\r\nDURATION:P1W"), [7 * 24 * 60]);
        assert_eq!(len("DTSTART:20261222T090000\r\nDTEND:20261222T100000\r\nDURATION:PT5H"), [60], "DTEND wins");
        for bad in ["P1M", "PT", "P", "-PT1H", "PT1H5", "PTXH"] {
            assert_eq!(len(&format!("DTSTART:20261222T090000\r\nDURATION:{bad}")), [0], "{bad}");
        }
    }
    #[test]
    fn times_that_do_not_exist() {
        let at = |t: &str| list(&format!("BEGIN:VEVENT\nSUMMARY:x\nDTSTART:20261222T{t}\nEND:VEVENT"), Date::new(2026, 12, 20), 10).into_iter().map(|e| e.1).collect::<Vec<_>>();
        assert_eq!(at("093000"), ["2026-12-22 9:30"]);
        assert_eq!(at("240000"), ["2026-12-23 0:00"], "midnight, the way some write it");
        for bad in ["250000", "097500", "093099", "-10000", "09-100"] {
            assert!(at(bad).is_empty(), "{bad}");
        }
        // Nor does anything last for all time.
        let forever = format!("BEGIN:VEVENT\nDTSTART:20261222T090000\nDURATION:PT{}S\nEND:VEVENT", i64::MAX);
        let e = events(&forever, Date::new(2026, 12, 20), Date::new(2026, 12, 31), &|u| u);
        assert_eq!(e.iter().map(|e| e.end - e.start).collect::<Vec<_>>(), [LONGEST]);
    }
    #[test]
    fn garbage_is_harmless() {
        assert!(events("BEGIN:VEVENT\nDTSTART:2026\nDTSTART:ąąąąąąąąąąąą\nRRULE:FREQ=WEEKLY;BYDAY=X\nRRULE:FREQ=WEEKLY;BYDAY=€\nEND:VEVENT", Date::new(2026, 1, 1), Date::new(2026, 2, 1), &|x| x)
            .is_empty());
    }
    #[test]
    fn yearly_weekdays_without_a_month_are_counted_across_the_year() {
        let days = |start: &str, rule: &str| {
            let event = format!("BEGIN:VEVENT\nSUMMARY:x\nDTSTART:{start}T090000\nRRULE:FREQ=YEARLY;COUNT=3;{rule}\nEND:VEVENT");
            list(&event, Date::new(2026, 1, 1), 1100).into_iter().map(|e| e.1[..10].to_string()).collect::<Vec<_>>()
        };
        assert_eq!(days("20260105", "BYDAY=1MO"), ["2026-01-05", "2027-01-04", "2028-01-03"]);
        assert_eq!(days("20261225", "BYDAY=-1FR"), ["2026-12-25", "2027-12-31", "2028-12-29"]);
        assert_eq!(days("20260131", "BYMONTHDAY=-1"), ["2026-01-31", "2026-02-28", "2026-03-31"]);
        assert_eq!(days("20260105", "BYDAY=MO;BYSETPOS=1"), ["2026-01-05", "2027-01-04", "2028-01-03"]);
        assert_eq!(days("20260105", "BYMONTH=1,2;BYDAY=1MO"), ["2026-01-05", "2026-02-02", "2027-01-04"]);
        assert_eq!(days("20260518", "BYDAY=20MO"), ["2026-05-18", "2027-05-17", "2028-05-15"], "the 20th Monday");
        assert_eq!(days("20260213", "BYDAY=FR;BYMONTHDAY=13"), ["2026-02-13", "2026-03-13", "2026-11-13"]);
        assert_eq!(days("20260105", ""), ["2026-01-05", "2027-01-05", "2028-01-05"]);
    }
    #[test]
    fn yearly_year_days_are_counted_from_either_end() {
        let days = |start: &str, rule: &str| {
            let event = format!("BEGIN:VEVENT\nSUMMARY:x\nDTSTART:{start}T090000\nRRULE:FREQ=YEARLY;{rule}\nEND:VEVENT");
            list(&event, Date::new(2026, 1, 1), 1100).into_iter().map(|e| e.1[..10].to_string()).collect::<Vec<_>>()
        };
        assert_eq!(days("20260410", "BYYEARDAY=100,200,300;COUNT=5"), ["2026-04-10", "2026-07-19", "2026-10-27", "2027-04-10", "2027-07-19"]);
        assert_eq!(days("20260410", "BYYEARDAY=100;COUNT=3"), ["2026-04-10", "2027-04-10", "2028-04-09"], "leap years change the date of the hundredth day");
        assert_eq!(days("20261231", "BYYEARDAY=-1,-366;COUNT=4"), ["2026-12-31", "2027-12-31", "2028-01-01", "2028-12-31"], "the 366th day from the end exists only in leap years");
        assert_eq!(days("20260719", "BYYEARDAY=100,200,300;BYMONTH=4,7;BYSETPOS=-1;COUNT=2"), ["2026-07-19", "2027-07-19"], "month filtering precedes positions");
        assert_eq!(days("20260410", "BYYEARDAY=100,200;INTERVAL=2;UNTIL=20280409T090000"), ["2026-04-10", "2026-07-19", "2028-04-09"]);
        assert_eq!(days("20260410", "BYYEARDAY=100;BYMONTHDAY=10;COUNT=2"), ["2026-04-10", "2027-04-10"]);
        assert_eq!(days("20260105", "BYYEARDAY=5,12,13;BYDAY=MO;COUNT=2"), ["2026-01-05", "2026-01-12"]);
    }
}
