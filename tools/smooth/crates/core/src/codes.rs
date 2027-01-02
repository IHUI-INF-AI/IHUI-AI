//! Finds one-time codes in notification text. Runs on this PC only.

const HINTS: &[&str] = &[
    "code",
    "otp",
    "one-time",
    "one time",
    "passcode",
    "verification",
    "verify",
    "login",
    "log in",
    "sign in",
    "sign-in",
    "2fa",
    "kod",
    "kodu",
    "kodem",
    "hasło jednorazowe",
    "weryfik",
    "logowani",
    "autoryz",
    "uwierzyteln",
    "código",
    "codigo",
    "codice",
    "bestätigung",
    "bestatigung",
    "код",
    "kód",
    "doğrulama",
    "şifre",
    "sifre",
    "dogrulama",
    "parolanız",
    "parolaniz",
    "tek kullanımlık",
    "tek kullanimlik",
    "tek seferlik",
    "mã xác",
    "验证码",
    "校验码",
    "动态码",
    "确认码",
    "安全码",
    "登录码",
    "一次性密码",
    "驗證碼",
    "動態碼",
    "確認碼",
    "安全碼",
    "一次性密碼",
    "認証",
    "確認コード",
    "確認番号",
    "ワンタイム",
    "パスコード",
    "인증번호",
    "인증 번호",
    "인증코드",
    "인증 코드",
    "확인 코드",
    "κωδικ",
    "codul",
    "cod de ",
    "codi de",
    "kood",
    "رمز",
    "كود",
    "کد تأیید",
    "کد تایید",
    "کد ورود",
    "รหัส",
    "कोड",
    "ओटीपी",
    "কোড",
    "ওটিপি",
];

/// Those of them that say nothing about what the code is for. It may belong to an order, a parcel or a discount.
const PLAIN: &[&str] = &["code", "verify", "kod", "kodu", "kodem", "código", "codigo", "codice", "код", "kód", "κωδικ", "codul", "cod de ", "codi de", "kood", "رمز", "كود", "รหัส", "कोड", "কোড"];
fn to_sign_in(words: &str) -> bool {
    HINTS.iter().any(|h| !PLAIN.contains(h) && words.contains(h))
}

/// The small letter, but a plain `i` for the Turkish `İ`, which would get a second dot that no hint has.
fn small(c: char) -> impl Iterator<Item = char> {
    (if c == 'İ' { 'i' } else { c }).to_lowercase()
}
fn like_a_year(tok: &str) -> bool {
    tok.len() == 4 && tok.bytes().all(|c| c.is_ascii_digit()) && (tok.starts_with("19") || tok.starts_with("20"))
}
fn plausible(tok: &str) -> bool {
    let n = tok.chars().count();
    let digits = tok.chars().filter(|c| c.is_ascii_digit()).count();
    if digits == n {
        return (4..=8).contains(&n);
    }
    // Mixed codes: 6-8 characters, upper case only, at least one digit.
    (6..=8).contains(&n) && digits >= 1 && tok.chars().all(|c| c.is_ascii_uppercase() || c.is_ascii_digit())
}

/// What a code is called right before or after it.
const NAMES: &[&str] = &[
    "code",
    "otp",
    "kod",
    "código",
    "codigo",
    "codice",
    "код",
    "kód",
    "kodu",
    "kodunuz",
    "şifreniz",
    "sifreniz",
    "parolanız",
    "parolaniz",
    "mã xác minh",
    "mã xác thực",
    "码",
    "碼",
    "コード",
    "番号",
    "번호",
    "κωδικός",
    "codul",
    "koodi",
    "kood",
    "رمز",
    "كود",
    "کد تایید",
    "รหัส",
    "कोड",
    "কোড",
    "التحقق",
    "ยืนยัน",
];

