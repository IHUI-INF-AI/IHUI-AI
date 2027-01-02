//! A finger on a touch screen. Unlike a pointer it is not there before it presses, it trembles, and the same movement
//! can mean scrolling or dragging. What it means is decided here, once, and does not change until it lifts.
use std::time::{Duration, Instant};

/// How long a finger rests before it means the right mouse button.
pub const HOLD: Duration = Duration::from_millis(500);
/// Travel that is still a tap, in units of the interface.
const TREMBLE: f32 = 10.0;
/// A finger that has rested this long has stopped the list.
const STOPPED: Duration = Duration::from_millis(80);
/// Nobody follows a list that goes faster, in units per second.
const FASTEST: f32 = 5000.0;

/// What is under the finger.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Under {
    /// A slider, which follows a finger sideways.
    Slider,
    /// The bar: its icons and islands do too, but there is nothing to scroll.
    Bar,
    /// An upright bar, where they follow it up and down.
    Column,
    Page,
    /// A list that was still on its way. The finger stops it and presses nothing.
    Moving,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Doing {
    Resting,
    Dragging,
    Scrolling,
    /// Nothing more comes of it.
    Spent,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Step {
    Nothing,
    /// Take hold where the finger came down, then follow it.
    Take,
    Follow,
    /// The list moves by this much; positive shows what is further down.
    Scroll(f32),
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Lift {
    Nothing,
    Tap,
    /// What was dragged is let go.
    Drop,
    /// The list goes on with this speed, in units per second.
    Push(f32),
}

#[derive(Clone, Copy, Debug)]
pub struct Finger {
    from: (f32, f32),
    under: Under,
    doing: Doing,
    y: f32,
    at: Instant,
    /// Units per second, smoothed.
    speed: f32,
}
impl Finger {
    pub fn down(under: Under, at: (f32, f32), now: Instant) -> Finger {
        Finger { from: at, under, doing: Doing::Resting, y: at.1, at: now, speed: 0.0 }
    }
    /// It has neither moved nor become anything else.
    pub fn resting(&self) -> bool {
        self.doing == Doing::Resting
    }
    pub fn dragging(&self) -> bool {
        self.doing == Doing::Dragging
    }
    /// It has done its work, such as opening a menu; lifting it means nothing.
    pub fn spend(&mut self) {
        self.doing = Doing::Spent;
    }

    pub fn moved(&mut self, (x, y): (f32, f32), now: Instant) -> Step {
        match self.doing {
            Doing::Spent => Step::Nothing,
            Doing::Dragging => Step::Follow,
            Doing::Resting => {
                let (dx, dy) = (x - self.from.0, y - self.from.1);
                if dx.hypot(dy) <= TREMBLE {
                    return Step::Nothing;
                }
                // The list starts to move from here, without a jump.
                (self.y, self.at) = (y, now);
                self.doing = match (self.under, dx.abs() > dy.abs()) {
                    (Under::Slider | Under::Bar, true) | (Under::Column, false) => Doing::Dragging,
                    (Under::Slider | Under::Page | Under::Moving, false) => Doing::Scrolling,
                    _ => Doing::Spent,
                };
                if self.dragging() {
                    Step::Take
                } else {
                    Step::Nothing
                }
            }
            Doing::Scrolling => {
                let since = now.saturating_duration_since(self.at);
                let time = since.as_secs_f32();
                // Several reports can come at the same time. The next one makes up for it.
                if time < 0.0005 {
                    return Step::Nothing;
                }
                let by = self.y - y;
                self.speed = if since >= STOPPED { 0.0 } else { self.speed + (by / time - self.speed) * 0.5 };
                (self.y, self.at) = (y, now);
                Step::Scroll(by)
            }
        }
    }

    pub fn lift(self, now: Instant) -> Lift {
        match self.doing {
            Doing::Resting if self.under != Under::Moving => Lift::Tap,
            Doing::Dragging => Lift::Drop,
            Doing::Scrolling if self.speed != 0.0 && now.saturating_duration_since(self.at) < STOPPED => Lift::Push(self.speed.clamp(-FASTEST, FASTEST)),
            _ => Lift::Nothing,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn ms(t: Instant, n: u64) -> Instant {
        t + Duration::from_millis(n)
    }

    #[test]
    fn a_trembling_finger_still_taps() {
        let t = Instant::now();
        let mut f = Finger::down(Under::Slider, (100.0, 100.0), t);
        assert_eq!(f.moved((106.0, 95.0), ms(t, 30)), Step::Nothing);
        assert!(f.resting());
        assert_eq!(f.lift(ms(t, 90)), Lift::Tap);
    }

    #[test]
    fn sideways_drags_and_stays_a_drag() {
        for under in [Under::Slider, Under::Bar] {
            let t = Instant::now();
            let mut f = Finger::down(under, (0.0, 0.0), t);
            assert_eq!(f.moved((14.0, 3.0), ms(t, 10)), Step::Take);
            assert_eq!(f.moved((14.0, 80.0), ms(t, 20)), Step::Follow);
            assert_eq!(f.lift(ms(t, 30)), Lift::Drop);
        }
    }

    #[test]
    fn an_upright_bar_is_dragged_up_and_down() {
        let t = Instant::now();
        let mut f = Finger::down(Under::Column, (0.0, 0.0), t);
        assert_eq!(f.moved((3.0, -14.0), ms(t, 10)), Step::Take);
        let mut f = Finger::down(Under::Column, (0.0, 0.0), t);
        assert_eq!(f.moved((40.0, 3.0), ms(t, 10)), Step::Nothing);
        assert_eq!(f.lift(ms(t, 20)), Lift::Nothing);
    }

    #[test]
    fn up_and_down_on_a_slider_scrolls_the_page() {
        let t = Instant::now();
        let mut f = Finger::down(Under::Slider, (0.0, 100.0), t);
        assert_eq!(f.moved((2.0, 88.0), ms(t, 10)), Step::Nothing);
        assert!(!f.resting() && !f.dragging());
        assert_eq!(f.moved((40.0, 68.0), ms(t, 20)), Step::Scroll(20.0));
        assert_eq!(f.moved((40.0, 73.0), ms(t, 30)), Step::Scroll(-5.0));
    }

    #[test]
    fn a_list_goes_on_only_when_pushed() {
        let t = Instant::now();
        let mut f = Finger::down(Under::Page, (0.0, 500.0), t);
        for i in 1..=10 {
            f.moved((0.0, 500.0 - 12.0 * i as f32), ms(t, 10 * i));
        }
        assert!(matches!(f.lift(ms(t, 105)), Lift::Push(v) if v > 1000.0 && v <= 1200.0), "{:?}", f.lift(ms(t, 105)));
        assert_eq!(f.lift(ms(t, 400)), Lift::Nothing);
        f.moved((0.0, -5000.0), ms(t, 110));
        assert_eq!(f.lift(ms(t, 111)), Lift::Push(FASTEST));
    }

    #[test]
    fn a_list_forgets_its_speed_when_the_finger_pauses() {
        let t = Instant::now();
        let mut f = Finger::down(Under::Page, (0.0, 100.0), t);
        assert_eq!(f.moved((0.0, 80.0), ms(t, 10)), Step::Nothing);
        assert_eq!(f.moved((0.0, 50.0), ms(t, 20)), Step::Scroll(30.0));
        assert_eq!(f.moved((0.0, 52.0), ms(t, 200)), Step::Scroll(-2.0));
        assert_eq!(f.lift(ms(t, 201)), Lift::Nothing);
        assert_eq!(f.moved((0.0, 72.0), ms(t, 210)), Step::Scroll(-20.0));
        assert!(matches!(f.lift(ms(t, 211)), Lift::Push(v) if v < 0.0));
    }

    #[test]
    fn stopping_a_list_presses_nothing_in_it() {
        let t = Instant::now();
        let mut f = Finger::down(Under::Moving, (0.0, 100.0), t);
        assert_eq!(f.lift(ms(t, 60)), Lift::Nothing);
        f.moved((0.0, 80.0), ms(t, 10));
        assert_eq!(f.moved((0.0, 70.0), ms(t, 20)), Step::Scroll(10.0), "but it can move it on");
    }

    #[test]
    fn nothing_is_lost_when_reports_come_together() {
        let t = Instant::now();
        let mut f = Finger::down(Under::Page, (0.0, 100.0), t);
        f.moved((0.0, 80.0), ms(t, 10));
        assert_eq!(f.moved((0.0, 70.0), ms(t, 10)), Step::Nothing);
        assert_eq!(f.moved((0.0, 60.0), ms(t, 20)), Step::Scroll(20.0));
    }

    #[test]
    fn neither_a_swipe_over_the_bar_nor_a_finger_that_opened_a_menu_does_anything() {
        let t = Instant::now();
        let mut f = Finger::down(Under::Bar, (0.0, 0.0), t);
        assert_eq!(f.moved((3.0, -40.0), ms(t, 20)), Step::Nothing);
        assert_eq!(f.lift(ms(t, 30)), Lift::Nothing);
        let mut f = Finger::down(Under::Page, (0.0, 0.0), t);
        f.spend();
        assert_eq!(f.moved((0.0, 90.0), ms(t, 600)), Step::Nothing);
        assert_eq!(f.lift(ms(t, 700)), Lift::Nothing);
    }
}
