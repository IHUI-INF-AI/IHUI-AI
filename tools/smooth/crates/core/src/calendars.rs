//! Other calendars than the Gregorian one: the days of a second one stand below those of the month, and some can take its place. All of
//! this is only about what is shown, a `Date` stays what it is.
//!
//! Windows knows them, in its ICU, and is asked with a `locale` and a pattern. One more needs its name in `Calendar`, in `locale` and in the
//! settings.
//!
//! Only the lunar calendar of Vietnam is not among them. It has the rules of the Chinese one, but goes by the clock of Hanoi: a new moon
//! shortly before midnight there is on the next day in Beijing, and now and then that moves a whole month. A month begins on the day of the
//! new moon, and the one with the winter solstice is the 11th. When there are 13 from one 11th to the next, the first in which the sun does
//! not pass a multiple of 30° is a leap month, with the number of the one before. Where moon and sun are follows Meeus, *Astronomical
//! Algorithms*, chapters 49 and 25.
use crate::config::Calendar;
use crate::date::Date;

/// A day as another calendar has it, all of it in words.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Day {
    /// Its number in the month.
    pub number: String,
    /// The month, as it stands in a date and as it stands alone.
    pub month: String,
    pub title: String,
    pub year: String,
    /// `24 Ordibehesht`.
    pub full: String,
    /// `24/2/1405`.
    pub digits: String,
}

impl Day {
    /// What ICU is to write, given its own ways to write a day with its month and a date in numbers.
    pub fn pattern(full: &str, digits: &str) -> String {
        // Which calendar it is needs no words: it was chosen.
        let digits = digits.replace('G', "");
        format!("d|MMMM|LLLL|y|{full}|{}", digits.trim())
    }
    /// And what came of it.
    pub fn read(s: &str) -> Option<Self> {
        let mut parts = s.split('|').map(String::from);
        let mut next = || parts.next();
        let mut day = Self { number: next()?, month: next()?, title: next()?, year: next()?, full: next()?, digits: next()? };
        // Windows knows nothing of the `1er` of French.
        if let Some(month) = day.full.strip_prefix("1 ") {
            day.full = format!("{} {month}", crate::i18n::first_day());
        }
        Some(day)
    }
    pub fn first(&self) -> bool {
        matches!(self.number.as_str(), "1" | "初一")
    }
    /// The days people look for: the first of a month, and the full moon of a lunar one in East Asia.
    pub fn marked(&self, of: Calendar) -> bool {
        self.first() || matches!(of, Calendar::Chinese | Calendar::Vietnamese | Calendar::Korean) && matches!(self.number.as_str(), "15" | "十五")
    }
}

/// How ICU is asked for a calendar in the language with that tag. Those of East Asia are written as at home, as Windows does it on its own
/// taskbar: other languages only have numbers for their months.
pub fn locale(of: Calendar, tag: &str) -> Option<String> {
    let chinese = match tag {
        "zh-TW" => "zh_TW",
        "ja" => "ja",
        _ => "zh_CN",
    };
    let (language, calendar, numbers) = match of {
        Calendar::Off | Calendar::Vietnamese => return None,
        Calendar::Gregorian => (tag, "gregorian", "latn"),
        Calendar::Persian => (tag, "persian", "latn"),
        Calendar::Islamic => (tag, "islamic-umalqura", "latn"),
        Calendar::Hebrew => (tag, "hebrew", "latn"),
        Calendar::Chinese => (chinese, "chinese", "hanidays"),
        Calendar::Korean => ("ko", "dangi", "latn"),
    };
    Some(format!("{}@calendar={calendar};numbers={numbers}", language.replace('-', "_")))
}

/// The first day of the month a day is in, and how many days that has. `number`: which day of the month a day is.
pub fn month(day: Date, number: impl Fn(Date) -> Option<i64>) -> Option<(Date, i64)> {
    let first = day.add(1 - number(day)?);
    (28..=31).find(|n| number(first.add(*n)) == Some(1)).map(|n| (first, n))
}
/// The same day so many months further, or the last one where a month has fewer.
pub fn further(day: Date, months: i64, number: impl Fn(Date) -> Option<i64>) -> Option<Date> {
    let (mut first, mut len) = month(day, &number)?;
    let at = day.days() - first.days();
    for _ in 0..months.abs() {
        (first, len) = month(first.add(if months > 0 { len } else { -1 }), &number)?;
    }
    Some(first.add(at.min(len - 1)))
}

