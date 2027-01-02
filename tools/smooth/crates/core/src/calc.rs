//! The calculator inside search: `2*(3+4)`, `sqrt(2)`, `15% of 80`.

use crate::date::Date;

/// `comma`: the user writes decimals with one, so `1,500` is one and a half. Everybody else means fifteen hundred.
/// `points`: and thousands with points. Where they are parted by spaces, as in Polish or French, `1.500` is one and a half too.
pub fn eval(src: &str, comma: bool, points: bool) -> Option<f64> {
    let s = crate::quickadd::narrow(src);
    let s = s.trim().trim_end_matches('=');
    // Names of functions and of mean the same with capitals.
    let s = s.to_lowercase();
    let s = match (comma, points) {
        (false, _) => ungroup(&s, ',', '.'),
        (true, true) => ungroup(&s, '.', ','),
        (true, false) => s,
    };
    let s = s.replace(',', ".").replace('×', "*").replace('÷', "/").replace(" of ", "*").replace(" z ", "*");
    if !s.chars().any(|c| c.is_ascii_digit() || c == 'e') && !s.contains("pi") {
        return None;
    }
    let whole: String = s.split_whitespace().collect();
    // A bare number is not a calculation, and neither is `2027-02-01`.
    if whole == "e" || whole.parse::<f64>().is_ok() || whole.len() == 10 && Date::parse(&whole).is_some() || !spaced(&s) {
        return None;
    }
    let mut p = P { c: whole.chars().collect(), i: 0, depth: 0 };
    let v = p.sum()?;
    (p.i == p.c.len() && v.is_finite()).then_some(v)
}

/// `5,000` → `5000`. What is not grouped in thousands stays as it is: `1,5`, `0,500`. `part` stands between the thousands,
/// `point` before the decimals.
fn ungroup(s: &str, part: char, point: char) -> String {
    let number = |c: char| c.is_ascii_digit() || matches!(c, ',' | '.');
    let mut out = String::with_capacity(s.len());
    let mut rest = s;
    while let Some(at) = rest.find(number) {
        let (before, from) = rest.split_at(at);
        let (n, after) = from.split_at(from.find(|c| !number(c)).unwrap_or(from.len()));
        let whole = n.split(point).next().unwrap_or("");
        let groups: Vec<&str> = whole.split(part).collect();
        let grouped = match groups[..] {
            [first, ref more @ ..] => !more.is_empty() && (1..=3).contains(&first.len()) && !first.starts_with('0') && more.iter().all(|g| g.len() == 3),
            _ => false,
        };
        out += before;
        out += &if grouped { whole.replace(part, "") + &n[whole.len()..] } else { n.to_string() };
        rest = after;
    }
    out + rest
}

/// Between two digits a space can only part thousands: `10 000`, but not `2 3`.
fn spaced(s: &str) -> bool {
    let other = |c: char| !c.is_ascii_digit() && c != '.';
    let words: Vec<&str> = s.split_whitespace().collect();
    words.windows(2).all(|w| {
        let (a, b) = (w[0].rsplit(other).next().unwrap_or(""), w[1].split(other).next().unwrap_or(""));
        a.is_empty() || b.is_empty() || a.len() <= 3 && !a.contains('.') && b.split('.').next().is_some_and(|b| b.len() == 3)
    })
}

/// `comma`: the same as for `eval`, so that a result can be typed or pasted again.
pub fn show(v: f64, comma: bool) -> String {
    if v == v.trunc() && v.abs() < 1e15 {
        return format!("{}", v as i64);
    }
    let s = if v.abs() < 1e-6 {
        // Too many zeros to count, or nothing at all with ten decimals.
        let s = format!("{v:.6e}");
        let (n, power) = s.split_once('e').unwrap_or((&s, "0"));
        format!("{}e{power}", n.trim_end_matches('0').trim_end_matches('.'))
    } else {
        // A computer keeps some fifteen digits. What a large number has behind them is noise: `45000.55*12` is `540006.6`.
        let decimals = (14 - v.abs().log10().floor() as i32).clamp(1, 10) as usize;
        format!("{v:.decimals$}").trim_end_matches('0').trim_end_matches('.').to_string()
    };
    if comma {
        s.replace('.', ",")
    } else {
        s
    }
}

