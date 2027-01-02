//! Which way a text is read, and the digits in it.
use std::borrow::Cow;

/// Whether a text has letters that are written from right to left. It is then read that way as a whole, also when it begins
/// with a name in Latin letters. Digits alone say nothing: `482 913` must not become `913 482`.
pub fn reads_rtl(s: &str) -> bool {
    s.chars().any(rtl_letter)
}
/// The reading direction and whether a leading/trailing alignment must be swapped for the mirrored layout.
pub(crate) fn text_direction(s: &str, mirrored: bool) -> (bool, bool) {
    let rtl = reads_rtl(s);
    (rtl, mirrored != rtl)
}
/// The same for a text somebody types: its first letter decides, so that it does not turn around while more is written.
pub fn starts_rtl(s: &str) -> bool {
    s.chars().find(|c| c.is_alphabetic()).is_some_and(rtl_letter)
}
fn rtl_letter(c: char) -> bool {
    matches!(c, '\u{590}'..='\u{8ff}' | '\u{fb1d}'..='\u{fdff}' | '\u{fe70}'..='\u{fefc}') && c.is_alphabetic()
}

/// A text with the digits that begin with `zero`, as Windows shows them: they go with the letters before them, so `Windows 11`
/// keeps its own. Those in front go with the first letter after them.
pub(crate) fn digits(s: &str, zero: char) -> Cow<'_, str> {
    if zero == '0' || !s.bytes().any(|b| b.is_ascii_digit()) {
        return s.into();
    }
    let mut ours = s.chars().find(|c| c.is_alphabetic()).is_none_or(rtl_letter);
    let mut out = String::with_capacity(s.len() * 2);
    // Where the number begins that is being written.
    let mut number = None;
    for c in s.chars() {
        match c {
            '0'..='9' if ours => {
                number.get_or_insert(out.len());
                out.push(char::from_u32(zero as u32 + c as u32 - '0' as u32).unwrap_or(c));
            }
            // It stands on the left of the number, whatever comes before and behind the two.
            '%' if number.is_some() => {
                out.insert(number.take().unwrap_or(0), '\u{61c}');
                out.push_str("٪\u{200f}");
            }
            '.' | ',' if number.is_some() => out.push(c),
            c => {
                number = None;
                if c.is_alphabetic() {
                    ours = rtl_letter(c);
                }
                out.push(c);
            }
        }
    }
    out.into()
}

