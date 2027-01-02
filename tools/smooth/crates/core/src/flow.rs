//! How fast bytes go through a network adapter that only counts them.

/// What an adapter has counted so far.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Count {
    /// Which adapter it is. Each has counted since it was started, so two of them cannot be compared.
    pub adapter: u32,
    pub down: u64,
    pub up: u64,
}

#[derive(Default)]
pub struct Flow {
    last: Option<Count>,
}
impl Flow {
    /// Bytes per second down and up, `secs` after the last time it was asked. `None` when there is no network.
    pub fn speed(&mut self, now: Option<Count>, secs: f64) -> (f64, f64) {
        let last = std::mem::replace(&mut self.last, now);
        let (Some(a), Some(b)) = (last, now) else { return (0.0, 0.0) };
        if a.adapter != b.adapter {
            return (0.0, 0.0);
        }
        let secs = secs.max(0.001);
        // An adapter that was started again counts from the beginning.
        (b.down.saturating_sub(a.down) as f64 / secs, b.up.saturating_sub(a.up) as f64 / secs)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn count(adapter: u32, down: u64, up: u64) -> Option<Count> {
        Some(Count { adapter, down, up })
    }
    #[test]
    fn bytes_between_two_looks() {
        let mut f = Flow::default();
        assert_eq!(f.speed(count(1, 5_000_000, 700), 2.0), (0.0, 0.0), "nothing to compare with yet");
        assert_eq!(f.speed(count(1, 5_003_000, 900), 2.0), (1500.0, 100.0));
        assert_eq!(f.speed(count(1, 10, 10), 2.0), (0.0, 0.0), "started again");
    }
    #[test]
    fn no_spike_after_the_network_was_away_or_another_took_over() {
        let mut f = Flow::default();
        f.speed(count(1, 5_000_000_000, 700), 1.0);
        assert_eq!(f.speed(None, 1.0), (0.0, 0.0));
        assert_eq!(f.speed(count(1, 5_000_001_000, 700), 1.0), (0.0, 0.0), "back again");
        assert_eq!(f.speed(count(1, 5_000_002_000, 700), 1.0), (1000.0, 0.0));
        assert_eq!(f.speed(count(2, 9_000_000_000, 700), 1.0), (0.0, 0.0), "from the cable to Wi-Fi");
        assert_eq!(f.speed(count(2, 9_000_000_500, 700), 1.0), (500.0, 0.0));
    }
}
