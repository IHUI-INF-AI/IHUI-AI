//! The Start menu of Windows, when it opens although the key is ours. The keyboard hook hears nothing while a program that
//! runs as administrator is in front, and some games see to it that nobody else hears their keys. But Windows tells
//! everybody which window comes to the front, its own Start too. Then that one is closed and ours takes its place.
use crate::app::{App, Tick};
use crate::state::What;
use smooth_platform::{keys, taskbar, wins};
use std::time::{Duration, Instant};

/// Ours and theirs opened so close to each other that it was one press of the key.
const TOGETHER: Duration = Duration::from_millis(800);
/// Ours closed because theirs came, not for another reason some time ago.
const JUST_NOW: Duration = Duration::from_millis(500);
/// Theirs comes to the front before it can be seen, and takes a moment to go.
const TRIES: u32 = 15;

/// What comes after theirs is gone.
struct Next {
    ours: bool,
    /// Once theirs is gone, a program that runs as administrator is in front again, and nobody takes the keyboard from it
    /// without this.
    _right: keys::Right,
}
#[derive(Default)]
pub struct Theirs {
    /// When our Start opened.
    came: Option<Instant>,
    /// When it closed, and how long it had been open.
    went: Option<(Instant, Duration)>,
    next: Option<Next>,
    tries: u32,
}
impl Theirs {
    pub fn opened(&mut self) {
        self.came = Some(Instant::now());
    }
    pub fn closed(&mut self) {
        self.went = self.came.take().map(|t| (Instant::now(), t.elapsed()));
    }
    /// Another panel is about to open. In the place of our Start it ends it, just as closing it does.
    pub fn replaced(&mut self, open: Option<&What>, by: &What) {
        if open == Some(&What::Start) && *by != What::Start {
            self.closed();
        }
    }
    /// How long ours had been open when theirs came.
    fn ours(&self) -> Option<Duration> {
        self.came.map(|t| t.elapsed()).or(self.went.filter(|w| w.0.elapsed() < JUST_NOW).map(|w| w.1))
    }
}
/// Ours was there already, so the key was meant to close it.
fn meant_to_close(ours: Option<Duration>) -> bool {
    ours.is_some_and(|t| t >= TOGETHER)
}

impl App {
    /// Another window came to the front, or it is time for another look.
    pub fn replace_start(&mut self) {
        let welcome = !self.st.cfg.general.win_key || self.st.cfg.search.windows_start;
        if self.run.trial || self.run.hands_off || welcome || self.theirs.next.is_none() && !wins::start_host(wins::foreground()) {
            self.theirs.tries = 0;
            return;
        }
        let open = wins::start_open();
        if let (Some(next), false) = (&self.theirs.next, open) {
            if next.ours {
                self.open(What::Start, Some(self.here()), None);
            }
            (self.theirs.next, self.theirs.tries) = (None, 0);
        } else if self.theirs.tries >= TRIES {
            // Their search may have the keyboard without being seen, when nobody else wants it.
            self.theirs.next = None;
        } else {
            self.theirs.tries += 1;
            if open && self.theirs.next.is_none() {
                self.theirs.next = Some(Next { ours: !meant_to_close(self.theirs.ours()), _right: keys::Right::earn() });
                taskbar::close_start();
            }
            self.after(Tick::Start, 30);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::state::Quick;

    #[test]
    fn the_key_opens_ours_and_closes_it_again() {
        let mut t = Theirs::default();
        assert!(!meant_to_close(t.ours()));
        // Both came from one press: ours stays, even if theirs has closed it.
        t.opened();
        assert!(t.ours().is_some() && !meant_to_close(t.ours()));
        t.closed();
        assert!(t.ours().is_some() && !meant_to_close(t.ours()));
        // It had been there for long.
        t.went = Some((Instant::now(), Duration::from_secs(3)));
        assert!(meant_to_close(t.ours()));
        t.went = Instant::now().checked_sub(JUST_NOW).map(|w| (w, Duration::from_secs(3)));
        assert!(!meant_to_close(t.ours()), "closed for another reason");
    }
    #[test]
    fn the_key_opens_ours_after_another_panel_took_its_place() {
        let long_ago = || Instant::now().checked_sub(Duration::from_secs(3));
        let mut t = Theirs { came: long_ago(), ..Default::default() };
        t.replaced(Some(&What::Start), &What::Start);
        assert!(meant_to_close(t.ours()), "still the same Start");
        // From Start to the quick settings, and back to the game.
        t.replaced(Some(&What::Start), &What::Quick(Quick::Main));
        assert!(t.came.is_none());
        t.went = t.went.and_then(|w| w.0.checked_sub(JUST_NOW).map(|at| (at, w.1)));
        assert!(!meant_to_close(t.ours()));
        // What was open was no Start, so nothing of it ends.
        t.came = long_ago();
        t.replaced(Some(&What::Home), &What::Quick(Quick::Main));
        assert!(t.came.is_some());
    }
}