/// Something like `2024` is most likely a year. It is a code right after words that say so: "code is 2024", "Kod: 2024".
fn said_to_be(before: &str, after: &str) -> bool {
    // The start of a date, a time or a number.
    if after.starts_with(['-', '/', ':']) || after.strip_prefix('.').is_some_and(|a| a.starts_with(|c: char| c.is_ascii_digit())) {
        return false;
    }
    let before: String = before.trim_end().chars().flat_map(small).collect();
    [":", "：", " is", " to", "是", "为", "為", "は"].iter().any(|s| before.strip_suffix(s).is_some_and(|b| NAMES.iter().any(|n| b.trim_end().ends_with(n))))
}
/// The other way around: "2024 is your login code". Close to it, as "2026 is your year to learn to code" is about the year.
/// Returns what the code is called, with a word more: "to Twój kod weryfikacyjny".
fn said_after(after: &str) -> Option<String> {
    const YOURS: [&str; 14] = ["is your", "to twój", "to twoj", "ist dein", "ist ihr", "est votre", "est ton", "es tu", "es su", "è il tuo", "è il suo", "é o seu", "é o teu", "je váš"];
    let after = after.to_lowercase();
    let sentence = after.split(['.', ',', ':', ';', '!', '?', '\n']).next().unwrap_or("");
    let rest = YOURS.iter().find_map(|y| sentence.strip_prefix(' ')?.strip_prefix(y)?.strip_prefix(' '))?;
    let words: Vec<&str> = rest.split_whitespace().collect();
    let name = words.iter().take(4).position(|w| NAMES.iter().any(|n| w.ends_with(n)))?;
    Some(words[..words.len().min(name + 2)].join(" "))
}