struct P {
    c: Vec<char>,
    i: usize,
    depth: u32,
}

impl P {
    fn peek(&self) -> Option<char> {
        self.c.get(self.i).copied()
    }
    fn eat(&mut self, c: char) -> bool {
        let ok = self.peek() == Some(c);
        self.i += ok as usize;
        ok
    }
    fn sum(&mut self) -> Option<f64> {
        self.depth += 1;
        if self.depth > 64 {
            return None;
        }
        let mut from = self.i;
        let mut v = self.product()?;
        // As long as there are only percentages they add up by themselves: `5%+5%` is `10%`.
        let mut of_nothing = self.percentage(from);
        let mut largest = v.abs();
        loop {
            let sign = if self.eat('+') {
                1.0
            } else if self.eat('-') {
                -1.0
            } else {
                self.depth -= 1;
                return v.is_finite().then_some(v);
            };
            from = self.i;
            let mut by = self.product()?;
            // `100+10%` is ten percent more, as on every pocket calculator.
            if !self.percentage(from) {
                of_nothing = false;
            } else if !of_nothing {
                by *= v;
            }
            largest = largest.max(by.abs());
            v += sign * by;
            // `1-0.9-0.1` is a hair below zero, only because computers count in halves.
            let noise = (largest * 1e-14).min(1e-10).max(largest * f64::EPSILON / 2.0);
            if v.abs() < noise {
                // What comes next is compared with nothing: `5-5+1/10^15`.
                (v, largest) = (0.0, 0.0);
            }
        }
    }
    /// Whether what was read since `from` is only a number with `%`.
    fn percentage(&self, from: usize) -> bool {
        matches!(&self.c[from..self.i], [n @ .., '%'] if n.first().is_some_and(|c| "0123456789.".contains(*c)) && n.iter().all(|c| "0123456789.e+-".contains(*c)))
    }
    fn product(&mut self) -> Option<f64> {
        let mut v = self.unary()?;
        loop {
            if self.eat('*') {
                v *= self.unary()?
            } else if self.eat('/') {
                v /= self.unary()?
            } else if self.peek() == Some('(') {
                v *= self.unary()?
            } else {
                return v.is_finite().then_some(v);
            }
        }
    }
    fn unary(&mut self) -> Option<f64> {
        let mut neg = false;
        while let Some(c @ ('-' | '+')) = self.peek() {
            neg ^= c == '-';
            self.i += 1;
        }
        let v = self.power()?;
        Some(if neg { -v } else { v })
    }
    fn power(&mut self) -> Option<f64> {
        let mut b = self.atom().filter(|v| v.is_finite())?;
        while self.eat('%') {
            b /= 100.0;
        }
        if self.eat('^') {
            self.depth += 1;
            if self.depth > 64 {
                return None;
            }
            b = b.powf(self.unary()?);
            self.depth -= 1;
        }
        b.is_finite().then_some(b)
    }
    fn atom(&mut self) -> Option<f64> {
        if self.eat('(') {
            let v = self.sum()?;
            return self.eat(')').then_some(v);
        }
        let s = self.i;
        while self.peek().is_some_and(|c| c.is_ascii_digit() || c == '.') {
            self.i += 1;
        }
        if self.i > s {
            // `1.25e-7`, as very small results are shown. Without a number behind it the `e` is a mistake, and so is all of it.
            if self.eat('e') {
                self.i += matches!(self.peek(), Some('+' | '-')) as usize;
                while self.peek().is_some_and(|c| c.is_ascii_digit()) {
                    self.i += 1;
                }
            }
            return self.c[s..self.i].iter().collect::<String>().parse().ok();
        }
        while self.peek().is_some_and(|c| c.is_ascii_alphabetic()) {
            self.i += 1;
        }
        let name: String = self.c[s..self.i].iter().collect();
        match name.as_str() {
            "pi" => return Some(std::f64::consts::PI),
            "e" => return Some(std::f64::consts::E),
            _ => {}
        }
        if !self.eat('(') {
            return None;
        }
        let v = self.sum()?;
        if !self.eat(')') {
            return None;
        }
        // The sine of pi is nothing, but pi has more digits than fit here.
        let round = |v: f64| if v.abs() < 1e-15 { 0.0 } else { v };
        Some(match name.as_str() {
            "sqrt" => v.sqrt(),
            "sin" => round(v.sin()),
            "cos" => round(v.cos()),
            "tan" => round(v.tan()),
            "ln" => v.ln(),
            "log" => v.log10(),
            "abs" => v.abs(),
            "round" => v.round(),
            _ => return None,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn works() {
        let ok = |s: &str, v: &str| assert_eq!(eval(s, false, false).map(|v| show(v, false)).as_deref(), Some(v), "{s}");
        ok("2*(3+4)", "14");
        ok("2+3*4-1", "13");
        ok("-2^2", "-4");
        ok("15% of 80", "12");
        ok("۱۲+۳", "15");
        ok("٢٫٥*٢", "5");
        ok("1,5 * 2", "3");
        ok("0.1+0.2", "0.3");
        ok("sqrt(2)*10", "14.1421356237");
        ok("2(3)", "6");
        for (s, v) in [("100+10%", "110"), ("80-25%", "60"), ("100+10%+10%", "121"), ("5%+5%", "0.1"), ("100+10%*2", "100.2"), ("100+(10%)", "100.1"), ("2*(50+10%)", "110")] {
            ok(s, v);
        }
        for (s, v) in [
            ("1/10^12", "1e-12"),
            ("-1/8000000", "-1.25e-7"),
            ("1/1000000", "0.000001"),
            ("100.1-100-0.1", "0"),
            ("(0.1+0.2-0.3)*10", "0"),
            ("cos(pi/2)", "0"),
            ("5-5+1/10^15", "1e-15"),
            ("0*5", "0"),
            ("0*-5", "0"),
        ] {
            ok(s, v);
        }
        for bad in ["42", "disc", "3+", "1/0", "c++", "2026-", "x64", "2027-02-01"] {
            assert_eq!(eval(bad, false, false), None, "{bad}");
        }
        assert_eq!(eval(&"(".repeat(100_000), false, false), None);
        assert_eq!(eval(&"2^".repeat(100_000), false, false), None);
        ok("2^3^2", "512");
        ok("1-0.9-0.1", "0");
        ok("10000000.1-10000000-0.1", "0");
        ok("0.1+0.2-0.3", "0");
        ok("10^15-999999999999999", "1");
        ok("999999999999999-10^15", "-1");
        ok("10^15+0.5-10^15", "0.5");
        ok("-sin(pi)", "0");
        ok("ln(e)", "1");
        ok("e*e", "7.3890560989");
        assert_eq!(eval("e", false, false), None);
        ok("10 000 * 2", "20000");
        ok("1 000 000.5+1", "1000001.5");
        ok(" 2 * ( 3 + 4 ) ", "14");
        ok("Sqrt(16)", "4");
        ok("PI-pi", "0");
        ok("15% OF 80", "12");
        for bad in ["7 11", "2026 12", "10 000", "2 3*4", "4*2 3", "1.5 000+1", "1000 000+1"] {
            assert_eq!(eval(bad, false, false), None, "{bad}");
        }
    }
    #[test]
    fn invalid_intermediate_results_cannot_become_answers() {
        for bad in ["1/(1/0)", "sqrt(-1)^0", "1/ln(0)", "1/(10^400)", "1/(10^200*10^200)"] {
            assert_eq!(eval(bad, false, false), None, "{bad}");
        }
        assert_eq!(eval("1/(1/2)", false, false), Some(2.0));
        assert_eq!(eval("(-1)^0", false, false), Some(1.0));
    }
    #[test]
    fn scientific_results_can_be_reused() {
        for comma in [false, true] {
            let v = eval("1/8000000", comma, comma).unwrap();
            let shown = show(v, comma);
            assert_eq!(eval(&format!("{shown}*1"), comma, comma), Some(v), "{shown}");
            assert_eq!(eval("1E-7*1e7", comma, comma), Some(1.0));
            assert_eq!(eval("2e+3+1", comma, comma), Some(2001.0));
            assert_eq!(eval("100+1e1%", comma, comma), Some(110.0));
            assert_eq!(eval("100-2.5e1%", comma, comma), Some(75.0));
            assert_eq!(eval("1e1%+1e1%", comma, comma), Some(0.2));
            assert_eq!(eval("100+-5%", comma, comma), Some(99.95));
            assert_eq!(eval("e*e", comma, comma), Some(std::f64::consts::E.powi(2)));
            for bad in ["1e", "1e+", "1e2", "1e309*0", "1e+*2"] {
                assert_eq!(eval(bad, comma, comma), None, "{bad}");
            }
        }
    }
    #[test]
    fn commas() {
        for (s, point, comma) in [
            ("5,000+500", "5500", "505"),
            ("1,234.56*2", "2469.12", ""),
            ("1,000,000+1", "1000001", ""),
            ("1,00,000+1", "", ""),
            ("(2,000+1)*1,000", "2001000", "3"),
            ("1,5 * 2", "3", "3"),
            ("0,500*2", "1", "1"),
            ("1,5000*2", "3", "3"),
            ("1.234,500*2", "", "2469"),
            ("1.000*3", "3", "3000"),
            ("1.234.567+1", "", "1234568"),
            ("0.500*2", "1", "1"),
            ("1.5*2", "3", "3"),
            ("1.00.000+1", "", ""),
            (",500*2", "1", "1"),
        ] {
            assert_eq!(eval(s, false, false).map(|v| show(v, false)).unwrap_or_default(), point, "{s}");
            assert_eq!(eval(s, true, true).map(|v| show(v, false)).unwrap_or_default(), comma, "{s} where decimals have a comma");
        }
        for (s, v) in [("3.141*2", 6.282), ("1.500*2", 3.0), ("1,5*2", 3.0)] {
            assert_eq!(eval(s, true, false), Some(v), "{s} where spaces part thousands");
        }
    }
    #[test]
    fn large_results_have_no_digits_that_nobody_calculated() {
        for (s, v) in [
            ("45000.55*12", "540006.6"),
            ("1234567.89*2", "2469135.78"),
            ("999999.99*1.2", "1199999.988"),
            ("-650000.1*3", "-1950000.3"),
            ("12345678.25+1", "12345679.25"),
            ("1000000/3", "333333.333333333"),
            ("10/3", "3.3333333333"),
            ("10^15+0.5", "1000000000000000.5"),
        ] {
            assert_eq!(eval(s, false, false).map(|v| show(v, false)).as_deref(), Some(v), "{s}");
        }
    }
    #[test]
    fn a_result_is_written_like_what_was_typed() {
        for (s, point, comma) in [("3/2", "1.5", "1,5"), ("-1/4", "-0.25", "-0,25"), ("1/8+1000", "1000.125", "1000,125"), ("2*3", "6", "6"), ("1/8000000", "1.25e-7", "1,25e-7")] {
            assert_eq!(eval(s, false, false).map(|v| show(v, false)).as_deref(), Some(point), "{s}");
            let shown = eval(s, true, true).map(|v| show(v, true)).unwrap();
            assert_eq!(shown, comma, "{s} where decimals have a comma");
            assert!(eval(&format!("{shown}*1"), true, true) == eval(s, true, true), "{shown} can be used again");
        }
    }
}
