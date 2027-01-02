//! Pictures that failed to load are tried again with growing pauses, and then left alone so nothing keeps running.
use std::collections::HashMap;
use std::time::{Duration, Instant};

/// Pauses before each retry, in order: about a minute in all.
const WAIT: [Duration; 4] = [Duration::from_secs(2), Duration::from_secs(5), Duration::from_secs(15), Duration::from_secs(45)];

#[derive(Clone, Copy, Debug)]
struct Entry {
    attempts: u8,
    /// When the next retry is due, or `None` while one is in flight or retries are exhausted.
    next: Option<Instant>,
}

/// Tracks failed icon loads and schedules bounded retries.
#[derive(Debug, Default)]
pub struct Retries(HashMap<String, Entry>);

impl Retries {
    /// Whether this key can ever succeed on a retry.
    pub fn retryable(key: &str) -> bool {
        !key.is_empty() && !key.starts_with("tray:")
    }

    /// Record a failed load at `now`. Returns when to try again, or `None` when retries are exhausted or not applicable.
    pub fn failed(&mut self, key: &str, now: Instant) -> Option<Instant> {
        if !Self::retryable(key) {
            return None;
        }
        let e = self.0.entry(key.to_string()).or_insert(Entry { attempts: 0, next: None });
        if let Some(when) = e.next {
            return Some(when);
        }
        let delay = WAIT.get(e.attempts as usize).copied();
        e.next = delay.map(|d| now + d);
        if delay.is_some() {
            e.attempts += 1;
        }
        e.next
    }

    /// Forget retry state after a successful load or cache reset for `key`.
    pub fn forget(&mut self, key: &str) {
        self.0.remove(key);
    }

    pub fn clear(&mut self) {
        self.0.clear();
    }

    pub fn retain(&mut self, mut keep: impl FnMut(&str) -> bool) {
        self.0.retain(|k, _| keep(k));
    }

    /// Earliest pending retry across all keys.
    pub fn next_due(&self) -> Option<Instant> {
        self.0.values().filter_map(|e| e.next).min()
    }

    /// Take all keys whose retry is due at `now`, marking them in-flight until they succeed or fail again.
    pub fn take_due(&mut self, now: Instant) -> Vec<String> {
        let mut due = vec![];
        for (k, e) in &mut self.0 {
            if e.next.is_some_and(|t| t <= now) {
                e.next = None;
                due.push(k.clone());
            }
        }
        due.sort();
        due
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn failed_icon_loads_retry_with_bounded_backoff_then_stop() {
        let mut r = Retries::default();
        let t0 = Instant::now();
        let at = |secs| t0 + Duration::from_secs(secs);

        // First failure schedules retry in 2s.
        assert_eq!(r.failed("QQ", t0), Some(at(2)));
        assert_eq!(r.next_due(), Some(at(2)));
        // Duplicate failure before due time does not burn another retry slot.
        assert_eq!(r.failed("QQ", at(1)), Some(at(2)));
        assert!(r.take_due(at(1)).is_empty());

        // Due at 2s -> in-flight, next_due clears until result returns.
        assert_eq!(r.take_due(at(2)), vec!["QQ"]);
        assert_eq!(r.next_due(), None);

        // Second failure -> +5s (at 7s).
        assert_eq!(r.failed("QQ", at(2)), Some(at(7)));
        assert_eq!(r.take_due(at(7)), vec!["QQ"]);

        // Third failure -> +15s (at 22s).
        assert_eq!(r.failed("QQ", at(7)), Some(at(22)));
        assert_eq!(r.take_due(at(22)), vec!["QQ"]);

        // Fourth failure -> +45s (at 67s).
        assert_eq!(r.failed("QQ", at(22)), Some(at(67)));
        assert_eq!(r.take_due(at(67)), vec!["QQ"]);

        // Fifth failure -> retries exhausted, no further timer.
        assert_eq!(r.failed("QQ", at(67)), None);
        assert_eq!(r.next_due(), None);
        assert!(r.take_due(at(1000)).is_empty());
    }

    #[test]
    fn success_or_forget_resets_retry_budget() {
        let mut r = Retries::default();
        let t0 = Instant::now();
        let at = |secs| t0 + Duration::from_secs(secs);

        for t in [0, 2, 7, 22, 67] {
            let _ = r.failed("QQ", at(t));
            let _ = r.take_due(at(t + 60));
        }
        assert_eq!(r.failed("QQ", at(200)), None);

        r.forget("QQ");
        assert_eq!(r.failed("QQ", at(200)), Some(at(202)));
    }

    #[test]
    fn non_retryable_keys_are_ignored() {
        let mut r = Retries::default();
        let t0 = Instant::now();
        assert_eq!(r.failed("", t0), None);
        assert_eq!(r.failed("tray:0", t0), None);
        assert_eq!(r.next_due(), None);
    }

    #[test]
    fn retain_and_clear_drop_pending_retries() {
        let mut r = Retries::default();
        let t0 = Instant::now();
        let at = |secs| t0 + Duration::from_secs(secs);

        assert_eq!(r.failed("A", t0), Some(at(2)));
        assert_eq!(r.failed("B", at(1)), Some(at(3)));
        assert_eq!(r.next_due(), Some(at(2)));

        r.retain(|k| k != "A");
        assert_eq!(r.next_due(), Some(at(3)));
        assert_eq!(r.take_due(at(3)), vec!["B"]);

        assert_eq!(r.failed("B", at(3)), Some(at(8)));
        r.clear();
        assert_eq!(r.next_due(), None);
    }
}