pub fn find(text: &str) -> Option<String> {
    let low: String = text.chars().flat_map(small).collect();
    if !HINTS.iter().any(|h| low.contains(h)) {
        return None;
    }
    // Places are counted in characters of the text, but `find` counts bytes of the small letters.
    let first = HINTS.iter().filter_map(|h| low.find(h)).min().unwrap_or(0);
    let mut end = 0;
    let before = |c: &char| {
        end += small(*c).map(char::len_utf8).sum::<usize>();
        end <= first
    };
    let hint_at = text.chars().take_while(before).count();
    let bytes: Vec<char> = text.chars().collect();
    let mut toks: Vec<(usize, String, bool)> = Vec::new();
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i].is_ascii_alphanumeric() {
            let s = i;
            while i < bytes.len() && bytes[i].is_ascii_alphanumeric() {
                i += 1;
            }
            let money = s > 0 && matches!(bytes[s - 1], '$' | '€' | '£' | '#' | '.' | ',' | ':' | '/' | '+' | '@')
                || i < bytes.len() && matches!(bytes[i], ':' | '/' | '%' | '@')
                || i + 1 < bytes.len() && matches!(bytes[i], '.' | ',') && bytes[i + 1].is_ascii_digit();
            let bad = money && !(s > 0 && bytes[s - 1] == ':' && (s < 2 || !bytes[s - 2].is_ascii_digit()));
            toks.push((s, bytes[s..i].iter().collect(), bad));
        } else {
            i += 1;
        }
    }
    // "800 555 0199" and "800-555-0199" are telephone numbers, and no part of them is a code.
    let sign = |a: &(usize, String, bool), b: &(usize, String, bool)| {
        let end = a.0 + a.1.len();
        (b.0 == end + 1 && [a, b].iter().all(|t| t.1.bytes().all(|c| c.is_ascii_digit()))).then(|| bytes[end])
    };
    for i in 2..toks.len() {
        let (a, b, c) = (&toks[i - 2], &toks[i - 1], &toks[i]);
        let (first, second) = (sign(a, b), sign(b, c));
        // "(800) 555-0199" and "800 555-0199" are also ten-digit phone numbers.
        let area = a.0 > 0 && bytes[a.0 - 1] == '(' && matches!(&bytes[a.0 + a.1.len()..b.0], [')'] | [')', ' ']);
        let phone = [a.1.len(), b.1.len(), c.1.len()] == [3, 3, 4] && a.1.bytes().all(|c| c.is_ascii_digit()) && (area || matches!(first, Some(' ' | '-'))) && matches!(second, Some(' ' | '-'));
        if first.is_some() && first == second || phone {
            toks[i - 2..=i].iter_mut().for_each(|t| t.2 = true);
        }
    }
    // "482 913" and "482-913" are one code.
    let mut cands: Vec<(usize, usize, String)> = Vec::new();
    for w in toks.windows(2) {
        let d3 = |t: &str| t.len() == 3 && t.bytes().all(|c| c.is_ascii_digit());
        if d3(&w[0].1) && d3(&w[1].1) && w[1].0 == w[0].0 + 4 && !w[0].2 && !w[1].2 {
            cands.push((w[0].0, w[0].0 + 7, format!("{}{}", w[0].1, w[1].1)));
        }
    }
    let part = |r: &[char]| r.iter().collect::<String>();
    let year = |at: usize, t: &str| {
        let after = part(&bytes[at + 4..]);
        like_a_year(t) && !said_to_be(&part(&bytes[..at]), &after) && said_after(&after).is_none()
    };
    cands.extend(toks.iter().filter(|t| !t.2 && plausible(&t.1) && !year(t.0, &t.1)).map(|t| (t.0, t.0 + t.1.len(), t.1.clone())));
    // "No 771204, code 482913": the one right behind the word, although the other may be as near.
    let named = |at: usize| {
        let before: String = bytes[..at].iter().copied().flat_map(small).collect();
        let word = before.trim_end_matches([' ', ':', '：']).rsplit(char::is_whitespace).next().unwrap_or("");
        HINTS.iter().any(|h| word.contains(h))
    };
    // "Order 771204. Your verification code is 7391": what is said to be for signing in counts more than six digits.
    let sure = |at: usize, end: usize| {
        let (before, after) = (part(&bytes[..at]), part(&bytes[end..]));
        let low: String = before.chars().flat_map(small).collect();
        let sentence = low.trim_end_matches([' ', ':', '：']).rsplit(['.', ',', ':', ';', '!', '?', '\n', '。', '，', '；', '！', '？']).next().unwrap_or("");
        let words: Vec<&str> = [" is", " to"].iter().find_map(|s| sentence.strip_suffix(s)).unwrap_or(sentence).split_whitespace().collect();
        (named(at) || said_to_be(&before, &after)) && to_sign_in(&words[words.len().saturating_sub(3)..].join(" ")) || said_after(&after).is_some_and(|name| to_sign_in(&name))
    };
    cands.into_iter().min_by_key(|(at, end, c)| (!sure(*at, *end), c.len() != 6, !named(*at), (*at as i64 - hint_at as i64).abs())).map(|c| c.2)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn finds() {
        assert_eq!(find("Your login code is 482913").as_deref(), Some("482913"));
        assert_eq!(find("482 913 to Twój kod weryfikacyjny").as_deref(), Some("482913"));
        assert_eq!(find("Verification code: 7KQ2XM").as_deref(), Some("7KQ2XM"));
        assert_eq!(find("Kod: 0042. Ważny 10 minut").as_deref(), Some("0042"));
        assert_eq!(find("G-123456 is your Google verification code").as_deref(), Some("123456"));
        for t in [
            "【银行】您的验证码是482913，5分钟内有效，请勿泄露。",
            "驗證碼：482913，請於10分鐘內輸入",
            "認証コードは482913です。10分以内に入力してください",
            "[Web발신] 인증번호 482913 를 입력해 주세요",
            "Ваш код подтверждения: 482913",
            "Váš ověřovací kód je 482913",
            "Doğrulama kodunuz: 482913",
            "Mã xác minh của bạn là 482913",
        ] {
            assert_eq!(find(t).as_deref(), Some("482913"), "{t}");
        }
    }
    #[test]
    fn finds_in_every_language_of_the_interface() {
        for t in [
            "Ο κωδικός επαλήθευσης είναι 482913",
            "ΚΩΔΙΚΟΣ: 482913",
            "Codul tău de verificare este 482913",
            "Cod de verificare: 482913",
            "El teu codi de verificació és 482913",
            "Vahvistuskoodisi on 482913",
            "Sinu kinnituskood on 482913",
            "Din bekræftelseskode er 482913",
            "Jūsu apstiprinājuma kods ir 482913",
            "رمز التحقق الخاص بك هو 482913",
            "كود التفعيل: 482913",
            "کد تایید شما: 482913",
            "رمز یکبار مصرف 482913",
            "รหัสยืนยันของคุณคือ 482913",
            "आपका सत्यापन कोड 482913 है",
            "আপনার যাচাইকরণ কোড 482913",
        ] {
            assert_eq!(find(t).as_deref(), Some("482913"), "{t}");
        }
        for t in ["Κωδικός: 2024", "Vahvistuskoodi: 2024", "رمز التحقق: 2024", "รหัสยืนยัน: 2024"] {
            assert_eq!(find(t).as_deref(), Some("2024"), "{t}");
        }
        // Which of them: "کدام".
        for t in ["Η παραγγελία 482913 στάλθηκε", "Comanda 482913 a fost expediată", "Tilaus 482913 on lähetetty", "تم شحن الطلب 482913", "کدام سفارش؟ 482913", "คำสั่งซื้อ 482913 จัดส่งแล้ว"]
        {
            assert_eq!(find(t), None, "{t}");
        }
    }
    #[test]
    fn turkish_in_capitals_or_without_its_letters() {
        for t in [
            "TEK KULLANIMLIK ŞİFRENİZ: 482913",
            "ŞİFRENİZ 482913",
            "GİRİŞ KODUNUZ: 482913",
            "Dogrulama sifreniz: 482913",
            "Parolanız 482913",
            "Tek seferlik parola: 482913",
            "İŞLEM NO 771204, ŞİFRENİZ 482913",
            "İşlem no 771204, şifreniz: 482913",
            "482913 şifreniz, işlem no 771204",
        ] {
            assert_eq!(find(t).as_deref(), Some("482913"), "{t}");
        }
        assert_eq!(find("Tek kullanımlık şifreniz: 2024").as_deref(), Some("2024"));
        for t in ["Siparişiniz 482913 yola çıktı", "ŞİFRENİZ 2024 YILINDA DEĞİŞTİ"] {
            assert_eq!(find(t), None, "{t}");
        }
    }
    /// Letters that take more than one byte must not move the place of the hint.
    #[test]
    fn the_nearest_number_counts() {
        for t in [
            "Zgłoszenie żółć, źródło, świąteczną łączność: kod 482913, nr 771204",
            "🔐🔐🔐🔐🔐 code 482913, ticket 771204",
            "İİİİİİİİİİİİ code 482913, ticket 771204",
            "Ticket 771204: your code is 482913",
            "No 771204, code 482913",
        ] {
            assert_eq!(find(t).as_deref(), Some("482913"), "{t}");
        }
    }
    #[test]
    fn a_code_may_look_like_a_year() {
        for t in ["Your verification code is 2024", "Kod: 2024. Ważny 10 minut", "Twój kod to 2024", "Code:2024", "验证码：2024", "認証コードは2024です"] {
            assert_eq!(find(t).as_deref(), Some("2024"), "{t}");
        }
        for t in ["Last login: 2024-12-25", "Login code: 2024-12-25", "New login in 2024", "Verify your account by May 2026", "Your code expires: 2026"] {
            assert_eq!(find(t), None, "{t}");
        }
        assert_eq!(find("Your code is 4821, valid until 2026").as_deref(), Some("4821"));
        for t in [
            "2024 is your verification code",
            "2024 is your Google Account verification code. Don't share it",
            "Uber: 2024 is your one-time passcode",
            "2024 to Twój kod weryfikacyjny",
            "2024 ist dein Bestätigungscode",
            "2024 est votre code de vérification",
            "2024 es tu código de acceso",
        ] {
            assert_eq!(find(t).as_deref(), Some("2024"), "{t}");
        }
        for t in ["2026 is your year to learn to code", "2026 is your year! Use code SAVE", "2026 is the last year to verify", "2026 code review"] {
            assert_eq!(find(t), None, "{t}");
        }
    }
    #[test]
    fn telephone_numbers_are_no_codes() {
        assert_eq!(find("Your verification code is 48291. Questions? Call 800 555 0199").as_deref(), Some("48291"));
        assert_eq!(find("Twój kod: 7391. Infolinia 801 302 302").as_deref(), Some("7391"));
        assert_eq!(find("Call +1 800-555-0199 if this login was not you"), None);
        // A date after the code does not make it one.
        assert_eq!(find("Login code 482913 24-12-2026 14:30").as_deref(), Some("482913"));
        assert_eq!(find("Login code 482 913, valid until 24.12.2026").as_deref(), Some("482913"));
    }
    #[test]
    fn mixed_phone_separators_are_not_codes() {
        for phone in ["(202) 555-0199", "(202)555-0199", "+1 (202) 555-0199", "202 555-0199", "202-555 0199"] {
            assert_eq!(find(&format!("Login help: call {phone}.")), None, "{phone}");
            assert_eq!(find(&format!("Your verification code is 7391. Questions? Call {phone}.")).as_deref(), Some("7391"), "{phone}");
            assert_eq!(find(&format!("Questions? Call {phone}. Your verification code is 7391.")).as_deref(), Some("7391"), "{phone}");
            assert_eq!(find(&format!("Your verification code is 482 913. Questions? Call {phone}.")).as_deref(), Some("482913"), "{phone}");
        }
        for code in ["482 913", "482-913"] {
            assert_eq!(find(&format!("Your login code is {code}")).as_deref(), Some("482913"), "{code}");
        }
    }
    #[test]
    fn what_is_for_signing_in_counts_more_than_six_digits() {
        for (text, code) in [
            ("Order 771204. Your verification code is 7391", "7391"),
            ("Verification code: 7391. Your reference number is 771204", "7391"),
            ("7391 is your verification code. Reference 771204", "7391"),
            ("7391 to Twój kod weryfikacyjny. Zamówienie 771204", "7391"),
            ("Reference 7391. Your verification code is 482913", "482913"),
            ("Your login code is 482 913. Reference 771204", "482913"),
            ("Reference 771204. Login code 7391", "7391"),
            ("Reference 771204. Your sign in code is 7391", "7391"),
            ("Reference 771204. Kod weryfikacyjny: 7391", "7391"),
            ("Reference 771204. One-time passcode: 7391", "7391"),
            ("Reference 771204. Verification code: 482-913", "482913"),
            ("Reference 771204. 482 913 is your verification code", "482913"),
            ("Verification required. Enter 482913 or contact support at 7391", "482913"),
            ("Order code 7391. Your 6-digit sign-in number is 482913", "482913"),
            ("Postal code 7391. Your login code is 482913", "482913"),
            ("Promo code 7391. Verify your account with 482913", "482913"),
            ("Login help: order code 7391. Your code is 482913", "482913"),
            ("Your verification code is 7391. Promo code 482913", "7391"),
            ("7391 is your order code. 482913 is your verification code", "482913"),
            ("Login confirmed and order code 7391. Your 6-digit sign-in number is 482913", "482913"),
            ("7391 is your order code and verification starts now. Enter 482913", "482913"),
        ] {
            assert_eq!(find(text).as_deref(), Some(code), "{text}");
        }
    }
    #[test]
    fn ignores() {
        for t in ["Meeting at 14:30 in room 204512", "Your code review is ready, 2026", "Kod rabatowy na zakupy za 199,99 zł", "Login from 192.168.1.10", "Order #123456 login to view"] {
            assert_eq!(find(t), None, "{t}");
        }
    }
}
