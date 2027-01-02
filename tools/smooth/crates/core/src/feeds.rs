//! Parsers for the few things that come from the network, and for Steam's own files.
use crate::date::Date;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::path::Path;

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Town {
    pub name: String,
    pub region: String,
    pub lat: f64,
    pub lon: f64,
}

/// What to ask for a town, until there is an answer: as it was typed, and then with the comma that has to stand before
/// a state or a country. `Auburn Washington` alone finds nothing, and `New York` must not be taken apart.
pub fn town_names(typed: &str) -> Vec<String> {
    let words: Vec<&str> = typed.split_whitespace().collect();
    let apart = if typed.contains(',') { 0 } else { words.len().saturating_sub(1).min(3) };
    let with_comma = (1..=apart).map(|n| words.split_at(words.len() - n)).map(|(town, region)| format!("{}, {}", town.join(" "), region.join(" ")));
    std::iter::once(words.join(" ")).chain(with_comma).collect()
}

/// Open-Meteo's geocoding answer: every town of that name, so the user can pick. Its order puts any county seat before
/// a larger town, and dams and hills are in it as well. Here real places come first, those with just this name, by size.
pub fn towns(json: &str, typed: &str) -> Vec<Town> {
    use crate::search::plain;
    let v: Value = serde_json::from_str(json).unwrap_or_default();
    let s = |x: &Value, k: &str| x.get(k).and_then(Value::as_str).unwrap_or("").to_string();
    let name = plain(typed.split(',').next().unwrap_or_default().trim());
    let mut all: Vec<_> = v["results"]
        .as_array()
        .into_iter()
        .flatten()
        .filter_map(|t| {
            let region = [s(t, "admin1"), s(t, "country")].into_iter().filter(|x| !x.is_empty()).collect::<Vec<_>>().join(", ");
            let town = Town { name: s(t, "name"), region, lat: t["latitude"].as_f64()?, lon: t["longitude"].as_f64()? };
            let kind = s(t, "feature_code");
            let place = kind.is_empty() || kind.starts_with("PPL");
            Some(((!place, plain(&town.name) != name, std::cmp::Reverse(t["population"].as_u64().unwrap_or(0))), town))
        })
        .collect();
    all.sort_by_key(|t| t.0);
    all.into_iter().map(|t| t.1).collect()
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Sky {
    Clear,
    Partly,
    Cloudy,
    Fog,
    Rain,
    Snow,
    Storm,
}

pub fn sky(code: i64) -> Sky {
    match code {
        0 | 1 => Sky::Clear,
        2 => Sky::Partly,
        45 | 48 => Sky::Fog,
        51..=67 | 80..=82 => Sky::Rain,
        71..=77 | 85 | 86 => Sky::Snow,
        95.. => Sky::Storm,
        _ => Sky::Cloudy,
    }
}

#[derive(Clone, Debug, PartialEq)]
pub struct Hour {
    pub date: Date,
    pub hour: u8,
    pub temp: f32,
    pub sky: Sky,
    /// How likely rain is, in percent.
    pub rain: f32,
    pub light: bool,
}
#[derive(Clone, Debug, PartialEq)]
pub struct Day {
    pub date: Date,
    pub low: f32,
    pub high: f32,
    pub sky: Sky,
    pub rain: f32,
    pub uv: Option<f32>,
    /// Sunrise and sunset, in minutes. Near the poles there may be none.
    pub sun: Option<(i64, i64)>,
}
/// All times are those of the town.
#[derive(Clone, Debug, PartialEq)]
pub struct Weather {
    /// When this was so.
    pub at: (Date, i64),
    pub temp: f32,
    pub feels: f32,
    pub wind: f32,
    pub humidity: f32,
    pub sky: Sky,
    pub day: bool,
    /// The European index and the American one, if they were asked for.
    pub air: Option<[f32; 2]>,
    pub hours: Vec<Hour>,
    pub days: Vec<Day>,
}
impl Weather {
    /// Seven hours of a day: of today the next ones, every other one.
    pub fn hours(&self, day: usize) -> Vec<&Hour> {
        let now = (self.at.0, (self.at.1 / 60) as u8);
        match self.days.get(day) {
            Some(d) if d.date > now.0 => self.hours.iter().filter(|h| h.date == d.date && h.hour > 0 && h.hour % 3 == 0).collect(),
            // Every second hour by the clock, also when one of those between is missing.
            _ => self.hours.iter().filter(|h| (h.date, h.hour) >= now && h.hour % 2 == now.1 % 2).take(7).collect(),
        }
    }
    /// What the sun does next, and when: whether it rises.
    pub fn sun(&self) -> Option<(bool, i64)> {
        // A missing daily row must not make the following day stand for today.
        // The displayed time has no date, so do not skip over tomorrow either.
        let sun_on = |date| self.days.iter().find(|d| d.date == date)?.sun;
        let (rise, set) = sun_on(self.at.0)?;
        match self.at.1 {
            now if now < rise => Some((true, rise)),
            now if now < set => Some((false, set)),
            _ => Some((true, sun_on(self.at.0.add(1))?.0)),
        }
    }
}

/// `2026-12-24T11:15`
fn moment(v: &Value) -> Option<(Date, i64)> {
    let (day, time) = v.as_str()?.split_once('T')?;
    let (h, m) = time.split_once(':')?;
    let (h, m): (i64, i64) = (h.parse().ok()?, m.get(..2)?.parse().ok()?);
    ((0..24).contains(&h) && (0..60).contains(&m)).then_some((Date::parse(day)?, h * 60 + m))
}

pub fn weather(json: &str) -> Option<Weather> {
    let v: Value = serde_json::from_str(json).ok()?;
    let c = v.get("current")?;
    let f = |x: &Value| x.as_f64().unwrap_or(0.0) as f32;
    let (h, d) = (&v["hourly"], &v["daily"]);
    let hour = |(i, t): (usize, &Value)| {
        let (date, m) = moment(t)?;
        let (sky, light) = (sky(h["weather_code"][i].as_i64()?), h["is_day"][i].as_i64() != Some(0));
        // Without a temperature it would show 0°, which looks like frost.
        let temp = h["temperature_2m"][i].as_f64()? as f32;
        Some(Hour { date, hour: (m / 60) as u8, temp, sky, rain: f(&h["precipitation_probability"][i]), light })
    };
    let day = |(i, t): (usize, &Value)| {
        let date = Date::parse(t.as_str()?)?;
        let sun = |k: &str| moment(&d[k][i]).filter(|s| s.0 == date).map(|s| s.1);
        Some(Day {
            date,
            low: f(&d["temperature_2m_min"][i]),
            high: f(&d["temperature_2m_max"][i]),
            sky: sky(d["weather_code"][i].as_i64()?),
            rain: f(&d["precipitation_probability_max"][i]),
            uv: d["uv_index_max"][i].as_f64().map(|x| x as f32),
            sun: sun("sunrise").zip(sun("sunset")).filter(|(rise, set)| rise < set),
        })
    };
    Some(Weather {
        at: moment(&c["time"])?,
        temp: c["temperature_2m"].as_f64()? as f32,
        feels: c["apparent_temperature"].as_f64()? as f32,
        wind: c["wind_speed_10m"].as_f64()? as f32,
        humidity: c["relative_humidity_2m"].as_f64()? as f32,
        sky: sky(c["weather_code"].as_i64()?),
        day: c["is_day"].as_i64() != Some(0),
        air: None,
        hours: h["time"].as_array()?.iter().enumerate().filter_map(hour).collect(),
        days: d["time"].as_array()?.iter().enumerate().filter_map(day).collect(),
    })
}

/// How clean the air is, by the European index and by the American one.
pub fn air(json: &str) -> Option<[f32; 2]> {
    let v: Value = serde_json::from_str(json).ok()?;
    let f = |k: &str| Some(v["current"][k].as_f64()? as f32);
    Some([f("european_aqi")?, f("us_aqi")?])
}
/// From 0, good, to 3, very poor.
pub fn air_level(index: f32, american: bool) -> usize {
    let steps = if american { [50.0, 100.0, 150.0] } else { [40.0, 60.0, 80.0] };
    steps.iter().filter(|s| index > **s).count()
}

/// The address to fetch a calendar from. `webcal` is what links call it that are meant for a calendar program.
pub fn calendar(typed: &str) -> Option<String> {
    let (scheme, rest) = typed.trim().split_once("://")?;
    let secure = ["https", "webcal", "webcals"].iter().any(|s| scheme.eq_ignore_ascii_case(s));
    (secure && !rest.is_empty()).then(|| format!("https://{rest}"))
}

/// A local calendar file, such as one exported from Outlook or Apple Calendar, as an absolute path.
/// `file:///…` links and paths in quotes copied from Explorer are accepted too.
pub fn calendar_file(typed: &str) -> Option<String> {
    let raw = typed.trim().trim_matches('"');
    let there = |path: &str| {
        let path = Path::new(path);
        let ics = path.extension().is_some_and(|e| e.eq_ignore_ascii_case("ics"));
        (ics && path.is_file()).then(|| std::path::absolute(path).unwrap_or_else(|_| path.to_path_buf()).to_string_lossy().into_owned())
    };
    match raw.strip_prefix("file:///") {
        // A browser writes a space as `%20`. Who types the link may not, and names can have a `%` of their own.
        Some(path) => there(&crate::toast::decode(path)).or_else(|| there(path)),
        None => there(raw),
    }
}

/// A username, @mention, or whose page a pasted address of GitHub is: a profile, or something in a repository.
pub fn github_user(text: &str) -> &str {
    let path = text.split_once(['?', '#']).map_or(text, |(path, _)| path);
    const SITE: &str = "github.com";
    // Behind the site comes the name, and behind that whatever belongs to it. `git` writes a colon in between.
    if let Some(behind) = path.to_ascii_lowercase().find(SITE).and_then(|i| path[i + SITE.len()..].strip_prefix(['/', ':'])) {
        return behind.split('/').next().unwrap_or("");
    }
    path.trim_end_matches('/').rsplit(['/', '@']).next().unwrap_or("")
}

/// The public contributions calendar of a GitHub profile: `(date, level 0-4, count)`, oldest first.
pub fn contributions(html: &str) -> Vec<(Date, u8, u32)> {
    let attr = |tag: &str, k: &str| -> Option<String> {
        let s = tag.find(&format!("{k}=\""))? + k.len() + 2;
        Some(tag[s..].split('"').next()?.to_string())
    };
    let mut counts = std::collections::HashMap::new();
    for t in html.split("<tool-tip").skip(1) {
        let (Some(id), Some(text)) = (attr(t.split('>').next().unwrap_or(""), "for"), t.split('>').nth(1)) else { continue };
        let n = text.trim_start().split(' ').next().unwrap_or("").replace(',', "").parse::<u32>().unwrap_or(0);
        counts.insert(id, n);
    }
    let mut out: Vec<_> = html
        .split("<td")
        .skip(1)
        .filter_map(|t| {
            let tag = t.split('>').next()?;
            let date = Date::parse(&attr(tag, "data-date")?)?;
            let n = attr(tag, "id").and_then(|id| counts.get(&id).copied()).unwrap_or(0);
            Some((date, attr(tag, "data-level")?.parse().ok()?, n))
        })
        .collect();
    out.sort();
    out
}

/// `"key" "value"` pairs anywhere in a Valve KeyValues file. Quotes and backslashes in them come with a backslash.
pub fn vdf(text: &str, key: &str) -> Vec<String> {
    text.lines()
        .filter_map(|l| {
            let mut rest = l.chars().peekable();
            // The next thing in quotes, unless the line has become a comment.
            let mut quoted = || {
                loop {
                    match rest.next()? {
                        '"' => break,
                        '/' if rest.peek() == Some(&'/') => return None,
                        _ => {}
                    }
                }
                let mut s = String::new();
                loop {
                    match rest.next()? {
                        '"' => return Some(s),
                        '\\' => match rest.next()? {
                            c @ ('"' | '\\') => s.push(c),
                            c => s.extend(['\\', c]),
                        },
                        c => s.push(c),
                    }
                }
            };
            let k = quoted()?;
            let v = quoted()?;
            k.eq_ignore_ascii_case(key).then_some(v)
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn calendar_addresses() {
        for t in ["https://a.example/B.ics?k=C", "webcal://a.example/B.ics?k=C", "webcals://a.example/B.ics?k=C", "Webcal://a.example/B.ics?k=C", " HTTPS://a.example/B.ics?k=C "] {
            assert_eq!(calendar(t).as_deref(), Some("https://a.example/B.ics?k=C"), "{t}");
        }
        assert_eq!(calendar("https://a.example/?next=webcal://b").as_deref(), Some("https://a.example/?next=webcal://b"));
        for t in ["", "http://a.example/b.ics", "a.example/b.ics", "https://", "webcal:// ", "ftp://a.example"] {
            assert_eq!(calendar(t), None, "{t}");
        }
    }
    #[test]
    fn reads_local_calendar_files() {
        let path = std::env::temp_dir().join(format!("smooth-calendar-{}.ics", std::process::id()));
        std::fs::write(&path, "BEGIN:VCALENDAR\nEND:VCALENDAR\n").unwrap();
        let text = path.to_str().unwrap();
        let absolute = std::path::absolute(&path).unwrap();
        assert_eq!(calendar_file(text).as_deref(), absolute.to_str());
        assert_eq!(calendar_file(&format!("\"{text}\"")).as_deref(), absolute.to_str());
        assert_eq!(calendar_file(&format!("file:///{}", text.replace('\\', "/"))).as_deref(), absolute.to_str());
        assert_eq!(calendar_file("https://a.example/B.ics"), None);
        assert_eq!(calendar_file("missing.ics"), None);
        let _ = std::fs::remove_file(path);
    }
    #[test]
    fn links_to_calendar_files_may_be_escaped() {
        let dir = std::env::temp_dir().join(format!("smooth-calendar-links-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let link = |name: &str| format!("file:///{}/{name}", dir.to_str().unwrap().replace('\\', "/"));
        for (name, written) in [("Đà Nẵng #100%.ics", "%C4%90%C3%A0%20N%E1%BA%B5ng%20%23100%25.ics"), ("Work #1.ics", "Work #1.ics"), ("100%.ics", "100%.ics"), ("a%20b.ics", "a%20b.ics")] {
            std::fs::write(dir.join(name), "").unwrap();
            assert_eq!(calendar_file(&link(written)).map(std::path::PathBuf::from), Some(dir.join(name)), "{written}");
        }
        // Where both are there, the link means what it says.
        std::fs::write(dir.join("a b.ics"), "").unwrap();
        assert_eq!(calendar_file(&link("a%20b.ics")).map(std::path::PathBuf::from), Some(dir.join("a b.ics")));
        let _ = std::fs::remove_dir_all(dir);
    }
    #[test]
    fn picks_a_london() {
        let t = towns(
            r#"{"results":[{"name":"London","admin1":"England","country":"United Kingdom","latitude":51.5,"longitude":-0.1},{"name":"London","admin1":"Ontario","country":"Canada","latitude":42.9,"longitude":-81.2}]}"#,
            "London",
        );
        assert_eq!(t[1].region, "Ontario, Canada");
        assert!(towns("{}", "").is_empty() && towns("x", "").is_empty());
    }
    #[test]
    fn a_larger_town_comes_before_a_county_seat() {
        let town = |name: &str, state: &str, kind: &str, n: u32| format!(r#"{{"name":"{name}","admin1":"{state}","feature_code":"{kind}","population":{n},"latitude":1.0,"longitude":1.0}}"#);
        let all = [town("Auburn Dam", "California", "DAM", 0), town("Auburn", "Nebraska", "PPLA2", 3500), town("New Auburn", "Ohio", "PPL", 90000), town("Auburn", "Washington", "PPL", 87000)];
        let json = format!(r#"{{"results":[{}]}}"#, all.join(","));
        let found: Vec<_> = towns(&json, "auburn, us").into_iter().map(|t| t.region).collect();
        assert_eq!(found, ["Washington", "Nebraska", "Ohio", "California"]);
    }
    #[test]
    fn a_state_gets_its_comma() {
        assert_eq!(town_names(" Auburn  Washington "), ["Auburn Washington", "Auburn, Washington"]);
        assert_eq!(town_names("Boston New Hampshire"), ["Boston New Hampshire", "Boston New, Hampshire", "Boston, New Hampshire"]);
        assert_eq!(town_names("Auburn, WA"), ["Auburn, WA"]);
        assert_eq!(town_names("London"), ["London"]);
    }
    #[test]
    fn reads_weather() {
        let w = weather(
            r#"{"current":{"time":"2026-12-24T11:15","temperature_2m":5.1,"apparent_temperature":2.0,"wind_speed_10m":9,"relative_humidity_2m":80,"weather_code":61,"is_day":1},
          "hourly":{"time":["2026-12-24T10:00","2026-12-24T11:00","2026-12-24T12:00"],"temperature_2m":[4,5,6],"weather_code":[3,61,0],"precipitation_probability":[1,2,3]},
          "daily":{"time":["2026-12-24"],"temperature_2m_min":[1],"temperature_2m_max":[7],"weather_code":[95]}}"#,
        )
        .unwrap();
        assert_eq!((w.sky, w.hours(0)[0].hour, w.days[0].sky, w.sun()), (Sky::Rain, 11, Sky::Storm, None));
        assert!(weather("{}").is_none());
    }
    #[test]
    fn an_hour_without_a_temperature_is_left_out() {
        let data = r#"{"current":{"time":"2026-12-24T10:00","temperature_2m":0,"apparent_temperature":0,"wind_speed_10m":9,"relative_humidity_2m":80,"weather_code":61,"is_day":1},
          "hourly":{"time":["2026-12-24T10:00","2026-12-24T11:00","2026-12-24T12:00","2026-12-24T13:00"],"temperature_2m":[0,null,6],"weather_code":[3,61,0,3],"precipitation_probability":[1,2,3,4]},
          "daily":{"time":["2026-12-24"],"temperature_2m_min":[0],"temperature_2m_max":[7],"weather_code":[95]}}"#;
        let w = weather(data).unwrap();
        assert_eq!(w.hours.iter().map(|h| (h.hour, h.temp, h.rain)).collect::<Vec<_>>(), [(10, 0.0, 1.0), (12, 6.0, 3.0)]);
        assert_eq!(w.hours(0).iter().map(|h| h.hour).collect::<Vec<_>>(), [10, 12]);
    }
    fn week() -> Weather {
        let days: Vec<Date> = (24..31).map(|d| Date::new(2026, 12, d)).collect();
        let hours: Vec<String> = days.iter().flat_map(|d| (0..24).map(move |h| format!("{}T{h:02}:00", d.key()))).collect();
        let sun = |t: &str| days.iter().map(|d| format!("{}T{t}", d.key())).collect::<Vec<_>>();
        let data = serde_json::json!({
            "current": {"time": "2026-12-24T11:15", "weather_code": 0, "temperature_2m": 0, "apparent_temperature": 0, "wind_speed_10m": 0, "relative_humidity_2m": 80},
            "hourly": {"time": hours, "temperature_2m": vec![0; hours.len()], "weather_code": vec![0; hours.len()], "is_day": (0..hours.len()).map(|h| (8..16).contains(&(h % 24)) as u8).collect::<Vec<_>>()},
            "daily": {"time": days.iter().map(|d| d.key()).collect::<Vec<_>>(), "weather_code": vec![0; 7], "sunrise": sun("07:40"), "sunset": sun("15:29"), "uv_index_max": vec![0.4; 7]}
        });
        weather(&data.to_string()).unwrap()
    }
    #[test]
    fn every_day_has_its_hours() {
        let w = week();
        let of = |n| w.hours(n).iter().map(|h| (h.date.d, h.hour)).collect::<Vec<_>>();
        assert_eq!(of(0), [(24, 11), (24, 13), (24, 15), (24, 17), (24, 19), (24, 21), (24, 23)]);
        assert_eq!(of(6), [(30, 3), (30, 6), (30, 9), (30, 12), (30, 15), (30, 18), (30, 21)]);
        assert!(w.hours(0)[0].light && !w.hours(0)[3].light);
    }
    #[test]
    fn the_sun_rises_and_sets() {
        let mut w = week();
        assert_eq!(w.sun(), Some((false, 15 * 60 + 29)));
        w.at.1 = 60;
        assert_eq!(w.sun(), Some((true, 7 * 60 + 40)));
        w.at.1 = 23 * 60;
        assert_eq!(w.sun(), Some((true, 7 * 60 + 40)));
        w.days[1].sun = None;
        assert_eq!(w.sun(), None, "a night without an end");
    }
    #[test]
    fn a_missing_day_does_not_borrow_another_days_sun() {
        // Open-Meteo may lack a weather code for one day. The parser omits
        // that daily row, even though other readings may be present.
        let mut data = serde_json::json!({
            "current": {"time": "2026-12-24T11:15", "weather_code": 0, "temperature_2m": 2, "apparent_temperature": 1, "wind_speed_10m": 4, "relative_humidity_2m": 80},
            "hourly": {"time": []},
            "daily": {
                "time": ["2026-12-24", "2026-12-25", "2026-12-26"],
                "weather_code": [null, 0, 0],
                "temperature_2m_min": [1, 2, 3],
                "temperature_2m_max": [4, 5, 6],
                "sunrise": ["2026-12-24T07:40", "2026-12-25T07:41", "2026-12-26T07:42"],
                "sunset": ["2026-12-24T15:29", "2026-12-25T15:30", "2026-12-26T15:31"]
            }
        });
        let w = weather(&data.to_string()).unwrap();
        assert_eq!(w.days[0].date, Date::new(2026, 12, 25));
        assert_eq!(w.sun(), None, "today's next event is unknown");
        data["daily"]["weather_code"][0] = 0.into();
        assert_eq!(weather(&data.to_string()).unwrap().sun(), Some((false, 15 * 60 + 29)));
        data["current"]["time"] = "2026-12-24T23:00".into();
        assert_eq!(weather(&data.to_string()).unwrap().sun(), Some((true, 7 * 60 + 41)));
        data["daily"]["weather_code"][1] = serde_json::Value::Null;
        assert_eq!(weather(&data.to_string()).unwrap().sun(), None, "tomorrow is missing; the day after is not tomorrow");
    }
    #[test]
    fn air_by_two_indexes() {
        assert_eq!(air(r#"{"current":{"european_aqi":44,"us_aqi":63}}"#), Some([44.0, 63.0]));
        assert_eq!(air(r#"{"current":{"european_aqi":null,"us_aqi":63}}"#), None);
        assert_eq!([12.0, 44.0, 77.0, 130.0].map(|v| air_level(v, false)), [0, 1, 2, 3]);
        assert_eq!([12.0, 44.0, 77.0, 130.0].map(|v| air_level(v, true)), [0, 0, 1, 2]);
    }
    #[test]
    fn a_missing_observation_is_not_a_zero_reading() {
        let mut data = serde_json::json!({
            "current": {"time": "2026-12-24T11:15", "weather_code": 0, "temperature_2m": 0, "apparent_temperature": 0, "wind_speed_10m": 0, "relative_humidity_2m": 80},
            "hourly": {"time": []},
            "daily": {"time": []}
        });
        assert_eq!(weather(&data.to_string()).unwrap().temp, 0.0);
        for field in ["temperature_2m", "apparent_temperature", "wind_speed_10m", "relative_humidity_2m"] {
            let old = data["current"][field].take();
            assert!(weather(&data.to_string()).is_none(), "{field}");
            data["current"][field] = old;
        }
    }
    #[test]
    fn reads_github_user() {
        for input in ["ada", "@ada", "https://github.com/ada/", "https://github.com/ada?tab=repositories", "https://github.com/ada/#readme", "https://github.com/ada?tab=repositories&q=org/repo"] {
            assert_eq!(github_user(input), "ada", "{input}");
        }
        // A repository belongs to somebody, and so does every page in it.
        for input in [
            "https://github.com/ada/engine",
            "github.com/ada/engine",
            "HTTPS://GitHub.com/ada/engine.git",
            "https://github.com/ada/engine/issues/5?q=a",
            "git@github.com:ada/engine.git",
            "https://gist.github.com/ada/1843",
        ] {
            assert_eq!(github_user(input), "ada", "{input}");
        }
        assert_eq!((github_user("https://github.com/"), github_user("")), ("", ""));
    }
    #[test]
    fn reads_contributions() {
        let h = r#"<td data-date="2026-12-24" id="d-0-1" data-level="3" role="x"></td><td data-date="2026-12-23" id="d-0-0" data-level="0"></td>
          <tool-tip id="t1" for="d-0-1" x>13 contributions on December 24th.</tool-tip><tool-tip for="d-0-0">No contributions on December 23rd.</tool-tip>"#;
        assert_eq!(contributions(h), [(Date::new(2026, 12, 23), 0, 0), (Date::new(2026, 12, 24), 3, 13)]);
    }
    #[test]
    fn steam_names_may_have_quotes() {
        assert_eq!(vdf(r#""name" "The \"Best\" Game""#, "name"), [r#"The "Best" Game"#]);
        assert_eq!(vdf(r#""path" "D:\\Games""#, "path"), [r"D:\Games"]);
    }
    #[test]
    fn steam_ignores_commented_key_values() {
        let text = r#"
            // "name" "Old name"
            "name" // "Not a real value"
            "name" "The \"Best\" Game" // "name" "Other"
            "name" "http://example.test"
        "#;
        assert_eq!(vdf(text, "name"), [r#"The "Best" Game"#, "http://example.test"]);
        let libraries = r#"
            // "path" "C:\\Old"
            "path" "D:\\Games"
        "#;
        assert_eq!(vdf(libraries, "path"), [r"D:\Games"]);
    }
    #[test]
    fn reads_steam() {
        assert_eq!(vdf("\"AppState\"\n{\n\t\"appid\"\t\t\"322170\"\n\t\"name\"\t\t\"Geometry Dash\"\n}", "name"), ["Geometry Dash"]);
    }
}