/// A day of the lunar calendar of Vietnam, the way it is written there: an `N` stands for a leap month.
pub fn vietnamese(day: Date) -> Day {
    let m = lunar(day.days(), 7.0);
    let (d, month) = (day.days() - m.first + 1, format!("{}{}", m.number, if m.leap { "N" } else { "" }));
    let full = format!("{d}/{month}");
    Day { number: d.to_string(), title: format!("1/{month}"), digits: full.clone(), year: String::new(), month, full }
}

/// Days are counted from 1970.
struct Month {
    first: i64,
    number: i64,
    leap: bool,
}

/// The month a day is in, by a clock that is so many hours ahead of UTC.
fn lunar(day: i64, hours: f64) -> Month {
    let moon = |k| new_moon(k, hours);
    // The last new moon up to the end of a day.
    let last = |day: i64| {
        let mut k = ((day - 10_962) as f64 / 29.530588861).floor() as i64 - 1;
        while moon(k + 1) <= day {
            k += 1;
        }
        k
    };
    let eleventh = |y: i32| {
        let mut day = Date::new(y, 12, 19).days();
        while sign(day + 1, hours) < 9 {
            day += 1;
        }
        last(day)
    };
    let (y, k) = (Date::from_days(day).y, last(day));
    let (from, to) = match eleventh(y) {
        next if k < next => (eleventh(y - 1), next),
        before => (before, eleventh(y + 1)),
    };
    let leap = (from + 1..=k).find(|&k| to - from == 13 && sign(moon(k), hours) == sign(moon(k + 1), hours));
    Month { first: moon(k), number: (10 + k - from - leap.is_some() as i64) % 12 + 1, leap: leap == Some(k) }
}

/// 1970 as a Julian date. Astronomers do not follow the rotation of the earth, which is behind by a little more than a minute.
const EPOCH: f64 = 2_440_587.5 + 70.0 / 86_400.0;

