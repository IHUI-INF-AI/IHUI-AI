//! A banner of Windows that was put away because we say the same. If there is nothing to say, it has to come back.
use std::time::{Duration, Instant};

/// The notification may be read a moment before its banner shows.
const BEFORE: Duration = Duration::from_secs(2);

#[derive(Debug, Default)]
pub struct Banner {
    shown: Option<Instant>,
    told: Option<Instant>,
    asked: Option<Instant>,
}
impl Banner {
    /// Windows has shown a banner, and it was put away. Is it one that is needed?
    pub fn shown(&mut self, now: Instant) -> bool {
        self.shown = Some(now);
        self.asked.take().is_some_and(|a| now.saturating_duration_since(a) <= BEFORE)
    }
    /// There is a new notification, and we know what to do with it.
    pub fn told(&mut self, now: Instant) {
        self.told = Some(now);
    }
    /// There is one that needs its banner, but the banner is not there yet.
    pub fn asked(&mut self, now: Instant) {
        self.asked = Some(now);
    }
    /// Asked some time after the banner: is it still not known what it was about?
    pub fn missed(&mut self) -> bool {
        self.shown.take().is_some_and(|s| self.told.is_none_or(|t| t + BEFORE < s))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn a_banner_nobody_can_explain_comes_back() {
        let start = Instant::now();
        let at = |ms| start + Duration::from_millis(ms);
        let mut b = Banner::default();
        assert!(!b.missed(), "there was none");
        b.shown(at(0));
        assert!(b.missed());
        assert!(!b.missed(), "once is enough");
        // Whichever of the two comes first.
        for (shown, told) in [(10_000, 10_800), (20_000, 19_500)] {
            b.shown(at(shown));
            b.told(at(told));
            assert!(!b.missed());
        }
        // That was about the one before.
        b.shown(at(30_000));
        assert!(b.missed());
    }
    #[test]
    fn a_banner_that_is_needed_may_come_later() {
        let start = Instant::now();
        let at = |ms| start + Duration::from_millis(ms);
        let mut b = Banner::default();
        assert!(!b.shown(at(0)));
        b.asked(at(100));
        assert!(b.shown(at(300)));
        assert!(!b.shown(at(400)), "only that one");
        b.asked(at(1000));
        assert!(!b.shown(at(9000)), "there was none for it");
    }
}
