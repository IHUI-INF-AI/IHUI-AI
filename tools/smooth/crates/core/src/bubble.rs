//! The bubble Windows shows when the volume changes. Keys never get as far as Windows, but a gesture on the touchpad
//! or a button on a headset does, and then both the bubble and the pill would have something to say.
use std::time::{Duration, Instant};

/// Windows uses the same window for the brightness and more. It is about the volume when that changed at the same time.
const TOGETHER: Duration = Duration::from_millis(400);
/// A gesture goes on for a while, and at its end, all the way up or down, nothing changes any more.
pub const GOES_ON: Duration = Duration::from_millis(1500);

/// Which of the two comes first is up to chance, so both are remembered.
#[derive(Debug, Default)]
pub struct Bubble {
    volume: Option<Instant>,
    window: Option<Instant>,
    /// When the pill last took over.
    taken: Option<Instant>,
}
impl Bubble {
    /// The volume has changed. `true` when the pill should say so, and not Windows.
    pub fn volume(&mut self, now: Instant) -> bool {
        self.volume = Some(now);
        self.take(now)
    }
    /// Windows has shown its window. `true` when that is about the volume.
    pub fn window(&mut self, now: Instant) -> bool {
        self.window = Some(now);
        self.take(now)
    }
    fn take(&mut self, now: Instant) -> bool {
        let within = |t: Option<Instant>, d| t.is_some_and(|t| now.saturating_duration_since(t) <= d);
        let ours = within(self.volume, TOGETHER) && within(self.window, TOGETHER) || within(self.taken, GOES_ON);
        if ours {
            self.taken = Some(now);
        }
        ours
    }
}

/// Whether the window that has just opened, and that nobody can see yet, is about the brightness, so that the pill says it. A
/// brightness that changes by itself has no window. `told`: how long ago it has changed, `taken`: how long ago the pill last
/// said so, `ends`: it can go no further. `size` is that of the window at 100 % scaling.
pub fn brightness(told: Option<Duration>, taken: Option<Duration>, ends: bool, size: (f32, f32)) -> bool {
    let within = |t: Option<Duration>, d| t.is_some_and(|t| t <= d);
    // With a slider and nothing else. Of a key at one of the two ends nothing is heard, but the window is there.
    let slider = (160.0..=220.0).contains(&size.0) && (55.0..=67.0).contains(&size.1);
    within(told, TOGETHER) || slider && (ends || within(taken, GOES_ON))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn only_the_brightness_stays_unseen() {
        let (slider, other) = ((192.0, 61.0), (260.0, 61.0));
        let ago = |ms| Some(Duration::from_millis(ms));
        assert!(brightness(ago(20), None, false, slider));
        assert!(brightness(ago(5000), None, true, slider), "a key at the end");
        assert!(brightness(ago(900), ago(900), false, slider), "one after the other");
        assert!(!brightness(ago(5000), ago(5000), false, slider), "the volume");
        for ends in [true, false] {
            assert!(!brightness(None, None, ends, other), "flight mode");
        }
    }
    fn at(start: Instant, ms: u64) -> Instant {
        start + Duration::from_millis(ms)
    }

    #[test]
    fn whichever_comes_first() {
        let t = Instant::now();
        let mut b = Bubble::default();
        assert!(!b.volume(t) && b.window(at(t, 40)));
        let mut b = Bubble::default();
        assert!(!b.window(t) && b.volume(at(t, 40)));
    }
    /// A program that sets the volume by itself has no bubble, and the brightness has no volume.
    #[test]
    fn one_without_the_other() {
        let t = Instant::now();
        let mut b = Bubble::default();
        assert!(!b.volume(t) && !b.volume(at(t, 100)));
        assert!(!b.window(at(t, 2000)) && !b.window(at(t, 2100)));
    }
    #[test]
    fn a_gesture_that_goes_on() {
        let t = Instant::now();
        let mut b = Bubble::default();
        b.window(t);
        // Windows shows its window once, and the volume changes many times.
        assert!((0..20).all(|i| b.volume(at(t, 20 + i * 300))));
        // As loud as it gets: only the window comes back.
        assert!(b.window(at(t, 6500)));
        assert!(!b.window(at(t, 8500)), "that is something else");
    }
}
