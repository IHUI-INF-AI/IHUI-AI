use super::num;
use crate::i18n;
use serde_json::Value;

/// An amount of money, or of whatever else a service counts in.
#[derive(Clone, Debug, PartialEq)]
pub struct Money {
    pub amount: f64,
    /// `USD`, `credits`, or nothing.
    pub unit: String,
}

const SIGNS: [(&str, &str); 13] =
    [("USD", "$"), ("EUR", "€"), ("GBP", "£"), ("CNY", "¥"), ("JPY", "¥"), ("KRW", "₩"), ("INR", "₹"), ("PLN", "zł"), ("UAH", "₴"), ("RUB", "₽"), ("TRY", "₺"), ("VND", "₫"), ("BRL", "R$")];

impl Money {
    pub fn new(amount: f64, unit: &str) -> Option<Money> {
        let unit = unit.trim();
        let code = unit.len() == 3 && unit.bytes().all(|b| b.is_ascii_alphabetic());
        let unit = if code { unit.to_ascii_uppercase() } else { unit.chars().take(12).collect() };
        // More than that is a slip, and would not fit anywhere.
        (amount.abs() < 1e10).then_some(Money { amount, unit })
    }
    /// `"balance": 12.5, "currency": "USD"`, or `"balance": {"amount": 12.5, "currency": "USD"}`. A missing or a broken amount is not
    /// an empty account.
    pub(super) fn read(v: &Value, key: &str) -> Option<Money> {
        let (at, key) = if v.get(key)?.is_object() { (v.get(key)?, "amount") } else { (v, key) };
        Money::new(num(at, &[key])?, at.get("currency").and_then(Value::as_str).unwrap_or_default())
    }
    /// `$12.50`, or `12,50 $` where people write it that way.
    pub fn text(&self) -> String {
        self.written(i18n::decimal_comma())
    }
    fn written(&self, comma: bool) -> String {
        let n = self.amount.abs();
        let sign = SIGNS.iter().find(|s| s.0 == self.unit).map(|s| s.1);
        let digits = match self.unit.as_str() {
            "JPY" | "KRW" | "VND" => 0,
            _ if sign.is_none() && n.fract() == 0.0 => 0,
            // Some services take less than a cent at a time.
            _ if n > 0.0 && n < 0.01 => 4,
            _ => 2,
        };
        let n = format!("{n:.digits$}");
        let minus = if self.amount < 0.0 { "-" } else { "" };
        let n = if comma { n.replace('.', ",") } else { n };
        match sign.unwrap_or(&self.unit) {
            "" => format!("{minus}{n}"),
            s if sign.is_some() && !comma => format!("{minus}{s}{n}"),
            s => format!("{minus}{n}\u{a0}{s}"),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn money_is_written_the_way_people_do() {
        let m = |amount, unit, comma| Money::new(amount, unit).unwrap().written(comma);
        assert_eq!((m(12.4, "usd", false), m(12.4, "usd", true)), ("$12.40".into(), "12,40\u{a0}$".into()));
        assert_eq!((m(0.0003, "USD", false), m(-3.5, "EUR", false), m(0.0, "USD", false)), ("$0.0003".into(), "-€3.50".into(), "$0.00".into()));
        assert_eq!((m(1500.0, "JPY", false), m(20.0, "chf", false)), ("¥1500".into(), "20\u{a0}CHF".into()));
        assert_eq!((m(120.0, "credits", false), m(7.25, "", true)), ("120\u{a0}credits".into(), "7,25".into()));
    }
    #[test]
    fn a_broken_amount_is_none_at_all() {
        for bad in [r#"{}"#, r#"{"balance":null}"#, r#"{"balance":"NaN"}"#, r#"{"balance":1e300}"#, r#"{"balance":{"currency":"USD"}}"#, r#"{"balance":[1]}"#] {
            assert_eq!(Money::read(&serde_json::from_str(bad).unwrap(), "balance"), None, "{bad}");
        }
    }
}
