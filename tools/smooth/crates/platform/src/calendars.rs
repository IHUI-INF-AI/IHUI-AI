//! Days in other calendars than the Gregorian one. Windows has those in its ICU, which is only loaded once one is wanted.
use smooth_core::calendars::{locale, vietnamese, Day};
use smooth_core::config::Calendar;
use smooth_core::date::Date;
use smooth_core::i18n;
use std::cell::RefCell;
use std::ffi::{c_void, CString};
use std::rc::Rc;
use std::sync::OnceLock;
use windows::core::{s, w};
use windows::Win32::System::LibraryLoader::{GetProcAddress, LoadLibraryExW, LOAD_LIBRARY_SEARCH_SYSTEM32};

/// `UDateFormat` and `UDateTimePatternGenerator`. Nothing went wrong while a status is not above 0.
type Handle = *mut c_void;
type Open = unsafe extern "C" fn(i32, i32, *const i8, *const u16, i32, *const u16, i32, *mut i32) -> Handle;
type Format = unsafe extern "C" fn(Handle, f64, *mut u16, i32, *mut c_void, *mut i32) -> i32;
type OpenWays = unsafe extern "C" fn(*const i8, *mut i32) -> Handle;
type BestWay = unsafe extern "C" fn(Handle, *const u16, i32, *mut u16, i32, *mut i32) -> i32;
type Close = unsafe extern "C" fn(Handle);

struct Icu {
    open: Open,
    format: Format,
    open_ways: OpenWays,
    best_way: BestWay,
    close_ways: Close,
}
fn icu() -> Option<&'static Icu> {
    static ICU: OnceLock<Option<Icu>> = OnceLock::new();
    let load = || unsafe {
        let m = LoadLibraryExW(w!("icu.dll"), None, LOAD_LIBRARY_SEARCH_SYSTEM32).ok()?;
        type Any = unsafe extern "system" fn() -> isize;
        Some(Icu {
            open: std::mem::transmute::<Any, Open>(GetProcAddress(m, s!("udat_open"))?),
            format: std::mem::transmute::<Any, Format>(GetProcAddress(m, s!("udat_format"))?),
            open_ways: std::mem::transmute::<Any, OpenWays>(GetProcAddress(m, s!("udatpg_open"))?),
            best_way: std::mem::transmute::<Any, BestWay>(GetProcAddress(m, s!("udatpg_getBestPattern"))?),
            close_ways: std::mem::transmute::<Any, Close>(GetProcAddress(m, s!("udatpg_close"))?),
        })
    };
    ICU.get_or_init(load).as_ref()
}

/// What ICU writes into such a buffer, unless something went wrong.
fn written(write: impl FnOnce(*mut u16, i32, *mut i32) -> i32) -> Option<String> {
    let (mut b, mut status) = ([0u16; 256], 0);
    let n = write(b.as_mut_ptr(), b.len() as i32, &mut status);
    (status <= 0).then(|| b.get(..n as usize).map(String::from_utf16_lossy))?
}

/// Writes days in one calendar and one language. It is never closed: there are only as many as were chosen, and at the end of the program its
/// DLL may be gone before it.
struct Writer(&'static Icu, Handle);
impl Writer {
    fn new(locale: &str) -> Option<Self> {
        let icu = icu()?;
        let name = CString::new(locale).ok()?;
        let wide = |s: &str| s.encode_utf16().collect::<Vec<u16>>();
        unsafe {
            let mut status = 0;
            let ways = (icu.open_ways)(name.as_ptr(), &mut status);
            if status > 0 || ways.is_null() {
                return None;
            }
            let way = |like: &str| {
                let like = wide(like);
                written(|b, len, status| (icu.best_way)(ways, like.as_ptr(), like.len() as i32, b, len, status))
            };
            // The months of Chinese and Japanese say themselves that they are, and so do the days.
            let full = if locale.contains("hanidays") { Some("MMMMd".into()) } else { way("MMMMd") };
            let digits = way("yMd");
            (icu.close_ways)(ways);
            let (zone, pattern) = (wide("UTC"), wide(&Day::pattern(&full?, &digits?)));
            // By the pattern alone, not by a style for the time and one for the date.
            const PATTERN: i32 = -2;
            let format = (icu.open)(PATTERN, PATTERN, name.as_ptr(), zone.as_ptr(), zone.len() as i32, pattern.as_ptr(), pattern.len() as i32, &mut status);
            (status <= 0 && !format.is_null()).then_some(Self(icu, format))
        }
    }
    fn day(&self, day: Date) -> Option<Day> {
        let noon = day.at(12 * 60) as f64 * 1000.0;
        let s = written(|b, len, status| unsafe { (self.0.format)(self.1, noon, b, len, std::ptr::null_mut(), status) })?;
        Day::read(&s)
    }
}

/// One calendar in one language, with the days that were asked for. A month is drawn many times while it moves.
struct Known {
    of: Calendar,
    tag: &'static str,
    writer: Option<Writer>,
    days: Vec<(Date, Option<Rc<Day>>)>,
}

/// The day as that calendar has it, in the language in use. `None` if Windows does not know.
pub fn day(of: Calendar, day: Date) -> Option<Rc<Day>> {
    thread_local!(static KNOWN: RefCell<Vec<Known>> = const { RefCell::new(vec![]) });
    if of == Calendar::Off {
        return None;
    }
    let tag = i18n::tag();
    KNOWN.with_borrow_mut(|all| {
        let i = all.iter().position(|k| k.of == of && k.tag == tag).unwrap_or_else(|| {
            all.push(Known { of, tag, writer: locale(of, tag).and_then(|l| Writer::new(&l)), days: vec![] });
            all.len() - 1
        });
        let known = &mut all[i];
        if let Some((_, d)) = known.days.iter().find(|(d, _)| *d == day) {
            return d.clone();
        }
        // The pages that somebody turns are soon more than are ever seen again.
        if known.days.len() > 200 {
            known.days.clear();
        }
        let found = if of == Calendar::Vietnamese { Some(vietnamese(day)) } else { known.writer.as_ref().and_then(|w| w.day(day)) }.map(Rc::new);
        known.days.push((day, found.clone()));
        found
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn windows_knows_other_calendars() {
        let on = |of, y, m, d| day(of, Date::new(y, m, d)).map(|d| (*d).clone()).unwrap_or_default();
        let of = on(Calendar::Persian, 2026, 5, 14);
        assert_eq!((of.number.as_str(), of.title.as_str(), of.year.as_str(), of.full.as_str()), ("24", "Ordibehesht", "1405", "Ordibehesht 24"));
        assert_eq!(on(Calendar::Persian, 2026, 5, 14).digits, "2/24/1405");
        // A year with a day more at its end.
        assert_eq!([20, 21].map(|d| on(Calendar::Persian, 2025, 3, d).full), ["Esfand 30", "Farvardin 1"]);
        assert_eq!(on(Calendar::Islamic, 2026, 5, 14).number, "27");
        assert_eq!(on(Calendar::Hebrew, 2026, 5, 14).full, "27 Iyar");
        assert_eq!(on(Calendar::Korean, 2026, 5, 14).full, "3월 28일");
        assert_eq!(on(Calendar::Gregorian, 2026, 5, 14).full, "May 14");
        let of = on(Calendar::Chinese, 2026, 5, 17);
        assert_eq!((of.first(), of.title.as_str(), of.full.as_str()), (true, "四月", "四月初一"));
        assert_eq!(on(Calendar::Vietnamese, 2026, 5, 17).full, "1/4");
        assert_eq!(day(Calendar::Off, Date::new(2026, 5, 14)), None);
    }
}