/// The day of a new moon. Number 0 is that of 6 January 2000.
fn new_moon(k: i64, hours: f64) -> i64 {
    let k = k as f64;
    let t = k / 1236.85;
    let e = 1.0 - 0.002516 * t - 0.0000074 * t * t;
    let sun = 2.5534 + 29.1053567 * k - 0.0000014 * t * t;
    let moon = 201.5643 + 385.81693528 * k + 0.0107582 * t * t + 0.00001238 * t.powi(3);
    let node = 2.0 * (160.7108 + 390.67050284 * k - 0.0016118 * t * t - 0.00000227 * t.powi(3));
    // Without the terms below 20 seconds.
    let terms = [
        (-0.40720, moon),
        (0.17241 * e, sun),
        (0.01608, 2.0 * moon),
        (0.01039, node),
        (0.00739 * e, moon - sun),
        (-0.00514 * e, moon + sun),
        (0.00208 * e * e, 2.0 * sun),
        (-0.00111, moon - node),
        (-0.00057, moon + node),
        (0.00056 * e, 2.0 * moon + sun),
        (-0.00042, 3.0 * moon),
        (0.00042 * e, sun + node),
        (0.00038 * e, sun - node),
        (-0.00024 * e, 2.0 * moon - sun),
        (0.000325, 299.77 + 0.107408 * k - 0.009173 * t * t),
        (-0.00017, 124.7746 - 1.56375588 * k),
    ];
    let mean = 2451550.09766 + 29.530588861 * k + 0.00015437 * t * t - 0.00000015 * t.powi(3);
    (mean + terms.iter().map(|(size, at)| size * sin(*at)).sum::<f64>() - EPOCH + hours / 24.0).floor() as i64
}
/// In which twelfth of its way, from the spring equinox on, the sun is when a day begins.
fn sign(day: i64, hours: f64) -> i64 {
    let t = (day as f64 - hours / 24.0 + EPOCH - 2_451_545.0) / 36_525.0;
    let anomaly = 357.52911 + 35999.05029 * t - 0.0001537 * t * t;
    let centre = (1.914602 - 0.004817 * t) * sin(anomaly) + (0.019993 - 0.000101 * t) * sin(2.0 * anomaly) + 0.000289 * sin(3.0 * anomaly);
    let place = 280.46646 + 36000.76983 * t + 0.0003032 * t * t + centre - 0.00569 - 0.00478 * sin(125.04 - 1934.136 * t);
    (place.rem_euclid(360.0) / 30.0) as i64
}
fn sin(degrees: f64) -> f64 {
    degrees.to_radians().sin()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn what_windows_writes_is_taken_apart() {
        assert_eq!(Day::pattern("d MMMM", "G y/M/d"), "d|MMMM|LLLL|y|d MMMM|y/M/d");
        let day = Day::read("1|Ordibehesht|Ordibehesht|1405|1 Ordibehesht|1/2/1405").unwrap();
        assert_eq!((day.first(), day.year.as_str(), day.digits.as_str()), (true, "1405", "1/2/1405"));
        assert!(Day::read("1|2").is_none());
        let full_moon = Day { number: "十五".into(), ..Default::default() };
        assert_eq!([Calendar::Chinese, Calendar::Persian].map(|c| full_moon.marked(c)), [true, false]);
    }
    #[test]
    fn east_asia_is_written_as_at_home() {
        assert_eq!(locale(Calendar::Persian, "pl").unwrap(), "pl@calendar=persian;numbers=latn");
        assert_eq!(locale(Calendar::Islamic, "zh-TW").unwrap(), "zh_TW@calendar=islamic-umalqura;numbers=latn");
        assert_eq!(["pl", "zh-TW", "ja"].map(|l| locale(Calendar::Chinese, l).unwrap()[..2].to_string()), ["zh", "zh", "ja"]);
        assert_eq!(locale(Calendar::Off, "pl"), None);
    }
    #[test]
    fn months_are_found_and_turned() {
        let number = |d: Date| Some(d.d as i64);
        for (y, m, d) in [(2026, 1, 31), (2024, 2, 29), (2027, 2, 1), (2026, 12, 24)] {
            let day = Date::new(y, m, d);
            assert_eq!(month(day, number), Some((Date::new(y, m, 1), day.month_len() as i64)));
            for n in [-14, -1, 0, 1, 12] {
                assert_eq!(further(day, n as i64, number), Some(day.add_months(n)), "{day:?} {n}");
            }
        }
        assert_eq!(month(Date::new(2026, 1, 1), |_| None), None);
        // Months of 29 and 30 days in turn.
        let moons = |d: Date| Some((d.days().rem_euclid(59)) % 30 + 1);
        assert_eq!(month(Date::from_days(59 + 40), moons), Some((Date::from_days(59 + 30), 29)));
        assert_eq!(further(Date::from_days(59 + 29), 1, moons), Some(Date::from_days(59 + 58)));
    }

    fn on(y: i32, m: u8, d: u8) -> String {
        vietnamese(Date::new(y, m, d)).full
    }
    #[test]
    fn new_years() {
        for (y, m, d) in [(1968, 1, 29), (1985, 1, 21), (2007, 2, 17), (2025, 1, 29), (2026, 2, 17), (2030, 2, 2), (2053, 2, 18)] {
            assert_eq!(on(y, m, d), "1/1", "{y}");
        }
        // The same sum an hour further east. From the tables of the Hong Kong Observatory.
        for (y, m, d) in [(1985, 2, 20), (2007, 2, 18), (2025, 1, 29), (2026, 2, 17), (2030, 2, 3), (2053, 2, 19)] {
            let (day, month) = (Date::new(y, m, d).days(), lunar(Date::new(y, m, d).days(), 8.0));
            assert_eq!((month.first, month.number, month.leap), (day, 1, false), "{y}");
        }
    }
    #[test]
    fn leap_months() {
        assert_eq!([on(2025, 7, 24), on(2025, 7, 25), on(2025, 8, 23)], ["30/6", "1/6N", "1/7"]);
        // Three months of this winter are without a multiple of 30°, and only the first is a leap month. Many programs had that wrong.
        let months = [(2033, 12, 22), (2034, 1, 20), (2034, 2, 19)].map(|(y, m, d)| lunar(Date::new(y, m, d).days(), 8.0));
        assert_eq!(months.map(|m| (m.number, m.leap)), [(11, true), (12, false), (1, false)]);
    }
    #[test]
    fn months_follow_each_other() {
        let first = Date::new(1950, 1, 1).days();
        let mut before = lunar(first, 7.0);
        for day in first..first + 150 * 366 {
            let m = lunar(day, 7.0);
            if m.first == before.first {
                assert_eq!((m.number, m.leap), (before.number, before.leap));
                continue;
            }
            assert!(m.first == day && (29..=30).contains(&(m.first - before.first)), "{day}");
            assert!(if m.leap { m.number == before.number && !before.leap } else { m.number == before.number % 12 + 1 }, "{day}");
            before = m;
        }
    }
}