/// A text as it goes to DirectWrite: with these digits, and in one that is read from right to left with what belongs to a number kept on
/// its side. By themselves `-5°`, `78%` and `28 GB` would become `5°-`, `%78` and `GB 28` there.
pub(crate) fn shown(s: &str, zero: char, rtl: bool) -> Cow<'_, str> {
    let s = digits(s, zero);
    if !rtl {
        return s;
    }
    let digit = |c: char| matches!(c, '0'..='9' | '۰'..='۹');
    let part = |c: char| digit(c) || matches!(c, '.' | ',');
    // How long a number is that begins here and needs help. Arabic itself has the sign behind its digits, as it is read.
    let number = |at: usize| {
        let (before, rest) = (s[..at].chars().next_back(), &s[at..]);
        let signed = rest.starts_with(['+', '-', '−']) && before.is_none_or(|c| c.is_whitespace() || c == '(');
        let unsigned = if signed { rest.trim_start_matches(['+', '-', '−']) } else { rest };
        if !unsigned.starts_with(digit) || before.is_some_and(part) {
            return None;
        }
        let end = unsigned.trim_start_matches(part);
        let behind = end.strip_prefix('%');
        let unit = end.strip_prefix(' ').is_some_and(|u| u.starts_with(|c: char| c.is_ascii_alphabetic()));
        (signed || behind.is_some() || unit).then(|| rest.len() - behind.or(end.strip_prefix('°')).unwrap_or(end).len() + unit as usize)
    };
    let (mut out, mut from) = (String::new(), 0);
    for (at, _) in s.char_indices() {
        let Some(n) = number(at).filter(|_| at >= from) else { continue };
        // From left to right it goes, and behind it on from right to left, unless a Latin unit belongs to it.
        out.extend([&s[from..at], "\u{200e}", &s[at..at + n]]);
        if !s[at + n..].starts_with(|c: char| c.is_alphanumeric()) {
            out.push('\u{200f}');
        }
        from = at + n;
    }
    if from == 0 {
        return s;
    }
    out.push_str(&s[from..]);
    out.into()
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn a_sign_stays_in_front_of_its_number() {
        assert_eq!(shown("+5 د", '۰', true), "\u{200e}+۵\u{200f} د");
        assert_eq!(shown("الآن -5° · 3", '0', true), "الآن \u{200e}-5°\u{200f} · 3");
        assert_eq!(shown("الآن -5°C", '0', true), "الآن \u{200e}-5°C");
        for (s, rtl) in [("+5 د", false), ("واي-فاي 5", true), ("٣-٤", true), ("9-17 الآن", true), ("+ د", true)] {
            assert_eq!(shown(s, '0', rtl), s);
        }
        assert_eq!(shown("+5 د", '٠', true), "+٥ د");
        assert_eq!(shown("78% · 5س -12.5%", '0', true), "\u{200e}78%\u{200f} · 5س \u{200e}-12.5%\u{200f}");
        assert_eq!(shown("الصوت 100%", '0', true), "الصوت \u{200e}100%\u{200f}");
        assert_eq!(shown("78%", '0', false), "78%");
        assert_eq!(shown("6.2 GB / 24 GB آزاد 5", '۰', true), "\u{200e}6.2 GB / \u{200e}24 GB آزاد ۵");
    }
    #[test]
    fn which_way_a_text_is_read() {
        for s in ["الإعدادات", "Wi-Fi متوقف", "5 نوافذ", "تنظیمات", "שלום"] {
            assert!(reads_rtl(s), "{s}");
        }
        for s in ["", "Settings", "482 913", "-5°", "٣٤", "Привет", "日本語"] {
            assert!(!reads_rtl(s), "{s}");
        }
    }
    #[test]
    fn text_direction_does_not_depend_on_the_interface_language() {
        for mirrored in [false, true] {
            for s in ["שלום עולם!", "مرحبا!", "Smooth שלום (12%)", "Wi-Fi متوقف"] {
                assert_eq!(text_direction(s, mirrored), (true, !mirrored), "{s}, mirrored={mirrored}");
            }
            for s in ["Settings", "482 913", "-5°", "٣٤", "日本語"] {
                assert_eq!(text_direction(s, mirrored), (false, mirrored), "{s}, mirrored={mirrored}");
            }
        }
    }
    #[test]
    fn the_first_letter_says_how_a_typed_text_is_read() {
        for s in ["مرحبا Smooth بك", "10 دقائق", "\"نعم\" yes", "שלום"] {
            assert!(starts_rtl(s), "{s}");
        }
        for s in ["", "13:00", "Smooth مرحبا", "••••", "٣٤"] {
            assert!(!starts_rtl(s), "{s}");
        }
    }
    #[test]
    fn digits_go_with_the_letters_before_them() {
        for (s, shown) in [
            ("16:29", "١٦:٢٩"),
            ("5 نوافذ", "٥ نوافذ"),
            ("نوافذ Windows 11 و 5", "نوافذ Windows 11 و ٥"),
            ("Windows 11", "Windows 11"),
            ("1.4 GB", "1.4 GB"),
            ("T3 Code", "T3 Code"),
            ("58%", "\u{61c}٥٨٪\u{200f}"),
            ("نحو 12.5% الآن", "نحو \u{61c}١٢.٥٪\u{200f} الآن"),
            ("لا أرقام", "لا أرقام"),
        ] {
            assert_eq!(digits(s, '٠'), shown);
        }
        assert_eq!(digits("16:29", '۰'), "۱۶:۲۹");
        assert!(matches!(digits("5 نوافذ", '0'), Cow::Borrowed(_)));
    }
}
